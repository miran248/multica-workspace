/** The Reviewer verdict: one comment whose first line is the record `routes/comment.md` renders
 *  through `route.js`'s planner, and whose body is `routes/verdict.md`. The recipe holds no route
 *  row and no write order of its own: it resolves the row for the ticket's live status and the
 *  verdict's event through the one route table, plans and applies that plan through `route.js`'s
 *  plan/apply pair, and writes the class into the note in the shape `promote.js::verdictOf`
 *  already parses. The class vocabulary is per lane — `pass`/`fail`/`changes` on a pull request,
 *  `pass`/`defect`/`deployment`/`unverifiable` on a candidate verification, and
 *  `pass`/`fail`/`unreachable` on a host act — and the failing findings on a row that sends the
 *  ticket back to its author are lines rendered by `just finding`, embedded in the same comment. */
import { parseArgs } from 'node:util';
import { ROOT } from './config.js';
import { entrypoint } from './cli.js';
import { run, unpack } from './platform.js';
import {
  applyPlan, assertRecord, kindOf, loadTable, mentionOf, planRoute, planText, recordLine,
  renderSurface, resolveRow, routeContext, startedBy,
} from './route.js';
import { findingLinesOf } from './finding.js';

/** The classes each lane may name, with the route events each class can take. The event is the
 *  only verdict-to-row read this recipe makes; the row itself is always the table's. A pull
 *  request PASS takes the human gate's `pass` by default and `merged` when the agent merges. */
export const VERDICT_CLASSES = Object.freeze({
  pr: Object.freeze({
    pass: Object.freeze(['pass', 'merged']),
    fail: Object.freeze(['fail']),
    changes: Object.freeze(['changes']),
  }),
  verification: Object.freeze({
    pass: Object.freeze(['pass-nopr']),
    defect: Object.freeze(['pass-nopr']),
    deployment: Object.freeze(['fail']),
    unverifiable: Object.freeze(['pass-nopr']),
  }),
  host: Object.freeze({
    pass: Object.freeze(['pass-nopr']),
    fail: Object.freeze(['fail']),
    unreachable: Object.freeze(['stuck']),
  }),
});

const LANE_NAME = { pr: 'pull request', verification: 'candidate verification', host: 'host act' };

/** The event a verdict's class takes on its lane, or the caller's declared `--event` when the
 *  class has more than one exit (a pull request PASS at the human gate or the agent's merge). */
export function verdictEvent({ lane, class: cls, event }) {
  const allowed = VERDICT_CLASSES[lane]?.[cls];
  if (!allowed)
    throw new Error(`verdict: ${cls || 'no class'} is not a verdict class on a ${LANE_NAME[lane] ?? lane}; ${LANE_NAME[lane] ?? lane} takes ${Object.keys(VERDICT_CLASSES[lane] ?? {}).join(', ')}`);
  if (event !== undefined && event !== null && String(event).trim() !== '') {
    const named = String(event).trim();
    if (!allowed.includes(named))
      throw new Error(`verdict: class ${cls} on a ${LANE_NAME[lane]} takes event ${allowed.join(' or ')}, not ${named}`);
    return named;
  }
  return allowed[0];
}

const clean = value => String(value ?? '').trim();

/** The verdict's run slots, each required where the class needs it and never rendered empty: a
 *  non-PASS names its failing criterion, a defect names its remedy, and commit, evidence, commands
 *  and limits are carried on every verdict. */
export function verdictFields({ class: cls, criterion, remedy, commit, evidence, commands, limits }) {
  const values = {
    class: clean(cls),
    criterion: clean(criterion),
    remedy: clean(remedy),
    commit: clean(commit),
    evidence: clean(evidence),
    commands: clean(commands),
    limits: clean(limits),
  };
  const missing = [];
  if (!values.class) missing.push('--class');
  if (values.class && values.class !== 'pass' && !values.criterion) missing.push('--criterion');
  if (values.class === 'defect') {
    if (!['rework', 'requirement'].includes(values.remedy))
      throw new Error(`verdict: a defect names its remedy as rework or requirement; got ${values.remedy || 'nothing'}`);
  } else if (values.remedy && values.remedy !== 'none') {
    throw new Error(`verdict: a remedy belongs to a defect verdict; ${values.class} takes none`);
  }
  if (!values.commit) missing.push('--commit');
  if (!values.evidence) missing.push('--evidence');
  if (!values.commands) missing.push('--commands');
  if (!values.limits) missing.push('--limits');
  if (missing.length)
    throw new Error(`verdict: missing input${missing.length === 1 ? '' : 's'} ${missing.join(', ')}; the verdict renders every declared slot rather than an empty one`);
  if (values.class === 'pass') values.criterion = 'none';
  if (!values.remedy) values.remedy = 'none';
  return values;
}

/** One verdict block rendered through the one surface renderer: the record line first, then the
 *  plain class line `promote.js::verdictOf` reads back, criterion, remedy, commit, evidence per
 *  criterion, commands and limits. */
export function renderVerdict({ record, mention = '', ...fields }, { root = ROOT } = {}) {
  const values = {
    record,
    mention,
    class: fields.class,
    criterion: fields.criterion,
    remedy: fields.remedy,
    commit: fields.commit,
    evidence: fields.evidence,
    commands: fields.commands,
    limits: fields.limits,
  };
  return renderSurface('reviewer-verdict', values, { root });
}

/** The lane a ticket's verdict belongs to: a verification is the candidate lane, a delivery ticket
 *  with no linked pull request is a host act, and every other ticket is a pull request review. */
