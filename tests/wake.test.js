import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT, loadDeclared, loadTemplate } from '../scripts/config.js';
import {
  executeWake, planWake, wakeText, planGuard, HEARTBEAT, PARK_RELEASE, GUARD, GUARD_EVENTS,
  GUARD_HOLD, GUARD_INSTRUCTION, GUARD_NAME, HEARTBEAT_NAME, PARK_RELEASE_NAME,
  HEARTBEAT_INSTRUCTION, PARK_RELEASE_INSTRUCTION, MAX_INSTRUCTION_BYTES,
} from '../scripts/wake.js';
import { drift } from '../scripts/audit.js';
import { loadBudgets, loadTable, parseRecord } from '../scripts/route.js';
import { executeGuard, guardText } from '../scripts/guard.js';
import { agentId, platformDouble, seats, ticket } from './support/routes.js';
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
const secondLeaf = (overrides = {}) => leaf({ id: id(503), identifier: 'MIR-503', ...overrides });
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

/** A platform double for one container and its children: each issue's wakeup list is separate, its
 *  create/update calls are stored in the shape `issue wakeup list` returns, and the root's state is
 *  the helper's `state` for the existing container assertions. */
function wakePlatform({ issue = container(), children = staged(), rules = [], childRules = {} } = {}) {
  const calls = [];
  let next = 900;
  const states = new Map();
  const stateFor = (issueId, initial = []) => {
    if (!states.has(issueId)) states.set(issueId, { rules: structuredClone(initial) });
    return states.get(issueId);
  };
  const state = stateFor(issue.id, rules);
  for (const [issueId, list] of Object.entries(childRules)) stateFor(issueId, list);
  const flag = (args, name) => {
    const index = args.indexOf(`--${name}`);
    return index < 0 ? null : args[index + 1];
  };
  const requireInstruction = args => {
    const instruction = flag(args, 'instruction');
    if (!instruction || Buffer.byteLength(instruction, 'utf8') > MAX_INSTRUCTION_BYTES)
      throw new Error('Invalid request: invalid wakeup: instruction must contain 1–12000 bytes');
  };
  const ruleFrom = (args, ruleId, issueId) => {
    const kind = flag(args, 'kind') ?? 'event';
    const mode = flag(args, 'mode') ?? (kind === 'event' ? 'once' : 'continuous');
    const every = flag(args, 'every');
    const until = flag(args, 'until-assignee');
    const maxFires = flag(args, 'max-fires');
    const event = flag(args, 'event');
    const [assigneeType, assigneeId] = until ? until.split(':') : [null, null];
    // The platform stores `--until-assignee` as an `issue_field`/`assignee` condition with the
    // `issue.assignee_changed` event type. The double stores that live shape, so a fixture that
    // reverts it to the old synthetic assignee condition fails the rerun, the refusal and the audit.
    return {
      id: ruleId, issue_id: issueId, agent_id: flag(args, 'agent-id'), kind, mode,
      enabled: true, disabled_at: null, paused_reason: null,
      event_types: event ? String(event).split(',') : until ? ['issue.assignee_changed'] : [],
      instruction: flag(args, 'instruction'),
      interval_seconds: every ? secondsOf(every) : null, max_fires: maxFires === null ? null : Number(maxFires),
      fire_count: 0,
      condition: until ? { type: 'issue_field', field: 'assignee', assignee_type: assigneeType, assignee_id: assigneeId } : null,
    };
  };
  const runner = (workspace, ...args) => {
    calls.push(args);
    const [entity, action, sub] = args;
    if (entity === 'issue' && action === 'get') return structuredClone(issue);
    if (entity === 'issue' && action === 'children') return structuredClone(children);
    if (entity === 'agent' && action === 'list')
      return { agents: [{ id: PLANNER, name: 'planner' }] };
    if (entity === 'issue' && action === 'wakeup' && sub === 'list')
      return structuredClone(stateFor(args[3]).rules);
    if (entity === 'issue' && action === 'wakeup' && sub === 'create') {
      requireInstruction(args);
      const issueId = args[3];
      const rules = stateFor(issueId).rules;
      const rule = ruleFrom(args, `wake-${next++}`, issueId);
      rules.push(rule);
      return structuredClone(rule);
    }
    if (entity === 'issue' && action === 'wakeup' && sub === 'update') {
      requireInstruction(args);
      const issueId = args[3];
      const rules = stateFor(issueId).rules;
      const index = rules.findIndex(rule => rule.id === args[4]);
      if (index < 0) throw new Error(`Missing wakeup ${args[4]}`);
      const rule = ruleFrom(args, args[4], issueId);
      rules[index] = rule;
      return structuredClone(rule);
    }
    throw new Error(`Unexpected command ${args.join(' ')}`);
  };
  const writes = () => calls.filter(([entity, action, sub]) =>
    entity === 'issue' && action === 'wakeup' && ['create', 'update'].includes(sub));
  const lists = () => calls.filter(([entity, action, sub]) => entity === 'issue' && action === 'wakeup' && sub === 'list');
  const rulesOf = issueId => stateFor(issueId).rules;
  return { runner, calls, state, states, writes, lists, rulesOf };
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
    interval_seconds: heartbeat.interval_seconds, instruction: heartbeat.instruction,
    enabled: heartbeat.enabled,
  }, {
    agent_id: PLANNER, kind: 'every', mode: 'continuous', interval_seconds: 86400,
    instruction: HEARTBEAT_INSTRUCTION, enabled: true,
  });
  const park = platform.state.rules.find(rule => rule.condition);
  assert.deepEqual({
    agent_id: park.agent_id, kind: park.kind, mode: park.mode, max_fires: park.max_fires,
    event_types: park.event_types, condition: park.condition,
    instruction: park.instruction, enabled: park.enabled,
  }, {
    agent_id: PLANNER, kind: 'event', mode: 'continuous', max_fires: 1000,
    event_types: ['issue.assignee_changed'],
    condition: { type: 'issue_field', field: 'assignee', assignee_type: 'agent', assignee_id: PLANNER },
    instruction: PARK_RELEASE_INSTRUCTION, enabled: true,
  });
  const parkId = park.id;
  assert.match(platform.writes()[0].join(' '), /issue wakeup create .* --kind every --every 24h --agent-id .* --instruction /);
  assert.ok(platform.writes()[0].includes(HEARTBEAT_INSTRUCTION), 'the heartbeat does not carry the catalogue instruction');
  assert.match(platform.writes()[1].join(' '), /issue wakeup create .* --until-assignee agent:.* --mode continuous --max-fires 1000 --agent-id .* --instruction /);
  assert.ok(platform.writes()[1].includes(PARK_RELEASE_INSTRUCTION), 'the park release does not carry the catalogue instruction');
  assert.match(wakeText(first), /heartbeat: create/);

  platform.calls.length = 0;
  const rerun = execute(platform);
  assert.equal(rerun.writes.length, 0);
  assert.deepEqual(rerun.operations.map(operation => operation.action), ['noop', 'noop']);
  assert.equal(platform.writes().length, 0, 'the rerun wrote a rule');
  assert.equal(platform.state.rules.length, 2);
  assert.equal(platform.state.rules.find(rule => rule.id === parkId).id, parkId, 'the rerun replaced the park release');
  assert.equal(platform.state.rules.filter(rule => rule.condition?.type === 'issue_field' && rule.condition?.field === 'assignee').length, 1,
    'the rerun created a second park release');
  assert.match(wakeText(rerun), /nothing to write/);
});

