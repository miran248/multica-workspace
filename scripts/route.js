/** One route row is data and one recipe call. The table is the only route vocabulary, the two
 *  templates are its only writers, and the record's one mention is the only thing that starts a
 *  run: every status write and every seat write carries `--no-start`, so a stray mention is the one
 *  way a route can start a run nobody asked for — which is why it is refused before anything is
 *  written. The one exception is a `none` seat's `--unassign`: the CLI refuses that pair ("--no-start
 *  cannot be used with --unassign") and an unassign starts nothing either way.
 *
 *  The record is posted first, and where it goes is a declared input (`--parent`), never an
 *  inference: a run a comment started may not create a top-level comment, and that refusal arrives
 *  when the comment is written. Writing the record first makes the refusal cost nothing — the
 *  position and the role are still where the row found them — while the reverse order half-applies
 *  a row whose record, and therefore whose hand-off, was lost. */
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import Ajv2020 from 'ajv/dist/2020.js';
import { ROOT, ROLES, canonical, loadTemplate, parseJSON, readAsset } from './config.js';
import { entrypoint } from './cli.js';
import { run, unpack } from './platform.js';
import { resolveOwners } from './workspace.js';

export const TABLE = 'routes/table.json';
export const SCHEMA = 'schemas/routes.schema.json';
export const ISSUE_TEMPLATE = 'routes/issue.md';
export const COMMENT_TEMPLATE = 'routes/comment.md';
export const BUDGETS = 'routes/budgets.json';
/** The resolved content path a plan carries until `applyPlan` writes the bytes beside it. */
export const RECORD = '<record>';

/** The five agent seats are the catalogue's own bindings; `human` is the approval owner. */
export const SEATS = [...ROLES, 'human'];
export const ISSUE_HEADINGS = ['## GOAL', '## ACCEPTANCE', '## TRAPS', '## NON-GOALS'];
export const COMMENT_HEADINGS = ['## WHAT', '## EVIDENCE', '## NEXT', '## INSTRUCTION'];
const FENCE_KEYS = ['status', 'role', 'reason', 'from'];

/** A side-effecting mention: an agent mention starts a run, a member mention notifies. An issue
 *  mention is a link and nothing else, so it is not what this rule counts. */
export const MENTION = /\[@[^\]\n]*\]\(mention:\/\/(?:agent|member)\/[^)\s]+\)/g;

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

export const latestRecord = (records, event) => records.filter(record => record.reason === event).at(-1) ?? null;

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

/** The mention line, outside the fence: the agent link starts a run, the member link notifies.
 *  The label is the seat's roster name; the id alone keeps the notification path alive, so a
 *  wrong label looks like a working mention and reaches nobody it names. */
export function mentionOf(seat) {
  if (seat.kind === 'agent') return `[@${seat.label}](mention://agent/${seat.id})`;
  if (seat.kind === 'member') return `[@${seat.label}](mention://member/${seat.id})`;
  return '';
}

/* ---------------------------------------------------------------- the record */

export function parseRecord(text, table) {
  const fence = /```route\n([\s\S]*?)\n```/.exec(text);
  if (!fence) throw new Error('The record carries no ```route fence');
  const lines = fence[1].split('\n');
  if (lines.length !== 4) throw new Error(`The record fence is exactly four lines; this one has ${lines.length}`);
  const values = {};
  for (const [index, key] of FENCE_KEYS.entries()) {
    const line = lines[index];
    if (!line.startsWith(`${key}:`)) {
      if (line.trimStart().startsWith(`${key}:`)) throw new Error(`The record fence ${key} is padded; a key starts at the first column`);
      throw new Error(`The record fence line ${index + 1} must be ${key}:<value>; it is ${JSON.stringify(line)}`);
    }
    const value = line.slice(key.length + 1);
    if (!value) throw new Error(`The record fence ${key} is empty`);
    if (/^\s|\s$/.test(value)) throw new Error(`The record fence ${key} is padded; a key is written with no space after the colon`);
    values[key] = value;
  }
  if (!table.statuses.includes(values.status)) throw new Error(`The record fence status ${values.status} is not one of the seven positions`);
  if (!Object.hasOwn(table.roles, values.role)) throw new Error(`The record fence role ${values.role} is not one of the ten role keys`);
  if (!table.events.includes(values.reason)) throw new Error(`The record fence reason ${values.reason} is not one of the twelve events`);
  values.from = parseFrom(values.from, table);
  return values;
}

