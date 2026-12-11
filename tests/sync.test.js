import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { deploy, buildPlan } from '../scripts/deploy.js';
import { assertMapped } from '../scripts/deployment.js';
import { readJSON } from '../scripts/config.js';
import { fixture, apply, writes, PI_RUNTIME, DSH_RUNTIME } from './support/helpers.js';
import { declaredFloor, id } from './support/platform.js';

const project = id(700);
const withProject = f => { f.state.projects = [{ id: project, title: 'demo' }]; };
const journal = f => readJSON(join(f.stateDirectory, 'fixture.json'));

test('read-only plan enumerates the operation set without platform writes or a committed manifest', t => {
  const f = fixture(t);
  const plan = deploy(f.binding, false, f);
  assert.equal(plan.workspace_id, id(1));
  assert.equal(plan.platform_floor, declaredFloor());
  assert.equal(plan.operations.filter(op => op.entity === 'agent').length, 5);
  assert.equal(plan.operations.filter(op => op.entity === 'workflow').length, 1);
  assert.equal(writes(f.state).length, 0);
  assert.ok(!readdirSync(f.root).includes('workspaces'));
});

test('apply creates the five-role roster and the factory workflow, binds the project and plans a no-op', t => {
  const f = fixture(t); withProject(f); apply(f);
  assert.equal(f.state.agents.length, 5);
  assert.equal(f.state.workflows.length, 1);
  assert.equal(f.state.autopilots.length, 0);
  assert.equal(f.state.projectWorkflows[project], f.state.workflows[0].id);
  for (const agent of f.state.agents) {
    assert.equal(agent.runtime_id, agent.name === 'general' ? DSH_RUNTIME : PI_RUNTIME);
    assert.equal('provider' in agent, false, `${agent.name}: provider reached the platform payload`);
    assert.equal(agent.model, agent.name === 'general' ? 'deepseek-official/deepseek-flash' : 'deepseek/deepseek-flash');
    assert.equal(agent.thinking_level, agent.name === 'release' ? 'low' : 'high');
    assert.match(agent.instructions, /Conventional Commits `type\(scope\): summary, TICKET`/);
    assert.match(agent.instructions, /github\.com\/example\/multica-workspace/);
  }
  const workflow = f.state.workflows[0];
  assert.deepEqual(workflow.steps.map(step => step.status_key), ['backlog', 'todo', 'epic_progress', 'spec_progress', 'spec_review', 'agent_progress', 'human_progress', 'release_progress', 'host_progress', 'agent_review', 'human_review', 'release_review', 'host_review', 'awaiting_merge', 'verify_progress', 'verify_review', 'blocked', 'done', 'cancelled']);
  const planner = f.state.agents.find(agent => agent.name === 'planner').id;
  const reviewer = f.state.agents.find(agent => agent.name === 'reviewer').id;
  assert.equal(workflow.steps.find(step => step.status_key === 'spec_progress').handler.id, planner);
  assert.equal(workflow.steps.find(step => step.status_key === 'spec_review').handler.id, reviewer);
  assert.equal(workflow.steps.find(step => step.status_key === 'spec_review').back_status_key, 'spec_progress');
  assert.equal(workflow.steps.find(step => step.status_key === 'agent_progress').handler.id, f.state.agents.find(agent => agent.name === 'implementer').id);
  assert.equal(workflow.steps.find(step => step.status_key === 'human_progress').handler.id, f.state.human);
  assert.equal(workflow.steps.find(step => step.status_key === 'epic_progress').handler.type, 'none');
  assert.equal(workflow.steps.find(step => step.status_key === 'release_progress').handler.id, f.state.agents.find(agent => agent.name === 'release').id);
  assert.equal(workflow.steps.find(step => step.status_key === 'release_review').handler.id, reviewer);
  assert.equal(workflow.steps.find(step => step.status_key === 'release_review').back_status_key, 'release_progress');
  assert.equal(workflow.steps.find(step => step.status_key === 'host_progress').handler.id, f.state.agents.find(agent => agent.name === 'general').id);
  assert.equal(workflow.steps.find(step => step.status_key === 'host_progress').next_status_key, 'host_review');
  assert.equal(workflow.steps.find(step => step.status_key === 'host_review').handler.id, reviewer);
  assert.equal(workflow.steps.find(step => step.status_key === 'host_review').back_status_key, 'host_progress');
  assert.equal(workflow.steps.find(step => step.status_key === 'agent_review').handler.id, reviewer);
  assert.equal(workflow.steps.find(step => step.status_key === 'human_review').handler.id, reviewer);
  assert.equal(workflow.steps.find(step => step.status_key === 'human_review').back_status_key, 'human_progress');
  assert.equal(workflow.steps.find(step => step.status_key === 'awaiting_merge').handler.id, f.state.human);
  assert.equal(workflow.steps.find(step => step.status_key === 'awaiting_merge').next_status_key, undefined);
  assert.equal(workflow.steps.find(step => step.status_key === 'blocked').handler.id, planner);
  assert.deepEqual(f.state.statuses.map(status => [status.key, status.icon, status.color]), [
    ['epic_progress', 'half', '#0ea5e9'], ['spec_progress', 'half', '#3b82f6'],
    ['spec_review', 'three_quarters', '#3b82f6'], ['agent_progress', 'half', '#10b981'], ['human_progress', 'half', '#8b5cf6'],
    ['release_progress', 'half', '#f97316'], ['host_progress', 'half', '#64748b'], ['agent_review', 'three_quarters', '#10b981'], ['human_review', 'three_quarters', '#8b5cf6'],
    ['release_review', 'three_quarters', '#f97316'], ['host_review', 'three_quarters', '#64748b'], ['awaiting_merge', 'three_quarters', '#8b5cf6'],
    ['verify_progress', 'half', '#14b8a6'], ['verify_review', 'three_quarters', '#14b8a6']]);
  assert.equal(f.state.labels.length, 10);
  assert.equal(journal(f).status, 'verified');
  f.state.calls = [];
  apply(f);
  assert.equal(writes(f.state).length, 0);
  assert.equal(buildPlan(f.binding, f).operations.length, 0);
});

