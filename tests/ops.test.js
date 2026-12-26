import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const OPS = join(ROOT, 'factory/ops.js');
const norm = s => s.replace(/\s+/g, ' ').trim();

function canonicalFromShared() {
  const shared = readFileSync(join(ROOT, 'factory/agents/_shared.md'), 'utf8');
  const m = /Canonical `\[factory-guard\]` instruction[\s\S]*?:\n`([^`]+)`/.exec(shared);
  assert.ok(m, 'shared brief carries the canonical [factory-guard] instruction');
  return norm(m[1]);
}

/** A stateful fake `multica` for ticket wakeup and comment operations. */
const FAKE = `#!/usr/bin/env node
import { readFileSync, writeFileSync } from 'node:fs';
import { isAbsolute, relative, resolve } from 'node:path';
const path = process.env.FAKE_MULTICA_STATE;
const s = JSON.parse(readFileSync(path, 'utf8'));
const save = () => writeFileSync(path, JSON.stringify(s, null, 2));
const argv = process.argv.slice(2);
const pos = [];
const flags = {};
for (let i = 0; i < argv.length; i++) {
  const a = argv[i];
  if (a.startsWith('--')) {
    const eq = a.indexOf('=');
    if (eq > 0) flags[a.slice(2, eq)] = a.slice(eq + 1);
    else if (argv[i + 1] !== undefined && !argv[i + 1].startsWith('--')) flags[a.slice(2)] = argv[++i];
    else flags[a.slice(2)] = true;
  } else pos.push(a);
}
s.calls = s.calls ?? [];
s.calls.push(argv.join(' '));
const cwd = process.cwd();
const inCwd = file => {
  const rel = relative(cwd, resolve(cwd, file));
  return rel === '' || (!rel.startsWith('..') && !isAbsolute(rel));
};
for (const name of ['instruction-file', 'content-file']) {
  if (flags[name] === undefined) continue;
  const file = resolve(cwd, flags[name]);
  if (!inCwd(file)) {
    process.stderr.write('--' + name + ' path "' + flags[name] + '" resolves outside the current working directory\\n');
    process.exit(1);
  }
  s.files = s.files ?? [];
  s.files.push(file);
}
const out = v => { process.stdout.write(JSON.stringify(v ?? {})); save(); };
const cmd = pos[0] === 'agent' ? 'agent list'
  : pos[1] === 'wakeup' ? 'issue wakeup ' + pos[2]
  : pos[1] === 'comment' ? 'issue comment ' + pos[2]
  : pos[0] === 'issue' ? 'issue ' + pos[1] : '';
