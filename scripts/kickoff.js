/** The root kickoff's mechanical acts are one idempotent recipe: `just kickoff <epic> --label ...`
 *  applies the answered labels, records the one `human` seat readback, opens the epic body's
 *  `## Iterations` ledger row for iteration 1, applies one `promoted` row to the container and one
 *  to its stage-1 spec child, and reconciles the wakes — planning everything offline first, reusing
 *  `planRoute`/`applyPlan` and `planWake` rather than a second mapping, and writing nothing on a
 *  rerun. The label answer, placement, epic prose and slicing stay the Planner's judgement.
 *
 *  The readback and ledger-row bytes belong to MIR-829's declared message surfaces: the
 *  `kickoff-readback` template `routes/kickoff.md` and the `iterations-ledger-row` template
 *  `routes/ledger.md`. This file cites those template files and renders them through the one
 *  template renderer; it never restates or rewrites their bytes. The epic is refused before any
 *  write when it is not a container, when a declared label is outside the catalogue, when the
 *  stage-1 spec child is missing, or when a requested label has no live catalogue entry. `claimed`
 *  is never applied: the container holds `in_progress` from the kickoff's own run and the spec child
 *  starts from the `promoted` record's one mention. */
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { ROOT, loadDeclared, loadTemplate, readAsset } from './config.js';
import { entrypoint } from './cli.js';
import { run, unpack } from './platform.js';
import {
  CONTAINER, PROSE, RECORD, TASK, applyPlan, childKind, loadTable, planRoute, recordHistory,
  renderTemplate, startedBy,
} from './route.js';
import { planWake } from './wake.js';
import { resolveOwners } from './workspace.js';
import { workspaceUrlOf } from './pr.js';

export const KICKOFF_TEMPLATE = 'routes/kickoff.md';
export const LEDGER_TEMPLATE = 'routes/ledger.md';
export const READBACK = '<readback>';
export const LEDGER_OLD = '<old-description>';
export const LEDGER_NEW = '<new-description>';
const LEDGER_HEADING = '## Iterations';
const LEDGER_HEADER = '| iteration | spec child | stages | verdict |';
const LEDGER_SEPARATOR = '| --- | --- | --- | --- |';

const childrenOf = children => [
  ...(children?.stages ?? []).flatMap(stage => (stage.issues ?? []).map(issue => ({ issue, stage: Number(stage.stage) }))),
  ...(children?.unstaged ?? []).map(issue => ({ issue, stage: Number.isInteger(Number(issue.stage)) ? Number(issue.stage) : null })),
];
const labelsOf = issue => (issue?.labels ?? []).map(label => label?.name ?? label);
const listOf = items => items.length <= 1 ? (items[0] ?? '')
  : items.length === 2 ? `${items[0]} or ${items[1]}`
    : `${items.slice(0, -1).join(', ')} or ${items.at(-1)}`;

/** The catalogue's human-act labels: `has-human-*` is the family the decision names. */
const humanLabelsOf = catalog => Object.values(catalog?.labels ?? {}).map(label => label.name)
  .filter(name => name.startsWith('has-human-'));

/** The readback's labels slot describes what the answered human acts select, and names the acts the
 *  epic does not select. The slot is prose supplied to MIR-829's template, not the template's bytes. */
function readbackMode(selected, catalog) {
  const human = humanLabelsOf(catalog);
  const chosen = human.filter(name => selected.includes(name));
  const present = {
    'has-human-implementer': 'the member implements every delivery ticket',
    'has-human-spec': 'the member merges the spec pull request at the gate',
    'has-human-release': "`main` is the member's merge, and the spec and delivery pull requests merge at the reviewed head by the Reviewer",
  };
  const absent = {
    'has-human-implementer': 'a human implementer',
    'has-human-spec': 'a human spec merge',
    'has-human-release': 'a human release merge',
  };
  const sentences = chosen.map(name => present[name]).filter(Boolean);
  const missing = human.filter(name => !chosen.includes(name)).map(name => absent[name]).filter(Boolean);
  if (missing.length) sentences.push(`No child of this epic selects ${listOf(missing)}`);
  return {
    mode: chosen.length ? chosen.join(', ') : 'none',
    // The template ends the slot with its own full stop; internal sentences keep theirs.
    labels: sentences.join('. '),
    chosen,
  };
}

