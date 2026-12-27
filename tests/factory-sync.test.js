import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { chmodSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const SYNC = join(ROOT, 'factory/sync.js');
const MCP_ASSIGN = join(ROOT, 'factory/mcp-assign.js');
const CFG = JSON.parse(readFileSync(join(ROOT, 'factory/config.json'), 'utf8'));
const DECLARED_SKILLS = CFG.skills.map(s => s.name).sort();
const CHANGE_KEYS = CFG.columns.filter(c => !c.system).map(c => c.key);
const ALL_COLUMN_KEYS = CFG.columns.map(c => c.key);
const LEGACY_SKILLS = ['code-review', 'epic', 'pr', 'retro', 'setup-multica-project', 'to-spec', 'to-tickets', 'wayfinder'];
const LEGACY_ONLY_SKILLS = LEGACY_SKILLS.filter(name => !DECLARED_SKILLS.includes(name));
const LEGACY_LABELS = ['bug', 'enhancement', 'has-human-implementer', 'has-human-release', 'has-human-spec',
  'has-loop', 'wayfinder:map', 'wayfinder:research', 'wayfinder:prototype', 'wayfinder:grilling', 'wayfinder:task',
  'human-assigned', 'manual-merge', 'ready-for-agent', 'ready-for-human', 'needs-triage', 'needs-info', 'wontfix'];

/** A stateful stand-in for the `multica` CLI: sync reads live state first and writes only what
 *  differs, so the test proves the plan, the apply, and the zero-operation convergence. */
const FAKE = `#!/usr/bin/env node
import { readFileSync, writeFileSync } from 'node:fs';
const path = process.env.FAKE_MULTICA_STATE;
const s = JSON.parse(readFileSync(path, 'utf8'));
const save = () => writeFileSync(path, JSON.stringify(s, null, 2));
const argv = process.argv.slice(2);
const has = name => argv.includes('--' + name);
const flag = name => { const i = argv.indexOf('--' + name); if (i === -1) return undefined; const v = argv[i + 1]; return v === undefined || v.startsWith('--') ? true : v; };
const pos = [];
for (let i = 0; i < argv.length; i++) {
  const a = argv[i];
  if (a.startsWith('--')) { if (argv[i + 1] !== undefined && !argv[i + 1].startsWith('--')) i++; continue; }
  pos.push(a);
}
const out = v => { process.stdout.write(JSON.stringify(v ?? {})); save(); };
const ids = (prefix, n) => prefix + n;
const cmd = pos.slice(0, 2).join(' ');

if (cmd === 'user profile') out(s.user);
else if (cmd === 'runtime list') out(s.runtimes);
else if (cmd === 'issue-status list') out(s.statuses);
else if (cmd === 'issue-status create') {
  const st = { id: ids('st-', s.statuses.length + 1), key: flag('key'), name: flag('name'), category: flag('category'), color: flag('color'), icon: flag('icon') };
  s.statuses.push(st); out(st);
} else if (cmd === 'issue-status update') {
  const st = s.statuses.find(x => x.key === pos[2]); Object.assign(st, { name: flag('name'), color: flag('color') ?? st.color, icon: flag('icon') ?? st.icon }); out(st);
} else if (cmd === 'agent list') out(s.agents.map(({ instructions, ...row }) => row));
else if (cmd === 'agent get') out(s.agents.find(x => x.id === pos[2]));
else if (cmd === 'agent create') {
  const a = { id: ids('ag-', s.agents.length + 1), name: flag('name'), description: flag('description'), instructions: flag('instructions'),
    runtime_id: flag('runtime-id'), model: flag('model'), thinking_level: flag('thinking-level'),
    max_concurrent_tasks: Number(flag('max-concurrent-tasks') ?? 6),
    permission_mode: flag('permission-mode'), invocation_targets: has('public-to-workspace') ? [{ target_type: 'workspace' }] : [],
    skills: [], archived_at: null };
  s.agents.push(a); out(a);
} else if (cmd === 'agent update') {
  const a = s.agents.find(x => x.id === pos[2]);
  a.instructions = flag('instructions'); a.description = flag('description'); a.runtime_id = flag('runtime-id');
  a.model = flag('model'); a.thinking_level = flag('thinking-level'); a.permission_mode = flag('permission-mode');
  if (has('max-concurrent-tasks')) a.max_concurrent_tasks = Number(flag('max-concurrent-tasks'));
  if (has('public-to-workspace')) a.invocation_targets = [{ target_type: 'workspace' }];
  out(a);
} else if (cmd === 'agent archive') {
  const a = s.agents.find(x => x.id === pos[2]); a.archived_at = '2026-01-01T00:00:00Z'; out(a);
} else if (cmd === 'agent skills' && pos[2] === 'list') {
  out(s.agents.find(x => x.id === pos[3]).skills);
} else if (cmd === 'agent skills' && pos[2] === 'set') {
  const a = s.agents.find(x => x.id === pos[3]);
  if (!argv.includes('--skill-ids')) { process.stderr.write("--skill-ids is required (comma-separated skill IDs; use --skill-ids '' to clear all)\\n"); process.exit(1); }
  const raw = flag('skill-ids');
  const wanted = raw ? String(raw).split(',') : [];
  a.skills = s.skills.filter(x => wanted.includes(x.id)).map(x => ({ id: x.id, name: x.name, description: x.description, enabled: true }));
  out(a.skills);
} else if (cmd === 'workspace list') out([{ id: 'ws-1', name: 'workspace', slug: 'workspace' }]);
else if (cmd === 'workspace mcp' && pos[2] === 'list') out(s.mcp_servers ?? []);
else if (cmd === 'agent mcp' && pos[2] === 'list') out((s.agent_mcp ?? {})[pos[3]] ?? []);
else if (cmd === 'agent mcp' && pos[2] === 'add') {
  const server = (s.mcp_servers ?? []).find(x => x.id === pos[4]);
  if (!server) { process.stderr.write('workspace MCP server not found\\n'); process.exit(1); }
  const list = ((s.agent_mcp ??= {})[pos[3]] ??= []);
  if (!list.some(x => x.id === server.id)) list.push({ id: server.id, name: server.name, transport: server.transport, enabled: true });
  out(list);
} else if (cmd === 'agent mcp' && pos[2] === 'enable') {
  const list = ((s.agent_mcp ??= {})[pos[3]] ??= []);
  const entry = list.find(x => x.id === pos[4]);
  if (entry) entry.enabled = true;
  out(list);
} else if (cmd === 'agent mcp' && pos[2] === 'disable') {
  const list = ((s.agent_mcp ??= {})[pos[3]] ??= []);
  const entry = list.find(x => x.id === pos[4]);
  if (entry) entry.enabled = false;
  out(list);
} else if (cmd === 'agent mcp' && pos[2] === 'remove') {
  s.agent_mcp = s.agent_mcp ?? {};
  s.agent_mcp[pos[3]] = (s.agent_mcp[pos[3]] ?? []).filter(x => x.id !== pos[4]);
  out(s.agent_mcp[pos[3]]);
} else if (cmd === 'skill list') out(s.skills);
else if (cmd === 'skill get') {
  const k = s.skills.find(x => x.id === pos[2]); out({ ...k, revision: k.revision ?? 1 });
} else if (cmd === 'skill create') {
  const k = { id: ids('sk-', s.skills.length + 1), name: flag('name'), description: flag('description'), content: readFileSync(flag('content-file'), 'utf8'), revision: 1 };
  s.skills.push(k); out(k);
} else if (cmd === 'skill update') {
  const k = s.skills.find(x => x.id === pos[2]);
  k.content = readFileSync(flag('content-file'), 'utf8'); k.description = flag('description'); k.revision = (k.revision ?? 1) + 1; out(k);
} else if (cmd === 'skill delete') {
  if (!has('yes')) { process.stderr.write('confirmation required; pass --yes\\n'); process.exit(1); }
  const id = pos[2];
  const removed = s.skills.find(x => x.id === id);
  s.skills = s.skills.filter(x => x.id !== id);
  if (removed) for (const a of s.agents) a.skills = (a.skills ?? []).filter(x => x.id !== id);
  out({});
} else if (cmd === 'workflow list') out(s.workflows.map(w => ({ id: w.id, name: w.name, is_default: Boolean(w.is_default) })));
else if (cmd === 'workflow create') {
  const keys = JSON.parse(readFileSync(flag('steps-file'), 'utf8')).map(x => x.status_key);
  const w = { id: ids('wf-', s.workflows.length + 1), name: flag('name'), description: flag('description'),
    steps: keys.map(status_key => ({ status_key, handler: { type: 'none', id: null }, instructions: '', route_by_instructions: false, next_status_key: null })) };
  s.workflows.push(w); out(w);
} else if (cmd === 'workflow get') out(s.workflows.find(x => x.id === pos[2]));
else if (cmd === 'workflow update') {
  const w = s.workflows.find(x => x.id === pos[2]);
  if (flag('description')) w.description = flag('description');
  if (flag('steps-file')) {
    w.steps = JSON.parse(readFileSync(flag('steps-file'), 'utf8'));
  }
  out(w);
} else if (cmd === 'workflow handoff') {
  const w = s.workflows.find(x => x.id === pos[3]);
  const step = w.steps.find(x => x.status_key === pos[4]);
  const h = flag('handler');
  const member = h === s.user.id;
  step.handler = member ? { type: 'member', id: h } : { type: 'agent', id: s.agents.find(x => x.name === h)?.id ?? null };
  step.instructions = readFileSync(flag('instructions-file'), 'utf8');
  step.route_by_instructions = has('route-by-instructions');
  step.next_status_key = flag('next') ?? null;
  out(step);
} else if (cmd === 'workflow delete') { s.workflows = s.workflows.filter(x => x.id !== pos[2]); out({}); }
else if (cmd === 'project list') out(has('archived') ? (s.archived_projects ?? []) : s.projects);
else if (cmd === 'project workflow' && pos[2] === 'get') {
  const p = [...s.projects, ...(s.archived_projects ?? [])].find(x => x.id === pos[3]); out({ id: p.workflow_id ?? null });
} else if (cmd === 'project workflow' && pos[2] === 'set') {
  const p = [...s.projects, ...(s.archived_projects ?? [])].find(x => x.id === pos[3]);
  const w = s.workflows.find(x => x.name === pos[4]);
  p.workflow_id = w?.id ?? null; out({});
} else if (cmd === 'autopilot list') out({ autopilots: s.autopilots });
else if (cmd === 'autopilot create') {
  const ap = { id: ids('ap-', s.autopilots.length + 1), title: flag('title'), description: flag('description'),
    execution_mode: flag('mode'), status: 'active', assignee_id: s.agents.find(x => x.name === flag('agent'))?.id ?? null, triggers: [] };
  s.autopilots.push(ap); out({ autopilot: ap });
} else if (cmd === 'autopilot get') out({ autopilot: s.autopilots.find(x => x.id === pos[2]) });
else if (cmd === 'autopilot update') {
  const ap = s.autopilots.find(x => x.id === pos[2]);
  if (flag('description')) ap.description = flag('description');
  if (flag('agent')) ap.assignee_id = s.agents.find(x => x.name === flag('agent'))?.id ?? ap.assignee_id;
  if (flag('mode')) ap.execution_mode = flag('mode');
  if (flag('status')) ap.status = flag('status');
  out({ autopilot: ap });
} else if (cmd === 'autopilot delete') { if (has('output')) { process.stderr.write('unknown flag: --output\\n'); process.exit(1); } s.autopilots = s.autopilots.filter(x => x.id !== pos[2]); out({}); }
else if (cmd === 'autopilot trigger-list') out({ triggers: s.autopilots.find(x => x.id === pos[2]).triggers });
else if (cmd === 'autopilot trigger-add') {
  const ap = s.autopilots.find(x => x.id === pos[2]);
  const t = { id: ids('tr-', (s.triggers ?? 0) + 1), kind: flag('kind'), cron_expression: flag('cron'), timezone: flag('timezone'), enabled: true, label: flag('label') };
  s.triggers = (s.triggers ?? 0) + 1; ap.triggers.push(t); out(t);
} else if (cmd === 'autopilot trigger-update') {
  const ap = s.autopilots.find(x => x.id === pos[2]); const t = ap.triggers.find(x => x.id === pos[3]);
  t.cron_expression = flag('cron'); t.timezone = flag('timezone'); if (has('enabled')) t.enabled = true; out(t);
} else if (cmd === 'autopilot trigger-delete') {
  const ap = s.autopilots.find(x => x.id === pos[2]); ap.triggers = ap.triggers.filter(x => x.id !== pos[3]); out({});
} else if (cmd === 'label list') out(s.labels);
else if (cmd === 'label delete') { s.labels = s.labels.filter(x => x.id !== pos[2]); out({}); }
else { process.stderr.write('fake multica: unhandled ' + argv.join(' ') + '\\n'); process.exit(3); }
`;

function fixture(t) {
  const dir = mkdtempSync(join(tmpdir(), 'factory-sync-'));
  const fake = join(dir, 'multica');
  writeFileSync(fake, FAKE);
  chmodSync(fake, 0o755);
  const statePath = join(dir, 'state.json');
  writeFileSync(statePath, JSON.stringify({
    user: { id: 'u1', name: 'owner' },
    runtimes: [
      { id: 'rt-pi', provider: 'pi', status: 'online', created_at: '2026-01-01T00:00:00Z' },
      { id: 'rt-dsh', provider: 'dsh', status: 'online', created_at: '2026-01-01T00:00:00Z' },
    ],
    agents: [
      { id: 'ag-old-planner', name: 'planner', instructions: 'old', description: 'old', runtime_id: 'rt-pi', model: '', thinking_level: '', permission_mode: 'private', invocation_targets: [], skills: [], archived_at: null },
      { id: 'ag-old-impl', name: 'implementer', instructions: 'old', description: 'old', runtime_id: 'rt-pi', model: '', thinking_level: '', permission_mode: 'private', invocation_targets: [], skills: [], archived_at: null },
    ],
    statuses: [{ id: 'st-blocked', key: 'blocked', name: 'Blocked', category: 'backlog', color: '#64748b', icon: 'circle' }],
    mcp_servers: [{ id: 'mcp-codegraph', name: 'codegraph', transport: 'stdio' }],
    agent_mcp: {},
    skills: LEGACY_SKILLS.map((name, i) => ({ id: `sk-old-${i + 1}`, name, description: 'legacy', content: 'legacy', revision: 1 })),
    labels: LEGACY_LABELS.map((name, i) => ({ id: `lb-${i + 1}`, name })),
    workflows: [
      { id: 'wf-default', name: 'Default', is_default: true, description: '',
        steps: ['backlog', 'todo', 'in_progress', 'in_review', ...CHANGE_KEYS, 'awaiting_merge', 'blocked', 'done', 'cancelled']
          .map(status_key => ({ status_key, handler: { type: 'none' }, instructions: '', route_by_instructions: false, next_status_key: null })) },
      { id: 'wf-old', name: 'Factory', description: 'old', steps: [] },
    ],
    projects: [
      { id: 'p-ws', title: 'multica-workspace', workflow_id: null },
      { id: 'p-other', title: 'other-workspace', workflow_id: null },
      { id: 'p-old', title: 'legacy-project', workflow_id: 'wf-old' },
    ],
    archived_projects: [
      { id: 'p-arch', title: 'archived-legacy-project', workflow_id: 'wf-old' },
    ],
    autopilots: [
      { id: 'ap-old', title: 'Daily catalog sync', description: 'old', execution_mode: 'run_only', status: 'paused', assignee_id: null, triggers: [] },
    ],
  }));
  const exec = (script, args) => execFileSync(process.execPath, [script, ...args], {
    env: { ...process.env, MULTICA_CLI_PATH: fake, FAKE_MULTICA_STATE: statePath },
    encoding: 'utf8', maxBuffer: 16 * 1024 * 1024,
  });
  const run = (args) => {
    const text = exec(SYNC, args);
    const start = text.indexOf('\n{');
    return JSON.parse(start === -1 ? text : text.slice(start + 1));
  };
  const mcpAssign = (args = []) => {
    const text = exec(MCP_ASSIGN, args);
    const start = text.indexOf('\n{');
    return JSON.parse(start === -1 ? text : text.slice(start + 1));
  };
  const state = () => JSON.parse(readFileSync(statePath, 'utf8'));
  const cli = (args) => JSON.parse(execFileSync(fake, args, {
    env: { ...process.env, FAKE_MULTICA_STATE: statePath },
    encoding: 'utf8',
  }));
  return { run, mcpAssign, state, statePath, cli };
}

test('factory sync plans, applies and converges to zero operations', t => {
  const f = fixture(t);
  const plan = f.run([]);
  assert.equal(plan.status, 'pending');
  assert.ok(plan.operations.some(op => op.startsWith('status create triage')));
  assert.ok(plan.operations.some(op => op.startsWith('agent create general')));
  assert.ok(!plan.operations.some(op => op.startsWith('mcp ')), 'sync never claims an MCP assignment');
  assert.equal(plan.humanLane.recipe, 'just mcp-assign');
  assert.ok(plan.humanLane.pendingMCPAssignments.includes('general: codegraph'));
  assert.ok(plan.operations.some(op => op.startsWith('skill set general')));
  assert.equal(f.state().agents.length, 2, 'dry run writes nothing');

  const applied = f.run(['--apply']);
  assert.equal(applied.status, 'applied');
  const afterApply = f.state();
  for (const a of CFG.agents) {
    const created = afterApply.agents.find(x => x.name === a.name);
    assert.equal((afterApply.agent_mcp[created.id] ?? []).length, 0,
      `${a.name} is created without an MCP assignment`);
  }
  const assigned = f.mcpAssign();
  assert.equal(assigned.status, 'applied');
  assert.ok(assigned.operations.includes('workspace/general: add codegraph'));
  const converged = f.run([]);
  assert.equal(converged.status, 'configured');
  assert.deepEqual(converged.operations, []);

  const s = f.state();
  const general = s.agents.find(a => a.name === 'general');
  assert.equal(general.runtime_id, 'rt-dsh');
  assert.equal(general.thinking_level, 'high');
  assert.ok(general.skills.some(k => k.name === 'prototype'));
  assert.equal(s.agents.find(a => a.name === 'spec').thinking_level, 'max');
  assert.equal(s.agents.find(a => a.name === 'review').thinking_level, 'max');
  assert.equal(s.agents.find(a => a.name === 'verify').thinking_level, 'high');
  assert.equal(s.agents.find(a => a.name === 'triage').max_concurrent_tasks, 1);
  assert.equal(s.agents.find(a => a.name === 'merge').max_concurrent_tasks, 1);
  assert.equal(s.agents.find(a => a.name === 'host').max_concurrent_tasks, 1);
  assert.equal(s.agents.find(a => a.name === 'rollout').max_concurrent_tasks, 1);
  assert.equal(s.agents.find(a => a.name === 'general').runtime_id, 'rt-dsh');
  assert.ok(general.skills.some(k => k.name === 'review'));
  assert.equal(s.agents.find(a => a.name === 'implement').max_concurrent_tasks, 50);
  for (const a of CFG.agents) {
    const assigned = s.agents.find(x => x.name === a.name);
    const entry = (s.agent_mcp[assigned.id] ?? []).find(x => x.name === 'codegraph');
    assert.ok(entry, `${a.name} is assigned the codegraph MCP server`);
    assert.equal(entry.enabled, true, `${a.name} has codegraph enabled`);
  }
  assert.equal(s.statuses.find(x => x.key === 'review').color, '#eab308');
  assert.equal(s.statuses.find(x => x.key === 'review').icon, 'three_quarters');
  assert.deepEqual(s.autopilots.map(a => a.title).sort(), ['Daily catalog sync', 'Factory sync'],
    'sync creates only the declared Factory sync autopilot');
  assert.ok(!s.autopilots.some(a => /sweep/i.test(a.title)),
    'sync creates no sweep autopilot');
  const change = s.workflows.find(w => w.name === 'Change');
  const replyStep = change.steps.find(st => st.status_key === 'human_reply');
  assert.equal(replyStep.handler.type, 'member', 'human_reply is provisioned with the member handler');
  assert.equal(replyStep.handler.id, 'u1');
  assert.equal(replyStep.next_status_key, null, 'human_reply has no fixed next');
  assert.equal(replyStep.route_by_instructions, false);
  assert.match(replyStep.instructions, /## Waiting/);
  const sync = s.autopilots.find(a => a.title === 'Factory sync');
  assert.equal(sync.status, 'active');
  assert.equal(sync.assignee_id, s.agents.find(a => a.name === 'general').id);
  assert.equal(sync.triggers.length, 1);
  assert.equal(sync.triggers[0].cron_expression, '0 8 * * *');
  assert.match(sync.description, /release tag/);
  assert.ok(!sync.description.includes('{{'), 'no template token survives rendering');
});

test('factory sync reports configured when agent list omits instructions', t => {
  const f = fixture(t);
  f.run(['--apply']);
  f.mcpAssign();
  const rows = f.cli(['agent', 'list', '--output', 'json']);
  assert.ok(rows.length > 0);
  assert.ok(rows.every(row => !Object.hasOwn(row, 'instructions')),
    'the fake agent list rows omit instructions like the real CLI');
  const general = rows.find(row => row.name === 'general');
  const detail = f.cli(['agent', 'get', general.id, '--output', 'json']);
  assert.match(detail.instructions, /## Vocabulary/, 'agent get returns the stored instructions');

  const plan = f.run([]);
  assert.equal(plan.status, 'configured');
  assert.deepEqual(plan.operations, []);
});

test('factory sync leaves autopilot enabled status owned by the workspace', t => {
  const f = fixture(t);
  f.run(['--apply']);
  f.mcpAssign();
  const setStatus = (title, status) => {
    const s = f.state();
    s.autopilots.find(a => a.title === title).status = status;
    writeFileSync(f.statePath, JSON.stringify(s, null, 2));
  };

  setStatus('Factory sync', 'paused');
  const pausedPlan = f.run([]);
  assert.deepEqual(pausedPlan.operations, [], 'a paused Factory sync is already configured');
  f.run(['--apply']);
  assert.equal(f.state().autopilots.find(a => a.title === 'Factory sync').status, 'paused',
    'pausing Factory sync persists across sync runs');

  setStatus('Factory sync', 'active');
  const enabledPlan = f.run([]);
  assert.deepEqual(enabledPlan.operations, [], 'an enabled Factory sync is already configured');
  f.run(['--apply']);
  assert.equal(f.state().autopilots.find(a => a.title === 'Factory sync').status, 'active',
    'enabling Factory sync persists across sync runs');
});

test('factory sync clears a stale skill assignment with --skill-ids \'\'', t => {
  const f = fixture(t);
  f.run(['--apply']);
  f.mcpAssign();
  const s = f.state();
  const host = s.agents.find(a => a.name === 'host');
  const change = s.skills.find(k => k.name === 'change');
  host.skills = [{ id: change.id, name: change.name, description: change.description, enabled: true }];
  writeFileSync(f.statePath, JSON.stringify(s, null, 2));

  const plan = f.run([]);
  assert.ok(plan.operations.includes('skill set host: change -> (none)'));
  f.run(['--apply']);
  assert.deepEqual(f.state().agents.find(a => a.name === 'host').skills, []);
  assert.deepEqual(f.run([]).operations, []);
});

test('factory sync --retire is idempotent and leaves the old planner untouched', t => {
  const f = fixture(t);
  f.run(['--apply']);
  f.mcpAssign();
  const retired = f.run(['--apply', '--retire']);
  assert.ok(retired.operations.some(op => op.startsWith('retire project legacy-project')));
  assert.ok(retired.operations.some(op => op.startsWith('retire project archived-legacy-project')));
  assert.ok(retired.operations.some(op => op === 'retire workflow delete Factory'));
  assert.ok(retired.operations.some(op => op === 'retire agent archive implementer'));
  assert.ok(retired.operations.some(op => op === 'retire autopilot delete Daily catalog sync'));
  assert.ok(retired.operations.some(op => op === 'retire label delete bug'));
  const s = f.state();
  assert.equal(s.projects.find(p => p.id === 'p-old').workflow_id, s.workflows.find(w => w.name === 'Change').id);
  assert.equal(s.archived_projects.find(p => p.id === 'p-arch').workflow_id, s.workflows.find(w => w.name === 'Change').id);
  assert.equal(s.agents.find(a => a.name === 'planner').archived_at, null);
  assert.ok(s.agents.find(a => a.name === 'implementer').archived_at);
  assert.equal(s.workflows.some(w => w.name === 'Factory'), false);
  assert.equal(s.labels.length, 0);

  const again = f.run(['--retire']);
  assert.equal(again.status, 'configured');
  assert.deepEqual(again.operations, []);
});

test('project bindings come only from --project and are preflighted before any write', t => {
  const f = fixture(t);
  const plan = f.run([]);
  assert.deepEqual(plan.projects, []);
  assert.ok(!plan.operations.some(op => op.startsWith('project workflow set ')));

  const f2 = fixture(t);
  f2.run(['--apply']);
  f2.mcpAssign();
  let s = f2.state();
  assert.equal(s.projects.find(p => p.id === 'p-ws').workflow_id, null, 'the catalogue dev project is not bound implicitly');
  assert.equal(s.projects.find(p => p.id === 'p-other').workflow_id, null);

  const bound = f2.run(['--apply', '--project', 'other-workspace']);
  assert.ok(bound.operations.includes('project workflow set other-workspace -> Change'));
  s = f2.state();
  assert.equal(s.projects.find(p => p.id === 'p-other').workflow_id, s.workflows.find(w => w.name === 'Change').id);
  assert.equal(s.projects.find(p => p.id === 'p-ws').workflow_id, null);
  assert.deepEqual(f2.run(['--project', 'other-workspace']).operations, []);

  const f3 = fixture(t);
  const before = f3.state();
  assert.throws(() => f3.run(['--apply', '--project', 'missing-project']),
    err => /project not found: missing-project/.test(String(err.stderr || err.message)));
  assert.deepEqual(f3.state(), before, 'an unknown project refuses before any write');
});

test('factory sync refuses before any write when the workspace MCP library lacks codegraph', t => {
  const f = fixture(t);
  const seeded = f.state();
  seeded.mcp_servers = seeded.mcp_servers.filter(s => s.name !== 'codegraph');
  writeFileSync(f.statePath, JSON.stringify(seeded, null, 2));
  const before = f.state();
  assert.throws(() => f.run(['--apply']),
    err => /workspace MCP library has no codegraph entry/.test(String(err.stderr || err.message)) &&
      /human lane/.test(String(err.stderr || err.message)));
  assert.deepEqual(f.state(), before, 'the missing library entry refuses before any write');
});

test('factory sync refuses before any write when a declared MCP assignment is missing or disabled and names the recipe', t => {
  const f = fixture(t);
  f.run(['--apply']);
  const beforeMissing = f.state();
  assert.throws(() => f.run(['--apply']),
    err => /human lane/.test(String(err.stderr || err.message)) &&
      /just mcp-assign/.test(String(err.stderr || err.message)) &&
      /general: codegraph missing/.test(String(err.stderr || err.message)));
  assert.deepEqual(f.state(), beforeMissing, 'a missing assignment refuses before any write');

  f.mcpAssign();
  let s = f.state();
  const general = s.agents.find(a => a.name === 'general');
  const triage = s.agents.find(a => a.name === 'triage');
  s.agent_mcp[general.id].find(x => x.name === 'codegraph').enabled = false;
  delete s.agent_mcp[triage.id];
  writeFileSync(f.statePath, JSON.stringify(s, null, 2));

  const beforeBroken = f.state();
  assert.throws(() => f.run(['--apply']),
    err => /just mcp-assign/.test(String(err.stderr || err.message)) &&
      /general: codegraph disabled/.test(String(err.stderr || err.message)) &&
      /triage: codegraph missing/.test(String(err.stderr || err.message)));
  assert.deepEqual(f.state(), beforeBroken, 'disabled and missing assignments refuse before any write');

  const recipe = f.mcpAssign();
  assert.ok(recipe.operations.includes('workspace/general: enable codegraph'));
  assert.ok(recipe.operations.includes('workspace/triage: add codegraph'));
  s = f.state();
  assert.equal(s.agent_mcp[general.id].find(x => x.name === 'codegraph').enabled, true);
  assert.ok(s.agent_mcp[triage.id].some(x => x.name === 'codegraph' && x.enabled));
  assert.deepEqual(f.run([]).operations, []);
});

test('factory sync converges workspace skills to the declared catalogue', t => {
  const f = fixture(t);
  const plan = f.run([]);
  for (const name of LEGACY_ONLY_SKILLS) assert.ok(plan.operations.includes(`skill delete ${name}`), name);
  assert.ok(plan.operations.includes('skill delete epic'), 'the undeclared legacy epic skill is deleted');

  const applied = f.run(['--apply']);
  assert.equal(applied.status, 'applied');
  f.mcpAssign();
  const s = f.state();
  assert.deepEqual(s.skills.map(k => k.name).sort(), DECLARED_SKILLS);
  for (const name of LEGACY_ONLY_SKILLS) assert.ok(!s.skills.some(k => k.name === name), `${name} is removed`);
  assert.ok(!s.skills.some(k => k.name === 'epic'), 'the undeclared legacy epic skill is removed');
  assert.ok(s.skills.some(k => k.name === 'integration-parent'), 'the declared integration-parent skill remains');
  assert.ok(s.skills.some(k => k.name === 'project'), 'the declared project skill remains');
  assert.deepEqual(f.run([]).operations, []);
});

test('factory sync --retire removes the complete legacy skill and label set', t => {
  const f = fixture(t);
  const planned = f.run(['--retire']);
  for (const name of LEGACY_ONLY_SKILLS) assert.ok(planned.operations.includes(`retire skill delete ${name}`), name);
  assert.ok(planned.operations.includes('retire skill delete epic'),
    'retire deletes the undeclared legacy epic skill');
  assert.ok(!planned.operations.includes('retire skill delete integration-parent'),
    'retire keeps the declared factory-local integration-parent skill');
  for (const name of LEGACY_LABELS) assert.ok(planned.operations.includes(`retire label delete ${name}`), name);

  f.run(['--apply', '--retire']);
  f.mcpAssign();
  const s = f.state();
  assert.deepEqual(s.skills.map(k => k.name).sort(), DECLARED_SKILLS);
  assert.deepEqual(s.labels, []);
  for (const name of LEGACY_ONLY_SKILLS) assert.ok(!s.skills.some(k => k.name === name), `${name} is removed`);
  assert.ok(s.skills.some(k => k.name === 'integration-parent'),
    'the declared factory-local integration-parent skill remains');
  for (const name of LEGACY_LABELS) assert.ok(!s.labels.some(l => l.name === name), `${name} is removed`);
  assert.deepEqual(f.run(['--retire']).operations, []);
});

test('factory sync removes Change statuses from the Default workflow and keeps its other columns', t => {
  const f = fixture(t);
  const seeded = f.state();
  const defaultStep = seeded.workflows.find(w => w.name === 'Default').steps.find(st => st.status_key === 'in_progress');
  Object.assign(defaultStep, {
    handler: { type: 'agent', id: 'ag-old-impl' },
    instructions: 'keep this configured step',
    route_by_instructions: true,
    next_status_key: 'in_review',
  });
  writeFileSync(f.statePath, JSON.stringify(seeded, null, 2));

  const before = f.state();
  const plan = f.run([]);
  assert.ok(plan.operations.some(op => op.startsWith('workflow update Default: steps ')));
  assert.ok(plan.operations.some(op => op.startsWith('workflow create Change')));
  assert.ok(!plan.operations.some(op => /status (?:create|update) blocked/.test(op)),
    'the built-in blocked status is not touched');
  assert.ok(!plan.operations.some(op => /blocked/.test(op) && !op.startsWith('workflow update Default')),
    'no declaration change targets the removed blocked workflow step');
  assert.ok(f.state().workflows.find(w => w.name === 'Default').steps.some(st => st.status_key === 'triage'));
  assert.deepEqual(f.state().statuses, before.statuses, 'dry run writes nothing');

  f.run(['--apply']);
  f.mcpAssign();
  const s = f.state();
  const def = s.workflows.find(w => w.name === 'Default');
  assert.equal(def.is_default, true);
  const keys = def.steps.map(st => st.status_key);
  for (const key of CHANGE_KEYS) assert.ok(!keys.includes(key), `Default still carries ${key}`);
  assert.deepEqual(keys, ['backlog', 'todo', 'in_progress', 'in_review', 'awaiting_merge', 'blocked', 'done', 'cancelled']);
  assert.deepEqual(def.steps.find(st => st.status_key === 'in_progress'), defaultStep);
  assert.deepEqual(s.statuses.find(st => st.key === 'blocked'), before.statuses.find(st => st.key === 'blocked'),
    'the built-in blocked status stays untouched in the workspace catalog');
  const change = s.workflows.find(w => w.name === 'Change');
  assert.deepEqual(change.steps.map(st => st.status_key), ALL_COLUMN_KEYS);
  assert.ok(!change.steps.some(st => st.status_key === 'blocked'),
    'the Change workflow carries no blocked step');
  assert.deepEqual(f.run([]).operations, []);
});

test('factory sync dry run removes only the blocked Change workflow step and converges on repeat', t => {
  const f = fixture(t);
  f.run(['--apply']);
  f.mcpAssign();
  const seeded = f.state();
  const change = seeded.workflows.find(w => w.name === 'Change');
  const blockedIndex = change.steps.findIndex(st => st.status_key === 'human_reply') + 1;
  change.steps.splice(blockedIndex, 0, {
    status_key: 'blocked', handler: { type: 'none' }, instructions: '',
    route_by_instructions: false, next_status_key: null,
  });
  const blockedStatus = seeded.statuses.find(st => st.key === 'blocked');
  const defaultKeys = seeded.workflows.find(w => w.name === 'Default').steps.map(st => st.status_key);
  writeFileSync(f.statePath, JSON.stringify(seeded, null, 2));

  const plan = f.run([]);
  assert.deepEqual(plan.operations,
    ['workflow update Change: steps ' + change.steps.map(st => st.status_key).join(',') +
      ' -> ' + ALL_COLUMN_KEYS.join(',')],
    'the dry run reports only the intended Change workflow step removal');
  assert.deepEqual(f.state().statuses.find(st => st.key === 'blocked'), blockedStatus,
    'the dry run leaves the built-in blocked status untouched');
  assert.deepEqual(f.state().workflows.find(w => w.name === 'Default').steps.map(st => st.status_key), defaultKeys,
    'the dry run leaves the Default workflow untouched');

  f.run(['--apply']);
  const applied = f.state().workflows.find(w => w.name === 'Change');
  assert.deepEqual(applied.steps.map(st => st.status_key), ALL_COLUMN_KEYS);
  assert.ok(!applied.steps.some(st => st.status_key === 'blocked'));
  assert.deepEqual(f.state().statuses.find(st => st.key === 'blocked'), blockedStatus,
    'apply leaves the built-in blocked status untouched');
  assert.deepEqual(f.run([]).operations, [], 'a repeated dry run is a no-op');
});
