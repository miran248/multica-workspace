/** Read-only drift report. The table is the expected value; the live workflow, the label set, the
 *  property definitions, the open tickets and their timelines are the observed one. Nothing is
 *  written, and any line is a non-zero exit: a divergence is evidence, never a gate that passed by
 *  assumption.
 *
 *  The ticket side is one read per fact and no oracle. A ticket with no parent whose owner is an agent
 *  seat cannot be promoted and nothing else watches it, so it is a line; a parentless ticket the
 *  human seat owns is exempt, because that lane is pulled by the person and not by a promotion, and a
 *  container is exempt because it is a root by construction — the read is closed, so a container
 *  whose children are all terminal is still read as one. A wakeup rule outside the declared set is a
 *  line naming the rule, because a seat invented a second starter every time a mention did not fire.
 *  A live body goes through the writer's own lint, so the writer and the detector cannot disagree
 *  about what a valid body is, and a live body that still carries the retired `Branch:` line is a
 *  line of its own. A pull request is read from the repository, because the platform links it to a
 *  ticket but stores no base: a delivery pull request based on `main` landed outside the epic's
 *  branch, and the audit names it. The residual a partial row leaves is read in three states,
 *  because the row's starter is its last write: a `promoted` record whose position never landed
 *  started a child from a position the board does not hold; a ticket whose latest record states a
 *  `to` its live position does not hold is the mirror, a record written before a position that never
 *  followed it; and a ticket carrying a `Kind:` whose latest comment-started run is terminal and
 *  wrote no record inside its own window is a run that applied no row at all — unless the guard's
 *  `stuck` record names that run in its note, which is the row the run wrote. A child staged outside
 *  its iteration — above the published pair, or beside open work — was filed into a set that had
 *  already moved on, and a mixed stage reads a container child as the work it is. The pair is read by
 *  kind and its published order from the two children's stages, so the swapped pair in play (candidate
 *  verification below the release) is the ruler and a released-order pair is the bootstrap
 *  exemption, not drift. A container child that names no gate — no label of the catalogue's
 *  `has-human-*` family — is the one illegal shape
 *  a mixed stage has, and it is named by key. Nothing may be left idle: a ticket that is open,
 *  blocker-free, carries no run in flight and no armed rule, and holds a position no lane rests in is
 *  a line naming the fact that makes it idle, while `backlog` awaiting its promotion run, `in_review`
 *  at a gate, `blocked`'s hold, the cancelled sweep's remainder and the human lane's own queue stay
 *  silent. An open ticket at `todo` is a line naming the `claimed` recovery row: `todo` is a
 *  recovery-only position and no route lands there, while an `in_progress` container whose child
 *  is in flight is live and silent. That line starts nothing; the container's heartbeat is the starter that heals it. The
 *  offline half reads `templates/declared.json`: each
 *  retired row's exact measured phrases are scanned over the tracked tree minus `docs/adr/**`, `docs/specs/**`,
 *  `CHANGELOG.md` and the declaring table itself, with only a line beginning `Retired:` stripped,
 *  and the declared wake set is the same table's `wakes` rather than a literal. "Inert" is
 *  not a check: a ticket may sit quietly for a good reason, so the report names the cause a reader
 *  can act on. */
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { ROOT, canonical, loadDeclared, loadTemplate } from './config.js';
import { entrypoint } from './cli.js';
import { run, unpack } from './platform.js';
import { optionNames } from './deployment.js';
import { frontier } from './promote.js';
import { CONTAINER, ISSUE_HEADINGS, WORK_KINDS, beginsAsRecord, childKind, loadTable, lintIssue, parseRecord } from './route.js';

const HOLD = 'hold-reason';
const line = (carrier, expected, observed) => `${carrier}: ${expected} ≠ ${observed}`;
const labelsOf = issue => (issue.labels ?? []).map(label => label?.name ?? label);

/** A container's gate is the label family that names the human acts — `has-human-*`, read from the
 *  catalogue so the family is declared once. A container child carrying no member of it is the one
 *  illegal mixed shape: an absent label means the agent acts for a root epic, and for a container
 *  child it leaves the leaf under it with no gate named at all. */
const gateLabels = catalog => Object.values(catalog.labels ?? {}).map(label => label.name)
  .filter(name => name.startsWith('has-human-'));

/** A container is a ticket its children point at — the graph, never a label or a `Kind:` line. The
 *  parent map is read once per report; a container whose children are all closed is still one
 *  because the board is read closed-included. */
const containersOf = issues => new Set(issues.map(issue => issue.parent_issue_id).filter(Boolean));

/** A ticket is open until its status category says otherwise; a fixture carrying no category is
 *  judged by the position's own name. The platform's categories are the positions' own names, so
 *  `cancelled` is a closed category here, not only `closed` — and it is the cancelled ticket the
 *  closed container set is read for. */
const CLOSED = new Set(['done', 'cancelled', 'closed']);
export const open = issue => (issue.status_category ? !CLOSED.has(issue.status_category) : !CLOSED.has(issue.status));