/** The template's own opening is the marker that says a readback already exists; it is read from
 *  MIR-829's template bytes rather than copied here. */
export function readbackMarker(template = readAsset(KICKOFF_TEMPLATE)) {
  const at = template.indexOf('{{');
  const marker = at < 0 ? template.trim() : template.slice(0, at).trimEnd();
  if (!marker) throw new Error(`kickoff: ${KICKOFF_TEMPLATE} carries no literal marker before its first slot`);
  return marker;
}

/** The stage summary for the ledger row: the live children's stage ordinals, from the reads. */
const stageSummary = held => {
  const ordinals = [...new Set(held.map(entry => entry.stage).filter(Number.isInteger))].sort((a, b) => a - b);
  return ordinals.length ? ordinals.join(', ') : 'none';
};

/** The ledger row, rendered from MIR-829's `iterations-ledger-row` template (`routes/ledger.md`). */
export function renderLedgerRow({ specChild, stages, workspaceUrl }, { root = ROOT } = {}) {
  const key = specChild?.identifier ?? specChild?.id;
  if (!key) throw new Error('kickoff: the stage-1 spec child carries no identifier; the ledger row names its workspace link');
  if (!workspaceUrl) throw new Error('kickoff: no workspace URL was read; the ledger row cannot render the spec child link');
  const template = readAsset(LEDGER_TEMPLATE, root);
  return renderTemplate(template, {
    iteration: '1',
    spec_child: `[${key}](${workspaceUrl}/issues/${key})`,
    stages,
    verdict: 'pending',
    link: 'none',
  }).trimEnd();
}

/** One bounded `edit-description` for iteration 1's ledger row, or none on a rerun. The row already
 *  under an `## Iterations` section is left alone, so a second call writes nothing. An empty body
 *  has no text for `--old` to anchor on, so opening the section there is one `issue update
 *  --description-file`; any body with prose takes one `edit-description` bounded to the changed
 *  line or the appended section. */
