/** Read-only drift report. The table is the expected value; the live workflow, the label set, the
 *  property definitions and the open tickets are the observed one. Nothing is written, and any
 *  line is a non-zero exit: a divergence is evidence, never a gate that passed by assumption.
 *
 *  The ticket side is three checks and no oracle. A ticket with no parent whose owner is an agent
 *  seat cannot be promoted and nothing else watches it, so it is a line; a parentless ticket the
 *  human seat owns is exempt, because that lane is pulled by the person and not by a promotion. A
 *  wakeup rule outside the declared set is a line naming the rule, because a seat invented a second
 *  starter every time a mention did not fire. A live body goes through the writer's own lint, so the
 *  writer and the detector cannot disagree about what a valid body is, and a live body that still
 *  carries the retired `Branch:` line is a line of its own. A pull request is read from the
 *  repository, because the platform links it to a ticket but stores no base: a delivery pull request
 *  based on `main` landed outside the epic's branch, and the audit names it. "Inert" is not a check: a
 *  ticket may sit quietly for a good reason, so the report names the cause a reader can act on. */
import { execFileSync } from 'node:child_process';
import { parseArgs } from 'node:util';
import { ROOT, canonical, loadTemplate } from './config.js';
import { entrypoint } from './cli.js';
import { run, unpack } from './platform.js';
import { optionNames } from './deployment.js';
import { ISSUE_HEADINGS, kindOf, loadTable, lintIssue } from './route.js';

const HOLD = 'hold-reason';
/** The label a loop epic carries; its two wakes are the one container the set declares by name. */
const LOOP = 'has-loop';
const line = (carrier, expected, observed) => `${carrier}: ${expected} ≠ ${observed}`;

/** A ticket is open until its status category says otherwise; a fixture carrying no category is
 *  judged by the position's own name. */
const CLOSED = new Set(['done', 'cancelled']);
export const open = issue => (issue.status_category
  ? !['done', 'closed'].includes(issue.status_category)
  : !CLOSED.has(issue.status));

const labelsOf = issue => (issue.labels ?? []).map(label => label?.name ?? label);

/** A condition that names another ticket or a pull request is what wires two tickets together. */
const WAITING_ON_ANOTHER = new Set(['other_issue', 'pull_request', 'children_done']);

/** The declared wake set — three members, and the whole list. `shared/instructions.md` carries the
 *  same three names in the bullet every seat brief renders, and a pin refuses a drift between the
 *  prose and this declaration. A rule outside the set is what the report prints. */
export const DECLARED_WAKES = [
  {
    name: "the reviewer's conflicts watch",
    matches: rule => rule.condition?.type === 'pull_request' && rule.condition?.event === 'conflicts',
  },
  {
    name: 'cross-ticket conditions',
    matches: rule => WAITING_ON_ANOTHER.has(rule.condition?.type),
  },
  {
    // The loop epic is the one container that files its own child epics. Its park release is the
    // continuous status condition it re-fires on, and its heartbeat is the interval rule that
    // refills an iteration which filed nothing; a second rule for either purpose is a defect.
    name: "the loop epic's two",
    matches: (rule, issue) => labelsOf(issue).includes(LOOP) && (rule.kind === 'every' || rule.kind === 'cron'
      || (rule.mode === 'continuous' && rule.condition?.type === 'issue_field' && rule.condition?.field === 'status')),
  },
];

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

/** The body's `Branch:` line is the field ADR-0055 retires: `Kind:` is the base's carrier, and a
 *  live body that still names a base is read as the drift it is. */
export const carriesBranch = issue => /^Branch:\s*\S/m.test(String(issue?.description ?? ''));

/** The ticket's kind, or `null` when the body's value is not one of the three: that is the body
 *  lint's line, so this check reports the base it found, never the crash of an unreadable kind. */
function readKind(issue) {
  try { return kindOf(issue); } catch { return null; }
}