test('an ordinary container gets the heartbeat and its child a guard, and a dry run writes nothing', () => {
  const platform = wakePlatform({ children: staged(leaf()) });
  const dry = executeWake({ runner: platform.runner, workspace: 'w', reference: id(500), dryRun: true });
  assert.equal(dry.filing, false);
  assert.deepEqual(dry.operations.map(operation => operation.key), [HEARTBEAT, GUARD]);
  assert.equal(dry.writes.length, 2, 'the dry run did not plan its two calls');
  assert.equal(platform.writes().length, 0, 'the dry run wrote a rule');

  const plan = execute(platform);
  assert.deepEqual(plan.operations.map(operation => [operation.key, operation.action]),
    [[HEARTBEAT, 'create'], [GUARD, 'create']]);
  assert.equal(platform.state.rules.length, 1);
  assert.equal(platform.state.rules[0].kind, 'every');
  assert.equal(platform.state.rules[0].instruction, HEARTBEAT_INSTRUCTION);
  assert.ok(!platform.state.rules.some(rule => rule.condition), 'an ordinary container was given a park release');
  const guard = platform.rulesOf(leaf().id);
  assert.equal(guard.length, 1);
  assert.deepEqual({
    agent_id: guard[0].agent_id, kind: guard[0].kind, mode: guard[0].mode,
    event_types: guard[0].event_types, instruction: guard[0].instruction, condition: guard[0].condition,
  }, {
    agent_id: PLANNER, kind: 'event', mode: 'once', event_types: GUARD_EVENTS,
    instruction: GUARD_INSTRUCTION, condition: null,
  });
  assert.match(wakeText(plan), /ordinary container/);
});