/** The declared wake set — the whole list, read from the declared table. `shared/instructions.md`
 *  carries the same names in the bullet every seat brief renders, and a pin refuses a drift between
 *  the prose and this declaration. A rule outside the set is what the report prints. */
export const DECLARED_WAKES = loadDeclared().wakes;

/** A wake member's match data is a list of alternatives, each a map of dotted rule paths to the
 *  value or values it accepts: all fields must hold for the alternative to match, and any
 *  alternative matching puts the rule inside the member's shape. */
const valueAt = (object, path) => path.split('.').reduce((value, key) => value == null ? undefined : value[key], object);
const matchesFields = (alternative, rule) => Object.entries(alternative).every(([field, expected]) => {
  const observed = valueAt(rule, field);
  if (observed === undefined) return false;
  if (Array.isArray(observed)) {
    const wanted = (Array.isArray(expected) ? expected : [expected]).map(String).sort();
    return canonical(observed.map(String).sort()) === canonical(wanted);
  }
  const allowed = Array.isArray(expected) ? expected : [expected];
  return allowed.includes(observed);
});

/** The graph's container facts, read from the parent map the report already holds: a container is a
 *  ticket its children point at, and a container that files child epics is one whose children
 *  include a container. No label can forget or fake either, and no second page is read. A member
 *  scoped to a container reaches a container at any depth: the heartbeat floor carries no
 *  condition and is the floor every container carries, while the park release's condition
 *  alternative reaches only a container whose children include a container, so an ordinary
 *  epic's park release is outside the declared set. */
const wakeInScope = (member, alternative, issue, { containers, filing }) => {
  if (member.scope === 'ticket') return !containers.has(issue.id);
  if (member.scope !== 'container') return true;
  if (!containers.has(issue.id)) return false;
  const cadence = !Object.keys(alternative).some(field => field === 'condition' || field.startsWith('condition.'));
  return cadence || filing.has(issue.id);
};

export function matchesWake(member, rule, issue, scope) {
  if (member.instruction !== undefined && rule?.instruction !== member.instruction) return false;
  return (member.matches ?? []).some(alternative =>
    wakeInScope(member, alternative, issue, scope) && matchesFields(alternative, rule));
}

/** The offline catalogue scan: one line per live carrier still instructing a retired row. The scope
 *  is the tracked tree minus the records that keep their text by design and the declaring table
 *  itself; only a line beginning `Retired:` is stripped, so an imperative sentence still prints. */
const RECORD_TREES = ['docs/adr/', 'docs/specs/'];
const DECLARED_TABLE = 'templates/declared.json';
const scannedPath = path => path !== DECLARED_TABLE && path !== 'CHANGELOG.md'
  && !RECORD_TREES.some(tree => path.startsWith(tree));

