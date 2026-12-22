import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { chmodSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  canonicalGuardInstruction,
  computeDestination,
  desiredWakeups,
  parseFields,
} from '../factory/flow.js';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const FLOW = join(ROOT, 'factory/flow.js');
const norm = s => (s ?? '').replace(/\s+/g, ' ').trim();

const FIELDS = (over = {}) => {
  const f = {
    lane: 'fast', risk: 'low', deploy: 'no', verify: 'no', implement: 'agent', merge_mode: 'squash',
    ...over,
  };
  return `## Fields\n\n- lane: ${f.lane}\n- risk: ${f.risk}\n- deploy: ${f.deploy}\n` +
    `- verify: ${f.verify}\n- implement: ${f.implement}\n- merge_mode: ${f.merge_mode}\n\n` +
    `## Request\n\nDo the change.\n`;
};

const HEADER = /^\[factory-wakeup:[^\s\]]+ authority=(wakeup|column)\]/;

// ---------- pure route table ----------

test('computeDestination covers every outcome × field combination with field-to-route substitution', () => {
  const cases = [
    ['triage', 'triaged-design', 'spec'],
    ['triage', 'triaged-fast', 'IMPLEMENT'],
    ['triage', 'duplicate', 'cancelled'],
    ['triage', 'uncertain', 'human_triage'],
    ['triage', 'not-a-change', 'done'],
    ['spec', 'go-plan', 'plan'],
    ['spec', 'go-implement', 'IMPLEMENT'],
    ['spec', 'go-done', 'done'],
    ['plan', 'complete', 'IMPLEMENT'],
    ['implement', 'green', 'review'],
    ['human_implement', 'green', 'review'],
    ['human_implement', 'defer', 'human_implement'],
    ['human_implement', 'cancel', 'cancelled'],
    ['human_triage', 'continue-triage', 'triage'],
    ['human_triage', 'continue-spec', 'spec'],
    ['human_triage', 'continue-plan', 'plan'],
    ['human_triage', 'continue-implement', 'IMPLEMENT'],
    ['human_triage', 'continue-human_implement', 'human_implement'],
    ['human_triage', 'continue-review', 'review'],
    ['human_triage', 'continue-verify', 'verify'],
    ['human_triage', 'continue-host', 'host'],
    ['human_triage', 'continue-human_merge', 'human_merge'],
    ['human_triage', 'continue-merge', 'REVIEW_SATISFIED'],
    ['human_triage', 'continue-rollout', 'rollout'],
    ['human_triage', 'continue-human_triage', 'human_triage'],
    ['human_triage', 'continue-human_reply', 'human_reply'],
    ['human_triage', 'cancel', 'cancelled'],
    ['human_triage', 'defer', 'human_triage'],
    ['review', 'findings', 'IMPLEMENT'],
    ['review', 'satisfied', 'REVIEW_SATISFIED'],
    ['verify', 'fail', 'IMPLEMENT'],
    ['verify', 'pass', 'VERIFY_PASS'],
    ['merge', 'merged', 'DONE_OR_ROLLOUT'],
    ['merge', 'already-merged', 'DONE_OR_ROLLOUT'],
    ['merge', 'main-merged', 'review'],
    ['merge', 'base-merged', 'review'],
    ['merge', 'conflict', 'IMPLEMENT'],
    ['merge', 'checks-failed', 'IMPLEMENT'],
    ['merge', 'invalid', 'IMPLEMENT'],
    ['merge', 'head-mismatch', 'human_triage'],
    ['human_merge', 'approved', 'merge'],
    ['human_merge', 'send-back', 'IMPLEMENT'],
    ['human_merge', 'already-merged', 'DONE_OR_ROLLOUT'],
    ['human_merge', 'head-mismatch', 'human_triage'],
    ['human_merge', 'defer', 'human_merge'],
    ['human_merge', 'cancel', 'cancelled'],
    ['rollout', 'deployed', 'done'],
    ['triage', 'blocked', 'blocked'],
    ['triage', 'host-request', 'host'],
    ['triage', 'human-request', 'human_triage'],
    ['triage', 'wait', 'human_reply'],
    ['triage', 'escalate', 'human_triage'],
    ['human_reply', 'defer', 'human_reply'],
  ];
  const values = [
    ['lane', ['fast', 'design']],
    ['risk', ['low', 'high']],
    ['deploy', ['no', 'yes']],
    ['verify', ['no', 'yes']],
    ['implement', ['agent', 'human']],
  ];
  const combos = values.reduce((rows, [key, vals]) =>
    rows.flatMap(row => vals.map(v => ({ ...row, [key]: v }))), [{ merge_mode: 'squash' }]);
  for (const fields of combos) {
    const verifyRuns = fields.risk === 'high' || fields.deploy === 'yes' || fields.verify === 'yes';
    const expected = nominal => {
      if (nominal === 'IMPLEMENT') return fields.implement === 'human' ? 'human_implement' : 'implement';
      if (nominal === 'REVIEW_SATISFIED') return verifyRuns ? 'verify' : 'merge';
      if (nominal === 'VERIFY_PASS') return fields.risk === 'high' ? 'human_merge' : 'merge';
      if (nominal === 'DONE_OR_ROLLOUT') return fields.deploy === 'yes' ? 'rollout' : 'done';
      return nominal;
    };
    for (const [status, outcome, nominal] of cases) {
      assert.equal(
        computeDestination(status, outcome, fields),
        expected(nominal),
        `${status}/${outcome} with ${JSON.stringify(fields)}`,
      );
    }
  }
});

