/** One route row is data and one recipe call. The table is the only route vocabulary and the comment
 *  template is its only writer; the record carries exactly one mention of the seat the row resolved
 *  where the row's dispatch says `mention`, so a stray mention is the one way a route can start a run
 *  nobody asked for — which is why it is refused before anything is written. A row's dispatch is
 *  resolved for the ticket's kind first: a leaf promotion is a `mention` row, a container promotion a
 *  `none` row whose resolved owner already holds it, so it starts nothing. Which write starts a run —
 *  the record's mention, or a `none` row's position — and the suppression that puts a starter last
 *  are the paragraph below and ADR-0006's; a `none` seat's bare `--unassign` is the one write the CLI
 *  refuses to suppress ("--no-start cannot be used with --unassign"), and an unassign starts nothing
 *  either way.
 *
 *  The order is the resolved `dispatch`, and the starter is the row's last write (ADR-0006): the
 *  handoff prose, when a run brings one, is written first; a `mention` row writes the position, the
 *  role (omitted when the ticket already holds the resolved seat, since 0.15.1's same-seat assign is
 *  a no-op) and the property with `--no-start`, then the record whose one mention starts the next
 *  run; a `none` row writes the record first, then the role and the property, then the position,
 *  whose bare write is the platform's own wake — so the run a row starts reads a position and a
 *  record that already exist either way. A `none` row that resolves the seat the ticket already
 *  holds starts nothing and keeps its position suppressed. The 0.15.1 drill proved every other
 *  `--no-start` and the order still needed: a bare position write with no waiting queued run, or
 *  while a run is running, starts a second direct run; a bare assign to a changed seat starts a
 *  direct run; and a comment mention never coalesces into the waiting run. Where the record goes is
 *  a declared input (`--parent`), never an inference, and the ticket's revision is read again before
 *  the first write, so a plan the board has moved past costs nothing. A plan set holds one row per
 *  ticket, and a run whose window already holds a record on the ticket is refused its second row
 *  before the first write. This module and `promote` write that one derivation.
 *
 *  The run itself is a read: a comment-started run is refused a top-level comment on the ticket it
 *  was started on by the platform (#5383, open; PR #5627 closed unmerged on 0.14.3 and the platform
 *  still refuses it on 0.15.1), so its trigger
 *  comment is the placement the row uses when none is declared and the plan's ticket is that same
 *  ticket — and a comment-started run whose trigger cannot be named is refused before the first
 *  write rather than half-applied (ADR-0052). A row written on another ticket is placed top-level
 *  on that ticket, because a comment lives on one ticket and a child cannot carry the epic's. The row
 *  that sends the ticket back to its author carries the finding it wakes that seat with, and is
 *  refused without one: a `fail` whose verdict is prose elsewhere is a run with nothing to rework. */
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import Ajv2020 from 'ajv/dist/2020.js';
import { ROOT, ROLES, canonical, loadSurfaces, loadTemplate, parseJSON, readAsset } from './config.js';
export { loadSurfaces };
import { entrypoint } from './cli.js';
import { run, unpack } from './platform.js';

/** The run this process is executing, named by the daemon's own `MULTICA_TASK_ID`. */
export const TASK = 'MULTICA_TASK_ID';
import { resolveOwners } from './workspace.js';

/** The four kinds a body publishes, and the base each derives (ADR-0055). `Kind:` is the base's
 *  only carrier: a `spec` and a `delivery` child target their parent container's key; the release
 *  targets the branch its parent container descends from — its own parent container's key, or
 *  `main` only at the root; and the verification opens no pull request and its surface is its
 *  container's integration branch — the release candidate it verifies before the merge. A body with
 *  no line, or a value outside the four, is refused rather than read as work, because a kind with a
 *  fallback cannot fail loudly. */
export const KINDS = ['spec', 'delivery', 'release', 'verification'];

export const TABLE = 'routes/table.json';
export const SCHEMA = 'schemas/routes.schema.json';
export const ISSUE_TEMPLATE = 'routes/issue.md';
export const COMMENT_TEMPLATE = 'routes/comment.md';
export const SURFACES = 'routes/surfaces.json';
export const BUDGETS = 'routes/budgets.json';
/** The resolved content paths a plan carries until `applyPlan` writes the bytes beside it. */
export const RECORD = '<record>';
export const PROSE = '<prose>';

/** The five agent seats are the catalogue's own bindings; `human` is the approval owner. */
export const SEATS = [...ROLES, 'human'];
export const ISSUE_HEADINGS = ['## GOAL', '## ACCEPTANCE', '## TRAPS', '## NON-GOALS'];

/** A side-effecting mention: an agent mention starts a run, a member mention notifies. An issue
 *  mention is a link and nothing else, so it is not what this rule counts. */
export const MENTION = /\[@[^\]\n]*\]\(mention:\/\/(?:agent|member)\/[^)\s]+\)/g;
export const hasMention = text => [...String(text ?? '').matchAll(MENTION)].length > 0;
/** One mention chip, as the line renders it and the parser reads it. */
const CHIP = /^\[@([^\]\n]+)\]\(mention:\/\/(agent|member)\/([^)\s]+)\)$/;

export const words = text => (String(text ?? '').trim() ? String(text).trim().split(/\s+/).length : 0);
export const bulletText = items => items.map(item => `- ${item}`).join('\n');

/** ACCEPTANCE is numbered so a verdict can cite a criterion instead of quoting it. A criterion that
 *  already carries its own number is not numbered twice: the body lint re-renders live bodies, which
 *  carry the `A1.` prefix the last render wrote. The number is only a prefix when its separator
 *  follows, so a criterion that begins with a version keeps it — `0.14.3 refuses …` is not a list
 *  item, and stripping its `0.` would rewrite what the author wrote. */
const numbered = items => items.map((item, index) =>
  `A${index + 1}. ${String(item).replace(/^A?\d+[.)]\s+/i, '')}`).join('\n');

/* ---------------------------------------------------------------- the table */

export function loadTable(root = ROOT) {
  return validateTable(parseJSON(readAsset(TABLE, root)), root);
}

export function loadBudgets(root = ROOT) {
  const budgets = parseJSON(readAsset(BUDGETS, root));
  for (const [key, value] of Object.entries(budgets)) {
    if (!Number.isInteger(value) || value < 1) throw new Error(`${BUDGETS}: ${key} is not a positive integer`);
  }
  return budgets;
}

