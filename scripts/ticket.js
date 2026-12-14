/** One call answers where a ticket stands: `just ticket <key>` prints the ticket's position, seat,
 *  kind, stage and parent on one line, the latest record per event below it, the open linked pull
 *  request with the head it carries and the base its `Kind:` derives, and — for a container — the
 *  frontier stage with its children. A seat planning a row makes this one call instead of the four
 *  reads it makes today: the ticket, its comments, its linked pull requests and its children. The
 *  parent whose key the state line and the base need, and the roster a seat's name is read from,
 *  are the recipe's own reads, so none of them is a seat's.
 *
 *  The layout is this file's one home and it is bounded: `routes/budgets.json` declares
 *  `ticket_lines` as the count this layout can render — one identity line, at most one line per
 *  declared event, at most one line per open link and at most one frontier line — and a render past
 *  it fails loudly rather than shortening a fact. The budget counts rendered lines, never bytes or
 *  fields, so a fact wrapped onto a second line is the defect the number catches.
 *
 *  A ticket the platform refuses, a comment that begins as a record and does not parse, a seat that
 *  is neither a catalogue agent nor the member seat, and a second open linked pull request all fail
 *  loudly: a reader that prints half a state is the second carrier this call removes. A ticket with
 *  no record and no link renders its one identity line, never an empty block. */
import { parseArgs } from 'node:util';
import { ROOT } from './config.js';
import { entrypoint } from './cli.js';
import { run, unpack } from './platform.js';
import { ancestryOf, baseOf, kindOf, loadBudgets, loadTable, recordHistory } from './route.js';
import { frontier } from './promote.js';

/** The separator between a line's fields: one layout, and the pin reads it through the render. */
const FIELDS = '  ';
const NONE = 'none';
/** An open link is one the platform still reports open; a draft is open and unfinished. */
export const OPEN_LINK = new Set(['open', 'draft']);
/** The open links a ticket holds: the handoff's one, and the second `just pr` refuses (ADR-0020). */
export const openLinks = links => (links ?? []).filter(link => OPEN_LINK.has(link.state));
/** The budget's key: the lines this layout can render, declared beside the body's budgets. */
const TICKET_LINES = 'ticket_lines';

/** The ticket's kind, or `null` when the body carries none: a container carries no `Kind:` line, so
 *  its absence is the state line's `kind: none` rather than a refusal — a kind that is present and
 *  not one of the four is still refused loudly, because a body the readers cannot place is a defect
 *  and not a container. */
function readKind(ticket) {
  if (!/^Kind:/mi.test(String(ticket?.description ?? ''))) return null;
  return kindOf(ticket);
}

/** The seat the ticket holds, as the identity line names it: the agent's own name, or the one
 *  member seat's role word. A mention displays the roster name; this line reads the seat, so the
 *  member seat is `human` and needs no roster read. */
export function seatOf(ticket, agents = []) {
  if (!ticket?.assignee_id) return NONE;
  if (ticket.assignee_type === 'member') return 'human';
  if (ticket.assignee_type !== 'agent')
    throw new Error(`Cannot resolve the seat holding ${ticket.identifier ?? ticket.id}: the assignee is ${JSON.stringify(ticket.assignee_type)}, not an agent or the member seat`);
  const agent = agents.find(item => item.id === ticket.assignee_id);
  if (!agent)
    throw new Error(`Cannot resolve the seat holding ${ticket.identifier ?? ticket.id}: ${ticket.assignee_id} is not a live catalogue agent`);
  return agent.name;
}

/** One rendered line per fact, and nothing that can wrap: every field is a token or a phrase the
 *  renderer joins, so a fact never takes a second line and the budget counts facts. */
function identityLine({ ticket, seat, kind, parent }) {
  return [ticket.identifier ?? ticket.id, ticket.status, seat,
    `kind: ${kind ?? NONE}`, `stage: ${ticket.stage ?? NONE}`,
    `parent: ${parent?.identifier ?? NONE}`].join(FIELDS);
}

/** The latest record per event, in the table's event order, so the block cannot reorder itself with
 *  a timestamp: `recordHistory` refuses a malformed record before any of this renders. */
function recordLines(records, table) {
  const stamp = record => {
    const text = String(record.created_at ?? '');
    return text ? `${text.slice(0, 16)}Z` : NONE;
  };
  return table.events
    .map(event => records.filter(record => record.event === event).at(-1))
    .filter(Boolean)
    .map(record => [record.event,
      `${record.from?.status ? `${record.from.status}/${record.from.role}` : NONE} → ${record.to}`,
      stamp(record)].join(FIELDS));
}

/** The open link as the platform lists it: its number, the head it carries and the base the
 *  ticket's `Kind:` derives from its parent container's ancestry — a link on a body with no kind
 *  names `none`, because the base is the kind's fact and there is no fallback to `main` (ADR-0055). */
function linkLine(link, kind, ancestry) {
  return ['pr', `#${link.number}`, `head ${link.branch} → ${kind ? baseOf(kind, ancestry) : NONE}`, link.state]
    .join(FIELDS);
}

/** A container is a ticket whose shape is its children; its frontier is `just promote`'s own
 *  reading of them, so the line cannot disagree with the stage a promotion would take. */
