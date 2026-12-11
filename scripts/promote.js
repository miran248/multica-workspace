/** The frontier is a lookup, not a judgement: the lowest open stage whose predecessors are
 *  terminal, and every child of it still in `backlog` takes the `promoted` row. A rerun applies
 *  nothing, because the children it promoted are no longer in `backlog`. */
import { parseArgs } from 'node:util';
import { ROOT } from './config.js';
import { entrypoint } from './cli.js';
import { run, unpack } from './platform.js';
import { planRoute, planText, applyPlan, loadTable } from './route.js';
import { resolveOwners } from './workspace.js';

export const TERMINAL = new Set(['done', 'cancelled']);

/** `issue children` groups by stage; the frontier is the first stage that still holds an open
 *  child, and every earlier stage is terminal by that definition. */
export function frontier(children) {
  const stages = [...(children?.stages ?? [])].sort((a, b) => a.stage - b.stage);
  return stages.find(stage => (stage.issues ?? []).some(issue => !TERMINAL.has(issue.status))) ?? null;
}

/** `promoted` writes the position and the owner with `--no-start`, then the record whose one
 *  mention of the child's planned owner starts it. */
export function planPromotion({ table = loadTable(), children, context }, options = {}) {
  const stage = frontier(children);
  if (!stage) return { stage: null, plans: [], skipped: [] };
  const plans = [];
  const skipped = [];
  for (const child of stage.issues ?? []) {
    if (child.status !== 'backlog') {
      skipped.push({ identifier: child.identifier, reason: `already ${child.status}` });
      continue;
    }
    plans.push(planRoute({ table, ticket: child, event: 'promoted', context: { ...context, ticket: child } }, options));
  }
  return { stage: stage.stage, plans, skipped };
}

const USAGE = `promote <epic> [--dry-run]

Reads the epic's live children, takes the lowest open stage whose predecessors are terminal, and
applies \`promoted\` to each child still in \`backlog\` — two suppressed writes, then the record whose
one mention of the child's planned owner starts it. It names every child it skipped and why, and a
second run makes no write. --dry-run prints the writes and the rendered bytes.`;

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
  const { stage, plans, skipped } = planPromotion({ table, children, context });
  if (stage === null) {
    console.log(`no open stage under ${epic}; nothing to promote`);
    return;
  }
  console.log(`stage ${stage}`);
  for (const plan of plans) {
    console.log(planText(plan));
    if (!parsed.values['dry-run']) applyPlan(plan, { runner: run, workspace, root: ROOT });
  }
  for (const skip of skipped) console.log(`skipped ${skip.identifier}: ${skip.reason}`);
}

entrypoint(import.meta.url, main);