/** The schema closes every set; the pair rule is the one assertion JSON Schema cannot express,
 *  so it is a keyword of the same schema — a repeated `(from, event)` is refused with it. */
function compileTable(root) {
  const ajv = new Ajv2020({ strict: true, allErrors: false });
  ajv.addKeyword({
    keyword: 'uniqueRoutePairs', type: 'array', schemaType: 'boolean',
    error: { message: 'a (from, event) pair repeats' },
    validate: (schema, routes) => {
      const seen = new Set();
      for (const route of routes) {
        for (const from of [route.from].flat()) {
          const key = `${from}/${route.event}`;
          if (seen.has(key)) return false;
          seen.add(key);
        }
      }
      return true;
    },
  });
  return ajv.compile(parseJSON(readAsset(SCHEMA, root)));
}

export function validateTable(table, root = ROOT) {
  const validate = compileTable(root);
  if (!validate(table)) {
    const error = validate.errors[0];
    const member = error.params?.additionalProperty ?? error.params?.missingProperty ?? '';
    throw new Error(`Invalid route table ${error.instancePath}${member ? `/${member}` : ''}: ${error.message}`);
  }
  for (const route of table.routes) {
    if (route.to === 'previous' && route.role !== 'previous')
      throw new Error(`Invalid route table ${route.event}: \`previous\` as a target is the \`previous\` role's own pair`);
  }
  return table;
}

/** One reader for the key space: the row, or a refusal that names the events the status accepts. */
export const eventsFor = (table, status) =>
  table.routes.filter(route => [route.from].flat().includes(status)).map(route => route.event);

export function resolveRow(table, status, event) {
  const route = table.routes.find(item => [item.from].flat().includes(status) && item.event === event);
  if (route) return route;
  const accepted = eventsFor(table, status);
  throw new Error(`No route for (${status}, ${event}); ${status} accepts ${accepted.length ? accepted.join(', ') : 'no event'}`);
}

export const latestRecord = (records, event) => records.filter(record => record.event === event).at(-1) ?? null;

/* ---------------------------------------------------------------- the seats */

const noneSeat = () => ({ kind: 'none', role: 'none', label: null, id: null });

function agentSeat(name, context) {
  if (!ROLES.includes(name)) throw new Error(`Role ${name} is not one of the catalogue's five agent bindings`);
  const agent = (context.agents ?? []).find(item => item.name === name);
  if (!agent) throw new Error(`No live agent is bound to ${name}; the catalogue's bindings are not deployed`);
  return { kind: 'agent', role: name, label: agent.name, id: agent.id };
}

/** The member seat is the approval owner, and a mention of it displays their roster name: the
 *  seat role `human` is a word in the table, not a name in the roster, so a context that carries
 *  no name is refused rather than rendered as `@human`. */
function memberSeat(context) {
  if (!context.humanName) throw new Error('The approval owner has no roster name in this context; a member mention displays the name, never the `human` seat role');
  return { kind: 'member', role: 'human', label: context.humanName, id: context.human };
}

/** A pair as the record writes it: a status and the seat that held it, or `none`. */
export function seatOfPair(pair, context) {
  if (!pair || pair.role === 'none') return noneSeat();
  if (pair.role === 'human') return memberSeat(context);
  return agentSeat(pair.role, context);
}

/** The seat the ticket holds now, which is what `owner` and the record's `from:` read. */
export function heldSeat(ticket, context) {
  if (!ticket.assignee_id) return noneSeat();
  if (ticket.assignee_id === context.human) return memberSeat(context);
  const agent = (context.agents ?? []).find(item => item.id === ticket.assignee_id);
  if (agent) return agentSeat(agent.name, context);
  throw new Error(`Cannot resolve the seat holding ${ticket.identifier ?? ticket.id}: ${ticket.assignee_id} is not a catalogue agent or the approval owner`);
}

/** The pair a derived role reads: one named record kind on this ticket, never the timeline. */
function readPair(table, roleKey, context) {
  const declaration = table.roles[roleKey];
  const record = latestRecord(context.records ?? [], declaration.read.event);
  if (!record) throw new Error(`No ${declaration.read.event} record on this ticket; ${roleKey} reads its ${declaration.read.field}`);
  return record[declaration.read.field];
}

export function resolveSeat(table, roleKey, context) {
  const declaration = table.roles[roleKey];
  if (!declaration) throw new Error(`Unknown role ${roleKey}`);
  const assignee = declaration.assignee;
  if (assignee === null) return noneSeat();
  if (assignee === 'ticket') return heldSeat(context.ticket, context);
  if (assignee === 'member:human') return memberSeat(context);
  if (assignee === 'record') return seatOfPair(readPair(table, roleKey, context), context);
  if (assignee.startsWith('agent:')) return agentSeat(assignee.slice('agent:'.length), context);
  throw new Error(`Unknown assignee form ${assignee} on role ${roleKey}`);
}

/** The mention chip: the agent link starts a run, the member link notifies. The label is the
 *  seat's roster name; the id alone keeps the notification path alive, so a wrong label looks like
 *  a working mention and reaches nobody it names. */
export function mentionOf(seat) {
  if (seat.kind === 'agent') return `[@${seat.label}](mention://agent/${seat.id})`;
  if (seat.kind === 'member') return `[@${seat.label}](mention://member/${seat.id})`;
  return '';
}

/* ---------------------------------------------------------------- the record */

/** The record is one line, and it is the comment's first line: the event, the pair the ticket held
 *  before the row, the status the row writes, and the mention of the seat it resolved. A `none` row
 *  ends at the target status. A note may follow on the next line, and it says only what the line
 *  does not. */
