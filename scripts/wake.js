/** A container's rules are operator state reconciled by one command, never carried in a run's memory.
 *  `just wake <epic>` plans offline, reads the container's rules once, updates each in place and
 *  creates only what is absent, so a rerun writes nothing. Every container gets the heartbeat floor —
 *  one interval rule that re-reads the board within a day — and a container whose children include a
 *  container also gets the park release that wakes the run reading the member's flip. Every child
 *  ticket that is not itself a container carries one spent terminal-run guard, whose one instruction
 *  is the audit's missing-record check; a container is exempt because its heartbeat covers it. The
 *  shapes are the declared table's: a desired rule the table does not declare is refused before any
 *  write, and a second rule for one purpose refuses instead of creating or deleting an operator's
 *  rule. A paused or spent rule is re-enabled in place by `wakeup update`, which replaces the whole
 *  configuration. */
import { parseArgs } from 'node:util';
import { ROOT, loadDeclared } from './config.js';
import { entrypoint } from './cli.js';
import { run, unpack } from './platform.js';
import { CONTAINER, childKind, loadBudgets, loadTable, planRoute, resolveRow, words } from './route.js';
import { matchesWake, missingRow, open } from './audit.js';

export const HEARTBEAT = 'heartbeat';
export const PARK_RELEASE = 'park-release';
export const GUARD = 'terminal-run-guard';
export const HEARTBEAT_NAME = 'the heartbeat floor';
export const PARK_RELEASE_NAME = 'the park release';
export const GUARD_NAME = 'the terminal-run guard';
export const GUARD_EVENTS = ['task.completed', 'task.failed', 'task.cancelled'];
export const PARK_EVENTS = ['issue.assignee_changed'];
export const GUARD_HOLD = 'needs-info';
export const MAX_INSTRUCTION_BYTES = 12000;

/** Each rule's instruction is read from its declared catalogue member, so the rule the recipe arms
 *  and the shape the audit accepts cannot be two texts. */
export function memberInstruction(name, declared = loadDeclared()) {
  return (declared?.wakes ?? []).find(member => member.name === name)?.instruction;
}
export function guardInstruction(declared = loadDeclared()) {
  return memberInstruction(GUARD_NAME, declared);
}
export const GUARD_INSTRUCTION = guardInstruction(loadDeclared());
export const HEARTBEAT_INSTRUCTION = memberInstruction(HEARTBEAT_NAME, loadDeclared());
export const PARK_RELEASE_INSTRUCTION = memberInstruction(PARK_RELEASE_NAME, loadDeclared());

/** The platform requires an instruction of 1–12000 bytes on every wakeup create and update. An
 *  armed member whose instruction is absent, empty or over the bound refuses before any write, so a
 *  declaration gap is local and never half-armed rules. */
function armedInstruction(declared, name, label) {
  const member = (declared?.wakes ?? []).find(item => item.name === name);
  if (!member) throw new Error(`wake: ${label} is outside the declared wake set in templates/declared.json`);
  const { instruction } = member;
  if (typeof instruction !== 'string' || !instruction.trim()
    || Buffer.byteLength(instruction, 'utf8') > MAX_INSTRUCTION_BYTES)
    throw new Error(`wake: ${name} instruction must contain 1–12000 bytes`);
  return instruction;
}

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

/** Whether a rule is a terminal-run guard: one event rule on the task events that ends a run, with
 *  no condition. The match is deliberately by purpose, so a hand-typed guard is reconciled in place
 *  instead of becoming a second rule, and a spent guard is found again and re-enabled. */
const isTerminalEvent = rule =>
  rule?.kind === 'event' && !rule.condition && Array.isArray(rule.event_types)
  && rule.event_types.some(type => GUARD_EVENTS.includes(type));

/** What purpose a live rule serves: a cadence rule is the heartbeat, an assignee condition — the
 *  live `issue_field`/`assignee` the platform stores, a legacy agent-assignee condition, or the
 *  retired status field, so an old park release is found and updated in place — is the park
 *  release, and an event rule on a terminal task event is the guard. Everything else is another
 *  declared wake and is left alone. */
