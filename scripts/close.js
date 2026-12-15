/** One call closes a stage: it reads the epic and its live children, applies the promotion the
 *  epic's frontier owes, and prints the close's one line. The promotion is `promote.js`'s plan —
 *  the lowest open stage whose predecessors are terminal, the `promoted` row on each child still in
 *  `backlog`, the skipped pair named with the stage it waits on or with the verdict class that
 *  withholds a release — and this file holds no mapping of its own, because a second order for the
 *  frontier is the drift the recipe exists to remove. A second promotion beside it is refused for
 *  the same reason: two calls that both move the frontier write the same stage twice.
 *
 *  The line is the answer, and the answer is the whole comment. The platform posts a run's final
 *  answer on the ticket that started the run whenever the run delivered none there, so a close that
 *  ends with this line leaves the runtime exactly one thing to post: the event, the stage the close
 *  ended, the stage the promotion started and the children it moved, or `nothing to promote` when it
 *  moved none. The destination is read off the plan the close already holds, never off the frontier:
 *  a plan that writes nothing started no stage, so a spent frontier says `none` where the stage it
 *  left alone would otherwise stand. `routes/budgets.json` declares `close_lines: 1` and the render
 *  fails rather than wrapping a fact onto a second line — the answer is one line because the runtime
 *  posts one comment, and a line that needs two has become the narrative again.
 *
 *  The line is prose, not a record: `recordHistory` opens a record on any first line shaped like
 *  one and refuses a record whose event or pair the table does not hold, while `just ticket`
 *  renders a ticket through it — so a close line in that shape would end the epic's one read as
 *  soon as it landed. The catalogue has no `close` event and this recipe adds none.
 *
 *  Three refusals land before any write: an epic the platform cannot read, a ticket that publishes
 *  a `Kind:` and is therefore a child rather than a container, and a render whose answer would need
 *  a second line. `--dry-run` prints the stage, the placement, the writes the promotion would make
 *  and the line, and writes nothing. */
import { parseArgs } from 'node:util';
import { ROOT } from './config.js';
import { entrypoint } from './cli.js';
import { run, unpack } from './platform.js';
import { planPromotion, promotionText, verdictReader } from './promote.js';
import { applyPlan, assertSurfaceSlots, loadBudgets, loadTable, recordHistory, renderTemplate, startedBy, surfaceTemplate } from './route.js';
import { resolveOwners } from './workspace.js';

/** The budget's key: the lines the answer can carry, declared beside the body's budgets. */
export const CLOSE_LINES = 'close_lines';
/** The answer when the promotion moves nothing: a close owes no child a start. */
const NOTHING = 'nothing to promote';

/** Every stage the epic publishes, its ordinal alone: the frontier is `promote.js`'s reading, and
 *  this list is only what the line names the close against. */
const ordinals = children => [...(children?.stages ?? [])].map(stage => stage.stage);

/** Every child the epic holds, in the order the read returned them. */
const held = children =>
  (children?.stages ?? []).flatMap(stage => stage.issues ?? []).concat(children?.unstaged ?? []);

/** The stage the close ended: the highest stage below the one the promotion started, or the epic's
 *  highest stage when nothing is open to start. A stage number is bookkeeping; the line names the
 *  stage the close moved past so the reader can place it in the epic's own order. */
export function closedStage(children, stage) {
  const all = ordinals(children).filter(ordinal => Number.isInteger(ordinal));
  const below = stage === null || stage === undefined ? all : all.filter(ordinal => ordinal < stage);
  return below.length ? Math.max(...below) : null;
}

/** The keys the promotion moved, read from the same children the plan was built on: the line names
 *  children by key, never by the id a plan carries, and a plan whose child the read does not hold is
 *  refused rather than rendered as an empty field. */
function movedKeys(children, plans) {
  const keys = new Map(held(children).map(child => [String(child.id), child.identifier]));
  return plans.map(plan => {
    const key = keys.get(String(plan.ticket));
    if (!key) throw new Error(`close: the promotion moves ${plan.ticket} and the children read hold no key for it; the line names every child it moved`);
    return key;
  });
}

/** The answer and its budget: one line naming the event, the stage that closed, the stage the plan
 *  started and the children it moved — `none` for the destination when the plan carries no write, so
 *  a spent frontier never names the stage it left alone. The budget counts the lines the answer
 *  carries, so a fact a newline has split is refused rather than posted as two comments' worth of
 *  prose, and nothing is truncated to fit. */
export function renderClose({ children, stage, plans = [] }, { root = ROOT, budget = loadBudgets(root)[CLOSE_LINES] } = {}) {
  const moved = movedKeys(children, plans);
  const closed = closedStage(children, stage);
  const from = closed === null ? 'none' : `stage ${closed}`;
  // The destination is a fact about the plan, not about the frontier: the frontier's stage is where
  // the promotion looked, so naming it beside `nothing to promote` claims a start that never came.
  const to = plans.length ? `stage ${stage}` : 'none';
  const line = `close: ${from} → ${to} · ${moved.length ? moved.join(', ') : NOTHING}`;
  if (!Number.isInteger(budget) || budget < 1)
    throw new Error(`routes/budgets.json: ${CLOSE_LINES} is not a positive integer`);
  const values = { close_line: line };
  assertSurfaceSlots('stage-close-line', values, root);
  const rendered = renderTemplate(surfaceTemplate('stage-close-line', root), values);
  const lines = rendered.replace(/\n+$/, '').split('\n');
  if (lines.length > budget)
    throw new Error(`just close rendered ${lines.length} lines; routes/budgets.json declares ${CLOSE_LINES}: ${budget} — the runtime posts one comment and the close's answer is one line, so a fact is never truncated to fit`);
  return rendered;
}

