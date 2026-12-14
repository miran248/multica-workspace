/** A container's rules are operator state reconciled by one command, never carried in a run's memory.
 *  `just wake <epic>` plans offline, reads the container's live rules once, updates each in place and
 *  creates only what is absent, so a rerun writes nothing. Every container gets the heartbeat floor —
 *  one interval rule that re-reads the board within a day — and a container whose children include a
 *  container also gets the park release that wakes the run reading the member's flip. The shapes are
 *  the declared table's: a desired rule the table does not declare is refused before any write, and a
 *  second rule for one purpose refuses instead of creating or deleting an operator's rule. A paused or
 *  spent rule is re-enabled in place by `wakeup update`, which replaces the whole configuration. */
import { parseArgs } from 'node:util';
import { ROOT, loadDeclared } from './config.js';
import { entrypoint } from './cli.js';
import { run, unpack } from './platform.js';
import { CONTAINER, childKind } from './route.js';
import { matchesWake } from './audit.js';

export const HEARTBEAT = 'heartbeat';
export const PARK_RELEASE = 'park-release';

/** The two rules one container owns: the heartbeat on every container, the park release only on one
 *  that files child epics. The park release's raised budget is the recipe's constant, so a long
 *  programme does not pause itself at the twentieth flip, and both rules wake the Planner. */
export const HEARTBEAT_EVERY = '24h';
export const HEARTBEAT_SECONDS = 86400;
export const PARK_MAX_FIRES = 1000;

const childrenOf = children => [
  ...(children?.stages ?? []).flatMap(entry => entry?.issues ?? []),
  ...(children?.unstaged ?? []),
];

/** A child container carries no `Kind:` line; the graph read and the catalogue share the one kind
 *  predicate. A malformed kind is not read as a container, so a bad body never arms a park release. */
function isContainerChild(child) {
  try { return childKind(child) === CONTAINER; } catch { return false; }
}

/** A rule is enabled when the platform has not disabled or paused it; a spent continuous rule is
 *  paused by the platform, and `wakeup update` explicitly re-enables the configuration. */
const enabledRule = rule => rule.enabled !== false && !rule.disabled_at && !rule.paused_reason;

/** What purpose a live rule serves: a cadence rule is the heartbeat, and a continuous condition on
 *  the assignee (or the retired status field, so an old park release is updated in place) is the park
 *  release. Everything else is another declared wake and is left alone. */
export function purposeOf(rule) {
  if (rule?.kind === 'every' || rule?.kind === 'cron') return HEARTBEAT;
  const condition = rule?.condition;
  if (!condition) return null;
  if (condition.type === 'assignee' || condition.type === 'issue_assignee') return PARK_RELEASE;
  if (condition.type === 'issue_field' && condition.field === 'status') return PARK_RELEASE;
  return null;
}

const assigneeMatches = (condition, plannerId) =>
  (condition?.type === 'assignee' || condition?.type === 'issue_assignee')
  && condition.assignee_type === 'agent' && condition.assignee_id === plannerId;

/** Whether a live rule already holds the declared shape and is enabled; a no-op keeps a rerun from
 *  writing anything. */
function healthy(rule, purpose, plannerId) {
  if (!enabledRule(rule) || rule.agent_id !== plannerId) return false;
  if (purpose === HEARTBEAT)
    return rule.kind === 'every' && rule.mode === 'continuous'
      && rule.interval_seconds === HEARTBEAT_SECONDS && !rule.condition;
  return rule.kind === 'event' && rule.mode === 'continuous' && rule.max_fires === PARK_MAX_FIRES
    && assigneeMatches(rule.condition, plannerId);
}

const heartbeatFlags = plannerId =>
  ['--kind', 'every', '--every', HEARTBEAT_EVERY, '--agent-id', plannerId];
const parkFlags = plannerId =>
  ['--kind', 'event', '--until-assignee', `agent:${plannerId}`, '--mode', 'continuous',
    '--max-fires', String(PARK_MAX_FIRES), '--agent-id', plannerId];

const heartbeatShape = plannerId =>
  ({ kind: 'every', mode: 'continuous', interval_seconds: HEARTBEAT_SECONDS, agent_id: plannerId });
const parkShape = plannerId => ({
  kind: 'event', mode: 'continuous', max_fires: PARK_MAX_FIRES,
  condition: { type: 'assignee', assignee_type: 'agent', assignee_id: plannerId },
});

/** The offline plan: the container's live rules and children in, the writes out. Every check that
 *  can refuse — not a container, a shape outside the declared table, two rules for one purpose — runs
 *  here before the first write. */
