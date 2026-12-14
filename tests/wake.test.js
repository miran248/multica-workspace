import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT, loadDeclared, loadTemplate } from '../scripts/config.js';
import { executeWake, planWake, wakeText, HEARTBEAT, PARK_RELEASE } from '../scripts/wake.js';
import { drift } from '../scripts/audit.js';
import { loadTable } from '../scripts/route.js';
import { agentId } from './support/routes.js';
import { id } from './support/platform.js';

const PLANNER = agentId('planner');

const container = (overrides = {}) => ({
  id: id(500), identifier: 'MIR-500', title: 'Epic: fixture', status: 'in_progress',
  status_category: 'in_progress', parent_issue_id: null, assignee_type: 'agent', assignee_id: PLANNER,
  description: '## WHAT\n\nA container.\n', labels: [], properties: {}, ...overrides,
});
const leaf = (overrides = {}) => ({
  id: id(501), identifier: 'MIR-501', parent_issue_id: id(500), stage: 2,
  status: 'in_progress', status_category: 'in_progress', assignee_type: 'agent',
  description: 'Repo: miran248/multica-workspace\nKind: delivery\n\n## GOAL\n\nA ticket.\n',
  labels: [], properties: {}, ...overrides,
});
const childContainer = (overrides = {}) => ({
  id: id(502), identifier: 'MIR-502', parent_issue_id: id(500), stage: 2,
  status: 'in_progress', status_category: 'in_progress', assignee_type: 'agent',
  description: '## WHAT\n\nA nested container.\n', labels: ['has-human-release'], properties: {},
  ...overrides,
});
const staged = (...issues) => ({ stages: [{ stage: 2, issues }], unstaged: [] });

const secondsOf = value => {
  const match = /^(\d+)([smhd])$/.exec(value ?? '');
  if (!match) return null;
  const scale = { s: 1, m: 60, h: 3600, d: 86400 }[match[2]];
  return Number(match[1]) * scale;
};

/** A platform double for one container: its issue and children, the Planner agent, and one wakeup
 *  list whose create/update calls are stored in the shape `issue wakeup list` returns. */
function wakePlatform({ issue = container(), children = staged(), rules = [] } = {}) {
  const calls = [];
  const state = { rules: structuredClone(rules), next: 900 };
  const flag = (args, name) => {
    const index = args.indexOf(`--${name}`);
    return index < 0 ? null : args[index + 1];
  };
  const ruleFrom = (args, ruleId, issueId) => {
    const kind = flag(args, 'kind') ?? 'event';
    const mode = flag(args, 'mode') ?? (kind === 'event' ? 'once' : 'continuous');
    const every = flag(args, 'every');
    const until = flag(args, 'until-assignee');
    const maxFires = flag(args, 'max-fires');
    const [assigneeType, assigneeId] = until ? until.split(':') : [null, null];
    return {
      id: ruleId, issue_id: issueId, agent_id: flag(args, 'agent-id'), kind, mode,
      enabled: true, disabled_at: null, paused_reason: null, event_types: [],
      interval_seconds: every ? secondsOf(every) : null, max_fires: maxFires === null ? null : Number(maxFires),
      fire_count: 0,
      condition: until ? { type: 'assignee', assignee_type: assigneeType, assignee_id: assigneeId } : null,
    };
  };
  const runner = (workspace, ...args) => {
    calls.push(args);
    const [entity, action, sub] = args;
    if (entity === 'issue' && action === 'get') return structuredClone(issue);
    if (entity === 'issue' && action === 'children') return structuredClone(children);
    if (entity === 'agent' && action === 'list')
      return { agents: [{ id: PLANNER, name: 'planner' }] };
    if (entity === 'issue' && action === 'wakeup' && sub === 'list') return structuredClone(state.rules);
    if (entity === 'issue' && action === 'wakeup' && sub === 'create') {
      const rule = ruleFrom(args, `wake-${state.next++}`, args[3]);
      state.rules.push(rule);
      return structuredClone(rule);
    }
    if (entity === 'issue' && action === 'wakeup' && sub === 'update') {
      const index = state.rules.findIndex(rule => rule.id === args[4]);
      if (index < 0) throw new Error(`Missing wakeup ${args[4]}`);
      const rule = ruleFrom(args, args[4], args[3]);
      state.rules[index] = rule;
      return structuredClone(rule);
    }
    throw new Error(`Unexpected command ${args.join(' ')}`);
  };
  const writes = () => calls.filter(([entity, action, sub]) =>
    entity === 'issue' && action === 'wakeup' && ['create', 'update'].includes(sub));
  const lists = () => calls.filter(([entity, action, sub]) => entity === 'issue' && action === 'wakeup' && sub === 'list');
  return { runner, calls, state, writes, lists };
}