const instructionFile = flags['instruction-file'];
const instruction = instructionFile ? readFileSync(instructionFile, 'utf8').trim() : flags.instruction;
if (cmd === 'agent list') out(s.agents);
else if (cmd === 'issue get') out(s.issue);
else if (cmd === 'issue wakeup list') out(s.wakeups);
else if (cmd === 'issue wakeup create') {
  const wakeup = {
    id: 'w-' + (s.wakeups.length + 1),
    issue_id: pos[3],
    kind: flags.kind ?? 'event',
    event_types: typeof flags.event === 'string' ? flags.event.split(',') : null,
    mode: flags.mode,
    agent_id: flags['agent-id'],
    instruction,
    enabled: true,
    disabled_at: null,
    created_at: '2026-01-01T00:0' + s.wakeups.length + ':00Z',
  };
  s.wakeups.push(wakeup);
  out(wakeup);
} else if (cmd === 'issue wakeup update') {
  const wakeup = s.wakeups.find(w => w.id === pos[4]);
  if (!wakeup) { process.stderr.write('wakeup not found\\n'); process.exit(1); }
  if (flags.kind !== undefined) wakeup.kind = flags.kind;
  if (flags.event !== undefined) wakeup.event_types = flags.event.split(',');
  if (flags.mode !== undefined) wakeup.mode = flags.mode;
  if (flags['agent-id'] !== undefined) wakeup.agent_id = flags['agent-id'];
  if (instruction !== undefined) wakeup.instruction = instruction;
  wakeup.enabled = true;
  wakeup.disabled_at = null;
  out(wakeup);
} else if (cmd === 'issue wakeup delete') {
  s.wakeups = s.wakeups.filter(w => w.id !== pos[4]);
  out({});
} else if (cmd === 'issue comment add') {
  if (s.failComment) { process.stderr.write('forced comment failure\\n'); process.exit(1); }
  const contentFile = flags['content-file'];
  const comment = {
    id: 'c-' + (s.comments.length + 1),
    content: contentFile ? readFileSync(contentFile, 'utf8') : flags.content,
    parent: flags.parent ?? null,
  };
  s.comments.push(comment);
  out(comment);
} else { process.stderr.write('fake multica: unhandled ' + argv.join(' ') + '\\n'); process.exit(3); }
`;

function stateWith(overrides = {}) {
  return {
    agents: [
      { id: 'ag-triage', name: 'triage' },
      { id: 'ag-implement', name: 'implement' },
      { id: 'ag-review', name: 'review' },
    ],
    wakeups: [],
    issue: {
      id: 't-1', identifier: 'MIR-1', status: 'implement',
      assignee_id: 'ag-implement', assignee_type: 'agent',
    },
    comments: [],
    calls: [],
    files: [],
    ...overrides,
  };
}

function fixture(t, initialState = stateWith()) {
  const dir = realpathSync(mkdtempSync(join(tmpdir(), 'ops-')));
  const workdir = join(dir, 'work');
  mkdirSync(workdir);
  const fake = join(dir, 'multica');
  writeFileSync(fake, FAKE);
  chmodSync(fake, 0o755);
  const statePath = join(dir, 'state.json');
  writeFileSync(statePath, JSON.stringify(initialState, null, 2));
  const run = (args = []) => {
    const text = execFileSync(process.execPath, [OPS, ...args], {
      cwd: workdir,
      env: { ...process.env, MULTICA_CLI_PATH: fake, FAKE_MULTICA_STATE: statePath },
      encoding: 'utf8', maxBuffer: 16 * 1024 * 1024,
    });
    const start = text.indexOf('\n{');
    return JSON.parse(start === -1 ? text : text.slice(start + 1));
  };
  const state = () => JSON.parse(readFileSync(statePath, 'utf8'));
  const saveState = next => writeFileSync(statePath, JSON.stringify(next, null, 2));
  return { run, state, saveState, workdir };
}

test('guard creates the persistent continuous failure guard from the shared brief canonical instruction', t => {
  const f = fixture(t);
  const result = f.run(['guard', 't-1']);
  assert.equal(result.status, 'applied');
  assert.equal(result.wakeup, 'w-1');
  const s = f.state();
  assert.equal(s.wakeups.length, 1);
  const [w] = s.wakeups;
  assert.equal(w.kind, 'event');
  assert.deepEqual([...w.event_types].sort(), ['task.cancelled', 'task.failed']);
  assert.equal(w.mode, 'continuous');
  assert.equal(w.agent_id, 'ag-triage', 'guard targets the triage actor resolved from live agents');
  assert.equal(w.enabled, true);
  assert.equal(norm(w.instruction), canonicalFromShared());
  assert.ok(w.instruction.startsWith('[factory-wakeup:guard authority=wakeup] [factory-guard]'));
  assert.ok(s.calls.some(c => c.includes('issue wakeup create')));
});

test('guard reuses one canonical guard in place, re-enables or converges it, and removes duplicates', t => {
  const canonical = canonicalFromShared();
  const guard = extra => ({
    id: 'w-keep', issue_id: 't-1', kind: 'event',
    event_types: ['task.failed', 'task.cancelled'], mode: 'continuous',
    agent_id: 'ag-triage', instruction: canonical, enabled: true, disabled_at: null,
    created_at: '2026-01-01T00:00:00Z', ...extra,
  });
  const f = fixture(t, stateWith({
    wakeups: [guard(), guard({ id: 'w-dup', created_at: '2026-01-01T00:01:00Z' })],
  }));
  const first = f.run(['guard', 't-1']);
  assert.equal(first.status, 'applied');
  assert.equal(first.wakeup, 'w-keep');
  assert.deepEqual(first.operations, ['delete duplicate guard w-dup']);
  let s = f.state();
  assert.deepEqual(s.wakeups.map(w => w.id), ['w-keep']);
  assert.ok(!s.calls.some(c => c.includes('issue wakeup create')),
    'an existing guard is reused, not duplicated');

  s.calls = [];
  f.saveState(s);
  const again = f.run(['guard', 't-1']);
  assert.equal(again.status, 'configured');
  assert.deepEqual(again.operations, []);
  assert.equal(f.state().wakeups.length, 1);

  // A disabled or drifted single guard is converged in place, never duplicated.
  const drifted = fixture(t, stateWith({
    wakeups: [guard({
      enabled: false, disabled_at: '2026-01-02T00:00:00Z',
      agent_id: 'ag-implement', event_types: ['task.failed'],
      instruction: '[factory-guard] stale instruction',
    })],
  }));
  const converged = drifted.run(['guard', 't-1']);
  assert.equal(converged.status, 'applied');
  assert.deepEqual(converged.operations, ['update guard w-keep']);
  const after = drifted.state().wakeups;
  assert.equal(after.length, 1);
  assert.equal(after[0].id, 'w-keep');
  assert.equal(after[0].agent_id, 'ag-triage');
  assert.equal(after[0].mode, 'continuous');
  assert.deepEqual([...after[0].event_types].sort(), ['task.cancelled', 'task.failed']);
  assert.equal(after[0].instruction, canonical);
  assert.equal(after[0].enabled, true);
  assert.ok(!drifted.state().calls.some(c => c.includes('issue wakeup create')));
});

test('retry defaults to the canonical guard marker from the status key and refuses a non-agent assignee', t => {
  const f = fixture(t);
  const result = f.run(['retry', 't-1']);
  assert.equal(result.status, 'applied');
  assert.equal(result.marker, '[factory-guard:implement]');
  assert.deepEqual(result.assignee, { id: 'ag-implement', name: 'implement' });
  const s = f.state();
  assert.equal(s.comments.length, 1);
  assert.equal(s.comments[0].content,
    "[factory-guard:implement] Retry this column's step after the failed run. [@implement](mention://agent/ag-implement)");
  assert.ok(s.calls.some(c => c.includes('issue comment add')));

  const overridden = fixture(t);
  const custom = overridden.run(['retry', 't-1', '--marker', '[custom-marker]',
    '--message', 'Please continue from the current column.', '--parent', 'c-9']);
  assert.equal(custom.marker, '[custom-marker]');
  const customState = overridden.state();
  assert.equal(customState.comments.length, 1);
  assert.equal(customState.comments[0].content,
    '[custom-marker] Please continue from the current column. [@implement](mention://agent/ag-implement)');
  assert.equal(customState.comments[0].parent, 'c-9');

  const member = fixture(t, stateWith({
    issue: { id: 't-2', identifier: 'MIR-2', status: 'human_triage', assignee_id: 'u-1', assignee_type: 'member' },
  }));
  assert.throws(() => member.run(['retry', 't-2']),
    err => /has no agent assignee to wake/.test(String(err.stderr || err.message)));
  assert.equal(member.state().comments.length, 0, 'no comment is posted for a non-agent assignee');
});

test('guard and retry stay inside the current workdir and clean up temporary files under CLI 0.17.0', t => {
  const f = fixture(t);
  f.run(['guard', 't-1']);
  let s = f.state();
  assert.ok(!s.calls.some(c => c.includes('--instruction-file')),
    'guard passes the canonical instruction natively instead of writing an external file');
  assert.deepEqual(s.files, []);
  assert.deepEqual(readdirSync(f.workdir), [], 'guard leaves no temporary files in the workdir');

  f.run(['retry', 't-1']);
  s = f.state();
  assert.equal(s.calls.filter(c => c.includes('issue comment add')).length, 1);
  assert.equal(s.comments.length, 1);
  assert.equal(s.comments[0].content,
    "[factory-guard:implement] Retry this column's step after the failed run. [@implement](mention://agent/ag-implement)");
  assert.equal(s.files.length, 1, 'retry writes its comment body to one temporary file');
  assert.ok(s.files[0].startsWith(f.workdir),
    `temp file path stays inside the current workdir: ${s.files[0]}`);
  assert.ok(!existsSync(s.files[0]), 'retry removes its temporary comment file after posting');
  assert.deepEqual(readdirSync(f.workdir), [], 'retry leaves no temporary files in the workdir');
});

test('retry cleans up its temporary comment file when the CLI fails', t => {
  const f = fixture(t);
  const s = f.state();
  s.failComment = true;
  f.saveState(s);
  assert.throws(() => f.run(['retry', 't-1']));
  assert.deepEqual(readdirSync(f.workdir), [], 'failed retry still cleans up its temporary file');
});