test('computeDestination handles scoped return outcomes, field validation and invalid input', () => {
  const fields = { lane: 'fast', risk: 'high', deploy: 'no', verify: 'yes', implement: 'human', merge_mode: 'squash' };
  assert.equal(computeDestination('host', 'host-returned', fields, { returnTo: 'implement' }), 'human_implement',
    'returned columns reapply field-to-route substitution');
  assert.equal(computeDestination('human_reply', 'reply-returned', fields, { returnTo: 'review' }), 'review');
  assert.equal(computeDestination('human_triage', 'human-request-returned', fields, { returnTo: 'spec' }), 'spec');
  assert.equal(computeDestination('blocked', 'unblocked', fields), 'triage',
    'blocked falls back to triage when no return: is recorded');
  assert.equal(computeDestination('human_merge', 'approved', fields), 'merge',
    'approval at the human gate moves to merge instead of substituting back to human_merge');
  assert.equal(computeDestination('verify', 'pass', { ...fields, risk: 'high' }), 'human_merge',
    'verify pass goes to human_merge for high risk, never back to verify');
  assert.throws(() => computeDestination('blocked', 'unblocked', fields, { returnTo: 'done' }),
    /not a returnable non-terminal column/);
  assert.throws(() => computeDestination('blocked', 'unblocked', fields, { returnTo: 'cancelled' }),
    /not a returnable non-terminal column/);
  assert.throws(() => computeDestination('review', 'nope', fields), /not valid/);
  assert.throws(() => computeDestination('nope', 'satisfied', fields), /unknown status/);
  assert.throws(() => computeDestination('host', 'host-returned', fields), /return: column key/);
  assert.throws(() => computeDestination('implement', 'green', { ...fields, risk: 'maybe' }), /invalid risk/);
  assert.throws(() => computeDestination('review', 'satisfied', { ...fields, merge_mode: undefined }), /missing plan field "merge_mode"/);
});

test('computeDestination refuses an integration parent advancing to review or merge while any child is open', () => {
  const fields = { lane: 'fast', risk: 'low', deploy: 'no', verify: 'no', implement: 'agent', merge_mode: 'squash' };
  for (const [status, outcome] of [
    ['implement', 'green'],
    ['review', 'satisfied'],
    ['verify', 'pass'],
    ['human_triage', 'continue-review'],
    ['merge', 'merged'],
  ]) {
    assert.throws(() => computeDestination(status, outcome, fields, { openChildren: 1 }),
      /integration parent has 1 open child ticket\(s\) and cannot advance/,
      `${status}/${outcome} is refused while a child is open`);
    assert.throws(() => computeDestination(status, outcome, fields,
      { openChildren: [{ id: 'c-1', status: 'in_progress' }] }),
    /open child ticket/);
  }
  assert.equal(computeDestination('implement', 'green', fields,
    { openChildren: [{ id: 'c-1', status: 'done', status_category: 'done' }] }), 'review',
  'terminal children do not block the parent advance');
  assert.equal(computeDestination('implement', 'green', fields, { openChildren: 0 }), 'review');
  assert.equal(computeDestination('implement', 'blocked', fields, { openChildren: 2 }), 'blocked',
    'a parent may still park itself while children are open');
});

test('computeDestination closes a child ticket at done when its merge lands in the integration branch', () => {
  const fields = { lane: 'fast', risk: 'low', deploy: 'yes', verify: 'yes', implement: 'agent', merge_mode: 'squash' };
  assert.equal(computeDestination('merge', 'merged', fields, { isChild: true }), 'done');
  assert.equal(computeDestination('merge', 'already-merged', fields, { isChild: true }), 'done');
  assert.equal(computeDestination('merge', 'merged', fields), 'rollout',
    'the integration parent still carries rollout for its merged integration PR');
});

