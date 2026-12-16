import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import Ajv2020 from 'ajv/dist/2020.js';
import { ROOT, ROLES, loadDeclared, loadSurfaces, loadTemplate, readAsset, resolve, syntheticBinding, validateSurfaces } from '../scripts/config.js';
import { loadLedger } from '../scripts/migrations.js';
import {
  loadTable, loadBudgets, validateTable, renderTemplate, renderIssue, renderComment, parseRecord,
  planRoute, executeRoute, applyPlan, assertRecord, resolveRow, resolveSeat, mentionOf, recordHistory, planText, MENTION,
  holdReasonOptions, issueParts, lintIssue, RECORD, baseOf, kindOf, beginsAsRecord, assertPlanOrder,
  SURFACE_RENDERERS, renderSurface, surfaceRow, assertSurfaceSlots,
} from '../scripts/route.js';
import { planFile, executeFile, fileText } from '../scripts/file.js';
import { planPromotion, promotionText, frontier, verdictOf } from '../scripts/promote.js';
import { closeAnswer, closedStage, executeClose, renderClose } from '../scripts/close.js';
import { executeTicket, readTicket, renderTicket } from '../scripts/ticket.js';
import { CLOSING, closingReferences, executePr, planPr, prText, readBody, renderPr } from '../scripts/pr.js';
import { executeRelease, releaseText } from '../scripts/release.js';
import { candidateLine, candidateOf, executeVerify, verifyText } from '../scripts/verify.js';
import { READBACK_FIELDS, readbackDecision, catalogueText, executeReadback, hostEvidenceOf } from '../scripts/readback.js';
import { executeEvidence, renderEvidence } from '../scripts/evidence.js';
import { findingLinesOf, isFindingLine, renderFinding } from '../scripts/finding.js';
import { executeVerdict, renderVerdict, verdictEvent } from '../scripts/verdict.js';
import { countToolCalls, executeMeasure, renderMeasure, summarize } from '../scripts/measure.js';
import { catalogueDrift, drift, slicingDrift } from '../scripts/audit.js';
import { belowFloor, declaredFloor, id } from './support/platform.js';
import { agentId, comment, line, platformDouble, record, seats, ticket } from './support/routes.js';
import { boundaryViolations, surfaceViolations } from './support/surfaces.js';

// The table is the fixture and the assertions read it: no row, status, role or budget is restated
// here. P1a, P2, P4, P6, P7 and P8 are owned by the stages that can make them green; P1b, P3 and P5
// read a graph, a brief and a property that later stages write.
const table = loadTable(ROOT);
const budgets = loadBudgets(ROOT);
const catalogue = loadTemplate('default', ROOT);
const fixtures = seats();
const { agents, human } = fixtures;
// The roster name the member mention displays, read from the fixture's own member list.
const humanName = fixtures.members[0].name;
const contextFor = (issue, records = []) => ({ ticket: issue, agents, human, humanName, records });
const agentSeat = role => ({ kind: 'agent', role, label: role, id: agentId(role) });
const memberSeat = { kind: 'member', role: 'human', label: humanName, id: human };
const mentionLine = seat => mentionOf(seat);
const parsed = (...rows) => rows.map(row => parseRecord(line(row), table));

// P4's five names: the labels D9 retires, in the order their events were written. The names are
// the ticket's subject, so they are the one list this assertion states; the set that remains is
// read from the catalogue by predicate.
const RETIRED = ['ready-for-agent', 'ready-for-human', 'needs-triage', 'needs-info', 'wontfix'];
const MAP_PREFIX = 'Triage labels (canonical role → workspace issue label): ';
const MAP_SUFFIX = '. Every triaged issue carries exactly one category label; a blocked ticket carries its `hold-reason` property instead.';
const mapLine = instructions => instructions.split('\n').find(line => line.startsWith('Triage labels '));

/** The label half of the contract, as one check so a mutation can drive it: the catalogue's five
 *  names partition into two category labels and three epic flags, every retired name is gone with
 *  exactly one ledger event, and all five briefs carry the same rendered map — the category half
 *  plus the replacement sentence. */
function checkLabelParity({ catalogue: subject, ledger, agents: briefs }) {
  const entries = Object.entries(subject.labels);
  for (const name of RETIRED) {
    assert.ok(!Object.hasOwn(subject.labels, name), `${name} is still declared`);
    assert.ok(!entries.some(([, label]) => label.name === name), `${name} is still a declared name`);
    assert.equal(ledger.filter(event => event.kind === 'retire' && event.entity === 'label' && event.name === name).length,
      1, `${name}: exactly one retire event`);
  }
  const category = entries.filter(([, label]) => label.triage === true).map(([key]) => key).sort();
  const flags = entries.filter(([key]) => !category.includes(key)).map(([, label]) => label.triage);
  assert.deepEqual(category, ['bug', 'enhancement'], 'the category half');
  assert.deepEqual(flags, [false, false, false], 'the three epic flags');
  // The five wayfinder labels retire with the skill that read them, and a live-but-undeclared name
  // would be a permanent audit line, so their absence is the assertion.
  assert.deepEqual(entries.filter(([key]) => key.startsWith('wayfinder-')).map(([key]) => key), []);
  assert.equal(entries.length, 5, 'the catalogue label set');
  const expected = `${MAP_PREFIX}${category.map(key => `${key}→${subject.labels[key].name}`).join(', ')}${MAP_SUFFIX}`;
  const retired = new RegExp(RETIRED.join('|'));
  for (const [role, agent] of Object.entries(briefs)) {
    const line = mapLine(agent.instructions);
    assert.ok(line, `${role}: no injected triage map`);
    assert.doesNotMatch(line, retired, `${role}: the map names a retired label`);
    assert.equal(line, expected, `${role}: the map drifted from the catalogue`);
  }
}

test('P1a the table closes on the seven positions, the twelve events and the ten role keys', () => {
  assert.deepEqual(table.statuses, ['backlog', 'todo', 'in_progress', 'in_review', 'blocked', 'done', 'cancelled']);
  assert.deepEqual(table.events, ['promoted', 'claimed', 'delivered', 'pass', 'pass-nopr', 'merged',
    'fail', 'changes', 'stuck', 'cleared', 'accepted', 'abandoned']);
  assert.deepEqual(Object.keys(table.roles), ['planner', 'implementer', 'reviewer', 'release', 'general',
    'human', 'owner', 'author', 'previous', 'none']);
  // No other status name appears anywhere in the table: every `from` and every `to` is one of the
  // seven, and `previous` is the one derived target.
  for (const route of table.routes) {
    for (const from of [route.from].flat()) assert.ok(table.statuses.includes(from), `${from} is outside the seven`);
    if (route.to !== 'previous') assert.ok(table.statuses.includes(route.to), `${route.to} is outside the seven`);
    assert.ok(table.events.includes(route.event), route.event);
    assert.ok(Object.hasOwn(table.roles, route.role), route.role);
  }
  // A status name outside the seven, an unknown member of any set, a repeated pair, an unknown
  // key, and `previous` on any role but `previous` are each refused by the schema.
  const mutate = change => { const copy = structuredClone(table); change(copy); return copy; };
  assert.throws(() => validateTable(mutate(value => { value.statuses[0] = 'epic_progress'; })), /Invalid route table/);
  assert.throws(() => validateTable(mutate(value => { value.routes[0].to = 'epic_progress'; })), /Invalid route table/);
  assert.throws(() => validateTable(mutate(value => { value.routes[0].dispatch = 'always'; })), /Invalid route table/);
  assert.throws(() => validateTable(mutate(value => { value.routes[0].note = 'a second key'; })), /Invalid route table/);
  assert.throws(() => validateTable(mutate(value => { value.routes.push({ ...value.routes[0] }); })), /pair repeats/);
  assert.throws(() => validateTable(mutate(value => { value.routes.find(row => row.event === 'cleared').role = 'owner'; })),
    /previous/);
});

test('the table lands promoted in_progress, keys dispatch by kind, and no row targets todo', () => {
  const promoted = resolveRow(table, 'backlog', 'promoted');
  assert.equal(promoted.to, 'in_progress');
  assert.equal(promoted.role, 'owner');
  assert.deepEqual(promoted.dispatch, { container: 'none', ticket: 'mention' });
  const claimed = resolveRow(table, 'todo', 'claimed');
  assert.equal(claimed.to, 'in_progress');
  assert.equal(claimed.role, 'owner');
  assert.equal(claimed.dispatch, 'mention');
  for (const route of table.routes) assert.notEqual(route.to, 'todo', `${route.event}: a row targets todo`);
  assert.ok(table.routes.some(route => [route.from].flat().includes('todo')), 'todo appears as a from');
  // The schema refuses a todo target and any dispatch outside the closed value or two-key map.
  const mutate = change => { const copy = structuredClone(table); change(copy); return copy; };
  assert.throws(() => validateTable(mutate(value => { value.routes[0].to = 'todo'; })), /Invalid route table/);
  assert.throws(() => validateTable(mutate(value => { value.routes[0].dispatch = { container: 'none' }; })), /Invalid route table/);
  assert.throws(() => validateTable(mutate(value => { value.routes[0].dispatch = { container: 'none', ticket: 'mention', extra: 'none' }; })), /Invalid route table/);
  assert.throws(() => validateTable(mutate(value => { value.routes[0].dispatch = { container: 'always', ticket: 'mention' }; })), /Invalid route table/);
  assert.throws(() => validateTable(mutate(value => { value.routes[0].dispatch = []; })), /Invalid route table/);
});

test('P2 every role resolves through the catalogue or the workspace, and the two derived roles read one record', () => {
  const bindings = Object.entries(table.roles).filter(([, role]) => String(role.assignee).startsWith('agent:'));
  assert.deepEqual(bindings.map(([key, role]) => [key, role.assignee]).sort(),
    ROLES.map(role => [role, `agent:${role}`]).sort());
  for (const [, role] of bindings) assert.ok(ROLES.includes(role.assignee.slice('agent:'.length)), role.assignee);
  assert.equal(table.roles.human.assignee, 'member:human');
  assert.deepEqual(Object.entries(table.roles).filter(([, role]) => role.assignee === 'ticket').map(([key]) => key), ['owner']);
  assert.deepEqual(Object.entries(table.roles).filter(([, role]) => role.assignee === null).map(([key]) => key), ['none']);
  assert.deepEqual(Object.entries(table.roles).filter(([, role]) => role.assignee === 'record').map(([key, role]) => [key, role.read]),
    [['author', { event: 'delivered', field: 'from' }], ['previous', { event: 'stuck', field: 'from' }]]);

  const issue = ticket();
  const seatOf = (role, records = []) => resolveSeat(table, role, contextFor(issue, records));
  for (const name of ROLES) assert.deepEqual(seatOf(name), { kind: 'agent', role: name, label: name, id: agentId(name) });
  assert.deepEqual(seatOf('human'), { kind: 'member', role: 'human', label: humanName, id: human });
  assert.deepEqual(seatOf('owner'), { kind: 'agent', role: 'implementer', label: 'implementer', id: agentId('implementer') });
  assert.deepEqual(seatOf('none'), { kind: 'none', role: 'none', label: null, id: null });
  const records = parsed(
    { event: 'delivered', from: { status: 'todo', role: 'general' }, to: 'in_review', mention: mentionLine(agentSeat('reviewer')) },
    { event: 'stuck', from: { status: 'in_review', role: 'human' }, to: 'blocked', mention: mentionLine(agentSeat('planner')) },
  );
  assert.deepEqual(seatOf('author', records), agentSeat('general'));
  assert.deepEqual(seatOf('previous', records), memberSeat);
  // The record read is the latest of its kind — the line's event, never its prose — and a ticket
  // with no such record refuses rather than falling back to the timeline or to the live assignee.
  assert.deepEqual(seatOf('author', parsed({ event: 'delivered', from: { status: 'todo', role: 'general' }, to: 'in_review', mention: mentionLine(agentSeat('reviewer')) })),
    agentSeat('general'));
  assert.throws(() => seatOf('author'), /No delivered record/);
  // An unbound role: the catalogue binds no agent for it, so resolution refuses.
  assert.throws(() => resolveSeat(table, 'reviewer', { ...contextFor(issue), agents: agents.filter(item => item.name !== 'reviewer') }),
    /No live agent is bound to reviewer/);
  const unbound = structuredClone(table);
  unbound.roles.reviewer.assignee = 'agent:archivist';
  assert.throws(() => validateTable(unbound), /Invalid route table/);
  const unknown = structuredClone(table);
  unknown.roles.archivist = { assignee: 'agent:archivist' };
  assert.throws(() => validateTable(unknown), /Invalid route table/);
});

test('P4 the catalogue holds five labels, the five retirements resolve, and every brief carries the category half', () => {
  const resolved = resolve(syntheticBinding());
  const ledger = loadLedger(ROOT);
  checkLabelParity({ catalogue, ledger, agents: resolved.agents });
  // Resolution carries the five events in the order the file writes them: the ledger is the half
  // of the pair the catalogue cannot state, and the catalogue is the half the ledger cannot.
  assert.deepEqual(resolved.migrations.filter(event => event.kind === 'retire' && event.entity === 'label').map(event => event.name), RETIRED);

  // A retired name returning to the catalogue fails the assertion, whichever half keeps it.
  const returned = structuredClone(catalogue);
  returned.labels['ready-for-agent'] = { name: 'ready-for-agent', color: '#10b981', description: 'back again', resource_type: 'issue', triage: false };
  assert.throws(() => checkLabelParity({ catalogue: returned, ledger, agents: resolved.agents }), /ready-for-agent is still declared/);
  // A missing event fails it too, as does a map that drifts from the catalogue — one name shorter,
  // or one name longer that a retired label wrote.
  assert.throws(() => checkLabelParity({ catalogue, ledger: ledger.filter(event => event.name !== 'needs-info'), agents: resolved.agents }),
    /needs-info: exactly one retire event/);
  const drifted = structuredClone(resolved.agents);
  drifted.reviewer.instructions = drifted.reviewer.instructions.replace('bug→bug, enhancement→enhancement', 'bug→bug');
  assert.throws(() => checkLabelParity({ catalogue, ledger, agents: drifted }), /reviewer: the map drifted from the catalogue/);
  const named = structuredClone(resolved.agents);
  named.general.instructions = named.general.instructions
    .replace('enhancement→enhancement', 'enhancement→enhancement, ready-for-agent→ready-for-agent');
  assert.throws(() => checkLabelParity({ catalogue, ledger, agents: named }), /general: the map names a retired label/);
});