function parseFrom(value, table) {
  if (value === 'none') return { status: null, role: 'none' };
  const [status, role, ...rest] = value.split('/');
  if (rest.length || !status || !role) throw new Error(`The record fence from must be <status>/<role> or none; it is ${value}`);
  if (!table.statuses.includes(status)) throw new Error(`The record fence from status ${status} is not one of the seven positions`);
  if (role !== 'none' && !SEATS.includes(role)) throw new Error(`The record fence from role ${role} is not a seat`);
  return { status, role };
}

/** Every record on the ticket, in the order it was posted; a malformed fence is refused rather
 *  than skipped, because `author` and `previous` would otherwise read past it. */
export function recordHistory(comments, table) {
  const records = [];
  for (const comment of comments ?? []) {
    const text = comment.content ?? '';
    if (!text.includes('```route')) continue;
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
  const required = headings.filter(heading => heading !== '## INSTRUCTION');
  let position = 0;
  for (const heading of found) {
    if (heading === required[position]) position += 1;
  }
  if (position !== required.length) throw new Error(`${where}the section titles are out of order or missing (${required.join(', ')})`);
}

export function renderIssue(parts, { root = ROOT, template = readAsset(ISSUE_TEMPLATE, root), enforce = true } = {}) {
  assertHeadings(template, ISSUE_HEADINGS, ISSUE_TEMPLATE);
  const budgets = loadBudgets(root);
  const goal = String(parts.goal ?? '').trim();
  const acceptance = parts.acceptance ?? [];
  const traps = parts.traps ?? [];
  const nonGoals = parts.non_goals ?? [];
  if (enforce) {
    if (words(goal) > budgets.goal_words) throw new Error(`GOAL is ${words(goal)} words; the budget is ${budgets.goal_words}`);
    if (acceptance.length > budgets.acceptance_bullets) throw new Error(`ACCEPTANCE has ${acceptance.length} criteria; the budget is ${budgets.acceptance_bullets}`);
    if (traps.length > budgets.trap_bullets) throw new Error(`TRAPS has ${traps.length} bullets; the budget is ${budgets.trap_bullets}`);
    for (const trap of traps) if (words(trap) > budgets.trap_words) throw new Error(`A TRAP is ${words(trap)} words; the budget is ${budgets.trap_words}`);
    if (nonGoals.length > budgets.non_goals_bullets) throw new Error(`NON-GOALS has ${nonGoals.length} bullets; the budget is ${budgets.non_goals_bullets}`);
  }
  return renderTemplate(template, {
    repository: String(parts.repository ?? ''), branch: String(parts.branch ?? ''),
    goal, acceptance: numbered(acceptance),
    // A whole-line empty value is dropped by the renderer, so a section with no trap would vanish
    // and take its heading with it: no trap renders as the one bullet that says so.
    traps: bulletText(traps.length ? traps : ['none known']),
    non_goals: bulletText(nonGoals),
  });
}

export function renderComment(parts, { root = ROOT, template = readAsset(COMMENT_TEMPLATE, root), enforce = true } = {}) {
  assertHeadings(template, COMMENT_HEADINGS, COMMENT_TEMPLATE);
  const budgets = loadBudgets(root);
  const what = String(parts.what ?? '').trim();
  const evidence = parts.evidence ?? [];
  const next = parts.next ?? [];
  const instruction = parts.instruction ?? [];
  if (enforce) {
    if (words(what) > budgets.what_words) throw new Error(`WHAT is ${words(what)} words; the budget is ${budgets.what_words}`);
    for (const bullet of evidence) if (words(bullet) > budgets.bullet_words) throw new Error(`An EVIDENCE bullet is ${words(bullet)} words; the budget is ${budgets.bullet_words}`);
    if (next.length > budgets.next_bullets) throw new Error(`NEXT has ${next.length} bullets; the budget is ${budgets.next_bullets}`);
    if (words(instruction.join(' ')) > budgets.instruction_words) throw new Error(`INSTRUCTION is ${words(instruction.join(' '))} words; the budget is ${budgets.instruction_words}`);
  }
  const values = {
    what, evidence: bulletText(evidence),
    status: parts.status, role: parts.role, event: parts.reason, from: parts.from,
    mention: parts.mention ?? '',
    next: bulletText(next),
    instruction: instruction.length ? `## INSTRUCTION\n\n${bulletText(instruction)}` : '',
  };
  const text = renderTemplate(template, values);
  if (enforce) {
    const withoutInstruction = words(renderTemplate(template, { ...values, instruction: '' }));
    if (withoutInstruction > budgets.comment_words)
      throw new Error(`The record is ${withoutInstruction} words without its instruction; the budget is ${budgets.comment_words}`);
  }
  return text;
}

/** The record is self-checking: the pair it posts is the pair the parser accepts, the mention is
 *  the row's own seat in the `## NEXT` slot, and any other mention is refused. */
export function assertRecord(text, { table, route, target, origin, seat }) {
  const parsed = parseRecord(text, table);
  const posted = { status: parsed.status, role: parsed.role, reason: parsed.reason, from: parsed.from };
  const expected = { status: target, role: route.role, reason: route.event, from: origin };
  if (canonical(posted) !== canonical(expected))
    throw new Error(`The record fence ${JSON.stringify(posted)} is not the row it was planned for ${JSON.stringify(expected)}`);
  const wanted = route.dispatch === 'mention' ? [mentionOf(seat)] : [];
  const found = [...text.matchAll(MENTION)].map(([link]) => link);
  if (canonical(found) !== canonical(wanted)) {
    throw new Error(route.dispatch === 'mention'
      ? `A mention row's record carries exactly one mention of ${wanted[0]}; it carries ${found.join(', ') || 'none'}`
      : `A ${route.dispatch} row's record carries no mention; it carries ${found.join(', ')}`);
  }
  const nextStart = text.indexOf('## NEXT');
  const fenceStart = text.indexOf('```route');
  const fenceEnd = text.indexOf('\n```', fenceStart);
  for (const match of text.matchAll(MENTION)) {
    if (match.index < nextStart || (match.index > fenceStart && match.index < fenceEnd))
      throw new Error('The mention sits outside the ## NEXT slot; the record renders it in one place only');
  }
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
    repository: field('repo'), branch: field('branch'),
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
    if (!parts.branch) throw new Error('Branch: is absent');
    renderIssue(parts, { root, enforce: true });
  } catch (error) {
    return error.message;
  }
  return null;
}