/** The runtime posts the run's final answer, so the answer is the line and nothing after it: prose
 *  below the line is the narrative this recipe removes, posted by the platform on the run's behalf.
 *  A trailing blank line is the print's own newline and is not content. */
export function closeAnswer(text) {
  const lines = String(text ?? '').split('\n');
  const carried = lines.slice(1).find(line => line.trim());
  if (carried !== undefined)
    throw new Error(`the close's answer is its one line; it carries ${JSON.stringify(carried.trim().slice(0, 80))} after it, and the runtime posts what a run's answer holds`);
  return lines[0];
}

/** `--dry-run`'s stdout: the stage and each write the promotion would make, then the line — the
 *  shape `just route` prints, so the operator reads the acts before the one the runtime would
 *  post. */
export function closeText({ children, stage, plans, skipped }, { root = ROOT } = {}) {
  const acts = stage === null || stage === undefined
    ? 'no open stage under the epic'
    : promotionText({ stage, plans, skipped });
  return [acts, renderClose({ children, stage, plans }, { root }).trimEnd()].join('\n');
}

/** The whole call: read, plan, refuse, apply. The promotion's writes are the plan's own and each
 *  child's record is placed on that child, since a comment lives on one ticket and the epic cannot
 *  carry a child's. */
export function executeClose({ runner = run, workspace, epic, root = ROOT, dryRun = false, task = process.env.MULTICA_TASK_ID } = {}) {
  const ticket = runner(workspace, 'issue', 'get', epic);
  if (/^Kind:/mi.test(String(ticket?.description ?? '')))
    throw new Error(`close: ${ticket.identifier ?? epic} publishes a \`Kind:\`; a child is not a container, and the close takes the epic whose children it promotes`);
  const children = runner(workspace, 'issue', 'children', ticket.id);
  const table = loadTable(root);
  const owner = resolveOwners(unpack(runner(workspace, 'workspace', 'member', 'list'), 'members'))[0];
  const context = {
    agents: unpack(runner(workspace, 'agent', 'list'), 'agents'),
    human: owner.user_id,
    humanName: owner.name,
    records: [],
  };
  const started = startedBy({ runner, workspace, ticket, task });
  const recordsFor = started?.started_at
    ? child => recordHistory(unpack(runner(workspace, 'issue', 'comment', 'list', child.id), 'comments') ?? [], table)
    : null;
  const promotion = planPromotion({
    table, children, context, run: started, verdict: verdictReader({ runner, workspace, table }), recordsFor,
  });
  const answer = renderClose({ children, ...promotion }, { root });
  if (!dryRun) for (const plan of promotion.plans) applyPlan(plan, { runner, workspace, root });
  return { ...promotion, children, answer, text: dryRun ? closeText({ children, ...promotion }, { root }) : answer };
}

/* ---------------------------------------------------------------- the recipe */

const USAGE = `close <epic> [--dry-run]

Closes a stage in one call: reads the epic's live children, applies the frontier promotion the
epic owes — the lowest open work stage, and a pair child only once every work child under the epic
is terminal — and prints the close's one line, \`close: stage 8 → stage 9 · MIR-665\`: the event,
the stage that closed, the stage the promotion started and the children it moved, or
\`close: stage 8 → none · nothing to promote\` when it moved none, because the destination is the
plan's and an empty plan started no stage. The promotion is candidate verification then the release:
the verification promotes first, and the release is withheld unless the verification child below it
is \`done\` with a PASS, its skipped line naming the verdict class; a released-order container
promotes its release as the ordinary frontier child and its verification once the release is done.
The mapping is promote.js's plan and is imported, never
copied, and no second promotion is called beside this one. The platform posts a run's final
answer as a comment on the ticket that started the run when the run delivered none there, so this
line is the close's only comment; routes/budgets.json declares \`close_lines: 1\` and the answer is
never wrapped onto a second line. --dry-run prints the stage, the placement, the writes and the
line, and writes nothing.`;

function main(args = process.argv.slice(2)) {
  const parsed = parseArgs({ args, allowPositionals: true, options: {
    'dry-run': { type: 'boolean', default: false }, help: { type: 'boolean', short: 'h' },
  } });
  if (parsed.values.help) { console.log(USAGE); return; }
  const [epic] = parsed.positionals;
  if (!epic || parsed.positionals.length > 1) throw new Error(USAGE);
  const workspace = run('', 'workspace', 'get').id;
  const { text } = executeClose({ workspace, epic, dryRun: parsed.values['dry-run'] });
  console.log(text.trimEnd());
}

entrypoint(import.meta.url, main);