test('just wake arms one spent guard on every child ticket, and a rerun writes nothing', () => {
  const first = leaf();
  const second = secondLeaf();
  const platform = wakePlatform({ children: staged(first, childContainer(), second) });
  const plan = execute(platform);
  assert.deepEqual(plan.operations.map(operation => [operation.key, operation.action]),
    [[HEARTBEAT, 'create'], [PARK_RELEASE, 'create'], [GUARD, 'create'], [GUARD, 'create']]);
  assert.deepEqual(plan.operations.filter(operation => operation.key === GUARD).map(operation => operation.ticket.id),
    [first.id, second.id]);
  assert.equal(platform.rulesOf(childContainer().id).length, 0, 'a container child received a guard');
  for (const child of [first, second]) {
    const rules = platform.rulesOf(child.id);
    assert.equal(rules.length, 1);
    assert.equal(rules[0].mode, 'once', 'the guard was not spent once per arming');
    assert.deepEqual(rules[0].event_types, GUARD_EVENTS);
    assert.equal(rules[0].instruction, GUARD_INSTRUCTION);
    assert.equal(rules[0].agent_id, PLANNER);
  }
  const guardWrite = platform.writes().find(call => call[3] === first.id);
  assert.match(guardWrite.join(' '),
    new RegExp(`issue wakeup create ${first.id} --kind event --event task\\.completed,task\\.failed,task\\.cancelled --mode once --agent-id .* --instruction `));
  assert.ok(guardWrite.includes(GUARD_INSTRUCTION), 'the rule does not carry the catalogue instruction');
  assert.match(wakeText(plan), /terminal-run-guard MIR-501: create/);

  platform.calls.length = 0;
  const rerun = execute(platform);
  assert.equal(rerun.writes.length, 0);
  assert.ok(rerun.operations.every(operation => operation.action === 'noop'));
  assert.equal(platform.writes().length, 0, 'the rerun wrote a rule');
  assert.equal(platform.rulesOf(first.id).length, 1);
  assert.equal(platform.rulesOf(second.id).length, 1);
  assert.match(wakeText(rerun), /nothing to write/);
});

test('a spent guard is re-enabled in place, a hand-typed guard is rewritten to once, and duplicates refuse', () => {
  const child = leaf();
  const platform = wakePlatform({ children: staged(child) });
  execute(platform);
  const [guard] = platform.rulesOf(child.id);
  // Once fired, a mode-once rule is spent: the platform disables it. Its own completion cannot start
  // another copy because the rule cannot fire twice; the recipe re-enables the same rule in place.
  guard.enabled = false;
  guard.disabled_at = '2026-12-14T00:00:00Z';
  guard.fire_count = 1;
  platform.calls.length = 0;
  const rearmed = execute(platform);
  assert.deepEqual(rearmed.operations.filter(operation => operation.key === GUARD)
    .map(operation => [operation.action, operation.existing.id]), [['update', guard.id]]);
  assert.equal(platform.rulesOf(child.id).length, 1, 'a spent guard was replaced instead of re-enabled');
  assert.equal(platform.rulesOf(child.id)[0].id, guard.id);
  assert.equal(platform.rulesOf(child.id)[0].enabled, true);
  assert.equal(platform.rulesOf(child.id)[0].disabled_at, null);
  assert.equal(platform.rulesOf(child.id)[0].mode, 'once');

  // A hand-typed continuous terminal-event rule is the guard purpose, so the recipe rewrites it in
  // place to the declared spent shape rather than leaving a rule that chains on its own completion.
  const handTyped = { id: 'hand-1', issue_id: child.id, agent_id: PLANNER, kind: 'event', mode: 'continuous',
    enabled: true, disabled_at: null, paused_reason: null, event_types: GUARD_EVENTS,
    instruction: 'apply stuck', condition: null, fire_count: 0 };
  const typed = wakePlatform({ children: staged(child), childRules: { [child.id]: [handTyped] } });
  execute(typed);
  assert.equal(typed.rulesOf(child.id).length, 1);
  assert.equal(typed.rulesOf(child.id)[0].id, 'hand-1');
  assert.equal(typed.rulesOf(child.id)[0].mode, 'once');
  assert.equal(typed.rulesOf(child.id)[0].instruction, GUARD_INSTRUCTION);

  // Two guard rules on one child are two rules for one purpose: refused before any write.
  const duplicate = wakePlatform({ children: staged(child), childRules: { [child.id]: [handTyped, { ...handTyped, id: 'hand-2' }] } });
  assert.throws(() => execute(duplicate), /2 terminal-run-guard rules; one purpose has one rule/);
  assert.equal(duplicate.writes().length, 0, 'a duplicate wrote a rule');
});