/** One line per drift, `<carrier or ticket>: <expected> ≠ <observed>`, in a stable order. */
export function drift({ table, catalog, live }) {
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

  // The ticket lines come last, in ticket-key order: two runs over the same live state print the
  // same report, whatever order the platform paged the tickets in.
  const issues = live.issues ?? [];
  const containers = new Set(issues.map(issue => issue.parent_issue_id).filter(Boolean));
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
    // A delivery pull request lands on the epic's branch, and only the release crosses into `main`:
    // the head is the delivering ticket's key, so the ticket's kind names the base it must carry.
    const onMain = (live.pulls ?? []).filter(pull => pull.headRefName === carrier && pull.baseRefName === 'main');
    if (onMain.length && readKind(issue) === 'delivery') add(line(carrier, 'base the epic branch', 'main'));
    // A parentless ticket an agent seat owns has no parent and no promotion: nothing reaches it.
    // A container is exempt, because a container is a root by construction — `just file` requires a
    // parent and a stage, so it can only emit a child, and every epic therefore has no parent. The
    // exemption fails safe: a container whose children were all cancelled reads as a loose ticket
    // here and is named, so the mistake is a printed line and never a silent one.
    if (open(issue) && !issue.parent_issue_id && issue.assignee_type === 'agent' && !containers.has(issue.id))
      add(line(carrier, 'parent', 'absent'));
    // A disabled rule is not drift, and a rule inside the declared set is the set working.
    for (const rule of (live.wakes ?? {})[issue.id] ?? []) {
      if (!enabled(rule) || DECLARED_WAKES.some(member => member.matches(rule, issue))) continue;
      add(line(carrier, 'declared wake set', wakeShape(rule)));
    }
    // A blocked ticket carries its reason, and no ticket outside `blocked` carries one.
    const carries = heldProperties(issue, names).includes(HOLD);
    if (issue.status === 'blocked' && !carries) add(line(carrier, `${HOLD} set`, 'unset'));
    if (issue.status !== 'blocked' && carries) add(line(carrier, `${HOLD} unset`, 'set'));
    if (!statuses.has(issue.status)) add(line(carrier, 'one of the seven positions', issue.status));
  }
  tickets.sort((a, b) => (a.order - b.order) || (a.text < b.text ? -1 : 1));
  for (const ticket of tickets) lines.push(ticket.text);
  return lines;
}

/** The live reads the audit compares. Each is one call, and no write is in it: the per-ticket
 *  wakeup read is the only one the platform offers, so it runs once per open ticket, and the open
 *  pull requests are the repository's. */
export function collect(workspace, runner = run, { pulls = openPulls() } = {}) {
  const workflow = runner(workspace, 'workflow', 'get', 'factory');
  const labels = unpack(runner(workspace, 'label', 'list', '--resource-type', 'issue'), 'labels').map(label => label.name);
  const properties = unpack(runner(workspace, 'property', 'list'), 'properties') ?? [];
  const issues = [];
  for (let offset = 0; ;) {
    const page = runner(workspace, 'issue', 'list', '--limit', '100', '--offset', String(offset),
      '--fields', 'id,identifier,number,status,status_category,parent_issue_id,assignee_type,labels,properties,description');
    const items = unpack(page, 'issues');
    issues.push(...items);
    if (!page.has_more) break;
    offset += items.length;
  }
  const wakes = {};
  for (const issue of issues.filter(open)) wakes[issue.id] = runner(workspace, 'issue', 'wakeup', 'list', issue.id) ?? [];
  return { workflow: workflow.name ?? 'Factory', steps: workflow.steps ?? [], labels, properties, issues, wakes, pulls };
}

const USAGE = `audit [--dry-run]

Reads the live workflow, the label set, the property definitions, the open tickets, their wakeup
rules and the repository's open pull requests, and prints one
\`<carrier or ticket>: <expected> ≠ <observed>\` line per drift. The ticket checks are parentless,
undeclared wakeup, body lint, a live body still carrying \`Branch:\` and a delivery pull request
based on \`main\`. It writes nothing and exits non-zero on any line; --dry-run is the same report.`;

export function main(args = process.argv.slice(2)) {
  const parsed = parseArgs({ args, allowPositionals: true, options: {
    'dry-run': { type: 'boolean', default: false }, help: { type: 'boolean', short: 'h' },
  } });
  if (parsed.values.help) { console.log(USAGE); return; }
  if (parsed.positionals.length) throw new Error(USAGE);
  const workspace = run('', 'workspace', 'get').id;
  const lines = drift({ table: loadTable(ROOT), catalog: loadTemplate(), live: collect(workspace) });
  for (const entry of lines) console.log(entry);
  if (!lines.length) console.log('no drift');
  else process.exitCode = 1;
}

entrypoint(import.meta.url, main);