export function purposeOf(rule) {
  if (rule?.kind === 'every' || rule?.kind === 'cron') return HEARTBEAT;
  if (isTerminalEvent(rule)) return GUARD;
  const condition = rule?.condition;
  if (!condition) return null;
  if (condition.type === 'assignee' || condition.type === 'issue_assignee') return PARK_RELEASE;
  if (condition.type === 'issue_field' && (condition.field === 'assignee' || condition.field === 'status')) return PARK_RELEASE;
  return null;
}

/** The platform stores `--until-assignee` as an `issue_field`/`assignee` agent condition; the legacy
 *  synthetic `assignee`/`issue_assignee` forms are still recognised so an old rule is updated in
 *  place rather than duplicated. */
const assigneeCondition = condition =>
  (condition?.type === 'issue_field' && condition.field === 'assignee')
  || condition?.type === 'assignee' || condition?.type === 'issue_assignee';
const assigneeMatches = (condition, plannerId) =>
  assigneeCondition(condition) && condition.assignee_type === 'agent'
  && condition.assignee_id === plannerId;

const sameEvents = (left, right) => Array.isArray(left) && Array.isArray(right)
  && left.length === right.length && [...left].sort().join('\0') === [...right].sort().join('\0');

/** Whether a live rule already holds the declared shape and is enabled; a no-op keeps a rerun from
 *  writing anything. A mode-once guard is spent after it fires and is re-enabled here, in place. */
function healthy(rule, purpose, plannerId, instruction) {
  if (!enabledRule(rule) || rule.agent_id !== plannerId) return false;
  if (purpose === HEARTBEAT)
    return rule.kind === 'every' && rule.mode === 'continuous'
      && rule.interval_seconds === HEARTBEAT_SECONDS && !rule.condition
      && rule.instruction === instruction;
  if (purpose === GUARD)
    return rule.kind === 'event' && rule.mode === 'once' && !rule.condition
      && sameEvents(rule.event_types, GUARD_EVENTS) && rule.instruction === instruction;
  return rule.kind === 'event' && rule.mode === 'continuous' && rule.max_fires === PARK_MAX_FIRES
    && rule.condition?.type === 'issue_field' && rule.condition?.field === 'assignee'
    && assigneeMatches(rule.condition, plannerId) && sameEvents(rule.event_types, PARK_EVENTS)
    && rule.instruction === instruction;
}

const heartbeatFlags = (plannerId, instruction) =>
  ['--kind', 'every', '--every', HEARTBEAT_EVERY, '--agent-id', plannerId,
    '--instruction', instruction];
const parkFlags = (plannerId, instruction) =>
  ['--kind', 'event', '--until-assignee', `agent:${plannerId}`, '--mode', 'continuous',
    '--max-fires', String(PARK_MAX_FIRES), '--agent-id', plannerId, '--instruction', instruction];
const guardFlags = (plannerId, instruction) =>
  ['--kind', 'event', '--event', GUARD_EVENTS.join(','), '--mode', 'once',
    '--agent-id', plannerId, '--instruction', instruction];

const heartbeatShape = (plannerId, instruction) => ({
  kind: 'every', mode: 'continuous', interval_seconds: HEARTBEAT_SECONDS, agent_id: plannerId, instruction,
});
const parkShape = (plannerId, instruction) => ({
  kind: 'event', mode: 'continuous', max_fires: PARK_MAX_FIRES,
  event_types: [...PARK_EVENTS],
  condition: { type: 'issue_field', field: 'assignee', assignee_type: 'agent', assignee_id: plannerId },
  instruction,
});
const guardShape = (plannerId, instruction) => ({
  kind: 'event', mode: 'once', event_types: [...GUARD_EVENTS], agent_id: plannerId, instruction,
});

/** The offline plan: the container's live rules and children in, the writes out. Every check that
 *  can refuse — not a container, a shape outside the declared table, two rules for one purpose — runs
 *  here before the first write. A direct child container is exempt from the guard: its own terminal
 *  runs are its heartbeat's, not a guard's. */
