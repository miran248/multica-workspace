/** One call prints an epic's five numbers: its runs split epic and child, its tool calls, its comments
 *  split record and prose, the prose comments' characters and the calls per run. The method is this
 *  file's one home and it is pinned, because two runs reading the same logs with two counting habits
 *  produced opposite signs on one epic (MIR-663's problem statement) and the ledger would have carried
 *  whichever landed first.
 *
 *  A run is every run the platform lists on the epic and on each of its children, whatever its
 *  status: a cancelled retry is a run. A tool call is a `tool_use` entry in a run's *own* message
 *  log — never a command counted in a transcript, never a `just` occurrence, never a prose total.
 *  A run the platform holds no log for contributes no calls and stays out of calls per run's
 *  denominator while remaining a run; the block prints the count it divided by, so the quotient
 *  never hides its base.
 *
 *  A comment is every comment on the epic and each child, replies included. It is a record when its
 *  first line is the record shape `**event** · `from` → `to` — the reader is `route.js`'s
 *  `beginsAsRecord`, the same parser `just ticket` reads a ticket through — and prose otherwise.
 *  Characters are the prose comments' content length, so the records do not pad the number.
 *
 *  The block is `routes/budgets.json`'s `measure_lines` and the render fails rather than truncating
 *  a fact or wrapping one onto a second line: five facts, one line each, and no line of padding.
 *
 *  Calibration, recorded rather than inferred. The counter reproduces MIR-624's 57 runs, 2,761 tool
 *  calls and 127 comments to the unit on a live read (the 48.4 calls per run the baseline carries).
 *  MIR-647's verdict is the corrected set the epic's ledger carries for this programme, cited here
 *  and restated nowhere else: 38 runs, 1,902 calls, 78 comments, 41 prose, 126,489 characters and
 *  52.8 calls per run over the 36 runs carrying a log. The numbers' home stays the ledger row and
 *  the verdict (ADR-0010); this docstring records the method that reads them. */
import { parseArgs } from 'node:util';
import { ROOT } from './config.js';
import { entrypoint } from './cli.js';
import { run } from './platform.js';
import { beginsAsRecord, loadBudgets } from './route.js';

/** The budget's key: the lines this block can render, declared beside the body's budgets. */
export const MEASURE_LINES = 'measure_lines';
/** The one entry a tool call is: a `tool_use` in the run's own message log. */
export const TOOL_USE = 'tool_use';
/** What a ratio prints when nothing was divided: no logged run, no quotient. */
const NONE = 'none';
/** The block's two columns: a label and a right-aligned fact, so a number never starts a line. */
const LABEL = 12;
const VALUE = 6;

/** The tool calls in one run's message log. The count is entries, not commands: three `tool_use`
 *  entries under two shell commands are three calls, which is exactly the fixture that separates
 *  this method from the habit that produced 1,697 against 1,902. */
export function countToolCalls(messages) {
  return (messages ?? []).filter(message => message?.type === TOOL_USE).length;
}

/** A comment is a record when its first line is the record shape and prose otherwise; characters
 *  are the prose comments' own length. */
export function countComments(comments) {
  let records = 0;
  let prose = 0;
  let chars = 0;
  for (const comment of comments ?? []) {
    const content = String(comment?.content ?? '');
    if (beginsAsRecord(content)) records += 1;
    else {
      prose += 1;
      chars += content.length;
    }
  }
  return { comments: records + prose, records, prose, chars };
}

/** The five numbers from the reads: one target per ticket, `runs` and their `logs` in the same
 *  order, and that ticket's comments. The split is the run's own ticket, never a guess from a
 *  title, so the epic's own runs are the ones the platform lists on the epic. */
export function summarize({ targets }) {
  let epic = 0;
  let child = 0;
  let calls = 0;
  let logged = 0;
  let comments = 0;
  let records = 0;
  let prose = 0;
  let chars = 0;
  for (const target of targets) {
    if (target.kind === 'epic') epic += target.runs.length;
    else child += target.runs.length;
    for (const log of target.logs ?? []) {
      // A run with no message log counts as a run, contributes no calls, and is not a divisor.
      if (!log.length) continue;
      logged += 1;
      calls += countToolCalls(log);
    }
    const counted = countComments(target.comments);
    comments += counted.comments;
    records += counted.records;
    prose += counted.prose;
    chars += counted.chars;
  }
  return {
    runs: epic + child, epic, child, calls, logged, comments, records, prose, chars,
    perRun: logged ? (calls / logged).toFixed(1) : NONE,
  };
}