test("a role's bound runtime is guarded against that role's provider, not the catalog default", t => {
  const f = fixture(t);
  // `general` pins `dsh`, so the pi runtime is the wrong family even though the catalog's
  // default provider is pi. The first sync after the pin lands must not refuse on it.
  f.binding.agent_runtimes.general = PI_RUNTIME;
  f.state.calls = [];
  assert.throws(() => buildPlan(f.binding, f), /Runtime outside target workspace: general; expected an online dsh runtime/);
  assert.equal(writes(f.state).length, 0);
});

test('the catalog provider never reaches a platform agent payload', t => {
  const f = fixture(t);
  const general = buildPlan(f.binding, f).operations.find(op => op.entity === 'agent' && op.key === 'general');
  assert.equal('provider' in general.after, false);
  assert.equal(general.after.runtime_id, DSH_RUNTIME);
});

test('the journal records every role with its runtime id and cli_version', t => {
  const f = fixture(t); apply(f);
  const floor = declaredFloor();
  assert.deepEqual(journal(f).runtimes.general, { id: DSH_RUNTIME, cli_version: floor });
  assert.deepEqual(journal(f).runtimes.planner, { id: PI_RUNTIME, cli_version: floor });
});

test('a declared status icon or colour that drifts is repaired and read back', t => {
  const f = fixture(t); apply(f);
  const awaiting = f.state.statuses.find(status => status.key === 'awaiting_merge');
  awaiting.icon = 'half';
  awaiting.color = '#3b82f6';
  awaiting.description = 'operator note';
  f.state.calls = [];
  const plan = buildPlan(f.binding, f);
  assert.deepEqual(plan.operations.filter(op => op.entity === 'status').map(op => op.key), ['awaiting_merge']);
  apply(f);
  assert.equal(awaiting.icon, 'three_quarters');
  assert.equal(awaiting.color, '#8b5cf6');
  assert.equal(awaiting.description, 'operator note');
  assert.equal(journal(f).status, 'verified');
  assert.ok(f.state.calls.some(call => call[1] === 'issue-status' && call[2] === 'update'));
  assert.equal(buildPlan(f.binding, f).operations.length, 0);
});