test('parseFields requires a complete, unambiguous live fields block', () => {
  assert.deepEqual(parseFields(FIELDS({ lane: 'design', risk: 'high', deploy: 'yes', implement: 'human' })), {
    lane: 'design', risk: 'high', deploy: 'yes', verify: 'no', implement: 'human', merge_mode: 'squash',
  });
  assert.throws(() => parseFields('## Request\n\nno fields block'), /no ## Fields block/);
  assert.throws(() => parseFields('## Fields\n\n- lane: fast\n- risk: low\n'), /missing deploy/);
  assert.throws(() => parseFields(FIELDS({ risk: 'maybe' })), /invalid risk/);
  assert.throws(() => parseFields(`${FIELDS()}\n## Fields\n\n- lane: fast\n`), /ambiguous "## Fields"/);
  assert.equal(parseFields(`${FIELDS()}
\`\`\`
## Fields
- lane: fast
\`\`\`
`).risk, 'low',
    'a fenced snippet heading cannot override the live fields block');
  assert.deepEqual(parseFields(`${FIELDS()}\n\`\`\`\n- risk: high\n\`\`\`\n`).risk, 'low',
    'a fenced snippet cannot override the live fields block');
});

// ---------- pure desired wakeups ----------

const AGENTS = [
  { id: 'ag-triage', name: 'triage' },
  { id: 'ag-merge', name: 'merge' },
  { id: 'ag-implement', name: 'implement' },
];

function ticketState(over = {}) {
  return {
    ticket: {
      id: 't-1', identifier: 'MIR-1', status: 'implement', description: FIELDS(),
      assignee_type: 'agent', assignee_id: 'ag-implement', blocked_by: [],
    },
    agents: AGENTS,
    wakeups: [],
    pullRequests: [],
    children: { stages: [], unstaged: [], total: 0 },
    ...over,
  };
}

function names(rules) {
  return rules.map(r => r.name).sort();
}

test('desiredWakeups keeps exactly the guard on active tickets and no rules on terminal tickets', () => {
  const active = ['backlog', 'todo', 'triage', 'spec', 'plan', 'implement', 'review', 'verify',
    'host', 'merge', 'rollout', 'human_triage', 'human_implement', 'human_reply', 'human_merge'];
  for (const status of active) {
    const rules = desiredWakeups(ticketState({ ticket: { ...ticketState().ticket, status } }));
    assert.deepEqual(names(rules), ['guard'], `${status}: guard only without a matching condition`);
    assert.equal(rules[0].agentId, 'ag-triage');
    assert.deepEqual(rules[0].eventTypes, ['task.cancelled', 'task.failed']);
    assert.equal(rules[0].mode, 'once');
    assert.equal(rules[0].instruction, canonicalGuardInstruction());
    assert.match(rules[0].instruction, /^\[factory-wakeup:guard authority=wakeup\] \[factory-guard\]/);
  }
  for (const status of ['done', 'cancelled']) {
    assert.deepEqual(desiredWakeups(ticketState({ ticket: { ...ticketState().ticket, status } })), []);
  }
});

test('desiredWakeups adds the human merge gate pr-merged row only for human_merge with an open PR', () => {
  const open = [{ state: 'open', checks_running: 0, checks_failed: 0, checks_passed: 0, checks_total: 0 }];
  const base = ticketState();
  const atGate = desiredWakeups(ticketState({
    ticket: { ...base.ticket, status: 'human_merge' }, pullRequests: { pull_requests: open },
  }));
  assert.deepEqual(names(atGate), ['guard', 'pr-merged']);
  const rule = atGate.find(r => r.name === 'pr-merged');
  assert.equal(rule.agentId, 'ag-merge');
  assert.deepEqual(rule.condition, { type: 'pull_request', event: 'merged' });
  assert.match(rule.instruction, /^\[factory-wakeup:pr-merged authority=wakeup\]/);
  assert.match(rule.instruction, /record the squash commit SHA on `main`/);
  assert.match(rule.instruction, /reaches `rollout` when `deploy: yes`, otherwise `done`/);

  const childAtGate = desiredWakeups(ticketState({
    ticket: { ...base.ticket, status: 'human_merge', parent_issue_id: 'p-1' },
    pullRequests: { pull_requests: open },
  }));
  const childRule = childAtGate.find(r => r.name === 'pr-merged');
  assert.match(childRule.instruction, /record the squash commit SHA on the integration parent's branch/);
  assert.match(childRule.instruction, /child ticket closes at `done`/);
  assert.doesNotMatch(childRule.instruction, /squash commit SHA on `main`/);

  const merged = desiredWakeups(ticketState({
    ticket: { ...base.ticket, status: 'human_merge' },
    pullRequests: [{ state: 'merged', merged_at: '2026-01-01T00:00:00Z' }],
  }));
  assert.deepEqual(names(merged), ['guard']);
  const agentColumn = desiredWakeups(ticketState({
    ticket: { ...base.ticket, status: 'review' }, pullRequests: open,
  }));
  assert.deepEqual(names(agentColumn), ['guard'], 'agent columns are guard-only even with an open PR');
});

test('desiredWakeups adds the merge pr-checks row only while checks are pending', () => {
  const base = ticketState();
  const merge = desiredWakeups(ticketState({
    ticket: { ...base.ticket, status: 'merge' },
    pullRequests: [{ state: 'open', checks_running: 1, checks_total: 2 }],
  }));
  assert.deepEqual(names(merge), ['guard', 'pr-checks']);
  const rule = merge.find(r => r.name === 'pr-checks');
  assert.equal(rule.agentId, 'ag-merge');
  assert.deepEqual(rule.condition, { type: 'pull_request', event: 'checks' });
  assert.equal(rule.expiresIn, '2h');
  assert.match(rule.instruction, /^\[factory-wakeup:pr-checks authority=column\]/);

  const settled = desiredWakeups(ticketState({
    ticket: { ...base.ticket, status: 'merge' },
    pullRequests: [{ state: 'open', checks_running: 0, checks_pending: 0, checks_failed: 1, checks_total: 2 }],
  }));
  assert.deepEqual(names(settled), ['guard']);
});

test('desiredWakeups adds blocked completion rows for an unfinished child or dependency', () => {
  const base = ticketState({
    ticket: { ...ticketState().ticket, status: 'blocked' },
  });
  const withChild = desiredWakeups(ticketState({
    ...base,
    children: { stages: [], unstaged: [{ id: 'c-1', identifier: 'MIR-2', status: 'in_progress' }], total: 1 },
  }));
  assert.deepEqual(names(withChild), ['children-done', 'guard']);
  const childRule = withChild.find(r => r.name === 'children-done');
  assert.equal(childRule.agentId, 'ag-implement');
  assert.deepEqual(childRule.condition, { type: 'children_done' });
  assert.match(childRule.instruction, /^\[factory-wakeup:children-done authority=wakeup\]/);
  assert.match(childRule.instruction, /just route MIR-1 unblocked/);

  const doneChild = desiredWakeups(ticketState({
    ...base,
    children: { stages: [], unstaged: [{ id: 'c-1', status: 'done', status_category: 'done' }], total: 1 },
  }));
  assert.deepEqual(names(doneChild), ['guard']);

  const withBlocker = desiredWakeups(ticketState({
    ticket: {
      ...base.ticket,
      blocked_by: [{ id: 'i-2', identifier: 'MIR-3', via: 'manual' }],
    },
  }));
  assert.deepEqual(names(withBlocker), ['guard', 'issue-done:i-2']);
  const blockerRule = withBlocker.find(r => r.name === 'issue-done:i-2');
  assert.deepEqual(blockerRule.condition, { type: 'issue', issue_id: 'i-2', state: 'done' });
  assert.match(blockerRule.instruction, /^\[factory-wakeup:issue-done:i-2 authority=wakeup\]/);
  assert.match(blockerRule.instruction, /just route MIR-1 unblocked/);
});

test('every desired wakeup instruction starts with a factory-wakeup authority header', () => {
  const states = [
    ticketState(),
    ticketState({ ticket: { ...ticketState().ticket, status: 'human_merge' }, pullRequests: [{ state: 'open' }] }),
    ticketState({ ticket: { ...ticketState().ticket, status: 'merge' }, pullRequests: [{ state: 'open', checks_pending: 1, checks_total: 1 }] }),
    ticketState({
      ticket: { ...ticketState().ticket, status: 'blocked', blocked_by: [{ id: 'i-9', identifier: 'MIR-9' }] },
      children: { stages: [], unstaged: [{ id: 'c-9', status: 'todo' }], total: 1 },
    }),
  ];
  for (const state of states) {
    for (const rule of desiredWakeups(state)) {
      assert.match(rule.instruction, HEADER, rule.name);
    }
  }
});

// ---------- fake multica convergence ----------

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
for (const name of ['description-file', 'instruction-file']) {
  if (flags[name] === undefined) continue;
  const file = resolve(cwd, flags[name]);
  if (!inCwd(file)) { process.stderr.write('--' + name + ' path resolves outside the current working directory\\n'); process.exit(1); }
  s.files = s.files ?? [];
  s.files.push(file);
}
const out = v => { process.stdout.write(JSON.stringify(v ?? {})); save(); };
const cmd = pos[0] === 'agent' ? 'agent list'
  : pos[1] === 'wakeup' ? 'issue wakeup ' + pos[2]
  : pos[1] === 'pull-requests' ? 'issue pull-requests'
  : pos[1] === 'children' ? 'issue children'
  : pos[0] === 'issue' ? 'issue ' + pos[1] : '';
const conditionFromFlags = () => {
  if (flags['until-pr'] !== undefined) return { type: 'pull_request', event: flags['until-pr'] };
  if (flags['until-children-done'] !== undefined) return { type: 'children_done' };
  if (flags['until-issue'] !== undefined) return { type: 'issue', issue_id: flags['until-issue'], state: flags['until-issue-state'] ?? 'done' };
  return null;
};
const expiry = () => {
  if (!flags['expires-in']) return null;
  const m = /^(\\d+)([mh])$/.exec(String(flags['expires-in']));
  if (!m) return null;
  return Number(m[1]) * (m[2] === 'h' ? 3600 : 60);
};
if (cmd === 'agent list') out(s.agents);
else if (cmd === 'issue get') out(s.issue);
else if (cmd === 'issue pull-requests') out(s.pull_requests);
else if (cmd === 'issue children') out(s.children);
else if (cmd === 'issue status') {
  s.issue.status = pos[3];
  out(s.issue);
} else if (cmd === 'issue update') {
  if (flags['description-file']) s.issue.description = readFileSync(resolve(cwd, flags['description-file']), 'utf8');
  if (flags['description-base-revision'] !== undefined) s.issue.description_revision = Number(s.issue.description_revision ?? 0) + 1;
  out(s.issue);
} else if (cmd === 'issue wakeup list') out(s.wakeups);
else if (cmd === 'issue wakeup create') {
  const id = 'w-' + (s.nextWakeup ?? s.wakeups.length + 1);
  s.nextWakeup = (s.nextWakeup ?? s.wakeups.length) + 1;
  const wakeup = {
    id,
    issue_id: pos[3],
    kind: flags.kind ?? 'event',
    event_types: typeof flags.event === 'string' ? flags.event.split(',') : [],
    mode: flags.mode ?? 'once',
    agent_id: flags['agent-id'],
    instruction: flags.instruction,
    condition: conditionFromFlags(),
    expiry_seconds: expiry(),
    enabled: true,
    disabled_at: null,
    created_at: '2026-01-01T00:' + String(s.wakeups.length).padStart(2, '0') + ':00Z',
  };
  s.wakeups.push(wakeup);
  out(wakeup);
} else if (cmd === 'issue wakeup update') {
  const wakeup = s.wakeups.find(w => w.id === pos[4]);
  if (!wakeup) { process.stderr.write('wakeup not found\\n'); process.exit(1); }
  wakeup.kind = flags.kind ?? 'event';
  wakeup.event_types = typeof flags.event === 'string' ? flags.event.split(',') : [];
  wakeup.mode = flags.mode ?? 'once';
  wakeup.agent_id = flags['agent-id'];
  wakeup.instruction = flags.instruction;
  wakeup.condition = conditionFromFlags();
  wakeup.expiry_seconds = expiry();
  wakeup.enabled = true;
  wakeup.disabled_at = null;
  out(wakeup);
} else if (cmd === 'issue wakeup delete') {
  s.wakeups = s.wakeups.filter(w => w.id !== pos[4]);
  out({});
} else { process.stderr.write('fake multica: unhandled ' + argv.join(' ') + '\\n'); process.exit(3); }
`;

function stateWith(over = {}) {
  const base = {
    agents: AGENTS,
    issue: {
      id: 't-1', identifier: 'MIR-1', status: 'implement', description: FIELDS(),
      assignee_type: 'agent', assignee_id: 'ag-implement', blocked_by: [], description_revision: 1,
    },
    wakeups: [],
    pull_requests: { pull_requests: [] },
    children: { stages: [], unstaged: [], total: 0 },
    calls: [],
    files: [],
  };
  return {
    ...base,
    ...over,
    issue: { ...base.issue, ...(over.issue ?? {}) },
  };
}

function fixture(initialState = stateWith()) {
  const dir = mkdtempSync(join(tmpdir(), 'flow-'));
  const fake = join(dir, 'multica');
  writeFileSync(fake, FAKE);
  chmodSync(fake, 0o755);
  const statePath = join(dir, 'state.json');
  writeFileSync(statePath, JSON.stringify(initialState, null, 2));
  const run = (args = []) => {
    const text = execFileSync(process.execPath, [FLOW, ...args], {
      cwd: dir,
      env: { ...process.env, MULTICA_CLI_PATH: fake, FAKE_MULTICA_STATE: statePath },
      encoding: 'utf8', maxBuffer: 16 * 1024 * 1024,
    });
    const start = text.indexOf('\n{');
    return JSON.parse(start === -1 ? text : text.slice(start + 1));
  };
  const state = () => JSON.parse(readFileSync(statePath, 'utf8'));
  const saveState = next => writeFileSync(statePath, JSON.stringify(next, null, 2));
  return { run, state, saveState, workdir: dir };
}

test('wake creates the desired rules, converges on a second run and headers every instruction', () => {
  const f = fixture();
  const first = f.run(['wake', 't-1']);
  assert.equal(first.status, 'applied');
  let s = f.state();
  assert.equal(s.wakeups.length, 1);
  assert.equal(norm(s.wakeups[0].instruction), canonicalGuardInstruction());
  assert.match(s.wakeups[0].instruction, HEADER);
  assert.equal(s.wakeups[0].agent_id, 'ag-triage');

  s.calls = [];
  f.saveState(s);
  const second = f.run(['wake', 't-1']);
  assert.equal(second.status, 'configured');
  assert.deepEqual(second.operations, []);
  assert.ok(!f.state().calls.some(c => /issue wakeup (create|update|delete)/.test(c)),
    'a converged second run writes nothing');

  s = f.state();
  s.issue.status = 'human_merge';
  s.pull_requests = { pull_requests: [{ state: 'open', checks_running: 0 }] };
  f.saveState(s);
  const gate = f.run(['wake', 't-1']);
  assert.equal(gate.status, 'applied');
  s = f.state();
  assert.deepEqual(s.wakeups.map(w => w.id).length, 2);
  const merged = s.wakeups.find(w => w.instruction.startsWith('[factory-wakeup:pr-merged'));
  assert.ok(merged, 'pr-merged row is created for human_merge with an open PR');
  assert.equal(merged.condition.event, 'merged');
  assert.equal(merged.agent_id, 'ag-merge');
  for (const w of s.wakeups) assert.match(w.instruction, HEADER);

  s.calls = [];
  f.saveState(s);
  assert.deepEqual(f.run(['wake', 't-1']).operations, []);
});

test('wake removes duplicates and stale factory-owned rules while leaving unrelated wakeups', () => {
  const canonical = canonicalGuardInstruction();
  const guard = extra => ({
    id: 'w-keep', issue_id: 't-1', kind: 'event', event_types: ['task.failed', 'task.cancelled'],
    mode: 'once', agent_id: 'ag-triage', instruction: canonical, condition: null,
    enabled: true, disabled_at: null, created_at: '2026-01-01T00:00:00Z', ...extra,
  });
  const f = fixture(stateWith({
    wakeups: [
      guard(),
      guard({ id: 'w-dup', created_at: '2026-01-01T00:01:00Z' }),
      {
        id: 'w-stale', issue_id: 't-1', kind: 'event', event_types: [], mode: 'once',
        agent_id: 'ag-merge', condition: { type: 'pull_request', event: 'merged' },
        instruction: '[factory-wakeup:pr-merged authority=wakeup] old rule',
        enabled: true, disabled_at: null, created_at: '2026-01-01T00:02:00Z',
      },
      {
        id: 'w-custom', issue_id: 't-1', kind: 'event', event_types: ['comment.created'], mode: 'continuous',
        agent_id: 'ag-implement', condition: null,
        instruction: 'custom reminder, not factory-owned', enabled: true, disabled_at: null,
        created_at: '2026-01-01T00:03:00Z',
      },
      {
        id: 'w-foreign', issue_id: 't-1', kind: 'event', event_types: ['comment.created'], mode: 'continuous',
        agent_id: 'ag-implement', condition: null,
        instruction: '[factory-wakeup:custom authority=wakeup] quoted but not a reconciler rule',
        enabled: true, disabled_at: null, created_at: '2026-01-01T00:04:00Z',
      },
    ],
  }));
  const result = f.run(['wake', 't-1']);
  assert.equal(result.status, 'applied');
  assert.ok(result.operations.includes('delete duplicate guard w-dup'));
  assert.ok(result.operations.includes('delete stale pr-merged w-stale'));
  const s = f.state();
  assert.deepEqual(s.wakeups.map(w => w.id).sort(), ['w-custom', 'w-foreign', 'w-keep']);
  assert.equal(s.wakeups.filter(w => w.instruction.startsWith('[factory-wakeup:guard')).length, 1);
  s.calls = [];
  f.saveState(s);
  assert.deepEqual(f.run(['wake', 't-1']).operations, [], 'second run is a no-op after cleanup');
});

test('wake adopts a legacy guard in place and updates drifted condition rules without duplicating them', () => {
  const f = fixture(stateWith({
    issue: { status: 'human_merge' },
    pull_requests: { pull_requests: [{ state: 'open' }] },
    wakeups: [
      {
        id: 'w-legacy', issue_id: 't-1', kind: 'event', event_types: ['task.failed', 'task.cancelled'],
        mode: 'once', agent_id: 'ag-triage', instruction: '[factory-guard] stale instruction',
        condition: null, enabled: true, disabled_at: null, created_at: '2026-01-01T00:00:00Z',
      },
      {
        id: 'w-pr', issue_id: 't-1', kind: 'event', event_types: [], mode: 'once',
        agent_id: 'ag-triage', condition: { type: 'pull_request', event: 'merged' },
        instruction: '[factory-wakeup:pr-merged authority=wakeup] drifted',
        enabled: true, disabled_at: null, created_at: '2026-01-01T00:01:00Z',
      },
    ],
  }));
  const result = f.run(['wake', 't-1']);
  assert.equal(result.status, 'applied');
  assert.ok(result.operations.includes('update guard w-legacy'));
  assert.ok(result.operations.includes('update pr-merged w-pr'));
  const s = f.state();
  assert.equal(s.wakeups.length, 2);
  assert.equal(s.wakeups.find(w => w.id === 'w-legacy').instruction, canonicalGuardInstruction());
  const pr = s.wakeups.find(w => w.id === 'w-pr');
  assert.equal(pr.agent_id, 'ag-merge');
  assert.match(pr.instruction, /^\[factory-wakeup:pr-merged authority=wakeup\]/);
});

test('route moves with multica issue status and reconciles wakeups for the new status', () => {
  const f = fixture(stateWith({
    issue: { status: 'verify', description: FIELDS({ risk: 'high', verify: 'yes' }) },
    pull_requests: { pull_requests: [{ state: 'open' }] },
  }));
  const result = f.run(['route', 't-1', 'pass']);
  assert.equal(result.status, 'applied');
  assert.equal(result.from, 'verify');
  assert.equal(result.to, 'human_merge');
  const s = f.state();
  assert.equal(s.issue.status, 'human_merge');
  assert.ok(s.calls.some(c => /issue status t-1 human_merge/.test(c)), 'moves through multica issue status');
  const names = s.wakeups.map(w => w.instruction.match(/^\[factory-wakeup:([^\s\]]+)/)?.[1]).sort();
  assert.deepEqual(names, ['guard', 'pr-merged']);
  for (const w of s.wakeups) assert.match(w.instruction, HEADER);

  const merged = fixture(stateWith({
    issue: { status: 'merge', description: FIELDS({ deploy: 'yes' }) },
  }));
  const routed = merged.run(['route', 't-1', 'merged']);
  assert.equal(routed.to, 'rollout');
  assert.equal(merged.state().issue.status, 'rollout');
  assert.deepEqual(merged.state().wakeups.map(w => w.instruction.startsWith('[factory-wakeup:guard')), [true]);
});

test('route refuses an integration parent advancing while a linked child is still open', () => {
  const f = fixture(stateWith({
    issue: { status: 'implement' },
    children: { stages: [], unstaged: [{ id: 'c-1', identifier: 'MIR-2', status: 'in_progress' }], total: 1 },
  }));
  assert.throws(() => f.run(['route', 't-1', 'green']),
    err => /integration parent has 1 open child ticket\(s\) and cannot advance to "review"/.test(String(err.stderr || err.message)));
  const s = f.state();
  assert.equal(s.issue.status, 'implement');
  assert.ok(!s.calls.some(c => /issue status/.test(c)), 'a refused parent advance does not move the ticket');

  const doneChild = fixture(stateWith({
    issue: { status: 'implement' },
    children: { stages: [], unstaged: [{ id: 'c-1', status: 'done', status_category: 'done' }], total: 1 },
  }));
  assert.equal(doneChild.run(['route', 't-1', 'green']).to, 'review',
    'the parent advances once every child is terminal');
});

test('route closes a child ticket at done when its PR merges into the integration parent branch', () => {
  const f = fixture(stateWith({
    issue: { status: 'merge', description: FIELDS({ deploy: 'yes', verify: 'yes' }), parent_issue_id: 'p-1' },
  }));
  const routed = f.run(['route', 't-1', 'merged']);
  assert.equal(routed.to, 'done');
  assert.equal(f.state().issue.status, 'done');
  assert.deepEqual(f.state().wakeups, []);
});

test('route clears wakeups when a terminal move completes and no-ops an advanced wakeup', () => {
  const f = fixture(stateWith({ issue: { status: 'merge', description: FIELDS() } }));
  f.run(['wake', 't-1']);
  const done = f.run(['route', 't-1', 'merged']);
  assert.equal(done.to, 'done');
  assert.equal(f.state().issue.status, 'done');
  assert.deepEqual(f.state().wakeups, [], 'terminal tickets carry no factory-owned wakeups');

  const s = f.state();
  s.calls = [];
  f.saveState(s);
  const noop = f.run(['route', 't-1', 'already-merged']);
  assert.equal(noop.moved, false);
  assert.equal(noop.reason, 'live state advanced');
  assert.ok(!f.state().calls.some(c => /issue status/.test(c)), 'advanced wakeup no-ops without a move');
});

test('route refuses a stale wakeup whose outcome is not valid from the live status', () => {
  const f = fixture(stateWith({ issue: { status: 'review' } }));
  assert.throws(() => f.run(['route', 't-1', 'already-merged']),
    err => /stale wakeup or invalid outcome "already-merged" for status "review"/.test(String(err.stderr || err.message)));
  const s = f.state();
  assert.equal(s.issue.status, 'review');
  assert.ok(!s.calls.some(c => /issue status/.test(c)));
});

test('route scoped return tokens resume only their own return block and reapply substitution', () => {
  const waiting = fixture(stateWith({
    issue: {
      status: 'human_reply',
      description: `${FIELDS()}\n## Waiting\n\npending item\nreturn: spec\n`,
    },
  }));
  assert.equal(waiting.run(['route', 't-1', 'reply-returned']).to, 'spec');

  const host = fixture(stateWith({
    issue: {
      status: 'host',
      description: `${FIELDS({ implement: 'human' })}\n## Host request\n\nreturn: implement\n`,
    },
  }));
  assert.equal(host.run(['route', 't-1', 'host-returned']).to, 'human_implement',
    'host-returned reapplies field-to-route substitution');

  const blocked = fixture(stateWith({
    issue: {
      status: 'blocked',
      description: `${FIELDS()}\n## Blocked\n\nreason: wait\nreturn: plan\n`,
    },
  }));
  assert.equal(blocked.run(['route', 't-1', 'unblocked']).to, 'plan');

  const triage = fixture(stateWith({
    issue: {
      status: 'human_triage',
      description: `${FIELDS()}\n## Human request\n\nreturn: review\n`,
    },
  }));
  assert.equal(triage.run(['route', 't-1', 'human-request-returned']).to, 'review');
});

