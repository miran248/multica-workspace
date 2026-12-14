/** The frontier is a lookup, not a judgement: the lowest open stage that still holds a work child —
 *  a `delivery` ticket or a container child — and every child of it still in `backlog` takes the
 *  `promoted` row. A pair child is promoted only while every work child under its own container is
 *  terminal, so every open pair child outside the frontier, published above an open work stage or
 *  left below one, waits and is named with the stage it waits on. A rerun applies nothing, because
 *  the children it promoted are no longer in `backlog`. */
import { parseArgs } from 'node:util';
import { ROOT } from './config.js';
import { entrypoint } from './cli.js';
import { run, unpack } from './platform.js';
import { planRoute, planText, applyPlan, loadTable, startedBy, childKind, WORK_KINDS } from './route.js';
import { resolveOwners } from './workspace.js';

// The kind is the body's carrier, so its reader lives with the template in `route.js`; `promote`
// reads the frontier's children through it rather than carrying a vocabulary of its own, and a
// container child's absent `Kind:` is read as the container it is there.

export const TERMINAL = new Set(['done', 'cancelled']);
const PAIR = new Set(['release', 'verification']);

const OPEN = child => !TERMINAL.has(child?.status);
const inStageOrder = children => [...(children?.stages ?? [])].sort((a, b) => a.stage - b.stage);
/** The work children of one stage that are still open: the work a pair's turn waits on. A `delivery`
 *  ticket and a container child are both work — the parent promotes a container child in its frontier
 *  stage and its pair waits while one is open — while a `spec` child's stage is the spec run's own and
 *  the pair is not work, so neither is read here. The read is this container's own children alone: a
 *  nested container's pair waits on its own work and is promoted by its own frontier. */
const workOf = stage => (stage?.issues ?? []).filter(child => OPEN(child) && WORK_KINDS.has(childKind(child)));
const isPair = child => PAIR.has(childKind(child));

/** `issue children` groups by stage. The frontier is the lowest open stage that still holds a work
 *  child — the work a pair's turn waits on, so a pair staged above an open work stage waits rather
 *  than being promoted first — and, once every work child under the container is terminal, the
 *  lowest open stage, which is the pair's own. */
export function frontier(children) {
  const open = inStageOrder(children).filter(stage => (stage.issues ?? []).some(OPEN));
  return open.find(stage => workOf(stage).length) ?? open[0] ?? null;
}

/** The lowest open stage that holds a work child: the work a pair's turn waits on, and the stage a
 *  pair's skip names by ticket key and stage. */
export function workStage(children) {
  return inStageOrder(children).find(stage => workOf(stage).length) ?? null;
}

/** `promoted` writes the position with `--no-start`, the owner with `--no-start` only when the child
 *  does not already hold it (0.15.1's same-seat assign is a no-op), then the record whose one mention
 *  of the child's planned owner starts it — the order a `mention` row writes, so there is no
 *  reversal here to keep (ADR-0006). */
export function planPromotion({ table = loadTable(), children, context, run: executing }, options = {}) {
  const stage = frontier(children);
  if (!stage) return { stage: null, plans: [], skipped: [] };
  const waiting = workStage(children);
  const waits = waiting &&
    `pair waits on work stage ${waiting.stage} (${workOf(waiting).map(issue => issue.identifier).join(', ')})`;
  const plans = [];
  const skipped = [];
  // A child still in `backlog` is skipped for the work stage it waits on; any other is named by the
  // position it already holds, unless the caller names the wait itself.
  const skip = (child, reason = child.status === 'backlog' ? waits : `already ${child.status}`) =>
    skipped.push({ identifier: child.identifier, reason });
  // Every stage outside the frontier is named for the open pair children it still holds: below it a
  // pair that lost its turn, above it one whose turn has not come. Both wait on the work stage, and
  // the naming is read only while that string holds — a pair-close epic has no work stage to name,
  // so an unguarded line there would print `null` for the pair above the frontier.
  if (waits) for (const other of inStageOrder(children)) {
    if (other.stage === stage.stage) continue;
    for (const child of other.issues ?? []) if (OPEN(child) && isPair(child)) skip(child, waits);
  }
  for (const child of stage.issues ?? []) {
    if (child.status !== 'backlog' || (isPair(child) && waiting)) {
      skip(child);
      continue;
    }
    plans.push(planRoute(
      { table, ticket: child, event: 'promoted', context: { ...context, ticket: child }, run: executing }, options));
  }
  return { stage: stage.stage, plans, skipped };
}

/** The stdout of a promotion: the stage, a line that says nothing was promoted when nothing was, the
 *  writes in the order they are made — the record last — and every child it skipped with the reason. */
export function promotionText({ stage, plans, skipped }) {
  const lines = [`stage ${stage}`];
  if (!plans.length) lines.push('nothing to promote');
  for (const plan of plans) lines.push(planText(plan));
  for (const skip of skipped) lines.push(`skipped ${skip.identifier}: ${skip.reason}`);
  return lines.join('\n');
}

const USAGE = `promote <epic> [--dry-run]

Reads the epic's live children, takes the lowest open work stage, and applies \`promoted\` to each child
still in \`backlog\` — the position and the owner with \`--no-start\` (the owner assign is omitted when
the child already holds it, since 0.15.1's same-seat assign is a no-op), then the record whose one
mention of the child's planned owner starts it. A \`release\` or \`verification\` child, read from the body's
\`Kind:\`, is promoted only when every work child under its own container — a \`delivery\` ticket or a
container child, which publishes no \`Kind:\` line — is terminal; until then it is
skipped with the work stage it waits on. It names every child it skipped and why, a second run makes
no write, and --dry-run prints the stage, the writes and the rendered bytes.`;

function main(args = process.argv.slice(2)) {
  const parsed = parseArgs({ args, allowPositionals: true, options: {
    'dry-run': { type: 'boolean', default: false }, help: { type: 'boolean', short: 'h' },
  } });
  if (parsed.values.help) { console.log(USAGE); return; }
  const [epic] = parsed.positionals;
  if (!epic || parsed.positionals.length > 1) throw new Error(USAGE);
  const workspace = run('', 'workspace', 'get').id;
  const children = run(workspace, 'issue', 'children', epic);
  const table = loadTable(ROOT);
  const owner = resolveOwners(unpack(run(workspace, 'workspace', 'member', 'list'), 'members'))[0];
  const context = {
    agents: unpack(run(workspace, 'agent', 'list'), 'agents'),
    human: owner.user_id,
    humanName: owner.name,
    records: [],
  };
  // The record is posted last, so a run it is refused to place would leave the position already
  // written: the run is read once, on the epic it was started on, and carries that ticket so each
  // child's record is placed on the child — a comment lives on the epic and the child cannot carry it.
  const started = startedBy({ runner: run, workspace, ticket: run(workspace, 'issue', 'get', epic) });
  const { stage, plans, skipped } = planPromotion({ table, children, context, run: started });
  if (stage === null) {
    console.log(`no open stage under ${epic}; nothing to promote`);
    return;
  }
  console.log(promotionText({ stage, plans, skipped }));
  if (!parsed.values['dry-run']) for (const plan of plans) applyPlan(plan, { runner: run, workspace, root: ROOT });
}

entrypoint(import.meta.url, main);