test('the guard instruction is the catalogue text, pinned, and names the one row it may write', () => {
  const declared = loadDeclared(ROOT);
  const member = declared.wakes.find(item => item.name === GUARD_NAME);
  assert.ok(member, 'the declared table carries the terminal-run guard');
  assert.equal(member.instruction, GUARD_INSTRUCTION);
  assert.match(GUARD_INSTRUCTION, /`just guard <ticket>`/);
  assert.match(GUARD_INSTRUCTION, /writes nothing and posts nothing when the condition is unmet/);
  assert.match(GUARD_INSTRUCTION, /writes no row but `stuck` and is never a router/);
  assert.doesNotMatch(GUARD_INSTRUCTION, /just route|--hold needs-info|latest comment-started run/);
  const planner = readFileSync(join(ROOT, 'roles/planner.md'), 'utf8');
  assert.match(planner, /terminal-run guard/);
  assert.match(planner, /mode once/);
  assert.match(planner, /never a router/);
  assert.doesNotMatch(planner, /wakeup (?:list|update|create)|--until-assignee|--max-fires|--kind every/);
});

test('a silent run applies stuck with the run named, and a run that wrote a record writes nothing', () => {
  const table = loadTable(ROOT);
  const silent = ticket({ status: 'in_progress', status_category: 'in_progress', assignee_type: 'agent',
    assignee_id: agentId('implementer'),
    description: 'Repo: miran248/multica-workspace\nKind: delivery\n\n## GOAL\n\nA ticket.\n' });
  const runs = [{ id: 'run-1', kind: 'comment', status: 'completed',
    created_at: '2026-12-12T20:55:10Z', started_at: '2026-12-12T20:55:10Z',
    completed_at: '2026-12-12T20:56:40Z' }];
  const context = { ticket: silent, agents: seats().agents, human: seats().human,
    humanName: seats().members[0].name, records: [] };
  const plan = planGuard({ issue: silent, timeline: [], runs, table, context });
  assert.ok(plan, 'a silent run produced no stuck row');
  assert.equal(plan.route.event, 'stuck');
  assert.equal(plan.status, 'blocked');
  assert.deepEqual(plan.property, { name: 'hold-reason', op: 'set', value: GUARD_HOLD });
  assert.match(plan.comment, /^\*\*stuck\*\* · `in_progress\/implementer` → `blocked`/);
  assert.match(plan.comment, /run run-1 ended completed with no record/);
  assert.ok(plan.writes.some(({ command }) => command.join(' ') === `issue status ${silent.id} blocked --no-start`));
  assert.ok(plan.writes.some(({ command }) => command.join(' ') ===
    `issue property set ${silent.id} --name hold-reason --value ${GUARD_HOLD}`));

  // A record inside the run's own window is the row landing: the guard writes nothing and posts nothing.
  const recorded = [{ type: 'comment', created_at: '2026-12-12T20:55:20Z',
    content: '**claimed** · `todo/implementer` → `in_progress`' }];
  assert.equal(planGuard({ issue: silent, timeline: recorded, runs, table, context }), null);
  // MIR-742's healed shape: the guard's `stuck` record landed after the window and names the run
  // in its note, so a re-armed guard reads the row as written and writes nothing.
  const healed = { ...silent, status: 'blocked', status_category: 'blocked', assignee_type: 'agent',
    assignee_id: agentId('planner') };
  const healedRecord = [{ type: 'comment', created_at: '2026-12-12T20:59:00Z',
    content: `**stuck** · \`in_progress/implementer\` → \`blocked\` · [@planner](mention://agent/${agentId('planner')})\n\nrun run-1 ended completed with no record` }];
  assert.equal(planGuard({ issue: healed, timeline: healedRecord, runs, table, context }), null);
  // The negative: a `stuck` record naming another run or a longer id is not this run's row.
  for (const note of ['run run-2 ended completed with no record', 'run run-10 ended completed with no record'])
    assert.ok(planGuard({ issue: silent, timeline: [{ ...healedRecord[0],
      content: healedRecord[0].content.replace(/run run-1.*/, note) }], runs, table, context }),
    `${note}: a record naming another run healed the silent run`);
  // A closed ticket is not a guard's to move.
  assert.equal(planGuard({ issue: { ...silent, status: 'done', status_category: 'done' }, timeline: [], runs, table, context }), null);

  // 0.15.1's abnormal stop: a `task.failed` run carries its error and failure_reason on the platform
  // run record (there is no separate stop_reason field). The same missing-record guard applies and
  // the note names the stop reason, read from the record and never inferred from the ticket's
  // position.
  const failed = { id: 'run-failed', kind: 'comment', status: 'failed',
    error: 'pi RPC exited before agent_settled', failure_reason: 'agent_error.unknown',
    created_at: '2026-12-12T20:55:10Z', started_at: '2026-12-12T20:55:10Z',
    completed_at: '2026-12-12T20:56:40Z' };
  const abnormal = planGuard({ issue: silent, timeline: [], runs: [failed], table, context });
  assert.ok(abnormal, 'an abnormal failed run produced no stuck row');
  assert.equal(abnormal.route.event, 'stuck');
  assert.equal(abnormal.property.value, GUARD_HOLD);
  const abnormalNote = parseRecord(abnormal.comment, table).note;
  assert.match(abnormalNote, /^run run-failed ended failed \(pi RPC exited before agent_settled; agent_error\.unknown\) with no record$/);
  // The silent completed run names no reason: only its status and run id.
  assert.equal(parseRecord(plan.comment, table).note, 'run run-1 ended completed with no record');
  // A reason longer than the note budget is truncated on a word boundary, keeping the run id whole
  // so the healed-record check can still match it.
  const verbatim = { ...failed, id: 'run-very-long', error: Array.from({ length: 40 }, (_, index) => `reason${index + 1}`).join(' ') };
  const truncated = planGuard({ issue: silent, timeline: [], runs: [verbatim], table, context });
  assert.ok(truncated);
  const truncatedNote = parseRecord(truncated.comment, table).note;
  assert.ok(truncatedNote.split(/\s+/).length <= loadBudgets(ROOT).note_words, truncatedNote);
  assert.match(truncatedNote, /^run run-very-long ended failed \(reason1 /);
  assert.match(truncatedNote, /…\) with no record$/);
  // The stop reason can itself carry the line's event or target tokens (`stuck`, `blocked`); the
  // guard sanitises them so renderComment's repeated-token refusal never stops the stuck row.
  const colliding = { ...failed, id: 'run-colliding', error: 'worker blocked and stuck', failure_reason: 'task blocked' };
  const sanitized = planGuard({ issue: silent, timeline: [], runs: [colliding], table, context });
  assert.ok(sanitized, 'a stop reason carrying route tokens blocked the stuck row');
  const sanitizedNote = parseRecord(sanitized.comment, table).note;
  assert.match(sanitizedNote, /^run run-colliding ended failed \(worker blocked-state and stuck-state; task blocked-state\) with no record$/);
  assert.ok(sanitizedNote.split(/\s+/).length <= loadBudgets(ROOT).note_words, sanitizedNote);
  // The healed shape still reads the failed run's row: a `stuck` record naming that run silences the
  // guard on the next firing.
  const healedFailed = { ...silent, status: 'blocked', status_category: 'blocked', assignee_type: 'agent',
    assignee_id: agentId('planner') };
  const healedNote = [{ type: 'comment', created_at: '2026-12-12T20:59:00Z',
    content: `**stuck** · \`in_progress/implementer\` → \`blocked\` · [@planner](mention://agent/${agentId('planner')})\n\n${abnormalNote}` }];
  assert.equal(planGuard({ issue: healedFailed, timeline: healedNote, runs: [failed], table, context }), null);

  // `no_agent_route` is a diagnostic only: a member mention or a non-dispatch comment with no run
  // created is not a missing-record case, because no run exists to have ended. A comment-started
  // run that did end without a record still plans `stuck`.
  const mentionOnly = [{ type: 'comment', created_at: '2026-12-12T21:00:00Z',
    content: `A note for [@miran](mention://member/${seats().human}) and no agent.` }];
  assert.equal(planGuard({ issue: silent, timeline: mentionOnly, runs: [], table, context }), null);
  assert.ok(planGuard({ issue: silent, timeline: mentionOnly, runs, table, context }));
});