export function trackedFiles(root = ROOT) {
  const text = execFileSync('git', ['ls-files', '-z'], { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
  return text.split('\0').filter(Boolean);
}

/** Normalised text with each character's source line, so a phrase that wraps across lines still
 *  matches and a hit still names the line it starts on. */
function scanText(text) {
  const normalized = [];
  const at = [];
  const push = (value, line) => { for (const char of value) { normalized.push(char); at.push(line); } };
  text.split(/\r?\n/).forEach((line, index) => {
    if (line.startsWith('Retired:')) return;
    const piece = line.toLowerCase().replace(/\s+/g, ' ').trim();
    if (!piece) return;
    if (normalized.length) push(' ', index + 1);
    push(piece, index + 1);
  });
  return { normalized: normalized.join(''), at };
}

export function catalogueDrift({ declared = loadDeclared(), root = ROOT, tracked } = {}) {
  const rows = declared?.retired ?? [];
  if (!rows.length) return [];
  const files = tracked ?? trackedFiles(root);
  const lines = [];
  for (const path of [...files].sort()) {
    if (!scannedPath(path)) continue;
    let text;
    try { text = readFileSync(join(root, path), 'utf8'); } catch { continue; }
    const { normalized, at } = scanText(text);
    for (const row of rows) {
      let hit = null;
      for (const term of row.terms) {
        const needle = String(term).toLowerCase().replace(/\s+/g, ' ').trim();
        if (!needle) continue;
        const index = normalized.indexOf(needle);
        if (index !== -1 && (!hit || index < hit.index)) hit = { index, term: needle };
      }
      if (hit) lines.push(line(`${path}:${at[hit.index] ?? 1}`, `no retired rule ${row.id}`, JSON.stringify(hit.term)));
    }
  }
  return lines.sort();
}

/** A disabled rule is not drift: the check compares declarations, not enablement. */
const enabled = rule => rule.enabled !== false && !rule.disabled_at;

/** The rule as the report names it: the mode it fires in and the fact that fires it. */
export function wakeShape(rule) {
  const condition = rule.condition ?? null;
  if (condition) {
    const fact = [condition.type, condition.event, condition.field].filter(Boolean).join(' ');
    const value = condition.value === undefined || condition.value === null ? '' : `=${condition.value}`;
    return `${rule.mode ?? rule.kind ?? 'event'} ${fact}${value}`;
  }
  const cadence = rule.kind === 'every' ? `${rule.interval_seconds}s`
    : rule.kind === 'cron' ? (rule.cron_expression ?? 'cron')
      : rule.kind === 'at' ? (rule.at ?? rule.after ?? 'at')
        : null;
  if (cadence !== null) return `${rule.mode ?? rule.kind} ${rule.kind} ${cadence}`;
  return `${rule.mode ?? rule.kind ?? 'event'} ${(rule.event_types ?? []).join(', ') || 'no event'}`;
}

/** The bodies the report judges. A body carrying none of the writer's headings predates the writer
 *  and is legacy, not drift; a container is the root of a stage tree, carries its own shape, and is
 *  not judged by the child template. The keys below are the epic's declared allowance — bodies the
 *  writer never wrote, named rather than hidden, because hiding a line hides the drift that follows
 *  it. The set is closed: `just file` is the only creator, so nothing new can join it. */
export const BODY_ALLOWANCE = ['MIR-592', 'MIR-593', 'MIR-598'];

export function judged(issue, containers) {
  if (BODY_ALLOWANCE.includes(issue.identifier)) return true;
  if (!open(issue) || containers.has(issue.id)) return false;
  const body = String(issue.description ?? '');
  return ISSUE_HEADINGS.some(heading => new RegExp(`^${heading}\\s*$`, 'im').test(body));
}

/** The property names an issue carries. Its `properties` field is the raw id-keyed map unless
 *  `--resolve-properties` is passed, and this read never passes it, so the definitions are what
 *  turn each id into a name. */
function heldProperties(issue, names) {
  const raw = issue.properties ?? {};
  if (Array.isArray(raw)) return raw.map(row => row.name ?? names.get(row.id) ?? row.id);
  return Object.entries(raw)
    .filter(([, value]) => value !== null && value !== undefined && value !== '' && !(Array.isArray(value) && !value.length))
    .map(([key]) => names.get(key) ?? key);
}

/** An open pull request as the audit reads it: the head is the delivering ticket's key and the base
 *  is where it will land. The platform links a pull request to a ticket but carries no base, so the
 *  repository is the reader — and a read that fails is the audit's own failure, never a silent pass. */
export function openPulls(root = ROOT) {
  const text = execFileSync('gh', ['pr', 'list', '--state', 'open', '--limit', '200',
    '--json', 'number,headRefName,baseRefName,url,title'],
  { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
  return text.trim() ? JSON.parse(text) : [];
}

/** The pair is a kind, not an ordinal: the release and the verification are the two children that
 *  close an epic, and every other child is work. */
const PAIR = new Set(['release', 'verification']);

/** A ticket's records, read by the writer's own parser so the report and the writer cannot disagree
 *  about what a record is: a comment whose first line is prose is not one, even when a `**promoted**`
 *  line sits below it, and a malformed line is skipped rather than fatal, because a report that dies
 *  on one comment names no drift at all. */
export function recordEvents(timeline, table) {
  const records = [];
  for (const entry of timeline ?? []) {
    if (entry?.type !== 'comment' || !beginsAsRecord(entry.content)) continue;
    try { records.push({ ...parseRecord(entry.content, table), created_at: entry.created_at ?? '' }); } catch { /* skipped */ }
  }
  return records.sort((a, b) => String(a.created_at).localeCompare(String(b.created_at)));
}

/** A `promoted` record whose announced move never appears in the ticket's activity is a promotion
 *  that never landed: the record's mention dispatched the child against a position the board does
 *  not hold, and the child sits where the record found it. A leaf `promoted` row writes the position
 *  before its record and a container's writes it after, so the move is read on either side of the
 *  record, because reading it only after the record would name every leaf promotion correctly. */
export function stalledPromotion(issue, timeline, table) {
  const record = recordEvents(timeline, table).filter(entry => entry.event === 'promoted').at(-1);
  if (!record) return null;
  const landed = (timeline ?? []).some(entry => entry?.type === 'activity' && entry.action === 'status_changed'
    && (entry.details?.from ?? null) === record.from.status && (entry.details?.to ?? null) === record.to);
  return landed ? null : `none (record ${record.created_at}, still ${issue.status})`;
}

/** The mirror of the state above, in the same check: a record written first on a `none` row whose
 *  position never landed leaves the ticket at the position the record named as its `from`, so the
 *  record's `to` is not the position the board holds. A `promoted` record is the state above — its
 *  move is read on either side of the record — so this reads every other event's latest record. */
export function recordAhead(issue, timeline, table) {
  const record = recordEvents(timeline, table).at(-1);
  if (!record || record.event === 'promoted' || record.to === issue.status) return null;
  return `none (record ${record.created_at} → ${record.to}, still ${issue.status})`;
}

/** The four statuses `issue runs --active` calls in flight; a run in any other status has ended. */
const IN_FLIGHT = new Set(['queued', 'dispatched', 'running', 'waiting_local_directory']);

/** Whether a record's note names one run id exactly: the guard writes `run <id>`, and the token
 *  boundary keeps a longer id — `run-10` for `run-1` — from healing the wrong run. */
const namesRun = (note, runId) => {
  const escaped = String(runId).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`(^|[^A-Za-z0-9_-])${escaped}(?![A-Za-z0-9_-])`).test(String(note ?? ''));
};

/** The third state, whose fact is the run rather than a record: a ticket carrying a `Kind:` whose
 *  latest comment-started run is terminal and posted no record inside its own window applied no row
 *  at all, so neither direction above has anything to read. A 0.15.1 `failed` run with an abnormal
 *  stop reason is the same terminal missing-record case as a silent `completed` run: this reader
 *  classifies the run record's terminal status, and the guard's `stuck` note names the stop reason it
 *  read from that record. The guard's healing `stuck` record lands after that window by construction
 *  and names the run it read in its note, so a `stuck` record whose note names this run is the row
 *  the run wrote. A run still in flight is not a line, and comment-started is the only kind read, so
 *  a wake that legitimately writes nothing — the reviewer's conflicts watch, the iteration close —
 *  is not one either. A `no_agent_route` comment created no run, so it is not read here. The
 *  terminal-run guard's instruction reuses this same check: the reader and the recipe cannot
 *  disagree about which run left its row unwritten. */
export function missingRow(issue, timeline, runs, table) {
  const kind = readKind(issue);
  if (kind === null || kind === CONTAINER) return null;
  const started = (runs ?? []).filter(run => run?.kind === 'comment')
    .sort((a, b) => String(a.created_at ?? a.started_at).localeCompare(String(b.created_at ?? b.started_at))).at(-1);
  if (!started || IN_FLIGHT.has(started.status)) return null;
  const from = started.started_at ?? started.created_at;
  const to = started.completed_at;
  if (!from || !to) return null;
  const wrote = recordEvents(timeline, table).some(record =>
    (record.created_at >= from && record.created_at <= to)
    || (record.event === 'stuck' && namesRun(record.note, started.id)));
  return wrote ? null : `none (run ${started.id}, ended ${to}, still ${issue.status})`;
}

/** A rule is armed while the platform reports it enabled and it has not spent its fire: a mode-once
 *  rule has its one fire, a continuous rule its budget, and the platform disables or pauses the
 *  rule it spent. A spent guard must therefore read as spent and never as armed, or the idle line
 *  would stay silent for the very run that ended writing nothing. */
const armed = rule => enabled(rule) && !rule.paused_reason
  && Number(rule.fire_count ?? 0) < (rule.mode === 'once' ? 1
    : (Number.isFinite(rule.max_fires) ? rule.max_fires : Infinity));

/** Blocker-free: no blocker relation is open and no open blocker is counted. A closed blocker is
 *  history, so a ticket that waited on a finished one is reachable again. */
const blockedBy = issue => (issue.blocked_by ?? [])
  .some(blocker => !(blocker?.closed === true || CLOSED.has(blocker?.status)))
  || Number(issue.blocked_count ?? 0) > 0;

/** The positions a lane reads as at rest: a review gate, a hold, and the human lane's own queue —
 *  that lane is pulled by the person, so no rule is its starter by design. */
const AT_REST = new Set(['in_review', 'blocked']);
/** A container that has not started, is held, or awaits its gate moves nothing beneath it: a child
 *  in `backlog` under one waits on the container's own position. `todo` is not one either: no route
 *  lands a ticket there, and an open ticket sitting there gets its own recovery line. */
const RESTING_CONTAINER = new Set(['backlog', 'in_review', 'blocked']);

/** A ticket is under a cancelled container when `parent_issue_id` reaches a container the sweep
 *  cancelled: those open children are the sweep's remainder, which the cancelled run owns. */
function underCancelled(issue, byId) {
  const seen = new Set();
  let at = issue.parent_issue_id ? byId.get(issue.parent_issue_id) : null;
  while (at && !seen.has(at.id)) {
    if (at.status === 'cancelled' || at.status_category === 'cancelled') return true;
    seen.add(at.id);
    at = at.parent_issue_id ? byId.get(at.parent_issue_id) : null;
  }
  return false;
}

/** The children of each container grouped by stage, the shape `frontier` reads, so the idle line
 *  cannot disagree with the stage a promotion would take. */
const stageNumber = issue => ([null, undefined, ''].includes(issue.stage) ? null : Number(issue.stage));

function stagesOf(issues) {
  const grouped = new Map();
  for (const issue of issues) {
    if (!issue.parent_issue_id) continue;
    if (!grouped.has(issue.parent_issue_id)) grouped.set(issue.parent_issue_id, new Map());
    const stages = grouped.get(issue.parent_issue_id);
    const at = stageNumber(issue);
    if (at === null || !Number.isFinite(at)) continue;
    if (!stages.has(at)) stages.set(at, []);
    stages.get(at).push(issue);
  }
  return grouped;
}

/** A `backlog` ticket awaits its promotion run unless its stage is already the frontier's: its
 *  container's own position is not resting, and the lowest open work stage it sits at is the one
 *  the promotion would have taken — so the edge that would have promoted it has already fired
 *  (MIR-663's child, filed `backlog` after the close that promoted). A child above the frontier is
 *  resting; a child with no container, or one whose parent is unread, has nothing to promote it. */
function awaitingPromotion(issue, { byId, stages }) {
  const parent = issue.parent_issue_id ? byId.get(issue.parent_issue_id) : null;
  if (!parent) return false;
  if (RESTING_CONTAINER.has(parent.status)) return true;
  const at = stageNumber(issue);
  if (at === null || !Number.isFinite(at)) return false;
  let frontierStage = null;
  try {
    const stage = frontier({ stages: [...(stages.get(parent.id) ?? new Map())]
      .map(([number, issues]) => ({ stage: number, issues })) });
    frontierStage = stage ? stage.stage : null;
  } catch { return false; }
  return frontierStage !== null && at > frontierStage;
}

/** The idle state, one predicate: a ticket nothing can start. It is open, blocker-free, carries no
 *  run in flight and no armed rule, and holds a position no lane rests in. `todo` is excluded: the
 *  recovery line in `drift` names the row out, so the idle predicate never doubles it. An
 *  `in_progress` container whose child is in flight is the programme running and is silent. The
 *  fact returned names why it is idle; `null` is silence. The line it feeds starts nothing — the
 *  container's heartbeat is the starter that heals it (see roles/planner.md). */
export function idleFact(issue, { byId, stages, runs, wakes, children = [], inFlight = new Set() }) {
  if (AT_REST.has(issue.status)) return null;
  // `todo` is the recovery-only position and its own line in `drift` names the row out, so the
  // idle predicate never doubles it.
  if (issue.status === 'todo') return null;
  if (issue.assignee_type === 'member') return null;
  if (underCancelled(issue, byId)) return null;
  if (issue.status === 'backlog' && awaitingPromotion(issue, { byId, stages })) return null;
  if ((runs ?? []).some(item => IN_FLIGHT.has(item?.status))) return null;
  if (children.some(child => inFlight.has(child.id))) return null;
  if ((wakes ?? []).some(armed)) return null;
  if (issue.status !== 'backlog') return `${issue.status}, no in-flight run, no armed rule`;
  const at = stageNumber(issue);
  return `${Number.isFinite(at) ? `backlog at frontier stage ${at}` : 'backlog with no stage'}, no in-flight run, no armed rule`;
}

/** An iteration is a spec child and its tickets in consecutive stages, and the closing pair is last.
 *  A delivery child staged above the pair in play was filed into a set that pair had already closed,
 *  and a pair in play sharing its stage with an open work child was published beside work that is
 *  still running: both are a child outside the iteration it belongs to, named by ticket and by both
 *  stages. The pair is read by kind and its order from the two children's stages: the new order is
 *  candidate verification below the release, and a container whose verification child sits above its
 *  release is the released-order bootstrap exemption, read in that order — the pair in play's leading
 *  stage is its lowest open pair child (the verification in the new order, the release on the
 *  exemption), and the exemption is never an order drift line of its own. The pair in play is the
 *  open one, because a pair that has run is history — the next iteration's work sits above it by
 *  design, and a check that measured against the terminal pair would cry wolf for the whole of that
 *  iteration. A closed epic's staging is history too, so the container is read as open or the report
 *  is silent, and an epic with no open pair is measured against nothing. The result is keyed by
 *  ticket id, because the report's order is the ticket key's. */
export function slicingDrift(issues) {
  const found = new Map();
  const note = (issue, expected, observed) => {
    if (!found.has(issue.id)) found.set(issue.id, []);
    found.get(issue.id).push([expected, observed]);
  };
  const kind = new Map(issues.map(issue => [issue.id, readKind(issue)]));
  // A stage is an integer or it is absent: `Number(null)` is 0, and a zero would read as the first
  // stage of every epic that carries one malformed child.
  const stageOf = issue => ([null, undefined, ''].includes(issue.stage) ? null : Number(issue.stage));
  const children = new Map();
  for (const issue of issues.filter(issue => issue.parent_issue_id)) {
    if (!children.has(issue.parent_issue_id)) children.set(issue.parent_issue_id, []);
    children.get(issue.parent_issue_id).push(issue);
  }
  const isPair = issue => PAIR.has(kind.get(issue.id));
  const isOpenPair = issue => isPair(issue) && open(issue);
  // The work predicate is the kind read's own: a `delivery` ticket and a container child are work, so
  // a mixed stage reads as work beside the pair and never as a false line.
  const isOpenWork = issue => WORK_KINDS.has(kind.get(issue.id)) && open(issue) && Number.isFinite(stageOf(issue));
  for (const [parent, kids] of children) {
    const container = issues.find(issue => issue.id === parent);
    if (!container || !open(container)) continue;
    const openPair = kids.filter(isOpenPair).map(issue => ({ kind: kind.get(issue.id), stage: stageOf(issue) }))
      .filter(entry => Number.isFinite(entry.stage));
    if (!openPair.length) continue;
    // The pair's leading stage in the order it was published: the verification's stage below its
    // release in the new order, the release's stage on the released-order bootstrap exemption. In
    // both it is the lowest open pair stage, so the order read changes no line — and a
    // released-order pair is read as the exemption, never as drift.
    const firstPair = Math.min(...openPair.map(entry => entry.stage));
    for (const kid of kids) {
      const at = stageOf(kid);
      if (!Number.isFinite(at)) continue;
      if (isOpenWork(kid) && at > firstPair) note(kid, 'staged below the pair', `stage ${at}, pair at ${firstPair}`);
      // "Beside" is the stage the pair in play shares with running work: a pair above every open
      // work stage is the rule working, and a pair below one is that work child's own line.
      if (isOpenPair(kid) && kids.some(other => isOpenWork(other) && stageOf(other) === at))
        note(kid, 'staged above the open work', `stage ${at}, work at ${at}`);
    }
  }
  return found;
}

/** The body's `Branch:` line is the field ADR-0055 retires: `Kind:` is the base's carrier, and a
 *  live body that still names a base is read as the drift it is. */
export const carriesBranch = issue => /^Branch:\s*\S/m.test(String(issue?.description ?? ''));

/** The ticket's kind, read through the one predicate the promotion and this report share: a body
 *  carrying no `Kind:` line is the container it is (`childKind`), and a value outside the four is
 *  `null` — that is the body lint's line, so this check reports the base it found, never the crash of
 *  an unreadable kind. */
function readKind(issue) {
  try { return childKind(issue); } catch { return null; }
}

/** One line per drift, `<carrier or ticket>: <expected> ≠ <observed>`, in a stable order. */
export function drift({ table, catalog, live, declared: declaredTable = loadDeclared(), root = ROOT }) {
  const lines = [];
  const statuses = new Set(table.statuses);
  const workflow = live.workflow ?? 'Factory';
  const steps = live.steps ?? [];
  const declared = new Map(steps.map(step => [step.status_key, step]));
  for (const status of table.statuses) if (!declared.has(status)) lines.push(line(workflow, `position ${status}`, 'absent'));
  for (const key of [...declared.keys()].filter(key => !statuses.has(key))) lines.push(line(workflow, 'one of the seven positions', key));
  for (const step of steps) {
    const handler = step.handler?.type ?? 'none';
    if (handler !== 'none') lines.push(line(`${workflow} ${step.status_key}`, 'handler none', handler));
    if (step.next_status_key) lines.push(line(`${workflow} ${step.status_key}`, 'no next', step.next_status_key));
    if (step.back_status_key) lines.push(line(`${workflow} ${step.status_key}`, 'no back', step.back_status_key));
  }

  const labels = new Set(live.labels ?? []);
  const expectedLabels = new Set(Object.values(catalog.labels).map(label => label.name));
  for (const name of expectedLabels) if (!labels.has(name)) lines.push(line('labels', name, 'absent'));
  for (const name of labels) if (!expectedLabels.has(name)) lines.push(line('labels', 'not declared', name));

  const properties = live.properties ?? [];
  const names = new Map(properties.map(property => [property.id ?? property.name, property.name]));
  const written = new Set(table.routes.map(route => route.property?.name).filter(Boolean));
  for (const name of written) if (!properties.some(property => property.name === name)) lines.push(line(`property ${name}`, 'declared', 'absent'));
  // The catalogue is the options' carrier, so the comparison holds from the stage that declares
  // them; until then the declaration line above is the finding.
  const declaration = catalog.properties?.[HOLD];
  const property = properties.find(entry => entry.name === HOLD);
  if (declaration?.options && property) {
    const expected = declaration.options.map(String);
    const observed = optionNames(property);
    if (canonical(expected) !== canonical(observed)) lines.push(line(`property ${HOLD}`, expected.join(', '), observed.join(', ')));
  }

  // The catalogue lines are offline and structural: every tracked carrier outside the record trees
  // and the declaring table, with only `Retired:` notices stripped.
  lines.push(...catalogueDrift({ declared: declaredTable, root }));

  // The ticket lines come last, in ticket-key order: two runs over the same live state print the
  // same report, whatever order the platform paged the tickets in. The container set is the parents
  // of every ticket read, closed children included: a container whose children are all terminal is
  // a container, and the read that finds them is what keeps its epic off this report.
  const issues = live.issues ?? [];
  const containers = containersOf(issues);
  // The label family that names a container's gate, read from the catalogue's own declaration.
  const gates = new Set(gateLabels(catalog));
  // A container that files child epics has a child that is itself a container; both facts come
  // from the one parent map, so the board is paged once.
  const filing = new Set(issues.filter(issue => issue.parent_issue_id && containers.has(issue.id))
    .map(issue => issue.parent_issue_id));
  const scope = { containers, filing };
  const byId = new Map(issues.map(issue => [issue.id, issue]));
  const stages = stagesOf(issues);
  const childrenByParent = new Map();
  for (const issue of issues) {
    if (!issue.parent_issue_id) continue;
    if (!childrenByParent.has(issue.parent_issue_id)) childrenByParent.set(issue.parent_issue_id, []);
    childrenByParent.get(issue.parent_issue_id).push(issue);
  }
  const inFlight = new Set(issues.filter(issue => ((live.runs ?? {})[issue.id] ?? [])
    .some(item => IN_FLIGHT.has(item?.status))).map(issue => issue.id));
  const slicing = slicingDrift(issues);
  const tickets = [];
  for (const issue of issues) {
    const carrier = issue.identifier ?? issue.id;
    const order = Number(issue.number ?? /(\d+)/.exec(carrier)?.[1] ?? 0);
    const add = (text) => tickets.push({ order, carrier, text });
    if (judged(issue, containers)) {
      const lint = lintIssue(issue);
      if (lint) add(line(carrier, 'body lint', lint));
    }
    // A base is not a field: a live body that still carries `Branch:` is the retirement's drift,
    // and the readers take the base from the body's `Kind:`.
    if (open(issue) && carriesBranch(issue)) add(line(carrier, 'no Branch: line', 'Branch: present'));
    // `todo` is recovery-only and no route lands there: any open ticket sitting there names the
    // declared `claimed` row that moves it out.
    if (open(issue) && issue.status === 'todo')
      add(line(carrier, 'the claimed recovery row', 'none (still todo)'));
    // A delivery pull request lands on the epic's branch, and only the release crosses into `main`:
    // the head is the delivering ticket's key, so the ticket's kind names the base it must carry.
    const onMain = (live.pulls ?? []).filter(pull => pull.headRefName === carrier && pull.baseRefName === 'main');
    if (onMain.length && readKind(issue) === 'delivery') add(line(carrier, 'base the epic branch', 'main'));
    // A promotion's record is the starter, so a record whose position never landed dispatches a run
    // the board does not agree with: the ticket is named with the record's timestamp and the
    // position it still holds. Its mirror is the record written before a position that never
    // followed it, and the third state is a run that wrote no record at all.
    if (open(issue)) {
      const timeline = (live.timelines ?? {})[issue.id];
      const stalled = stalledPromotion(issue, timeline, table);
      const ahead = recordAhead(issue, timeline, table);
      const missing = missingRow(issue, timeline, (live.runs ?? {})[issue.id], table);
      if (stalled) add(line(carrier, 'a position behind the promoted record', stalled));
      if (ahead) add(line(carrier, 'a position behind the record', ahead));
      if (missing) add(line(carrier, 'a record from the run', missing));
    }
    // A child filed outside its iteration is a slicing drift: the stage it sits in is not the one
    // the pair's own kind allows.
    for (const [expected, observed] of slicing.get(issue.id) ?? []) add(line(carrier, expected, observed));
    // A container child names its gate: the child epic carries a member of the human-act label
    // family, and a container child carrying none is the one illegal mixed shape — the leaf under
    // it has no gate above it. `just audit` names it by key, the line the guide promises; an absent
    // label means the agent acts for a root epic and is never read so for a container child.
    if (open(issue) && issue.parent_issue_id && containers.has(issue.id) && !labelsOf(issue).some(name => gates.has(name)))
      add(line(carrier, 'a gate named', 'none'));
    // Nothing may be left idle: a ticket that is open, blocker-free, carries no run in flight and no
    // armed rule, in a position no lane rests in, is one line naming the fact that makes it idle.
    // The line starts nothing — the container's heartbeat is the starter that heals it.
    if (open(issue) && !blockedBy(issue)) {
      const idle = idleFact(issue, { byId, stages, runs: (live.runs ?? {})[issue.id],
        wakes: (live.wakes ?? {})[issue.id], children: childrenByParent.get(issue.id) ?? [], inFlight });
      if (idle) add(line(carrier, 'a starter', `none (${idle})`));
    }
    // A parentless ticket an agent seat owns has no parent and no promotion: nothing reaches it.
    // A container is exempt, because a container is a root by construction — `just file` requires a
    // parent and a stage, so it can only emit a child, and every epic therefore has no parent. The
    // exemption fails safe: a container whose children were all cancelled reads as a loose ticket
    // here and is named, so the mistake is a printed line and never a silent one.
    if (open(issue) && !issue.parent_issue_id && issue.assignee_type === 'agent' && !containers.has(issue.id))
      add(line(carrier, 'parent', 'absent'));
    // A disabled rule is not drift, and a rule inside the declared set is the set working.
    for (const rule of (live.wakes ?? {})[issue.id] ?? []) {
      if (!enabled(rule) || declaredTable.wakes.some(member => matchesWake(member, rule, issue, scope))) continue;
      add(line(carrier, 'declared wake set', wakeShape(rule)));
    }
    // A blocked ticket carries its reason, and no ticket outside `blocked` carries one.
    const carries = heldProperties(issue, names).includes(HOLD);
    if (issue.status === 'blocked' && !carries) add(line(carrier, `${HOLD} set`, 'unset'));
    if (issue.status !== 'blocked' && carries) add(line(carrier, `${HOLD} unset`, 'set'));
    if (!statuses.has(issue.status)) add(line(carrier, 'one of the seven positions', issue.status));
  }
  tickets.sort((a, b) => (a.order - b.order) || (a.text < b.text ? -1 : 1));
  // The read is paged, so a page that repeats an issue would otherwise repeat its line: the report
  // is a set of facts, and the same fact twice is a report that answers differently on a rerun.
  const seen = new Set();
  for (const ticket of tickets) {
    if (seen.has(ticket.text)) continue;
    seen.add(ticket.text);
    lines.push(ticket.text);
  }
  return lines;
}

/** The live reads the audit compares. Each is one call, and no write is in it: the per-ticket
 *  wakeup and timeline reads are the only ones the platform offers, so they run once per open
 *  ticket, and the open pull requests are the repository's. The run list is the third state's one
 *  read: `issue runs` answers who worked the ticket and whether the last comment-started run left a
 *  record behind. `--include-closed` closes the container
 *  set: `issue list` hides cancelled tickets, and a container whose children are all terminal would
 *  otherwise vanish and print its epic as a ticket nothing reaches. */
export function collect(workspace, runner = run, { pulls = openPulls() } = {}) {
  const workflow = runner(workspace, 'workflow', 'get', 'factory');
  const labels = unpack(runner(workspace, 'label', 'list', '--resource-type', 'issue'), 'labels').map(label => label.name);
  const properties = unpack(runner(workspace, 'property', 'list'), 'properties') ?? [];
  const issues = [];
  for (let offset = 0; ;) {
    const page = runner(workspace, 'issue', 'list', '--limit', '100', '--offset', String(offset), '--include-closed',
      '--fields', 'id,identifier,number,status,status_category,parent_issue_id,assignee_type,stage,labels,properties,description,blocked_by,blocked_count');
    const items = unpack(page, 'issues');
    issues.push(...items);
    if (!page.has_more) break;
    offset += items.length;
  }
  const wakes = {}, timelines = {}, runs = {};
  for (const issue of issues.filter(open)) {
    wakes[issue.id] = runner(workspace, 'issue', 'wakeup', 'list', issue.id) ?? [];
    timelines[issue.id] = runner(workspace, 'issue', 'timeline', issue.id) ?? [];
    runs[issue.id] = unpack(runner(workspace, 'issue', 'runs', issue.id), 'runs') ?? [];
  }
  return { workflow: workflow.name ?? 'Factory', steps: workflow.steps ?? [], labels, properties, issues, wakes, timelines, runs, pulls };
}

const USAGE = `audit [--dry-run]

Reads the live workflow, the label set, the property definitions, the open tickets, their wakeup
rules, timelines and run lists, and the repository's open pull requests, and prints one
\`<carrier or ticket>: <expected> ≠ <observed>\` line per drift. The ticket checks are parentless,
undeclared wakeup, body lint, a live body still carrying \`Branch:\`, a delivery pull request based on
\`main\`, a child staged outside its iteration, a container child that names no gate, and the residual
of a partial row in three states: a \`promoted\` record whose position never landed, a ticket whose
latest record states a \`to\` its live position does not hold, and a ticket carrying a \`Kind:\` whose
latest comment-started run ended without writing a record. A ticket nothing can start is a line —
open, blocker-free, with no run in flight, no armed rule and no resting position — starting nothing;
an open ticket at \`todo\` prints one line naming the \`claimed\` recovery row, and an
\`in_progress\` container whose child is in flight is silent. The offline catalogue scan reads
\`templates/declared.json\` and prints a
line for every live carrier still instructing a retired row's exact phrase, over the tracked tree
minus \`docs/adr/**\`, \`docs/specs/**\`, \`CHANGELOG.md\` and the table itself, with only a line
beginning \`Retired:\` stripped. It writes nothing and exits non-zero on any line; --dry-run is the same
report.`;

function main(args = process.argv.slice(2)) {
  const parsed = parseArgs({ args, allowPositionals: true, options: {
    'dry-run': { type: 'boolean', default: false }, help: { type: 'boolean', short: 'h' },
  } });
  if (parsed.values.help) { console.log(USAGE); return; }
  if (parsed.positionals.length) throw new Error(USAGE);
  const workspace = run('', 'workspace', 'get').id;
  const lines = drift({ table: loadTable(ROOT), catalog: loadTemplate(), declared: loadDeclared(), live: collect(workspace) });
  for (const entry of lines) console.log(entry);
  if (!lines.length) console.log('no drift');
  else process.exitCode = 1;
}

entrypoint(import.meta.url, main);