test('route refuses terminal return columns and stale completion wakeups from other columns', () => {
  const terminalReturn = fixture(stateWith({
    issue: {
      status: 'blocked',
      description: `${FIELDS()}\n## Blocked\n\nreturn: done\n`,
    },
  }));
  assert.throws(() => terminalReturn.run(['route', 't-1', 'unblocked']),
    err => /not a returnable non-terminal column/.test(String(err.stderr || err.message)));
  assert.equal(terminalReturn.state().issue.status, 'blocked');
  assert.ok(!terminalReturn.state().calls.some(c => /issue status/.test(c)));

  const mergeReturn = fixture(stateWith({
    issue: {
      status: 'blocked',
      description: `${FIELDS({ risk: 'high', verify: 'yes' })}\n## Blocked\n\nreturn: merge\n`,
    },
  }));
  assert.equal(mergeReturn.run(['route', 't-1', 'unblocked']).to, 'verify',
    'return: merge reapplies verify substitution');

  const crossColumn = fixture(stateWith({
    issue: {
      status: 'host',
      description: `${FIELDS()}\n## Host request\n\nreturn: review\n`,
    },
  }));
  assert.throws(() => crossColumn.run(['route', 't-1', 'unblocked']),
    err => /stale wakeup or invalid outcome "unblocked" for status "host"/.test(String(err.stderr || err.message)));
  assert.equal(crossColumn.state().issue.status, 'host');

  const advanced = fixture(stateWith({ issue: { status: 'done' } }));
  const noop = advanced.run(['route', 't-1', 'unblocked']);
  assert.equal(noop.moved, false);
  assert.equal(noop.reason, 'live state advanced');
  assert.ok(!advanced.state().calls.some(c => /issue status/.test(c)));
});