test('a same-name live agent is updated in place, never duplicated', t => {
  const f = fixture(t);
  f.state.agents.push({ id: id(777), name: 'release', model: 'stale' });
  apply(f);
  assert.equal(f.state.agents.filter(agent => agent.name === 'release').length, 1);
  assert.equal(f.state.agents.find(agent => agent.name === 'release').id, id(777));
  assert.equal(f.state.agents.length, 5);
});

test('an archived agent with a declared name is restored with its identity', t => {
  const f = fixture(t); apply(f);
  const release = f.state.agents.find(agent => agent.name === 'release');
  release.archived_at = '2026-01-01T00:00:00Z';
  f.state.calls = [];
  apply(f);
  assert.equal(f.state.agents.find(agent => agent.name === 'release').id, release.id);
  assert.equal(f.state.agents.filter(agent => agent.name === 'release').length, 1);
  assert.ok(f.state.calls.some(call => call[1] === 'agent' && call[2] === 'restore'));
});

test('a lost create response is recovered by name on the next run', t => {
  const f = fixture(t); let lost = false;
  const runner = (...args) => {
    const result = f.runner(...args);
    if (!lost && args[1] === 'agent' && args[2] === 'create') { lost = true; throw Error('lost response'); }
    return result;
  };
  assert.throws(() => apply(f, { runner }), /lost response/);
  assert.equal(f.state.agents.length, 1);
  apply(f);
  assert.equal(f.state.agents.length, 5);
  assert.equal(f.state.agents.filter(agent => agent.name === 'general').length, 1);
});

test('a foreign or ambiguous binding refuses every mutation', t => {
  for (const mutate of [
    f => { f.state.agents.push({ id: id(55), name: 'general' }, { id: id(56), name: 'general' }); },
    f => { f.state.runtime.workspace_id = id(9); },
    f => { f.state.human = id(58); },
    f => { f.state.workspace.id = id(99); },
    f => {
      f.state.agents.push({ id: id(59), name: 'Unrelated' });
      f.state.issues.push({ id: id(60), identifier: 'MIR-1', status: 'todo', assignee_id: id(59) });
    },
  ]) {
    const f = fixture(t); mutate(f); f.state.calls = [];
    assert.throws(() => apply(f));
    assert.equal(writes(f.state).length, 0);
  }
});

test('a partial run re-plans from live state and corrects third-state drift', t => {
  const f = fixture(t); let broken = false;
  const runner = (...args) => {
    if (!broken && args[1] === 'agent' && args[2] === 'get') { broken = true; throw Error('stop'); }
    return f.runner(...args);
  };
  assert.throws(() => apply(f, { runner }), /stop/);
  f.state.agents[0].model = 'drifted';
  apply(f);
  assert.equal(f.state.agents[0].model, 'deepseek-official/deepseek-flash');
  assert.equal(journal(f).status, 'verified');
});

test('a failed final readback never records verification', t => {
  const f = fixture(t);
  const runner = (...args) => { const record = f.runner(...args); if (args[1] === 'agent' && args[2] === 'get') record.model = 'wrong'; return record; };
  assert.throws(() => apply(f, { runner }), /Readback mismatch|conflict/);
  assert.equal(journal(f).status, 'partially-applied');
});

test('a source change during a partial run refuses to resume', t => {
  const f = fixture(t); let broken = false;
  const runner = (...args) => {
    if (!broken && args[1] === 'agent' && args[2] === 'get') { broken = true; throw Error('stop'); }
    return f.runner(...args);
  };
  assert.throws(() => apply(f, { runner }), /stop/);
  assert.throws(() => deploy(f.binding, true, { ...f, source: () => ({ revision: 'c'.repeat(40), tree: 'd'.repeat(40) }) }), /Source changed during partial sync/);
});