const childrenOf = children =>
  (children?.stages ?? []).flatMap(stage => stage.issues ?? []).concat(children?.unstaged ?? []);

function frontierLine(children) {
  const stage = frontier(children);
  if (!stage) return null;
  const named = (stage.issues ?? []).map(child => `${child.identifier} ${child.status}`).join(', ');
  return [`frontier`, `stage ${stage.stage}`, ...(named ? [named] : [])].join(FIELDS);
}

/** The render, and the budget is its only refusal: the identity line, the records, the one open
 *  link and the container's frontier — never a line of padding, never a truncated fact. */
export function renderTicket(parts, { root = ROOT, table = loadTable(root), budget = loadBudgets(root)[TICKET_LINES] } = {}) {
  const { ticket, comments = [], links = [], children = null, parent = null, ancestor = null, agents = [] } = parts;
  const open = openLinks(links);
  if (open.length > 1)
    throw new Error(`${ticket.identifier ?? ticket.id} holds ${open.length} open linked pull requests (${open.map(link => `#${link.number}`).join(', ')}); ADR-0020 allows one`);
  const kind = readKind(ticket);
  const lines = [identityLine({ ticket, seat: seatOf(ticket, agents), kind, parent }),
    ...recordLines(recordHistory(comments, table), table)];
  if (open.length) lines.push(linkLine(open[0], kind, kind ? ancestryOf(kind, parent, () => ancestor) : null));
  if (childrenOf(children).length) {
    const row = frontierLine(children);
    if (row) lines.push(row);
  }
  if (!Number.isInteger(budget) || budget < 1)
    throw new Error(`routes/budgets.json: ${TICKET_LINES} is not a positive integer`);
  if (lines.length > budget)
    throw new Error(`just ticket rendered ${lines.length} lines; routes/budgets.json declares ${TICKET_LINES}: ${budget} — a fact is never truncated to fit, so the layout or the budget is wrong`);
  return `${lines.join('\n')}\n`;
}

/** The reads one call makes, in order, and no read twice: the ticket, its comments, its linked pull
 *  requests and its children — the four a seat makes today — then the parent whose key the state
 *  line and the base need, the ancestor a release or verification at depth reads, and the roster
 *  when the ticket's assignee is an agent. */
export function readTicket({ runner = run, workspace, reference }) {
  const calls = [];
  const read = (...args) => {
    calls.push(args);
    return runner(workspace, ...args);
  };
  const ticket = read('issue', 'get', reference);
  const comments = unpack(read('issue', 'comment', 'list', ticket.id), 'comments') ?? [];
  const links = unpack(read('issue', 'pull-requests', ticket.id), 'pull_requests') ?? [];
  const children = read('issue', 'children', ticket.id);
  const parent = ticket.parent_issue_id ? read('issue', 'get', ticket.parent_issue_id) : null;
  const kind = readKind(ticket);
  let ancestor = null;
  if ((kind === 'release' || kind === 'verification') && parent?.parent_issue_id) {
    try { ancestor = read('issue', 'get', parent.parent_issue_id); } catch { ancestor = null; }
  }
  const agents = ticket.assignee_type === 'agent' ? unpack(read('agent', 'list'), 'agents') ?? [] : [];
  return { ticket, comments, links, children, parent, ancestor, agents, calls };
}

/** `--dry-run` prints the reads the call would make and renders nothing: the call writes nothing at
 *  all, so the receipt is the platform reads themselves. */
function readsText(calls) {
  return calls.map(args => `read: multica ${args.join(' ')}`).join('\n');
}

export function executeTicket({ runner = run, workspace, reference, root = ROOT, dryRun = false } = {}) {
  const read = readTicket({ runner, workspace, reference });
  if (dryRun) return { calls: read.calls, text: readsText(read.calls) };
  return { calls: read.calls, text: renderTicket(read, { root }) };
}

/* ---------------------------------------------------------------- the recipe */

const USAGE = `ticket <ticket> [--dry-run]

Answers where a ticket stands in one call: its position, seat, kind, stage and parent on one line,
the latest record per event below it, the open linked pull request with the head it carries and the
base its \`Kind:\` derives, and, for a container, the frontier stage with its children. The reads are
the ticket, its comments, its linked pull requests and its children — the four a seat makes today —
plus the parent whose key the state line and the base need and the roster a seat's name is read
from. The layout is this file's and \`routes/budgets.json\` declares the lines it can render, so an
over-budget render fails loudly and no fact is shortened. --dry-run prints the reads and renders
nothing: the call writes nothing either way.`;

function main(args = process.argv.slice(2)) {
  const parsed = parseArgs({ args, allowPositionals: true, options: {
    'dry-run': { type: 'boolean', default: false }, help: { type: 'boolean', short: 'h' },
  } });
  if (parsed.values.help) { console.log(USAGE); return; }
  const [reference] = parsed.positionals;
  if (!reference || parsed.positionals.length > 1) throw new Error(USAGE);
  const workspace = run('', 'workspace', 'get').id;
  const { text } = executeTicket({ workspace, reference, dryRun: parsed.values['dry-run'] });
  console.log(text.trimEnd());
}

entrypoint(import.meta.url, main);
