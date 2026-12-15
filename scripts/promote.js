/** The frontier is a lookup, not a judgement: the lowest open stage that still holds a work child —
 *  a `delivery` ticket or a container child — and every child of it still in `backlog` takes the
 *  `promoted` row. A pair child is promoted only while every work child under its own container is
 *  terminal, so every open pair child outside the frontier, published above an open work stage or
 *  left below one, waits and is named with the stage it waits on. The closing pair is candidate
 *  verification then the release: the verification promotes first, and the release promotes only
 *  when the verification child below it is `done` with a PASS naming its verdict class — any other
 *  class, or no verdict at all, withholds the release and is named with the class. A container whose
 *  only staged verification sits above its release is the released-order bootstrap exemption, read
 *  from its own staged pair: the release promotes as the ordinary frontier child and the verification
 *  once the release is done. A rerun applies nothing, because the children it promoted are no longer
 *  in `backlog`. */
import { parseArgs } from 'node:util';
import { ROOT } from './config.js';
import { entrypoint } from './cli.js';
import { run, unpack } from './platform.js';
import { planRoute, planText, applyPlan, loadTable, recordHistory, startedBy, childKind, WORK_KINDS } from './route.js';
import { resolveOwners } from './workspace.js';

// The kind is the body's carrier, so its reader lives with the template in `route.js`; `promote`
// reads the frontier's children through it rather than carrying a vocabulary of its own, and a
// container child's absent `Kind:` is read as the container it is there.

export const TERMINAL = new Set(['done', 'cancelled']);
const PAIR = new Set(['release', 'verification']);
/** The verdict vocabulary the verification lane names, and the completion rows it posts it on: the
 *  no-pull-request row for a PASS, a `defect` and an `unverifiable`, and the `fail` return row for a
 *  `deployment`. A completed ticket is not a PASS — only the class the note names opens a release. */
const COMPLETION = new Set(['pass-nopr', 'fail']);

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

/** The class a verification ticket's verdict names: the latest completion record carries it in its
 *  note (`verdict class \`pass\`` / `class defect`), read through the writer's own parser so a
 *  comment that merely quotes a record is inert. A `fail` row is the `deployment` return even when
 *  its note is bare, and a completion row that names no class has none — no class is never a PASS. */
export function verdictOf(comments, table = loadTable()) {
  const completion = recordHistory(comments, table).filter(record => COMPLETION.has(record.event)).at(-1);
  if (!completion) return null;
  const named = /(?:verdict\s+class|class)\s*:?\s*`?(pass|defect|deployment|unverifiable)`?\b/i.exec(completion.note ?? '')?.[1];
  if (named) return named.toLowerCase();
  return completion.event === 'fail' ? 'deployment' : null;
}

/** The recipe's verdict reader: one comment read on the verification child, through the parser
 *  every ticket read uses. `just promote` and `just close` pass it to the plan, and the plan calls
 *  it only for a release child its gate has to judge. */
export function verdictReader({ runner = run, workspace, table = loadTable() }) {
  return child => verdictOf(unpack(runner(workspace, 'issue', 'comment', 'list', child.id), 'comments') ?? [], table);
}

/** A container's pair children with their stages: the pair is read by kind, and the stages the
 *  barrier keeps are read only to tell the two published orders apart. */
function pairChildren(children) {
  return inStageOrder(children).flatMap(stage => (stage.issues ?? [])
    .filter(isPair)
    .map(issue => ({ issue, kind: childKind(issue), stage: Number(stage.stage) })));
}

/** The release gate: the release promotes only when the verification child below it is `done` with a
 *  PASS, and any other verdict withholds it with the class named in the skip. A container whose
 *  staged verification sits only above its release is the released-order bootstrap exemption (D1),
 *  read from its own staged pair: its release is the ordinary frontier child and no PASS gates it.
 *  The verification read is the highest-staged verification child below the release, so a rework's
 *  fresh verification is the one that gates a re-staged release and a terminal defect row is not. */
function releaseGate(releaseStage, pair, verdict) {
  const verifications = pair.filter(entry => entry.kind === 'verification');
  const below = verifications.filter(entry => entry.stage < releaseStage)
    .sort((a, b) => a.stage - b.stage).at(-1);
  const above = verifications.some(entry => entry.stage > releaseStage);
  if (!below && above) return { pass: true };
  if (!below) return { pass: false, reason: 'withheld: no verification child sits below the release' };
  const verification = below.issue;
  if (verification.status !== 'done')
    return { pass: false, reason: `withheld: verification ${verification.identifier} is ${verification.status}, not done with a PASS` };
  const cls = verdict(verification);
  if (cls === 'pass') return { pass: true };
  return { pass: false, reason: `withheld: verification ${verification.identifier} verdict class ${cls ?? 'unrecorded'}` };
}