export function planWake({ issue, children, rules = [], childRules = {}, plannerId, declared = loadDeclared() } = {}) {
  const label = issue?.identifier ?? issue?.id;
  if (!issue?.id) throw new Error('wake: an epic is required');
  if (!plannerId) throw new Error('wake: the Planner seat is required to arm the rules');
  const direct = childrenOf(children);
  if (!direct.length) throw new Error(`wake: ${label} is not a container; only a container carries rules`);
  const filing = direct.some(isContainerChild);
  const scope = { containers: new Set([issue.id]), filing: new Set(filing ? [issue.id] : []) };
  const specDefs = [
    { key: HEARTBEAT, name: HEARTBEAT_NAME, flags: heartbeatFlags, shape: heartbeatShape },
    ...(filing ? [{ key: PARK_RELEASE, name: PARK_RELEASE_NAME, flags: parkFlags, shape: parkShape }] : []),
  ];
  const specs = specDefs.map(def => {
    const instruction = armedInstruction(declared, def.name, def.key);
    const spec = { key: def.key, instruction,
      flags: def.flags(plannerId, instruction), shape: def.shape(plannerId, instruction) };
    if (!(declared?.wakes ?? []).some(member => matchesWake(member, spec.shape, issue, scope)))
      throw new Error(`wake: ${spec.key} is outside the declared wake set in templates/declared.json`);
    return spec;
  });
  const operations = specs.map(spec => {
    const matching = rules.filter(rule => purposeOf(rule) === spec.key);
    if (matching.length > 1)
      throw new Error(`wake: ${label} carries ${matching.length} ${spec.key} rules; one purpose has one rule, remove the extras before re-running`);
    const existing = matching[0] ?? null;
    if (!existing) return { key: spec.key, action: 'create', existing: null,
      command: ['issue', 'wakeup', 'create', issue.id, ...spec.flags] };
    if (healthy(existing, spec.key, plannerId, spec.instruction))
      return { key: spec.key, action: 'noop', existing, command: null };
    return { key: spec.key, action: 'update', existing,
      command: ['issue', 'wakeup', 'update', issue.id, existing.id, ...spec.flags] };
  });

  // One spent guard per child ticket: the event rule fires at most once per arming, so a guard run's
  // own completion cannot start another, and the heartbeat's rerun of this recipe re-arms it.
  const guardChildren = direct.filter(child => !isContainerChild(child));
  if (guardChildren.length) {
    const instruction = armedInstruction(declared, GUARD_NAME, GUARD_NAME);
    const guard = { flags: guardFlags(plannerId, instruction), shape: guardShape(plannerId, instruction) };
    const childScope = { containers: new Set(), filing: new Set() };
    for (const child of guardChildren) {
      const ticket = { id: child.id, identifier: child.identifier ?? child.id };
      const carrier = ticket.identifier;
      if (!(declared?.wakes ?? []).some(member => matchesWake(member, guard.shape, child, childScope)))
        throw new Error(`wake: ${GUARD_NAME} is outside the declared wake set in templates/declared.json`);
      const matching = (childRules[child.id] ?? []).filter(rule => purposeOf(rule) === GUARD);
      if (matching.length > 1)
        throw new Error(`wake: ${carrier} carries ${matching.length} ${GUARD} rules; one purpose has one rule, remove the extras before re-running`);
      const existing = matching[0] ?? null;
      if (!existing)
        operations.push({ key: GUARD, ticket, action: 'create', existing: null,
          command: ['issue', 'wakeup', 'create', child.id, ...guard.flags] });
      else if (healthy(existing, GUARD, plannerId, instruction))
        operations.push({ key: GUARD, ticket, action: 'noop', existing, command: null });
      else
        operations.push({ key: GUARD, ticket, action: 'update', existing,
          command: ['issue', 'wakeup', 'update', child.id, existing.id, ...guard.flags] });
    }
  }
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
  const label = operation => operation.key === GUARD ? `${GUARD} ${operation.ticket.identifier}` : operation.key;
  const header = `${plan.issue.identifier}: ${plan.filing ? 'files child epics' : 'ordinary container'}`;
  if (!plan.writes.length)
    return `${header}\nnothing to write: ${plan.operations.map(label).join(', ')} already reconciled`;
  const lines = [header];
  for (const operation of plan.operations) {
    if (operation.action === 'noop') lines.push(`${label(operation)}: unchanged`);
    else if (operation.action === 'update') lines.push(`${label(operation)}: update ${operation.existing.id}`);
    else lines.push(`${label(operation)}: create`);
    if (operation.command) lines.push(`  multica ${operation.command.join(' ')}`);
  }
  return lines.join('\n');
}

/** The stop reason the platform stores on a 0.15.1 run record: there is no separate `stop_reason`
 *  field; the record carries the human `error` and its `failure_reason`, and both are read from
 *  that record, never inferred from the ticket's position. A silent `completed` run carries none,
 *  so the guard's note stays the plain status line. */