const guardTicket = (overrides = {}) => ({
  id: id(510), identifier: 'MIR-510', status: 'in_progress', status_category: 'in_progress',
  assignee_type: 'agent', assignee_id: agentId('implementer'), revision: 5,
  description: 'Repo: miran248/multica-workspace\nKind: delivery\n\n## GOAL\n\nA ticket.\n',
  labels: [], properties: {}, ...overrides,
});
const guardRun = (overrides = {}) => ({ id: 'run-1', kind: 'comment', status: 'completed',
  created_at: '2026-12-12T20:55:10Z', started_at: '2026-12-12T20:55:10Z',
  completed_at: '2026-12-12T20:56:40Z', ...overrides });

test('just guard is silent and writes nothing when the condition is unmet', () => {
  const cases = [
    ['closed ticket', () => ({ issue: guardTicket({ status: 'done', status_category: 'done' }), runs: [guardRun()] })],
    ['no comment-started run', () => ({ issue: guardTicket(), runs: [{ ...guardRun(), kind: 'assignment' }] })],
    ['run in flight', () => ({ issue: guardTicket(), runs: [guardRun({ status: 'running', completed_at: null })] })],
    ['record inside the run window', () => ({ issue: guardTicket(), runs: [guardRun()],
      timeline: [{ type: 'comment', created_at: '2026-12-12T20:55:20Z',
        content: '**claimed** · `todo/implementer` → `in_progress`' }] })],
    ['healed stuck record naming the run', () => ({
      issue: guardTicket({ status: 'blocked', status_category: 'blocked', assignee_id: agentId('planner') }),
      runs: [guardRun()],
      timeline: [{ type: 'comment', created_at: '2026-12-12T20:59:00Z',
        content: `**stuck** · \`in_progress/implementer\` → \`blocked\` · [@planner](mention://agent/${agentId('planner')})\n\nrun run-1 ended completed with no record` }],
    })],
  ];
  for (const [label, build] of cases) {
    const fields = build();
    const double = platformDouble({ ...fields });
    const plan = executeGuard({ runner: double.runner, workspace: 'w', reference: double.state.issue.id });
    assert.equal(plan, null, `${label}: planned a row`);
    assert.equal(guardText(plan), '', `${label}: printed bytes on the unmet path`);
    assert.deepEqual(double.writes(), [], `${label}: wrote on the unmet path`);
    assert.equal(double.state.issue.status, fields.issue.status);
    assert.equal(double.state.comments.length, 0, `${label}: posted a comment on the unmet path`);
  }
});