export function verdictLane({ ticket, links = [] }) {
  const kind = kindOf(ticket);
  if (kind === 'verification') return 'verification';
  if (kind === 'delivery' && !(links ?? []).length) return 'host';
  return 'pr';
}

export function executeVerdict({ runner = run, workspace, reference, root = ROOT, table = loadTable(root),
  event, class: cls, criterion, remedy, commit, evidence, commands, limits,
  parent, dryRun = false, task = process.env.MULTICA_TASK_ID } = {}) {
  const ticket = runner(workspace, 'issue', 'get', reference);
  const key = ticket.identifier ?? ticket.id;
  const kind = kindOf(ticket);
  const links = kind === 'delivery'
    ? (unpack(runner(workspace, 'issue', 'pull-requests', ticket.id), 'pull_requests') ?? [])
    : [];
  const lane = verdictLane({ ticket, links });
  const resolvedEvent = verdictEvent({ lane, class: cls, event });
  const fields = verdictFields({ class: cls, criterion, remedy, commit, evidence, commands, limits });
  const route = resolveRow(table, ticket.status, resolvedEvent);
  // A row that sends the ticket back to its author carries findings rendered by `just finding` as
  // its evidence; the verdict embeds the same lines in its evidence block, so one renderer owns
  // every finding line and the seat it wakes reads what to rework.
  const findings = findingLinesOf(fields.evidence, { root });
  if (route.role === 'author' && !findings.length)
    throw new Error(`verdict: ${resolvedEvent} sends ${key} back to its author; include at least one finding line rendered by \`just finding\` in --evidence, so the seat it wakes reads the finding`);
  const context = routeContext({ runner, workspace, table, ticket });
  const started = startedBy({ runner, workspace, ticket, task });
  const hold = resolvedEvent === 'stuck' ? 'host-unreachable' : undefined;
  const plan = planRoute({
    table, ticket, event: resolvedEvent, hold, parent, run: started, context,
    evidence: route.role === 'author' ? findings : undefined,
  }, { root });
  // The record line is the planner's own render of routes/comment.md; the verdict block is
  // routes/verdict.md below it. The two must agree on the line the route planner asserts.
  const routeFirst = String(plan.comment ?? '').split('\n')[0];
  const record = recordLine({ event: resolvedEvent, from: plan.origin, to: plan.status, mention: '' });
  const chip = plan.route.dispatch === 'mention' ? mentionOf(plan.seat) : '';
  const mention = chip ? ` · ${chip}` : '';
  if (`${record}${mention}` !== routeFirst)
    throw new Error(`verdict: the rendered record line ${JSON.stringify(recordFirst(record, mention))} is not the route planner's ${JSON.stringify(routeFirst)}`);
  const comment = renderVerdict({ record, mention, ...fields }, { root });
  assertRecord(comment, { table, route: plan.route, target: plan.status, origin: plan.origin, seat: plan.seat });
  plan.comment = comment;
  for (const write of plan.writes) if (write.content !== undefined) write.content = comment;
  if (!dryRun) applyPlan(plan, { runner, workspace, root });
  return { ...plan, lane, event: resolvedEvent, comment };
}

const recordFirst = (record, mention) => `${record}${mention}`;

/* ---------------------------------------------------------------- the recipe */

const USAGE = `verdict <ticket> --class <class> [--event <event>] --criterion <text> [--remedy <rework|requirement>]
      --commit <sha> --evidence <text>... --commands <text> --limits <text> [--parent <comment-id>] [--dry-run]

Renders the Reviewer verdict through the one route executor: routes/comment.md renders the record
line first through route.js's planner and routes/table.json resolves the row for the ticket's live
status and the verdict's event, then routes/verdict.md carries class, criterion, remedy, commit,
evidence per criterion, commands and limits below it. Classes: pass/fail/changes on a pull request
(pass takes --event pass at the human gate or merged at the agent's merge), pass/defect/deployment/
unverifiable on a candidate verification, pass/fail/unreachable on a host act. A defect names its
remedy rework or requirement; every non-PASS names its failing criterion; a row that sends the
ticket back to its author requires at least one finding line rendered by just finding in
--evidence. Plans and applies the row through route.js's plan/apply pair and prints the writes and
the complete comment bytes; --dry-run writes nothing and prints the same bytes.`;

function main(args = process.argv.slice(2)) {
  const parsed = parseArgs({ args, allowPositionals: true, options: {
    class: { type: 'string' }, event: { type: 'string' }, criterion: { type: 'string' },
    remedy: { type: 'string' }, commit: { type: 'string' }, evidence: { type: 'string', multiple: true },
    commands: { type: 'string' }, limits: { type: 'string' }, parent: { type: 'string' },
    'dry-run': { type: 'boolean', default: false }, help: { type: 'boolean', short: 'h' },
  } });
  if (parsed.values.help) { console.log(USAGE); return; }
  const [reference] = parsed.positionals;
  if (!reference || parsed.positionals.length > 1) throw new Error(USAGE);
  const workspace = run('', 'workspace', 'get').id;
  const plan = executeVerdict({
    workspace, reference, class: parsed.values.class, event: parsed.values.event,
    criterion: parsed.values.criterion, remedy: parsed.values.remedy, commit: parsed.values.commit,
    evidence: (parsed.values.evidence ?? []).join('\n'), commands: parsed.values.commands,
    limits: parsed.values.limits, parent: parsed.values.parent, dryRun: parsed.values['dry-run'],
  });
  console.log(planText(plan));
}

entrypoint(import.meta.url, main);