export const RECORD_LINE = /^\*\*([a-z-]+)\*\* · `([^`]*)` → `([^`]*)`(?: · (.+))?$/;
/** A first line that begins as a record, so a comment that opens with prose is not one: a record
 *  quoted below the line stays inert. */
const RECORD_OPENS = /^\*\*[^*\n]+\*\* · /;

export const beginsAsRecord = text => RECORD_OPENS.test(String(text ?? '').split('\n')[0]);

/** The record line the renderer emits for a row: the pair is `status/role`, or `none` when the
 *  ticket held no seat, and the separator and the mention are absent on a `none` row. */
export function recordLine({ event, from, to, mention }) {
  const pair = from?.status ? `${from.status}/${from.role}` : 'none';
  const head = `**${event}** · \`${pair}\` → \`${to}\``;
  return mention ? `${head} · ${mention}` : head;
}

/** The parser reads the first line for the record and keeps the note below it beside the record:
 *  a comment whose first line is not a record is not a record, and one that begins as a record but
 *  is malformed is refused rather than skipped, so `author` and `previous` cannot read past a record
 *  someone meant to post. The note is the one prose the row takes, so a reader that needs the fact
 *  the note carries reads it from the same parse rather than scanning the timeline again. */
export function parseRecord(text, table) {
  const lines = String(text ?? '').split('\n');
  const first = lines[0];
  const line = RECORD_LINE.exec(first);
  if (!line) throw new Error(`The record is the comment's first line — \`**event**\` · \`from\` → \`to\` · the resolved seat's mention — and this line is ${JSON.stringify(first.slice(0, 120))}`);
  const [, event, from, to, chip] = line;
  if (!table.events.includes(event)) throw new Error(`The record event ${event} is not one of the twelve events`);
  if (!table.statuses.includes(to)) throw new Error(`The record target ${to} is not one of the seven positions`);
  const note = lines.slice(1).join('\n').trim();
  return { event, from: parseFrom(from, table), to, mention: chip === undefined ? null : parseMention(chip), note };
}

function parseFrom(value, table) {
  if (value === 'none') return { status: null, role: 'none' };
  const [status, role, ...rest] = value.split('/');
  if (rest.length || !status || !role) throw new Error(`The record's from is <status>/<role> or none; it is ${JSON.stringify(value)}`);
  if (!table.statuses.includes(status)) throw new Error(`The record's from status ${status} is not one of the seven positions`);
  if (role !== 'none' && !SEATS.includes(role)) throw new Error(`The record's from role ${role} is not a seat`);
  return { status, role };
}

/** The trailing field is the resolved seat's own chip, and the parser reads its identity: the seat
 *  the assertion compares is an id, never a role name the mention already carries. */
function parseMention(value) {
  const chip = CHIP.exec(value.trim());
  if (!chip) throw new Error(`The record's last field is the resolved seat's one mention, \`[@name](mention://agent/<id>)\`; it is ${JSON.stringify(value)}`);
  const [, label, kind, id] = chip;
  return { kind, label, id };
}

/** Every record on the ticket, in the order it was posted: a comment whose first line is not a
 *  record is not one, and a malformed record is refused rather than skipped, because `author` and
 *  `previous` would otherwise read past it. */
export function recordHistory(comments, table) {
  const records = [];
  for (const comment of comments ?? []) {
    const text = comment.content ?? '';
    if (!beginsAsRecord(text)) continue;
    records.push({ ...parseRecord(text, table), id: comment.id ?? null, created_at: comment.created_at ?? '' });
  }
  return records.sort((a, b) => String(a.created_at).localeCompare(String(b.created_at)));
}

/* ---------------------------------------------------------------- the templates */

export function renderTemplate(template, values) {
  const lines = [];
  for (const line of template.split('\n')) {
    const whole = /^\{\{([^{}]+)\}\}$/.exec(line)?.[1];
    if (whole !== undefined) {
      const value = values[whole];
      if (value === undefined || value === '') continue;
      lines.push(String(value));
      continue;
    }
    lines.push(line.replace(/\{\{([^{}]+)\}\}/g, (_, key) => {
      if (!Object.hasOwn(values, key)) throw new Error(`Unknown template parameter ${key}`);
      return String(values[key]);
    }));
  }
  return `${lines.join('\n').replace(/\n+$/, '')}\n`;
}

/* ---------------------------------------------------------------- the declared surfaces */

/** One surface row from the declared table, or a refusal naming the ids the table holds. */
export function surfaceRow(id, root = ROOT) {
  const table = loadSurfaces(root);
  const row = table.surfaces.find(item => item.id === id);
  if (!row)
    throw new Error(`Unknown message surface ${id}; ${SURFACES} declares ${table.surfaces.map(item => item.id).join(', ')}`);
  return row;
}

/** A renderer supplies exactly the slots its surface declares: a renamed, missing or extra slot is
 *  refused before the template is read, so the row and the renderer cannot drift apart. */
export function assertSurfaceSlots(id, values, root = ROOT) {
  const row = surfaceRow(id, root);
  const declared = row.slots.map(slot => slot.name).sort();
  const supplied = Object.keys(values).sort();
  if (declared.length !== supplied.length || declared.some((name, index) => name !== supplied[index]))
    throw new Error(`Surface ${id}: the renderer supplies ${supplied.join(', ') || 'no slots'}; ${SURFACES} declares ${declared.join(', ')}`);
  return row;
}

/** The template file a surface's row owns, read once from the declaration. */
export function surfaceTemplate(id, root = ROOT) {
  const row = surfaceRow(id, root);
  if (row.class === 'free-prose' || !row.template)
    throw new Error(`Surface ${id} is free prose and owns no template file`);
  return readAsset(row.template, root);
}

/** A shaped surface's line budgets bound its rendered bytes; an over-budget render fails rather
 *  than truncating or wrapping a fact onto a line the budget did not declare. */
export function assertSurfaceBudget(row, text, { root = ROOT } = {}) {
  if (!Array.isArray(row.budgets)) return text;
  const budgets = loadBudgets(root);
  for (const key of row.budgets) {
    const limit = budgets[key];
    if (!Number.isInteger(limit) || limit < 1)
      throw new Error(`routes/budgets.json: ${key} is not a positive integer`);
    if (!key.endsWith('_lines')) continue;
    const lines = String(text).replace(/\n+$/, '').split('\n');
    if (lines.length > limit)
      throw new Error(`Surface ${row.id} rendered ${lines.length} lines; routes/budgets.json declares ${key}: ${limit} — a fact is never truncated to fit`);
  }
  return text;
}

/** One surface rendered through the one template renderer: the closed map below refuses a surface
 *  id outside the table and outside the shaped classes, the slots are checked against the row and
 *  the line budgets are enforced on the rendered bytes. */
export function renderSurface(id, values, { root = ROOT } = {}) {
  const row = surfaceRow(id, root);
  if (!Object.hasOwn(SURFACE_RENDERERS, id))
    throw new Error(`Surface ${id} is ${row.class} and has no renderer in scripts/route.js's closed renderer map`);
  if (!row.template)
    throw new Error(`Surface ${id} is ${row.class} and owns no template file`);
  assertSurfaceSlots(id, values, root);
  const text = renderTemplate(readAsset(row.template, root), values);
  return assertSurfaceBudget(row, text, { root });
}

/** The closed renderer map: every shaped surface id has one renderer and nothing else does. A new
 *  template, recipe or renderer id without a row fails the surface parity guard. */
const surfaceRenderer = id => function render(values, options = {}) {
  return renderSurface(id, values, options);
};
export const SURFACE_RENDERERS = Object.freeze({
  'ticket-body': surfaceRenderer('ticket-body'),
  'pull-request-body': surfaceRenderer('pull-request-body'),
  'transition-record': surfaceRenderer('transition-record'),
  'stage-close-line': surfaceRenderer('stage-close-line'),
  'candidate-identity': surfaceRenderer('candidate-identity'),
  'release-readback': surfaceRenderer('release-readback'),
  'evidence-block': surfaceRenderer('evidence-block'),
  'reviewer-verdict': surfaceRenderer('reviewer-verdict'),
  'finding': surfaceRenderer('finding'),
  'kickoff-readback': surfaceRenderer('kickoff-readback'),
  'stall-comment': surfaceRenderer('stall-comment'),
  'cancelled-container-record': surfaceRenderer('cancelled-container-record'),
  'iterations-ledger-row': surfaceRenderer('iterations-ledger-row'),
  'loop-charter': surfaceRenderer('loop-charter'),
});

/** The titles are all caps; a template that spells one in another case is refused. The path is
 *  optional because the body lint applies this same reader to a live body, where the reader is the
 *  whole report (the audit prefixes the ticket key) and the failure is the fact it returns. */
function assertHeadings(template, headings, path = '') {
  const where = path ? `${path}: ` : '';
  const found = [...template.matchAll(/^## (.+)$/gm)].map(([, title]) => `## ${title}`);
  for (const heading of found) {
    if (!headings.includes(heading))
      throw new Error(`${where}the section title ${heading} is not one of ${headings.join(', ')}; a title is all caps`);
  }
  let position = 0;
  for (const heading of found) {
    if (heading === headings[position]) position += 1;
  }
  if (position !== headings.length) throw new Error(`${where}the section titles are out of order or missing (${headings.join(', ')})`);
}

/** The body's `Kind:` line, read the way `promote` reads it: the pair's one carrier, and a refusal
 *  when the line is absent — a body with no kind is unreadable, never the `delivery` child the
 *  creator used to imply, because a reader that infers a kind cannot fail loudly. */
export function kindOf(child) {
  const key = child?.identifier ?? child?.id;
  const kind = /^Kind:\s*(\S+)\s*$/mi.exec(child?.description ?? '')?.[1]?.toLowerCase();
  if (!kind)
    throw new Error(`${key}: \`Kind:\` is absent; it is one of ${KINDS.join(', ')} and there is no default`);
  if (!KINDS.includes(kind))
    throw new Error(`${key}: \`Kind: ${kind}\` is not one of ${KINDS.join(', ')}`);
  return kind;
}

/** A container publishes no `Kind:` line — its shape is its children's — so a child that publishes
 *  none is read as a container at any depth, never as a ticket. The absence has one reading and a
 *  `Kind:` outside the four keeps `kindOf`'s refusal: a wrong value is never read as a container. */
export const CONTAINER = 'container';
export function childKind(child) {
  return /^Kind:/mi.test(String(child?.description ?? '')) ? kindOf(child) : CONTAINER;
}

/** The row's effective dispatch for a ticket: a value applies to every ticket; the kind-keyed map
 *  reads the body's one kind reader — a container (no `Kind:` line) takes `container`, a leaf takes
 *  `ticket`. The schema closes the map's keys and values, so a row cannot name a kind or value the
 *  reader does not know. */
export function dispatchOf(route, ticket) {
  const declaration = route?.dispatch;
  if (declaration === 'mention' || declaration === 'none') return declaration;
  if (declaration && typeof declaration === 'object' && !Array.isArray(declaration)) {
    const key = childKind(ticket) === CONTAINER ? 'container' : 'ticket';
    const resolved = declaration[key];
    if (resolved === 'mention' || resolved === 'none') return resolved;
  }
  throw new Error(`Route ${route?.event}: dispatch is neither \`mention\`, \`none\` nor the kind-keyed \`{ container, ticket }\` map`);
}

/** The kinds that are work to a container's frontier: the `delivery` ticket and the container child.
 *  A `spec` child's stage is the spec run's own and the pair is not work, so neither is in the set;
 *  the promotion and the audit's slicing check both read this one set. */
export const WORK_KINDS = new Set(['delivery', CONTAINER]);

/** One refusal for a ticket whose base cannot be read from its parent's ancestry: an absent parent,
 *  a parent with no key, or a nested parent whose own parent cannot be read is never read as a root
 *  that would send a release or verification to `main`. */
export const NO_BASE = "the ticket names no parent container it can read; its base is derived from the kind and the parent's ancestry and never falls back to `main`";

/** The container chain a base is derived from, nearest first: the parent container's key and, when
 *  that container is itself nested, its parent container's key. The ancestor read is made only for
 *  the `release`, which targets the branch the parent container descends from; a `spec`, `delivery`
 *  or `verification` child stops at its parent container's key — the verification's surface is the
 *  container's own integration branch, the release candidate, not the branch its release landed on.
 *  A parent that cannot be read is one refusal, never a fallback to `main`. */
export function ancestryOf(kind, parent, readAncestor = () => null) {
  if (!KINDS.includes(kind))
    throw new Error(`\`Kind: ${kind}\` is not one of ${KINDS.join(', ')}`);
  const key = parent?.identifier ?? parent?.id;
  if (!key) throw new Error(NO_BASE);
  if (kind === 'spec' || kind === 'delivery' || kind === 'verification') return [key];
  if (!parent.parent_issue_id) return [key];
  let ancestor;
  try {
    ancestor = readAncestor(parent.parent_issue_id);
  } catch (error) {
    throw new Error(NO_BASE, { cause: error });
  }
  const ancestorKey = ancestor?.identifier ?? ancestor?.id;
  if (!ancestorKey) throw new Error(NO_BASE);
  return [key, ancestorKey];
}

/** The base is derived from the kind and the parent's ancestry, and there is no fallback: a `spec`
 *  and a `delivery` child's is its parent container's key; the `release` targets the branch its
 *  parent container descends from — its parent container's key when nested, `main` at the root —
 *  and the `verification` opens no pull request and reads its container's integration branch, the
 *  release candidate, which is that same parent container key. An undeclared kind is refused, never
 *  read as a delivery child, and an absent ancestry is the same one refusal. */
export function baseOf(kind, ancestry) {
  if (!KINDS.includes(kind))
    throw new Error(`\`Kind: ${kind}\` is not one of ${KINDS.join(', ')}`);
  if (!Array.isArray(ancestry) || !ancestry[0]) throw new Error(NO_BASE);
  const [parent, ancestor] = ancestry;
  if (kind === 'spec' || kind === 'delivery' || kind === 'verification') return parent;
  return ancestor ?? 'main';
}

export function renderIssue(parts, { root = ROOT, template = readAsset(ISSUE_TEMPLATE, root) } = {}) {
  assertHeadings(template, ISSUE_HEADINGS, ISSUE_TEMPLATE);
  const budgets = loadBudgets(root);
  const goal = String(parts.goal ?? '').trim();
  const acceptance = parts.acceptance ?? [];
  const traps = parts.traps ?? [];
  const nonGoals = parts.non_goals ?? [];
  const kind = String(parts.kind ?? '').trim();
  if (!kind) throw new Error('Kind: is absent');
  if (words(goal) > budgets.goal_words) throw new Error(`GOAL is ${words(goal)} words; the budget is ${budgets.goal_words}`);
  if (acceptance.length > budgets.acceptance_bullets) throw new Error(`ACCEPTANCE has ${acceptance.length} criteria; the budget is ${budgets.acceptance_bullets}`);
  if (traps.length > budgets.trap_bullets) throw new Error(`TRAPS has ${traps.length} bullets; the budget is ${budgets.trap_bullets}`);
  for (const trap of traps) if (words(trap) > budgets.trap_words) throw new Error(`A TRAP is ${words(trap)} words; the budget is ${budgets.trap_words}`);
  if (nonGoals.length > budgets.non_goals_bullets) throw new Error(`NON-GOALS has ${nonGoals.length} bullets; the budget is ${budgets.non_goals_bullets}`);
  const values = {
    repository: String(parts.repository ?? ''), kind,
    goal, acceptance: numbered(acceptance),
    // A whole-line empty value is dropped by the renderer, so a section with no trap would vanish
    // and take its heading with it: no trap renders as the one bullet that says so.
    traps: bulletText(traps.length ? traps : ['none known']),
    non_goals: bulletText(nonGoals),
  };
  assertSurfaceSlots('ticket-body', values, root);
  return renderTemplate(template, values);
}

/** The record is one line plus an optional note, and the note is the only prose the row takes: a
 *  note over the budget, or one repeating the event token or the target token, restates the line
 *  and is refused. A whole-line empty value is dropped, so a row with no note is one line. */
export function renderComment(parts, { root = ROOT, template = readAsset(COMMENT_TEMPLATE, root) } = {}) {
  const budgets = loadBudgets(root);
  const event = String(parts.event ?? '').trim();
  const to = String(parts.to ?? '').trim();
  const note = String(parts.note ?? '').trim();
  const evidence = (parts.evidence ?? []).map(item => String(item ?? '').trim()).filter(Boolean);
  if (words(note) > budgets.note_words) throw new Error(`The note is ${words(note)} words; the budget is ${budgets.note_words}`);
  for (const bullet of evidence)
    if (words(bullet) > budgets.note_words) throw new Error(`An evidence bullet is ${words(bullet)} words; the budget is ${budgets.note_words}`);
  if (note) {
    const repeated = [event, to].find(token => token && new RegExp(`(^|[^\\w-])${token.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}($|[^\\w-])`, 'i').test(note));
    if (repeated) throw new Error(`The note repeats \`${repeated}\`, which the line already states; a note says only what the line does not`);
  }
  const values = {
    record: recordLine({ event, from: parts.from, to, mention: parts.mention ?? '' }),
    note,
  };
  assertSurfaceSlots('transition-record', values, root);
  const rendered = renderTemplate(template, values);
  // The finding sits below the line the way the note does: the record stays the comment's first
  // line, so a quoted record under it is still not a record.
  return evidence.length ? `${rendered.trimEnd()}\n\n${bulletText(evidence)}\n` : rendered;
}

/** The record is self-checking: the line is the row it was planned for, the mention on it is the
 *  identity of the seat the row resolved, and no other mention appears anywhere in the comment. */
export function assertRecord(text, { table, route, target, origin, seat, dispatch }) {
  const parsed = parseRecord(text, table);
  const expected = { event: route.event, from: origin, to: target };
  if (parsed.event !== expected.event || canonical(parsed.from) !== canonical(expected.from) || parsed.to !== expected.to)
    throw new Error(`The record line ${JSON.stringify(parsed)} is not the row it was planned for ${JSON.stringify(expected)}`);
  const found = [...text.matchAll(MENTION)].map(([link]) => link);
  const active = dispatch ?? route.dispatch;
  if (active !== 'mention' && active !== 'none')
    throw new Error(`A row's dispatch is not resolved to \`mention\` or \`none\`; it is ${JSON.stringify(active)}`);
  const wanted = active === 'mention' ? seat : null;
  if (!wanted) {
    if (found.length) throw new Error(`A ${active} row's record carries no mention; it carries ${found.join(', ')}`);
    return parsed;
  }
  // The identity is the id: the mention's label is prose, the seat it dispatches is not.
  if (!parsed.mention || parsed.mention.kind !== wanted.kind || parsed.mention.id !== wanted.id)
    throw new Error(`The record's mention is ${parsed.mention ? `${parsed.mention.kind} ${parsed.mention.id}` : 'absent'}, not the seat the row resolved (${wanted.kind} ${wanted.id})`);
  if (found.length !== 1)
    throw new Error(`A mention row's record carries exactly one mention — the one on its line; it carries ${found.length}`);
  return parsed;
}

/* ---------------------------------------------------------------- the plan */

/** The `hold-reason` options the catalogue declares. The property is the seats stage's carrier, so
 *  this reader is empty until that stage declares it and refuses an undeclared `--hold` from then
 *  on; the audit's options comparison reads the same declaration. */
export function holdReasonOptions(root = ROOT) {
  const declared = loadTemplate('default', root).properties?.['hold-reason']?.options;
  return Array.isArray(declared) ? declared.map(String) : [];
}

/** The ticket's own body, read for the review rendering: a lowercase or capital field, either
 *  heading case, and nothing invented when a section is absent. */
export function issueParts(ticket) {
  const body = ticket.description ?? '';
  const field = name => new RegExp(`^${name}:\\s*(.+)$`, 'mi').exec(body)?.[1]?.trim() ?? '';
  const sections = {};
  let current = null;
  for (const line of body.split('\n')) {
    const heading = /^##\s+(.+?)\s*$/.exec(line);
    if (heading) {
      current = heading[1].toUpperCase();
      sections[current] = [];
    } else if (current) sections[current].push(line);
  }
  const section = names => names.map(name => (sections[name] ?? []).join('\n')).join('\n').trim();
  const bullets = text => text.split('\n').map(line => line.replace(/^\s*[-*]\s*/, '').trim()).filter(Boolean);
  return {
    repository: field('repo'), kind: field('kind'),
    goal: section(['GOAL', 'WHAT']),
    acceptance: bullets(section(['ACCEPTANCE'])),
    traps: bullets(section(['TRAPS'])),
    non_goals: bullets(section(['NON-GOALS'])),
  };
}

/** The writer's own rules, applied to a live body: the same headings, the same parser and the same
 *  budgets the creator enforces. Returns the fact a body fails on, or `null` when it is the shape
 *  `routes/issue.md` renders — so the writer and the audit cannot disagree about a valid body. */
export function lintIssue(ticket, root = ROOT) {
  try {
    assertHeadings(String(ticket.description ?? ''), ISSUE_HEADINGS);
    const parts = issueParts(ticket);
    if (!parts.repository) throw new Error('Repo: is absent');
    if (!parts.kind) throw new Error('Kind: is absent');
    // The base's carrier is the kind: a value outside the four is a body the readers refuse, so
    // the lint names it rather than leaving it to the first promotion that reads it.
    if (!KINDS.includes(parts.kind.toLowerCase()))
      throw new Error(`Kind: ${parts.kind} is not one of ${KINDS.join(', ')}`);
    renderIssue(parts, { root });
  } catch (error) {
    return error.message;
  }
  return null;
}

/** The run's own record, when the platform can name it: `kind: comment` means the run was started
 *  by a comment, `trigger_comment_id` is the only comment it may reply under, and `ticket` is the
 *  ticket it was started on — the fact the record's placement is read against. A run the list does
 *  not carry — an operator's shell, a ticket another run is working — is no placement input at all,
 *  and the platform's own refusal stays the wall. */
export function startedBy({ runner = run, workspace, ticket, task = process.env[TASK] }) {
  if (!task) return null;
  const mine = (unpack(runner(workspace, 'issue', 'runs', ticket.id), 'runs') ?? []).find(item => item.id === task);
  if (!mine) return null;
  return { id: mine.id, kind: mine.kind ?? null, trigger: mine.trigger_comment_id ?? null, ticket: ticket.id,
    started_at: mine.started_at ?? mine.created_at ?? null, completed_at: mine.completed_at ?? null };
}

/** The record's placement: the comment it replies under, or `null` for a top-level comment on the
 *  plan's ticket. An explicit declaration is never overridden and a blank one is still refused — a
 *  blank value is the top-level comment it was meant to replace. The run's trigger is the placement
 *  only when the plan's ticket is the ticket the run was started on: a comment lives on one ticket,
 *  so `just promote`'s epic-level run places each child's record top-level on that child, where the
 *  seat the record wakes can read it. A comment-started run writing its own ticket's row replies
 *  under its trigger, and refuses before the first write when it cannot name it, because the
 *  platform refuses that run a top-level comment on the ticket it was started on (#5383). */
function declaredParent(parent, run, ticket) {
  const declared = parent === undefined || parent === null ? null : String(parent).trim();
  if (declared) return declared;
  if (parent !== undefined && parent !== null)
    throw new Error('--parent names no comment; the record replies under the comment that started the run, and a blank value is not a placement');
  if (run?.kind !== 'comment') return null;
  // The placement is a fact of the plan's ticket, never of the run alone: a row written on another
  // ticket cannot reply under a comment that ticket does not carry.
  if (!run.ticket || !ticket?.id || String(run.ticket) !== String(ticket.id)) return null;
  if (!run.trigger)
    throw new Error('This run was started by a comment, and a comment-started run cannot post a top-level comment; the record replies under the comment that started it — pass --parent <trigger comment>');
  return run.trigger;
}

/** A row that sends the ticket back to its author carries the finding, so the seat its record wakes
 *  reads what to fix: `fail` and `changes` are the table's `author` rows, and one of them without
 *  an evidence bullet is a run with nothing to rework (ADR-0052). Any other row takes none — a
 *  finding on a hand-off nobody reworks is prose the next seat did not ask for. */
function evidenceBullets(route, evidence = []) {
  const bullets = evidence.map(item => String(item ?? '').trim()).filter(Boolean);
  if (route.role !== 'author') {
    if (bullets.length) throw new Error(`Route ${route.event} writes ${route.role} and takes no --evidence; a finding belongs on the row that sends the ticket back to its author`);
    return [];
  }
  if (!bullets.length)
    throw new Error(`Route ${route.event} sends the ticket back to its author; pass --evidence <finding> at least once, so the seat it wakes reads the finding (P2 — file:line: trigger; consequence; fix)`);
  return bullets;
}

function propertyWrite(route, hold, options = []) {
  if (!route.property) {
    if (hold) throw new Error(`Route ${route.event} declares no property operation and takes no --hold`);
    return null;
  }
  if (route.property.op === 'set') {
    if (!hold) throw new Error(`Route ${route.event} sets ${route.property.name}; pass --hold <needs-info|needs-decision|external|host-unreachable>`);
    if (options.length && !options.includes(hold))
      throw new Error(`Route ${route.event} sets ${route.property.name}; ${hold} is not one of its options (${options.join(', ')})`);
    return { name: route.property.name, op: 'set', value: hold };
  }
  if (hold) throw new Error(`Route ${route.event} clears ${route.property.name} and takes no --hold`);
  return { name: route.property.name, op: 'clear' };
}

/** Which write starts the next run: the record on a `mention` row, whose one mention of the resolved
 *  seat is the starter; the position on a `none` row, whose bare write is the platform's own
 *  sub-issue wake (ADR-0026). A `none` row that resolves the seat the ticket already holds — a
 *  container's `promoted` row, whose `owner` is the seat already on the container — starts nothing:
 *  that position write would wake the seat already holding it (ADR-0006, ADR-0048). */
export function starterOf(route, seat, held, dispatch = route.dispatch) {
  if (dispatch === 'mention') return 'record';
  return seat.kind !== 'none' && seat.id === held.id ? null : 'position';
}

/** The record a run's window already holds on this ticket: the platform's run record names the
 *  window (`started_at` / `completed_at`, open-ended while the run is live), and a record created
 *  inside it is a row this run already wrote. One row per ticket per run; the second is refused
 *  before the first write, naming the record it read. */
export function priorRecordInRun({ run, records = [] }) {
  if (!run?.started_at) return null;
  const from = String(run.started_at);
  const to = run.completed_at ? String(run.completed_at) : null;
  // The comment that started a comment-started run is the run's trigger, never a row the run wrote,
  // even when the platform's second-precision clock puts it at the run's own start.
  const trigger = run.trigger ?? null;
  return (records ?? []).find(record => record?.created_at
    && !(trigger && record.id && String(record.id) === String(trigger))
    && String(record.created_at) >= from
    && (to === null || String(record.created_at) <= to)) ?? null;
}

const isStatusWrite = write => write.command[1] === 'status';
const isCommentWrite = write => write.command[1] === 'comment' && write.command[2] === 'add';
const writePayload = write => write.prose ?? write.content ?? '';

/** The plan's one order, checked at the seam every plan is made and returned through: one row writes
 *  one position and one record; the handoff prose, when present, is the first write; and a status
 *  write never follows a comment carrying a mention — the mention has already queued a run, and a
 *  status behind it is the MIR-830 race. A two-row plan breaks the one-position rule, a plan moving
 *  a position before its prose breaks the first-write rule, and a status after a mention breaks the
 *  binding rule; each is refused before the plan leaves this module. */
export function assertPlanOrder(plan) {
  const writes = Array.isArray(plan) ? plan : plan?.writes;
  if (!Array.isArray(writes)) throw new Error('A plan is a write list; none was given');
  const prose = writes.map((write, index) => ({ write, index })).filter(({ write }) => write.prose !== undefined);
  const positions = writes.map((write, index) => ({ write, index })).filter(({ write }) => isStatusWrite(write));
  if (positions.length > 1)
    throw new Error(`One plan applies one row to one ticket; it writes ${positions.length} positions`);
  const records = writes.filter(write => write.content !== undefined);
  if (records.length > 1) throw new Error(`One plan writes one record; it writes ${records.length}`);
  if (prose.length > 1) throw new Error(`One plan writes one prose comment; it writes ${prose.length}`);
  if (prose.length && prose[0].index !== 0)
    throw new Error('The handoff prose is the plan\'s first write; a plan moving a position before its prose comment is refused');
  for (const { index } of positions) {
    if (writes.slice(0, index).some(entry => isCommentWrite(entry) && hasMention(writePayload(entry))))
      throw new Error('A status write after a comment carrying a mention is refused: the mention already queued a run, and the status write behind it is the MIR-830 race');
  }
  return writes;
}

export function planRoute({ table = loadTable(), ticket, event, hold, note, evidence, parent, run, prose, context }, settings = {}) {
  const route = resolveRow(table, ticket.status, event);
  const dispatch = dispatchOf(route, ticket);
  const prior = priorRecordInRun({ run, records: context?.records ?? [] });
  if (prior)
    throw new Error(`${ticket.identifier ?? ticket.id}: run ${run?.id ?? 'this run'} already routed this ticket — the ${prior.event} record at ${prior.created_at} sits inside its window; one row per ticket per run`);
  const seat = resolveSeat(table, route.role, { ...context, ticket });
  const held = heldSeat(ticket, context);
  const origin = { status: held.kind === 'none' ? null : ticket.status, role: held.role };
  const target = route.to === 'previous' ? readPair(table, 'previous', context).status : route.to;
  if (!target) throw new Error(`Route ${event} resolves to no target status`);
  const proseText = prose === undefined || prose === null ? '' : String(prose).trim();
  if (proseText && hasMention(proseText))
    throw new Error('The handoff prose carries a mention; a mention in prose would queue a run nobody routed');
  // A `set` row refuses a value the catalogue does not declare; the options are read only for the
  // rows that write the property, and an undeclared property carries no options to compare.
  const options = settings.propertyOptions
    ?? (route.property?.op === 'set' ? holdReasonOptions(settings.root) : []);
  const property = propertyWrite(route, hold, options);
  const finding = evidenceBullets(route, evidence);
  const placement = declaredParent(parent, run, ticket);
  const comment = renderComment({
    event, from: origin, to: target,
    mention: dispatch === 'mention' ? mentionOf(seat) : '',
    note, evidence: finding,
  }, settings);
  assertRecord(comment, { table, route, target, origin, seat, dispatch });
  const starter = starterOf(route, seat, held, dispatch);
  const placementFlag = placement ? ['--parent', placement] : [];
  const record = ['issue', 'comment', 'add', ticket.id, '--content-file', RECORD, ...placementFlag];
  // A `none` row's position is its starter, so it is the one bare status write the row makes; every
  // other row's position is suppressed, and a container promotion resolves the seat it already
  // holds so its position is suppressed too and nothing dispatches.
  const position = { command: ['issue', 'status', ticket.id, target, ...(starter === 'position' ? [] : ['--no-start'])] };
  // The 0.15.1 drill proved a same-seat assign is a no-op, so a resolved seat the ticket already
  // holds writes no assign; a changed seat still needs `--no-start` because a bare assign starts a
  // direct run. A `none` seat is an unassign, and 0.15.1 still refuses `--unassign --no-start`:
  // the flag pair fails before any write, which would leave the position moved and the record
  // unposted. An unassign starts no run on its own, so the suppression it would buy is already
  // its behaviour.
  const sameSeat = seat.kind !== 'none' && held.kind === seat.kind && held.id === seat.id;
  const role = sameSeat ? null : { command: seat.kind === 'none'
    ? ['issue', 'assign', ticket.id, '--unassign']
    : ['issue', 'assign', ticket.id, '--to-id', seat.id, '--no-start'] };
  const operation = property && { command: property.op === 'set'
    ? ['issue', 'property', 'set', ticket.id, '--name', property.name, '--value', property.value]
    : ['issue', 'property', 'unset', ticket.id, '--name', property.name] };
  const row = dispatch === 'mention'
    // The record last: the mention is the row's starter, and the run it starts reads a position and
    // a role that already exist (ADR-0006).
    ? [position, ...(role ? [role] : []), ...(operation ? [operation] : []), { command: record, content: comment }]
    // The record first: a `none` row's position is its starter, and the run that position starts
    // reads a record that already exists.
    : [{ command: record, content: comment }, ...(role ? [role] : []), ...(operation ? [operation] : []), position];
  const handoff = proseText ? {
    command: ['issue', 'comment', 'add', ticket.id, '--content-file', PROSE, ...placementFlag],
    prose: proseText,
  } : null;
  const writes = [...(handoff ? [handoff] : []), ...row];
  assertPlanOrder(writes);
  return {
    route, dispatch, seat, origin, status: target, role: route.role, property, starter, parent: placement, evidence: finding,
    // The pair the plan was computed against: the write reads it again before the first write.
    ticket: ticket.id, revision: ticket.revision,
    comment, prose: proseText || null, writes,
  };
}

/** The stdout of a dry run and of a real one alike: the record, its placement, then every write in
 *  the order it is made. */
export function planText(plan) {
  const lines = [`template ${COMMENT_TEMPLATE}`,
    `placement: ${plan.parent ? `reply under ${plan.parent}` : 'top-level comment'}`];
  for (const write of plan.writes) {
    const command = write.command.map(argument => (argument === RECORD || argument === PROSE) ? '-' : argument);
    lines.push(`write: multica ${command.join(' ')}`);
    const text = write.content ?? write.prose;
    if (text !== undefined) lines.push(text.trimEnd());
  }
  return lines.join('\n');
}

/** The row reads the ticket's revision before it posts. A plan whose ticket has moved — the case a
 *  second run computes from the same snapshot — is refused with nothing written, so no duplicate
 *  record and no second mention can be fired at a board that already moved. */
export function assertUnmoved(plan, current) {
  const seen = plan.revision;
  const now = current?.revision;
  if (seen === undefined || seen === null || now === undefined || now === null)
    throw new Error('The ticket carries no revision; a row reads it before it posts and refuses a board it cannot compare');
  if (String(seen) !== String(now))
    throw new Error(`The ticket moved since this row was planned (revision ${seen} → ${now}); nothing was written — plan the row again`);
}

/** The record's bytes are written beside the checkout, so `--content-file` reads a path inside
 *  the working directory and nothing of the run survives it. */
export function applyPlan(plan, { runner = run, workspace, root = ROOT } = {}) {
  assertUnmoved(plan, runner(workspace, 'issue', 'get', plan.ticket));
  const directory = join(root, '.local');
  mkdirSync(directory, { recursive: true });
  const temporary = mkdtempSync(join(directory, 'route-'));
  try {
    const record = join(temporary, 'record.md');
    writeFileSync(record, plan.comment);
    const proseWrite = plan.writes.find(write => write.prose !== undefined);
    const prose = proseWrite ? join(temporary, 'prose.md') : null;
    if (prose) writeFileSync(prose, proseWrite.prose);
    for (const write of plan.writes)
      runner(workspace, ...write.command.map(argument => (argument === RECORD ? record : argument === PROSE ? prose : argument)));
  } finally {
    rmSync(temporary, { recursive: true, force: true });
  }
}

export function routeContext({ runner = run, workspace, table, ticket }) {
  const agents = unpack(runner(workspace, 'agent', 'list'), 'agents');
  const members = unpack(runner(workspace, 'workspace', 'member', 'list'), 'members');
  const owner = resolveOwners(members)[0];
  const comments = unpack(runner(workspace, 'issue', 'comment', 'list', ticket.id), 'comments');
  return { ticket, agents, human: owner.user_id, humanName: owner.name, records: recordHistory(comments, table) };
}

export function executeRoute({ runner = run, workspace, ticket: reference, event, root = ROOT, table = loadTable(root), dryRun = false, settings = {}, task = process.env[TASK], ...options }) {
  const ticket = runner(workspace, 'issue', 'get', reference);
  const context = routeContext({ runner, workspace, table, ticket });
  const started = startedBy({ runner, workspace, ticket, task });
  const plan = planRoute({ table, ticket, event, context, run: started, ...options }, settings);
  if (!dryRun) applyPlan(plan, { runner, workspace, root });
  return plan;
}

/* ---------------------------------------------------------------- the recipe */

const USAGE = `route <ticket> <event> [--parent <comment-id>] [--prose-file <path>] [--note <text>] [--evidence <finding>]...
      [--hold <needs-info|needs-decision|external|host-unreachable>] [--dry-run]

Resolves (live status, event) in routes/table.json, renders routes/comment.md and posts the record
line under --parent — or under the comment that started this run, when the run is one a comment
started and the ticket is the one it was started on; a row written on another ticket is placed
top-level there. The row's dispatch is resolved by ticket kind where the table keys it: a leaf
promotion carries one mention and starts its owner, a container promotion carries no mention and
starts nothing. Its write order and its one starter are ADR-0006's and derived from the resolved
dispatch: prose (when --prose-file names it) is written first, then a mention row writes the
position and the role with --no-start (the role is omitted when the ticket already holds the
resolved seat, since 0.15.1's same-seat assign is a no-op; an unassign takes none: the CLI refuses
--unassign --no-start) and posts the record last, while a none row posts the record first and
moves the position last. A tick in an earlier write is refused: a prose file carrying a mention, a
status write after a mention, or a second row from the run whose window already holds a record on
the ticket. The ticket's revision is read again before the first write, so a board that already
moved is refused with nothing written. --note is the only note and says only what the line does
not; the rows that send the ticket back to its author refuse without at least one --evidence
finding, which is posted below the line; --dry-run prints the placement, the writes and the bytes.`;

function main(args = process.argv.slice(2)) {
  const parsed = parseArgs({ args, allowPositionals: true, options: {
    note: { type: 'string' }, evidence: { type: 'string', multiple: true }, hold: { type: 'string' }, parent: { type: 'string' },
    'prose-file': { type: 'string' },
    'dry-run': { type: 'boolean', default: false }, help: { type: 'boolean', short: 'h' },
  } });
  if (parsed.values.help) { console.log(USAGE); return; }
  const [ticket, event] = parsed.positionals;
  if (!ticket || !event || parsed.positionals.length > 2) throw new Error(USAGE);
  const workspace = run('', 'workspace', 'get').id;
  const prose = parsed.values['prose-file'] !== undefined ? readFileSync(parsed.values['prose-file'], 'utf8') : undefined;
  const plan = executeRoute({
    workspace, ticket, event, dryRun: parsed.values['dry-run'],
    note: parsed.values.note, evidence: parsed.values.evidence, hold: parsed.values.hold, parent: parsed.values.parent, prose,
  });
  console.log(planText(plan));
}

entrypoint(import.meta.url, main);
