/** The frontier is a lookup, not a judgement: the lowest open stage that still holds a `delivery`
 *  child, and every child of it still in `backlog` takes the `promoted` row — a pair child only while
 *  every `delivery` child under the epic is terminal, so a pair published above an open work stage
 *  waits and names the stage it waits on. A rerun applies nothing, because the children it promoted
 *  are no longer in `backlog`. */
import { parseArgs } from 'node:util';
import { ROOT } from './config.js';
import { entrypoint } from './cli.js';
import { run, unpack } from './platform.js';
import { planRoute, planText, applyPlan, loadTable, startedBy } from './route.js';
import { resolveOwners } from './workspace.js';

export const TERMINAL = new Set(['done', 'cancelled']);

/** The body's `Kind:` line is the pair's one carrier: `delivery`, `release` or `verification`, and
 *  `delivery` when the line is absent, which is the kind `just file` publishes by default. A value
 *  outside the three is refused, because an unreadable kind would read as work and promote a release
 *  as a delivery child. */
export const KINDS = ['delivery', 'release', 'verification'];
const PAIR = new Set(['release', 'verification']);

export function kindOf(child) {
  const kind = /^Kind:\s*(\S+)\s*$/mi.exec(child?.description ?? '')?.[1]?.toLowerCase();
  if (!kind) return 'delivery';
  if (!KINDS.includes(kind))
    throw new Error(`${child.identifier ?? child?.id}: \`Kind: ${kind}\` is not one of ${KINDS.join(', ')}`);
  return kind;
}

const OPEN = child => !TERMINAL.has(child?.status);
const inStageOrder = children => [...(children?.stages ?? [])].sort((a, b) => a.stage - b.stage);
/** The `delivery` children of one stage that are still open. */
const workOf = stage => (stage?.issues ?? []).filter(child => OPEN(child) && !PAIR.has(kindOf(child)));

/** `issue children` groups by stage. The frontier is the lowest open stage that still holds a
 *  `delivery` child — the work a pair's turn waits on, so a pair staged above an open work stage
 *  waits rather than being promoted first — and, once every `delivery` child under the epic is
 *  terminal, the lowest open stage, which is the pair's own. */
export function frontier(children) {
  const open = inStageOrder(children).filter(stage => (stage.issues ?? []).some(OPEN));
  return open.find(stage => workOf(stage).length) ?? open[0] ?? null;
}

/** The lowest open stage that holds a `delivery` child: the work a pair's turn waits on, and the
 *  stage a pair's skip names by ticket key and stage. */
export function workStage(children) {
  return inStageOrder(children).find(stage => workOf(stage).length) ?? null;
}

/** The promotion's order is the opposite of a route's: the position and the owner are written with
 *  `--no-start`, and the record whose one mention starts the child's run is posted last, because a
 *  run dispatched before that write reads the position the row found and its `claimed` row is then
 *  refused. `just route` keeps the record first for its own refusal path; this is the one reversal. */
export function positionFirst(plan) {
  const record = plan.writes.filter(write => write.content);
  return { ...plan, writes: [...plan.writes.filter(write => !write.content), ...record] };
}

/** `promoted` writes the position and the owner with `--no-start`, then the record whose one
 *  mention of the child's planned owner starts it. */
export function planPromotion({ table = loadTable(), children, context, run: executing }, options = {}) {
  const stage = frontier(children);
  if (!stage) return { stage: null, plans: [], skipped: [] };
  const waiting = workStage(children);
  const waits = waiting &&
    `pair waits on work stage ${waiting.stage} (${workOf(waiting).map(issue => issue.identifier).join(', ')})`;
  const plans = [];
  const skipped = [];
  // A child still in `backlog` is skipped for the work stage it waits on; any other is named by the
  // position it already holds.
  const skip = child => skipped.push({ identifier: child.identifier,
    reason: child.status === 'backlog' ? waits : `already ${child.status}` });
  // A stage below the frontier holds no open `delivery` child, so the open children it still has are
  // pair children that lost their turn: named with the work stage they wait on, never promoted.
  for (const earlier of inStageOrder(children)) {
    if (earlier.stage >= stage.stage) break;
    for (const child of earlier.issues ?? []) if (OPEN(child) && PAIR.has(kindOf(child))) skip(child);
  }
  for (const child of stage.issues ?? []) {
    if (child.status !== 'backlog' || (PAIR.has(kindOf(child)) && waiting)) {
      skip(child);
      continue;
    }
    plans.push(positionFirst(planRoute(
      { table, ticket: child, event: 'promoted', context: { ...context, ticket: child }, run: executing }, options)));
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
still in \`backlog\` — the position and the owner with \`--no-start\`, then the record whose one mention
of the child's planned owner starts it. A \`release\` or \`verification\` child, read from the body's
\`Kind:\`, is promoted only when every \`delivery\` child under the epic is terminal; until then it is
skipped with the work stage it waits on. It names every child it skipped and why, a second run makes
no write, and --dry-run prints the stage, the writes and the rendered bytes.`;

export function main(args = process.argv.slice(2)) {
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
  // written: the row reads the run that is executing and replies under the comment that started it.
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