test('verified journals survive subsequent runs as immutable recovery evidence', t => {
  const f = fixture(t); apply(f);
  const before = journal(f);
  apply(f);
  const archive = readdirSync(f.stateDirectory).filter(name => name !== 'fixture.json' && name.endsWith('.json'));
  assert.equal(archive.length, 1);
  assert.deepEqual(readJSON(join(f.stateDirectory, archive[0])), before);
});

test('required skills attach by id and clear unrelated ones without touching runtime-supplied skills', t => {
  const f = fixture(t); apply(f);
  const agent = f.state.agents.find(a => a.name === 'reviewer');
  agent.skills = [{ id: id(777) }];
  agent.runtime_skills = [id(778)];
  apply(f);
  const codeReview = f.state.skills.find(skill => skill.name === 'code-review').id;
  assert.deepEqual(agent.skills, [{ id: codeReview }]);
  assert.deepEqual(agent.runtime_skills, [id(778)]);
});

test('an unmanaged live object is retired and absence from the catalog is the whole declaration', t => {
  const f = fixture(t); apply(f);
  f.state.agents.push({ id: id(880), name: 'retired-seat' });
  f.state.labels.push({ id: id(881), name: 'stale-label', color: '#111111', description: 'x', resource_type: 'issue', usage_count: 0 });
  f.state.skills.push({ id: id(882), name: 'stale-skill', content: 'x', files: [] });
  const result = apply(f);
  assert.ok(f.state.agents.find(agent => agent.id === id(880)).archived_at);
  assert.ok(!f.state.labels.some(label => label.id === id(881)));
  assert.ok(!f.state.skills.some(skill => skill.id === id(882)));
  assert.deepEqual(result.retired.map(item => item.key).sort(), ['retired-seat', 'stale-label', 'stale-skill']);
});

test('retiring an agent with open issues refuses and names them', t => {
  const f = fixture(t); apply(f);
  f.state.agents.push({ id: id(883), name: 'owner-of-open' });
  f.state.issues.push({ id: id(884), identifier: 'MIR-9', status: 'todo', assignee_id: id(883) });
  f.state.calls = [];
  assert.throws(() => apply(f), /owner-of-open owns open issues: MIR-9/);
  assert.equal(writes(f.state).length, 0);
});

test('retiring a used label refuses unless a ledger retire event authorizes it', t => {
  const f = fixture(t); apply(f);
  f.state.labels.push({ id: id(885), name: 'in-use', color: '#111111', description: 'x', resource_type: 'issue', usage_count: 4 });
  assert.throws(() => apply(f), /in-use is used by 4 issue/);
  writeFileSync(join(f.root, 'migrations/changelog.jsonl'), `${JSON.stringify({ kind: 'retire', entity: 'label', name: 'in-use' })}\n`);
  apply(f);
  assert.ok(!f.state.labels.some(label => label.id === id(885)));
});