test('P6 both templates render byte for byte, and the record line refuses every shape it does not declare', () => {
  for (const path of ['routes/issue.md', 'routes/comment.md', 'routes/pr.md']) {
    const text = readAsset(path);
    const values = Object.fromEntries([...text.matchAll(/\{\{([^{}]+)\}\}/g)].map(([, key]) => [key, `{{${key}}}`]));
    assert.equal(renderTemplate(text, values), text, `${path} is not the bytes the renderer emits`);
  }
  const headings = text => [...text.matchAll(/^## (.+)$/gm)].map(([, title]) => title);
  assert.deepEqual(headings(readAsset('routes/issue.md')), ['GOAL', 'ACCEPTANCE', 'TRAPS', 'NON-GOALS']);
  // The pull-request template is the description and its reference, and nothing the page already
  // shows: the run's prose first, the ticket's link last, no commit list and no diffstat (A5).
  const prTemplate = readAsset('routes/pr.md');
  assert.deepEqual([...prTemplate.matchAll(/\{\{([^{}]+)\}\}/g)].map(([, key]) => key),
    ['body', 'link']);
  assert.equal(prTemplate.trimEnd().split('\n').at(-1), '{{link}}', 'the ticket link is not the last line');
  assert.deepEqual(headings(prTemplate), []);
  // The comment template is the line and the optional note: no heading, no fence, nothing to restate.
  assert.equal(readAsset('routes/comment.md'), '{{record}}\n\n{{note}}\n');
  assert.deepEqual(headings(readAsset('routes/comment.md')), []);
  assert.ok(!readAsset('routes/comment.md').includes('```'), 'the comment template carries a fence');

  const issue = ticket();
  const plan = planRoute({ table, ticket: issue, event: 'delivered', context: contextFor(issue) });
  assert.deepEqual(parseRecord(plan.comment, table), {
    event: 'delivered', from: { status: 'in_progress', role: 'implementer' }, to: 'in_review',
    mention: { kind: 'agent', label: 'reviewer', id: agentId('reviewer') }, note: '',
  });
  // The record is the comment's first line, and a row with no note is exactly one line.
  assert.equal(plan.comment.trimEnd(),
    `**delivered** · \`in_progress/implementer\` → \`in_review\` · [@reviewer](mention://agent/${agentId('reviewer')})`);
  // The note is the one prose the row takes, below the line and nowhere else.
  const noted = planRoute({ table, ticket: issue, event: 'delivered', note: 'Both checks are green.', context: contextFor(issue) });
  assert.match(noted.comment, /^\*\*delivered\*\*[^\n]*\n\nBoth checks are green\.\n$/);
  assert.doesNotThrow(() => parseRecord(noted.comment, table));
  // The note stays beside the parsed record, so a reader of the note needs no second timeline read.
  assert.equal(parseRecord(noted.comment, table).note, 'Both checks are green.');
  // `claimed` is the mention-started recovery row out of `todo`: one line carrying its owner.
  const claimedIssue = ticket({ status: 'todo', assignee_id: agentId('implementer') });
  const claimed = planRoute({ table, ticket: claimedIssue, event: 'claimed', context: contextFor(claimedIssue) });
  assert.equal(claimed.comment.trimEnd(),
    `**claimed** · \`todo/implementer\` → \`in_progress\` · [@implementer](mention://agent/${agentId('implementer')})`);
  assert.equal(claimed.comment.trimEnd().split('\n').length, 1, 'a row with no note is one line');
  // A `none` row ends at the target status: no separator, no mention.
  const noprIssue = ticket({ status: 'in_review', assignee_id: agentId('reviewer') });
  const nopr = planRoute({ table, ticket: noprIssue, event: 'pass-nopr', context: contextFor(noprIssue) });
  assert.equal(nopr.comment.trimEnd(), '**pass-nopr** · `in_review/reviewer` → `done`');
  assert.equal(nopr.comment.trimEnd().split('\n').length, 1, 'a none row with no note is one line');

  // The line refuses every shape it does not declare: an event the table does not hold, a target
  // outside the seven, a from that is not a pair or a seat, and a trailing field that is no chip.
  const good = plan.comment.trimEnd();
  assert.doesNotThrow(() => parseRecord(good, table));
  assert.throws(() => parseRecord(good.replace('**delivered**', '**shipped**'), table), /not one of the twelve events/);
  assert.throws(() => parseRecord(good.replace('`in_review`', '`awaiting_merge`'), table), /not one of the seven positions/);
  assert.throws(() => parseRecord(good.replace('`in_review`', '` in_review`'), table), /not one of the seven positions/);
  assert.throws(() => parseRecord(good.replace('`in_progress/implementer`', '`in_progress`'), table), /<status>\/<role>/);
  assert.throws(() => parseRecord(good.replace('`in_progress/implementer`', '`in_progress/archivist`'), table), /not a seat/);
  assert.throws(() => parseRecord(good.replace(/ · \[@reviewer\]\(mention:\/\/agent\/[0-9a-f-]+\)$/, ' · @reviewer'), table), /one mention/);
  // The retired fence is no longer a record: it is not the first line's shape, and a record that
  // begins below it is not the comment's record either.
  assert.throws(() => parseRecord('```route\nstatus:in_review\nrole:reviewer\nreason:delivered\nfrom:none\n```\n', table), /first line/);
  assert.throws(() => parseRecord(`## WHAT\n\n${good}`, table), /first line/);
  // The history is the comments that begin with a record, so a record quoted mid-prose is inert.
  assert.deepEqual(recordHistory([comment(`The row reads:\n\n${good}\n`)], table), []);
  assert.equal(recordHistory([comment(`${good}\n`)], table).length, 1);
  // A first line that opens as a record but is malformed is refused rather than skipped, so
  // `author` and `previous` cannot read past a record someone meant to post.
  assert.throws(() => recordHistory([comment(`${good.replace('**delivered**', '**shipped**')}\n`)], table), /not one of the twelve events/);
  // A title in any case but the all-caps one is refused, in the issue template.
  assert.throws(() => renderIssue({ repository: 'a/b', kind: 'delivery', goal: 'g', acceptance: ['a'], traps: [], non_goals: ['b'] },
    { template: readAsset('routes/issue.md').replace('## GOAL', '## Goal') }), /all caps/);
  // A body that loses `## TRAPS` does not render: the heading is required by the reader, so the
  // section cannot be deleted from the template and the renderer still emit a ticket.
  assert.throws(() => renderIssue({ repository: 'a/b', kind: 'delivery', goal: 'g', acceptance: ['a'], traps: [], non_goals: ['b'] },
    { template: readAsset('routes/issue.md').replace('## TRAPS', '## Trapz') }), /all caps/);
  assert.throws(() => renderIssue({ repository: 'a/b', kind: 'delivery', goal: 'g', acceptance: ['a'], traps: [], non_goals: ['b'] },
    { template: readAsset('routes/issue.md').replace('## TRAPS\n\n{{traps}}\n\n', '') }), /out of order or missing/);
});

test('the creator refuses a loose ticket before any read, and one call creates the child', () => {
  const parts = {
    title: 'A child of the epic', parent: 'MIR-600', stage: '3', owner: 'implementer',
    repository: 'miran248/multica-workspace', kind: 'delivery',
    goal: 'The child is reachable.', acceptance: ['The child is a stage-3 child.'],
    traps: ['A trap the implementer would walk into.'], non_goals: ['No second creator.'],
  };
  const plan = planFile(parts);
  // The body is the template's bytes: the two field lines above the four sections.
  assert.match(plan.body, /^Repo: miran248\/multica-workspace\nKind: delivery$/m);
  assert.match(plan.body, /^## TRAPS\n\n- A trap/m);
  assert.match(plan.body, /^A1\. The child is a stage-3 child\.$/m);

  // Every missing input is refused offline, and the parent and the stage are the two the door rests
  // on: `executeFile` is never reached, so the runner below would fail the test if it were called.
  const runner = () => { throw new Error('the creator read the platform before it refused the body'); };
  for (const [patch, expected] of [
    [{ parent: undefined }, /--parent is required/],
    [{ parent: '  ' }, /--parent is required/],
    [{ stage: undefined }, /--stage is required/],
    [{ stage: '0' }, /--stage is required/],
    [{ stage: 'three' }, /--stage is required/],
    [{ title: '' }, /--title is required/],
    [{ owner: '' }, /--owner is required/],
    [{ repository: '' }, /--repo is required/],
    // The base is derived, so the flag that named it per ticket is refused, blank or not.
    [{ branch: 'MIR-600' }, /--branch is retired/],
    [{ branch: '' }, /--branch is retired/],
    [{ kind: 'releas' }, /--kind is one of spec, delivery, release, verification/],
    [{ kind: '' }, /--kind is required/],
    [{ kind: undefined }, /--kind is required/],
  ]) {
    assert.throws(() => planFile({ ...parts, ...patch }), expected, JSON.stringify(patch));
    assert.throws(() => executeFile(planFile({ ...parts, ...patch }), { runner, workspace: 'w' }), expected, JSON.stringify(patch));
  }
  // The kind is required, never defaulted: the body is the base's only carrier, so an absent flag is
  // the refusal rather than the delivery child the creator used to publish.
  const spec = planFile({ ...parts, kind: 'spec' });
  assert.equal(spec.kind, 'spec');
  assert.match(spec.body, /^Kind: spec$/m);
  assert.equal(plan.kind, 'delivery');
  // The base is a fact of the graph at any depth: a spec or delivery child targets its parent
  // container's key; the release targets the branch its parent container descends from — the
  // grandparent container's key when nested, `main` only at the root — and the verification opens
  // no pull request and reads its container's integration branch, the release candidate, never the
  // branch its release landed on. An absent ancestry is the one refusal, never main.
  assert.equal(baseOf('delivery', ['MIR-600']), 'MIR-600');
  assert.equal(baseOf('spec', ['MIR-600']), 'MIR-600');
  assert.equal(baseOf('delivery', ['MIR-700', 'MIR-600']), 'MIR-700');
  assert.equal(baseOf('spec', ['MIR-700', 'MIR-600']), 'MIR-700');
  assert.equal(baseOf('release', ['MIR-600']), 'main');
  assert.equal(baseOf('release', ['MIR-700', 'MIR-600']), 'MIR-600');
  assert.notEqual(baseOf('release', ['MIR-700', 'MIR-600']), 'main', 'a nested release that falls back to main');
  // The verification's surface is its container's integration branch — the candidate — not the
  // branch its release landed on: `main` at the root, the nested container's own key at depth.
  assert.equal(baseOf('verification', ['MIR-600']), 'MIR-600');
  assert.equal(baseOf('verification', ['MIR-700', 'MIR-600']), 'MIR-700');
  assert.notEqual(baseOf('verification', ['MIR-600']), 'main', 'the verification surface fell back to main');
  assert.throws(() => baseOf('release', []), /names no parent/);
  assert.throws(() => baseOf('releas', ['MIR-600']), /not one of spec, delivery, release, verification/);
  // A body over budget is refused before any write too, from the same file the route reads.
  const many = count => Array.from({ length: count }, () => 'word').join(' ');
  assert.throws(() => planFile({ ...parts, traps: Array.from({ length: budgets.trap_bullets + 1 }, () => 'a trap') }), /TRAPS has/);
  assert.throws(() => planFile({ ...parts, goal: many(budgets.goal_words + 1) }), /GOAL is/);

  // One create, carrying the project of the parent the ticket is a child of, the stage and the
  // planned owner; the body it hands over is the rendered one.
  const calls = [];
  const double = (workspace, ...args) => {
    calls.push(args);
    if (args[0] === 'issue' && args[1] === 'get')
      return { id: id(600), identifier: 'MIR-600', project_id: id(9), description: 'the parent body' };
    if (args[0] === 'issue' && args[1] === 'children') return { stages: [] };
    if (args[0] === 'issue' && args[1] === 'create') {
      const body = readFileSync(args[args.indexOf('--description-file') + 1], 'utf8');
      return { id: id(601), identifier: 'MIR-601', title: parts.title, description: body };
    }
    throw new Error(`Unexpected command ${args.join(' ')}`);
  };
  const created = executeFile(plan, { runner: double, workspace: 'w' });
  assert.equal(created.created.identifier, 'MIR-601');
  assert.equal(created.created.description, plan.body, 'the created body is not the rendered one');
  // The base is derived from the kind and the parent's key, and the child is created in `backlog`:
  // a create into `todo` with an agent assignee dispatches it before the merge that approves the set.
  assert.equal(created.epic, 'MIR-600');
  assert.equal(created.base, 'MIR-600');
  assert.equal(executeFile({ ...plan, kind: 'release' }, { runner: double, workspace: 'w', dryRun: true }).base, 'main');
  const creates = calls.filter(([entity, action]) => entity === 'issue' && action === 'create');
  assert.equal(creates.length, 1, 'a creation is one call');
  const create = creates[0];
  assert.equal(create[create.indexOf('--project') + 1], id(9), 'the project is the parent\'s');
  assert.equal(create[create.indexOf('--parent') + 1], id(600), 'the parent is the resolved ticket');
  assert.equal(create[create.indexOf('--stage') + 1], '3');
  assert.equal(create[create.indexOf('--assignee') + 1], 'implementer');
  assert.equal(create[create.indexOf('--status') + 1], 'backlog', 'the created child is proposed work, not started');
  assert.equal(create[create.indexOf('--title') + 1], parts.title);

  // --dry-run prints the bytes and the one call it would make, and writes nothing.
  const dry = [];
  const dryRunner = (workspace, ...args) => {
    dry.push(args);
    if (args[0] === 'issue' && args[1] === 'get') return { id: id(600), identifier: 'MIR-600', project_id: id(9) };
    throw new Error(`Unexpected command ${args.join(' ')}`);
  };
  const dryRun = executeFile(plan, { runner: dryRunner, workspace: 'w', dryRun: true });
  assert.equal(dryRun.created, null);
  assert.ok(!dry.some(([entity, action]) => entity === 'issue' && action === 'create'), 'the dry run created a ticket');
  const printed = fileText(dryRun);
  assert.match(printed, /^template routes\/issue\.md$/m);
  assert.match(printed, /^base: MIR-600$/m, 'the dry run does not print the derived base');
  assert.ok(printed.includes(plan.body.trimEnd()));
  assert.match(printed, /write: multica issue create --title A child of the epic --parent 00000000-0000-4000-8000-000000000600 --project 00000000-0000-4000-8000-000000000009 --stage 3 --assignee implementer --status backlog --description-file -/);
});

test('the base follows the parent container ancestry at depth and refuses an unreadable parent', () => {
  const parts = {
    title: 'A nested release', parent: 'MIR-640', stage: '4', owner: 'release',
    repository: 'miran248/multica-workspace', kind: 'release',
    goal: 'The nested container releases into its parent branch.',
    acceptance: ['The release targets the parent container key.'],
    traps: ['A fallback to main is the defect.'],
    non_goals: ['No new branch.'],
  };
  const grandparent = { id: id(550), identifier: 'MIR-600', project_id: id(9), description: '' };
  const parent = { id: id(600), identifier: 'MIR-640', parent_issue_id: id(550), project_id: id(9), description: '' };
  const calls = [];
  const runner = (workspace, ...args) => {
    calls.push(args);
    if (args[0] === 'issue' && args[1] === 'get') {
      const found = [grandparent, parent].find(item => [item.id, item.identifier].includes(args[2]));
      if (!found) throw new Error(`Missing issue ${args[2]}`);
      return { ...found };
    }
    if (args[0] === 'issue' && args[1] === 'children') return { stages: [] };
    throw new Error(`Unexpected command ${args.join(' ')}`);
  };
  // A nested release targets its parent container's parent key, never main — the negative fixture:
  // a base that falls back to main is the defect this ancestry read catches.
  const release = executeFile(planFile(parts), { runner, workspace: 'w', dryRun: true });
  assert.equal(release.base, 'MIR-600');
  assert.notEqual(release.base, 'main', 'a nested release fell back to main');
  assert.equal(release.epic, 'MIR-640');
  assert.match(fileText(release), /^base: MIR-600$/m);
  assert.ok(calls.some(args => args.join(' ') === `issue get ${id(550)}`), 'the nested release did not read the parent ancestry');
  // A nested verification's surface is its container's integration branch — the release candidate —
  // not the branch its release landed on and never an ancestor read.
  const beforeVerification = calls.length;
  const verification = executeFile(planFile({ ...parts, kind: 'verification' }), { runner, workspace: 'w', dryRun: true });
  assert.equal(verification.base, 'MIR-640');
  assert.ok(!calls.slice(beforeVerification).some(args => args[0] === 'issue' && args[1] === 'get' && args[2] === id(550)), 'a verification read an ancestor its candidate surface does not derive from');
  // A nested delivery targets its parent container's key and needs no ancestor read.
  const deliveryCalls = [];
  const deliveryRunner = (workspace, ...args) => {
    deliveryCalls.push(args);
    if (args[0] === 'issue' && args[1] === 'get' && [parent.id, parent.identifier].includes(args[2])) return { ...parent };
    throw new Error(`Unexpected command ${args.join(' ')}`);
  };
  const delivery = executeFile(planFile({ ...parts, kind: 'delivery' }), { runner: deliveryRunner, workspace: 'w', dryRun: true });
  assert.equal(delivery.base, 'MIR-640');
  assert.ok(!deliveryCalls.some(args => args[2] === id(550)), 'a delivery child read an ancestor its base does not derive from');
  // One refusal when the parent is unreadable: a nested parent whose ancestor cannot be read, a
  // parent read that fails, or an ancestor returning no key each refuse rather than defaulting main.
  const unreadable = (workspace, ...args) => {
    if (args[0] === 'issue' && args[1] === 'get' && args[2] === id(550)) throw new Error('Missing issue');
    return runner(workspace, ...args);
  };
  assert.throws(() => executeFile(planFile(parts), { runner: unreadable, workspace: 'w', dryRun: true }), /names no parent/);
  assert.throws(() => executeFile(planFile(parts), { runner: () => { throw new Error('Missing issue'); }, workspace: 'w', dryRun: true }), /names no parent/);
  assert.throws(() => executeFile(planFile(parts), {
    runner: (workspace, ...args) => (args[2] === id(550) ? {} : runner(workspace, ...args)), workspace: 'w', dryRun: true,
  }), /names no parent/);
});

test('the body lint reads a live body with the writer\'s own parser', () => {
  const body = renderIssue({ repository: 'miran248/multica-workspace', kind: 'delivery', goal: 'The child is reachable.',
    acceptance: ['The child is a stage-3 child.'], traps: ['A trap.'], non_goals: ['No second creator.'] });
  // The shape the creator writes is the shape the lint accepts, prefix and all.
  assert.equal(lintIssue({ identifier: 'MIR-1', description: body }), null);
  assert.deepEqual(issueParts({ description: body }).traps, ['A trap.']);
  // A body that predates the writer is named by the fact that fails, never by a boolean.
  const legacy = body.replace('## TRAPS\n\n- A trap.\n\n', '');
  assert.match(lintIssue({ identifier: 'MIR-2', description: legacy }), /out of order or missing/);
  assert.match(lintIssue({ identifier: 'MIR-3', description: body.replace('## GOAL', '## Goal') }), /not one of .*; a title is all caps/);
  assert.match(lintIssue({ identifier: 'MIR-4', description: body.replace(/^Kind: .*$/m, '') }), /Kind: is absent/);
  // The renderer refuses an absent kind as well: a writer that emitted a bare `Kind: ` would be the
  // fallback the reader's refusal exists to end.
  assert.throws(() => renderIssue({ repository: 'miran248/multica-workspace', goal: 'A goal.',
    acceptance: ['A criterion.'], traps: [], non_goals: ['No scope.'] }), /Kind: is absent/);
  assert.match(lintIssue({ identifier: 'MIR-9', description: body.replace(/^Kind: .*$/m, 'Kind: releas') }), /not one of spec, delivery, release, verification/);
  assert.match(lintIssue({ identifier: 'MIR-5', description: body.replace(/^Repo: .*$/m, '') }), /Repo: is absent/);
  const many = count => Array.from({ length: count }, () => 'word').join(' ');
  const heavy = body.replace('The child is reachable.', many(budgets.goal_words + 1));
  assert.match(lintIssue({ identifier: 'MIR-6', description: heavy }), /GOAL is/);
  assert.match(lintIssue({ identifier: 'MIR-7', description: '' }), /out of order or missing/);
});

test('P7 the budgets hold, and each fails one word or one bullet over the number it declares', () => {
  const many = count => Array.from({ length: count }, () => 'word').join(' ');
  const issue = (overrides = {}) => ({
    repository: 'miran248/multica-workspace', kind: 'delivery', goal: 'Land the route table.',
    acceptance: ['The table closes.', 'Both templates render.'], traps: ['The heading is a constant in code.'],
    non_goals: ['No orchestrator.'], ...overrides,
  });
  assert.doesNotThrow(() => renderIssue(issue()));
  assert.throws(() => renderIssue(issue({ goal: many(budgets.goal_words + 1) })), /GOAL is/);
  // ACCEPTANCE is capped by criterion and numbered A1..An so a verdict can cite one; the per-line
  // cap is the trap bullets and the note's, never a criterion's.
  assert.throws(() => renderIssue(issue({ acceptance: Array.from({ length: budgets.acceptance_bullets + 1 }, () => 'a claim') })), /ACCEPTANCE has/);
  assert.match(renderIssue(issue()), /^A1\. The table closes\.$/m);
  assert.match(renderIssue(issue()), /^A2\. Both templates render\.$/m);
  assert.ok(!renderIssue(issue({ acceptance: ['A1. The table closes.'] })).includes('A1. A1.'), 'a numbered criterion is numbered twice');
  // A number is only a prefix when its separator follows: a criterion that opens with a version is
  // the author's text, not a list marker, and the renderer must not rewrite it.
  assert.match(renderIssue(issue({ acceptance: ['0.14.3 refuses a top-level comment.'] })), /^A1\. 0\.14\.3 refuses a top-level comment\.$/m);
  assert.match(renderIssue(issue({ acceptance: ['2.0 ships one recipe.'] })), /^A1\. 2\.0 ships one recipe\.$/m);
  assert.throws(() => renderIssue(issue({ traps: Array.from({ length: budgets.trap_bullets + 1 }, () => 'a trap') })), /TRAPS has/);
  assert.throws(() => renderIssue(issue({ traps: [many(budgets.trap_words + 1)] })), /A TRAP is/);
  assert.throws(() => renderIssue(issue({ non_goals: Array.from({ length: budgets.non_goals_bullets + 1 }, () => 'a non-goal') })), /NON-GOALS has/);
  // No trap renders as the one bullet that says so: a whole-line empty value is dropped, and the
  // section would go with the heading the body lint requires.
  assert.match(renderIssue(issue({ traps: [] })), /^## TRAPS\n\n- none known$/m);

  const note = (overrides = {}) => ({
    event: 'delivered', from: { status: 'in_progress', role: 'implementer' }, to: 'in_review',
    mention: mentionLine(agentSeat('reviewer')), ...overrides,
  });
  assert.doesNotThrow(() => renderComment(note()));
  // The note is the record's only prose and its one number: one word over is refused, and the
  // note at the budget is accepted so the boundary is pinned from both sides.
  assert.throws(() => renderComment(note({ note: many(budgets.note_words + 1) })), /The note is/);
  assert.doesNotThrow(() => renderComment(note({ note: many(budgets.note_words) })));
  // A note that restates the line is the defect, however short it is.
  assert.throws(() => renderComment(note({ note: 'Delivered to the reviewer.' })), /repeats `delivered`/);
  assert.throws(() => renderComment(note({ note: 'It is now in_review.' })), /repeats `in_review`/);
  assert.doesNotThrow(() => renderComment(note({ note: 'Both checks are green; #141 is open.' })));
  // A row with no note is the one line: the whole-line empty value drops, and nothing else renders.
  assert.equal(renderComment(note()).trimEnd().split('\n').length, 1);
});

test('P8 a mention row carries exactly one mention, on its line, and a none row carries none', () => {
  const declaration = route => typeof route.dispatch === 'string' ? route.dispatch : route.dispatch.ticket;
  const mentionRows = table.routes.filter(route => declaration(route) === 'mention').map(route => route.event).sort();
  assert.deepEqual(mentionRows, ['changes', 'claimed', 'cleared', 'delivered', 'fail', 'pass', 'promoted', 'stuck']);
  for (const route of table.routes) {
    if (typeof route.dispatch === 'string') assert.ok(['mention', 'none'].includes(route.dispatch), route.event);
    else assert.deepEqual(Object.keys(route.dispatch).sort(), ['container', 'ticket'], route.event);
  }

  const implementer = agentSeat('implementer');
  const reviewer = agentSeat('reviewer');
  const planner = agentSeat('planner');
  const member = memberSeat;
  const recordLine = (event, from, to, seat) => ({ event, from, to, mention: mentionLine(seat) });
  const cases = [
    { event: 'promoted', issue: ticket({ status: 'backlog', description: 'Kind: delivery' }), seat: implementer },
    { event: 'delivered', issue: ticket({ status: 'in_progress' }), seat: reviewer },
    { event: 'pass', issue: ticket({ status: 'in_review', assignee_id: agentId('reviewer') }), seat: member },
    // The two derived rows read the line: `author` is the seat the latest `delivered` line names,
    // and `previous` is the pair the latest `stuck` line names.
    { event: 'fail', issue: ticket({ status: 'in_review', assignee_id: agentId('reviewer') }), seat: member, status: 'in_progress', evidence: ['P2 — a finding.'],
      records: recordHistory([record(recordLine('delivered', { status: 'in_progress', role: 'human' }, 'in_review', reviewer))], table) },
    { event: 'changes', issue: ticket({ status: 'in_review', assignee_id: human, assignee_type: 'member' }), seat: implementer, status: 'in_progress', evidence: ['P2 — a finding.'],
      records: recordHistory([record(recordLine('delivered', { status: 'in_progress', role: 'implementer' }, 'in_review', reviewer))], table) },
    { event: 'stuck', issue: ticket({ status: 'todo' }), seat: planner, hold: 'external' },
    { event: 'cleared', issue: ticket({ status: 'blocked', assignee_id: agentId('planner') }), seat: member, status: 'in_review',
      records: recordHistory([record(recordLine('stuck', { status: 'in_review', role: 'human' }, 'blocked', planner))], table) },
    { event: 'claimed', issue: ticket({ status: 'todo' }), seat: implementer },
    { event: 'pass-nopr', issue: ticket({ status: 'in_review', assignee_id: agentId('reviewer') }), seat: null },
    { event: 'merged', issue: ticket({ status: 'in_review', assignee_id: agentId('reviewer') }), seat: null },
    { event: 'accepted', issue: ticket({ status: 'in_progress' }), seat: null },
    { event: 'abandoned', issue: ticket({ status: 'backlog' }), seat: null },
  ];
  for (const item of cases) {
    const plan = planRoute({ table, ticket: item.issue, event: item.event, hold: item.hold, evidence: item.evidence, context: contextFor(item.issue, item.records) });
    const mentions = [...plan.comment.matchAll(MENTION)].map(([link]) => link);
    if (item.status) assert.equal(plan.status, item.status, `${item.event}: the target`);
    if (item.seat) {
      assert.deepEqual(plan.seat, item.seat, `${item.event}: the seat`);
      assert.deepEqual(mentions, [mentionLine(item.seat)], `${item.event}: one mention of the resolved seat`);
      assert.deepEqual(parseRecord(plan.comment, table).mention, { kind: item.seat.kind, label: item.seat.label, id: item.seat.id }, `${item.event}: the mention is the line's`);
      assert.ok(plan.comment.split('\n')[0].endsWith(mentions[0]), `${item.event}: the mention is not on the record line`);
    } else {
      assert.deepEqual(mentions, [], `${item.event}: a none row renders no mention`);
      assert.equal(parseRecord(plan.comment, table).mention, null, `${item.event}: a none row's line carries no mention`);
    }
    // The exact command shape, because the CLI refuses the pair: the position is suppressed unless
    // it is the row's starter, a seat row's assign is suppressed when the seat changes and omitted
    // when the ticket already holds it (0.15.1's same-seat assign is a no-op), and a `none` row's
    // assign is a bare `--unassign` — never that flag with `--no-start`, which exits 1 before
    // anything is written.
    for (const write of plan.writes.filter(entry => entry.command[1] === 'status'))
      assert.equal(write.command.includes('--no-start'), plan.starter !== 'position', `${item.event}: ${write.command.join(' ')}`);
    const assignWrite = plan.writes.find(entry => entry.command[1] === 'assign');
    const sameSeat = plan.seat.kind !== 'none' && item.issue.assignee_id === plan.seat.id;
    if (sameSeat) assert.equal(assignWrite, undefined, `${item.event}: a same-seat assign was written`);
    else if (plan.seat.kind === 'none') assert.deepEqual(assignWrite.command, ['issue', 'assign', item.issue.id, '--unassign'], `${item.event}: ${assignWrite.command.join(' ')}`);
    else assert.ok(assignWrite.command.includes('--no-start'), `${item.event}: ${assignWrite.command.join(' ')}`);
    for (const write of plan.writes.filter(entry => entry.content)) assert.equal(write.command[1], 'comment');
  }

  // Every refusal happens before anything is written as well.
  const issue = ticket({ status: 'in_progress' });
  const double = platformDouble({ issue });
  // A second mention, anywhere in the comment, is refused before the first write: the note is
  // prose, and the line is the one place a seat is named.
  assert.throws(() => executeRoute({ runner: double.runner, workspace: 'w', ticket: issue.id, event: 'delivered',
    note: `Ping [@implementer](mention://agent/${agentId('implementer')}) when it lands.` }), /exactly one mention/);
  assert.deepEqual(double.writes(), [], 'a refused record made a write');

  const lineText = mentionLine(reviewer);
  const good = renderComment({ event: 'delivered', from: { status: 'in_progress', role: 'implementer' }, to: 'in_review', mention: lineText });
  const row = { table, route: resolveRow(table, 'in_progress', 'delivered'), target: 'in_review',
    origin: { status: 'in_progress', role: 'implementer' }, seat: reviewer };
  // The same mention repeated below the line is the second mention, refused for the count.
  assert.throws(() => assertRecord(`${good.trimEnd()}\n\n${lineText} again.\n`, row), /exactly one mention/);
  // A mention of a seat the row did not resolve is refused for the seat, not for the count.
  const wrongSeat = renderComment({ event: 'delivered', from: { status: 'in_progress', role: 'implementer' }, to: 'in_review', mention: mentionLine(implementer) });
  assert.throws(() => assertRecord(wrongSeat, row), /not the seat the row resolved/);
  // And any mention on a none row is refused.
  const noprIssue = ticket({ status: 'in_review', assignee_id: agentId('reviewer') });
  assert.throws(() => planRoute({ table, ticket: noprIssue, event: 'pass-nopr',
    note: `Set by [@owner](mention://agent/${agentId('implementer')}).`, context: contextFor(noprIssue) }),
  /carries no mention/);
});

// The order is data, and the test reads every row: the row's `dispatch` derives its shape, and its
// starter — the record's mention or the position — is its last write. A `mention` row writes
// `status`, `assign` when the seat changes, the property where the row declares one, and the
// record; a `none` row writes the record first and the position last; and the row whose run is
// already live writes both suppressed and starts nothing. Everything but the starter is suppressed
// where the flag is accepted — a `role: none` row's bare `--unassign` is the exemption it names —
// with exactly one mention where the row owes one, and the placement the row was given. A reversed
// plan and a `none` row that writes its position first must both fail it, so no later row can take
// a third order (ADR-0006).
const PLACEMENT = id(950);
const DELIVERED = { event: 'delivered', from: { status: 'in_progress', role: 'implementer' }, to: 'in_review', mention: mentionLine(agentSeat('reviewer')) };
const STUCK = { event: 'stuck', from: { status: 'in_review', role: 'human' }, to: 'blocked', mention: mentionLine(agentSeat('planner')) };

const dispatchFor = (route, kind) => typeof route.dispatch === 'string' ? route.dispatch : route.dispatch[kind];

/** One row, planned from a ticket in its own `from` position for a container or a leaf: the event,
 *  the role, the property and the kind-keyed dispatch are the table's, and nothing here restates a
 *  row. */
function planForRow(route, kind = 'container', extra = {}) {
  const issue = ticket({ status: [route.from].flat()[0], assignee_id: agentId('implementer'),
    description: kind === 'container' ? 'Repo: r\n\n## GOAL\n\nA container.\n' : 'Repo: r\nKind: delivery\n\n## GOAL\n\nA leaf.\n' });
  return planRoute({ table, ticket: issue, event: route.event, parent: PLACEMENT, ...extra,
    // Only the row that declares the property takes its value, and only the row that sends the
    // ticket back to its author takes a finding.
    hold: route.property?.op === 'set' ? 'external' : undefined,
    evidence: route.role === 'author' ? ['P2 — a finding.'] : undefined,
    context: contextFor(issue, parsed(DELIVERED, STUCK)) });
}

/** The plan's order, its starter, its suppression, its one mention and its placement, as violations
 *  so a mutation can drive the same check the rows' own assertions read. The shape is the resolved
 *  `dispatch` and nothing else: `mention` writes `[status, (assign), (property), comment]`, `none`
 *  writes `[comment, (assign), (property), status]`, with the assign omitted only when the ticket
 *  already holds the resolved seat (the 0.15.1 same-seat no-op). */
function orderViolations(plan) {
  const violations = [];
  const shape = plan.writes.map(write => (write.content ? 'comment' : write.command[1]));
  const conditional = plan.property ? ['property'] : [];
  const sameSeat = plan.seat.kind !== 'none' && plan.origin.status !== null && plan.origin.role === plan.seat.role;
  const role = sameSeat ? [] : ['assign'];
  const wanted = plan.dispatch === 'mention'
    ? ['status', ...role, ...conditional, 'comment']
    : ['comment', ...role, ...conditional, 'status'];
  if (shape.join() !== wanted.join()) violations.push(`the writes are ${shape.join(' → ')}, not ${wanted.join(' → ')}`);
  // The starter is the row's last write, and it is the only bare one: a `mention` row's is its
  // record, a `none` row's is its position, and the row whose run is already live starts nothing —
  // so its last write is suppressed as well. Every write before the starter is suppressed too; a
  // `role: none` row's `--unassign` is bare because the CLI refuses `--unassign --no-start` and an
  // unassign starts nothing, and a property write takes no flag at all.
  const last = plan.writes.at(-1);
  if (shape.at(-1) !== (plan.starter === 'record' ? 'comment' : 'status'))
    violations.push(`the ${plan.starter ?? 'silent'} row's starter is not its last write`);
  if (plan.starter === null ? !last.command.includes('--no-start') : last.command.includes('--no-start'))
    violations.push(`the last write ${last.command.join(' ')} is ${plan.starter === null ? 'bare on a row that starts nothing' : 'the suppressed starter'}`);
  for (const write of plan.writes.slice(0, -1)) {
    if (write.content || write.command[1] === 'property' || write.command.includes('--no-start')) continue;
    if (write.command[1] === 'assign' && write.command.includes('--unassign')) continue;
    violations.push(`${write.command.join(' ')} is bare before the starter`);
  }
  const record = plan.writes.find(write => write.content);
  if (!record || !record.command.includes('--parent') || record.command.at(-1) !== PLACEMENT)
    violations.push('the record is not placed where the row declared');
  const mentions = [...plan.comment.matchAll(MENTION)].map(([link]) => link);
  if (plan.dispatch === 'mention') {
    if (mentions.length !== 1) violations.push(`${plan.route.event}: ${mentions.length} mentions on a mention row`);
    else if (mentions[0] !== mentionLine(plan.seat)) violations.push(`${plan.route.event}: the mention is not the resolved seat`);
  } else if (mentions.length) violations.push(`${plan.route.event}: ${mentions.length} mentions on a none row`);
  return violations;
}

test('every row writes the order its dispatch derives, and its starter is its last write', () => {
  const kinds = ['container', 'ticket'];
  for (const kind of kinds) for (const route of table.routes)
    assert.deepEqual(orderViolations(planForRow(route, kind)), [], `${route.event}/${kind} from ${[route.from].flat().join('/')}`);
  // No row targets todo; promoted lands in_progress and keys its dispatch by ticket kind.
  for (const route of table.routes) assert.notEqual(route.to, 'todo', `${route.event}: a row targets todo`);
  const promoted = resolveRow(table, 'backlog', 'promoted');
  assert.equal(promoted.to, 'in_progress');
  assert.deepEqual(promoted.dispatch, { container: 'none', ticket: 'mention' });
  // A container promotion carries no mention, no starter and no bare write.
  const container = planForRow(promoted, 'container');
  assert.equal(container.dispatch, 'none');
  assert.equal(container.starter, null);
  assert.deepEqual([...container.comment.matchAll(MENTION)], []);
  assert.deepEqual(container.writes.map(write => (write.content ? 'comment' : write.command[1])), ['comment', 'status']);
  assert.ok(container.writes.every(write => write.content || write.command.includes('--no-start')));
  // A leaf promotion is one mention-started row: position suppressed, one mention of the planned
  // owner, record last.
  const leaf = planForRow(promoted, 'ticket');
  assert.equal(leaf.dispatch, 'mention');
  assert.equal(leaf.starter, 'record');
  assert.deepEqual(leaf.writes.map(write => (write.content ? 'comment' : write.command[1])), ['status', 'comment']);
  assert.ok(leaf.writes[0].command.includes('--no-start'));
  assert.deepEqual([...leaf.comment.matchAll(MENTION)].map(([link]) => link), [mentionLine(agentSeat('implementer'))]);
  // The negative: a reversed plan is the second order, and `none` rows must not take it either.
  for (const kind of kinds) for (const route of table.routes) {
    const plan = planForRow(route, kind);
    assert.notDeepEqual(orderViolations({ ...plan, writes: [...plan.writes].reverse() }), [], `${route.event}/${kind}: a reversed plan passed`);
  }
  // The third order the pin refuses: a `none` row that writes its position before its record, which
  // is the order the recipe shipped for every row before this change.
  for (const kind of kinds) for (const route of table.routes.filter(item => dispatchFor(item, kind) === 'none')) {
    const plan = planForRow(route, kind);
    const position = plan.writes.at(-1);
    assert.notDeepEqual(orderViolations({ ...plan, writes: [position, ...plan.writes.slice(0, -1)] }), [],
      `${route.event}/${kind}: a none row that writes its position first passed`);
  }
  // One row starts nothing: the container's promotion, whose resolved owner already holds it.
  const silent = kinds.flatMap(kind => table.routes.filter(route => planForRow(route, kind).starter === null)
    .map(route => `${route.event}/${kind}`));
  assert.deepEqual(silent, ['promoted/container']);
});

// The 0.15.1 drill (MIR-772 A2): a status write with no waiting run, a status write while a run is
// running, and a bare assign to a changed seat each start a direct run; a comment mention never
// coalesces into the waiting run; `--unassign --no-start` still refuses; the one redundant write is
// the same-seat assign, which the platform makes a no-op. The rows keep every suppression the
// drill showed needed and drop only that assign.
test('the 0.15.1 drill keeps every suppression and drops only the same-seat assign no-op', () => {
  const context = issue => contextFor(issue);
  const promoted = overrides => planRoute({ table, ticket: ticket({ status: 'backlog', ...overrides }), event: 'promoted', context: context(ticket({ status: 'backlog', ...overrides })) });
  const implementer = agentId('implementer');

  // Same seat leaf promotion: the ticket already holds the resolved owner, so no assign is written;
  // the position stays suppressed and the record's one mention is the starter.
  const same = promoted({ assignee_id: implementer, description: 'Kind: delivery' });
  assert.equal(same.dispatch, 'mention');
  assert.deepEqual(same.writes.map(write => (write.content ? 'comment' : write.command[1])), ['status', 'comment']);
  assert.ok(same.writes[0].command.includes('--no-start'));
  assert.equal([...same.comment.matchAll(MENTION)].length, 1);

  // A container promotion is quiet: no mention, no starter and no bare write.
  const container = promoted({ assignee_id: implementer, description: 'Repo: r\n\n## GOAL\n\nA child programme.\n' });
  assert.equal(container.dispatch, 'none');
  assert.equal(container.starter, null);
  assert.deepEqual(container.writes.map(write => (write.content ? 'comment' : write.command[1])), ['comment', 'status']);
  assert.ok(container.writes.at(-1).command.includes('--no-start'));
  assert.equal([...container.comment.matchAll(MENTION)].length, 0);

  // Changed seat: the assign is written with --no-start, because a bare assign to a different seat
  // started a direct run in the drill.
  const moved = ticket({ status: 'in_progress', assignee_id: implementer });
  const delivered = planRoute({ table, ticket: moved, event: 'delivered', context: context(moved) });
  assert.deepEqual(delivered.writes.find(write => write.command[1] === 'assign').command,
    ['issue', 'assign', moved.id, '--to-id', agentId('reviewer'), '--no-start']);
  assert.deepEqual(delivered.writes.map(write => (write.content ? 'comment' : write.command[1])), ['status', 'assign', 'comment']);

  // Claimed is the mention-started recovery out of todo: same-seat owner, no assign, the position
  // suppressed and written before the record, whose one mention starts the owner from in_progress.
  const claimIssue = ticket({ status: 'todo', assignee_id: implementer });
  const claimed = planRoute({ table, ticket: claimIssue, event: 'claimed', context: context(claimIssue) });
  assert.equal(claimed.starter, 'record');
  assert.deepEqual(claimed.writes.map(write => (write.content ? 'comment' : write.command[1])), ['status', 'comment']);
  assert.ok(claimed.writes[0].command.includes('--no-start'));
  assert.equal([...claimed.comment.matchAll(MENTION)].length, 1);

  // A none row's unassign stays bare: `--unassign --no-start` is still refused on 0.15.1.
  const noneIssue = ticket({ status: 'in_review', assignee_id: agentId('reviewer') });
  const none = planRoute({ table, ticket: noneIssue, event: 'pass-nopr', context: context(noneIssue) });
  assert.deepEqual(none.writes.find(write => write.command[1] === 'assign').command, ['issue', 'assign', noneIssue.id, '--unassign']);
  assert.deepEqual(none.writes.find(write => write.command[1] === 'status').command, ['issue', 'status', noneIssue.id, 'done']);
});

test('a ticket set to todo is recovered by claimed in one call and starts its owner', () => {
  const issue = ticket({ status: 'todo', assignee_id: agentId('implementer') });
  const double = platformDouble({ issue });
  const plan = executeRoute({ runner: double.runner, workspace: 'w', ticket: issue.id, event: 'claimed' });
  assert.equal(plan.status, 'in_progress');
  assert.equal(double.state.issue.status, 'in_progress');
  assert.equal(double.state.issue.assignee_id, agentId('implementer'));
  assert.deepEqual(double.writes().map(([, action, sub]) => (sub === 'add' ? 'comment add' : action)), ['status', 'comment add']);
  const post = double.state.comments.at(-1).content;
  const parsedPost = parseRecord(post, table);
  assert.equal(parsedPost.to, 'in_progress');
  assert.deepEqual(parsedPost.mention, { kind: 'agent', label: 'implementer', id: agentId('implementer') });
  assert.deepEqual([...post.matchAll(MENTION)].map(([link]) => link), [mentionLine(agentSeat('implementer'))]);
});

test('every row plans its handoff prose first and refuses a mention or a position before it', () => {
  const prose = 'The change is ready for the next seat.';
  for (const kind of ['container', 'ticket']) for (const route of table.routes) {
    const plan = planForRow(route, kind, { prose });
    assert.doesNotThrow(() => assertPlanOrder(plan));
    assert.equal(plan.writes[0].prose, prose, `${route.event}/${kind}: prose is not first`);
    assert.ok(plan.writes[0].command.includes('--parent'), `${route.event}/${kind}: prose is not placed`);
    const positionIndex = plan.writes.findIndex(write => write.command[1] === 'status');
    const commentIndexes = plan.writes.map((write, index) => (write.command[1] === 'comment' && write.command[2] === 'add' ? index : -1))
      .filter(index => index >= 0);
    assert.ok(positionIndex > 0, `${route.event}/${kind}: prose does not precede the position`);
    if (plan.dispatch === 'mention') {
      assert.ok(plan.writes.at(-1).content !== undefined, `${route.event}/${kind}: the record is not last`);
      assert.ok(positionIndex < plan.writes.length - 1, `${route.event}/${kind}: the position follows the record`);
    } else {
      assert.equal(positionIndex, plan.writes.length - 1, `${route.event}/${kind}: the position is not last`);
      assert.ok(commentIndexes.every(index => index < positionIndex), `${route.event}/${kind}: a comment follows the position`);
    }
  }
  const issue = ticket({ status: 'in_review', assignee_id: agentId('reviewer') });
  assert.throws(() => planRoute({ table, ticket: issue, event: 'pass-nopr',
    prose: `Ping [@implementer](mention://agent/${agentId('implementer')}).`, context: contextFor(issue) }),
  /handoff prose carries a mention/);
  const normal = planForRow(resolveRow(table, 'in_progress', 'delivered'), 'ticket', { prose });
  const moved = { ...normal, writes: [normal.writes[1], normal.writes[0], ...normal.writes.slice(2)] };
  assert.throws(() => assertPlanOrder(moved), /prose.*first|position before its prose/);
  assert.throws(() => assertPlanOrder({ writes: [normal.writes.at(-1), normal.writes[1]] }),
    /status write after a comment carrying a mention/);
  // The applied plan writes the prose first, then the row's record and position.
  const double = platformDouble({ issue });
  const applied = executeRoute({ runner: double.runner, workspace: 'w', ticket: issue.id, event: 'pass-nopr', prose });
  assert.equal(applied.prose, prose);
  assert.deepEqual(double.writes().map(([, action, sub]) => (sub === 'add' ? 'comment add' : action)),
    ['comment add', 'comment add', 'assign', 'status']);
  assert.equal(double.state.comments[0].content.trim(), prose);
  assert.equal(double.state.comments[1].content, applied.comment);
  assert.equal(parseRecord(double.state.comments[1].content, table).mention, null);
  const refused = platformDouble({ issue });
  assert.throws(() => executeRoute({ runner: refused.runner, workspace: 'w', ticket: issue.id, event: 'pass-nopr',
    prose: `See [@reviewer](mention://agent/${agentId('reviewer')}).` }), /handoff prose carries a mention/);
  assert.deepEqual(refused.writes(), [], 'a refused prose file made a write');
});

test('a two-row plan, a status after a mention and a duplicate-ticket plan set are refused', () => {
  const leaf = planForRow(resolveRow(table, 'backlog', 'promoted'), 'ticket');
  const delivered = planForRow(resolveRow(table, 'in_progress', 'delivered'), 'ticket');
  assert.throws(() => assertPlanOrder({ writes: [leaf.writes[1], leaf.writes[0]] }),
    /status write after a comment carrying a mention/);
  assert.throws(() => assertPlanOrder({ writes: [...leaf.writes, ...delivered.writes] }), /one row to one ticket/);
  const child = ticket({ id: id(970), identifier: 'MIR-97', status: 'backlog', description: 'Kind: delivery' });
  const context = { agents, human, humanName, records: [] };
  assert.throws(() => planPromotion({ table, context,
    children: { stages: [{ stage: 2, issues: [child, { ...child, identifier: 'MIR-97' }] }] } }),
  /two plans for MIR-97 in one plan set/);
  const epic = ticket({ id: id(971), identifier: 'MIR-98', status: 'in_progress', assignee_id: null, description: 'Repo: r' });
  const duplicate = platformDouble({ issue: epic, children: { stages: [{ stage: 2, issues: [child, { ...child }] }] } });
  assert.throws(() => executeClose({ runner: duplicate.runner, workspace: id(1), epic: epic.identifier, task: null }),
    /two plans for MIR-97 in one plan set/);
  assert.deepEqual(duplicate.writes(), [], 'a refused duplicate plan made a write');
});

test('a second row from the same run is refused before the first write, naming the record it read', () => {
  const task = id(960);
  const recordTime = '2026-12-15T10:05:00Z';
  const provenance = { event: 'delivered', from: { status: 'in_progress', role: 'implementer' }, to: 'in_review', mention: mentionLine(agentSeat('reviewer')) };
  const issue = ticket({ status: 'in_review', assignee_id: agentId('reviewer') });
  const runs = [{ id: task, kind: 'assignment', started_at: '2026-12-15T10:00:00Z', completed_at: '2026-12-15T10:10:00Z' }];
  const double = platformDouble({ issue, comments: [comment(`${line(provenance)}\n`, recordTime)], runs });
  assert.throws(() => executeRoute({ runner: double.runner, workspace: 'w', ticket: issue.id, event: 'changes',
    evidence: ['P2 — a finding.'], task }), /already routed this ticket.*delivered.*2026-12-15T10:05:00Z/);
  assert.deepEqual(double.writes(), [], 'a refused second row made a write');
  // A record outside the run's window is not this run's row, so the plan proceeds.
  const outside = platformDouble({ issue, comments: [comment(`${line(provenance)}\n`, '2026-12-15T09:59:00Z')], runs });
  assert.equal(executeRoute({ runner: outside.runner, workspace: 'w', ticket: issue.id, event: 'changes',
    evidence: ['P2 — a finding.'], task }).status, 'in_progress');
  assert.notDeepEqual(outside.writes(), []);
  // The same window refuses a promotion of a child whose ticket this run already routed.
  const child = ticket({ id: id(961), identifier: 'MIR-96', status: 'backlog', description: 'Kind: delivery', assignee_id: agentId('implementer') });
  const childPrior = comment(`${line({ event: 'promoted', from: { status: 'backlog', role: 'implementer' }, to: 'in_progress', mention: mentionLine(agentSeat('implementer')) })}\n`, recordTime);
  assert.throws(() => planPromotion({ table, children: { stages: [{ stage: 2, issues: [child] }] },
    context: { agents, human, humanName, records: [] },
    run: { id: task, kind: 'assignment', started_at: '2026-12-15T10:00:00Z', completed_at: '2026-12-15T10:10:00Z' },
    recordsFor: item => (item.id === child.id ? recordHistory([childPrior], table) : []) }),
  /already routed this ticket.*promoted.*2026-12-15T10:05:00Z/);
  // The comment that started a comment-started run is its trigger, never a row the run wrote,
  // even when its second-precision timestamp sits at the run's start.
  const triggerId = id(962);
  const triggerIssue = ticket({ status: 'in_progress' });
  const triggerRecord = { ...comment(`${line({ event: 'promoted', from: { status: 'backlog', role: 'implementer' }, to: 'in_progress', mention: mentionLine(agentSeat('implementer')) })}\n`, '2026-12-15T10:00:00Z'), id: triggerId };
  const allowed = planRoute({ table, ticket: triggerIssue, event: 'delivered',
    run: { id: task, kind: 'comment', trigger: triggerId, ticket: triggerIssue.id,
      started_at: '2026-12-15T10:00:00Z', completed_at: null },
    context: contextFor(triggerIssue, recordHistory([triggerRecord], table)) });
  assert.equal(allowed.status, 'in_review');
});

// `no_agent_route` is a diagnostic on the response and stderr only (0.15.1, #12671): a member
// mention and a `none` row deliberately trigger no agent, so the response flag changes neither write
// nor position and is not read as a failed route. The guard's scope stays the comment-started run.
test('no_agent_route is a diagnostic only on a member mention and a none row', () => {
  const memberIssue = ticket({ status: 'in_review', assignee_id: agentId('reviewer') });
  const memberDouble = platformDouble({ issue: memberIssue, noAgentRoute: true });
  const pass = executeRoute({ runner: memberDouble.runner, workspace: 'w', ticket: memberDouble.state.issue.id, event: 'pass' });
  assert.equal(pass.status, 'in_review');
  assert.equal(memberDouble.state.issue.assignee_id, seats().human);
  assert.equal(memberDouble.state.comments.length, 1);
  assert.equal(parseRecord(memberDouble.state.comments.at(-1).content, table).mention.kind, 'member');
  assert.deepEqual(memberDouble.writes().map(call => call[1]).sort(), ['assign', 'comment', 'status']);

  const noneIssue = ticket({ status: 'in_review', assignee_id: seats().human, assignee_type: 'member' });
  const noneDouble = platformDouble({ issue: noneIssue, noAgentRoute: true });
  const nopr = executeRoute({ runner: noneDouble.runner, workspace: 'w', ticket: noneDouble.state.issue.id, event: 'pass-nopr' });
  assert.equal(nopr.status, 'done');
  assert.equal(noneDouble.state.issue.status, 'done');
  assert.equal(noneDouble.state.issue.assignee_id, null);
  assert.equal(noneDouble.state.comments.length, 1);
  assert.deepEqual(parseRecord(noneDouble.state.comments.at(-1).content, table).mention, null);
  assert.deepEqual(noneDouble.writes().map(call => call[1]).sort(), ['assign', 'comment', 'status']);
});

// One comment per event (D2): every row's plan carries exactly one write with content — the record
// line, with its note below it — and `routes/comment.md` carries exactly two slots, `record` and
// `note`. A plan that grows a second comment write and a template that grows a third slot both fail,
// because a second comment is the same transition written twice and a third slot is a place to put
// it. A verdict, a finding and an answer are one comment each and are not what the rule counts.
const COMMENT_SLOTS = ['note', 'record'];
const commentTemplate = () => readFileSync(join(ROOT, 'routes/comment.md'), 'utf8');

/** The row's comment writes and the template's slots, as violations so a mutation drives the same
 *  check the rows' own assertions read. */
function singleCommentViolations(plan, template = commentTemplate()) {
  const violations = [];
  const writes = plan.writes.filter(write => write.content);
  if (writes.length !== 1) violations.push(`${plan.route.event}: the plan carries ${writes.length} comment writes`);
  const slots = [...new Set([...template.matchAll(/\{\{([^{}]+)\}\}/g)].map(([, slot]) => slot.trim()))].sort();
  if (slots.join() !== COMMENT_SLOTS.join()) violations.push(`routes/comment.md's slots are ${slots.join(', ')}, not ${COMMENT_SLOTS.join(', ')}`);
  return violations;
}

test('one comment per event: each row writes one comment, and the template has two slots', () => {
  for (const route of table.routes)
    assert.deepEqual(singleCommentViolations(planForRow(route)), [], `${route.event} from ${[route.from].flat().join('/')}`);
  // The negative: a plan carrying a second comment write is the transition stated twice.
  const plan = planForRow(table.routes.find(route => route.dispatch === 'mention'));
  const record = plan.writes.at(-1);
  assert.ok(record.content, 'the mention row does not end on its record');
  assert.notDeepEqual(singleCommentViolations({ ...plan, writes: [...plan.writes, { command: record.command, content: record.content }] }), []);
  // And the template's third slot: the placeholder set is the rule, not the count of what renders.
  assert.notDeepEqual(singleCommentViolations(plan, `${commentTemplate()}\n{{aside}}\n`), []);
  assert.notDeepEqual(singleCommentViolations(plan, commentTemplate().replace('{{note}}', '{{note}} {{summary}}')), []);
});

test('the recipe resolves the row from the live status and applies it with suppressed writes', () => {
  const issue = ticket({ status: 'in_progress', description: 'repo: miran248/multica-workspace\nkind: delivery\n\n## GOAL\n\nLand the table.\n' });
  const double = platformDouble({ issue });
  const plan = executeRoute({ runner: double.runner, workspace: 'w', ticket: issue.id, event: 'delivered' });
  assert.equal(plan.status, 'in_review');
  assert.equal(double.state.issue.status, 'in_review');
  assert.equal(double.state.issue.assignee_id, agentId('reviewer'));
  // The order is the table-driven pin's; this one holds that the row makes exactly these writes.
  assert.deepEqual(double.writes().map(([, action, sub]) => (sub === 'add' ? 'comment add' : action)).sort(),
    ['assign', 'comment add', 'status']);
  for (const write of double.writes().filter(([, action]) => ['status', 'assign'].includes(action)))
    assert.ok(write.includes('--no-start'), write.join(' '));
  const posted = double.state.comments.at(-1).content;
  assert.deepEqual(parseRecord(posted, table).from, { status: 'in_progress', role: 'implementer' });
  assert.match(posted, /\[@reviewer\]\(mention:\/\/agent\//);

  // --dry-run prints the writes and the bytes and makes none.
  const dry = platformDouble({ issue: ticket({ status: 'in_progress' }) });
  const dryPlan = executeRoute({ runner: dry.runner, workspace: 'w', ticket: ticket({ status: 'in_progress' }).id, event: 'delivered', dryRun: true });
  assert.deepEqual(dry.writes(), []);
  assert.equal(dry.state.issue.status, 'in_progress');
  // The dry run's stdout is the record it would post and every write it would make; it renders no
  // ticket body, because a legacy ticket's own body is not this row's to rewrite.
  const printed = planText(dryPlan);
  assert.match(printed, /^template routes\/comment\.md$/m);
  assert.doesNotMatch(printed, /routes\/issue\.md/);
  assert.match(printed, /write: multica issue status .* --no-start/);
  assert.match(printed, /write: multica issue assign .* --no-start/);
  assert.match(printed, /write: multica issue comment add .* --content-file -/);
  assert.ok(printed.includes(dryPlan.comment.trimEnd()));
  // A pair with no row is refused with the events that status accepts.
  assert.throws(() => resolveRow(table, 'done', 'delivered'), /done accepts no event/);
  assert.throws(() => resolveRow(table, 'in_review', 'claimed'), /in_review accepts/);

  // The row's declared property operation: `stuck` refuses without a reason and `cleared`
  // refuses one, and a row with no operation takes no `--hold`.
  const blocked = ticket({ status: 'blocked', assignee_id: agentId('planner') });
  const stuck = ticket({ status: 'todo' });
  assert.throws(() => planRoute({ table, ticket: stuck, event: 'stuck', context: contextFor(stuck) }), /sets hold-reason; pass --hold/);
  const blockedHistory = parsed({ event: 'stuck', from: { status: 'todo', role: 'implementer' }, to: 'blocked', mention: mentionLine(agentSeat('planner')) });
  assert.throws(() => planRoute({ table, ticket: blocked, event: 'cleared', hold: 'external', context: contextFor(blocked, blockedHistory) }),
    /takes no --hold/);
  assert.throws(() => planRoute({ table, ticket: ticket({ status: 'in_progress' }), event: 'delivered', hold: 'external', context: contextFor(ticket({ status: 'in_progress' })) }),
    /takes no --hold/);
  const held = planRoute({ table, ticket: stuck, event: 'stuck', hold: 'external', context: contextFor(stuck) });
  assert.deepEqual(held.property, { name: 'hold-reason', op: 'set', value: 'external' });
  assert.deepEqual(held.writes.find(write => write.command[1] === 'property').command,
    ['issue', 'property', 'set', stuck.id, '--name', 'hold-reason', '--value', 'external']);
  const cleared = planRoute({ table, ticket: blocked, event: 'cleared', context: contextFor(blocked, blockedHistory) });
  assert.deepEqual(cleared.property, { name: 'hold-reason', op: 'clear' });
  assert.equal(cleared.status, 'todo');
  // The options are the catalogue's declaration: the four the property declares, and a value it
  // does not list is refused before the status is written.
  assert.deepEqual(holdReasonOptions(), ['needs-info', 'needs-decision', 'external', 'host-unreachable']);
  assert.throws(() => executeRoute({ runner: platformDouble({ issue: stuck }).runner, workspace: 'w', ticket: stuck.id, event: 'stuck', hold: 'bogus' }),
    /bogus is not one of its options/);
  const declared = { propertyOptions: ['needs-info', 'needs-decision', 'external', 'host-unreachable'] };
  assert.doesNotThrow(() => planRoute({ table, ticket: stuck, event: 'stuck', hold: 'external', context: contextFor(stuck) }, declared));
  const late = platformDouble({ issue: stuck });
  assert.throws(() => executeRoute({ runner: late.runner, workspace: 'w', ticket: stuck.id, event: 'stuck', hold: 'bogus', settings: declared }),
    /bogus is not one of its options/);
  assert.deepEqual(late.writes(), []);
});

// The record is the starter, so a row that cannot place it has handed off nothing: the placement is
// the row's declared input, and the record carries it. The plan-time refusals — a blank placement, a
// comment-started run that cannot name its trigger — cost nothing, while a platform refusal of the
// record arrives after the first write and is the residual ADR-0006 states.
test('a row places its record under the declared comment', () => {
  const trigger = id(904);
  const issue = ticket({ status: 'in_progress' });
  const plan = planRoute({ table, ticket: issue, event: 'delivered', parent: trigger, context: contextFor(issue) });
  assert.equal(plan.parent, trigger);
  assert.deepEqual(plan.writes.map(write => write.command[1]).sort(), ['assign', 'comment', 'status']);
  const record = plan.writes.find(write => write.command[1] === 'comment');
  assert.deepEqual(record.command,
    ['issue', 'comment', 'add', issue.id, '--content-file', RECORD, '--parent', trigger]);
  // The reply is the same record: one mention of the row's own seat, on its first line.
  assert.deepEqual([...plan.comment.matchAll(MENTION)].map(([link]) => link), [mentionLine(agentSeat('reviewer'))]);
  assert.ok(plan.comment.split('\n')[0].endsWith(plan.comment.match(MENTION)[0]));
  // The dry run states the placement it would use, and a row with no declared parent states the
  // top-level one it would otherwise make.
  assert.ok(planText(plan).includes(`placement: reply under ${trigger}`), 'the dry run does not print the placement');
  const topLevel = planRoute({ table, ticket: ticket({ status: 'in_progress' }), event: 'delivered', context: contextFor(ticket({ status: 'in_progress' })) });
  assert.equal(topLevel.parent, null);
  assert.match(planText(topLevel), /^placement: top-level comment$/m);
  // A declared parent that names nothing is refused before any write: a blank placement is the
  // top-level comment the declaration exists to replace.
  assert.throws(() => planRoute({ table, ticket: issue, event: 'delivered', parent: '  ', context: contextFor(issue) }),
    /--parent names no comment/);

  // The platform's own refusal, driven by the double: a comment-triggered run that declares no
  // parent is refused when the record is written, after the position and the role have landed.
  const refused = platformDouble({ issue: ticket({ status: 'in_progress' }), commentTriggered: true });
  assert.throws(() => executeRoute({ runner: refused.runner, workspace: 'w', ticket: refused.state.issue.id, event: 'delivered' }),
    /comment-triggered tasks cannot create top-level comments/);
  assert.deepEqual(refused.writes().map(([, action, sub]) => (sub === 'add' ? 'comment add' : action)),
    ['status', 'assign', 'comment add']);
  assert.deepEqual(refused.state.comments, [], 'the refused record was posted anyway');
  assert.equal(refused.state.issue.status, 'in_review');
  assert.equal(refused.state.issue.assignee_id, agentId('reviewer'));

  const applied = platformDouble({ issue: ticket({ status: 'in_progress' }), commentTriggered: true });
  executeRoute({ runner: applied.runner, workspace: 'w', ticket: applied.state.issue.id, event: 'delivered', parent: trigger });
  assert.deepEqual(applied.writes().map(([, action, sub]) => (sub === 'add' ? 'comment add' : action)).sort(),
    ['assign', 'comment add', 'status']);
  assert.equal(applied.state.issue.status, 'in_review');
  assert.equal(applied.state.issue.assignee_id, agentId('reviewer'));
  assert.equal(parseRecord(applied.state.comments.at(-1).content, table).to, 'in_review');
});

// The run itself is a read: a comment-started run cannot post a top-level comment (#5383, open; PR
// #5627 closed unmerged on 0.14.3), so the comment that started the run is the placement when none
// is declared, an explicit one is never overridden, and a run that cannot name its trigger is
// refused before a single write. The placement is the only wall: the position and the role land.
test('a comment-started run replies under its trigger and writes the row it computed', () => {
  const trigger = id(904);
  const task = id(950);
  const started = [{ id: task, kind: 'comment', trigger_comment_id: trigger }];
  const issue = ticket({ status: 'in_progress' });

  // No placement declared: the run's own trigger is where the record goes, and the row completes in
  // one call — the position, the role and the record, all of which land.
  const applied = platformDouble({ issue, commentTriggered: true, runs: started });
  const plan = executeRoute({ runner: applied.runner, workspace: 'w', ticket: applied.state.issue.id, event: 'delivered', task });
  assert.equal(plan.parent, trigger);
  assert.ok(planText(plan).includes(`placement: reply under ${trigger}`), 'the dry run does not print the placement');
  assert.deepEqual(applied.writes().map(([, action, sub]) => (sub === 'add' ? 'comment add' : action)).sort(),
    ['assign', 'comment add', 'status']);
  assert.equal(applied.state.comments.at(-1).parent_id, trigger);
  assert.equal(applied.state.issue.status, 'in_review');
  assert.equal(applied.state.issue.assignee_id, agentId('reviewer'));

  // An explicit placement is never overridden by the run's trigger, and a blank one stays refused.
  assert.equal(planRoute({ table, ticket: issue, event: 'delivered', parent: id(905), run: { kind: 'comment', trigger }, context: contextFor(issue) }).parent, id(905));
  assert.throws(() => planRoute({ table, ticket: issue, event: 'delivered', parent: ' ', run: { kind: 'comment', trigger }, context: contextFor(issue) }),
    /--parent names no comment/);

  // A comment-started run whose trigger the platform does not name is refused before any write: the
  // refusal names the placement rather than half-applying the row.
  const unnamed = platformDouble({ issue, commentTriggered: true, runs: [{ id: task, kind: 'comment', trigger_comment_id: null }] });
  assert.throws(() => executeRoute({ runner: unnamed.runner, workspace: 'w', ticket: unnamed.state.issue.id, event: 'delivered', task }),
    /comment-started run cannot post a top-level comment/);
  assert.deepEqual(unnamed.writes(), [], 'the refusal wrote before it refused');

  // A run a mention or an assignment started is not comment-started: its record is top-level.
  const assigned = platformDouble({ issue, runs: [{ id: task, kind: 'assignment', trigger_comment_id: null }] });
  executeRoute({ runner: assigned.runner, workspace: 'w', ticket: assigned.state.issue.id, event: 'delivered', task });
  assert.equal(assigned.state.comments.at(-1).parent_id, null);
});

// The placement is the plan's ticket's fact, never the run's alone (D3): a comment lives on one
// ticket, so an epic-level run woken by a comment places each child's record top-level on that
// child, where the seat the record wakes reads it — while the same run writing a row on the ticket
// it was started on still replies under its trigger. A declared `--parent` stays the input both read.
test('the placement follows the plan\'s ticket, and the run\'s own row still replies under its trigger', () => {
  const trigger = id(904);
  const epic = ticket({ id: id(510), identifier: 'MIR-20', status: 'in_progress' });
  const child = ticket({ id: id(511), identifier: 'MIR-21', status: 'backlog', description: 'Kind: delivery' });
  const run = { id: id(950), kind: 'comment', trigger, ticket: epic.id };

  // The child's row cannot reply under the epic's comment: it is top-level on the child.
  const promoted = planRoute({ table, ticket: child, event: 'promoted', run, context: contextFor(child) });
  assert.equal(promoted.parent, null);
  assert.ok(!promoted.writes.at(-1).command.includes('--parent'));
  assert.match(planText(promoted), /^placement: top-level comment$/m);

  // The same run writing a row on the ticket it was started on replies under its trigger.
  const own = planRoute({ table, ticket: epic, event: 'delivered', run, context: contextFor(epic) });
  assert.equal(own.parent, trigger);
  assert.equal(own.writes.at(-1).command.at(-2), '--parent');
  assert.equal(own.writes.at(-1).command.at(-1), trigger);

  // An explicit declaration is the input on either ticket, and the ticket's fact decides only the
  // inferred placement: a run the platform cannot tie to a ticket infers none.
  assert.equal(planRoute({ table, ticket: child, event: 'promoted', parent: id(905), run, context: contextFor(child) }).parent, id(905));
  assert.equal(planRoute({ table, ticket: epic, event: 'delivered', run: { ...run, ticket: undefined }, context: contextFor(epic) }).parent, null);
});

// A row that sends the ticket back to its author carries the finding it wakes that seat with: `fail`
// and `changes` are the table's `author` rows, and the evidence is posted below the line so the run
// the mention starts reads it. A hand-off nobody reworks takes no finding.
test('a row that sends the ticket back to its author carries the finding', () => {
  const delivered = { event: 'delivered', from: { status: 'in_progress', role: 'implementer' }, to: 'in_review', mention: mentionLine(agentSeat('reviewer')) };
  const issue = ticket({ status: 'in_review', assignee_id: agentId('reviewer') });
  const finding = 'P2 — scripts/route.js:44: the number is stripped; a version loses its digit; require the separator.';
  const many = count => Array.from({ length: count }, () => 'word').join(' ');

  // Both send-back rows refuse an empty finding, before any write.
  for (const event of ['fail', 'changes']) {
    assert.throws(() => planRoute({ table, ticket: issue, event, context: contextFor(issue, parsed(delivered)) }), /pass --evidence/);
    const empty = platformDouble({ issue, comments: [record(delivered)] });
    assert.throws(() => executeRoute({ runner: empty.runner, workspace: 'w', ticket: empty.state.issue.id, event }), /pass --evidence/);
    assert.deepEqual(empty.writes(), [], `${event} wrote before it refused`);
  }
  // The finding is the prose below the line, and the row then writes the pair it computed.
  const withFinding = platformDouble({ issue, comments: [record(delivered)] });
  const plan = executeRoute({ runner: withFinding.runner, workspace: 'w', ticket: withFinding.state.issue.id, event: 'fail', evidence: [finding] });
  assert.deepEqual(plan.evidence, [finding]);
  const [first, , bullet] = plan.comment.split('\n');
  assert.match(first, /^\*\*fail\*\* · `in_review\/reviewer` → `in_progress` · /);
  assert.equal(bullet, `- ${finding}`);
  assert.deepEqual(withFinding.writes().map(([, action, sub]) => (sub === 'add' ? 'comment add' : action)).sort(),
    ['assign', 'comment add', 'status']);
  assert.equal(withFinding.state.issue.status, 'in_progress');
  assert.equal(withFinding.state.issue.assignee_id, agentId('implementer'));
  // A hand-off nobody reworks takes no finding, and the evidence is refused before any write.
  const handoff = platformDouble({ issue });
  assert.throws(() => executeRoute({ runner: handoff.runner, workspace: 'w', ticket: handoff.state.issue.id, event: 'pass', evidence: [finding] }),
    /takes no --evidence/);
  assert.deepEqual(handoff.writes(), []);
  // The evidence obeys the record's one prose budget.
  assert.throws(() => planRoute({ table, ticket: issue, event: 'fail', evidence: [many(budgets.note_words + 1)], context: contextFor(issue, parsed(delivered)) }),
    /evidence bullet/);
});

// The row reads the ticket's revision before it posts: a plan a second run computed from the same
// snapshot is refused with nothing written, so one transition cannot fire two records and two runs.
test('a plan the board has moved past is refused before the first write', () => {
  const snapshot = ticket({ status: 'in_progress', revision: 3 });
  const plan = planRoute({ table, ticket: snapshot, event: 'delivered', context: contextFor(snapshot) });
  assert.equal(plan.revision, 3);
  assert.equal(plan.ticket, snapshot.id);
  // The board moves between the plan's read and its post: the guard refuses, and no write is made.
  const moved = platformDouble({ issue: { ...snapshot } });
  moved.state.issue.revision = 4;
  assert.throws(() => applyPlan(plan, { runner: moved.runner, workspace: 'w', root: ROOT }), /revision 3 → 4/);
  assert.deepEqual(moved.writes(), [], 'a refused plan made a write');
  // A ticket that carries no revision is refused rather than compared with nothing.
  const anonymous = ticket({ status: 'in_progress', revision: undefined });
  assert.throws(() => applyPlan(planRoute({ table, ticket: anonymous, event: 'delivered', context: contextFor(anonymous) }),
    { runner: platformDouble({ issue: ticket() }).runner, workspace: 'w', root: ROOT }), /carries no revision/);
  // The board's current row applies: the same plan, at the revision it read.
  const current = platformDouble({ issue: { ...snapshot } });
  applyPlan(planRoute({ table, ticket: snapshot, event: 'delivered', context: contextFor(snapshot) }), { runner: current.runner, workspace: 'w', root: ROOT });
  assert.deepEqual(current.writes().map(([, action, sub]) => (sub === 'add' ? 'comment add' : action)).sort(), ['assign', 'comment add', 'status']);
});

test('the audit reports one line per drift and writes nothing', () => {
  // A live body is the writer's shape: the four sections, their budgets and the two field lines.
  const valid = renderIssue({ repository: 'miran248/multica-workspace', kind: 'delivery', goal: 'A goal.',
    acceptance: ['A criterion.'], traps: [], non_goals: ['No scope.'] });
  // Every ticket of the converged board is armed: an idle ticket is a line of its own.
  const wired = { kind: 'event', mode: 'once', enabled: true, condition: { type: 'other_issue', value: 'a-ticket' } };
  const armed = (...ids) => Object.fromEntries(ids.map(identifier => [identifier, [wired]]));
  const converged = {
    workflow: 'Factory',
    steps: table.statuses.map(status => ({ status_key: status, handler: { type: 'none' } })),
    labels: Object.values(catalogue.labels).map(label => label.name),
    properties: [{ id: 'prop-1', name: 'hold-reason', type: 'select', config: { options: [
      { id: 'option-1', name: 'needs-info', color: '#6b7280' }, { id: 'option-2', name: 'needs-decision', color: '#6b7280' },
      { id: 'option-3', name: 'external', color: '#6b7280' }, { id: 'option-4', name: 'host-unreachable', color: '#6b7280' },
    ] } }],
    issues: [{ id: 'MIR-1', identifier: 'MIR-1', status: 'in_progress', properties: {}, description: valid }],
    wakes: armed('MIR-1'),
  };
  assert.deepEqual(drift({ table, catalog: catalogue, live: converged }), []);
  assert.deepEqual(drift({ table, catalog: catalogue, live: {
    ...converged, steps: converged.steps.map(step => (step.status_key === 'todo' ? { ...step, handler: { type: 'agent', id: id(7) } } : step)),
  } }), ['Factory todo: handler none ≠ agent']);
  assert.deepEqual(drift({ table, catalog: catalogue, live: {
    ...converged, labels: converged.labels.filter(name => name !== 'bug'),
  } }), ['labels: bug ≠ absent']);
  assert.deepEqual(drift({ table, catalog: catalogue, live: {
    ...converged, properties: [],
  } }), ['property hold-reason: declared ≠ absent']);
  assert.deepEqual(drift({ table, catalog: catalogue, live: {
    ...converged, issues: [{ id: 'MIR-9', identifier: 'MIR-9', status: 'epic_progress', description: valid }], wakes: armed('MIR-9'),
  } }), ['MIR-9: one of the seven positions ≠ epic_progress']);
  // The body lint is the creator's own parser, so a live body that predates it is a line by key.
  assert.deepEqual(drift({ table, catalog: catalogue, live: {
    ...converged, issues: [{ id: 'MIR-8', identifier: 'MIR-8', status: 'in_progress', properties: {}, description: valid.replace('## TRAPS\n\n- none known\n\n', '') }], wakes: armed('MIR-8'),
  } }).map(line => line.replace(/ ≠ .*/, ' ≠ <fact>')), ['MIR-8: body lint ≠ <fact>']);

  // The blocked reason: once the catalogue declares the property, its options must match the live
  // declaration, a blocked ticket must carry it and no other ticket may. The property is the seats
  // stage's carrier, so that half of the report is driven here by a declaration it will write.
  const declared = { ...catalogue, properties: { 'hold-reason': { options: ['needs-info', 'needs-decision', 'external', 'host-unreachable'] } } };
  assert.deepEqual(drift({ table, catalog: declared, live: converged }), []);
  assert.deepEqual(drift({ table, catalog: declared, live: {
    ...converged, properties: [{ ...converged.properties[0], config: { options: [{ id: 'option-1', name: 'needs-info', color: '#6b7280' }] } }],
  } }), ['property hold-reason: needs-info, needs-decision, external, host-unreachable ≠ needs-info']);
  // A definition whose `config.options` is missing reads as no options — the drift the platform's
  // real shape made invisible — rather than as a converged property.
  assert.deepEqual(drift({ table, catalog: declared, live: {
    ...converged, properties: [{ id: 'prop-1', name: 'hold-reason', type: 'select' }],
  } }), ['property hold-reason: needs-info, needs-decision, external, host-unreachable ≠ ']);
  const blocked = status => ({ id: 'MIR-2', identifier: 'MIR-2', status, properties: {}, description: valid });
  assert.deepEqual(drift({ table, catalog: declared, live: { ...converged, issues: [blocked('blocked')], wakes: armed('MIR-2') } }),
    ['MIR-2: hold-reason set ≠ unset']);
  assert.deepEqual(drift({ table, catalog: declared, live: {
    ...converged, issues: [{ id: 'MIR-3', identifier: 'MIR-3', status: 'in_progress', properties: { 'prop-1': 'option-1' }, description: valid }], wakes: armed('MIR-3'),
  } }), ['MIR-3: hold-reason unset ≠ set']);
  // A blocked ticket that carries the reason, named through the definition's id, is clean.
  assert.deepEqual(drift({ table, catalog: declared, live: {
    ...converged, issues: [{ id: 'MIR-4', identifier: 'MIR-4', status: 'blocked', properties: { 'prop-1': 'option-1' }, description: valid }], wakes: armed('MIR-4'),
  } }), []);
  // A ticket left at `todo` is one line naming the `claimed` recovery row, whatever rules it
  // carries; a container in `todo` gets the same line, and a closed ticket is history.
  const todo = { id: 'MIR-5', identifier: 'MIR-5', status: 'todo', properties: {}, description: valid };
  assert.deepEqual(drift({ table, catalog: declared, live: {
    ...converged, issues: [todo], wakes: armed('MIR-5'),
  } }), ['MIR-5: the claimed recovery row ≠ none (still todo)']);
  const containerTodo = { ...todo, id: 'MIR-6', identifier: 'MIR-6', description: '## WHAT\n\nA container.\n' };
  assert.deepEqual(drift({ table, catalog: declared, live: {
    ...converged, issues: [containerTodo], wakes: armed('MIR-6'),
  } }), ['MIR-6: the claimed recovery row ≠ none (still todo)']);
  assert.deepEqual(drift({ table, catalog: declared, live: {
    ...converged, issues: [{ ...todo, status: 'done' }], wakes: {},
  } }), []);
});

test('the routing carriers cite the table and recipes, and the retirements point at the spec', () => {
  const carriers = [
    'docs/factory.md', 'GLOSSARY.md', 'shared/instructions.md',
    'roles/general.md', 'roles/implementer.md', 'roles/planner.md', 'roles/release.md', 'roles/reviewer.md',
    'skills/epic/SKILL.md', 'skills/to-tickets/SKILL.md', 'skills/code-review/SKILL.md', 'skills/pr/SKILL.md',
  ];
  for (const path of carriers) {
    const text = readAsset(path);
    assert.ok(text.includes('routes/table.json'), `${path}: does not cite routes/table.json`);
  }
  const calls = {
    'docs/factory.md': ['just route', 'just promote', 'just close', 'just guard', 'just kickoff'],
    'GLOSSARY.md': ['just route', 'just promote', 'just close', 'just guard', 'just kickoff'],
    'shared/instructions.md': ['just route', 'just promote', 'just close', 'just guard', 'just kickoff'],
    'roles/planner.md': ['just route', 'just promote', 'just close', 'just guard', 'just kickoff'],
    'skills/epic/SKILL.md': ['just kickoff', 'just route'],
    'skills/to-tickets/SKILL.md': ['just promote', 'just kickoff'],
    'skills/code-review/SKILL.md': ['just route'],
    'skills/pr/SKILL.md': ['just route'],
  };
  for (const [path, expected] of Object.entries(calls))
    for (const call of expected) assert.ok(readAsset(path).includes(`\`${call}`), `${path}: does not cite ${call}`);
  // The declared retirements for this contract name the spec as their replacement and exist.
  const declared = loadDeclared(ROOT);
  assert.deepEqual(catalogueDrift({ declared, root: ROOT }), [], 'a live carrier re-adds a retired term');
  for (const id of ['promoted-lands-todo', 'claimed-starts-nothing',
    'guard-instruction-prose', 'container-promotion-mention']) {
    const row = declared.retired.find(entry => entry.id === id);
    assert.ok(row, `${id} is not declared`);
    assert.equal(row.replaced_by.path, 'docs/specs/one-row-per-transition.md');
    assert.ok(readFileSync(join(ROOT, row.replaced_by.path), 'utf8').includes('## Design'), `${id}: replacement spec is unreadable`);
  }
});

test('P8 a member mention displays the approval owner\'s roster name, never the seat role', () => {
  // The role is the table's word for the seat and the label is the roster's word for the person.
  // A member link notifies by id, so `@human` reads as a working mention and names nobody.
  const issue = ticket({ status: 'in_review', assignee_id: agentId('reviewer') });
  const member = resolveSeat(table, 'human', contextFor(issue));
  assert.equal(mentionOf(member), `[@${humanName}](mention://member/${human})`);
  assert.ok(!mentionOf(member).includes('[@human]'), 'the seat role reached the mention label');
  const planned = planRoute({ table, ticket: issue, event: 'pass', context: contextFor(issue) });
  assert.deepEqual([...planned.comment.matchAll(MENTION)].map(([link]) => link), [mentionOf(member)], 'the record the row posts');
  // A context carrying no roster name is refused rather than falling back to the seat role.
  assert.throws(() => resolveSeat(table, 'human', { ...contextFor(issue), humanName: undefined }), /roster name/);
});

test('promote takes the frontier stage, its backlog children only, and a rerun makes no write', () => {
  const stage = (number, issues) => ({ stage: number, issues });
  const child = (overrides) => ({ ...ticket(overrides), identifier: overrides.identifier });
  const children = { stages: [
    stage(1, [child({ id: id(501), identifier: 'MIR-2', status: 'done', description: 'Kind: delivery' })]),
    stage(2, [
      child({ id: id(502), identifier: 'MIR-3', status: 'backlog', description: 'Kind: delivery' }),
      child({ id: id(503), identifier: 'MIR-4', status: 'todo', assignee_id: agentId('reviewer'), description: 'Kind: delivery' }),
    ]),
  ] };
  const context = { agents, human, humanName, records: [] };
  const { stage: frontier, plans, skipped } = planPromotion({ table, children, context });
  assert.equal(frontier, 2);
  assert.deepEqual(plans.map(plan => [plan.status, plan.seat.role]), [['in_progress', 'implementer']]);
  assert.deepEqual(skipped, [{ identifier: 'MIR-4', reason: 'already todo' }]);
  for (const write of plans[0].writes.filter(entry => ['status', 'assign'].includes(entry.command[1])))
    assert.ok(write.command.includes('--no-start'));
  assert.match(plans[0].comment, /\[@implementer\]\(mention:\/\/agent\//);
  assert.equal(recordHistory([record({ event: 'promoted', from: { status: null, role: 'none' }, to: 'in_progress', mention: mentionLine(agentSeat('implementer')) })], table).length, 1);
  // The rerun reads the same stage with nothing left in backlog, so it applies nothing.
  const after = { stages: children.stages.map(item => ({
    ...item, issues: item.issues.map(issue => (issue.status === 'backlog' ? { ...issue, status: 'in_progress' } : issue)),
  })) };
  assert.deepEqual(planPromotion({ table, children: after, context }).plans, []);
});

test('promote refuses the pair while a work child is open, and writes the position before the record', () => {
  const stage = (number, issues) => ({ stage: number, issues });
  const child = overrides => ({ ...ticket(overrides), identifier: overrides.identifier });
  const context = { agents, human, humanName, records: [] };
  // The pair is staged above an open work stage, so the frontier is the work stage and the pair
  // children below it have lost their turn: the work child is promoted, and each skipped pair names
  // the work stage it waits on by ticket key and stage.
  const pair = [child({ id: id(601), identifier: 'MIR-8', status: 'backlog', description: 'Kind: release' }),
    child({ id: id(602), identifier: 'MIR-9', status: 'backlog', description: 'Kind: verification' })];
  const work = [child({ id: id(603), identifier: 'MIR-10', status: 'backlog', description: 'Kind: delivery' })];
  const waiting = planPromotion({ table, children: { stages: [stage(2, pair), stage(3, work)] }, context });
  assert.equal(waiting.stage, 3);
  assert.deepEqual(waiting.plans.map(plan => plan.ticket), [work[0].id]);
  assert.deepEqual(waiting.skipped, [
    { identifier: 'MIR-8', reason: 'pair waits on work stage 3 (MIR-10)' },
    { identifier: 'MIR-9', reason: 'pair waits on work stage 3 (MIR-10)' },
  ]);
  // The dry run's bytes carry the work row before the pair's two skip lines.
  const waits = promotionText(waiting);
  assert.ok(waits.startsWith('stage 3\n'), waits);
  assert.ok(waits.indexOf('**promoted**') < waits.indexOf('skipped MIR-8'), waits);
  // The pair's ordinary shape, inverted: published above the work, both children are outside the
  // frontier stage, so each is named with the work stage it waits on and neither is promoted early.
  const normal = planPromotion({ table, children: { stages: [stage(2, work), stage(3, pair)] }, context });
  assert.equal(normal.stage, 2);
  assert.deepEqual(normal.plans.map(plan => plan.ticket), [work[0].id]);
  assert.deepEqual(normal.skipped, [
    { identifier: 'MIR-8', reason: 'pair waits on work stage 2 (MIR-10)' },
    { identifier: 'MIR-9', reason: 'pair waits on work stage 2 (MIR-10)' },
  ]);
  const named = promotionText(normal);
  assert.ok(named.startsWith('stage 2\n'), named);
  assert.ok(named.indexOf('**promoted**') < named.indexOf('skipped MIR-8'), named);
  // The pair-close shape: every delivery child terminal and the pair in its own two stages, so the
  // frontier is the release's stage and the verification sits above it with nothing left to wait on.
  // Nothing is named, and the guard is what keeps the `null` and a pair-waits line off a close.
  const release = [child({ id: id(604), identifier: 'MIR-13', status: 'backlog', description: 'Kind: release' })];
  const verification = [child({ id: id(605), identifier: 'MIR-14', status: 'backlog', description: 'Kind: verification' })];
  const spent = [{ ...work[0], status: 'done' }];
  const closing = planPromotion({ table, children: {
    stages: [stage(2, spent), stage(3, release), stage(4, verification)],
  }, context });
  assert.equal(closing.stage, 3);
  assert.deepEqual(closing.plans.map(plan => plan.ticket), [release[0].id]);
  const close = promotionText(closing);
  assert.doesNotMatch(close, /null/, close);
  assert.doesNotMatch(close, /pair waits on/, close);
  // The frontier reads `delivery` only. A stage holding an open `spec` child is the spec run's own,
  // so it is stepped over for the work stage above it rather than promoted as work; an epic with no
  // delivery child at all still falls back to its lowest open stage, which is the one `just epic` opens.
  const spec = [child({ id: id(606), identifier: 'MIR-15', status: 'backlog', description: 'Kind: spec' })];
  const behindSpec = planPromotion({ table, children: { stages: [stage(1, spec), stage(2, work)] }, context });
  assert.equal(behindSpec.stage, 2);
  assert.deepEqual(behindSpec.plans.map(plan => plan.ticket), [work[0].id]);
  assert.deepEqual(behindSpec.skipped, []);
  const opened = planPromotion({ table, children: { stages: [stage(1, spec)] }, context });
  assert.equal(opened.stage, 1);
  assert.deepEqual(opened.plans.map(plan => plan.ticket), [spec[0].id]);
  // The same epic with every delivery child terminal falls through to the pair's own stage. A body
  // with no `Kind:` is refused, never read as the delivery child the creator used to publish; a
  // value outside the four is refused too, and `spec` is a kind.
  assert.throws(() => kindOf(child({ identifier: 'MIR-11', description: 'Repo: r\nBranch: b' })), /MIR-11: `Kind:` is absent/);
  assert.equal(kindOf(child({ identifier: 'MIR-12', description: 'Kind: spec' })), 'spec');
  assert.throws(() => kindOf(child({ identifier: 'MIR-11', description: 'Kind: releas' })), /MIR-11: `Kind: releas` is not one of/);
  // The released-order bootstrap: the verification sits above the release, so the release is the
  // ordinary frontier child — promoted without a PASS, with the verification waiting above it — and
  // the verification promotes once the release is done.
  const terminal = [{ ...work[0], status: 'done' }];
  const bootstrap = { stages: [stage(2, terminal), stage(3, release), stage(4, verification)] };
  const promoted = planPromotion({ table, context, verdict: () => 'defect', children: bootstrap });
  assert.equal(promoted.stage, 3);
  assert.deepEqual(promoted.plans.map(plan => plan.ticket), [release[0].id]);
  assert.deepEqual(promoted.skipped, []);
  // The write order: the position suppressed, the same-seat owner assign omitted as a no-op, then
  // the one write that starts the run.
  assert.deepEqual(promoted.plans[0].writes.map(write => write.command[1]), ['status', 'comment']);
  assert.ok(promoted.plans[0].writes[0].command.includes('--no-start'));
  assert.equal([...promoted.plans[0].comment.matchAll(MENTION)].length, 1);
  // The dry run prints the order the write makes, so the bytes an operator copies are the row.
  const text = promotionText(promoted);
  assert.ok(text.indexOf('issue status') < text.indexOf('issue comment add'));
  assert.ok(text.indexOf('issue comment add') < text.indexOf('**promoted**'));
  // With the record last, a comment-started run's promotion is placed on the child it writes: the
  // comment lives on the epic, and the child cannot carry it (the placement pin above reads it).
  const started = planPromotion({ table, context, run: { id: 'run-1', kind: 'comment', trigger: id(950), ticket: id(510) },
    children: bootstrap, verdict: () => 'defect' });
  assert.equal(started.plans[0].parent, null);
  assert.ok(!started.plans[0].writes.at(-1).command.includes('--parent'));
  // Once the release is done the verification above it promotes, still without a PASS read.
  const afterRelease = { ...release[0], status: 'done' };
  const next = planPromotion({ table, context, verdict: () => null,
    children: { stages: [stage(2, terminal), stage(3, [afterRelease]), stage(4, verification)] } });
  assert.equal(next.stage, 4);
  assert.deepEqual(next.plans.map(plan => plan.ticket), [verification[0].id]);
  assert.deepEqual(next.skipped, []);
  // A rerun promotes nothing, says so, and names each child it skipped with the reason.
  const rerun = { stages: [stage(2, pair.map(issue => ({ ...issue, status: 'todo' }))), stage(3, terminal)] };
  assert.match(promotionText(planPromotion({ table, children: rerun, context })),
    /^stage 2\nnothing to promote\nskipped MIR-8: already todo\nskipped MIR-9: already todo$/);
});

test('a container child is work: a mixed stage promotes it, and a nested pair waits on its own work', () => {
  const stage = (number, issues) => ({ stage: number, issues });
  const child = overrides => ({ ...ticket(overrides), identifier: overrides.identifier });
  const context = { agents, human, humanName, records: [] };
  // A container publishes no `Kind:` line — its shape is its children's — so the kind read that threw
  // on its absence reads it as a container, and it is work to its parent's frontier: a mixed stage
  // holding a delivery ticket and a child container promotes both, and the parent's pair waits on
  // both keys rather than being promoted first or waiting on one of them.
  const nested = child({ id: id(801), identifier: 'MIR-20', status: 'backlog', description: 'Repo: r\n\n## GOAL\n\nA child programme.\n' });
  const delivery = child({ id: id(802), identifier: 'MIR-21', status: 'backlog', description: 'Kind: delivery' });
  const release = child({ id: id(803), identifier: 'MIR-22', status: 'backlog', description: 'Kind: release' });
  const verification = child({ id: id(804), identifier: 'MIR-23', status: 'backlog', description: 'Kind: verification' });
  const mixed = planPromotion({ table, context, children: { stages: [stage(2, [nested, delivery]), stage(3, [release]), stage(4, [verification])] } });
  assert.equal(mixed.stage, 2);
  assert.deepEqual(mixed.plans.map(plan => plan.ticket), [nested.id, delivery.id]);
  // The kind-keyed dispatch distinguishes the two in one plan: the container's promotion is quiet,
  // the leaf's is one mention-started row.
  assert.deepEqual(mixed.plans.map(plan => [plan.dispatch, plan.starter]), [['none', null], ['mention', 'record']]);
  assert.deepEqual([...mixed.plans[0].comment.matchAll(MENTION)], []);
  assert.ok(mixed.plans[0].writes.every(write => write.content || write.command.includes('--no-start')));
  assert.equal([...mixed.plans[1].comment.matchAll(MENTION)].length, 1);
  assert.deepEqual(mixed.skipped, [
    { identifier: 'MIR-22', reason: 'pair waits on work stage 2 (MIR-20, MIR-21)' },
    { identifier: 'MIR-23', reason: 'pair waits on work stage 2 (MIR-20, MIR-21)' },
  ]);
  // The negative: a work predicate that stopped at `delivery` makes the stage of a container child
  // alone no work stage at all, so the pair's skip loses the key it waits on.
  const containerOnly = planPromotion({ table, context, children: { stages: [stage(2, [nested]), stage(3, [release]), stage(4, [verification])] } });
  assert.equal(containerOnly.stage, 2);
  assert.deepEqual(containerOnly.plans.map(plan => plan.ticket), [nested.id]);
  assert.deepEqual(containerOnly.skipped, [
    { identifier: 'MIR-22', reason: 'pair waits on work stage 2 (MIR-20)' },
    { identifier: 'MIR-23', reason: 'pair waits on work stage 2 (MIR-20)' },
  ]);
  // A nested container's pair waits on its own container's work alone and is promoted by its own
  // frontier, never by its parent's: the parent's read holds its own children, so the nested pair's
  // stage is never in this plan and the nested work's key is never what the parent's pair waits on.
  const nestedWork = child({ id: id(810), identifier: 'MIR-26', status: 'backlog', description: 'Kind: delivery' });
  const nestedRelease = child({ id: id(811), identifier: 'MIR-27', status: 'backlog', description: 'Kind: release' });
  const nestedVerification = child({ id: id(812), identifier: 'MIR-28', status: 'backlog', description: 'Kind: verification' });
  const parent = planPromotion({ table, context, children: { stages: [stage(2, [nested]), stage(3, [release]), stage(4, [verification])] } });
  assert.deepEqual(parent.plans.map(plan => plan.ticket), [nested.id]);
  assert.ok(parent.skipped.every(entry => !entry.reason.includes('MIR-26')), parent.skipped.map(entry => entry.reason).join(' | '));
  // The nested container's own promotion: its pair waits on its own open delivery child.
  const waitingPair = planPromotion({ table, context, children: { stages: [stage(1, [nestedWork]), stage(3, [nestedRelease]), stage(4, [nestedVerification])] } });
  assert.equal(waitingPair.stage, 1);
  assert.deepEqual(waitingPair.plans.map(plan => plan.ticket), [nestedWork.id]);
  assert.deepEqual(waitingPair.skipped, [
    { identifier: 'MIR-27', reason: 'pair waits on work stage 1 (MIR-26)' },
    { identifier: 'MIR-28', reason: 'pair waits on work stage 1 (MIR-26)' },
  ]);
  // Once its own work is terminal, the nested container's own run promotes its pair.
  const nestedClose = planPromotion({ table, context, children: { stages: [stage(1, [{ ...nestedWork, status: 'done' }]), stage(3, [nestedRelease]), stage(4, [nestedVerification])] } });
  assert.equal(nestedClose.stage, 3);
  assert.deepEqual(nestedClose.plans.map(plan => plan.ticket), [nestedRelease.id]);
  assert.deepEqual(nestedClose.skipped, []);
});

// D2, A1–A3: the close is one call, its answer is its one line, and the promotion it applies is
// `promote.js`'s plan. The line is read from the recipe's own render, the budget from the file that
// declares it, and the record shape from the parser `just ticket` reads through.
test('close prints one line, applies promote\'s plan, and writes nothing under --dry-run', () => {
  const stage = (number, issues) => ({ stage: number, issues });
  const child = overrides => ({ ...ticket(overrides), identifier: overrides.identifier });
  const context = { agents, human, humanName, records: [] };
  const epic = child({ id: id(700), identifier: 'MIR-640', status: 'todo', assignee_id: null, description: 'Repo: r' });
  const children = { stages: [
    stage(8, [child({ id: id(701), identifier: 'MIR-663', status: 'done', description: 'Kind: spec' })]),
    stage(9, [child({ id: id(702), identifier: 'MIR-665', status: 'backlog', description: 'Kind: delivery' })]),
  ] };
  const line = 'close: stage 8 → stage 9 · MIR-665';
  // The dry run prints the stage, the placement, the writes and the line — and makes no write at all.
  const dry = platformDouble({ issue: epic, children });
  const planned = executeClose({ runner: dry.runner, workspace: id(1), epic: epic.identifier, dryRun: true, task: null });
  assert.deepEqual(dry.writes(), []);
  assert.match(planned.text, /^stage 9\n/, planned.text);
  assert.match(planned.text, /placement: top-level comment/);
  assert.match(planned.text, /write: multica issue status/);
  assert.equal(planned.text.split('\n').at(-1), line);
  // The live run applies that plan: the child's two writes in the row's order (the same-seat assign
  // is a no-op on 0.15.1), and the epic untouched.
  const liveChildren = structuredClone(children);
  const live = platformDouble({ issue: epic, children: liveChildren });
  const applied = executeClose({ runner: live.runner, workspace: id(1), epic: epic.identifier, task: null });
  assert.equal(applied.answer.trimEnd(), line);
  assert.equal(applied.text.split('\n').filter(Boolean).length, 1);
  assert.deepEqual(live.writes().map(call => call[1]), ['status', 'comment']);
  assert.ok(live.writes()[0].includes('--no-start'));
  assert.equal(liveChildren.stages[1].issues[0].status, 'in_progress');
  assert.equal(live.state.issue.status, 'todo');
  // One promotion for the close: no call of this process moves the frontier a second time.
  assert.ok(!live.calls.some(call => call.some(argument => /promote/.test(String(argument)))));
  // A1, A3: the destination is the plan's, so the same children at the same frontier stage render
  // two lines that differ only in what the plan did — a plan with a write started that stage, and an
  // empty plan started none. A render that reads the frontier instead names stage 9 in both of these
  // and fails here, and so does a spent frontier that keeps its `nothing to promote` beside a stage
  // this close never started.
  const spent = { stages: children.stages.map(item => ({ ...item,
    issues: item.issues.map(issue => (issue.status === 'backlog' ? { ...issue, status: 'todo' } : issue)) })) };
  assert.equal(renderClose({ children, stage: 9, plans: [{ ticket: id(702) }] }).trimEnd(), line);
  assert.equal(renderClose({ children: spent, stage: 9, plans: [] }).trimEnd(), 'close: stage 8 → none · nothing to promote');
  assert.equal(renderClose({ children: spent, stage: null, plans: [] }).trimEnd(), 'close: stage 9 → none · nothing to promote');
  assert.equal(closedStage(children, 9), 8);
  // A4: the close page's D2 example and the render are one string, not two claims about it. The pin
  // reads the example off the page and renders the spent frontier it names, so a page whose
  // destination or tail differs from what the render prints fails instead of being read as the
  // render's authority.
  const page = readFileSync(join(ROOT, 'docs/specs/the-close-the-runtime-delivers.md'), 'utf8');
  const example = page.match(/When\s+the promotion moves nothing:\s*`([^`]+)`/)?.[1];
  assert.ok(example, 'the close page\'s D2 example of a spent frontier is missing');
  const pageStage = Number(example.match(/^close: stage (\d+) → /)?.[1]);
  assert.ok(Number.isInteger(pageStage), `the close page's D2 example names no closed stage: ${example}`);
  const pageSpent = { stages: [stage(pageStage, [child({ id: id(720), identifier: 'MIR-720', status: 'todo', description: 'Kind: delivery' })])] };
  assert.equal(renderClose({ children: pageSpent, stage: null, plans: [] }).trimEnd(), example);
  // A2: the line is prose. The parser that `just ticket` reads a ticket through opens nothing on it, so
  // an epic whose close has landed still renders its one read.
  const answer = renderClose({ children, stage: 9, plans: [{ ticket: id(702) }] });
  assert.equal(beginsAsRecord(answer), false);
  assert.deepEqual(recordHistory([{ id: 'c1', content: answer, created_at: '2026-12-13T00:00:00Z' }], table), []);
  const rendered = renderTicket({ ticket: epic,
    comments: [{ id: 'c1', content: answer, created_at: '2026-12-13T00:00:00Z' }], links: [], children, parent: null, agents });
  assert.match(rendered, /^MIR-640 {2}todo {2}none {2}kind: none {2}stage: none {2}parent: none$/m);
  assert.match(rendered, /^frontier {2}stage 9 {2}MIR-665 backlog$/m);
  // A3: the budget is the file's, and a fact that carries a second line fails rather than wraps.
  assert.equal(budgets.close_lines, 1);
  const split = { stages: [...children.stages.slice(0, 1), stage(9, [
    { ...children.stages[1].issues[0], identifier: 'MIR-665\nand a narrative' }])] };
  assert.throws(() => renderClose({ children: split, stage: 9, plans: [{ ticket: id(702) }] }),
    /a fact is never truncated to fit/);
  assert.throws(() => renderClose({ children, stage: 9, plans: [{ ticket: id(702) }] }, { budget: 0 }),
    /close_lines is not a positive integer/);
  // A7: a close's last act is the promotion, so the frontier it leaves holds no `backlog` child. The
  // reading is promote.js's own frontier — the mapping the close imports — and the fixture a close
  // that files the next iteration's child and stops leaves behind is the child still at the frontier.
  const left = scope => (frontier(structuredClone(scope))?.issues ?? [])
    .filter(issue => issue.status === 'backlog').map(issue => issue.identifier);
  const promotion = planPromotion({ table, children, context });
  const moved = new Set(promotion.plans.map(plan => String(plan.ticket)));
  const after = { stages: children.stages.map(item => ({ ...item, issues: item.issues.map(issue =>
    (moved.has(String(issue.id)) ? { ...issue, status: 'todo' } : issue)) })) };
  assert.deepEqual(left(children), ['MIR-665']);
  assert.deepEqual(left(after), []);
  // The container refusal lands before any write: a ticket that publishes a `Kind:` is a child.
  const leaf = child({ id: id(703), identifier: 'MIR-666', description: 'Repo: r\nKind: delivery' });
  const refused = platformDouble({ issue: leaf, children: { stages: [] } });
  assert.throws(() => executeClose({ runner: refused.runner, workspace: id(1), epic: leaf.identifier, task: null }),
    /a child is not a container/);
  assert.deepEqual(refused.writes(), []);
});

// A1: the close imports promote's plan and holds no mapping of its own, and no second promotion is
// called beside it. The vocabulary of a mapping is a status or a kind compared in this file, which is
// what `promote.js` owns; the pin reads the source, and a copied mapping fails it.
const CLOSE_MAPPING = /\bTERMINAL\b|\bPAIR\b|\bworkStage\b|\bkindOf\b|\.status\s*[!=]==|\bjust promote\b|\bchild_process\b|\bexecFileSync\b|\bspawnSync\b|\bexecSync\b/;
const closeSourceViolations = source => {
  const violations = [];
  if (!/import \{[^}]*\bplanPromotion\b[^}]*\} from '\.\/promote\.js'/.test(source))
    violations.push('scripts/close.js does not import promote.js\'s plan');
  if (!/planPromotion\(/.test(source)) violations.push('scripts/close.js computes no promotion');
  for (const [, token] of source.matchAll(new RegExp(CLOSE_MAPPING, 'g')))
    violations.push(`scripts/close.js holds a mapping of its own (${token})`);
  return violations;
};

test('close applies the kind-keyed promotion: a container child is quiet and a leaf is mentioned', () => {
  const stage = (number, issues) => ({ stage: number, issues });
  const child = overrides => ({ ...ticket(overrides), identifier: overrides.identifier });
  const epic = child({ id: id(730), identifier: 'MIR-73', status: 'in_progress', assignee_id: null, description: 'Repo: r' });
  const container = child({ id: id(731), identifier: 'MIR-731', status: 'backlog', description: 'Repo: r\n\n## GOAL\n\nA child programme.\n' });
  const leaf = child({ id: id(732), identifier: 'MIR-732', status: 'backlog', description: 'Kind: delivery' });
  const children = { stages: [stage(2, [container, leaf])] };
  const liveChildren = structuredClone(children);
  const double = platformDouble({ issue: epic, children: liveChildren });
  const closed = executeClose({ runner: double.runner, workspace: id(1), epic: epic.identifier, task: null });
  assert.deepEqual(closed.plans.map(plan => [plan.ticket, plan.dispatch, plan.starter]), [
    [container.id, 'none', null], [leaf.id, 'mention', 'record'],
  ]);
  assert.equal([...closed.plans[0].comment.matchAll(MENTION)].length, 0);
  assert.equal([...closed.plans[1].comment.matchAll(MENTION)].length, 1);
  assert.equal(liveChildren.stages[0].issues[0].status, 'in_progress');
  assert.equal(liveChildren.stages[0].issues[1].status, 'in_progress');
  // The container's record and suppressed position are written before the leaf's position and
  // mention record, in each row's own order, and no write is bare.
  assert.deepEqual(double.writes().map(([, action, sub]) => (sub === 'add' ? 'comment add' : action)),
    ['comment add', 'status', 'status', 'comment add']);
  for (const write of double.writes().filter(([, action]) => action === 'status'))
    assert.ok(write.includes('--no-start'), write.join(' '));
});

test('close imports the frontier mapping and calls nothing that moves it twice', () => {
  const source = readFileSync(join(ROOT, 'scripts/close.js'), 'utf8');
  assert.deepEqual(closeSourceViolations(source), []);
  // A copied mapping, a second promotion call and a shelled-out recipe each fail the pin.
  assert.notDeepEqual(closeSourceViolations(`${source}\nconst TERMINAL = new Set(['done', 'cancelled']);\n`), []);
  assert.notDeepEqual(closeSourceViolations(`${source}\nconst PAIR = new Set(['release']);\n`), []);
  assert.notDeepEqual(closeSourceViolations(`${source}\nconst skipped = child.status === 'backlog';\n`), []);
  assert.notDeepEqual(closeSourceViolations(`${source}\nexecFileSync('just', ['promote', epic]);\n`), []);
  assert.notDeepEqual(closeSourceViolations(source.replace("import { planPromotion, promotionText, verdictReader } from './promote.js';\n", '')), []);
});

// D4, A1–A4: one block of five facts, and its method is this file's counter — a tool call is a
// `tool_use` entry in a run's own message log, never a command counted in a transcript. The fixture
// holds three entries under two shell commands, so the habit that produced 1,697 against 1,902 reads
// two and fails it. The block is read at its own bytes: five lines, each one fact, no padding.
const bashCall = command => ({ type: 'tool_use', tool: 'bash', input: { command } });

test('measure counts a tool_use per entry and prints five facts inside its budget', () => {
  const log = [bashCall('just test'), bashCall('just test'), bashCall('multica issue get MIR-1'),
    { type: 'text', content: 'two shell commands, three calls' },
    { type: 'tool_result', content: 'ok' }];
  assert.equal(countToolCalls(log), 3);
  // The second method, on the same fixture: it reads the commands a transcript names, and it is not
  // the count this recipe publishes. A counter that reads commands cannot pass this test.
  const byCommand = log.filter(message => /^just /.test(String(message?.input?.command ?? ''))).length;
  assert.equal(byCommand, 2);
  assert.notEqual(byCommand, countToolCalls(log));
  const record = line({ event: 'promoted', from: { status: 'backlog', role: 'planner' }, to: 'todo' });
  const counted = summarize({ targets: [
    { kind: 'epic', runs: [{ id: 'run-1' }, { id: 'run-2' }], logs: [log, []],
      comments: [comment(record), comment('A narrative.')] },
    // A run the platform holds no log for is still a run: it contributes no calls and it is not the
    // divisor the quotient carries.
    { kind: 'child', runs: [{ id: 'run-3' }], logs: [[bashCall('just test')]], comments: [] },
  ] });
  assert.deepEqual(counted, { runs: 3, epic: 2, child: 1, calls: 4, logged: 2, comments: 2,
    records: 1, prose: 1, chars: 'A narrative.'.length, perRun: '2.0' });
  assert.equal(counted.chars, 'A narrative.'.length);
  assert.deepEqual(renderMeasure(counted).trimEnd().split('\n'), [
    'runs             3  (epic 2, child 1)',
    'tool calls       4',
    'comments         2  (records 1, prose 1)',
    'prose chars     12',
    'calls/run      2.0  (4 / 2 logged)',
  ]);
  // A4: the budget is the file's, and an over-budget render fails rather than shortening a fact.
  assert.equal(budgets.measure_lines, 5);
  assert.throws(() => renderMeasure(counted, { budget: 4 }), /a fact is never truncated to fit/);
  assert.throws(() => renderMeasure(counted, { budget: 0 }), /measure_lines is not a positive integer/);
  // A7: an epic with no run, no comment and no terminal child renders its five facts and no empty
  // line — and a quotient it cannot take prints `none` rather than a division by nothing.
  const quiet = renderMeasure(summarize({ targets: [{ kind: 'child', runs: [], logs: [], comments: [] }] }))
    .trimEnd().split('\n');
  assert.equal(quiet.length, budgets.measure_lines);
  assert.deepEqual(quiet.filter(text => !text.trim()), []);
  assert.equal(quiet.at(-1), 'calls/run     none  (0 / 0 logged)');
  // A1: the reads are the epic, its children, every run on each, each run's own log and each
  // ticket's comments — the adapter's own calls, made once and nothing by a seat.
  const epic = ticket({ id: id(710), identifier: 'MIR-640', status: 'todo', description: 'Repo: r' });
  const open = { ...ticket({ id: id(711), status: 'backlog', description: 'Kind: delivery' }), identifier: 'MIR-667' };
  const measured = platformDouble({
    issue: epic,
    children: { stages: [{ stage: 13, issues: [open] }] },
    runs: reference => (reference === epic.id ? [{ id: 'run-1' }, { id: 'run-2' }] : [{ id: 'run-3' }]),
    messages: { 'run-1': log, 'run-3': [bashCall('just test')] },
  });
  const live = executeMeasure({ runner: measured.runner, workspace: id(1), epic: epic.identifier });
  assert.deepEqual(measured.calls, [
    ['issue', 'get', 'MIR-640'],
    ['issue', 'children', epic.id],
    ['issue', 'runs', epic.id], ['issue', 'run-messages', 'run-1'], ['issue', 'run-messages', 'run-2'],
    ['issue', 'comment', 'list', epic.id],
    ['issue', 'runs', open.id], ['issue', 'run-messages', 'run-3'], ['issue', 'comment', 'list', open.id],
  ]);
  assert.equal(live.numbers.calls, 4);
  assert.equal(live.numbers.logged, 2);
  assert.equal(live.numbers.runs, 3);
  assert.equal(live.text.trimEnd().split('\n').length, budgets.measure_lines);
});

// D4: one call answers where a ticket stands, and the layout is bounded by a number the budget file
// declares. The fixture is maximal by construction — every declared event, an open link and an open
// frontier — so the layout's own ceiling is what the budget holds, and no fact is shortened to fit.
const eventRow = event => ({ event, from: { status: 'todo', role: 'implementer' }, to: 'in_review' });
const maximalComments = () => [
  // One event twice, the older first: only the latest record per event renders.
  comment(line(eventRow('claimed')), '2026-12-01T00:00:00Z'),
  ...table.events.map((event, index) =>
    comment(line(eventRow(event)), `2026-12-12T20:${String(index).padStart(2, '0')}:00.000000Z`)),
];
const child = overrides => ({ ...ticket(overrides), identifier: overrides.identifier });

/** The maximal ticket the budget is read against: a delivery child with every event recorded, an
 *  open link and an open frontier, so each block of the layout is present at its widest. */
const maximal = () => ({
  ticket: ticket({ id: id(510), identifier: 'MIR-644', status: 'in_progress', stage: 4,
    parent_issue_id: id(600), description: 'Repo: miran248/multica-workspace\nKind: delivery\n' }),
  parent: ticket({ id: id(600), identifier: 'MIR-640', status: 'todo', assignee_id: agentId('planner'), description: '' }),
  comments: maximalComments(),
  links: [{ number: 169, branch: 'MIR-644', state: 'open' }],
  children: { stages: [{ stage: 5, issues: [
    child({ id: id(611), identifier: 'MIR-645', status: 'backlog', description: 'Kind: delivery' }),
    child({ id: id(612), identifier: 'MIR-646', status: 'backlog', description: 'Kind: delivery' }),
  ] }] },
  agents,
});

test('just ticket answers in one call, inside the line budget the file declares', () => {
  const parts = maximal();
  const text = renderTicket(parts);
  const lines = text.trimEnd().split('\n');
  // The budget is the layout's own count — one identity line, one per declared event, one open link
  // and one frontier line — declared, not slack: a layout that grows a line fails here first, and a
  // budget below it refuses the render rather than shortening a fact.
  assert.equal(budgets.ticket_lines, 1 + table.events.length + 1 + 1);
  assert.equal(lines.length, budgets.ticket_lines);
  assert.throws(() => renderTicket(parts, { budget: budgets.ticket_lines - 1 }), /a fact is never truncated to fit/);
  // The facts are all there and none is shortened: the state line's five fields, the latest record
  // per event, the link with its head and the base its `Kind:` derives, and the frontier's children.
  assert.ok(lines[0].startsWith('MIR-644  in_progress  implementer  kind: delivery  stage: 4  parent: MIR-640'), lines[0]);
  for (const event of table.events) assert.equal(lines.filter(row => row.startsWith(`${event}  `)).length, 1, event);
  assert.ok(lines.includes('pr  #169  head MIR-644 → MIR-640  open'), text);
  assert.ok(lines.includes('frontier  stage 5  MIR-645 backlog, MIR-646 backlog'), text);
  // The latest record per event, never the older duplicate: the fixture carries two `claimed` lines.
  assert.ok(lines.includes('claimed  todo/implementer → in_review  2026-12-12T20:01Z'), text);
  assert.doesNotMatch(text, /2026-12-01T00:00Z/, text);

  // A ticket with no record and no link renders its one line and no empty block.
  const bare = renderTicket({ ticket: ticket({ id: id(520), identifier: 'MIR-700', status: 'todo',
    stage: null, description: 'Repo: r\nKind: delivery\n' }), agents });
  assert.equal(bare, 'MIR-700  todo  implementer  kind: delivery  stage: none  parent: none\n');
  // A container carries no `Kind:`, so its state line states the absence and its base-less link is
  // named `none` rather than read as `main` (ADR-0055).
  const container = renderTicket({ ticket: ticket({ id: id(530), identifier: 'MIR-640', status: 'todo',
    stage: null, description: 'Repo: r\n' }), parent: null, agents });
  assert.ok(container.startsWith('MIR-640  todo  implementer  kind: none  stage: none  parent: none'), container);

  // The refusals, each before anything is printed: a second open link is the state ADR-0020 forbids
  // and one line cannot state, a record that begins as one and does not parse is refused rather
  // than skipped, an unreadable seat is refused rather than printed as an id, and a ticket the
  // platform does not answer is the platform's refusal (A4).
  assert.throws(() => renderTicket({ ...parts, links: [...parts.links, { number: 170, branch: 'MIR-644', state: 'open' }] }),
    /ADR-0020 allows one/);
  assert.throws(() => renderTicket({ ...parts, comments: [...parts.comments, comment('**delivered** · `in_progress/implementer` → `nowhere`')] }),
    /not one of the seven positions/);
  assert.throws(() => renderTicket({ ...parts, agents: [] }), /not a live catalogue agent/);
  assert.throws(() => executeTicket({ runner: platformDouble().runner, workspace: 'w', reference: id(999) }), /Missing issue/);
  // A closed or merged link is history, not the open one the handoff reads: it renders no line.
  assert.doesNotMatch(renderTicket({ ...parts, links: [{ number: 166, branch: 'MIR-644', state: 'merged' }] }), /^pr  #/m);

  // The read set (A3): the four reads a seat makes today — the ticket, its comments, its linked pull
  // requests and its children — plus the parent whose key the state line and the base need and the
  // roster a seat's name is read from; each read once, and no write at all.
  const double = platformDouble({ issue: parts.ticket, comments: parts.comments, links: parts.links,
    children: parts.children, parent: parts.parent });
  const called = executeTicket({ runner: double.runner, workspace: 'w', reference: parts.ticket.id });
  assert.deepEqual(called.calls.map(args => args.join(' ')), [
    `issue get ${parts.ticket.id}`, `issue comment list ${parts.ticket.id}`, `issue pull-requests ${parts.ticket.id}`,
    `issue children ${parts.ticket.id}`, `issue get ${parts.parent.id}`, 'agent list']);
  assert.equal(called.text, text);
  assert.deepEqual(double.writes(), []);
  // A ticket on the member seat reads no roster: the line names the seat `human`, and the roster
  // name is a mention's fact, not this line's.
  const member = readTicket({ runner: platformDouble({ issue: ticket({ assignee_type: 'member', assignee_id: human }) }).runner,
    workspace: 'w', reference: ticket({ assignee_type: 'member', assignee_id: human }).id });
  assert.deepEqual(member.calls.map(args => args.join(' ')), [
    `issue get ${id(500)}`, `issue comment list ${id(500)}`, `issue pull-requests ${id(500)}`, `issue children ${id(500)}`]);
  // --dry-run prints the reads and renders nothing: the call writes nothing either way, so the
  // receipt is the calls themselves (A6).
  const dry = executeTicket({ runner: platformDouble({ issue: parts.ticket, comments: parts.comments, links: parts.links,
    children: parts.children, parent: parts.parent }).runner, workspace: 'w', reference: parts.ticket.id, dryRun: true });
  const receipts = dry.text.split('\n');
  assert.equal(receipts.length, dry.calls.length);
  for (const row of receipts) assert.match(row, /^read: multica /);
  assert.doesNotMatch(dry.text, /MIR-644  in_progress/);
});

// D5: one call opens the delivering ticket's pull request and reads the link back. The run types
// the subject and the recipe types the identifiers — the title, the head, the base and the body are
// the plan's — and the create is proved by the read that follows it, so the hand-off check is the
// recipe's act rather than a second call a run might skip.
const WORKSPACE_URL = 'https://multica.ai/fixture';
const prTicket = overrides => ticket({ id: id(540), identifier: 'MIR-645', status: 'in_progress', stage: 5,
  parent_issue_id: id(600), description: 'Repo: miran248/multica-workspace\nKind: delivery\n', ...overrides });
const prParent = () => ticket({ id: id(600), identifier: 'MIR-640', status: 'todo', assignee_id: agentId('planner'), description: '' });
const PR_PROSE = 'The recipe opens the delivering ticket\'s pull request and reads the link back:\n'
  + 'one call, one body, and a refusal rather than a link the ticket does not list.';
const prParts = overrides => ({ ticket: prTicket(), parent: prParent(), links: [], body: PR_PROSE,
  subject: 'feat(pr): open the pull request', workspaceUrl: WORKSPACE_URL, ...overrides });
// The pushed-ref check reads git, and a fixture checkout has no `origin/MIR-645`: the stub answers
// the two refs the plan resolves and refuses anything else, which keeps the check under test.
const GIT_REFS = ['MIR-645', 'MIR-640', 'MIR-600', 'main'];
const gitStub = args => {
  const ref = String(args.at(-1));
  const name = /^refs\/remotes\/origin\/(.+)$/.exec(ref)?.[1];
  if (!name || !GIT_REFS.includes(name)) throw new Error(`unknown ref ${ref}`);
  return `${name.toLowerCase()}-sha\n`;
};
const prPlan = overrides => planPr(prParts(overrides), { git: gitStub });
const PULL_URL = 'https://github.com/example/multica-workspace/pull/170';

/** The one `gh` call, captured: the create's arguments and the body file as it stood when the call
 *  was made — the temporary file is gone by the time the recipe returns. `onCreate` is what the
 *  platform does on a create: the pull request becomes a link on the ticket, after it, never before. */
function ghDouble({ output = `${PULL_URL}\n`, onCreate = () => {} } = {}) {
  const calls = [];
  const github = (args, { cwd } = {}) => {
    const body = readFileSync(args[args.indexOf('--body-file') + 1], 'utf8');
    calls.push({ args, body, cwd });
    onCreate();
    return output;
  };
  return { github, calls };
}

/** The platform as this call reads it: the ticket, the parent whose key the base is, and the links —
 *  empty before the create, and holding the new pull request only once the webhook has caught up,
 *  which is `linkAfter` reads after the create. The create is what the platform reacts to, so the
 *  double's create hook is the only thing that can make the link appear. */
const LINK = { number: 170, branch: 'MIR-645', state: 'open' };
function prPlatform({ ticket: issue, parent, ancestor = null, linkAfter = 1 }) {
  const calls = [];
  const state = { created: false, reads: 0 };
  const runner = (workspace, ...args) => {
    calls.push(args.join(' '));
    if (args[0] === 'issue' && args[1] === 'get') {
      const found = [issue, parent, ancestor].filter(Boolean).find(item => [item.id, item.identifier].includes(args[2]));
      if (!found) throw new Error(`Missing issue ${args[2]}`);
      return { ...found };
    }
    if (args[0] === 'issue' && args[1] === 'pull-requests') {
      if (!state.created) return { pull_requests: [] };
      state.reads += 1;
      return { pull_requests: state.reads >= linkAfter ? [LINK] : [] };
    }
    throw new Error(`Unexpected command ${args.join(' ')}`);
  };
  return { runner, calls, state, create: () => { state.created = true; } };
}

test('just pr opens the pull request and reads the link back in one call', () => {
  // The body is the run's prose and the ticket's reference, and nothing the page already shows: the
  // prose is the run's own file, the link is the last line so a reader outside the workspace can
  // follow it back, and no commit list, no diffstat and no head/base line is rendered (A5).
  const link = '[MIR-645](https://multica.ai/fixture/issues/MIR-645)';
  const body = renderPr({ ticket: prTicket(), workspaceUrl: WORKSPACE_URL, body: PR_PROSE });
  assert.equal(body, `${PR_PROSE}\n\n${link}\n`);
  assert.doesNotMatch(body, /^## /m);
  assert.throws(() => renderPr({ ticket: prTicket(), workspaceUrl: '' }), /no workspace origin/);
  // A slot the recipe could not fill is refused rather than dropped: a body that silently loses its
  // description is the dead link this replaces (A5's three refusals, the render's half).
  assert.throws(() => renderPr({ ticket: prTicket(), workspaceUrl: WORKSPACE_URL, body: '   ' }),
    /renders `\{\{body\}\}` and nothing filled it/);
  assert.throws(() => renderPr({ ticket: ticket({ identifier: undefined }), workspaceUrl: WORKSPACE_URL, body: PR_PROSE }),
    /carries no identifier/);

  // The title is the subject with the key appended, the head is that key, the base is the one the
  // body's `Kind:` derives, and the plan is one create carrying all four (A1, A2).
  const plan = prPlan({});
  assert.equal(plan.title, 'feat(pr): open the pull request, MIR-645');
  assert.equal(plan.key, 'MIR-645');
  assert.equal(plan.base, 'MIR-640');
  assert.equal(plan.body, body);
  assert.deepEqual(plan.write.command, ['pr', 'create', '--title', plan.title, '--head', 'MIR-645',
    '--base', 'MIR-640', '--body-file', '<body>']);
  // A spec or delivery child bases on its parent container's key, the root release on `main`, and a
  // verification is the kind no pull request is opened for.
  assert.equal(prPlan({ ticket: prTicket({ description: 'Kind: spec' }) }).base, 'MIR-640');
  assert.equal(prPlan({ ticket: prTicket({ description: 'Kind: release' }) }).base, 'main');
  assert.throws(() => prPlan({ ticket: prTicket({ description: 'Kind: verification' }) }), /opens no pull request/);
  assert.throws(() => prPlan({ ticket: prTicket({ description: 'Repo: r\n' }) }), /`Kind:` is absent/);
  // The base follows the parent's ancestry at depth: a nested release targets the parent container's
  // parent key, never main, and a nested delivery stops at its parent container's key with no
  // ancestor read. The negative fixture is the nested release falling back to main; an unreadable
  // parent or ancestor is the one refusal, never a new base.
  const nestedParent = { ...prParent(), parent_issue_id: id(550) };
  const grandparent = ticket({ id: id(550), identifier: 'MIR-600', status: 'todo', assignee_id: agentId('planner'), description: '' });
  let ancestorReads = 0;
  const readAncestor = () => { ancestorReads += 1; return grandparent; };
  const nestedReleasePlan = prPlan({ ticket: prTicket({ description: 'Kind: release' }), parent: nestedParent, readAncestor });
  assert.equal(nestedReleasePlan.base, 'MIR-600');
  assert.notEqual(nestedReleasePlan.base, 'main', 'a nested release fell back to main');
  assert.equal(ancestorReads, 1);
  ancestorReads = 0;
  assert.equal(prPlan({ ticket: prTicket({ description: 'Kind: delivery' }), parent: nestedParent, readAncestor }).base, 'MIR-640');
  assert.equal(ancestorReads, 0, 'a delivery child read an ancestor its base does not derive from');
  assert.throws(() => prPlan({ ticket: prTicket({ description: 'Kind: release' }), parent: nestedParent }), /names no parent/);
  assert.throws(() => prPlan({ ticket: prTicket({ description: 'Kind: release' }), parent: nestedParent, readAncestor: () => null }), /names no parent/);
  assert.throws(() => prPlan({ ticket: prTicket({ description: 'Kind: release' }), parent: nestedParent,
    readAncestor: () => { throw new Error('Missing issue'); } }), /names no parent/);
  // The base is the parent's ancestry, so a child that names no parent is refused rather than based
  // on nothing, and a ticket without an identifier cannot carry the head or the title.
  assert.throws(() => prPlan({ ticket: prTicket({ parent_issue_id: null }), parent: null }), /names no parent/);
  assert.throws(() => prPlan({ ticket: prTicket({ identifier: undefined }) }), /carries no identifier/);

  // The three title refusals: a key the recipe would type twice, GitHub's own suffix, and a subject
  // with no `type(scope):` shape. A summary that spells a token like `UTF-8` is not read as a key.
  assert.throws(() => prPlan({ subject: 'feat(pr): close MIR-645' }), /already carries MIR-645/);
  assert.throws(() => prPlan({ subject: 'feat(pr): close the epic MIR-640' }), /already carries MIR-640/);
  assert.throws(() => prPlan({ subject: 'feat(pr): open it (#170)' }), /carries \(#170\)/);
  assert.throws(() => prPlan({ subject: 'open the pull request' }), /not `type\(scope\): summary`/);
  assert.throws(() => prPlan({ subject: '' }), /--title is required/);
  assert.equal(prPlan({ subject: 'feat(pr): handle UTF-8 summaries' }).title, 'feat(pr): handle UTF-8 summaries, MIR-645');

  // One link per ticket: an open link is the state ADR-0020 forbids a second of, and a merged one is
  // history the create may follow.
  assert.throws(() => prPlan({ links: [{ number: 169, branch: 'MIR-645', state: 'open' }] }), /ADR-0020 allows one/);
  assert.throws(() => prPlan({ links: [{ number: 169, branch: 'MIR-645', state: 'draft' }] }), /already holds an open/);
  assert.equal(prPlan({ links: [{ number: 168, branch: 'MIR-645', state: 'merged' }] }).title, 'feat(pr): open the pull request, MIR-645');

  // The call itself: the reads are the ticket, the parent whose key the base is and the link the
  // one-link rule reads; the create carries the plan's title, head and base and the rendered body;
  // the read-back is the same call, and the ticket's links hold the new pull request (A4).
  const parts = prParts({});
  const platform = prPlatform({ ticket: parts.ticket, parent: parts.parent });
  const gh = ghDouble({ onCreate: platform.create });
  const created = executePr({ runner: platform.runner, workspace: 'w', reference: parts.ticket.id,
    title: parts.subject, workspaceUrl: WORKSPACE_URL, body: parts.body, git: gitStub, github: gh.github, pause: () => {} });
  assert.equal(created.created.url, PULL_URL);
  // The read-back is the fourth and last call, after the create: a plan that read the links once and
  // moved would be the ritual this replaces.
  assert.deepEqual(platform.calls, [`issue get ${parts.ticket.id}`, `issue get ${parts.parent.id}`,
    `issue pull-requests ${parts.ticket.id}`, `issue pull-requests ${parts.ticket.id}`]);
  assert.equal(gh.calls.length, 1, 'the recipe made more than one create');
  assert.deepEqual(gh.calls[0].args.slice(0, 6), ['pr', 'create', '--title', plan.title, '--head', 'MIR-645']);
  assert.equal(gh.calls[0].args[gh.calls[0].args.indexOf('--base') + 1], 'MIR-640');
  assert.equal(gh.calls[0].body, body);

  // A nested release at depth reads its parent's parent and targets that branch, never main.
  const nestedTicket = prTicket({ description: 'Kind: release' });
  const nestedPlatform = prPlatform({ ticket: nestedTicket, parent: nestedParent, ancestor: grandparent });
  const nestedCreated = executePr({ runner: nestedPlatform.runner, workspace: 'w', reference: nestedTicket.id,
    title: parts.subject, workspaceUrl: WORKSPACE_URL, body: parts.body, git: gitStub,
    github: ghDouble({ onCreate: nestedPlatform.create }).github, pause: () => {} });
  assert.equal(nestedCreated.base, 'MIR-600');
  assert.notEqual(nestedCreated.base, 'main');
  assert.ok(nestedPlatform.calls.includes(`issue get ${id(550)}`), 'the nested release did not read the parent ancestry');

  // The platform links a pull request from a webhook, so the create lands before the link does: the
  // read-back waits inside the one call, and only a link that never arrives is a failure.
  const lagging = prPlatform({ ticket: parts.ticket, parent: parts.parent, linkAfter: 3 });
  const waited = executePr({ runner: lagging.runner, workspace: 'w', reference: parts.ticket.id,
    title: parts.subject, workspaceUrl: WORKSPACE_URL, body: parts.body, git: gitStub,
    github: ghDouble({ onCreate: lagging.create }).github, attempts: 5, pause: () => {} });
  assert.equal(waited.created.number, 170);
  assert.equal(lagging.state.reads, 3, 'the read-back did not re-read while the link lagged');

  // A pull request the ticket never lists fails loudly and names the operator's fix, once the bounded
  // wait is spent; a create that prints no pull request URL is refused rather than read back.
  const unlisted = prPlatform({ ticket: parts.ticket, parent: parts.parent, linkAfter: Infinity });
  assert.throws(() => executePr({ runner: unlisted.runner, workspace: 'w', reference: parts.ticket.id,
    title: parts.subject, workspaceUrl: WORKSPACE_URL, body: parts.body, git: gitStub, attempts: 3, pause: () => {},
    github: ghDouble({ onCreate: unlisted.create }).github }), /#170 \(https:\/\/github.com[^)]+\) is not listed on the ticket after 3 reads/);
  assert.equal(unlisted.state.reads, 3, 'the read-back stopped short of its declared attempts');
  assert.throws(() => executePr({ runner: prPlatform({ ticket: parts.ticket, parent: parts.parent }).runner,
    workspace: 'w', reference: parts.ticket.id, title: parts.subject, workspaceUrl: WORKSPACE_URL,
    body: parts.body, git: gitStub, github: ghDouble({ output: 'nothing to see\n' }).github }), /not a pull request URL/);

  // The subject is judged before the first read, so a title the recipe cannot compose costs no call.
  const early = prPlatform({ ticket: parts.ticket, parent: parts.parent });
  assert.throws(() => executePr({ runner: early.runner, workspace: 'w', reference: parts.ticket.id,
    title: 'open the pull request', workspaceUrl: WORKSPACE_URL, github: ghDouble().github }), /not `type\(scope\): summary`/);
  assert.deepEqual(early.calls, []);

  // --dry-run prints the composed title, the head, the base, the body and the one create, and writes
  // nothing: no create leaves the machine and the ticket is not read back (A6).
  const dryPlatform = prPlatform({ ticket: parts.ticket, parent: parts.parent });
  const dry = executePr({ runner: dryPlatform.runner, workspace: 'w', reference: parts.ticket.id,
    title: parts.subject, workspaceUrl: WORKSPACE_URL, body: parts.body, git: gitStub, dryRun: true,
    github: () => { throw new Error('the dry run created a pull request'); } });
  const text = prText(dry);
  assert.match(text, /^template routes\/pr\.md$/m);
  assert.match(text, /^title: feat\(pr\): open the pull request, MIR-645$/m);
  assert.match(text, /^base: MIR-640$/m);
  assert.ok(text.includes(link), text);
  assert.match(text, /^write: gh pr create --title feat\(pr\): open the pull request, MIR-645 --head MIR-645 --base MIR-640 --body-file -$/m);
  assert.equal(dry.created, null);
  assert.deepEqual(dryPlatform.calls, [`issue get ${parts.ticket.id}`, `issue get ${parts.parent.id}`,
    `issue pull-requests ${parts.ticket.id}`]);

  // The exit rule stays `code-review`'s: the recipe merges nothing and arms nothing.
  const source = readAsset('scripts/pr.js');
  assert.doesNotMatch(source, /gh pr merge|--auto\b|auto-merge/);
  assert.doesNotMatch(readAsset('routes/pr.md'), /merge|arm/i);
});

// D1–D2: a pull request's body is a link field, so the rendered body is scanned in `planPr` before
// the branch is read and before anything is created. A closing keyword followed by a key that is
// not the head's is refused with the four facts a rerun needs; the head's own key, a bare mention
// and a body naming no key pass, and the pattern is narrowable so each looseness is proved.
test('the body closes only its own ticket', () => {
  const head = prTicket().identifier;
  // The four forms, each refused at the epic's key and accepted at the head's: between them they
  // witness the case fold (`Closes`, `Resolved`), the optional colon (`close:`) and the other two
  // families (`fixes`, `Resolved`).
  const forms = ['Closes MIR-640', 'close: MIR-640', 'fixes MIR-640', 'Resolved MIR-640'];
  for (const body of forms) {
    assert.deepEqual(closingReferences(body, head), [{ phrase: body, key: 'MIR-640' }]);
    assert.doesNotThrow(() => readBody(body.replace('MIR-640', head), head));
  }
  // What must not change: a bare mention links nothing, a token like `UTF-8` is not a key, the
  // head's own key is the feature kept, and a body with no keyword is the eight of nine that pass.
  for (const body of ['the epic MIR-640 and the head MIR-645', 'resolved UTF-8 parsing', 'Closes MIR-645', ''])
    assert.deepEqual(closingReferences(body, head), []);
  // The gap is `\s+`, not a space: markdown's soft break is one sentence to a reader and one link
  // to the platform, so a keyword at the end of a line still names the key that starts the next.
  assert.deepEqual(closingReferences('close\nMIR-640', head), [{ phrase: 'close MIR-640', key: 'MIR-640' }]);

  // The message names the phrase, the key, the head and the count of further occurrences, so one
  // rerun fixes every phrase the body holds.
  assert.throws(() => readBody('Closes MIR-640 and fixes MIR-636', head), error => {
    for (const fact of ['"Closes MIR-640"', 'MIR-640', head, '1 more phrase'])
      assert.ok(error.message.includes(fact), `${fact} is not in ${error.message}`);
    return true;
  });
  assert.throws(() => readBody('Closes MIR-640', head), /no other phrase in the body does the same/);

  // The pattern is a parameter, and that is the seam: a case-sensitive copy, one without the colon
  // and one naming a single family each leave their own row open unnoticed, so the looseness the
  // recipe keeps — and the hole each narrowing would leave — is proved rather than asserted.
  const FAMILY = '(?:close[sd]?|fix(?:e[sd])?|resolve[sd]?)';
  const caseSensitive = prefix => new RegExp(`\\b${FAMILY}(?::)?\\s+${prefix}-\\d+\\b`, 'g');
  const colonless = prefix => new RegExp(`\\b${FAMILY}\\s+${prefix}-\\d+\\b`, 'gi');
  const oneFamily = prefix => new RegExp(`\\b(?:close[sd]?)(?::)?\\s+${prefix}-\\d+\\b`, 'gi');
  assert.deepEqual(closingReferences('Closes MIR-640', head, { pattern: caseSensitive }), []);
  assert.deepEqual(closingReferences('close: MIR-640', head, { pattern: colonless }), []);
  assert.deepEqual(closingReferences('fixes MIR-640', head, { pattern: oneFamily }), []);
  assert.deepEqual(closingReferences('Resolved MIR-640', head, { pattern: oneFamily }), []);
  assert.equal(closingReferences('Closes MIR-640', head).length, 1, 'the default pattern is not the narrow one');
  assert.deepEqual(closingReferences('Closes MIR-640', head, { pattern: CLOSING }), [{ phrase: 'Closes MIR-640', key: 'MIR-640' }]);

  // The scan reads the rendered body, so the template's own link line is scanned too — and it is a
  // bare mention, which never trips the rule. A refused body costs no git call: the refusal sits
  // after the render and before `readBranch`, which is the order the run pays for.
  const rendered = renderPr({ ticket: prTicket(), workspaceUrl: WORKSPACE_URL, body: 'One refusal, before the create.' });
  assert.equal(readBody(rendered, head), rendered);
  const noGit = () => { throw new Error('the branch was read before the body was scanned'); };
  assert.throws(() => planPr(prParts({ body: 'The receipt: `just close MIR-640 --dry-run` prints it.' }), { git: noGit }),
    /closing keyword followed by MIR-640, which is not the head's/);
  assert.throws(() => planPr(prParts({ body: 'Closes MIR-640' }), { git: gitStub }),
    /the merge would complete MIR-640 and not MIR-645/);

  // Through the recipe's own entry: a dry run prints the refusal and creates nothing, so the plan
  // never reaches the create and no platform write is made (A3).
  const refused = prParts({ body: 'Closes MIR-640' });
  const platform = prPlatform({ ticket: refused.ticket, parent: refused.parent });
  const gh = ghDouble();
  assert.throws(() => executePr({ runner: platform.runner, workspace: 'w', reference: refused.ticket.id,
    title: refused.subject, workspaceUrl: WORKSPACE_URL, body: refused.body, git: gitStub, dryRun: true,
    github: gh.github }), /closing keyword followed by MIR-640/);
  assert.equal(gh.calls.length, 0, 'a refused body reached the create');
  // The head's own key in the same position plans and creates nothing under --dry-run, so the
  // refusal is the key's and not the keyword's.
  assert.equal(executePr({ runner: platform.runner, workspace: 'w', reference: refused.ticket.id,
    title: refused.subject, workspaceUrl: WORKSPACE_URL, body: 'Closes MIR-645', git: gitStub, dryRun: true })
    .created, null);
});

// D13/MIR-805: `just release <ticket>` gates a release target before a head exists. The five
// preconditions are named and refused one line each, and a new-order release gains the four
// candidate preconditions: verified candidate, candidate tree, behind base and merge content. A
// released-order container keeps the five and skips the four. Nothing is composed or written.
const releaseTicket = overrides => ticket({ id: id(560), identifier: 'MIR-725', status: 'in_progress', stage: 16,
  parent_issue_id: id(600), description: 'Repo: miran248/multica-workspace\nKind: release\n', ...overrides });
const releaseParent = (overrides = {}) => ticket({ id: id(600), identifier: 'MIR-640', status: 'todo',
  assignee_id: agentId('planner'), description: '', ...overrides });
const releaseVerification = (overrides = {}) => ticket({ id: id(561), identifier: 'MIR-724', status: 'done', stage: 15,
  parent_issue_id: id(600), description: 'Repo: miran248/multica-workspace\nKind: verification\n', ...overrides });
const CANDIDATE_HEAD = 'a'.repeat(40);
const VERIFIED_TREE = 'b'.repeat(40);
const OTHER_TREE = 'c'.repeat(40);
const RELEASE_FLOOR = declaredFloor();
const releaseRuntimes = () => [
  { id: id(2), workspace_id: id(1), provider: 'pi', status: 'online', metadata: { cli_version: RELEASE_FLOOR } },
  { id: id(4), workspace_id: id(1), provider: 'dsh', status: 'online', metadata: { cli_version: RELEASE_FLOOR } },
];
const releaseVerdict = (cls, note = 'the verification verdict') => {
  const event = cls === 'deployment' ? 'fail' : 'pass-nopr';
  const to = cls === 'deployment' ? 'in_progress' : 'done';
  return comment(`${line({ event, from: { status: 'in_review', role: 'reviewer' }, to })}\n\nverdict class \`${cls}\`: ${note}`);
};
const candidateComments = ({ cls = 'pass', head = CANDIDATE_HEAD, tree = VERIFIED_TREE, evidence = true } = {}) => [
  ...(evidence ? [comment(`Evidence gathered.\n\n${candidateLine({ head, tree })}`)] : []),
  releaseVerdict(cls),
];

function releasePlatform({ ticket: issue, parent = null, ancestor = null, links = [], runtimes, cli = RELEASE_FLOOR,
  children = null, commentsFor = {} } = {}) {
  const calls = [];
  const state = { runtimes: runtimes ?? releaseRuntimes() };
  const runner = (workspace, ...args) => {
    calls.push(args);
    const [entity, action, sub] = args;
    if (entity === 'issue' && action === 'get') {
      const found = [issue, parent, ancestor].filter(Boolean).find(item => [item.id, item.identifier].includes(args[2]));
      if (!found) throw new Error(`Missing issue ${args[2]}`);
      return { ...found };
    }
    if (entity === 'issue' && action === 'children') return structuredClone(children ?? { stages: [] });
    if (entity === 'issue' && action === 'comment' && sub === 'list') return { comments: structuredClone(commentsFor[args[3]] ?? []) };
    if (entity === 'issue' && action === 'pull-requests') return { pull_requests: structuredClone(links) };
    if (entity === 'workspace' && action === 'get') return { id: id(1), slug: 'fixture', name: 'Fixture' };
    if (entity === 'workspace' && action === 'member') return { members: [{ user_id: id(3), role: 'owner', name: 'owner' }] };
    if (entity === 'runtime' && action === 'list') return structuredClone(state.runtimes);
    if (entity === 'version') return { version: cli };
    throw new Error(`Unexpected command ${args.join(' ')}`);
  };
  return { runner, calls, state };
}

function releaseGit({ refs = ['main', 'MIR-725'], behind = false, trees = {}, mergeTrees = {}, mergeError = null } = {}) {
  const calls = [];
  const treeOf = name => trees[name] ?? VERIFIED_TREE;
  const git = args => {
    calls.push(args);
    if (args[0] === 'rev-parse') {
      const raw = String(args.at(-1));
      const treeName = /^refs\/remotes\/origin\/(.+)\^\{tree\}$/.exec(raw)?.[1];
      if (treeName) {
        if (!refs.includes(treeName)) throw new Error(`unknown ref ${raw}`);
        return `${treeOf(treeName)}\n`;
      }
      const name = /^refs\/remotes\/origin\/(.+)$/.exec(raw)?.[1];
      if (!name || !refs.includes(name)) throw new Error(`unknown ref ${args.at(-1)}`);
      return `${name.toLowerCase()}-sha\n`;
    }
    if (args[0] === 'merge-base') {
      const base = /^refs\/remotes\/origin\/(.+)$/.exec(String(args.at(-2)))?.[1];
      const head = /^refs\/remotes\/origin\/(.+)$/.exec(String(args.at(-1)))?.[1];
      if (behind || !refs.includes(base) || !refs.includes(head)) throw new Error('not an ancestor');
      return '';
    }
    if (args[0] === 'merge-tree') {
      if (mergeError) throw new Error(mergeError);
      const base = /^refs\/remotes\/origin\/(.+)$/.exec(String(args.at(-2)))?.[1];
      const head = /^refs\/remotes\/origin\/(.+)$/.exec(String(args.at(-1)))?.[1];
      if (!refs.includes(base) || !refs.includes(head)) throw new Error('unknown ref');
      return `${mergeTrees[`${base}..${head}`] ?? treeOf(head)}\n`;
    }
    throw new Error(`unexpected git ${args.join(' ')}`);
  };
  return { git, calls };
}

const releaseChildren = (issue = releaseTicket(), verification = releaseVerification()) => ({ stages: [
  { stage: Number(verification?.stage ?? 15), issues: verification ? [verification] : [] },
  { stage: Number(issue.stage ?? 16), issues: [issue] },
] });

const executeReleaseCase = ({ ticket: issue = releaseTicket(), parent = releaseParent(), ancestor = null,
  links = [], runtimes, refs, behind = false, cli, children, commentsFor, trees, mergeTrees, mergeError } = {}) => {
  const verification = releaseVerification();
  const board = children ?? releaseChildren(issue, verification);
  const platform = releasePlatform({ ticket: issue, parent, ancestor, links, runtimes, cli, children: board,
    commentsFor: commentsFor ?? { [verification.id]: candidateComments() } });
  const git = releaseGit({ refs, behind, trees, mergeTrees, mergeError });
  const result = executeRelease({ runner: platform.runner, workspace: 'w', reference: issue.id, git: git.git });
  return { result, platform, git, text: releaseText(result) };
};

const noWrites = platform => {
  for (const args of platform.calls) {
    const commentRead = args[0] === 'issue' && args[1] === 'comment' && args[2] === 'list';
    assert.ok(commentRead || !['status', 'assign', 'comment', 'property'].includes(args[1]) || args[0] === 'workspace',
      `write reached: ${args.join(' ')}`);
  }
};

test('just release prints ready when all five preconditions and the candidate gate hold and writes nothing', () => {
  const { result, platform, text } = executeReleaseCase();
  assert.equal(result.ok, true);
  assert.equal(text, 'ready');
  assert.equal(result.base, 'main');
  assert.equal(result.head, 'MIR-725');
  assert.ok(platform.calls.some(args => args.join(' ') === `issue comment list ${id(561)}`), 'the gate did not read the candidate verification evidence');
  // A merged link is history, not an open pull request.
  assert.equal(executeReleaseCase({ links: [{ number: 169, branch: 'MIR-725', state: 'merged' }], refs: ['main', 'MIR-725'] }).text, 'ready');
  // The recipe writes nothing: every read is a platform or git read and no write endpoint is called.
  assert.ok(platform.calls.some(args => args[0] === 'issue' && args[1] === 'pull-requests'));
  noWrites(platform);
  const source = readAsset('scripts/release.js');
  assert.doesNotMatch(source, /gh pr (?:create|merge)|git (?:push|merge|commit)|issue status|issue assign|issue comment add/);
});

test('candidate PASS fixture opens the release gate on the verified tree and refuses a non-PASS candidate', () => {
  const pass = executeReleaseCase();
  assert.equal(pass.result.ok, true);
  assert.equal(pass.text, 'ready');
  const defect = executeReleaseCase({ commentsFor: { [id(561)]: candidateComments({ cls: 'defect' }) } });
  assert.equal(defect.result.ok, false);
  assert.match(defect.text, /^unmet verified candidate: unverified candidate: verification MIR-724 verdict class defect$/m);
  const unclassed = executeReleaseCase({ commentsFor: { [id(561)]: candidateComments({ evidence: true, cls: 'unverifiable' }) } });
  assert.match(unclassed.text, /^unmet verified candidate: unverified candidate: verification MIR-724 verdict class unverifiable$/m);
});

test('just release names each unmet precondition and MIR-633\'s state refuses before a head exists', () => {
  const kind = executeReleaseCase({ ticket: releaseTicket({ description: 'Repo: miran248/multica-workspace\nKind: delivery\n' }),
    refs: ['MIR-640', 'MIR-725'] });
  assert.equal(kind.result.ok, false);
  assert.match(kind.text, /^unmet release kind: MIR-725 is Kind: delivery, not a release$/m);

  const head = executeReleaseCase({ refs: ['main'] });
  assert.equal(head.result.ok, false);
  assert.match(head.text, /^unmet head branch: origin\/MIR-725 is not on origin/m);

  const base = executeReleaseCase({ refs: ['MIR-725'] });
  assert.match(base.text, /^unmet base branch: origin\/main is not on origin$/m);

  const behind = executeReleaseCase({ refs: ['main', 'MIR-725'], behind: true });
  assert.match(behind.text, /^unmet base branch: origin\/main is not an ancestor of origin\/MIR-725/m);

  const pull = executeReleaseCase({ links: [{ number: 170, branch: 'MIR-725', state: 'open' }], refs: ['main', 'MIR-725'] });
  assert.match(pull.text, /^unmet open pull request: #170 is open on MIR-725/m);

  const missingRuntime = executeReleaseCase({ refs: ['main', 'MIR-725'],
    runtimes: [{ id: id(2), workspace_id: id(1), provider: 'pi', status: 'online', metadata: { cli_version: RELEASE_FLOOR } }] });
  assert.match(missingRuntime.text, /^unmet workspace: .*No online dsh runtime/m);

  const lowFloor = releaseRuntimes();
  lowFloor.find(runtime => runtime.provider === 'dsh').metadata.cli_version = belowFloor();
  const below = executeReleaseCase({ refs: ['main', 'MIR-725'], runtimes: lowFloor });
  assert.match(below.text, /^unmet workspace: .*Platform floor/m);

  // MIR-633's state: a clean head, an open pull request and a behind base refuse; the workspace's
  // two online runtimes do not appear as a line. The same state with the base merged and the link
  // closed is ready, so ADR-0056's two-online workspace never refuses.
  const twoOnline = releaseRuntimes();
  twoOnline.push({ ...twoOnline.find(runtime => runtime.provider === 'dsh'), id: id(8), created_at: '2026-12-12T00:00:00Z' });
  const mir633 = executeReleaseCase({ refs: ['main', 'MIR-725'], behind: true,
    links: [{ number: 164, branch: 'MIR-725', state: 'open' }], runtimes: twoOnline });
  assert.equal(mir633.result.ok, false);
  assert.deepEqual(mir633.result.unmet.map(item => item.key), ['base', 'pull-request', 'behind-base']);
  assert.doesNotMatch(mir633.text, /workspace/);
  const clean = executeReleaseCase({ refs: ['main', 'MIR-725'], runtimes: twoOnline });
  assert.equal(clean.result.ok, true);
  assert.equal(clean.text, 'ready');
});

test('tree-mismatch refusal: each candidate precondition prints one named line and composes nothing', () => {
  const missingVerification = executeReleaseCase({ children: { stages: [{ stage: 16, issues: [releaseTicket()] }] } });
  assert.equal(missingVerification.result.ok, false);
  assert.match(missingVerification.text, /^unmet verified candidate: unverified candidate: no verification child sits below the release$/m);

  const noCandidateLine = executeReleaseCase({ commentsFor: { [id(561)]: candidateComments({ evidence: false }) } });
  assert.equal(noCandidateLine.result.ok, false);
  assert.match(noCandidateLine.text, /^unmet verified candidate: unverified candidate: verification MIR-724 PASS names no `candidate: <head> tree <tree>` line$/m);

  const pending = executeReleaseCase({ children: releaseChildren(releaseTicket(), releaseVerification({ status: 'in_progress' })) });
  assert.equal(pending.result.ok, false);
  assert.match(pending.text, /^unmet verified candidate: unverified candidate: verification MIR-724 is in_progress, not done with a PASS$/m);

  const mismatch = executeReleaseCase({ trees: { 'MIR-725': OTHER_TREE } });
  assert.equal(mismatch.result.ok, false);
  assert.match(mismatch.text, /^unmet candidate tree: candidate tree mismatch: origin\/MIR-725 tree c+ ≠ verified tree b+$/m);
  assert.equal(mismatch.text.match(/^unmet candidate tree:/gm)?.length, 1);

  const behind = executeReleaseCase({ behind: true });
  assert.equal(behind.result.ok, false);
  assert.match(behind.text, /^unmet behind base: behind base: origin\/MIR-725 is behind origin\/main; merge the base into the head before the gate runs$/m);
  assert.equal(behind.text.match(/^unmet behind base:/gm)?.length, 1);

  const merge = executeReleaseCase({ mergeTrees: { 'main..MIR-725': OTHER_TREE } });
  assert.equal(merge.result.ok, false);
  assert.match(merge.text, /^unmet merge content: merge content changed: merging origin\/main and origin\/MIR-725 yields tree c+, verified tree b+$/m);
  assert.equal(merge.text.match(/^unmet merge content:/gm)?.length, 1);

  const conflict = executeReleaseCase({ mergeError: 'CONFLICT' });
  assert.equal(conflict.result.ok, false);
  assert.match(conflict.text, /^unmet merge content: merge content changed: merging origin\/main and origin\/MIR-725 could not be read; verified tree b+$/m);

  for (const item of [missingVerification, noCandidateLine, pending, mismatch, behind, merge, conflict]) noWrites(item.platform);
});

test('released-order release exemption keeps the five preconditions and skips the four candidate ones', () => {
  const release = releaseTicket({ stage: 16 });
  const verificationAbove = releaseVerification({ stage: 17, status: 'backlog' });
  const children = { stages: [
    { stage: 16, issues: [release] },
    { stage: 17, issues: [verificationAbove] },
  ] };
  const ready = executeReleaseCase({ children, commentsFor: {} });
  assert.equal(ready.result.ok, true);
  assert.equal(ready.text, 'ready');
  assert.equal(ready.platform.calls.some(args => args[0] === 'issue' && args[1] === 'comment' && args[2] === 'list'), false,
    'a released-order release read a candidate verification below it');
  assert.deepEqual(ready.result.unmet, []);
  // The four candidate preconditions are skipped outright: a head tree unlike any candidate and a
  // skipped merge content still pass, leaving only the five existing preconditions in force.
  const skipped = executeReleaseCase({ children, commentsFor: {}, trees: { 'MIR-725': OTHER_TREE } });
  assert.equal(skipped.result.ok, true);
  assert.equal(skipped.text, 'ready');
  const fiveOnly = executeReleaseCase({ children, commentsFor: {}, behind: true });
  assert.equal(fiveOnly.result.ok, false);
  assert.deepEqual(fiveOnly.result.unmet.map(item => item.key), ['base']);
  assert.doesNotMatch(fiveOnly.text, /^unmet (?:verified candidate|candidate tree|behind base|merge content):/m);
  // Negative: the same board with verification below the release is new order and withholds.
  const newOrder = executeReleaseCase({ children: releaseChildren(release, releaseVerification({ status: 'backlog' })),
    commentsFor: { [id(561)]: [] } });
  assert.equal(newOrder.result.ok, false);
  assert.match(newOrder.text, /^unmet verified candidate: unverified candidate: verification MIR-724 is backlog, not done with a PASS$/m);
});

test('post-merge readback fixture pins the fields and accepts only equal trees with a converged catalogue', () => {
  assert.deepEqual(READBACK_FIELDS, ['merge sha', 'merge tree', 'verified tree', 'verified tree equality',
    'host candidate digest', 'installed digest', 'rollback target', 'catalogue sync']);
  const evidence = { mergeSha: 'e'.repeat(40), mergeTree: VERIFIED_TREE, verifiedTree: VERIFIED_TREE, catalogue: 'converged' };
  const accepted = readbackDecision(evidence);
  assert.equal(accepted.accepted, true);
  assert.equal(accepted.row, 'accepted');
  for (const field of ['merge sha', 'merge tree', 'verified tree', 'verified tree equality', 'catalogue sync'])
    assert.ok(accepted.block.includes(`${field}:`), `readback block has no ${field}`);
  assert.match(accepted.block, /verified tree equality: equal/);
  // A merge tree unlike the verified tree records both values and applies no accepted row.
  const mismatch = readbackDecision({ ...evidence, mergeTree: OTHER_TREE });
  assert.equal(mismatch.accepted, false);
  assert.equal(mismatch.row, null);
  assert.ok(mismatch.block.includes(`merge tree: ${OTHER_TREE}`));
  assert.ok(mismatch.block.includes(`verified tree: ${VERIFIED_TREE}`));
  assert.match(mismatch.block, /verified tree equality: differ/);
  assert.ok(mismatch.findings.some(finding => /tree mismatch/.test(finding)));
  // A catalogue delta is a disagreement too: no accepted row, the delta named.
  const delta = readbackDecision({ ...evidence, catalogue: '2 operations pending' });
  assert.equal(delta.accepted, false);
  assert.equal(delta.row, null);
  assert.match(delta.block, /catalogue sync: 2 operations pending/);
});

test('host candidate pin separation fixture keeps the default pin untouched and reads the installed digest back', () => {
  const host = { isolated: true, candidateTag: 'candidate-tree-abc', candidateDigest: 'sha256:candidate',
    defaultPin: 'sha256:previous', installedDigest: 'sha256:candidate', rollbackTarget: 'sha256:previous' };
  const evidence = { mergeSha: 'e'.repeat(40), mergeTree: VERIFIED_TREE, verifiedTree: VERIFIED_TREE, catalogue: 'converged' };
  const accepted = readbackDecision({ ...evidence, host });
  assert.equal(accepted.accepted, true);
  assert.match(accepted.block, /host candidate digest: sha256:candidate/);
  assert.match(accepted.block, /installed digest: sha256:candidate/);
  assert.match(accepted.block, /rollback target: sha256:previous/);
  // Negative: the candidate shares the default pin and was not run in isolation.
  const shared = readbackDecision({ ...evidence, host: { ...host, candidateTag: host.defaultPin } });
  assert.equal(shared.accepted, false);
  assert.equal(shared.row, null);
  assert.ok(shared.findings.some(finding => /pin separation/.test(finding)));
  const notIsolated = readbackDecision({ ...evidence, host: { ...host, isolated: false } });
  assert.equal(notIsolated.accepted, false);
  assert.equal(notIsolated.row, null);
  assert.ok(notIsolated.findings.some(finding => /isolated sandbox/.test(finding)));
  // Negative: an installed digest unlike the candidate records both digests and the rollback target.
  const mismatch = readbackDecision({ ...evidence, host: { ...host, installedDigest: 'sha256:other' } });
  assert.equal(mismatch.accepted, false);
  assert.equal(mismatch.row, null);
  assert.match(mismatch.block, /host candidate digest: sha256:candidate/);
  assert.match(mismatch.block, /installed digest: sha256:other/);
  assert.match(mismatch.block, /rollback target: sha256:previous/);
  assert.ok(mismatch.findings.some(finding => /host pin mismatch/.test(finding)
    && finding.includes('sha256:other') && finding.includes('sha256:candidate') && finding.includes('sha256:previous')));
  // Negative: absent digests do not compare equal; the missing pair refuses the block.
  const noDigests = readbackDecision({ ...evidence, host: { ...host, candidateDigest: undefined, installedDigest: undefined } });
  assert.equal(noDigests.accepted, false);
  assert.equal(noDigests.row, null);
  assert.ok(noDigests.findings.some(finding => /host candidate digest/.test(finding)));
  assert.ok(noDigests.findings.some(finding => /installed digest/.test(finding)));
  // Negative: a missing default pin leaves pin separation unproven.
  const noDefaultPin = readbackDecision({ ...evidence, host: { ...host, defaultPin: undefined } });
  assert.equal(noDefaultPin.accepted, false);
  assert.equal(noDefaultPin.row, null);
  assert.ok(noDefaultPin.findings.some(finding => /pin separation/.test(finding)));
});

test('a nested release reads its parent container\'s branch as its base', () => {
  const grandparent = ticket({ id: id(550), identifier: 'MIR-600', status: 'todo', assignee_id: agentId('planner'), description: '' });
  const nestedParent = releaseParent({ parent_issue_id: id(550) });
  // Only the parent container's branch is on origin: a fall back to main would refuse the base.
  const nested = executeReleaseCase({ parent: nestedParent, ancestor: grandparent, refs: ['MIR-600', 'MIR-725'] });
  assert.equal(nested.result.ok, true);
  assert.equal(nested.result.base, 'MIR-600');
  assert.notEqual(nested.result.base, 'main');
  assert.ok(nested.git.calls.some(args => args[0] === 'merge-base'
    && args.includes('refs/remotes/origin/MIR-600') && args.includes('refs/remotes/origin/MIR-725')));
  assert.ok(nested.platform.calls.some(args => args[0] === 'issue' && args[1] === 'get' && args[2] === id(550)),
    'the nested release did not read the parent ancestry');
});

test('just verify prints the candidate head, tree and verdict and refuses a non-verification or open work', () => {
  const container = ticket({ id: id(700), identifier: 'MIR-60', status: 'in_progress', description: 'Repo: r' });
  const verification = releaseVerification({ id: id(701), identifier: 'MIR-61', parent_issue_id: id(700), status: 'in_progress', stage: 3 });
  const doneWork = ticket({ id: id(702), identifier: 'MIR-62', status: 'done', parent_issue_id: id(700), stage: 2, description: 'Kind: delivery' });
  const openWork = ticket({ id: id(703), identifier: 'MIR-63', status: 'todo', parent_issue_id: id(700), stage: 2, description: 'Kind: delivery' });
  const verifyPlatform = ({ issue = verification, parent = container, children = { stages: [{ stage: 2, issues: [doneWork] }] }, comments = candidateComments() } = {}) => {
    const calls = [];
    const runner = (workspace, ...args) => {
      calls.push(args);
      const [entity, action, sub] = args;
      if (entity === 'issue' && action === 'get') {
        const found = [issue, parent].find(item => item && [item.id, item.identifier].includes(args[2]));
        if (found) return { ...found };
        throw new Error(`Missing issue ${args[2]}`);
      }
      if (entity === 'issue' && action === 'children') return structuredClone(children);
      if (entity === 'issue' && action === 'comment' && sub === 'list') return { comments: structuredClone(comments) };
      throw new Error(`Unexpected command ${args.join(' ')}`);
    };
    return { runner, calls };
  };
  const verifyGit = () => {
    const calls = [];
    const git = args => {
      calls.push(args);
      if (args[0] !== 'rev-parse') throw new Error(`unexpected git ${args.join(' ')}`);
      const raw = String(args.at(-1));
      if (raw === 'refs/remotes/origin/MIR-60') return `${CANDIDATE_HEAD}\n`;
      if (raw === 'refs/remotes/origin/MIR-60^{tree}') return `${VERIFIED_TREE}\n`;
      throw new Error(`unknown ref ${raw}`);
    };
    return { git, calls };
  };
  const platform = verifyPlatform();
  const git = verifyGit();
  const result = executeVerify({ runner: platform.runner, workspace: 'w', reference: verification.id, git: git.git });
  assert.equal(result.candidate.head, CANDIDATE_HEAD);
  assert.equal(result.candidate.tree, VERIFIED_TREE);
  assert.equal(result.verdict, 'pass');
  assert.equal(result.text, `candidate: ${CANDIDATE_HEAD} tree ${VERIFIED_TREE}\nverdict: PASS`);
  for (const args of platform.calls) assert.ok(!['comment', 'assign', 'property'].includes(args[1])
    || (args[0] === 'issue' && args[1] === 'comment' && args[2] === 'list'), `write reached: ${args.join(' ')}`);
  // A non-PASS verdict prints its class, and no completion record prints none.
  assert.match(executeVerify({ runner: verifyPlatform({ comments: candidateComments({ cls: 'defect' }) }).runner,
    workspace: 'w', reference: verification.id, git: git.git }).text, /verdict: defect$/m);
  assert.match(executeVerify({ runner: verifyPlatform({ comments: [comment(candidateLine({ head: CANDIDATE_HEAD, tree: VERIFIED_TREE }))] }).runner,
    workspace: 'w', reference: verification.id, git: git.git }).text, /verdict: none$/m);
  // Refuses a ticket that is not Kind: verification and a container whose work is still open.
  const delivery = ticket({ id: id(710), identifier: 'MIR-70', description: 'Repo: r\nKind: delivery\n' });
  assert.throws(() => executeVerify({ runner: verifyPlatform({ issue: delivery }).runner, workspace: 'w',
    reference: delivery.id, git: git.git }), /not a verification/);
  const containerOnly = ticket({ id: id(711), identifier: 'MIR-71', description: 'Repo: r' });
  assert.throws(() => executeVerify({ runner: verifyPlatform({ issue: containerOnly }).runner, workspace: 'w',
    reference: containerOnly.id, git: git.git }), /not a verification/);
  assert.throws(() => executeVerify({ runner: verifyPlatform({ children: { stages: [{ stage: 2, issues: [openWork] }] } }).runner,
    workspace: 'w', reference: verification.id, git: git.git }), /has open work \(MIR-63\)/);
  // Negative: an open unstaged child holds the container open too.
  const unstagedOpen = ticket({ id: id(704), identifier: 'MIR-64', status: 'todo', parent_issue_id: id(700), description: 'Kind: delivery' });
  assert.throws(() => executeVerify({ runner: verifyPlatform({ children: { stages: [{ stage: 2, issues: [doneWork] }],
    unstaged: [unstagedOpen] } }).runner, workspace: 'w', reference: verification.id, git: git.git }), /has open work \(MIR-64\)/);
  // The candidate line is one line and the one carrier: an inline mention is not evidence.
  assert.deepEqual(candidateOf([comment(`Evidence\n\n${candidateLine({ head: CANDIDATE_HEAD, tree: VERIFIED_TREE })}`)]),
    { head: CANDIDATE_HEAD, tree: VERIFIED_TREE });
  assert.equal(candidateOf([comment(`We mention candidate: ${CANDIDATE_HEAD} tree ${VERIFIED_TREE} inline.`)]), null);
});

test('the release lane states the act order preconditions first and cites the recipe', () => {
  const release = readAsset('roles/release.md');
  const order = ["read the target's preconditions", 'compose the head', 'open\n  the pull request', 'take the `delivered` row'];
  let previous = -1;
  for (const phrase of order) {
    const index = release.indexOf(phrase);
    assert.ok(index > previous, `roles/release.md: ${JSON.stringify(phrase)} is missing or out of order`);
    previous = index;
  }
  assert.match(release, /`just release <ticket>`/);
  assert.match(readAsset('docs/factory.md'), /`just release <ticket>`/);
});

// P3's brief half. The five briefs are the roles and the shared contract; the four skills that
// routed cite the table where they routed. The guide's half is the graph stage's, because the
// guide renders the workflow's columns.
const BRIEFS = ['roles/general.md', 'roles/implementer.md', 'roles/planner.md', 'roles/release.md',
  'roles/reviewer.md', 'shared/instructions.md'];
const ROUTING_SKILLS = ['skills/code-review/SKILL.md', 'skills/to-spec/SKILL.md',
  'skills/to-tickets/SKILL.md'];
// A route is an arrow into a position or a base. The skills' prose arrows — "what it is → how to
// fix" — are not routes, so the check names the vocabulary an arrow must point at.
const ROUTE_ARROW = /→\s*`?(?:backlog|todo|in_progress|in_review|blocked|done|cancelled|epic_progress|spec_progress|spec_review|agent_progress|agent_review|human_progress|human_review|release_progress|release_review|host_progress|host_review|verify_progress|verify_review|awaiting_merge|main)`?/;
const HAND_WRITTEN = /multica issue (?:status|assign)\b/;

/** A brief states no transition: it cites the table, carries no arrow route, no next/back status,
 *  no retired label, and no hand-written position or assignee. */
function briefViolations(files) {
  const violations = [];
  for (const [path, text] of Object.entries(files)) {
    if (!text.includes('routes/table.json')) violations.push(`${path}: does not cite routes/table.json`);
    if (ROUTE_ARROW.test(text)) violations.push(`${path}: states a route arrow`);
    if (/\bnext_status\b|\bback_status\b/.test(text)) violations.push(`${path}: names a next/back status`);
    if (/\bready-for-agent\b/.test(text)) violations.push(`${path}: names the retired label`);
    if (HAND_WRITTEN.test(text)) violations.push(`${path}: writes a position or an assignee by hand`);
  }
  return violations;
}

test('P3 the briefs cue the table and state no transition of their own', () => {
  const files = Object.fromEntries([...BRIEFS, ...ROUTING_SKILLS].map(path => [path, readAsset(path)]));
  assert.deepEqual(briefViolations(files), []);
  // A reintroduced route sentence is the prose this assertion exists to fail.
  assert.notDeepEqual(briefViolations({ ...files,
    'roles/reviewer.md': `${files['roles/reviewer.md']}\n- FAIL: \`in_progress\` → \`in_review\`.\n` }), []);
  // A hand-written position or assignee is the write the recipe owns.
  assert.notDeepEqual(briefViolations({ ...files,
    'roles/implementer.md': `${files['roles/implementer.md']}\nmultica issue assign <ticket> --to-id <reviewer>\n` }), []);
  // A brief that stopped citing the table has nothing left to route by.
  assert.notDeepEqual(briefViolations({ ...files,
    'roles/general.md': files['roles/general.md'].replace('routes/table.json', 'the board') }), []);
  // The arrow check reads a route, not a prose arrow: code-review's smell line stays legal.
  assert.deepEqual(briefViolations({ 'skills/code-review/SKILL.md': `${files['skills/code-review/SKILL.md']}\n→ rename it; \`routes/table.json\`` }), []);
});

// P5's declaration is the spec's exact text, so a drifted option, order, type or sentence fails.
const DECLARED_PROPERTY = {
  name: 'hold-reason',
  type: 'select',
  description: 'Why a ticket is blocked. Written only by the stuck route.',
  options: ['needs-info', 'needs-decision', 'external', 'host-unreachable'],
};
const SAME = (left, right) => JSON.stringify(left) === JSON.stringify(right);

/** The catalogue declares exactly one property, the two triage rows declare its operations, and
 *  the string `hold-reason` appears as a value writer only in the route tool. */
function propertyViolations({ catalogue: subject, table: subjectTable, scripts }) {
  const violations = [];
  const declared = subject.properties ?? {};
  if (Object.keys(declared).join() !== 'hold-reason') violations.push(`catalogue: properties are ${Object.keys(declared).join(', ') || 'none'}`);
  if (!SAME(declared['hold-reason'], DECLARED_PROPERTY)) violations.push('catalogue: the hold-reason declaration drifted');
  const stuck = subjectTable.routes.find(route => route.event === 'stuck');
  const cleared = subjectTable.routes.find(route => route.event === 'cleared');
  if (!SAME(stuck?.property, { name: 'hold-reason', op: 'set' })) violations.push('table: stuck does not set hold-reason');
  if (!SAME(cleared?.property, { name: 'hold-reason', op: 'clear' })) violations.push('table: cleared does not clear hold-reason');
  const writers = Object.entries(scripts)
    .filter(([, text]) => text.includes('hold-reason') && /(['"]property['"],\s*['"](?:set|unset)['"]|issue property (?:set|unset))/.test(text))
    .map(([path]) => path);
  if (writers.join() !== 'scripts/route.js') violations.push(`hold-reason is written by ${writers.join(', ') || 'nothing'}`);
  return violations;
}

test('P5 the catalogue declares the blocked reason, and only the route writes it', () => {
  const scripts = Object.fromEntries(readdirSync(join(ROOT, 'scripts')).filter(name => name.endsWith('.js'))
    .map(name => [`scripts/${name}`, readAsset(`scripts/${name}`)]));
  const files = { catalogue, table, scripts };
  assert.deepEqual(propertyViolations(files), []);
  // A second property is the second carrier of a blocked reason.
  const second = structuredClone(catalogue);
  second.properties['blocked-reason'] = { ...DECLARED_PROPERTY, name: 'blocked-reason' };
  assert.notDeepEqual(propertyViolations({ ...files, catalogue: second }), []);
  // A value write outside the route tool is the hand-written reason the property exists to stop.
  assert.notDeepEqual(propertyViolations({ ...files, scripts: { ...scripts,
    'scripts/deploy.js': `${scripts['scripts/deploy.js']}\ncall('issue', 'property', 'set', ticket, '--name', 'hold-reason', '--value', 'external');\n` } }), []);
  // The four options in the spec's order, and no other.
  const reordered = structuredClone(catalogue);
  reordered.properties['hold-reason'].options.reverse();
  assert.notDeepEqual(propertyViolations({ ...files, catalogue: reordered }), []);
  // The operation is the row's, so a table without its `clear` leaves the reason behind.
  const stale = structuredClone(table);
  delete stale.routes.find(route => route.event === 'cleared').property;
  assert.notDeepEqual(propertyViolations({ ...files, table: stale }), []);
  // The route reads the declaration rather than a second copy of the four options.
  assert.deepEqual(holdReasonOptions(), DECLARED_PROPERTY.options);

  // The schema is this stage's carrier too: the block is closed, and `triage` is required on every
  // label so the injected map's `triage === true` predicate cannot drop one whose flag is absent.
  const validate = new Ajv2020({ strict: false }).compile(JSON.parse(readAsset('schemas/catalog.schema.json')));
  assert.equal(validate(catalogue), true, JSON.stringify(validate.errors));
  const unknown = structuredClone(catalogue);
  unknown.properties['hold-reason'].colour = '#000000';
  assert.equal(validate(unknown), false, 'an unknown property key is accepted');
  const missing = structuredClone(catalogue);
  delete missing.properties['hold-reason'].options;
  assert.equal(validate(missing), false, 'a property without options is accepted');
  const unflagged = structuredClone(catalogue);
  delete unflagged.labels.bug.triage;
  assert.equal(validate(unflagged), false, 'a label without triage is accepted');
});

// P1b's carrier is the resolved workflow, so it is green only at the head that replaces the graph:
// the Factory's steps are exactly the table's seven positions, each handler none with no edge and
// no presentation, and the catalogue declares no custom status at all.
test('P1b the resolved Factory is exactly the seven positions, each handler none and no custom status', () => {
  const resolved = resolve(syntheticBinding());
  const workflow = resolved.shared.workflows.factory;
  assert.deepEqual(workflow.steps.map(step => step.status_key), table.statuses);
  for (const step of workflow.steps) {
    assert.equal(step.handler.type, 'none', `${step.status_key}: a handler remains`);
    assert.equal(step.next_status_key ?? null, null, `${step.status_key}: a next remains`);
    assert.equal(step.back_status_key ?? null, null, `${step.status_key}: a back remains`);
    assert.equal(step.new_status ?? null, null, `${step.status_key}: a presentation remains`);
  }
  // The catalogue binds one workflow and declares no step for Default, which is the platform's and
  // keeps accepting every status it is handed (ADR-0017). No custom status is declared anywhere.
  assert.deepEqual(Object.keys(resolved.shared.workflows), ['factory']);
  for (const [key, item] of Object.entries(resolved.shared.workflows))
    assert.deepEqual(item.steps.filter(step => step.new_status), [], `${key}: a custom status is declared`);

  // The assertion is driven from the table's carrier, so a workflow that adds a position, a
  // handler or an edge fails here rather than at review.
  const mutate = change => { const copy = structuredClone(workflow); change(copy); return copy; };
  const violations = candidate => {
    const lines = [];
    if (JSON.stringify(candidate.steps.map(step => step.status_key)) !== JSON.stringify(table.statuses))
      lines.push('the steps are not the table statuses');
    for (const step of candidate.steps) {
      if (step.handler.type !== 'none') lines.push(`${step.status_key}: handler`);
      if (step.next_status_key || step.back_status_key) lines.push(`${step.status_key}: edge`);
      if (step.new_status) lines.push(`${step.status_key}: presentation`);
    }
    return lines;
  };
  assert.deepEqual(violations(workflow), []);
  assert.notDeepEqual(violations(mutate(copy => { copy.steps[0].handler = { type: 'agent', role: 'planner' }; })), []);
  assert.notDeepEqual(violations(mutate(copy => { copy.steps[1].next_status_key = 'in_progress'; })), []);
  assert.notDeepEqual(violations(mutate(copy => { copy.steps[2].new_status = { name: 'Work', category: 'started' }; })), []);
  assert.notDeepEqual(violations(mutate(copy => { copy.steps.pop(); })), []);
});

// P3's guide half. The guide is prose with two generated blocks; a route stated in the prose is the
// second carrier the table removes, so the authored text carries no arrow route, no next/back and
// no retired label, cites the table, and keeps no authored promotion table.
function guideProse(text) {
  return text
    .replace(/<!-- factory:graph:start[\s\S]*?<!-- factory:graph:end -->/g, '')
    .replace(/<!-- factory:columns:start[\s\S]*?<!-- factory:columns:end -->/g, '');
}

function guideViolations(text) {
  const violations = [];
  const prose = guideProse(text);
  if (!prose.includes('routes/table.json')) violations.push('the guide does not cite routes/table.json');
  if (ROUTE_ARROW.test(prose)) violations.push('the guide states a route arrow');
  if (/\bnext_status\b|\bback_status\b/.test(prose)) violations.push('the guide names a next/back status');
  if (/\bready-for-agent\b/.test(prose)) violations.push('the guide names the retired label');
  // No authored promotion table: the rows are the table's, and the guide cites it instead.
  if (/^\|\s*Epic labels\s*\|/m.test(prose)) violations.push('the guide carries an authored promotion table');
  if (/^\|\s*Epic labels\s*\|\s*Ticket\s*\|\s*Lane\s*\|/m.test(text)) violations.push('the guide carries an authored promotion table');
  if (/\bthe promotion table in `roles\/planner\.md`\b/.test(prose)) violations.push('the guide points at a promotion table the Planner no longer has');
  return violations;
}

test('P3 the guide cites the table and states no transition of its own', () => {
  const text = readAsset('docs/factory.md');
  assert.deepEqual(guideViolations(text), []);
  // The three failures the assertion exists for.
  assert.notDeepEqual(guideViolations(`${text}\n- FAIL: \`in_progress\` → \`in_review\`.\n`), []);
  assert.notDeepEqual(guideViolations(`${text}\n## Copy\n\n| Epic labels | Ticket | Lane |\n| --- | --- | --- |\n| any | delivery | \`agent_progress\` |\n`), []);
  assert.notDeepEqual(guideViolations(`${text}\n- Promote with \`ready-for-agent\`.\n`), []);
  assert.notDeepEqual(guideViolations(text.replaceAll('routes/table.json', 'the board')), []);
  // A stripped image of the guide — one that lost its generated blocks — still carries the prose,
  // so the exception is the rendering and not the rule.
  assert.deepEqual(guideViolations(text.replace(/<!-- factory:graph:start[\s\S]*?<!-- factory:graph:end -->/, '')), []);
});

// A1: just file publishes the closing pair verification below release and the release highest and
// last; a new set is never published in the released order the bootstrap exemption is read in.
test('just file publishes verification below release and refuses the released order', () => {
  const epic = { id: id(1200), identifier: 'MIR-60', project_id: id(9), description: 'Repo: r' };
  const parts = {
    title: 'A pair child', parent: 'MIR-60', owner: 'implementer', repository: 'miran248/multica-workspace',
    goal: 'The closing pair sits in the new order.', acceptance: ['The pair publishes verification first.'],
    traps: ['A released-order pair is refused.'], non_goals: ['No new kind.'],
  };
  const board = stages => ({ stages });
  const sibling = (identifier, kind, status = 'backlog') => ({
    id: id(1300), identifier, status, description: `Repo: r\nKind: ${kind}\n`,
  });
  const runner = siblings => (workspace, ...args) => {
    if (args[0] === 'issue' && args[1] === 'get' && args[2] === 'MIR-60') return { ...epic };
    if (args[0] === 'issue' && args[1] === 'children') return structuredClone(siblings);
    if (args[0] === 'issue' && args[1] === 'create') return { id: id(1400), identifier: 'MIR-61' };
    throw new Error(`Unexpected command ${args.join(' ')}`);
  };
  // Publishing in stage order: the verification at a stage below the release, then the release
  // highest and last — both accepted, and the verification's surface is its container's branch.
  const empty = board([]);
  const filedVerification = executeFile(planFile({ ...parts, kind: 'verification', stage: '3' }),
    { runner: runner(empty), workspace: 'w', dryRun: true });
  assert.equal(filedVerification.base, 'MIR-60');
  const withVerification = board([{ stage: 3, issues: [sibling('MIR-61', 'verification')] }]);
  const filedRelease = executeFile(planFile({ ...parts, kind: 'release', stage: '4' }),
    { runner: runner(withVerification), workspace: 'w', dryRun: true });
  assert.equal(filedRelease.base, 'main');
  // The released order is refused outright: a verification above or beside an open release, and a
  // release below or beside an open verification. The same-stage case is a pair published in
  // neither order, which leaves the release withheld forever (the gate reads only a lower
  // verification), so the boundary is refused too.
  const withRelease = board([{ stage: 4, issues: [sibling('MIR-62', 'release')] }]);
  assert.throws(() => executeFile(planFile({ ...parts, kind: 'verification', stage: '5' }),
    { runner: runner(withRelease), workspace: 'w', dryRun: true }), /a verification child sits below its release/);
  assert.throws(() => executeFile(planFile({ ...parts, kind: 'verification', stage: '4' }),
    { runner: runner(withRelease), workspace: 'w', dryRun: true }), /a verification child sits below its release/);
  assert.throws(() => executeFile(planFile({ ...parts, kind: 'release', stage: '3' }),
    { runner: runner(withVerification), workspace: 'w', dryRun: true }), /the release is the highest and last child/);
  assert.throws(() => executeFile(planFile({ ...parts, kind: 'release', stage: '2' }),
    { runner: runner(withVerification), workspace: 'w', dryRun: true }), /the release is the highest and last child/);
  // The verification is the epic's second-highest stage, above every work child.
  const withWork = board([{ stage: 3, issues: [sibling('MIR-63', 'delivery')] }]);
  assert.throws(() => executeFile(planFile({ ...parts, kind: 'verification', stage: '3' }),
    { runner: runner(withWork), workspace: 'w', dryRun: true }), /second-highest stage/);
  // A terminal pair from an earlier iteration is history, not an open sibling: the next iteration's
  // pair publishes in the new order above it.
  const past = board([
    { stage: 3, issues: [sibling('MIR-64', 'verification', 'done')] },
    { stage: 4, issues: [sibling('MIR-65', 'release', 'done')] },
  ]);
  assert.equal(executeFile(planFile({ ...parts, kind: 'verification', stage: '5' }),
    { runner: runner(past), workspace: 'w', dryRun: true }).kind, 'verification');
  assert.equal(executeFile(planFile({ ...parts, kind: 'release', stage: '6' }),
    { runner: runner(past), workspace: 'w', dryRun: true }).kind, 'release');
});

/** A verification's completion record: the row and the verdict class its note names. The Reviewer
 *  posts the class in the note beside the row the lane applies — `pass-nopr` for a PASS, a `defect`
 *  and an `unverifiable`, `fail` for a `deployment`. */
const verdictRecord = (cls, note = 'the verification verdict') => {
  const event = cls === 'deployment' ? 'fail' : 'pass-nopr';
  const to = cls === 'deployment' ? 'in_progress' : 'done';
  return `${line({ event, from: { status: 'in_review', role: 'reviewer' }, to })}\n\nverdict class \`${cls}\`: ${note}`;
};

test('the verdict class is the word a verification completion record names', () => {
  const at = (content, created_at) => comment(content, created_at);
  assert.equal(verdictOf([comment(verdictRecord('pass'))], table), 'pass');
  assert.equal(verdictOf([comment(verdictRecord('defect'))], table), 'defect');
  assert.equal(verdictOf([comment(verdictRecord('unverifiable'))], table), 'unverifiable');
  assert.equal(verdictOf([comment(verdictRecord('deployment'))], table), 'deployment');
  // The `fail` row is the deployment return even when the note names no class, while a `pass-nopr`
  // note that names no class is not a PASS.
  const bareFail = `${line({ event: 'fail', from: { status: 'in_review', role: 'reviewer' }, to: 'in_progress' })}\n\nA6 not met at the host`;
  assert.equal(verdictOf([comment(bareFail)], table), 'deployment');
  const unclassed = `${line({ event: 'pass-nopr', from: { status: 'in_review', role: 'reviewer' }, to: 'done' })}\n\nall criteria met`;
  assert.equal(verdictOf([comment(unclassed)], table), null);
  // A quoted record below the comment's first line is inert, an empty timeline has no class, and a
  // later completion replaces an earlier one — a deployment retry that then PASSes is a PASS.
  assert.equal(verdictOf([comment(`A narrative.\n\n${verdictRecord('pass')}`)], table), null);
  assert.equal(verdictOf([], table), null);
  assert.equal(verdictOf([at(verdictRecord('deployment'), '2026-12-10T00:00:00Z'), at(verdictRecord('pass'), '2026-12-10T01:00:00Z')], table), 'pass');
});

// A2, A5: the closing pair is candidate verification then the release. The verification promotes
// once every work child is terminal and its PASS is the one fact that opens the release's stage; a
// completed ticket with any other class withholds it, and the withheld release names the class.
test('candidate PASS promotes the verification first and the release only on a PASS', () => {
  const stage = (number, issues) => ({ stage: number, issues });
  const child = overrides => ({ ...ticket(overrides), identifier: overrides.identifier });
  const context = { agents, human, humanName, records: [] };
  const work = child({ id: id(1001), identifier: 'MIR-30', status: 'done', description: 'Kind: delivery' });
  const verification = child({ id: id(1002), identifier: 'MIR-31', status: 'backlog', description: 'Kind: verification' });
  const release = child({ id: id(1003), identifier: 'MIR-32', status: 'backlog', description: 'Kind: release' });
  const board = (verificationStatus = 'backlog') => ({ stages: [
    stage(2, [work]), stage(3, [{ ...verification, status: verificationStatus }]), stage(4, [release]),
  ] });
  // Work terminal: the frontier is the verification's stage — the release waits above it.
  const first = planPromotion({ table, context, children: board() });
  assert.equal(first.stage, 3);
  assert.deepEqual(first.plans.map(plan => plan.ticket), [verification.id]);
  assert.deepEqual(first.skipped, []);
  // With the verification done and a PASS read, the release promotes.
  const opened = planPromotion({ table, context, children: board('done'), verdict: () => 'pass' });
  assert.equal(opened.stage, 4);
  assert.deepEqual(opened.plans.map(plan => plan.ticket), [release.id]);
  assert.deepEqual(opened.skipped, []);
  // Completing the verification ticket is not a candidate PASS: a defect, an unverifiable and a
  // deployment row promote no release, and the skipped line names the class.
  for (const cls of ['defect', 'unverifiable', 'deployment']) {
    const withheld = planPromotion({ table, context, children: board('done'), verdict: () => cls });
    assert.equal(withheld.stage, 4);
    assert.deepEqual(withheld.plans, []);
    assert.deepEqual(withheld.skipped, [{ identifier: release.identifier, reason: `withheld: verification ${verification.identifier} verdict class ${cls}` }]);
    assert.match(promotionText(withheld), new RegExp(`^skipped ${release.identifier}: withheld: verification ${verification.identifier} verdict class ${cls}$`, 'm'));
  }
  // A completed verification whose record names no class is not a PASS either, and a cancelled
  // verification never opens the release.
  assert.match(promotionText(planPromotion({ table, context, children: board('done'), verdict: () => null })),
    /verdict class unrecorded/);
  assert.deepEqual(planPromotion({ table, context, children: board('cancelled'), verdict: () => 'pass' }).plans, []);
});

test('just close withholds the release on a non-PASS verdict and names the class in its skipped line', () => {
  const stage = (number, issues) => ({ stage: number, issues });
  const child = overrides => ({ ...ticket(overrides), identifier: overrides.identifier });
  const epic = child({ id: id(1010), identifier: 'MIR-40', status: 'in_progress', assignee_id: null, description: 'Repo: r' });
  const work = child({ id: id(1011), identifier: 'MIR-41', status: 'done', description: 'Kind: delivery' });
  const verification = child({ id: id(1012), identifier: 'MIR-42', status: 'done', description: 'Kind: verification' });
  const release = child({ id: id(1013), identifier: 'MIR-43', status: 'backlog', description: 'Kind: release' });
  const children = { stages: [stage(2, [work]), stage(3, [verification]), stage(4, [release])] };
  const defectComments = { [verification.id]: [comment(verdictRecord('defect', 'A2 not met'))] };
  // The live close reads the verification's completion record through the platform: no release is
  // promoted, the skipped line names the class, and the one-line answer stays one line.
  const live = platformDouble({ issue: epic, children: structuredClone(children), commentsFor: defectComments });
  const closed = executeClose({ runner: live.runner, workspace: id(1), epic: epic.identifier, task: null });
  assert.deepEqual(live.writes(), []);
  assert.deepEqual(closed.skipped, [{ identifier: 'MIR-43', reason: 'withheld: verification MIR-42 verdict class defect' }]);
  assert.equal(closed.answer.trimEnd(), 'close: stage 3 → none · nothing to promote');
  assert.ok(live.calls.some(args => args.join(' ') === `issue comment list ${verification.id}`), 'the close did not read the verification verdict');
  // --dry-run prints the skipped line naming the class and the same one-line answer.
  const dry = platformDouble({ issue: epic, children: structuredClone(children), commentsFor: defectComments });
  const planned = executeClose({ runner: dry.runner, workspace: id(1), epic: epic.identifier, dryRun: true, task: null });
  assert.match(planned.text, /^skipped MIR-43: withheld: verification MIR-42 verdict class defect$/m);
  assert.equal(planned.text.split('\n').at(-1), 'close: stage 3 → none · nothing to promote');
  assert.deepEqual(dry.writes(), []);
  // A PASS promotes the release in the same one call, and nothing else is written.
  const pass = platformDouble({ issue: epic, children: structuredClone(children),
    commentsFor: { [verification.id]: [comment(verdictRecord('pass'))] } });
  const promoted = executeClose({ runner: pass.runner, workspace: id(1), epic: epic.identifier, task: null });
  assert.equal(promoted.answer.trimEnd(), 'close: stage 3 → stage 4 · MIR-43');
  assert.deepEqual(promoted.plans.map(plan => plan.ticket), [release.id]);
});

test('a candidate defect reworks in the same iteration: no release until a fresh candidate PASSes', () => {
  const stage = (number, issues) => ({ stage: number, issues });
  const child = overrides => ({ ...ticket(overrides), identifier: overrides.identifier });
  const context = { agents, human, humanName, records: [] };
  const work = child({ id: id(1101), identifier: 'MIR-50', status: 'done', description: 'Kind: delivery' });
  const firstVerification = child({ id: id(1102), identifier: 'MIR-51', status: 'done', description: 'Kind: verification' });
  const rework = child({ id: id(1103), identifier: 'MIR-52', status: 'backlog', description: 'Kind: delivery' });
  const fresh = child({ id: id(1104), identifier: 'MIR-53', status: 'backlog', description: 'Kind: verification' });
  const release = child({ id: id(1105), identifier: 'MIR-54', status: 'backlog', description: 'Kind: release' });
  // The defect verdict withholds the release; the close promotes no release and names the class.
  const stopped = planPromotion({ table, context, verdict: () => 'defect',
    children: { stages: [stage(2, [work]), stage(3, [firstVerification]), stage(4, [release])] } });
  assert.equal(stopped.stage, 4);
  assert.deepEqual(stopped.plans, []);
  assert.match(promotionText(stopped), /skipped MIR-54: withheld: verification MIR-51 verdict class defect/);
  // The Planner's rework: a delivery child above the work and below the pair, a fresh verification
  // above it, and the release re-staged above the fresh verification. The rework promotes first and
  // the fresh verification follows; the release is still withheld until the fresh candidate PASSes.
  const reworked = (reworkStatus, verificationStatus) => ({ stages: [
    stage(2, [work]), stage(3, [firstVerification]), stage(4, [{ ...rework, status: reworkStatus }]),
    stage(5, [{ ...fresh, status: verificationStatus }]), stage(6, [release]),
  ] });
  const reworkFirst = planPromotion({ table, context, verdict: () => 'defect', children: reworked('backlog', 'backlog') });
  assert.equal(reworkFirst.stage, 4);
  assert.deepEqual(reworkFirst.plans.map(plan => plan.ticket), [rework.id]);
  const freshFirst = planPromotion({ table, context, verdict: () => 'defect', children: reworked('done', 'backlog') });
  assert.equal(freshFirst.stage, 5);
  assert.deepEqual(freshFirst.plans.map(plan => plan.ticket), [fresh.id]);
  // The fresh verification's PASS is the one that opens the release; the earlier defect row does not
  // block it, and the fresh defect withholds it again.
  const opened = planPromotion({ table, context,
    verdict: verification => (verification.id === fresh.id ? 'pass' : 'defect'), children: reworked('done', 'done') });
  assert.equal(opened.stage, 6);
  assert.deepEqual(opened.plans.map(plan => plan.ticket), [release.id]);
  const withheldAgain = planPromotion({ table, context, verdict: () => 'defect', children: reworked('done', 'done') });
  assert.deepEqual(withheldAgain.plans, []);
  assert.match(promotionText(withheldAgain), /skipped MIR-54: withheld: verification MIR-53 verdict class defect/);
});

// A3: just audit reads the swapped pair in play: work above the pair is named against the lower
// pair stage, a pair beside open work is named, a terminal pair is not the ruler, and the
// released-order pair is the bootstrap exemption rather than drift.
test('just audit reads the swapped pair in play and the released-order bootstrap exemption', () => {
  const row = (identifier, stage, { parent = null, kind = null, status = 'backlog' } = {}) => ({
    id: `${identifier}-id`, identifier, stage, status,
    parent_issue_id: parent ? `${parent}-id` : null,
    description: kind ? `Repo: r\nKind: ${kind}\n` : 'Repo: r\n',
  });
  const epic = (identifier, status = 'in_progress') => row(identifier, null, { status });
  const linesOf = issues => [...slicingDrift(issues)].flatMap(([ticketId, entries]) => {
    const key = issues.find(issue => issue.id === ticketId)?.identifier ?? ticketId;
    return entries.map(([expected, observed]) => `${key}: ${expected} ≠ ${observed}`);
  }).sort();
  // The new order in play: verification below release with open work below it is the rule working.
  assert.deepEqual(linesOf([
    epic('MIR-50'), row('MIR-51', 2, { parent: 'MIR-50', kind: 'delivery', status: 'todo' }),
    row('MIR-52', 3, { parent: 'MIR-50', kind: 'verification' }),
    row('MIR-53', 4, { parent: 'MIR-50', kind: 'release' }),
  ]), []);
  // A work child above the open pair's leading stage — even when it shares the release's stage — is
  // named, and the release beside it is the pair-beside-work line.
  assert.deepEqual(linesOf([
    epic('MIR-60'), row('MIR-61', 3, { parent: 'MIR-60', kind: 'verification' }),
    row('MIR-62', 4, { parent: 'MIR-60', kind: 'delivery', status: 'todo' }),
    row('MIR-63', 4, { parent: 'MIR-60', kind: 'release' }),
  ]), [
    'MIR-62: staged below the pair ≠ stage 4, pair at 3',
    'MIR-63: staged above the open work ≠ stage 4, work at 4',
  ]);
  // A pair child sharing its stage with open work is named.
  assert.deepEqual(linesOf([
    epic('MIR-70'), row('MIR-71', 3, { parent: 'MIR-70', kind: 'verification' }),
    row('MIR-72', 3, { parent: 'MIR-70', kind: 'delivery', status: 'todo' }),
    row('MIR-73', 4, { parent: 'MIR-70', kind: 'release' }),
  ]), ['MIR-71: staged above the open work ≠ stage 3, work at 3']);
  // A terminal pair is not the ruler: the next iteration's work and its new pair above it are silent.
  assert.deepEqual(linesOf([
    epic('MIR-80'), row('MIR-81', 3, { parent: 'MIR-80', kind: 'verification', status: 'done' }),
    row('MIR-82', 4, { parent: 'MIR-80', kind: 'release', status: 'done' }),
    row('MIR-83', 5, { parent: 'MIR-80', kind: 'delivery', status: 'todo' }),
    row('MIR-84', 6, { parent: 'MIR-80', kind: 'verification' }),
    row('MIR-85', 7, { parent: 'MIR-80', kind: 'release' }),
  ]), []);
  // The released-order bootstrap reads as the exemption, never as an order drift line...
  assert.deepEqual(linesOf([
    epic('MIR-90'), row('MIR-91', 2, { parent: 'MIR-90', kind: 'delivery', status: 'todo' }),
    row('MIR-92', 5, { parent: 'MIR-90', kind: 'release' }),
    row('MIR-93', 6, { parent: 'MIR-90', kind: 'verification' }),
  ]), []);
  // ...and the exemption is the order only, not staging: a work child above the released-order pair
  // is still named.
  assert.deepEqual(linesOf([
    epic('MIR-95'), row('MIR-96', 5, { parent: 'MIR-95', kind: 'release' }),
    row('MIR-97', 6, { parent: 'MIR-95', kind: 'delivery', status: 'todo' }),
    row('MIR-98', 7, { parent: 'MIR-95', kind: 'verification' }),
  ]), ['MIR-97: staged below the pair ≠ stage 6, pair at 5']);
});

/* ---------------------------------------------------------------- the declared surfaces */

test('A1 the declared surface table is the closed seventeen-row inventory and validate refuses each malformed shape', () => {
  const surfaces = loadSurfaces(ROOT);
  assert.deepEqual(surfaces.severities, ['P2']);
  assert.equal(surfaces.surfaces.length, 17);
  assert.deepEqual(surfaces.surfaces.map(row => row.id), [
    'ticket-body', 'pull-request-body', 'transition-record', 'stage-close-line', 'candidate-identity',
    'release-readback', 'evidence-block', 'reviewer-verdict', 'finding', 'kickoff-readback',
    'iteration-journal', 'stall-comment', 'cancelled-container-record', 'iterations-ledger-row',
    'loop-charter', 'spec-page', 'epic-body-narrative',
  ]);
  assert.deepEqual(surfaces.surfaces.map(row => row.class).filter(cls => cls === 'template').length, 8);
  assert.deepEqual(surfaces.surfaces.map(row => row.class).filter(cls => cls === 'recipe').length, 6);
  assert.deepEqual(surfaces.surfaces.map(row => row.class).filter(cls => cls === 'free-prose').length, 3);
  const mutate = change => { const copy = structuredClone(surfaces); change(copy); return copy; };
  assert.throws(() => validateSurfaces(mutate(value => { value.surfaces[0].class = 'prose'; })), /Invalid surfaces/);
  assert.throws(() => validateSurfaces(mutate(value => { value.surfaces[1].id = value.surfaces[0].id; })), /duplicate surface id/);
  assert.throws(() => validateSurfaces(mutate(value => { delete value.surfaces[0].carrier; })), /Invalid surfaces/);
  assert.throws(() => validateSurfaces(mutate(value => { delete value.surfaces[0].template; })), /Invalid surfaces/);
  assert.throws(() => validateSurfaces(mutate(value => { value.surfaces[10].template = 'routes/journal.md'; })), /Invalid surfaces/);
  assert.throws(() => validateSurfaces(mutate(value => { value.surfaces[0].slots.push({ ...value.surfaces[0].slots[0] }); })), /Invalid surfaces/);
  assert.throws(() => validateSurfaces(mutate(value => {
    value.surfaces[0].slots[1].name = value.surfaces[0].slots[0].name;
    value.surfaces[0].slots[1].kind = 'machine';
  })), /slot repository repeats/);
  assert.throws(() => validateSurfaces(mutate(value => { value.surfaces.find(row => row.id === 'finding').budgets = ['absent_key']; })), /budget key absent_key is absent/);
});

test('A5 the surface parity guard passes the clean table and fails on every declared mutation', () => {
  const surfaces = loadSurfaces(ROOT);
  const templates = Object.fromEntries(readdirSync(join(ROOT, 'routes'))
    .filter(name => name.endsWith('.md'))
    .map(name => [`routes/${name}`, readAsset(`routes/${name}`)]));
  const recipes = {};
  let current = null;
  for (const source of readAsset('justfile').split('\n')) {
    if (!source.trim()) continue;
    if (!source.startsWith(' ')) {
      const header = /^([a-z][a-z0-9-]*)(?:\s+[^:]*)?:$/.exec(source);
      current = header ? header[1] : null;
      if (current) recipes[current] = [];
      continue;
    }
    if (current) recipes[current].push(source.trim());
  }
  const messageRecipes = Object.entries(recipes).filter(([, commands]) => commands.some(command => {
    const script = /node scripts\/([a-z-]+)\.js/.exec(command);
    if (!script) return false;
    if (script[1] === 'route') return true;
    return /import\s*\{[^}]*\b(?:renderIssue|renderComment|renderTemplate|surfaceTemplate|renderSurface)\b[^}]*\}\s*from\s*'\.\/route\.js'/s
      .test(readAsset(`scripts/${script[1]}.js`));
  })).map(([name]) => name).sort();
  assert.deepEqual(messageRecipes, ['close', 'epic', 'evidence', 'file', 'finding', 'kickoff', 'pr', 'readback', 'route', 'verdict', 'verify']);
  const base = () => ({ surfaces: structuredClone(surfaces), templates: { ...templates }, budgets: { ...budgets },
    renderers: { ...SURFACE_RENDERERS }, messageRecipes: [...messageRecipes] });
  assert.deepEqual(surfaceViolations(base()), []);
  const mutate = change => { const copy = base(); change(copy); return surfaceViolations(copy); };
  assert.ok(mutate(value => { delete value.templates['routes/readback.md']; })
    .some(line => /release-readback: template routes\/readback\.md is missing/.test(line)));
  assert.deepEqual(mutate(value => { value.templates['routes/extra.md'] = '{{x}}\n'; }), ['template file routes/extra.md is absent from the table']);
  assert.ok(mutate(value => { value.templates['routes/finding.md'] = value.templates['routes/finding.md'].replace('{{fix}}', '{{repair}}'); })
    .some(line => /finding: template slots/.test(line)));
  assert.ok(mutate(value => { delete value.renderers.finding; }).some(line => /finding: no renderer in the closed map/.test(line)));
  assert.ok(mutate(value => { value.renderers.extra = () => ''; }).some(line => /renderer extra is absent from the table/.test(line)));
  assert.ok(mutate(value => { delete value.budgets.finding_lines; }).some(line => /finding: budget key finding_lines is absent/.test(line)));
  assert.ok(mutate(value => { value.templates['routes/spec-page.md'] = 'A template.\n'; }).some(line => /spec-page: free-prose row has a template file/.test(line)));
  assert.ok(mutate(value => { value.surfaces.surfaces.find(row => row.id === 'spec-page').template = 'routes/spec-page.md'; })
    .some(line => /spec-page: free-prose row owns a template/.test(line)));
  assert.ok(mutate(value => { value.messageRecipes.push('narrate'); }).some(line => /justfile message recipe narrate is absent from the table/.test(line)));
  assert.ok(mutate(value => { value.messageRecipes = value.messageRecipes.filter(name => name !== 'readback'); })
    .some(line => /release-readback: carrier recipe just readback is absent from the justfile/.test(line)));
  // The renderer supplies exactly the slots its surface declares: a missing or extra slot fails.
  const finding = { severity: 'P2', file: 'scripts/route.js', line: '42', trigger: 'a', consequence: 'b', fix: 'c' };
  assert.doesNotThrow(() => assertSurfaceSlots('finding', finding));
  assert.throws(() => assertSurfaceSlots('finding', { ...finding, extra: 'x' }), /Surface finding: the renderer supplies/);
  const { fix, ...missing } = finding;
  assert.throws(() => assertSurfaceSlots('finding', missing), /Surface finding: the renderer supplies/);
  assert.throws(() => renderSurface('not-a-surface', {}), /Unknown message surface not-a-surface/);
});

test('A2 A6 every new template renders a live-shaped input at its budget, and one line over fails', () => {
  const fixtures = {
    'ticket-body': { repository: 'miran248/multica-workspace', kind: 'delivery', goal: 'Land the declared table.',
      acceptance: 'A1. The table renders.', traps: '- none known', non_goals: '- no runtime.' },
    'pull-request-body': { body: 'The change declares the surfaces.',
      link: '[MIR-831](https://multica.ai/miran248/issues/MIR-831)' },
    'transition-record': { record: '**pass** · `in_review/reviewer` → `done`', note: 'both checks are green' },
    'stage-close-line': { close_line: 'close: stage 8 → stage 9 · MIR-665' },
    'candidate-identity': { candidate: `candidate: ${CANDIDATE_HEAD} tree ${VERIFIED_TREE}`, verdict: 'PASS' },
    'release-readback': { merge_sha: 'e'.repeat(40), merge_tree: VERIFIED_TREE, verified_tree: VERIFIED_TREE,
      verified_tree_equality: 'equal', host_candidate_digest: 'sha256:candidate', installed_digest: 'sha256:candidate',
      rollback_target: 'sha256:previous', catalogue_sync: 'converged', decision: 'accepted', findings: '' },
    'evidence-block': { ticket: 'MIR-834 (verification)', candidate_line: `candidate: ${CANDIDATE_HEAD} tree ${VERIFIED_TREE}`,
      timestamp: '2026-12-15T13:00:00Z', commands: 'just validate -> exit 0', host_identity: 'host: local',
      state_before: 'uninstalled', state_after: 'installed' },
    'reviewer-verdict': { record: '**pass** · `in_review/reviewer` → `done`', mention: '', class: 'pass',
      criterion: 'none', remedy: 'none', commit: CANDIDATE_HEAD, evidence: 'A1 — green',
      commands: 'just test -> 341 pass', limits: 'offline only' },
    'finding': { severity: 'P2', file: 'scripts/route.js', line: '42', trigger: 'the trigger',
      consequence: 'the consequence', fix: 'the fix' },
    'kickoff-readback': { seat_name: 'owner', seat_id: '00000000-0000-4000-8000-000000000003', role: 'owner',
      mode: 'has-human-release', labels: '`main` is the member\'s merge, and the spec and delivery pull requests merge at the reviewed head by the Reviewer. No child of this epic selects a human implementer or a human spec merge' },
    'stall-comment': { container: 'MIR-640', trigger: 'a stage is open across two heartbeats',
      in_flight: 'spec 1, delivery 2, release 0, merge queue 1', what_was_read: 'children, comments, the charter' },
    'cancelled-container-record': { container: 'MIR-640', children: 'MIR-641, MIR-642', merged: 'MIR-641',
      abandoned: 'MIR-642', reason: 'the programme was abandoned' },
    'iterations-ledger-row': { iteration: '1', spec_child: '[MIR-830](https://multica.ai/miran248/issues/MIR-830)',
      stages: '2–4', verdict: 'pass', link: 'https://multica.ai/miran248/issues/MIR-831' },
    'loop-charter': { destination: 'Ship the programme.', standing_constraints: 'spec agent, release human.',
      decisions_so_far: 'Iteration 1 opened.', not_yet_specified: 'None.', out_of_scope: 'Other repositories.',
      highest_stage_used: '1', readback: '' },
  };
  const overflowSlot = {
    'stage-close-line': 'close_line', 'candidate-identity': 'verdict', 'release-readback': 'findings',
    'evidence-block': 'commands', 'reviewer-verdict': 'evidence', 'finding': 'fix',
    'kickoff-readback': 'labels', 'stall-comment': 'what_was_read',
    'cancelled-container-record': 'reason', 'iterations-ledger-row': 'verdict', 'loop-charter': 'destination',
  };
  const newIds = Object.keys(overflowSlot);
  for (const [id, values] of Object.entries(fixtures)) {
    const rendered = SURFACE_RENDERERS[id](values);
    assert.ok(rendered.trim(), `${id}: rendered nothing`);
    assert.ok(!rendered.includes('{{'), `${id}: unresolved placeholder`);
  }
  assert.equal(SURFACE_RENDERERS['finding'](fixtures.finding), 'P2 — scripts/route.js:42: the trigger; the consequence; the fix\n');
  assert.match(SURFACE_RENDERERS['release-readback'](fixtures['release-readback']), /^verified tree equality: equal$/m);
  assert.match(SURFACE_RENDERERS['release-readback'](fixtures['release-readback']), /^decision: accepted$/m);
  assert.equal(SURFACE_RENDERERS['kickoff-readback'](fixtures['kickoff-readback']).trimEnd(),
    '**Operator state, read back once for the programme.** The `human` seat is **owner** (`00000000-0000-4000-8000-000000000003`), role `owner` — the table\'s `human` role and the workspace\'s approval owner. Mode is `has-human-release` only: `main` is the member\'s merge, and the spec and delivery pull requests merge at the reviewed head by the Reviewer. No child of this epic selects a human implementer or a human spec merge.');
  const hostEvidence = SURFACE_RENDERERS['evidence-block']({ ...fixtures['evidence-block'], candidate_line: '' });
  assert.doesNotMatch(hostEvidence, /^candidate:/m, 'a host act carries no candidate line');
  assert.match(hostEvidence, /^timestamp: 2026-12-15T13:00:00Z$/m);
  // Every new template fails one line past the budget its row names, rather than truncating.
  for (const id of newIds) {
    const row = surfaceRow(id);
    const key = row.budgets.find(name => name.endsWith('_lines'));
    assert.ok(key, `${id}: no line budget declared`);
    const limit = budgets[key];
    const clean = SURFACE_RENDERERS[id](fixtures[id]);
    const lines = clean.replace(/\n+$/, '').split('\n').length;
    assert.ok(lines <= limit, `${id}: live-shaped render is ${lines} lines over ${key}: ${limit}`);
    const extra = limit + 1 - lines;
    const slot = overflowSlot[id];
    const filler = Array.from({ length: extra }, (_, index) => `overflow ${index + 1}`).join('\n');
    const over = { ...fixtures[id], [slot]: fixtures[id][slot] ? `${fixtures[id][slot]}\n${filler}` : filler };
    assert.throws(() => renderSurface(id, over), new RegExp(`routes/budgets.json declares ${key}: ${limit}`), `${id} did not fail over ${key}`);
  }
  // The PR body's prose slot carries its own word ceiling, pinned from both sides.
  const prose = Array.from({ length: budgets.pr_body_words }, () => 'word').join(' ');
  assert.doesNotThrow(() => renderPr({ ticket: prTicket(), workspaceUrl: WORKSPACE_URL, body: prose }));
  assert.throws(() => renderPr({ ticket: prTicket(), workspaceUrl: WORKSPACE_URL, body: `${prose} word` }), /The pull request body is/);
});

test('A4 the free-prose boundary reads once and a carrier teaching a free-prose surface a template fails', () => {
  const guide = readAsset('docs/factory.md');
  const carriers = {
    'docs/factory.md': guide,
    'GLOSSARY.md': readAsset('GLOSSARY.md'),
    'shared/instructions.md': readAsset('shared/instructions.md'),
    ...Object.fromEntries(readdirSync(join(ROOT, 'roles')).filter(name => name.endsWith('.md'))
      .map(name => [`roles/${name}`, readAsset(`roles/${name}`)])),
    ...Object.fromEntries(readdirSync(join(ROOT, 'skills'), { withFileTypes: true })
      .filter(entry => entry.isDirectory())
      .map(entry => [`skills/${entry.name}/SKILL.md`, readAsset(`skills/${entry.name}/SKILL.md`)])),
  };
  assert.deepEqual(boundaryViolations({ guide, carriers }), []);
  // A free-prose surface taught a template fails from the carrier side...
  assert.notDeepEqual(boundaryViolations({ guide, carriers: { ...carriers,
    'skills/pr/SKILL.md': `${carriers['skills/pr/SKILL.md']}\n## Merge Danger\n\nA template.\n` } }), []);
  // ...and a template file for a free-prose row fails from the table side.
  const surfaces = loadSurfaces(ROOT);
  const templates = Object.fromEntries(readdirSync(join(ROOT, 'routes')).filter(name => name.endsWith('.md'))
    .map(name => [`routes/${name}`, readAsset(`routes/${name}`)]));
  assert.ok(surfaceViolations({ surfaces: structuredClone(surfaces), templates: { ...templates, 'routes/spec-page.md': 'A template.\n' },
    budgets: { ...budgets }, renderers: { ...SURFACE_RENDERERS },
    messageRecipes: ['close', 'epic', 'evidence', 'file', 'finding', 'pr', 'readback', 'route', 'verdict', 'verify'] })
    .some(line => /spec-page: free-prose row has a template file/.test(line)));
  // Losing the guide's one boundary section fails the boundary pin.
  assert.notDeepEqual(boundaryViolations({ guide: guide.replace(/^## Agent message surfaces\n+[\s\S]*?\n\n## /m, '## '), carriers }), []);
});

test('A3 a free-prose surface owns no template, no slots and no renderer, and every budget key exists', () => {
  for (const id of ['iteration-journal', 'spec-page', 'epic-body-narrative']) {
    const row = surfaceRow(id);
    assert.equal(row.class, 'free-prose');
    assert.equal(row.template, undefined);
    assert.equal(row.slots, undefined);
    assert.ok(!Object.hasOwn(SURFACE_RENDERERS, id), `${id}: free prose has a renderer`);
    assert.throws(() => renderSurface(id, {}), /has no renderer/);
    if (row.budgets !== 'none') for (const key of row.budgets) assert.ok(Number.isInteger(budgets[key]) && budgets[key] > 0, key);
  }
  // The existing scripts read their new templates: the rendered bytes are the template render.
  const stage9 = { stage: 9, issues: [{ id: id(2), identifier: 'MIR-665', status: 'backlog' }] };
  const closeLine = 'close: stage 8 → stage 9 · MIR-665';
  assert.equal(renderClose({ children: { stages: [{ stage: 8, issues: [] }, stage9] }, stage: 9, plans: [{ ticket: id(2) }] }),
    renderSurface('stage-close-line', { close_line: closeLine }));
  assert.equal(verifyText({ candidate: { head: CANDIDATE_HEAD, tree: VERIFIED_TREE }, verdict: 'pass' }),
    renderSurface('candidate-identity', { candidate: `candidate: ${CANDIDATE_HEAD} tree ${VERIFIED_TREE}`, verdict: 'PASS' }).trimEnd());
});

/* ---------------------------------------------------------------- the machine-field recipes */

test('A4 just finding is the one renderer of the line and refuses a missing slot, undeclared severity or over-budget wrap', () => {
  const slots = { severity: 'P2', file: 'scripts/route.js', line: '42', trigger: 'the trigger',
    consequence: 'the consequence', fix: 'the fix' };
  const line = renderFinding(slots);
  assert.equal(line, 'P2 — scripts/route.js:42: the trigger; the consequence; the fix');
  assert.ok(isFindingLine(line));
  assert.deepEqual(findingLinesOf(`narrative\n${line}\n- a bullet, not a finding`), [line]);
  assert.throws(() => renderFinding({ ...slots, trigger: ' ' }), /trigger is missing/);
  assert.throws(() => renderFinding({ ...slots, severity: 'P9' }), /not one of the declared severities/);
  // finding_lines: 1 — a newline inside a slot wraps the fact and refuses rather than truncating.
  assert.throws(() => renderFinding({ ...slots, fix: 'line one\nline two' }), /finding_lines: 1/);
  // just finding prints the line and writes nothing.
  assert.match(readAsset('justfile'), /^finding \*args:\n    node scripts\/finding\.js "\$@"$/m);
});

test('A2 just evidence renders the shared verification and host block, reads the candidate line and refuses a missing observation', () => {
  const verification = ticket({ id: id(801), identifier: 'MIR-834', status: 'in_review', parent_issue_id: id(800),
    description: 'Repo: miran248/multica-workspace\nKind: verification\n' });
  const container = ticket({ id: id(800), identifier: 'MIR-829', status: 'in_progress', description: 'Repo: miran248/multica-workspace' });
  const candidateGit = args => {
    if (args[0] !== 'rev-parse') throw new Error(`unexpected git ${args.join(' ')}`);
    return String(args.at(-1)).endsWith('^{tree}') ? `${VERIFIED_TREE}\n` : `${CANDIDATE_HEAD}\n`;
  };
  const observations = { commands: 'just validate -> exit 0', host_identity: 'host: local',
    state_before: 'uninstalled', state_after: 'installed' };
  const now = () => new Date('2026-12-15T13:00:00.000Z');
  const verificationPlatform = platformDouble({ issue: verification, parent: container, children: { stages: [] } });
  const verificationBlock = executeEvidence({ runner: verificationPlatform.runner, workspace: 'w', reference: verification.id,
    git: candidateGit, now, observations });
  assert.equal(verificationBlock.timestamp, '2026-12-15T13:00:00Z');
  assert.equal(verificationBlock.text,
    `ticket: MIR-834 (verification)\ncandidate: ${CANDIDATE_HEAD} tree ${VERIFIED_TREE}\ntimestamp: 2026-12-15T13:00:00Z\n\ncommands:\njust validate -> exit 0\nhost identity: host: local\nstate before: uninstalled\nstate after: installed\n`);
  assert.deepEqual(verificationPlatform.writes(), []);

  // A host act carries no candidate line and reads no git.
  const hostTicket = ticket({ id: id(802), identifier: 'MIR-835', status: 'in_review',
    description: 'Repo: miran248/multica-workspace\nKind: delivery\n' });
  const hostPlatform = platformDouble({ issue: hostTicket });
  const hostBlock = executeEvidence({ runner: hostPlatform.runner, workspace: 'w', reference: hostTicket.id,
    git: () => { throw new Error('a host act reads no git'); }, now, observations });
  assert.equal(hostBlock.kind, 'delivery');
  assert.doesNotMatch(hostBlock.text, /^candidate:/m);
  assert.match(hostBlock.text, /^ticket: MIR-835 \(delivery\)$/m);
  assert.match(hostBlock.text, /^timestamp: 2026-12-15T13:00:00Z$/m);

  // A missing observation field refuses before any platform read or byte.
  const untouched = platformDouble({ issue: hostTicket });
  assert.throws(() => executeEvidence({ runner: untouched.runner, workspace: 'w', reference: hostTicket.id,
    git: () => { throw new Error('no git'); }, now, observations: { ...observations, state_after: '  ' } }),
  /missing observation field state-after/);
  assert.deepEqual(untouched.calls, []);
  // One line past evidence_lines refuses rather than truncating.
  const many = Array.from({ length: 17 }, (_, index) => `command ${index}`).join('\n');
  assert.throws(() => renderEvidence({ ticket: hostTicket, kind: 'delivery', timestamp: '2026-12-15T13:00:00Z',
    ...observations, commands: many }), /evidence_lines: 20/);
});

test('A1 just readback renders the acceptance bytes from the merge, verified tree, host evidence and catalogue sync and writes nothing', () => {
  const epic = ticket({ id: id(820), identifier: 'MIR-829', status: 'in_progress', description: 'Repo: miran248/multica-workspace' });
  const verification = ticket({ id: id(821), identifier: 'MIR-834', status: 'done', stage: 5, parent_issue_id: id(820),
    description: 'Repo: miran248/multica-workspace\nKind: verification\n' });
  const release = ticket({ id: id(822), identifier: 'MIR-835', status: 'done', stage: 6, parent_issue_id: id(820),
    description: 'Repo: miran248/multica-workspace\nKind: release\n' });
  const children = { stages: [{ stage: 5, issues: [verification] }, { stage: 6, issues: [release] }] };
  const MERGE_SHA = 'e'.repeat(40);
  const git = ({ mergeTree = VERIFIED_TREE, missing = false } = {}) => args => {
    if (args[0] !== 'rev-parse') throw new Error(`unexpected git ${args.join(' ')}`);
    if (missing) throw new Error('unknown ref');
    return String(args.at(-1)).endsWith('^{tree}') ? `${mergeTree}\n` : `${MERGE_SHA}\n`;
  };
  const platform = ({ links = [{ number: 220, branch: 'MIR-835', state: 'merged' }], comments = candidateComments() } = {}) =>
    platformDouble({ issue: epic, children, links, commentsFor: { [verification.id]: comments } });
  const acceptedPlatform = platform();
  const accepted = executeReadback({ runner: acceptedPlatform.runner, workspace: 'w', epic: epic.id,
    git: git(), sync: () => ({ operations: [] }) });
  assert.equal(accepted.decision.accepted, true);
  assert.equal(accepted.decision.row, 'accepted');
  assert.equal(accepted.text, `merge sha: ${MERGE_SHA}
merge tree: ${VERIFIED_TREE}
verified tree: ${VERIFIED_TREE}
verified tree equality: equal
host candidate digest: none
installed digest: none
rollback target: none
catalogue sync: converged

decision: accepted
`);
  for (const field of READBACK_FIELDS) assert.ok(accepted.text.includes(`${field}:`), `readback has no ${field}`);
  assert.deepEqual(acceptedPlatform.writes(), []);

  // A merge tree unlike the verified tree keeps both values, records the finding and accepts nothing.
  const mismatch = executeReadback({ runner: platform().runner, workspace: 'w', epic: epic.id,
    git: git({ mergeTree: OTHER_TREE }), sync: () => ({ operations: [] }) });
  assert.equal(mismatch.decision.accepted, false);
  assert.equal(mismatch.decision.row, null);
  assert.match(mismatch.text, new RegExp(`^merge tree: ${OTHER_TREE}$`, 'm'));
  assert.match(mismatch.text, new RegExp(`^verified tree: ${VERIFIED_TREE}$`, 'm'));
  assert.match(mismatch.text, /^verified tree equality: differ$/m);
  assert.match(mismatch.text, /^decision: not accepted$/m);
  assert.match(mismatch.text, new RegExp(`^tree mismatch: merge tree ${OTHER_TREE} ≠ verified tree ${VERIFIED_TREE}$`, 'm'));

  // A catalogue delta is a disagreement too, and the delta is the sync plan's own.
  const pending = { operations: [{ entity: 'workflow', key: 'factory', action: 'update' }] };
  assert.equal(catalogueText(pending), '1 operation pending: workflow factory (update)');
  const delta = executeReadback({ runner: platform().runner, workspace: 'w', epic: epic.id,
    git: git(), sync: () => pending });
  assert.equal(delta.decision.accepted, false);
  assert.match(delta.text, /^catalogue sync: 1 operation pending: workflow factory \(update\)$/m);
  assert.match(delta.text, /^decision: not accepted$/m);

  // Host evidence: the accepted pin reads its candidate/installed digests and rollback target; a
  // mismatch keeps both digests and the target and accepts nothing.
  const host = { isolated: true, candidateTag: 'candidate-tree-abc', defaultPin: 'sha256:previous',
    candidateDigest: 'sha256:candidate', installedDigest: 'sha256:candidate', rollbackTarget: 'sha256:previous' };
  const hostAccepted = executeReadback({ runner: platform().runner, workspace: 'w', epic: epic.id,
    git: git(), sync: () => ({ operations: [] }), host });
  assert.equal(hostAccepted.decision.accepted, true);
  assert.match(hostAccepted.text, /^host candidate digest: sha256:candidate$/m);
  assert.match(hostAccepted.text, /^installed digest: sha256:candidate$/m);
  assert.match(hostAccepted.text, /^rollback target: sha256:previous$/m);
  const hostMismatch = executeReadback({ runner: platform().runner, workspace: 'w', epic: epic.id,
    git: git(), sync: () => ({ operations: [] }), host: { ...host, installedDigest: 'sha256:other' } });
  assert.equal(hostMismatch.decision.accepted, false);
  assert.match(hostMismatch.text, /^decision: not accepted$/m);
  assert.match(hostMismatch.text, /^installed digest: sha256:other$/m);
  assert.ok(hostMismatch.decision.findings.some(finding => /host pin mismatch/.test(finding)
    && finding.includes('sha256:other') && finding.includes('sha256:candidate') && finding.includes('sha256:previous')));
  assert.equal(hostEvidenceOf({}), null);
  assert.equal(hostEvidenceOf({ 'host-isolated': true, 'host-candidate-digest': 'sha256:candidate' }).isolated, true);

  // Refusals: a merged release, a PASS and a verification child below the release are required.
  assert.throws(() => executeReadback({ runner: platform({ links: [{ number: 220, branch: 'MIR-835', state: 'open' }] }).runner,
    workspace: 'w', epic: epic.id, git: git(), sync: () => ({ operations: [] }) }), /no merged pull request/);
  assert.throws(() => executeReadback({ runner: platform({ comments: candidateComments({ cls: 'defect' }) }).runner,
    workspace: 'w', epic: epic.id, git: git(), sync: () => ({ operations: [] }) }), /verdict class defect is not a PASS/);
  const releaseOnly = platformDouble({ issue: epic, children: { stages: [{ stage: 6, issues: [release] }] },
    links: [{ number: 220, branch: 'MIR-835', state: 'merged' }] });
  assert.throws(() => executeReadback({ runner: releaseOnly.runner, workspace: 'w', epic: epic.id,
    git: git(), sync: () => ({ operations: [] }) }), /no verification child below release MIR-835/);
  const childAsEpic = platformDouble({ issue: ticket({ id: id(823), identifier: 'MIR-836', description: 'Kind: delivery' }) });
  assert.throws(() => executeReadback({ runner: childAsEpic.runner, workspace: 'w', epic: id(823),
    git: git(), sync: () => ({ operations: [] }) }), /publishes a `Kind:`/);
  assert.match(readAsset('justfile'), /^readback \*args:\n    node scripts\/readback\.js "\$@"$/m);
});

test('A3 just verdict renders the record first and the verdict block below it, reads every class back through verdictOf, and applies the one row', () => {
  const finding = renderFinding({ severity: 'P2', file: 'scripts/x.js', line: '1', trigger: 'a', consequence: 'b', fix: 'c' });
  const deliveredGeneral = comment(line({ event: 'delivered', from: { status: 'in_progress', role: 'general' },
    to: 'in_review', mention: mentionOf(agentSeat('reviewer')) }));
  const deliveredImplementer = comment(line({ event: 'delivered', from: { status: 'in_progress', role: 'implementer' },
    to: 'in_review', mention: mentionOf(agentSeat('reviewer')) }));
  const baseFields = { commit: CANDIDATE_HEAD, commands: 'just test -> 345 pass', limits: 'offline only' };

  // Candidate verification: PASS, defect and unverifiable complete with pass-nopr; deployment
  // returns to the author with fail. verdictOf reads the class from the rendered record for every class.
  const verificationIssue = () => ticket({ id: id(810), identifier: 'MIR-834', status: 'in_review',
    assignee_id: agentId('reviewer'), description: 'Repo: miran248/multica-workspace\nKind: verification\n' });
  for (const cls of ['pass', 'defect', 'unverifiable']) {
    const issue = verificationIssue();
    const platform = platformDouble({ issue });
    const plan = executeVerdict({ runner: platform.runner, workspace: 'w', reference: issue.id,
      class: cls, criterion: cls === 'pass' ? undefined : 'A2', remedy: cls === 'defect' ? 'rework' : undefined,
      evidence: 'A1 — green', task: null, ...baseFields });
    assert.equal(verdictOf(platform.state.comments, table), cls);
    assert.match(plan.comment, new RegExp(`^class: ${cls}$`, 'm'));
    assert.equal(plan.comment.split('\n')[0], '**pass-nopr** · `in_review/reviewer` → `done`');
    assert.equal(platform.state.issue.status, 'done');
  }
  const deploymentIssue = verificationIssue();
  const deploymentPlatform = platformDouble({ issue: deploymentIssue, comments: [deliveredGeneral] });
  const deployment = executeVerdict({ runner: deploymentPlatform.runner, workspace: 'w', reference: deploymentIssue.id,
    class: 'deployment', criterion: 'A1', evidence: `A1 — failed\n${finding}`, task: null, ...baseFields });
  assert.equal(verdictOf(deploymentPlatform.state.comments, table), 'deployment');
  assert.deepEqual(deployment.evidence, [finding]);
  assert.ok(deployment.comment.includes(finding), 'the verdict did not embed the finding renderer\'s line');
  assert.equal(deploymentPlatform.state.issue.status, 'in_progress');
  assert.equal(deploymentPlatform.state.issue.assignee_id, agentId('general'));
  // The author row refuses without a finding line rendered by just finding, before any write.
  const noFindingPlatform = platformDouble({ issue: verificationIssue(), comments: [deliveredGeneral] });
  assert.throws(() => executeVerdict({ runner: noFindingPlatform.runner, workspace: 'w', reference: verificationIssue().id,
    class: 'deployment', criterion: 'A1', evidence: 'A1 — failed', task: null, ...baseFields }), /just finding/);
  assert.deepEqual(noFindingPlatform.writes(), []);
  // A defect names its remedy; a missing commit refuses before any write.
  assert.throws(() => executeVerdict({ runner: platformDouble({ issue: verificationIssue() }).runner, workspace: 'w',
    reference: verificationIssue().id, class: 'defect', criterion: 'A2', evidence: 'A1 — green', task: null, ...baseFields }),
  /remedy as rework or requirement/);
  assert.throws(() => executeVerdict({ runner: platformDouble({ issue: verificationIssue() }).runner, workspace: 'w',
    reference: verificationIssue().id, class: 'pass', evidence: 'A1 — green', task: null, commands: 'just test', limits: 'local' }),
  /missing input --commit/);
  assert.throws(() => verdictEvent({ lane: 'pr', class: 'defect' }), /not a verdict class on a pull request/);
  assert.throws(() => verdictEvent({ lane: 'pr', class: 'pass', event: 'fail' }), /takes event pass or merged/);

  // Pull request: pass waits at the human gate (or merges with --event merged), changes returns to
  // the author with the finding line as the row's evidence.
  const prIssue = () => ticket({ id: id(830), identifier: 'MIR-832', status: 'in_review',
    assignee_id: agentId('reviewer'), description: 'Repo: miran248/multica-workspace\nKind: delivery\n' });
  const openLink = [{ number: 219, branch: 'MIR-832', state: 'open' }];
  const gateIssue = prIssue();
  const gatePlatform = platformDouble({ issue: gateIssue, links: openLink });
  const gatePlan = executeVerdict({ runner: gatePlatform.runner, workspace: 'w', reference: gateIssue.id,
    class: 'pass', evidence: 'A1 — green', task: null, ...baseFields });
  assert.match(gatePlan.comment, new RegExp(`^\\*\\*pass\\*\\* · \`in_review/reviewer\` → \`in_review\` · \\[@owner\\]\\(mention://member/${human}\\)$`, 'm'));
  assert.equal(gatePlatform.state.issue.status, 'in_review');
  assert.equal(gatePlatform.state.issue.assignee_id, human);
  const mergedIssue = prIssue();
  const mergedPlatform = platformDouble({ issue: mergedIssue, links: openLink });
  executeVerdict({ runner: mergedPlatform.runner, workspace: 'w', reference: mergedIssue.id,
    class: 'pass', event: 'merged', evidence: 'A1 — green', task: null, ...baseFields });
  assert.equal(mergedPlatform.state.issue.status, 'done');
  const changesIssue = prIssue();
  const changesPlatform = platformDouble({ issue: changesIssue, links: openLink, comments: [deliveredImplementer] });
  const changes = executeVerdict({ runner: changesPlatform.runner, workspace: 'w', reference: changesIssue.id,
    class: 'changes', criterion: 'A2', evidence: `A1 — green\n${finding}`, task: null, ...baseFields });
  assert.deepEqual(changes.evidence, [finding]);
  assert.ok(changes.comment.includes(finding));
  assert.match(changes.comment, /^\*\*changes\*\* · `in_review\/reviewer` → `in_progress` · \[@implementer\]/m);
  assert.equal(changesPlatform.state.issue.assignee_id, agentId('implementer'));

  // Host act: no linked pull request, pass completes, unreachable is stuck with host-unreachable.
  const hostIssue = () => ticket({ id: id(840), identifier: 'MIR-840', status: 'in_review',
    assignee_id: agentId('reviewer'), description: 'Repo: miran248/multica-workspace\nKind: delivery\n' });
  const passHost = hostIssue();
  const passHostPlatform = platformDouble({ issue: passHost });
  executeVerdict({ runner: passHostPlatform.runner, workspace: 'w', reference: passHost.id,
    class: 'pass', evidence: 'A1 — green', task: null, ...baseFields });
  assert.equal(passHostPlatform.state.issue.status, 'done');
  assert.equal(verdictOf(passHostPlatform.state.comments, table), 'pass');
  const unreachableHost = hostIssue();
  const unreachablePlatform = platformDouble({ issue: unreachableHost });
  const unreachable = executeVerdict({ runner: unreachablePlatform.runner, workspace: 'w', reference: unreachableHost.id,
    class: 'unreachable', criterion: 'host identity', evidence: 'host read refused', task: null, ...baseFields });
  assert.match(unreachable.comment, /^\*\*stuck\*\* · `in_review\/reviewer` → `blocked` · \[@planner\]/m);
  assert.equal(unreachablePlatform.state.issue.status, 'blocked');
  assert.equal(unreachablePlatform.state.properties['hold-reason'], 'host-unreachable');
  const failHostPlatform = platformDouble({ issue: hostIssue(), comments: [deliveredGeneral] });
  const failHost = executeVerdict({ runner: failHostPlatform.runner, workspace: 'w', reference: hostIssue().id,
    class: 'fail', criterion: 'A2', evidence: `A2 — half applied\n${finding}`, task: null, ...baseFields });
  assert.match(failHost.comment, /^\*\*fail\*\* · `in_review\/reviewer` → `in_progress` · \[@general\]/m);

  // The verdict template's line budget refuses a render past verdict_lines rather than truncating.
  const over = Array.from({ length: budgets.verdict_lines }, (_, index) => `evidence ${index}`).join('\n');
  assert.throws(() => renderVerdict({ record: '**pass** · `in_review/reviewer` → `done`', class: 'pass',
    criterion: 'none', remedy: 'none', ...baseFields, evidence: over }), /verdict_lines: 60/);
  assert.match(readAsset('justfile'), /^verdict \*args:\n    node scripts\/verdict\.js "\$@"$/m);
});