/** One line of the block: the label, the fact right-aligned beside it, and the count the fact was
 *  read against in parentheses — the divisor a quotient carries, the split a total carries. */
const row = (label, value, note) =>
  `${label.padEnd(LABEL)}${String(value).padStart(VALUE)}${note ? `  (${note})` : ''}`;

/** The block and its budget: five lines, each one fact, and a render past `measure_lines` fails
 *  rather than shortening or wrapping one. */
export function renderMeasure(numbers, { root = ROOT, budget = loadBudgets(root)[MEASURE_LINES] } = {}) {
  const { runs, epic, child, calls, logged, comments, records, prose, chars, perRun } = numbers;
  const lines = [
    row('runs', runs, `epic ${epic}, child ${child}`),
    row('tool calls', calls),
    row('comments', comments, `records ${records}, prose ${prose}`),
    row('prose chars', chars),
    row('calls/run', perRun, `${calls} / ${logged} logged`),
  ];
  if (!Number.isInteger(budget) || budget < 1)
    throw new Error(`routes/budgets.json: ${MEASURE_LINES} is not a positive integer`);
  if (lines.length > budget)
    throw new Error(`just measure rendered ${lines.length} lines; routes/budgets.json declares ${MEASURE_LINES}: ${budget} — a fact is never truncated to fit, so the layout or the budget is wrong`);
  return `${lines.join('\n')}\n`;
}

/** A read that answers nothing is an empty list, never a crash: a run the platform holds no log
 *  for is a run, and `null` is the shape that absence takes. */
const listed = (value, key) => (value == null ? [] : Array.isArray(value) ? value : value[key] ?? []);
/** Every child the epic holds, in the order the read returned them. */
const childrenOf = children =>
  (children?.stages ?? []).flatMap(stage => stage.issues ?? []).concat(children?.unstaged ?? []);

/** The whole call: the epic, its children, every run on each of them with that run's own log, and
 *  every comment on each. Nothing is written and nothing is re-read. */
export function executeMeasure({ runner = run, workspace, epic, root = ROOT } = {}) {
  const ticket = runner(workspace, 'issue', 'get', epic);
  const children = runner(workspace, 'issue', 'children', ticket.id);
  const targets = [{ kind: 'epic', ticket }, ...childrenOf(children).map(child => ({ kind: 'child', ticket: child }))]
    .map(target => {
      const runs = listed(runner(workspace, 'issue', 'runs', target.ticket.id), 'runs');
      const logs = runs.map(item => listed(runner(workspace, 'issue', 'run-messages', item.id), 'messages'));
      const comments = listed(runner(workspace, 'issue', 'comment', 'list', target.ticket.id), 'comments');
      return { ...target, runs, logs, comments };
    });
  const numbers = summarize({ targets });
  return { targets, numbers, text: renderMeasure(numbers, { root }) };
}

/* ---------------------------------------------------------------- the recipe */

const USAGE = `measure <epic>

Prints an epic's five numbers in one block: its runs split epic and child, its tool calls, its
comments split record and prose, the prose comments' characters and the calls per run with the
number of logged runs it divides by. A tool call is a \`tool_use\` entry in a run's own message log,
never a command counted in a transcript; a comment is a record when its first line is the record
shape and prose otherwise. The epic, its children, their runs and their comments are read through
the platform and nothing is written. routes/budgets.json declares \`measure_lines\` and an
over-budget block fails rather than shortening a fact.`;

function main(args = process.argv.slice(2)) {
  const parsed = parseArgs({ args, allowPositionals: true, options: {
    help: { type: 'boolean', short: 'h' },
  } });
  if (parsed.values.help) { console.log(USAGE); return; }
  const [epic] = parsed.positionals;
  if (!epic || parsed.positionals.length > 1) throw new Error(USAGE);
  const workspace = run('', 'workspace', 'get').id;
  const { text } = executeMeasure({ workspace, epic });
  console.log(text.trimEnd());
}

entrypoint(import.meta.url, main);