const execute = (platform, issue = container()) =>
  executeWake({ runner: platform.runner, workspace: 'w', reference: issue.id });

test('just wake creates the heartbeat and the park release once, and a rerun writes nothing', () => {
  const platform = wakePlatform({ children: staged(childContainer()) });
  const first = execute(platform);
  assert.equal(first.filing, true);
  assert.deepEqual(first.operations.map(operation => [operation.key, operation.action]),
    [[HEARTBEAT, 'create'], [PARK_RELEASE, 'create']]);
  assert.equal(platform.lists().length, 1, 'the live rules were read more than once');
  assert.equal(platform.state.rules.length, 2);
  const heartbeat = platform.state.rules.find(rule => rule.kind === 'every');
  assert.deepEqual({
    agent_id: heartbeat.agent_id, kind: heartbeat.kind, mode: heartbeat.mode,
    interval_seconds: heartbeat.interval_seconds, enabled: heartbeat.enabled,
  }, { agent_id: PLANNER, kind: 'every', mode: 'continuous', interval_seconds: 86400, enabled: true });
  const park = platform.state.rules.find(rule => rule.condition);
  assert.deepEqual({
    agent_id: park.agent_id, kind: park.kind, mode: park.mode, max_fires: park.max_fires,
    condition: park.condition, enabled: park.enabled,
  }, {
    agent_id: PLANNER, kind: 'event', mode: 'continuous', max_fires: 1000,
    condition: { type: 'assignee', assignee_type: 'agent', assignee_id: PLANNER }, enabled: true,
  });
  assert.match(platform.writes()[0].join(' '), /issue wakeup create .* --kind every --every 24h --agent-id /);
  assert.match(platform.writes()[1].join(' '), /issue wakeup create .* --until-assignee agent:.* --mode continuous --max-fires 1000 --agent-id /);
  assert.match(wakeText(first), /heartbeat: create/);

  platform.calls.length = 0;
  const rerun = execute(platform);
  assert.equal(rerun.writes.length, 0);
  assert.deepEqual(rerun.operations.map(operation => operation.action), ['noop', 'noop']);
  assert.equal(platform.writes().length, 0, 'the rerun wrote a rule');
  assert.equal(platform.state.rules.length, 2);
  assert.match(wakeText(rerun), /nothing to write/);
});

test('an ordinary container gets the heartbeat only, and a dry run writes nothing', () => {
  const platform = wakePlatform({ children: staged(leaf()) });
  const dry = executeWake({ runner: platform.runner, workspace: 'w', reference: id(500), dryRun: true });
  assert.equal(dry.filing, false);
  assert.deepEqual(dry.operations.map(operation => operation.key), [HEARTBEAT]);
  assert.equal(dry.writes.length, 1, 'the dry run did not plan its one call');
  assert.equal(platform.writes().length, 0, 'the dry run wrote a rule');

  const plan = execute(platform);
  assert.deepEqual(plan.operations.map(operation => [operation.key, operation.action]), [[HEARTBEAT, 'create']]);
  assert.equal(platform.state.rules.length, 1);
  assert.equal(platform.state.rules[0].kind, 'every');
  assert.ok(!platform.state.rules.some(rule => rule.condition), 'an ordinary container was given a park release');
  assert.match(wakeText(plan), /ordinary container/);
});