export function planLedger({ issue, row, root = ROOT }) {
  const description = String(issue.description ?? '');
  const lines = description.split('\n');
  const headingIndex = lines.findIndex(line => /^##\s+Iterations\s*$/i.test(line.trim()));
  if (headingIndex >= 0) {
    let end = lines.length;
    for (let index = headingIndex + 1; index < lines.length; index += 1) {
      if (/^##\s+/.test(lines[index].trim())) { end = index; break; }
    }
    const section = lines.slice(headingIndex + 1, end);
    if (section.some(line => /^\|\s*1\s*\|/.test(line.trim())))
      return { row, existing: true, write: null };
    const unique = text => description.split(text).length - 1 === 1;
    const separatorRel = section.findIndex(line => /^\|\s*:?-{2,}/.test(line.trim()) || /^---/.test(line.trim()));
    if (separatorRel >= 0) {
      const index = headingIndex + 1 + separatorRel;
      const old = lines[index];
      if (unique(old)) return { row, existing: false, write: editWrite(issue, old, `${old}\n${row}`) };
    }
    const headerRel = section.findIndex(line => /^\|\s*iteration\s*\|/i.test(line.trim()));
    if (headerRel >= 0) {
      const index = headingIndex + 1 + headerRel;
      const old = lines[index];
      if (unique(old)) return { row, existing: false, write: editWrite(issue, old, `${old}\n${LEDGER_SEPARATOR}\n${row}`) };
    }
    const old = lines[headingIndex];
    const block = `${LEDGER_HEADING}\n\n${LEDGER_HEADER}\n${LEDGER_SEPARATOR}\n${row}`;
    if (unique(old)) return { row, existing: false, write: editWrite(issue, old, block) };
    const updated = [...lines.slice(0, headingIndex), ...block.split('\n'), ...lines.slice(headingIndex + 1)].join('\n');
    return { row, existing: false, write: editWrite(issue, description, updated) };
  }
  const block = `${LEDGER_HEADING}\n\n${LEDGER_HEADER}\n${LEDGER_SEPARATOR}\n${row}`;
  if (!description.trim()) {
    return { row, existing: false,
      write: { kind: 'ledger-update', command: ['issue', 'update', issue.id, '--description-file', LEDGER_NEW], content: `${block}\n` } };
  }
  const trimmed = description.replace(/\s+$/, '');
  const last = trimmed.split('\n').at(-1);
  if (last && last.trim() && trimmed.split(last).length - 1 === 1)
    return { row, existing: false, write: editWrite(issue, last, `${last}\n\n${block}`) };
  return { row, existing: false, write: editWrite(issue, description, `${trimmed}\n\n${block}\n`) };
}

function editWrite(issue, old, changed) {
  return { kind: 'ledger-edit', command: ['issue', 'edit-description', issue.id, '--old-file', LEDGER_OLD, '--new-file', LEDGER_NEW], old, new: changed };
}

/** The offline kickoff plan: every input the recipe reads is passed in, every refusal happens before
 *  any write, and every write is in D6's order — labels, the one readback, the ledger row, the two
 *  distinct promoted rows (the container quiet, the stage-1 spec child mention-started) and the wake
 *  reconciliation. A second plan from the same live state holds no write. */
export function planKickoff({
  issue, children, liveLabels = [], members = [], agents = [], comments = [], rules = [], childRules = {},
  selected: requested = [], run = null, workspaceUrl, catalog = loadTemplate('default'),
  table = loadTable(), declared = loadDeclared(), root = ROOT,
} = {}) {
  if (!issue?.id) throw new Error('kickoff: an epic is required');
  const label = issue.identifier ?? issue.id;
  if (childKind(issue) !== CONTAINER)
    throw new Error(`kickoff: ${label} publishes a \`Kind:\`; a kickoff takes a container epic, never a child ticket`);
  const held = childrenOf(children);
  if (!held.length) throw new Error(`kickoff: ${label} is not a container; it holds no children`);
  const specs = held.filter(entry => entry.stage === 1 && childKind(entry.issue) === 'spec');
  if (specs.length !== 1)
    throw new Error(`kickoff: ${label} has ${specs.length} stage-1 spec children; just epic opens the container and exactly one stage-1 spec child`);
  const specChild = specs[0].issue;

  const selected = [...new Set((requested ?? []).map(name => String(name ?? '').trim()).filter(Boolean))];
  if (!selected.length)
    throw new Error('kickoff: --label is required; the kickoff applies the human\'s answered labels as input and never chooses them');
  const catalogue = new Set(Object.values(catalog?.labels ?? {}).map(item => item.name));
  const liveByName = new Map((liveLabels ?? []).map(item => [item?.name ?? item, item]));
  for (const name of selected) {
    if (!catalogue.has(name))
      throw new Error(`kickoff: label ${name} is outside the label catalogue (${[...catalogue].join(', ')}); the kickoff applies only the answer's declared labels`);
    if (!liveByName.get(name)?.id)
      throw new Error(`kickoff: label ${name} has no live catalogue entry in this workspace; run \`just sync\` before the kickoff`);
  }

  const existingLabels = new Set(labelsOf(issue));
  const labels = selected.filter(name => !existingLabels.has(name))
    .map(name => ({ kind: 'label', command: ['issue', 'label', 'add', issue.id, liveByName.get(name).id] }));

  const owners = resolveOwners(members);
  const owner = owners[0];
  const ownerMember = (members ?? []).find(member => (member.user_id ?? member.id) === owner.user_id);
  const role = ownerMember?.role ?? 'owner';
  const descriptor = readbackMode(selected, catalog);
  const template = readAsset(KICKOFF_TEMPLATE, root);
  const marker = readbackMarker(template);
  const existingReadback = (comments ?? []).some(comment => String(comment?.content ?? '').includes(marker));
  const readbackText = renderTemplate(template, {
    seat_name: owner.name, seat_id: owner.user_id, role, mode: descriptor.mode, labels: descriptor.labels,
  });
  const readback = { text: readbackText, existing: existingReadback, marker,
    write: existingReadback ? null : {
      kind: 'comment', command: ['issue', 'comment', 'add', issue.id, '--content-file', READBACK], content: readbackText,
    } };

  const row = renderLedgerRow({ specChild, stages: stageSummary(held), workspaceUrl }, { root });
  const ledger = planLedger({ issue, row, root });

  const human = owner.user_id;
  const humanName = owner.name;
  const baseContext = { agents, human, humanName,
    records: recordHistory(comments ?? [], table) };
  const planner = (agents ?? []).filter(agent => agent.name === 'planner' && !agent.archived_at);
  if (planner.length !== 1)
    throw new Error(`kickoff: one live Planner agent is required for the wake plan; found ${planner.length}`);
  const wake = planWake({ issue, children, rules, childRules, plannerId: planner[0].id, declared });

  const promotions = [];
  for (const ticket of [issue, specChild]) {
    if (ticket.status !== 'backlog') continue;
    const context = { ...baseContext, ticket, records: ticket.id === issue.id ? baseContext.records : [] };
    promotions.push(planRoute({
      table, ticket, event: 'promoted', context, run: ticket.id === issue.id ? run : null,
    }, { root }));
  }
  if (promotions.length > 1 && promotions[0].ticket === promotions[1].ticket)
    throw new Error(`kickoff: two plans for ${label} in one plan set; one row per ticket per run`);

  const preamble = [...labels, ...(readback.write ? [readback.write] : []), ...(ledger.write ? [ledger.write] : [])];
  const promotionWrites = promotions.flatMap(plan => plan.writes.map(write => ({
    kind: 'route', command: write.command, content: write.content, prose: write.prose,
  })));
  const wakeWrites = wake.writes.map(command => ({ kind: 'wake', command }));
  return {
    issue: { id: issue.id, identifier: label },
    specChild: { id: specChild.id, identifier: specChild.identifier ?? specChild.id },
    labels: { selected, existing: [...existingLabels], writes: labels },
    readback, ledger,
    promotions: { plans: promotions, container: promotions.find(plan => plan.ticket === issue.id) ?? null,
      specChild: promotions.find(plan => plan.ticket === specChild.id) ?? null },
    wake,
    preamble,
    writes: [...preamble, ...promotionWrites, ...wakeWrites],
  };
}

/** Apply the writes before the promoted rows with their temporary files cleaned on every path. The
 *  promoted rows are applied afterwards by their own plans, which re-read the epic's revision the
 *  earlier writes moved. */
function applyPreamble(plan, { runner = run, workspace, root = ROOT } = {}) {
  if (!plan.preamble.length) return;
  const directory = join(root, '.local');
  mkdirSync(directory, { recursive: true });
  const temporary = mkdtempSync(join(directory, 'kickoff-'));
  try {
    for (const write of plan.preamble) {
      if (write.kind === 'label') { runner(workspace, ...write.command); continue; }
      if (write.kind === 'comment') {
        const content = join(temporary, 'readback.md');
        writeFileSync(content, write.content);
        runner(workspace, ...write.command.map(argument => argument === READBACK ? content : argument));
        continue;
      }
      if (write.kind === 'ledger-edit') {
        const old = join(temporary, 'old.md'), next = join(temporary, 'new.md');
        writeFileSync(old, write.old);
        writeFileSync(next, write.new);
        runner(workspace, ...write.command.map(argument => argument === LEDGER_OLD ? old : argument === LEDGER_NEW ? next : argument));
        continue;
      }
      if (write.kind === 'ledger-update') {
        const content = join(temporary, 'description.md');
        writeFileSync(content, write.content);
        runner(workspace, ...write.command.map(argument => argument === LEDGER_NEW ? content : argument));
        continue;
      }
      throw new Error(`kickoff: unknown preamble write ${write.kind}`);
    }
  } finally {
    rmSync(temporary, { recursive: true, force: true });
  }
}

/** Read, plan, refuse, apply. A refusal from the plan writes nothing; a rerun writes nothing; a dry
 *  run prints the plan and writes nothing. The promoted rows are re-planned after the preamble so
 *  the epic's moved revision is read again before the row posts, and the wake writes are the wake
 *  plan's own. */
export function executeKickoff({
  runner = run, workspace, reference, labels = [], workspaceUrl, root = ROOT,
  dryRun = false, task = process.env[TASK],
} = {}) {
  const issue = runner(workspace, 'issue', 'get', reference);
  const children = runner(workspace, 'issue', 'children', issue.id) ?? { stages: [] };
  const liveLabels = unpack(runner(workspace, 'label', 'list', '--resource-type', 'issue'), 'labels') ?? [];
  const members = unpack(runner(workspace, 'workspace', 'member', 'list'), 'members') ?? [];
  const agents = unpack(runner(workspace, 'agent', 'list'), 'agents') ?? [];
  const comments = unpack(runner(workspace, 'issue', 'comment', 'list', issue.id), 'comments') ?? [];
  const rules = runner(workspace, 'issue', 'wakeup', 'list', issue.id) ?? [];
  const childRules = {};
  for (const { issue: child } of childrenOf(children)) {
    if (childKind(child) !== CONTAINER) childRules[child.id] = runner(workspace, 'issue', 'wakeup', 'list', child.id) ?? [];
  }
  const started = startedBy({ runner, workspace, ticket: issue, task });
  const catalog = loadTemplate('default', root);
  const table = loadTable(root);
  const declared = loadDeclared(root);
  const inputs = {
    issue, children, liveLabels, members, agents, comments, rules, childRules,
    selected: labels, run: started, workspaceUrl, catalog, table, declared, root,
  };
  const plan = planKickoff(inputs);
  if (dryRun) return plan;
  applyPreamble(plan, { runner, workspace, root });
  let promotionPlans = plan.promotions.plans;
  if (promotionPlans.length) {
    const freshIssue = runner(workspace, 'issue', 'get', issue.id);
    const freshComments = unpack(runner(workspace, 'issue', 'comment', 'list', issue.id), 'comments') ?? [];
    const refreshed = planKickoff({ ...inputs, issue: freshIssue, comments: freshComments });
    promotionPlans = refreshed.promotions.plans;
  }
  for (const promotionPlan of promotionPlans) applyPlan(promotionPlan, { runner, workspace, root });
  for (const command of plan.wake.writes) runner(workspace, ...command);
  return plan;
}

/** The plan as text: each write in order, the bytes of the readback, ledger and record where they
 *  are written, and every template/route placeholder shown as `-` the way the recipe streams it. */
export function kickoffText(plan) {
  const lines = [`epic ${plan.issue.identifier}: kickoff plan`];
  for (const write of plan.writes) {
    const command = write.command.map(argument =>
      ([READBACK, LEDGER_OLD, LEDGER_NEW, RECORD, PROSE].includes(argument) ? '-' : argument));
    lines.push(`write: multica ${command.join(' ')}`);
    const text = write.new ?? write.content ?? write.prose;
    if (text !== undefined) lines.push(String(text).trimEnd());
  }
  if (!plan.writes.length) lines.push('nothing to write: labels, readback, ledger, promotions and wakes are already reconciled');
  return lines.join('\n');
}

/* ---------------------------------------------------------------- the recipe */

const USAGE = `kickoff <epic> --label <name>... [--dry-run]

Kicks off an epic's mechanical acts in one idempotent call: applies the human's answered labels from
the declared catalogue (refusing one outside it), records the one top-level human-seat readback
comment from the workspace approval owner as ${KICKOFF_TEMPLATE} renders it (refusing nothing and
writing nothing already in place), opens the epic body's iteration-1 ledger row from the live
children as ${LEDGER_TEMPLATE} renders it through one bounded edit-description, applies promoted to
the container (quiet: no mention) and its stage-1 spec child (mention-started by its planned owner)
through the route plan — never claimed — and reconciles the container rules and children guards
through the wake plan. A non-container epic, a missing stage-1 spec child, a label outside the
catalogue or another invalid input refuses before any write. A rerun with the same inputs writes
nothing. --dry-run prints the plan, the writes and the rendered bytes and writes nothing.`;

function main(args = process.argv.slice(2)) {
  const parsed = parseArgs({ args, allowPositionals: true, options: {
    label: { type: 'string', multiple: true },
    'dry-run': { type: 'boolean', default: false }, help: { type: 'boolean', short: 'h' },
  } });
  if (parsed.values.help) { console.log(USAGE); return; }
  const [reference] = parsed.positionals;
  if (!reference || parsed.positionals.length > 1) throw new Error(USAGE);
  const workspace = run('', 'workspace', 'get');
  const plan = executeKickoff({
    workspace: workspace.id, reference, labels: parsed.values.label ?? [],
    workspaceUrl: workspaceUrlOf(workspace), dryRun: parsed.values['dry-run'],
  });
  console.log(kickoffText(plan));
}

entrypoint(import.meta.url, main);