export function planWake({ issue, children, rules = [], plannerId, declared = loadDeclared() } = {}) {
  const label = issue?.identifier ?? issue?.id;
  if (!issue?.id) throw new Error('wake: an epic is required');
  if (!plannerId) throw new Error('wake: the Planner seat is required to arm the rules');
  const direct = childrenOf(children);
  if (!direct.length) throw new Error(`wake: ${label} is not a container; only a container carries rules`);
  const filing = direct.some(isContainerChild);
  const scope = { containers: new Set([issue.id]), filing: new Set(filing ? [issue.id] : []) };
  const specs = [
    { key: HEARTBEAT, flags: heartbeatFlags(plannerId), shape: heartbeatShape(plannerId) },
    ...(filing ? [{ key: PARK_RELEASE, flags: parkFlags(plannerId), shape: parkShape(plannerId) }] : []),
  ];
  for (const spec of specs) {
    if (!declared.wakes.some(member => matchesWake(member, spec.shape, issue, scope)))
      throw new Error(`wake: ${spec.key} is outside the declared wake set in templates/declared.json`);
  }
  const operations = specs.map(spec => {
    const matching = rules.filter(rule => purposeOf(rule) === spec.key);
    if (matching.length > 1)
      throw new Error(`wake: ${label} carries ${matching.length} ${spec.key} rules; one purpose has one rule, remove the extras before re-running`);
    const existing = matching[0] ?? null;
    if (!existing) return { key: spec.key, action: 'create', existing: null,
      command: ['issue', 'wakeup', 'create', issue.id, ...spec.flags] };
    if (healthy(existing, spec.key, plannerId))
      return { key: spec.key, action: 'noop', existing, command: null };
    return { key: spec.key, action: 'update', existing,
      command: ['issue', 'wakeup', 'update', issue.id, existing.id, ...spec.flags] };
  });
  return {
    issue: { id: issue.id, identifier: label },
    filing,
    operations,
    writes: operations.filter(operation => operation.command).map(operation => operation.command),
  };
}

/** The recipe's stdout: what the container is, each rule's action, and the exact calls a dry run
 *  would make; a rerun says nothing was written. */
export function wakeText(plan) {
  const header = `${plan.issue.identifier}: ${plan.filing ? 'files child epics' : 'ordinary container'}`;
  if (!plan.writes.length)
    return `${header}\nnothing to write: ${plan.operations.map(operation => operation.key).join(', ')} already reconciled`;
  const lines = [header];
  for (const operation of plan.operations) {
    if (operation.action === 'noop') lines.push(`${operation.key}: unchanged`);
    else if (operation.action === 'update') lines.push(`${operation.key}: update ${operation.existing.id}`);
    else lines.push(`${operation.key}: create`);
    if (operation.command) lines.push(`  multica ${operation.command.join(' ')}`);
  }
  return lines.join('\n');
}

/** The one live rules read and the writes: the ticket and its children answer the graph, the agent
 *  list resolves the Planner seat, and the container's rules are read once. Everything is planned
 *  before the first write, so a refusal writes nothing. */
export function executeWake({ runner = run, workspace, reference, root = ROOT, dryRun = false, declared } = {}) {
  const issue = runner(workspace, 'issue', 'get', reference);
  const children = runner(workspace, 'issue', 'children', issue.id) ?? { stages: [] };
  if (!childrenOf(children).length)
    throw new Error(`wake: ${issue.identifier ?? issue.id} is not a container; only a container carries rules`);
  const agents = unpack(runner(workspace, 'agent', 'list', '--include-archived'), 'agents') ?? [];
  const planners = agents.filter(agent => agent.name === 'planner' && !agent.archived_at);
  if (planners.length !== 1)
    throw new Error(`wake: one live Planner agent is required; found ${planners.length}`);
  const rules = runner(workspace, 'issue', 'wakeup', 'list', issue.id) ?? [];
  const plan = planWake({ issue, children, rules, plannerId: planners[0].id,
    declared: declared ?? loadDeclared(root) });
  if (!dryRun) for (const command of plan.writes) runner(workspace, ...command);
  return plan;
}

/* ---------------------------------------------------------------- the recipe */

const USAGE = `wake <epic> [--dry-run]

Reconciles a container's wake rules as operator state: the daily heartbeat on every container and the
park release on a container whose children include a container. It plans offline, reads the
container's rules once, updates each in place, creates only what is absent and re-enables a paused or
spent rule, so a rerun writes nothing. A non-container, a shape outside templates/declared.json and a
second rule for one purpose refuse before any write. --dry-run prints the calls and writes nothing.`;

function main(args = process.argv.slice(2)) {
  const parsed = parseArgs({ args, allowPositionals: true, options: {
    'dry-run': { type: 'boolean', default: false }, help: { type: 'boolean', short: 'h' },
  } });
  if (parsed.values.help) { console.log(USAGE); return; }
  const [reference] = parsed.positionals;
  if (!reference || parsed.positionals.length > 1) throw new Error(USAGE);
  const workspace = run('', 'workspace', 'get').id;
  const plan = executeWake({ workspace, reference, dryRun: parsed.values['dry-run'] });
  console.log(wakeText(plan));
}

entrypoint(import.meta.url, main);