test('just guard applies the stuck row naming the run, top-level unless its trigger places it, and --dry-run writes nothing', () => {
  const double = platformDouble({ issue: guardTicket(), timeline: [], runs: [guardRun()] });
  const plan = executeGuard({ runner: double.runner, workspace: 'w', reference: double.state.issue.id });
  assert.ok(plan, 'a terminal run with no record planned no stuck row');
  assert.equal(plan.route.event, 'stuck');
  assert.equal(plan.status, 'blocked');
  assert.equal(plan.property.value, GUARD_HOLD);
  assert.equal(plan.parent, null);
  assert.equal(double.state.issue.status, 'blocked');
  assert.equal(double.state.issue.assignee_id, agentId('planner'));
  assert.equal(double.state.properties['hold-reason'], GUARD_HOLD);
  assert.equal(double.state.comments.length, 1);
  assert.equal(parseRecord(double.state.comments[0].content, loadTable(ROOT)).note,
    'run run-1 ended completed with no record');
  assert.deepEqual(double.writes().map(([, action, sub]) => (sub === 'add' ? 'comment add' : action)),
    ['status', 'assign', 'property', 'comment add']);
  assert.match(guardText(plan), /placement: top-level comment/);

  const dry = platformDouble({ issue: guardTicket(), runs: [guardRun()] });
  const dryPlan = executeGuard({ runner: dry.runner, workspace: 'w', reference: dry.state.issue.id, dryRun: true });
  assert.ok(dryPlan);
  assert.deepEqual(dry.writes(), [], 'the dry run wrote');
  assert.equal(dry.state.issue.status, 'in_progress');
  assert.match(guardText(dryPlan), /write: multica issue status .* blocked --no-start/);

  const trigger = id(961);
  const current = guardRun({ id: 'run-current', created_at: '2026-12-12T20:54:00Z',
    started_at: '2026-12-12T20:54:00Z', completed_at: '2026-12-12T20:54:20Z', trigger_comment_id: trigger });
  const placed = platformDouble({ issue: guardTicket(), runs: [current, guardRun()], commentTriggered: true });
  const placedPlan = executeGuard({ runner: placed.runner, workspace: 'w', reference: placed.state.issue.id, task: 'run-current' });
  assert.equal(placedPlan.parent, trigger);
  assert.equal(placed.state.comments.at(-1).parent_id, trigger);
  assert.match(guardText(placedPlan), new RegExp(`placement: reply under ${trigger}`));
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
    event_types: ['issue.assignee_changed'],
    condition: { type: 'issue_field', field: 'assignee', assignee_type: 'agent', assignee_id: PLANNER } };
  const doublePark = wakePlatform({ children: staged(childContainer()), rules: [park, { ...park, id: 'wake-4' }] });
  assert.throws(() => execute(doublePark), /2 park-release rules; one purpose has one rule/);
  assert.equal(doublePark.writes().length, 0);
  assert.equal(doublePark.rulesOf(container().id).length, 2, 'a duplicate wrote a rule');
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

  // The table is the source of the shapes: dropping either container member makes the recipe refuse
  // before any write rather than creating a rule the audit would print.
  const withoutHeartbeat = { ...declared, wakes: declared.wakes.filter(member => member.name !== HEARTBEAT_NAME) };
  assert.throws(() => planWake({ issue: root, children: staged(childContainer()), rules: [], plannerId: PLANNER, declared: withoutHeartbeat }),
    /heartbeat is outside the declared wake set/);
  const withoutPark = { ...declared, wakes: declared.wakes.filter(member => member.name !== PARK_RELEASE_NAME) };
  assert.throws(() => planWake({ issue: root, children: staged(childContainer()), rules: [], plannerId: PLANNER, declared: withoutPark }),
    /park-release is outside the declared wake set/);
  // Dropping the guard member refuses every child guard before any write.
  const withoutGuard = { ...declared, wakes: declared.wakes.filter(member => member.name !== GUARD_NAME) };
  assert.throws(() => planWake({ issue: root, children: staged(leaf()), rules: [], plannerId: PLANNER, declared: withoutGuard }),
    /the terminal-run guard is outside the declared wake set/);
});