export function stopReasonOf(run) {
  const values = [run?.error, run?.failure_reason]
    .map(value => String(value ?? '').trim().replace(/\s+/g, ' '))
    .filter(Boolean);
  return [...new Set(values)].join('; ') || null;
}

/** A stop reason must not restate the record line's own tokens: `renderComment` refuses a note that
 *  repeats the event or the target status, so a reason word such as `blocked` or `stuck` would make
 *  the guard throw instead of writing its `stuck` row. The reason is sanitised against those tokens
 *  before the note is rendered: a colliding token keeps its meaning and gets `-state` appended, which
 *  also keeps it out of the repeated-token pattern's word boundary. */
function safeReason(reason, avoid = []) {
  let text = reason;
  for (const token of avoid) {
    if (!token) continue;
    const escaped = String(token).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    text = text.replace(new RegExp(`(?<![\\w-])${escaped}(?![\\w-])`, 'gi'), match => `${match}-state`);
  }
  return text;
}

/** The `stuck` note, bounded to the record's one note budget: the run, its terminal status, and —
 *  when the run record names one — the stop reason, sanitised against the line's event/target tokens
 *  and truncated on a word boundary if the reason would take the note over the budget. The run id
 *  stays whole because `missingRow` heals the ticket by matching this note's run id. */
export function guardNote(started, noteWords = loadBudgets().note_words, avoid = []) {
  const status = started.status ?? 'terminal';
  const base = `run ${started.id} ended ${status} with no record`;
  const reason = stopReasonOf(started);
  if (!reason) return base;
  const room = noteWords - words(base);
  if (room < 1) return base;
  const tokens = safeReason(reason, avoid).split(/\s+/);
  const bounded = tokens.length <= room ? tokens.join(' ')
    : room === 1 ? `${tokens[0].slice(0, 24)}…`
      : `${tokens.slice(0, room - 1).join(' ')} …`;
  return `run ${started.id} ended ${status} (${bounded}) with no record`;
}

/** The audit's missing-record check as the guard's whole body: a ticket that is open and whose
 *  latest comment-started run is terminal with no record inside its window plans one `stuck` row,
 *  naming the run it read and the reason that run left in the note; any other state writes nothing
 *  and posts nothing. A `failed` run with an abnormal stop reason and a silent `completed` run are
 *  the same missing-record case, and the note names the stop reason reading the platform run record
 *  so the Planner can tell them apart. It writes no row but `stuck`, so it is never a second
 *  transition owner. */
export function planGuard({ issue, timeline = [], runs = [], table = loadTable(), context, run = null } = {}) {
  if (!issue || !open(issue)) return null;
  if (!missingRow(issue, timeline, runs, table)) return null;
  const started = (runs ?? []).filter(item => item?.kind === 'comment')
    .sort((a, b) => String(a.created_at ?? a.started_at).localeCompare(String(b.created_at ?? b.started_at))).at(-1);
  if (!started) return null;
  const route = resolveRow(table, issue.status, 'stuck');
  const note = guardNote(started, loadBudgets().note_words, [route.event, route.to]);
  return planRoute({ table, ticket: issue, event: 'stuck', hold: GUARD_HOLD, note, context, run });
}

/** The one live rules read and the writes: the ticket and its children answer the graph, the agent
 *  list resolves the Planner seat, the container's rules and each child's rules are read once.
 *  Everything is planned before the first write, so a refusal writes nothing. */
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
  const childRules = {};
  for (const child of childrenOf(children)) {
    if (isContainerChild(child)) continue;
    childRules[child.id] = runner(workspace, 'issue', 'wakeup', 'list', child.id) ?? [];
  }
  const plan = planWake({ issue, children, rules, childRules, plannerId: planners[0].id,
    declared: declared ?? loadDeclared(root) });
  if (!dryRun) for (const command of plan.writes) runner(workspace, ...command);
  return plan;
}

/* ---------------------------------------------------------------- the recipe */

const USAGE = `wake <epic> [--dry-run]

Reconciles a container's wake rules as operator state: the daily heartbeat on every container, the
park release on a container whose children include a container, and one spent terminal-run guard on
every child ticket that is not a container. It plans offline, reads the container's rules and each
child's rules once, updates each in place, creates only what is absent and re-enables a paused or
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