/** The record's placement: the comment it replies under, or `null` for a top-level comment. A
 *  blank declaration is refused, because a blank one is the top-level comment it was meant to
 *  replace — and a run a comment started cannot post that. */
function declaredParent(parent) {
  if (parent === undefined || parent === null) return null;
  const comment = String(parent).trim();
  if (!comment) throw new Error('--parent names no comment; the record replies under the comment that started the run, and a blank value is not a placement');
  return comment;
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

export function planRoute({ table = loadTable(), ticket, event, hold, what, evidence = [], next, instruction = [], parent, context }, settings = {}) {
  const route = resolveRow(table, ticket.status, event);
  const seat = resolveSeat(table, route.role, { ...context, ticket });
  const held = heldSeat(ticket, context);
  const origin = { status: held.kind === 'none' ? null : ticket.status, role: held.role };
  const target = route.to === 'previous' ? readPair(table, 'previous', context).status : route.to;
  if (!target) throw new Error(`Route ${event} resolves to no target status`);
  // A `set` row refuses a value the catalogue does not declare; the options are read only for the
  // rows that write the property, and an undeclared property carries no options to compare.
  const options = settings.propertyOptions
    ?? (route.property?.op === 'set' ? holdReasonOptions(settings.root) : []);
  const property = propertyWrite(route, hold, options);
  const placement = declaredParent(parent);
  const comment = renderComment({
    what: what ?? `${event}: ${ticket.status} → ${target}.`,
    evidence,
    next: next ?? [`Move to \`${target}\` for \`${seat.role}\`.`, `Reason: \`${event}\`.`],
    instruction,
    mention: route.dispatch === 'mention' ? mentionOf(seat) : '',
    status: target,
    role: route.role,
    reason: event,
    from: origin.status ? `${origin.status}/${origin.role}` : 'none',
  }, settings);
  assertRecord(comment, { table, route, target, origin, seat });
  const record = ['issue', 'comment', 'add', ticket.id, '--content-file', RECORD, ...(placement ? ['--parent', placement] : [])];
  const writes = [
    // First, because this is the write the platform can refuse: the record is the row's starter,
    // and a refusal here leaves the ticket exactly where the row found it.
    { command: record, content: comment },
    { command: ['issue', 'status', ticket.id, target, '--no-start'] },
    // A `none` seat is an unassign, and 0.14.3 refuses `--unassign --no-start`: the flag pair fails
    // before any write, which would leave the position moved and the record unposted. An unassign
    // starts no run on its own, so the suppression it would buy is already its behaviour.
    { command: seat.kind === 'none'
      ? ['issue', 'assign', ticket.id, '--unassign']
      : ['issue', 'assign', ticket.id, '--to-id', seat.id, '--no-start'] },
  ];
  if (property) {
    writes.push({ command: property.op === 'set'
      ? ['issue', 'property', 'set', ticket.id, '--name', property.name, '--value', property.value]
      : ['issue', 'property', 'unset', ticket.id, '--name', property.name] });
  }
  return {
    route, seat, origin, status: target, role: route.role, property, parent: placement,
    // The body is rendered for review, never written: a legacy ticket's own body is not the
    // record's budget, so only the shape is checked here.
    issue: renderIssue(issueParts(ticket), { ...settings, enforce: false }),
    comment, writes,
  };
}

/** The stdout of a dry run and of a real one alike: both templates, the record's placement, then
 *  every write in the order it is made. */
export function planText(plan) {
  const lines = [`template ${ISSUE_TEMPLATE}`, plan.issue.trimEnd(), '', `template ${COMMENT_TEMPLATE}`,
    `placement: ${plan.parent ? `reply under ${plan.parent}` : 'top-level comment'}`];
  for (const write of plan.writes) {
    const command = write.command.map(argument => argument === RECORD ? '-' : argument);
    lines.push(`write: multica ${command.join(' ')}`);
    if (write.content) lines.push(write.content.trimEnd());
  }
  return lines.join('\n');
}

/** The record's bytes are written beside the checkout, so `--content-file` reads a path inside
 *  the working directory and nothing of the run survives it. */
export function applyPlan(plan, { runner = run, workspace, root = ROOT } = {}) {
  const directory = join(root, '.local');
  mkdirSync(directory, { recursive: true });
  const temporary = mkdtempSync(join(directory, 'route-'));
  try {
    const record = join(temporary, 'record.md');
    writeFileSync(record, plan.comment);
    for (const write of plan.writes)
      runner(workspace, ...write.command.map(argument => (argument === RECORD ? record : argument)));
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

export function executeRoute({ runner = run, workspace, ticket: reference, event, root = ROOT, table = loadTable(root), dryRun = false, settings = {}, ...options }) {
  const ticket = runner(workspace, 'issue', 'get', reference);
  const context = routeContext({ runner, workspace, table, ticket });
  const plan = planRoute({ table, ticket, event, context, ...options }, settings);
  if (!dryRun) applyPlan(plan, { runner, workspace, root });
  return plan;
}

/* ---------------------------------------------------------------- the recipe */

const USAGE = `route <ticket> <event> [--parent <comment-id>] [--what <text>] [--evidence <text>] [--next <text>]
      [--instruction <file>] [--hold <needs-info|needs-decision|external|host-unreachable>] [--dry-run]

Resolves (live status, event) in routes/table.json, renders routes/issue.md and routes/comment.md,
posts the record under --parent (or as a top-level comment when it is absent), then writes the
position and the role with --no-start (an unassign takes none: the CLI refuses --unassign --no-start).
The record goes first, so a placement the platform refuses leaves the position and the role exactly
where the row found them. The record's one mention of the resolved seat is the only starter;
--dry-run prints the placement, the writes and the bytes.`;

const bullets = values => (values ?? []).filter(value => value.trim());

export function main(args = process.argv.slice(2)) {
  const parsed = parseArgs({ args, allowPositionals: true, options: {
    what: { type: 'string' }, evidence: { type: 'string', multiple: true }, next: { type: 'string', multiple: true },
    instruction: { type: 'string' }, hold: { type: 'string' }, parent: { type: 'string' },
    'dry-run': { type: 'boolean', default: false }, help: { type: 'boolean', short: 'h' },
  } });
  if (parsed.values.help) { console.log(USAGE); return; }
  const [ticket, event] = parsed.positionals;
  if (!ticket || !event || parsed.positionals.length > 2) throw new Error(USAGE);
  const evidence = bullets(parsed.values.evidence);
  const next = parsed.values.next ? bullets(parsed.values.next) : undefined;
  const instruction = parsed.values.instruction
    ? readFileSync(parsed.values.instruction, 'utf8').split('\n').filter(line => line.trim())
    : [];
  const workspace = run('', 'workspace', 'get').id;
  const plan = executeRoute({
    workspace, ticket, event, dryRun: parsed.values['dry-run'],
    what: parsed.values.what, evidence, next, instruction, hold: parsed.values.hold, parent: parsed.values.parent,
  });
  console.log(planText(plan));
}

entrypoint(import.meta.url, main);