/** A leaf `promoted` row writes the position with `--no-start`, the owner with `--no-start` only
 *  when the child does not already hold it (0.15.1's same-seat assign is a no-op), then the record
 *  whose one mention of the child's planned owner starts it. A container's promotion is quiet: no
 *  mention, its resolved owner already holds it and its position is suppressed, so it starts nothing.
 *  Both shapes are `planRoute`'s own, and this plan set refuses a second plan for one ticket id. */
export function planPromotion({ table = loadTable(), children, context, run: executing, verdict = () => null, recordsFor = null }, options = {}) {
  const stage = frontier(children);
  if (!stage) return { stage: null, plans: [], skipped: [] };
  const waiting = workStage(children);
  const waits = waiting &&
    `pair waits on work stage ${waiting.stage} (${workOf(waiting).map(issue => issue.identifier).join(', ')})`;
  const plans = [];
  const skipped = [];
  const planned = new Set();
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
  const pair = pairChildren(children);
  for (const child of stage.issues ?? []) {
    if (child.status !== 'backlog' || (isPair(child) && waiting)) {
      skip(child);
      continue;
    }
    // The release child is the pair's last publication: it is promoted only on a candidate PASS, and
    // a withheld release is named with its verdict class rather than silently left in backlog.
    if (childKind(child) === 'release') {
      const gate = releaseGate(Number(stage.stage), pair, verdict);
      if (!gate.pass) {
        skip(child, gate.reason);
        continue;
      }
    }
    if (planned.has(String(child.id)))
      throw new Error(`promote: two plans for ${child.identifier ?? child.id} in one plan set; one row per ticket per run`);
    const records = recordsFor ? recordsFor(child) : (context?.records ?? []);
    plans.push(planRoute(
      { table, ticket: child, event: 'promoted', context: { ...context, ticket: child, records }, run: executing }, options));
    planned.add(String(child.id));
  }
  return { stage: stage.stage, plans, skipped };
}

/** The stdout of a promotion: the stage, a line that says nothing was promoted when nothing was, the
 *  writes in each row's own order, and every child it skipped with the reason. */
export function promotionText({ stage, plans, skipped }) {
  const lines = [`stage ${stage}`];
  if (!plans.length) lines.push('nothing to promote');
  for (const plan of plans) lines.push(planText(plan));
  for (const skip of skipped) lines.push(`skipped ${skip.identifier}: ${skip.reason}`);
  return lines.join('\n');
}

const USAGE = `promote <epic> [--dry-run]

Reads the epic's live children, takes the lowest open work stage, and applies \`promoted\` to each child
still in \`backlog\` — a leaf as one mention-started row (the position and the owner with
\`--no-start\`, the owner assign omitted when the child already holds it, since 0.15.1's same-seat
assign is a no-op, then the record whose one mention of the planned owner starts it) and a container
quietly (no mention, no bare write, starts nothing). A \`release\` or \`verification\` child, read from the
body's \`Kind:\`, is promoted only when every work child under its own container — a \`delivery\`
ticket or a container child, which publishes no \`Kind:\` line — is terminal; until then it is
skipped with the work stage it waits on. The closing pair is candidate verification then the
release: the verification promotes first, and the release promotes only when the verification
child below it is \`done\` with a PASS, the verdict class read from its completion record — any
other class withholds the release and is named in its skipped line. A container whose staged
verification sits above its release is the released-order bootstrap exemption: its release is the
ordinary frontier child and its verification promotes once the release is done. It names every
child it skipped and why, a second run makes no write, and --dry-run prints the stage, the writes
and the rendered bytes.`;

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
  const recordsFor = started?.started_at
    ? child => recordHistory(unpack(run(workspace, 'issue', 'comment', 'list', child.id), 'comments') ?? [], table)
    : null;
  const { stage, plans, skipped } = planPromotion({
    table, children, context, run: started, verdict: verdictReader({ runner: run, workspace, table }), recordsFor,
  });
  if (stage === null) {
    console.log(`no open stage under ${epic}; nothing to promote`);
    return;
  }
  console.log(promotionText({ stage, plans, skipped }));
  if (!parsed.values['dry-run']) for (const plan of plans) applyPlan(plan, { runner: run, workspace, root: ROOT });
}

entrypoint(import.meta.url, main);