test('route refuses ambiguous or fenced return keys and fails closed on missing fields', () => {
  const ambiguous = fixture(stateWith({
    issue: {
      status: 'human_reply',
      description: `${FIELDS()}\n## Waiting\n\nreturn: spec\nreturn: plan\n`,
    },
  }));
  assert.throws(() => ambiguous.run(['route', 't-1', 'reply-returned']),
    err => /ambiguous return: key/.test(String(err.stderr || err.message)));

  const fenced = fixture(stateWith({
    issue: {
      status: 'host',
      description: `${FIELDS()}\n## Host request\n\nreturn: review\n\n\`\`\`\nreturn: done\n\`\`\`\n`,
    },
  }));
  assert.equal(fenced.run(['route', 't-1', 'host-returned']).to, 'review',
    'a fenced snippet cannot supply the return key');

  const noFields = fixture(stateWith({
    issue: { status: 'review', description: '## Request\n\nno fields block\n' },
  }));
  assert.throws(() => noFields.run(['route', 't-1', 'satisfied']),
    err => /no ## Fields block/.test(String(err.stderr || err.message)));
  assert.equal(noFields.state().issue.status, 'review');
  assert.ok(!noFields.state().calls.some(c => /issue status/.test(c)));

  const partialFields = fixture(stateWith({
    issue: {
      status: 'review',
      description: '## Fields\n\n- lane: fast\n- risk: low\n',
    },
  }));
  assert.throws(() => partialFields.run(['route', 't-1', 'satisfied']),
    err => /missing deploy/.test(String(err.stderr || err.message)));
  assert.equal(partialFields.state().issue.status, 'review');
});

test('wake converges a drifted pr-checks expiry and leaves unknown factory-like headers alone', () => {
  const state = stateWith({
    issue: { status: 'merge' },
    pull_requests: { pull_requests: [{ state: 'open', checks_running: 1, checks_total: 1 }] },
  });
  const rules = desiredWakeups({
    ticket: state.issue,
    agents: AGENTS,
    wakeups: [],
    pullRequests: state.pull_requests,
    children: state.children,
  });
  const guard = rules.find(r => r.name === 'guard');
  const checks = rules.find(r => r.name === 'pr-checks');
  const seed = id => ({
    id, issue_id: 't-1', kind: 'event', mode: 'once', agent_id: 'ag-merge',
    event_types: [], condition: { type: 'pull_request', event: 'checks' },
    instruction: checks.instruction, expiry_seconds: null, enabled: true, disabled_at: null,
    created_at: '2026-01-01T00:00:00Z',
  });
  state.wakeups = [
    {
      id: 'w-guard', issue_id: 't-1', kind: 'event', mode: 'once', agent_id: 'ag-triage',
      event_types: ['task.failed', 'task.cancelled'], condition: null,
      instruction: guard.instruction, enabled: true, disabled_at: null,
      created_at: '2026-01-01T00:00:00Z',
    },
    seed('w-checks'),
  ];
  const f = fixture(state);
  const result = f.run(['wake', 't-1']);
  assert.equal(result.status, 'applied');
  assert.ok(result.operations.includes('update pr-checks w-checks'));
  assert.equal(f.state().wakeups.find(w => w.id === 'w-checks').expiry_seconds, 7200);
  assert.deepEqual(f.run(['wake', 't-1']).operations, []);
});

test('field validates and writes the fields block plus a one-line reason, cleaning temp files', () => {
  const f = fixture();
  const result = f.run(['field', 't-1', 'set', 'risk', 'high', '--reason', 'touches auth [see](mention://member/x)']);
  assert.equal(result.status, 'applied');
  assert.equal(result.from, 'low');
  assert.equal(result.to, 'high');
  const s = f.state();
  assert.equal(parseFields(s.issue.description).risk, 'high');
  assert.match(s.issue.description, /## Field revisions[\s\S]*- risk low -> high: touches auth/);
  assert.ok(!s.issue.description.includes('[see](mention://member/x)'), 'reason markdown and mention links are escaped');
  assert.ok(s.calls.some(c => c.includes('issue update t-1 --description-file')));
  assert.equal(s.issue.description_revision, 2);
  assert.deepEqual(readdirSync(f.workdir).filter(x => x.startsWith('.factory-flow-')), [],
    'temporary description file is removed');
  assert.deepEqual(s.files.length, 1);

  const noop = f.run(['field', 't-1', 'set', 'risk', 'high', '--reason', 'same value']);
  assert.equal(noop.status, 'configured');
});

test('field rejects unknown keys, invalid values and a missing reason before writing', () => {
  const f = fixture();
  assert.throws(() => f.run(['field', 't-1', 'set', 'risk', 'maybe', '--reason', 'x']),
    err => /invalid risk value/.test(String(err.stderr || err.message)));
  assert.throws(() => f.run(['field', 't-1', 'set', 'bogus', 'yes', '--reason', 'x']),
    err => /unknown field/.test(String(err.stderr || err.message)));
  assert.throws(() => f.run(['field', 't-1', 'set', 'risk', 'high']),
    err => /--reason/.test(String(err.stderr || err.message)));
  assert.ok(!f.state().calls.some(c => c.includes('issue update')));
});