// The blocked reason is the catalogue's one property: the sync creates it with its four options,
// updates it in place when the options move (an existing option keeps its id, so a blocked
// ticket's value survives), and archives it when the catalogue no longer declares it.
test('the catalogue declares the blocked reason, and the sync creates, updates and retires it', t => {
  const f = fixture(t);
  const path = join(f.root, 'templates/default.json');
  const edit = mutate => { const catalog = readJSON(path); mutate(catalog); writeFileSync(path, JSON.stringify(catalog)); };
  const options = ['needs-info', 'needs-decision', 'external', 'host-unreachable'];
  const liveProperty = () => f.state.properties.find(property => property.name === 'hold-reason');

  const created = deploy(f.binding, false, f).operations.find(op => op.entity === 'property');
  assert.equal(created.action, 'create');
  assert.deepEqual(created.after, { name: 'hold-reason', type: 'select',
    description: 'Why a ticket is blocked. Written only by the stuck route.', options });
  apply(f);
  assert.deepEqual(liveProperty().options.map(option => option.name), options);
  assert.equal(buildPlan(f.binding, f).operations.filter(op => op.entity === 'property').length, 0);

  const kept = liveProperty().options[0].id;
  edit(catalog => { catalog.properties['hold-reason'].options = [...options, 'never-started']; });
  apply(f);
  assert.deepEqual(liveProperty().options.map(option => option.name), [...options, 'never-started']);
  assert.equal(liveProperty().options[0].id, kept, 'an existing option lost its id');

  edit(catalog => { delete catalog.properties; });
  apply(f);
  assert.ok(liveProperty().archived_at, 'the undeclared property was not archived');
  assert.equal(buildPlan(f.binding, f).operations.filter(op => op.entity === 'property').length, 0);
});

test('--keep-unmanaged leaves undeclared live objects untouched', t => {
  const f = fixture(t); apply(f);
  f.state.agents.push({ id: id(886), name: 'keep-me' });
  f.state.calls = [];
  const plan = deploy(f.binding, false, { ...f, keepUnmanaged: true });
  assert.ok(!plan.operations.some(op => op.action === 'archive' && op.key === 'keep-me'));
  assert.equal(writes(f.state).length, 0);
});

test('an undeclared autopilot is never deleted implicitly; a retire event authorizes it', t => {
  const f = fixture(t); apply(f);
  f.state.autopilots.push({ id: id(887), title: 'Legacy sweep', status: 'active', triggers: [] });
  f.state.calls = [];
  assert.throws(() => apply(f), /Unmanaged autopilot Legacy sweep; scope a retire event/);
  assert.equal(writes(f.state).length, 0);
  writeFileSync(join(f.root, 'migrations/changelog.jsonl'), `${JSON.stringify({ kind: 'retire', entity: 'autopilot', name: 'Legacy sweep', workspaces: ['fixture'] })}\n`);
  apply(f);
  assert.ok(!f.state.autopilots.some(pilot => pilot.id === id(887)));
});

test('the sync control is refreshed by title but its status and triggers stay operator state', t => {
  const f = fixture(t); apply(f);
  const control = { id: id(910), title: 'Daily catalog sync', description: 'old', assignee_id: f.state.agents.find(a => a.name === 'general').id,
    status: 'paused', triggers: [{ id: id(911), kind: 'webhook', enabled: true }], execution_mode: 'create_issue', issue_title_template: 'Daily catalog sync — {{date}}', subscribers: [] };
  f.state.autopilots.push(control);
  const result = apply(f);
  assert.equal(result.sync_control, 'configured');
  const live = f.state.autopilots.find(pilot => pilot.id === id(910));
  assert.match(live.description, /Synchronize this workspace/);
  assert.equal(live.status, 'paused');
  assert.deepEqual(live.triggers, [{ id: id(911), kind: 'webhook', enabled: true }]);
  assert.equal(f.state.autopilots.length, 1);
});

test('no autopilot but the operator-run sync control is deployed', t => {
  const f = fixture(t); apply(f);
  assert.deepEqual(f.state.autopilots, []);
  assert.equal(buildPlan(f.binding, f).operations.length, 0);
});

test('an absent sync control is reported, never created by a sync', t => {
  const f = fixture(t);
  const result = apply(f);
  assert.equal(result.sync_control, 'absent');
  assert.ok(!f.state.autopilots.some(pilot => pilot.title === 'Daily catalog sync'));
  assert.equal(f.state.autopilots.length, 0);
});

/** The rename the map makes legal: the live workflow still carries the built-in work columns the
 *  catalogue has replaced with its declared twins, including the route `agent_review` takes back
 *  to `agent_progress`. The catalogue already declares the new keys, so the next write drops the
 *  old ones. */