test('an armed member whose instruction is absent, empty or over the limit refuses before any write', () => {
  const declared = loadDeclared(ROOT);
  const mutated = (name, instruction) => ({
    ...declared,
    wakes: declared.wakes.map(member => {
      if (member.name !== name) return member;
      const copy = { ...member };
      if (instruction === undefined) delete copy.instruction;
      else copy.instruction = instruction;
      return copy;
    }),
  });
  for (const bad of [undefined, '', 'x'.repeat(MAX_INSTRUCTION_BYTES + 1)]) {
    for (const [name, children, message] of [
      [HEARTBEAT_NAME, staged(leaf()), /heartbeat floor instruction must contain 1–12000 bytes/],
      [PARK_RELEASE_NAME, staged(childContainer()), /park release instruction must contain 1–12000 bytes/],
      [GUARD_NAME, staged(leaf()), /terminal-run guard instruction must contain 1–12000 bytes/],
    ]) {
      const platform = wakePlatform({ children, childRules: {} });
      assert.throws(() => executeWake({ runner: platform.runner, workspace: 'w', reference: id(500),
        declared: mutated(name, bad) }), message);
      assert.equal(platform.writes().length, 0, `an invalid ${name} instruction wrote a rule`);
    }
  }
});

test('the wake test double refuses a create or update whose --instruction is absent, empty or over the limit', () => {
  const root = container();
  const platform = wakePlatform({ children: staged(childContainer()) });
  for (const flags of [[], ['--instruction', ''], ['--instruction', 'x'.repeat(MAX_INSTRUCTION_BYTES + 1)]]) {
    assert.throws(() => platform.runner('w', 'issue', 'wakeup', 'create', root.id,
      '--kind', 'every', '--every', '24h', '--agent-id', PLANNER, ...flags),
    /instruction must contain 1–12000 bytes/);
    assert.throws(() => platform.runner('w', 'issue', 'wakeup', 'update', root.id, 'wake-1',
      '--kind', 'every', '--every', '24h', '--agent-id', PLANNER, ...flags),
    /instruction must contain 1–12000 bytes/);
  }
  assert.equal(platform.rulesOf(root.id).length, 0);
});

test('a rule whose instruction is missing or differs is updated in place, and a matching one is unchanged', () => {
  const root = container();
  const platform = wakePlatform({
    children: staged(childContainer()),
    rules: [
      { id: 'hand-hb', issue_id: root.id, agent_id: PLANNER, kind: 'every', mode: 'continuous',
        enabled: true, interval_seconds: 86400, instruction: null, condition: null },
      { id: 'hand-park', issue_id: root.id, agent_id: PLANNER, kind: 'event', mode: 'continuous',
        enabled: true, max_fires: 1000, instruction: 'flip the park',
        condition: { type: 'assignee', assignee_type: 'agent', assignee_id: PLANNER } },
    ],
  });
  const plan = execute(platform, root);
  assert.deepEqual(plan.operations.map(operation => [operation.key, operation.action, operation.existing.id]),
    [[HEARTBEAT, 'update', 'hand-hb'], [PARK_RELEASE, 'update', 'hand-park']]);
  assert.equal(platform.rulesOf(root.id).length, 2, 'a mismatched rule was replaced instead of updated');
  assert.equal(platform.rulesOf(root.id)[0].instruction, HEARTBEAT_INSTRUCTION);
  // The legacy synthetic assignee rule is updated in place to the platform's stored shape.
  assert.equal(platform.rulesOf(root.id)[1].instruction, PARK_RELEASE_INSTRUCTION);
  assert.deepEqual(platform.rulesOf(root.id)[1].condition,
    { type: 'issue_field', field: 'assignee', assignee_type: 'agent', assignee_id: PLANNER });
  assert.deepEqual(platform.rulesOf(root.id)[1].event_types, ['issue.assignee_changed']);
  platform.calls.length = 0;
  const rerun = execute(platform, root);
  assert.equal(rerun.writes.length, 0);
  assert.ok(rerun.operations.every(operation => operation.action === 'noop'));
});

