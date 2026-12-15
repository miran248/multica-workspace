/** The terminal-run guard is one recipe for its whole condition: `just guard <ticket>` reads the
 *  ticket, its timeline, its run list and the workspace roster, and asks the same missing-record
 *  classifier the audit reads (`missingRow`) and the same plan the route recipe writes (`planGuard`
 *  over `planRoute`) whether the ticket's latest comment-started run ended without a record. When
 *  that condition is unmet — a closed ticket, no comment-started run, a run still in flight, a record
 *  inside the run's window, or a healed `stuck` record naming that run — the recipe prints nothing,
 *  writes nothing, posts nothing and exits 0: there is no prose path beside the condition. When it is
 *  met it applies the table's `stuck` row from the ticket's live position with `hold-reason`
 *  `needs-info` and a note naming the run id, its terminal status and the stop reason the platform
 *  run record carries, bounded to the note budget and sanitised against the line's own tokens; a
 *  silent `completed` run names no reason. The record replies under the trigger when the recipe runs
 *  in a comment-started run on this ticket, and is top-level otherwise. It writes no row but `stuck`
 *  and is never a router. `--dry-run` prints the plan and writes nothing. */
import { parseArgs } from 'node:util';
import { ROOT } from './config.js';
import { entrypoint } from './cli.js';
import { run, unpack } from './platform.js';
import { TASK, applyPlan, loadTable, planText, routeContext, startedBy } from './route.js';
import { planGuard } from './wake.js';

/** The unmet condition is silence: no plan, no bytes on stdout, nothing written or posted. */
export const guardText = plan => (plan ? planText(plan) : '');

/** The whole call: read, classify with `missingRow`, plan the stuck row, apply the route plan's own
 *  writes. The `runs` list is read once and reused for the current run's placement, so the guard and
 *  the record's parent are facts of the same read. */
export function executeGuard({ runner = run, workspace, reference, root = ROOT, dryRun = false, task = process.env[TASK] } = {}) {
  const table = loadTable(root);
  const issue = runner(workspace, 'issue', 'get', reference);
  const timeline = runner(workspace, 'issue', 'timeline', issue.id) ?? [];
  const runs = unpack(runner(workspace, 'issue', 'runs', issue.id), 'runs') ?? [];
  const context = routeContext({ runner, workspace, table, ticket: issue });
  const readRuns = (ws, ...args) => (args[0] === 'issue' && args[1] === 'runs' ? runs : runner(ws, ...args));
  const started = startedBy({ runner: readRuns, workspace, ticket: issue, task });
  const plan = planGuard({ issue, timeline, runs, table, context, run: started });
  if (!plan) return null;
  if (!dryRun) applyPlan(plan, { runner, workspace, root });
  return plan;
}

/* ---------------------------------------------------------------- the recipe */

const USAGE = `guard <ticket> [--dry-run]

Reads the ticket, its timeline, its run list and the workspace roster, and classifies whether the
ticket's latest comment-started run is terminal and wrote no record inside its window. When the
condition is unmet it prints nothing, writes nothing, posts nothing and exits 0. When it is met it
plans the table's \`stuck\` row from the ticket's live position with \`--hold needs-info\` and a note
naming the run id, its terminal status and its stop reason within the note budget (a silent
\`completed\` run names no reason), placing the record under its trigger in a comment-started run on
this ticket and top-level otherwise, then applies the route plan's own writes. It writes no row but
\`stuck\` and is never a router. --dry-run prints the plan and writes nothing.`;

function main(args = process.argv.slice(2)) {
  const parsed = parseArgs({ args, allowPositionals: true, options: {
    'dry-run': { type: 'boolean', default: false }, help: { type: 'boolean', short: 'h' },
  } });
  if (parsed.values.help) { console.log(USAGE); return; }
  const [reference] = parsed.positionals;
  if (!reference || parsed.positionals.length > 1) throw new Error(USAGE);
  const workspace = run('', 'workspace', 'get').id;
  const plan = executeGuard({ workspace, reference, dryRun: parsed.values['dry-run'] });
  const text = guardText(plan);
  if (text) console.log(text);
}

entrypoint(import.meta.url, main);