const renameWorkColumns = (f, pairs = { in_progress: 'agent_progress' }) => {
  const steps = f.state.workflows[0].steps;
  for (const [from, to] of Object.entries(pairs)) {
    steps.find(step => step.status_key === to).status_key = from;
    for (const step of steps) {
      if (step.next_status_key === to) step.next_status_key = from;
      if (step.back_status_key === to) step.back_status_key = from;
    }
  }
};

test('a step drop without a live map event is refused with a plan and writes nothing', t => {
  const f = fixture(t); apply(f);
  renameWorkColumns(f);
  f.state.issues.push({ id: id(940), identifier: 'MIR-940', status: 'in_progress', assignee_id: f.state.agents.find(agent => agent.name === 'implementer').id });
  f.state.calls = [];
  assert.throws(() => buildPlan(f.binding, f), /drops status in_progress with no live map event/);
  assert.equal(writes(f.state).length, 0);
});

test('a live map event threads the pairs, moves the issues and reads back clean', t => {
  const f = fixture(t); apply(f);
  const pairs = { in_progress: 'agent_progress', in_review: 'agent_review' };
  renameWorkColumns(f, pairs);
  const seat = name => f.state.agents.find(agent => agent.name === name).id;
  f.state.issues.push({ id: id(941), identifier: 'MIR-941', status: 'in_progress', assignee_id: seat('implementer') });
  f.state.issues.push({ id: id(943), identifier: 'MIR-943', status: 'in_review', assignee_id: seat('reviewer') });
  writeFileSync(join(f.root, 'migrations/changelog.jsonl'),
    `${JSON.stringify({ kind: 'map', entity: 'workflow', name: 'Factory', map: pairs, note: 'the work columns carry their own name' })}\n`);
  // The plan carries the pairs, so `sync --dry-run` shows the move before anything is written.
  const plan = buildPlan(f.binding, f);
  assert.deepEqual(plan.operations.find(op => op.entity === 'workflow').map, pairs);
  const result = apply(f);
  assert.equal(result.status, 'verified');
  for (const pair of ['in_progress=agent_progress', 'in_review=agent_review'])
    assert.ok(f.state.calls.some(call => call.includes('--map') && call.includes(pair)), `the write never passed ${pair}`);
  assert.equal(f.state.issues.find(issue => issue.identifier === 'MIR-941').status, 'agent_progress');
  assert.equal(f.state.issues.find(issue => issue.identifier === 'MIR-943').status, 'agent_review');
  for (const key of ['agent_progress', 'agent_review'])
    assert.equal(f.state.workflows[0].steps.filter(step => step.status_key === key).length, 1);
  // The applied run records the move the way it records a rename, so an operator reads it back.
  assert.deepEqual(result.migrations, ['in_progress→agent_progress', 'in_review→agent_review']);
  assert.equal(buildPlan(f.binding, f).operations.length, 0);
});

test('a map the platform did not apply fails the read-back', t => {
  const readback = (...args) => ({ issues: args.includes('in_progress') ? [{ identifier: 'MIR-942', status: 'in_progress' }] : [] });
  assert.throws(() => assertMapped(readback, { in_progress: 'agent_progress' }), /Map did not apply: MIR-942 still holds in_progress/);
  assert.doesNotThrow(() => assertMapped(() => ({ issues: [] }), { in_progress: 'agent_progress' }));
});

test('a chained map collapses to the step the workflow declares', t => {
  const f = fixture(t); apply(f);
  renameWorkColumns(f);
  writeFileSync(join(f.root, 'migrations/changelog.jsonl'), [
    { kind: 'map', entity: 'workflow', name: 'Factory', map: { in_progress: 'middle' }, note: 'first' },
    { kind: 'map', entity: 'workflow', name: 'Factory', map: { middle: 'agent_progress' }, note: 'second' },
  ].map(event => JSON.stringify(event)).join('\n') + '\n');
  assert.deepEqual(buildPlan(f.binding, f).operations.find(op => op.entity === 'workflow').map, { in_progress: 'agent_progress' });
});