test('a live park release whose condition or event type differs is updated in place under its id', () => {
  const root = container();
  const live = { id: 'hand-park', issue_id: root.id, agent_id: PLANNER, kind: 'event', mode: 'continuous',
    enabled: true, max_fires: 1000, instruction: PARK_RELEASE_INSTRUCTION,
    event_types: ['comment.created'],
    condition: { type: 'issue_field', field: 'assignee', assignee_type: 'agent', assignee_id: PLANNER } };
  const platform = wakePlatform({ children: staged(childContainer()), rules: [live] });
  const plan = execute(platform, root);
  assert.deepEqual(plan.operations.map(operation => [operation.key, operation.action, operation.existing?.id ?? null]),
    [[HEARTBEAT, 'create', null], [PARK_RELEASE, 'update', 'hand-park']]);
  assert.equal(platform.rulesOf(root.id).length, 2, 'a mismatched live rule was replaced instead of updated');
  const updated = platform.rulesOf(root.id).find(rule => rule.id === 'hand-park');
  assert.deepEqual(updated.event_types, ['issue.assignee_changed']);
  assert.deepEqual(updated.condition,
    { type: 'issue_field', field: 'assignee', assignee_type: 'agent', assignee_id: PLANNER });
  assert.equal(updated.instruction, PARK_RELEASE_INSTRUCTION);
  platform.calls.length = 0;
  const rerun = execute(platform, root);
  assert.equal(rerun.writes.length, 0);
  assert.ok(rerun.operations.every(operation => operation.action === 'noop'));

  // A live-shaped rule whose assignee is not this Planner is still the park-release purpose and is
  // updated in place to the Planner's condition under the same id, never duplicated.
  const foreign = { ...live, id: 'hand-foreign', event_types: ['issue.assignee_changed'],
    condition: { ...live.condition, assignee_id: '00000000-0000-4000-8000-000000000099' } };
  const foreignPlatform = wakePlatform({ children: staged(childContainer()), rules: [foreign] });
  assert.deepEqual(execute(foreignPlatform, root).operations
    .map(operation => [operation.key, operation.action, operation.existing?.id ?? null]),
  [[HEARTBEAT, 'create', null], [PARK_RELEASE, 'update', 'hand-foreign']]);
  assert.deepEqual(foreignPlatform.rulesOf(root.id).find(rule => rule.id === 'hand-foreign').condition,
    { type: 'issue_field', field: 'assignee', assignee_type: 'agent', assignee_id: PLANNER });

  // The retired status-field condition is still the park purpose so an old rule is updated in place
  // to the live shape instead of duplicated; the audit keeps printing it as drift until then.
  const retired = { ...live, id: 'hand-retired', event_types: [],
    condition: { type: 'issue_field', field: 'status', value: 'epic_progress' } };
  const retiredPlatform = wakePlatform({ children: staged(childContainer()), rules: [retired] });
  assert.deepEqual(execute(retiredPlatform, root).operations
    .map(operation => [operation.key, operation.action, operation.existing?.id ?? null]),
  [[HEARTBEAT, 'create', null], [PARK_RELEASE, 'update', 'hand-retired']]);
  assert.deepEqual(retiredPlatform.rulesOf(root.id).find(rule => rule.id === 'hand-retired').condition,
    { type: 'issue_field', field: 'assignee', assignee_type: 'agent', assignee_id: PLANNER });
});

test('the wake recipe is registered beside the creator it reconciles', () => {
  const justfile = readFileSync(join(ROOT, 'justfile'), 'utf8');
  assert.match(justfile, /^# Reconcile a container's wake rules.*\nwake \*args:\n {4}node scripts\/wake\.js "\$@"$/m);
});

test('the guard recipe is registered beside the route and wake recipes', () => {
  const justfile = readFileSync(join(ROOT, 'justfile'), 'utf8');
  assert.match(justfile, /^# Run the terminal-run guard.*\nguard \*args:\n {4}node scripts\/guard\.js "\$@"$/m);
});