test('a paused or spent rule is re-enabled in place, and another rule is left alone', () => {
  const platform = wakePlatform({ children: staged(childContainer()) });
  execute(platform);
  const [heartbeat, park] = platform.state.rules;
  const unrelated = { id: 'wake-899', kind: 'event', mode: 'once', enabled: false,
    condition: { type: 'other_issue', value: 'MIR-1' } };
  platform.state.rules.push(unrelated);
  heartbeat.enabled = false;
  heartbeat.disabled_at = '2026-12-14T00:00:00Z';
  park.enabled = false;
  park.paused_reason = 'max_fires';
  park.fire_count = 1000;
  platform.calls.length = 0;

  const plan = execute(platform);
  assert.deepEqual(plan.operations.map(operation => [operation.key, operation.action, operation.existing.id]),
    [[HEARTBEAT, 'update', heartbeat.id], [PARK_RELEASE, 'update', park.id]]);
  assert.equal(platform.writes().length, 2);
  assert.ok(platform.writes().every(call => call[2] === 'update'), 'a rule was re-created instead of updated');
  assert.equal(platform.state.rules.length, 3, 'a rule was added or deleted');
  const reenabled = platform.state.rules.find(rule => rule.id === heartbeat.id);
  assert.equal(reenabled.enabled, true);
  assert.equal(reenabled.disabled_at, null);
  const reparked = platform.state.rules.find(rule => rule.id === park.id);
  assert.equal(reparked.enabled, true);
  assert.equal(reparked.paused_reason, null);
  assert.deepEqual(platform.state.rules.find(rule => rule.id === 'wake-899'), unrelated);

  platform.calls.length = 0;
  const rerun = execute(platform);
  assert.equal(rerun.writes.length, 0);
  assert.equal(platform.writes().length, 0);
});

test('a non-container refuses before reading rules or writing, and a duplicate purpose writes nothing', () => {
  const empty = wakePlatform({ children: staged() });
  assert.throws(() => execute(empty), /not a container/);
  assert.equal(empty.lists().length, 0, 'the non-container read a wakeup list');
  assert.equal(empty.writes().length, 0);

  const heartbeat = { id: 'wake-1', kind: 'every', mode: 'continuous', enabled: true, interval_seconds: 86400, agent_id: PLANNER };
  const duplicate = wakePlatform({ children: staged(childContainer()),
    rules: [heartbeat, { ...heartbeat, id: 'wake-2' }] });
  assert.throws(() => execute(duplicate), /2 heartbeat rules; one purpose has one rule/);
  assert.equal(duplicate.writes().length, 0, 'a duplicate wrote a rule');
  assert.equal(duplicate.state.rules.length, 2);

  const park = { id: 'wake-3', kind: 'event', mode: 'continuous', enabled: true, max_fires: 1000, agent_id: PLANNER,
    condition: { type: 'assignee', assignee_type: 'agent', assignee_id: PLANNER } };
  const doublePark = wakePlatform({ children: staged(childContainer()), rules: [park, { ...park, id: 'wake-4' }] });
  assert.throws(() => execute(doublePark), /2 park-release rules; one purpose has one rule/);
  assert.equal(doublePark.writes().length, 0);
});

test('the rules the recipe writes are the declared set\'s, and just audit prints no line for them', () => {
  const platform = wakePlatform({ children: staged(childContainer()) });
  execute(platform);
  const declared = loadDeclared(ROOT);
  const root = container();
  const nested = childContainer({ id: id(502), identifier: 'MIR-502', status: 'done', status_category: 'done', parent_issue_id: root.id });
  const leafChild = leaf({ id: id(503), identifier: 'MIR-503', parent_issue_id: nested.id, status: 'done', status_category: 'done' });
  const table = loadTable(ROOT);
  const catalog = loadTemplate();
  const live = {
    workflow: 'Factory',
    steps: table.statuses.map(status => ({ status_key: status, handler: { type: 'none' } })),
    labels: Object.values(catalog.labels).map(label => label.name),
    properties: [{ id: 'prop-1', name: 'hold-reason', type: 'select',
      config: { options: catalog.properties['hold-reason'].options.map((name, index) => ({ id: `option-${index}`, name, color: '#6b7280' })) } }],
    issues: [root, nested, leafChild],
    wakes: { [root.id]: platform.state.rules },
    pulls: [],
  };
  assert.deepEqual(drift({ table, catalog, declared, live }), []);

  // The table is the source of the shapes: dropping the container member makes the recipe refuse
  // before any write rather than creating a rule the audit would print.
  const withoutLoop = { ...declared, wakes: declared.wakes.filter(member => member.name !== "the loop epic's two") };
  assert.throws(() => planWake({ issue: root, children: staged(childContainer()), rules: [], plannerId: PLANNER, declared: withoutLoop }),
    /heartbeat is outside the declared wake set/);
});

test('the wake recipe is registered beside the creator it reconciles', () => {
  const justfile = readFileSync(join(ROOT, 'justfile'), 'utf8');
  assert.match(justfile, /^# Reconcile a container's wake rules.*\nwake \*args:\n {4}node scripts\/wake\.js "\$@"$/m);
});
