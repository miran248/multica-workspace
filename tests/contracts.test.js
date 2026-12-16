import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ROLES, ROOT, loadDeclared, loadTemplate, readJSON, resolve, syntheticBinding } from '../scripts/config.js';
import { DECLARED_WAKES, catalogueDrift, collect, drift } from '../scripts/audit.js';
import {
  GUARD_EVENTS, GUARD_INSTRUCTION, GUARD_NAME, HEARTBEAT_INSTRUCTION, HEARTBEAT_NAME,
  PARK_RELEASE_INSTRUCTION, PARK_RELEASE_NAME,
} from '../scripts/wake.js';
import { loadTable, renderIssue } from '../scripts/route.js';
import { closeAnswer, renderClose } from '../scripts/close.js';
import { catalogFiles, catalogText, fixture, read } from './support/helpers.js';
import { CITATIONS, EXACT, PIN_WORDS, PINS, citationViolations, entry, flat, mutated, pin, pinViolations, section, substitute, unheldTokens, without, words } from './support/pins.js';

// Two shapes, each authored once: a ticket body from to-tickets, a comment from the shared
// contract. Everything else either names the shape or carries its own rule.
const ticket = read('routes/issue.md');

// The prose pins are one table, read here first: a rule is held by a bounded phrase in the section
// that owns it, never by the paragraph it was written in. The budget is the rule and the mutation
// is its proof — a pin whose carrier can lose the phrase and still pass is a comparison neither
// side can fail, which is worse than a brittle one. `retired` is the exact text each pin replaced,
// so no rule is dropped by the conversion.
test('every prose pin is one bounded phrase, in its section, and fails when the carrier loses it', () => {
  assert.deepEqual(pinViolations(), []);
  for (const p of PINS) {
    assert.ok(words(p.phrase) <= PIN_WORDS, `${p.key}: ${words(p.phrase)} words is not a bounded phrase`);
    assert.ok(p.retired, `${p.key}: the exact text it replaced is not recorded`);
    const carriers = { [p.file]: mutated(p.file, p) };
    assert.equal(pinViolations([p], carriers).length, 1, `${p.key}: the pin holds on a carrier that lost it`);
  }
});

// `retired` is an assertion, not a caption: the pins on a sentence must name every item its base
// needle held. Where the needle listed items, the pin kept the first and the rest moved into
// `retired` with nothing reading them — a whole route (`pass` … `done`), a list (`a check or a
// required section`), a restraint (`and nothing more`). The scan is over the table and needs no
// route vocabulary, so the class closes for every pin.
test('every carrier cites a declared surface with a bounded phrase, and a lost citation fails', () => {
  assert.deepEqual(citationViolations(), []);
  for (const entry of CITATIONS) {
    assert.ok(words(entry.phrase) <= PIN_WORDS, `${entry.key}: ${words(entry.phrase)} words is not a bounded phrase`);
    const carriers = { [entry.file]: mutated(entry.file, entry) };
    assert.equal(citationViolations([entry], carriers).length, 1, `${entry.key}: the citation holds on a carrier that lost it`);
  }
});

test('every item a pinned rule replaced is named by a pin', () => {
  assert.deepEqual(unheldTokens(), []);
  const lane = PINS.filter(p => p.file === 'docs/factory.md' && p.section === '## The host lane');
  assert.deepEqual(unheldTokens(lane.filter(p => p.key !== 'host-fail-route-position')), [
    'host-fail-route: docs/factory.md ## The host lane names `in_progress` with no pin',
    'host-fail-route-event: docs/factory.md ## The host lane names `in_progress` with no pin',
  ]);
  assert.deepEqual(unheldTokens(PINS.filter(p => ['smallest-epic', 'smallest-epic-verification'].includes(p.key))), [
    'smallest-epic: docs/factory.md names `one`, `delivery`, `child` with no pin',
    'smallest-epic-verification: docs/factory.md names `one`, `delivery`, `child` with no pin',
  ]);
});

// The other half of the ratio: what stays exact, and why. A quote stays exact when it is not the
// prose a rule is stated in — a heading the guide is navigated by, the record's first line, a body
// field the reader parses, a command the seat runs, or the anchor a glossary entry is read by.
test('the pins that stay exact are named with their reason', () => {
  for (const quoted of EXACT) {
    assert.ok(words(quoted.why) >= 5, `${quoted.quote}: no reason`);
    assert.ok(read(quoted.file).includes(quoted.quote.replace(/\\/g, '')), `${quoted.quote}: not in ${quoted.file}`);
  }
});

test('the ticket body template is the one shape and to-tickets cites it', () => {
  // The shape lives in the declared template; the publisher cites the template and the recipe.
  assert.match(ticket, /^Repo: \{\{repository\}\}$/m);
  assert.match(ticket, /^Kind: \{\{kind\}\}$/m);
  assert.ok(ticket.indexOf('Repo: ') < ticket.indexOf('Kind: '), 'the repository is not above the kind');
  assert.doesNotMatch(ticket, /^Branch:/m);
  assert.deepEqual([...ticket.matchAll(/^## (.+)$/gm)].map(([, heading]) => heading), ['GOAL', 'ACCEPTANCE', 'TRAPS', 'NON-GOALS']);
  assert.doesNotMatch(ticket, /^## Parent$/m);
  assert.doesNotMatch(ticket, /^## Blocked by$/m);
  const tickets = read('skills/to-tickets/SKILL.md');
  assert.match(tickets, /routes\/issue\.md/);
  assert.match(tickets, /`ticket-body`/);
  assert.match(tickets, /`just file`/);
  assert.doesNotMatch(tickets, /<issue-template>/);
  assert.doesNotMatch(tickets, /^Repo: <owner\/name>/m);
  assert.doesNotMatch(tickets, /^Kind: delivery/m);
});

function recordCitationViolations(shared) {
  const violations = [];
  const handoffs = flat(section(shared, '## Handoffs'));
  for (const phrase of ['`just verdict <ticket>`', '`routes/verdict.md`', '`routes/comment.md`', '`routes/table.json`', '`just finding`', '`routes/finding.md`'])
    if (!handoffs.includes(phrase)) violations.push(`shared Handoffs: no ${phrase}`);
  if (/\*\*event\*\*/.test(handoffs)) violations.push('shared Handoffs: restates the record line');
  if (/P2 —/.test(handoffs)) violations.push('shared Handoffs: restates the finding line');
  return violations;
}

test('a comment is cited by its recipe and template, never restated in the shared contract', () => {
  const shared = read('shared/instructions.md');
  assert.match(shared, /^## Handoffs$/m);
  assert.deepEqual(recordCitationViolations(shared), []);
  assert.notDeepEqual(recordCitationViolations(shared.replace('`routes/verdict.md`', '`the verdict`')), []);
  assert.notDeepEqual(recordCitationViolations(shared.replace('## Handoffs\n', '## Handoffs\nOne-line findings \`P2 — file:line: trigger; consequence; fix\`.\n')), []);
  for (const retired of ['status:', 'role:', 'reason:', '```route', '## WHAT'])
    assert.ok(!shared.includes(retired), `shared still names ${retired}`);
  assert.doesNotMatch(read('roles/planner.md'), /^## (What|Evidence|Next)$/m);
});

// The write rights are authored once, in shared `## Ownership` and `## Delivery`, and the five
// briefs render them from there: a role that states one again is the second copy ADR-0010 names
// (ADR-0052, ADR-0053). The route's order is ADR-0006's, so the shared contract cites it and states
// none of its own: a citation that vanishes, or an order restated there, is the failure this pin
// holds — `just sync` would otherwise deploy a second order into every brief.
const WRITE_RIGHTS = [
  'A seat applies the row it computes',
  "Owner/admin-only workspace operations are the human lane's alone",
  'A seat routes only a row the ticket assigns to it',
];

function writeRightViolations({ shared, catalog }) {
  const violations = [];
  for (const phrase of WRITE_RIGHTS) if (!shared.includes(phrase)) violations.push(`shared: no ${phrase}`);
  const delivery = /^## Delivery\n([\s\S]*?)\n## /m.exec(shared)?.[1] ?? '';
  if (!/ADR-0006/.test(delivery)) violations.push('shared Delivery: the route order is not cited to ADR-0006');
  if (/posts the record first|then posts the record/.test(delivery)) violations.push('shared Delivery: states a write order the record owns');
  for (const [path, text] of Object.entries(catalog))
    if (path !== 'shared/instructions.md')
      for (const phrase of WRITE_RIGHTS) if (text.includes(phrase)) violations.push(`${path}: second copy of ${phrase}`);
  return violations;
}

test("the write rights live once in shared, and their order is the recipe's", () => {
  const contract = { shared: read('shared/instructions.md'), catalog: catalogText() };
  assert.deepEqual(writeRightViolations(contract), []);
  // A role that restates a write right is the second copy the contract removes.
  assert.notDeepEqual(writeRightViolations({ ...contract,
    catalog: { ...contract.catalog, 'roles/implementer.md': `${contract.catalog['roles/implementer.md']} A seat applies the row it computes.` } }), []);
  // A contract that loses the owner/admin rule leaves the human lane's operation with no carrier.
  assert.notDeepEqual(writeRightViolations({ ...contract,
    shared: contract.shared.replace(WRITE_RIGHTS[1], 'Owner/admin operations are somebody\'s') }), []);
  // A contract that loses the citation hands every brief an order nobody owns.
  assert.notDeepEqual(writeRightViolations({ ...contract,
    shared: contract.shared.replace('ADR-0006', 'the recipe') }), []);
  // An order restated in shared is the second copy the record exists to remove.
  assert.notDeepEqual(writeRightViolations({ ...contract,
    shared: contract.shared.replace('`just route <ticket> <event>`', '`just route <ticket> <event>`, and posts the record first') }), []);
});

test('shared instructions keep only generic rules; operational gates live in roles', () => {
  const shared = readFileSync(join(ROOT, 'shared/instructions.md'), 'utf8');
  for (const heading of ['One gate', 'Production authority', 'Stage advance']) assert.ok(!shared.includes(heading), heading);
  assert.doesNotMatch(readFileSync(join(ROOT, 'roles/planner.md'), 'utf8'), /production:/);
  assert.match(readFileSync(join(ROOT, 'roles/release.md'), 'utf8'), /production:/);
  assert.match(readFileSync(join(ROOT, 'roles/release.md'), 'utf8'), /requires second approval/);
  assert.match(readFileSync(join(ROOT, 'roles/implementer.md'), 'utf8'), /reviewable PR/);
  assert.match(readFileSync(join(ROOT, 'roles/reviewer.md'), 'utf8'), /exit rule/);
});

// The repository and the base are per-ticket data: the ticket body carries both, and no role
// repeats the rule. `Repo:` joins the list so a role naming the repository is a second copy
// exactly as a role naming the branch is.
const DELIVERY_PHRASES = ['Branch:', 'Touch:', 'Repo:', 'Conventional Commits', 'squash', 'auto-merge', 'one PR', 'delivering ticket', 'head branch'];

function deliveryPhraseViolations(roles) {
  const violations = [];
  for (const [path, text] of Object.entries(roles))
    for (const phrase of DELIVERY_PHRASES)
      if (text.includes(phrase)) violations.push(`${path} repeats ${phrase}`);
  return violations;
}

const roles = () => Object.fromEntries(readdirSync(join(ROOT, 'roles')).filter(name => name.endsWith('.md')).map(name => [`roles/${name}`, read(`roles/${name}`)]));

// The shared base bullet states one container shape at every depth: a spec or delivery child
// targets its parent container's key, the release the branch its container descends from (main
// only at the root), and the verification its container's integration branch head as the candidate
// tree. The root-only wording, a fallback to main and an old release-surface read are the defects
// this pin refuses.
const SHARED_BASE = ["parent container's key", '`main` only at the root', "integration branch head", 'the candidate tree'];

test('the shared base bullet states one shape at every depth', () => {
  const shared = read('shared/instructions.md');
  const baseBullet = /^- Repo: the ticket's `Repo:`[\s\S]*?(?=\n- |\n\n## )/m.exec(shared)?.[0] ?? '';
  assert.ok(baseBullet, 'shared has no base bullet');
  for (const phrase of SHARED_BASE) assert.ok(baseBullet.includes(phrase), `shared base bullet has no ${phrase}`);
  for (const mapping of ["parent epic's key", '`release` is the only child whose base is `main`'])
    assert.ok(!baseBullet.includes(mapping), `shared base bullet keeps the root-only ${mapping}`);
});

test('no role repeats a delivery rule', () => {
  const files = roles();
  assert.deepEqual(deliveryPhraseViolations(files), []);
  // A role that names the repository is the second copy the ticket body already carries.
  assert.notDeepEqual(deliveryPhraseViolations({ ...files, 'roles/implementer.md': `${files['roles/implementer.md']} Open it in the ticket's \`Repo:\`.` }), []);
  assert.notDeepEqual(deliveryPhraseViolations({ ...files, 'roles/release.md': `${files['roles/release.md']} Branch: main` }), []);
});

// A create names the project and the role promotion will pick, once, in shared `## Ownership`.
// The publisher and the spec PASS act on that copy; a role, skill or column carrying the rule
// again is the third copy the contract removes.
const CREATION_RULE = ['Every ticket has its planned owner', '`--project`', "the planned owner's `--assignee`", 'the planned owner holds the ticket until a route moves it', 'Planner is the fallback', 'the human lane\'s planned owner is the live `human` seat', 'none unassigned'];
// A create command that passes a flag uses the rule; a file carrying two or more of its
// sentences restates it.
const ruleCopy = text => CREATION_RULE.filter(phrase => text.includes(phrase));

function ownershipViolations({ shared, catalog }) {
  const violations = [];
  const ownership = /^## Ownership\n([\s\S]*?)\n## /m.exec(shared)?.[1] ?? '';
  for (const phrase of CREATION_RULE)
    if (!ownership.includes(phrase)) violations.push(`shared Ownership: no ${phrase}`);
  for (const [path, text] of Object.entries(catalog)) {
    const copies = path === 'shared/instructions.md' ? [] : ruleCopy(text);
    if (copies.length > 1) violations.push(`${path}: second copy of ${copies.join(', ')}`);
  }
  return violations;
}

test('the creation rule lives once in shared Ownership', () => {
  const contract = { shared: read('shared/instructions.md'), catalog: catalogText() };
  assert.deepEqual(ownershipViolations(contract), []);
  // A role that restates the create rule is the second copy the contract removes.
  const roleCopy = {
    ...contract,
    catalog: { ...contract.catalog, 'roles/implementer.md': `${contract.catalog['roles/implementer.md']} Create with \`--project\` and the planned owner's \`--assignee\`; the planned owner holds the ticket until a route moves it.` },
  };
  assert.notDeepEqual(ownershipViolations(roleCopy), []);
  // A shared contract without the create rule is no rule at all.
  const noRule = { ...contract, shared: contract.shared.replace(/^- Every ticket has[\s\S]*?none unassigned\.$/m, '') };
  assert.notDeepEqual(ownershipViolations(noRule), []);
});

// The publisher checks the whole set before it publishes; the spec PASS reads the published
// set at the exact head. Both act on shared `## Ownership` and neither restates it.
function readerViolations({ tickets, review }) {
  const violations = [];
  const pass = /^## The spec PASS set read\n\n([\s\S]*?)\n\n## /m.exec(review)?.[1] ?? '';
  if (!/pre-flight/i.test(tickets)) violations.push('to-tickets: no pre-flight');
  if (!/shared\s+`## Ownership`/.test(tickets)) violations.push('to-tickets: does not act on shared Ownership');
  if (!/project and its planned owner/.test(tickets)) violations.push('to-tickets: the project and planned owner are not checked');
  if (!/fails the publish/.test(tickets)) violations.push('to-tickets: a broken child does not fail the publish');
  if (!/no child is unassigned/.test(tickets)) violations.push('to-tickets: an unassigned child is not checked');
  if (!/`--project`/.test(tickets)) violations.push('to-tickets: the create call omits the project');
  if (!/shared\s+`## Ownership`/.test(review)) violations.push('code-review: does not act on shared Ownership');
  if (!/exact head/.test(pass)) violations.push('code-review: the set is not read at the exact head');
  if (!/`backlog`/.test(pass)) violations.push('code-review: the set states are not read');
  if (!/stage higher/.test(pass)) violations.push('code-review: the stage order is not read');
  if (!/ownerless/.test(pass)) violations.push('code-review: an ownerless child is not a blocking finding');
  if (!/human lane's planned owner is the live/.test(pass)) violations.push('code-review: the human lane owner is not the live seat');
  if (/human-lane child may be unassigned/.test(pass)) violations.push('code-review: the human lane is exempted from the owner read');
  return violations;
}

test('the publisher pre-flights the set and the spec PASS reads it', () => {
  const contract = { tickets: read('skills/to-tickets/SKILL.md'), review: read('skills/code-review/SKILL.md') };
  assert.deepEqual(readerViolations(contract), []);
  const noPreflight = { ...contract, tickets: contract.tickets.replace(/^\*\*Pre-flight[\s\S]*?publish part of it\.\n\n/m, '') };
  assert.notDeepEqual(readerViolations(noPreflight), []);
  const noSetRead = { ...contract, review: contract.review.replace(/^## The spec PASS set read\n\n[\s\S]*?\n\n## /m, '## ') };
  assert.notDeepEqual(readerViolations(noSetRead), []);
  // A set read that exempts the human lane leaves the one ownerless child unchecked.
  const exception = { ...contract, review: contract.review.replace("the human lane's planned owner is the live", 'the human lane may be unassigned, so') };
  assert.notDeepEqual(readerViolations(exception), []);
  // A publish instruction without the project creates an issue outside the Factory graph.
  const noProject = { ...contract, tickets: contract.tickets.replace('with `--project`, ', 'with ') };
  assert.notDeepEqual(readerViolations(noProject), []);
});

// The head and rework rules have one home: shared `## Delivery`. The integration branch is the
// epic's key, every PR head is the delivering ticket's key, and a rewrite is leased, never a
// mandated force-push. The guide describes the key without copying the rule.
const HEAD_RULE = ["The integration branch is the epic's key", "every PR head is the delivering ticket's key", 'the epic never heads a PR', 'holds no link'];
const REWORK_RULE = ['A rework commits to the same head', 'only when they must not remain', '--force-with-lease=<remote-ref>:<expected-sha>', 'never `--force`, `-f`, `--mirror`, `+`, `main` or integration branch'];
const RULE = [...HEAD_RULE, ...REWORK_RULE];

function keyViolations({ shared, guide, catalog }) {
  const violations = [];
  const delivery = /^## Delivery\n([\s\S]*?)\n## /m.exec(shared)?.[1] ?? '';
  for (const phrase of RULE)
    if (!delivery.includes(phrase)) violations.push(`shared Delivery: no ${phrase}`);
  if (!/never heads a PR/.test(delivery)) violations.push('shared Delivery: no head rule');
  if (/force-push the same head/i.test(delivery)) violations.push('shared Delivery: mandates a force-push rework');
  const commits = /^## Commits\n\n([\s\S]*?)\n\n## /m.exec(guide)?.[1] ?? '';
  if (!/delivering ticket/.test(commits)) violations.push('docs/factory.md: the commits prose does not name the delivering ticket');
  if (!/never the epic/.test(commits)) violations.push('docs/factory.md: the commits prose allows the epic key');
  // The steps' one instruction line carries the table pointer, not the base or the lease; shared
  // Delivery is the one contract copy, and no other carrier restates the rule.
  for (const [path, text] of Object.entries(catalog))
    if (path !== 'shared/instructions.md')
      for (const phrase of RULE)
        if (text.includes(phrase)) violations.push(`${path}: second copy of ${phrase}`);
  return violations;
}

test('the head and rework rules live once in shared Delivery and the guide describes the key', () => {
  const contract = { shared: read('shared/instructions.md'), guide: read('docs/factory.md'), catalog: catalogText() };
  assert.deepEqual(keyViolations(contract), []);
  // The epic's key in the head rule is the defect the rule exists to prevent.
  const epicHead = { ...contract, shared: contract.shared.replace("every PR head is the delivering ticket's key", "every PR head is the epic's key") };
  assert.notDeepEqual(keyViolations(epicHead), []);
  // A mandated force-push is the old default the additive rework replaces.
  const force = { ...contract, shared: contract.shared.replace('A rework commits to the same head', 'A rework force-pushes the same head') };
  assert.notDeepEqual(keyViolations(force), []);
  // A skill that restates the rule is the second copy.
  const skillCopy = {
    ...contract,
    catalog: { ...contract.catalog, 'skills/to-tickets/SKILL.md': `${contract.catalog['skills/to-tickets/SKILL.md']} The integration branch is the epic's key.` },
  };
  assert.notDeepEqual(keyViolations(skillCopy), []);
  // A column that restates the lease is the second copy the workflow carrier removes.
  const columnCopy = {
    ...contract,
    catalog: { ...contract.catalog, 'templates/workflows/factory.json': `${contract.catalog['templates/workflows/factory.json']} ${REWORK_RULE[2]}` },
  };
  assert.notDeepEqual(keyViolations(columnCopy), []);
  // A guide that never names the key leaves the human reading the old subject alone.
  const silentGuide = { ...contract, guide: contract.guide.replace(/The key is the delivering ticket's[^.]*\./, '') };
  assert.notDeepEqual(keyViolations(silentGuide), []);
});

// The cap rewrite must not trade a rule for a word: these are the meanings a trimmed draft
// dropped, and each has a pin so the next rewrite cannot lose it silently.
const RESTORED = ['GitHub appends `(#N)`', 'own PR head, after a fetch', 'Report configured/verified/pending/deployed', 'link every ticket', 'self-merge, auto-merge', 'an open blocker starts nothing', 'stop for the human lane'];

function restoredMissing(shared) {
  return RESTORED.filter(phrase => !shared.includes(phrase));
}

test('the shared contract keeps the rules and qualifiers its cap rewrite restores', () => {
  const shared = read('shared/instructions.md');
  assert.deepEqual(restoredMissing(shared), []);
  // Dropping the quantifier or the human-lane stop is the regression this pin catches.
  assert.deepEqual(restoredMissing(shared.replace('link every ticket', 'link tickets')), ['link every ticket']);
  assert.deepEqual(restoredMissing(shared.replace('stop for the human lane', 'human')), ['stop for the human lane']);
});

test('code-review names the five delivery checks', () => {
  const review = read('skills/code-review/SKILL.md');
  const section = /## Delivery checks\n\n([\s\S]*?)\n\n## /.exec(review)?.[1] ?? '';
  assert.equal([...section.matchAll(/^\d+\. /gm)].length, 5);
});

// The container's ceremony is one question: the packet's three fields, the acts the human owns as
// the last of them, and one close-and-start answer. The interview is `grilling`'s alone, so it
// carries the rounds, the ledger and the synchronous-only rule and the ceremony is not in it.
const PACKET = ['Destination', 'Slice outline', 'The acts the human owns'];

function ceremonyViolations(epic) {
  const violations = [];
  const ceremony = /^## The root ceremony\n\n([\s\S]*?)\n\n## /m.exec(epic)?.[1] ?? '';
  if (!ceremony) violations.push('epic: no root ceremony section');
  const fields = [...ceremony.matchAll(/^- \*\*(.+?)\*\*/gm)].map(([, field]) => field);
  if (fields.join() !== PACKET.join()) violations.push('epic: the packet fields are not Destination, Slice outline, The acts the human owns');
  for (const act of ['`has-human-implementer`', '`has-human-spec`', '`has-human-release`'])
    if (!ceremony.includes(act)) violations.push(`epic: the acts field does not name ${act}`);
  if (!/an absent label means the agent acts/.test(ceremony)) violations.push('epic: an absent label does not mean the agent acts');
  if (!/one close-and-start question: apply the chosen labels and start stage 1/.test(ceremony))
    violations.push('epic: the packet does not end on one close-and-start question');
  if (!/labels are the last of them, always/.test(ceremony)) violations.push('epic: the labels field is not last');
  if (!/seat — the table's `human` role[^.]*approval owner/.test(epic))
    violations.push('epic: a human act does not name the seat the table resolves');
  if (!/readback/.test(epic)) violations.push('epic: the seat is not a readback');
  if (/per-epic choice/.test(epic) && !/never a per-epic choice/.test(epic))
    violations.push('epic: the seat is a per-epic choice');
  if (!/in `backlog`/.test(epic)) violations.push('epic: the container does not open in backlog');
  if (/\*\*Shape\*\*/.test(epic)) violations.push('epic: the packet carries a shape field');
  if (/mode labels/i.test(epic)) violations.push('epic: the packet offers a menu of modes');
  if (!/iff every child names its gate/.test(epic)) violations.push('epic: the gate predicate is not one sentence');
  if (!/routes\/table\.json/.test(epic)) violations.push('epic: the ceremony does not route by the table');
  return violations;
}

test('the container ceremony is one question and grilling creates nothing', () => {
  const epic = read('skills/epic/SKILL.md'), grilling = read('skills/grilling/SKILL.md');
  assert.deepEqual(ceremonyViolations(epic), []);
  // A packet that only asks the labels never starts the factory.
  assert.notDeepEqual(ceremonyViolations(epic.replace('one close-and-start question: apply the chosen labels and start stage 1', 'the labels question')), []);
  // A menu of modes is the drift the acts question replaces.
  assert.notDeepEqual(ceremonyViolations(epic.replace('The acts the human owns', 'Mode labels')), []);
  // A label set without the spec merge cannot let an iteration run unattended.
  assert.notDeepEqual(ceremonyViolations(epic.replace('`has-human-spec` (merge the spec), ', '')), []);
  // The predicate is what stops a later session re-litigating the ban from git.
  assert.notDeepEqual(ceremonyViolations(epic.replace('iff every child names its gate', 'unless the container is nested')), []);
  // The interview stays grilling's: the rounds, the ledger, and the synchronous-only rule.
  for (const phrase of [/\*\*frontier\*\*/, /\*\*rounds\*\*/, /\*\*decision ledger\*\*/,
    /synchronously only where a human is present/, /creates nothing/])
    assert.match(grilling, phrase, `grilling: ${phrase}`);
  // The ceremony leaving grilling is the point: a packet there is the second copy this slice removes.
  for (const phrase of ['Destination', 'close-and-start question', 'readback', 'Mode labels'])
    assert.ok(!grilling.includes(phrase), `grilling: still carries ${phrase}`);
  assert.match(grilling, /no epic, spec or ticket is a side effect/);
  assert.doesNotMatch(grilling, /reslice window|freezes at the first started child/);
});

// The link is proved, not assumed: shared `## Handoffs` states the read-back after the PR opens,
// the operator fix and the blocked move; no role, skill or column instruction restates it.
const READ_BACK = ['multica issue pull-requests', 'operator fix', 'started lane'];

function readBackViolations({ shared, guide, catalog }) {
  const violations = [];
  const handoffs = /^## Handoffs\n([\s\S]*?)\n## /m.exec(shared)?.[1] ?? '';
  for (const phrase of READ_BACK) if (!handoffs.includes(phrase)) violations.push(`shared Handoffs: no ${phrase}`);
  if (!/read `multica issue pull-requests <ticket>` after opening/.test(handoffs))
    violations.push('shared Handoffs: the link is not read after the PR opens');
  if (!/move or merge[^.]*only when listed/.test(handoffs)) violations.push('shared Handoffs: the move does not wait for the listing');
  if (!/`blocked` move/.test(handoffs)) violations.push('shared Handoffs: an empty read does not move to blocked');
  if (!/Linked PR is the handoff/.test(handoffs)) violations.push('shared Handoffs: the linked PR is not the handoff');
  if (!/the body is the run's prose/i.test(handoffs)) violations.push('shared Handoffs: the body is not the run\'s prose');
  if (!/linked pull requests[^.]*moves?\s+only when the PR is listed/.test(guide))
    violations.push('docs/factory.md: the handoff section does not describe the read-back');
  // The unlink subcommand is a different operation from the read-back; strip it before the scan.
  const readBackOnly = text => text.replace(/multica issue pull-requests\s+unlink/g, '');
  for (const [path, text] of Object.entries(catalog))
    if (path !== 'shared/instructions.md' && readBackOnly(text).includes('multica issue pull-requests'))
      violations.push(`${path}: second copy of the read-back`);
  if (readBackOnly(guide).includes('multica issue pull-requests')) violations.push('docs/factory.md: second copy of the read-back');
  return violations;
}

test('the linked PR is read back before the move, once in shared Handoffs', () => {
  const contract = { shared: read('shared/instructions.md'), guide: read('docs/factory.md'), catalog: catalogText() };
  assert.deepEqual(readBackViolations(contract), []);
  // A contract that assumes the link is the defect the read-back exists to catch.
  const noReadBack = {
    ...contract,
    shared: contract.shared.replace(/^- Linked PR is the handoff:.*$/m, '- Linked PR is the handoff.'),
  };
  assert.notDeepEqual(readBackViolations(noReadBack), []);
  // A role that repeats the read-back is the third copy the contract removes.
  const restated = {
    ...contract,
    catalog: {
      ...contract.catalog,
      'roles/implementer.md': `${contract.catalog['roles/implementer.md']} Read \`multica issue pull-requests <ticket>\` before the move.`,
    },
  };
  assert.notDeepEqual(readBackViolations(restated), []);
  // A guide that never describes the read-back leaves the human with the old assumption.
  const silentGuide = { ...contract, guide: contract.guide.replace(/linked pull requests[^.]*listed\./, '') };
  assert.notDeepEqual(readBackViolations(silentGuide), []);
});

// A receipt is quoted bare, because a key beside a closing keyword is a link the merge completes:
// the body's one carrier states the shape and cites the record, and no other page of the catalogue
// states it again. The receipts are the run's own evidence, so the carrier is the handoff's, not the
// implementer's — a spec, a release and a verification body reach shared too.
const RECEIPT = ['A receipt quotes the command bare', 'names a target as `<epic>`', "is ADR-0018's"];

function receiptViolations({ shared, guide, catalog }) {
  const violations = [];
  const handoffs = flat(section(shared, '## Handoffs'));
  for (const phrase of RECEIPT) if (!handoffs.includes(phrase)) violations.push(`shared Handoffs: no ${phrase}`);
  if (!/`<epic>` where the command needs one/.test(handoffs))
    violations.push('shared Handoffs: the receipt names no placeholder for a command that needs a target');
  // The link rule stays the record's: a carrier that restates it is the second copy this clause
  // replaces with a citation.
  for (const [path, text] of Object.entries(catalog))
    if (path !== 'shared/instructions.md' && flat(text).includes(RECEIPT[0]))
      violations.push(`${path}: second copy of the receipt`);
  if (flat(guide).includes(RECEIPT[0])) violations.push('docs/factory.md: second copy of the receipt');
  return violations;
}

test('a receipt is quoted bare, stated once in shared Handoffs', () => {
  const contract = { shared: read('shared/instructions.md'), guide: read('docs/factory.md'), catalog: catalogText() };
  assert.deepEqual(receiptViolations(contract), []);
  // A contract that loses the clause leaves every seat's body writing the shape that closed two
  // epics, and the recipe's refusal becomes an act nobody was told to avoid.
  assert.notDeepEqual(receiptViolations({
    ...contract, shared: contract.shared.replace(/A receipt quotes the command bare[^.]*\./g, ''),
  }), []);
  // A brief that repeats the shape is the second carrier the clause's citation removes.
  assert.notDeepEqual(receiptViolations({ ...contract, catalog: { ...contract.catalog,
    'roles/implementer.md': `${contract.catalog['roles/implementer.md']} A receipt quotes the command bare.` } }), []);
  // The guide restating it is the same second copy, one page away from the handoff.
  assert.notDeepEqual(receiptViolations({ ...contract,
    guide: `${contract.guide}\nA receipt quotes the command bare — \`just close\`.` }), []);
});

// One open PR per delivering ticket is the link invariant: stated once in shared `## Delivery`,
// read by the code-review check before the verdict, and never restated in a role or skill.
const LINK_RULE = ['one open PR per delivering ticket'];

function linkViolations({ shared, review, catalog }) {
  const violations = [];
  const delivery = /^## Delivery\n([\s\S]*?)\n## /m.exec(shared)?.[1] ?? '';
  for (const phrase of LINK_RULE) if (!new RegExp(phrase, 'i').test(delivery)) violations.push(`shared Delivery: no ${phrase}`);
  const checks = /## Delivery checks\n\n([\s\S]*?)\n\n## /.exec(review)?.[1] ?? '';
  if (!/linked pull requests before the verdict/.test(checks)) violations.push('code-review: no linked-PR read before the verdict');
  if (!/second open link/.test(checks)) violations.push('code-review: a second open link is not a blocking finding');
  if (!/linked to a ticket it does not deliver/.test(checks)) violations.push('code-review: a wrong-ticket link is not a blocking finding');
  if (!/[Bb]locking finding/.test(checks)) violations.push('code-review: the link breach is not a blocking finding');
  for (const [path, text] of Object.entries(catalog))
    if (path !== 'shared/instructions.md' && path !== 'skills/code-review/SKILL.md')
      for (const phrase of LINK_RULE)
        if (new RegExp(phrase, 'i').test(text)) violations.push(`${path}: second copy of ${phrase}`);
  return violations;
}

test('the one-open-PR rule lives once in shared Delivery and code-review reads the links', () => {
  const contract = { shared: read('shared/instructions.md'), review: read('skills/code-review/SKILL.md'), catalog: catalogText() };
  assert.deepEqual(linkViolations(contract), []);
  // A Delivery without the open count is the rule's absence.
  const noRule = { ...contract, shared: contract.shared.replace(/one open PR per delivering ticket/i, 'one PR per ticket') };
  assert.notDeepEqual(linkViolations(noRule), []);
  // A review that never reads the links cannot fail a second one.
  const noRead = { ...contract, review: contract.review.replace('Read the ticket\'s linked pull requests before the verdict', 'Review the pull request') };
  assert.notDeepEqual(linkViolations(noRead), []);
  // A skill that restates the rule is the second copy.
  const skillCopy = {
    ...contract,
    catalog: { ...contract.catalog, 'skills/to-tickets/SKILL.md': `${contract.catalog['skills/to-tickets/SKILL.md']} Keep one open PR per delivering ticket.` },
  };
  assert.notDeepEqual(linkViolations(skillCopy), []);
});

// The guide is what the human and the seats read: it states the unit at two sizes once, names the
// iterations ledger, and carries the live-data rule; the retired freeze machinery is named nowhere.
const LIVE_DATA = ['records the rule, the named exceptions and the expected snapshot', 'acceptance is the executed set'];
const UNIT = [pin('unit-two-sizes'),
  'A change** is a spec and the tickets it publishes', 'the epic body\'s `## Iterations` section — the ledger'];
// A decision is an iteration whose tickets are documentation, not a third size: the two that remain
// are pinned, the deleted third is pinned absent beside them, and the record it lived in is named as
// superseded rather than edited.
const DECISION_IS_AN_ITERATION = ['is stated at two sizes',
  'A decision is an iteration whose delivery tickets are documentation',
  'ADR-0054 keeps its text and is superseded by name by'];
const SUPERSEDING_SPEC = 'specs/one-container-one-method-one-gate.md';
// The deleted third size, in the three spellings it was stated in: each is bounded on its own, so
// a longer alternation cannot hide a live copy behind a phrase the reader stopped counting.
const NO_THIRD_SIZE = ['at three sizes', 'a spec with no tickets', 'is the smallest — a spec'];
const statesThirdSize = text => NO_THIRD_SIZE.some(term => text.includes(term));
const RETIRED_MACHINERY = /reslice window|frozen slice|revision PR|revision pull request|superseded criterion|freeze latch|first started child/;
const ORDINAL_PAIR = /the final stage|stage before the final one|final-stage child/;
// A retirement notice names the machinery in the negative; it is the deleted rule, not the rule.
// Strip that one sentence before scanning for a live copy.
const statesRetiredMachinery = text => RETIRED_MACHINERY.test(text.replace(/No amendments section[^.]*scope\./g, ''));

function guideViolationsForUnit({ guide, glossary }) {
  const violations = [];
  const oneLine = flat(guide);
  for (const term of UNIT) if (!oneLine.includes(term)) violations.push(`docs/factory.md: no ${term}`);
  for (const term of DECISION_IS_AN_ITERATION) if (!oneLine.includes(term)) violations.push(`docs/factory.md: no ${term}`);
  if (!oneLine.includes(`by [the spec that states these two](${SUPERSEDING_SPEC})`))
    violations.push('docs/factory.md: the supersession is not linked to its spec');
  if (statesThirdSize(oneLine)) violations.push('docs/factory.md: states the deleted third size');
  if (!/by its `Kind:` and never\s+by a stage number/.test(guide)) violations.push('docs/factory.md: the pair is not read by kind');
  for (const phrase of LIVE_DATA) if (!oneLine.includes(phrase)) violations.push(`docs/factory.md: no ${phrase}`);
  if (!/multica issue pull-requests\s+unlink/.test(guide)) violations.push('docs/factory.md: no unlink command');
  if (/There is no CLI unlink/.test(guide)) violations.push('docs/factory.md: keeps the stale no-unlink line');
  if (!/actor who closes the PR owns the unlink/.test(guide)) violations.push('docs/factory.md: no owner for the unlink');
  if (!/A close is not a workflow event/.test(guide)) violations.push('docs/factory.md: a close became a workflow event');
  for (const adr of ['0019', '0020', '0021', '0054', '0055'])
    if (!guide.includes(`adr/${adr}-`)) violations.push(`docs/factory.md: no ADR-${adr} link`);
  if (statesRetiredMachinery(guide)) violations.push('docs/factory.md: keeps the retired freeze machinery');
  if (ORDINAL_PAIR.test(guide)) violations.push('docs/factory.md: names the pair by a stage ordinal');
  // The glossary defines the two sizes and the ledger, and defines the retired terms nowhere.
  for (const term of ['**iteration**', '**change**', '**decision**', '**iterations ledger**', '**epic**'])
    if (!glossary.includes(term)) violations.push(`GLOSSARY.md: no ${term}`);
  if (!/whose delivery tickets are documentation/.test(glossary))
    violations.push('GLOSSARY.md: the decision is not an iteration of documentation');
  if (statesThirdSize(flat(glossary))) violations.push('GLOSSARY.md: states the deleted third size');
  if (!/epic\s+ends\s+when its release readback accepts it/.test(glossary)) violations.push('GLOSSARY.md: the epic does not end on the release readback');
  if (!/one iteration at a time/.test(glossary)) violations.push('GLOSSARY.md: the loop epic files no iterations');
  for (const term of ['expected snapshot', 'executed set'])
    if (!glossary.includes(term)) violations.push(`GLOSSARY.md: no ${term}`);
  if (statesRetiredMachinery(glossary)) violations.push('GLOSSARY.md: keeps the retired freeze machinery');
  return violations;
}

test('the guide and the glossary state the unit once and name the retired machinery nowhere', () => {
  const contract = { guide: read('docs/factory.md'), glossary: read('GLOSSARY.md') };
  assert.deepEqual(guideViolationsForUnit(contract), []);
  // A guide that keeps the manual unlink sends the operator to a page the CLI replaces.
  assert.notDeepEqual(guideViolationsForUnit({
    ...contract,
    guide: contract.guide.replace(/multica issue pull-requests\s+unlink/g, 'the issue page'),
  }), []);
  // A guide without the unit leaves a change a new epic again.
  assert.notDeepEqual(guideViolationsForUnit({ ...contract, guide: contract.guide.replace('A change** is a spec and the tickets it publishes', 'A change is a new epic') }), []);
  // A guide that reads the pair by stage is the ordinal the kind replaces.
  assert.notDeepEqual(guideViolationsForUnit({ ...contract, guide: contract.guide.replace(/by its `Kind:` and never\s+by a stage number/, 'by the stage before the final one') }), []);
  // A guide that states the decision as a size again re-carries the third the spec deletes.
  assert.notDeepEqual(guideViolationsForUnit({
    ...contract,
    guide: `${contract.guide}\n- **A decision** is a spec with no tickets and no pull request; its deliverable is one line.`,
  }), []);
  // A guide that drops the supersession leaves the reader on the record this spec replaces.
  assert.notDeepEqual(guideViolationsForUnit({
    ...contract,
    guide: contract.guide.replace('ADR-0054 keeps its text and is', 'ADR-0054 states the unit and'),
  }), []);
  // A glossary that returns the decision to a spec with no tickets re-carries the third size.
  assert.notDeepEqual(guideViolationsForUnit({
    ...contract,
    glossary: contract.glossary.replace('whose delivery tickets are documentation', 'that is a spec with no tickets and no pull request'),
  }), []);
  // The glossary's handoff gate was the second home of the old freeze sentence.
  assert.notDeepEqual(guideViolationsForUnit({
    ...contract,
    glossary: `${contract.glossary}\nThe slice freezes at the first started child.`,
  }), []);
  // The glossary keeps the two sizes; a glossary without the ledger leaves a failure uncarried.
  assert.notDeepEqual(guideViolationsForUnit({ ...contract, glossary: contract.glossary.replace('**iterations ledger**', '**ledger**') }), []);
});

test('the stale freeze sentence and the stale no-unlink line fail a scan of every live carrier', () => {
  const surfaces = [
    ...catalogFiles(),
    'docs/factory.md',
    'GLOSSARY.md',
    'README.md',
    'AGENTS.md',
  ];
  for (const path of surfaces) {
    const text = read(path);
    assert.doesNotMatch(text, /freezes when the spec PR opens/, `${path} keeps the old freeze sentence`);
    assert.doesNotMatch(text, /There is no CLI unlink/, `${path} keeps the stale no-unlink line`);
    assert.doesNotMatch(text, /no child after the spec PR opens/i, `${path} keeps the stale child-set cut`);
    // ADR-0054 retires the machinery by name: no live carrier may keep a sentence of it. A
    // retirement notice that names it in the negative is the one exception.
    const withoutNotice = text.replace(/No amendments section[^.]*scope\./g, '');
    assert.doesNotMatch(withoutNotice, RETIRED_MACHINERY, `${path} keeps the retired freeze machinery`);
    assert.doesNotMatch(withoutNotice, ORDINAL_PAIR, `${path} names the pair by a stage ordinal`);
  }
});

test('the catalog declares no document and a declared document must have a file', t => {
  const catalog = readJSON(join(ROOT, 'templates/default.json'));
  assert.deepEqual(catalog.documents, {});
  const f = fixture(t);
  const path = join(f.root, 'templates/default.json');
  writeFileSync(path, JSON.stringify({ ...catalog, documents: { missing: 'templates/missing.md' } }));
  assert.throws(() => resolve(f.binding, f.root), /ENOENT|missing\.md/);
});

// The live text links every ticket. Shared `## Ownership` names the three places and the
// catalog's anonymity; the review's existing link check reads them and fails a bare key on
// Standards. The catalog's own Markdown keeps bare keys and never a workspace URL.
const LIVE_TEXT = ['PR bod', 'proposed breakdown', 'spec comment'];

function liveTextViolations({ shared, review, tickets, catalog }) {
  const violations = [];
  const ownership = /^## Ownership\n([\s\S]*?)\n## /m.exec(shared)?.[1] ?? '';
  for (const phrase of LIVE_TEXT) if (!ownership.includes(phrase)) violations.push(`shared Ownership: no ${phrase}`);
  if (!/workspace URL/i.test(ownership)) violations.push('shared Ownership: no workspace URL');
  if (!/anonymous/.test(ownership)) violations.push('shared Ownership: the catalog is not anonymous');
  if (!/bare keys/.test(ownership)) violations.push('shared Ownership: the catalog may carry a URL');
  const checks = /## Delivery checks\n\n([\s\S]*?)\n\n## /.exec(review)?.[1] ?? '';
  for (const phrase of LIVE_TEXT) if (!checks.includes(phrase)) violations.push(`code-review: does not read ${phrase}`);
  if (!/bare ticket key/.test(checks)) violations.push('code-review: a bare key does not fail');
  if (!/Standards/.test(checks)) violations.push('code-review: a bare key is not a Standards finding');
  if (!/workspace URL/.test(tickets) || !/bare key/.test(tickets)) violations.push('to-tickets: the template does not point at the live-text rule');
  for (const [path, text] of Object.entries(catalog))
    if (path !== 'shared/instructions.md' && text.includes('{{workspace_url}}')) violations.push(`${path}: a catalog file embeds a workspace URL`);
  return violations;
}

test('the live text links every ticket and the review reads the three places', () => {
  const contract = { shared: read('shared/instructions.md'), review: read('skills/code-review/SKILL.md'), tickets: read('skills/to-tickets/SKILL.md'), catalog: catalogText() };
  assert.deepEqual(liveTextViolations(contract), []);
  // A shared rule that omits the comments leaves the spec text unreviewed.
  assert.notDeepEqual(liveTextViolations({ ...contract, shared: contract.shared.replace('spec comments', 'comments') }), []);
  // A review that stops at the PR body lets a bare key through the other two places.
  assert.notDeepEqual(liveTextViolations({ ...contract, review: contract.review.replace(', the proposed breakdown and spec comments', '') }), []);
  // A template without the pointer leaves every published body without the read.
  assert.notDeepEqual(liveTextViolations({ ...contract, tickets: contract.tickets.replace('workspace URL, never a bare key', 'key') }), []);
  // A catalog file that embeds the live base breaks the anonymity rule.
  assert.notDeepEqual(liveTextViolations({
    ...contract,
    catalog: { ...contract.catalog, 'roles/release.md': `${contract.catalog['roles/release.md']} {{workspace_url}}` },
  }), []);
});

// One conflicts rule per ticket: `wakeup list` finds it and `wakeup update` replaces it. A second
// `wakeup create` re-arms a duplicate, which the platform adds rather than replaces.
function conflictViolations({ review, catalog }) {
  const violations = [];
  if (!/wakeup list <ticket>/.test(review)) violations.push('code-review: no wakeup list');
  if (!/wakeup update <ticket> <wakeup-id> --until-pr conflicts --mode continuous/.test(review)) violations.push('code-review: no wakeup update');
  if (!/update.*replaces one rule|update replaces one rule/s.test(review)) violations.push('code-review: update does not replace');
  if (!/create.*only when no rule exists/s.test(review)) violations.push('code-review: create is not the absent-rule case');
  if (/wakeup create <ticket> --until-pr conflicts --mode continuous/.test(review)) violations.push('code-review: re-arms with wakeup create');
  for (const [path, text] of Object.entries(catalog))
    if (path !== 'skills/code-review/SKILL.md' && /wakeup (create|update) <ticket>( <wakeup-id>)? --until-pr conflicts/.test(text))
      violations.push(`${path}: second conflicts arming`);
  return violations;
}

test('the conflicts rule is found and updated in place, never re-created', () => {
  const contract = { review: read('skills/code-review/SKILL.md'), catalog: catalogText() };
  assert.deepEqual(conflictViolations(contract), []);
  // The old create-replaces sentence is the duplicate the update replaces.
  assert.notDeepEqual(conflictViolations({
    ...contract,
    review: contract.review.replace('wakeup update <ticket> <wakeup-id> --until-pr conflicts --mode continuous', 'wakeup create <ticket> --until-pr conflicts --mode continuous'),
  }), []);
  // A second arming copy in another carrier is the duplicate rule.
  assert.notDeepEqual(conflictViolations({
    ...contract,
    catalog: { ...contract.catalog, 'roles/reviewer.md': `${contract.catalog['roles/reviewer.md']} wakeup update <ticket> <wakeup-id> --until-pr conflicts --mode continuous` },
  }), []);
});

// The glossary carries the changed terms, the new rewrite/lease entry and the corrected handoff
// gate: the epic opens in `backlog`, the seat is a readback, and the release is a merge on main.
function glossaryViolations(glossary) {
  const violations = [];
  for (const term of ['integration branch', 'release branch', 'slice release', 'planned owner', 'backlog', 'rewrite/lease'])
    if (!glossary.includes(`**${term}**`)) violations.push(`GLOSSARY.md: no ${term} term`);
  if (!/container's key, forked from its parent container's branch/.test(flat(glossary)))
    violations.push('GLOSSARY.md: the integration branch is not the container key cut from its parent branch');
  if (!/release child's key, forked from the integration branch/.test(glossary)) violations.push('GLOSSARY.md: the release branch is not the release child key');
  if (!/created in\n?`backlog`/.test(glossary)) violations.push('GLOSSARY.md: the epic is not created in backlog');
  if (!/readback/.test(glossary)) violations.push('GLOSSARY.md: the seat is not a readback');
  if (/created in `todo`/.test(glossary)) violations.push('GLOSSARY.md: the epic is created in todo');
  if (!/never an\s+open-head query/.test(glossary)) violations.push('GLOSSARY.md: the slice release still serializes');
  return violations;
}

test('the glossary carries the changed terms and the corrected handoff gate', () => {
  const glossary = read('GLOSSARY.md');
  assert.deepEqual(glossaryViolations(glossary), []);
  // An old epic-`todo` entry is the stale handoff gate.
  assert.notDeepEqual(glossaryViolations(glossary.replace('created in\n`backlog`', 'created in `todo`')), []);
  // A missing rewrite/lease entry leaves the rewrite rule unnamed.
  assert.notDeepEqual(glossaryViolations(glossary.replace('**rewrite/lease**', '**rewrite**')), []);
});

// The release lane is the whole-slice gate: the release branch is the release child's key, the
// order gate is the up-to-date requirement plus `mergeStateStatus` against `main`, and a package
// release is outside the factory. The retired condition, the old prefix query and the park are
// the negatives.
const RELEASE_LANE = ["release branch is the release child's key", 'up-to-date requirement', 'mergeStateStatus', 'against `main`', 'package release', 'outside the factory'];

function releaseLaneViolations({ release, catalog }) {
  const violations = [];
  const text = flat(release);
  for (const phrase of RELEASE_LANE) if (!text.includes(phrase)) violations.push(`roles/release.md: no ${phrase}`);
  if (/--until-issue|`ended`/.test(text)) violations.push('roles/release.md: keeps the retired condition');
  if (/spec\/\*|gh pr list --base main/.test(text)) violations.push('roles/release.md: keeps the serialization query');
  for (const [path, body] of Object.entries(catalog))
    if (path !== 'roles/release.md' && body.includes("release branch is the release child's key"))
      violations.push(`${path}: second release-branch rule`);
  return violations;
}

test('the release contract names the release branch, the up-to-date order gate and the package boundary', () => {
  const contract = { release: read('roles/release.md'), catalog: catalogText() };
  assert.deepEqual(releaseLaneViolations(contract), []);
  // A release contract without the release branch is the old prefix head.
  assert.notDeepEqual(releaseLaneViolations({ ...contract, release: contract.release.replace("release branch is the release child's key", 'release branch is the integration branch') }), []);
  // A contract that keeps the retired condition parks a release the platform already wakes.
  assert.notDeepEqual(releaseLaneViolations({ ...contract, release: `${contract.release} A remaining \`--until-issue\` reads \`ended\`.` }), []);
  // A prefix query is the serialization the lane removes.
  assert.notDeepEqual(releaseLaneViolations({ ...contract, release: `${contract.release} gh pr list --base main` }), []);
  // A second carrier of the release-branch rule is the duplicate the contract removes.
  assert.notDeepEqual(releaseLaneViolations({
    ...contract,
    catalog: { ...contract.catalog, 'roles/planner.md': `${contract.catalog['roles/planner.md']} The release branch is the release child's key.` },
  }), []);
});

// The loop's vocabulary is defined once in the glossary and the charter carries the rule without
// becoming a second copy of shared `## Delivery` or `## Handoffs`. A second definition, a drill
// that still means only a graph change, or a charter that restates a shared rule is the failure.
const LOOP_TERMS = ['loop epic', 'iteration', 'park', 'charter', "count, don't cap"];
const LOOP_VOCABULARY = ['charter', 'journal', 'iteration', 'park', 'count', 'dispatch', 'cascade sweep', 'standing constraint'];
const SHARED_LOOP_PHRASES = ['One open PR per delivering ticket', 'A rework commits to the same head', 'Linked PR is the handoff', 'multica issue pull-requests', 'Every ticket has its planned owner'];

function loopContractViolations({ glossary, planner, guide }) {
  const violations = [];
  const count = (text, needle) => text.split(needle).length - 1;
  for (const term of LOOP_TERMS)
    if (count(glossary, `**${term}**`) !== 1) violations.push(`GLOSSARY.md: ${term} is not defined exactly once`);
  // The drill keeps one entry, widened in place: a graph change, or a change to a wake, a park or
  // an iteration, on the live workflow for the second case.
  if (count(glossary, '**drill**') !== 1) violations.push('GLOSSARY.md: drill is not one entry');
  const drill = entry(glossary, 'drill');
  if (!flat(drill).includes(pin('drill-widened')))
    violations.push('GLOSSARY.md: drill is not widened to a wake, a park or an iteration');
  if (!/live Factory workflow/.test(drill)) violations.push('GLOSSARY.md: the drill does not name the live workflow');
  if (!/issue timeline/.test(drill)) violations.push('GLOSSARY.md: the drill carries no evidence line');
  for (const phrase of LOOP_VOCABULARY) if (!planner.includes(phrase)) violations.push(`roles/planner.md: no ${phrase}`);
  for (const phrase of SHARED_LOOP_PHRASES) if (planner.includes(phrase)) violations.push(`roles/planner.md: repeats shared ${phrase}`);
  // The corrected premise is stated once, in the charter: the assignee dispatches, the column
  // does not, and the park's release is a reassignment rather than the flip alone.
  if (!flat(planner).includes(pin('run-starts-for-assignee')))
    violations.push("roles/planner.md: a run's start is not credited to the assignee");
  if (!/reassigns the epic to the Planner before it ends/.test(planner))
    violations.push("roles/planner.md: the park's release omits the reassignment");
  if (!flat(planner).includes(pin('cold-start-no-move')) || !flat(planner).includes(pin('cold-start-silent')))
    violations.push("roles/planner.md: the cold start is not dated from the creation run's end");
  if (!/`iteration-journal`/.test(planner)) violations.push('roles/planner.md: the journal does not cite its free-prose surface');
  if (!/shared `## Delivery`/.test(planner)) violations.push('roles/planner.md: the charter does not route to shared Delivery');
  // The guide states the readable rule once and reads the charter rather than copying its table.
  if (count(guide, '## The loop epic') !== 1) violations.push('docs/factory.md: the loop is not one section');
  const loop = /^## The loop epic\n\n([\s\S]*?)\n\n## /m.exec(guide)?.[1] ?? '';
  for (const term of ['children include a container', '`in_progress`', 'charter'])
    if (!loop.includes(term)) violations.push(`docs/factory.md: the loop section does not name ${term}`);
  return violations;
}

test('the loop terms are defined once, the drill is widened in place and the charter routes', () => {
  const contract = { glossary: read('GLOSSARY.md'), planner: read('roles/planner.md'), guide: read('docs/factory.md') };
  assert.deepEqual(loopContractViolations(contract), []);
  // A second definition of a loop term is the duplicate the glossary's one-entry rule forbids.
  assert.notDeepEqual(loopContractViolations({ ...contract, glossary: `${contract.glossary}\n\n**park** — a second definition.` }), []);
  // A drill that keeps its old single sense leaves a wake, a park and an iteration unproved.
  assert.notDeepEqual(loopContractViolations({
    ...contract,
    glossary: without(contract.glossary, 'drill-widened'),
  }), []);
  // A second drill entry is the copy the widening exists to avoid.
  assert.notDeepEqual(loopContractViolations({ ...contract, glossary: `${contract.glossary}\n\n**drill** — the copy.` }), []);
  // A charter that restates a shared rule is the second copy the contract removes.
  assert.notDeepEqual(loopContractViolations({ ...contract, planner: `${contract.planner} Linked PR is the handoff.` }), []);
  assert.notDeepEqual(loopContractViolations({ ...contract, planner: `${contract.planner} A rework commits to the same head.` }), []);
  // A charter that repeats the ticket-body rule instead of routing to shared Delivery.
  assert.notDeepEqual(loopContractViolations({ ...contract, planner: contract.planner.replace('follow shared `## Delivery`', 'name their own base and head') }), []);
  // A guide that copies the charter's journal or loses the container's name.
  assert.notDeepEqual(loopContractViolations({ ...contract, guide: `${contract.guide}\n\n## The loop epic\n\nA second copy of the container.` }), []);
  // A charter that credits the column again loses the premise the correction restores.
  assert.notDeepEqual(loopContractViolations({ ...contract, planner: contract.planner.replace("A run starts for the issue's agent assignee, not from the column", 'A column dispatches the run its handler names') }), []);
  // A park whose release is the flip alone leaves the epic on the member seat, and the next
  // stage close notifies the member instead of waking the loop.
  assert.notDeepEqual(loopContractViolations({ ...contract, planner: contract.planner.replace(/reassigns the epic to the Planner before it ends/, 'runs and ends') }), []);
  // A cold start measured from creation rather than from the end of the creation run is the
  // sentence site 2 replaced; deleting the clause must lose that assertion and no other.
  assert.notDeepEqual(loopContractViolations({ ...contract, planner: without(contract.planner, 'cold-start-no-move') }), []);
});

// Only `general` runs on the host, so shared `## Ownership` plans a ticket that needs the host to
// that seat. The `host:` lane line shared `## Delivery` carried is gone: a host step's lane is a
// column's handler, so a second declaration is the copy ADR-0010 names. The one rule in that line
// that is a different one — approval, secrets and account-level steps stay with the human lane —
// is pinned where it moved. The release lane publishes the artifact and hands the install over,
// `general` reports the evidence it finds, and neither claims the other's delivery.
const HOST_LINE = 'host: general | human | none';
const HUMAN_BOUNDARY = 'Approval, secrets and account-level steps stay with the human lane';
const RELEASE_HOST = ['build hash', '`--version`', 'install target', 'never claims the install'];
const GENERAL_HOST = ['take the host action', 'report the evidence on that ticket', 'never claim its delivery'];

function hostViolations({ shared, release, general, catalog }) {
  const violations = [];
  const delivery = /^## Delivery\n([\s\S]*?)\n## /m.exec(shared)?.[1] ?? '';
  const ownership = /^## Ownership\n([\s\S]*?)\n## /m.exec(shared)?.[1] ?? '';
  if (delivery.includes(HOST_LINE)) violations.push('shared Delivery: the host lane line is back');
  if (!ownership.includes('`general`')) violations.push('shared Ownership: the host seat is not named');
  if (!ownership.includes(HUMAN_BOUNDARY)) violations.push('shared Ownership: no human-lane boundary');
  for (const phrase of RELEASE_HOST) if (!flat(release).includes(phrase)) violations.push(`roles/release.md: no ${phrase}`);
  for (const phrase of GENERAL_HOST) if (!flat(general).includes(phrase)) violations.push(`roles/general.md: no ${phrase}`);
  for (const [path, text] of Object.entries(catalog))
    if (path !== 'shared/instructions.md' && text.includes(HOST_LINE)) violations.push(`${path}: second copy of the host lane line`);
  return violations;
}

test('the host lane line is gone and the boundary it carried lives with the human lane', () => {
  const contract = { shared: read('shared/instructions.md'), release: read('roles/release.md'), general: read('roles/general.md'), catalog: catalogText() };
  assert.deepEqual(hostViolations(contract), []);
  // The seat is named once, in `## Ownership`, and never by id: an agent id is the non-portable form.
  const ownership = /^## Ownership\n([\s\S]*?)\n## /m.exec(contract.shared)?.[1] ?? '';
  assert.match(ownership, /`general`/);
  assert.doesNotMatch(ownership, /[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}/i);
  // A contract with the lane line put back sends a host step to whichever lane reads the ticket.
  assert.notDeepEqual(hostViolations({ ...contract, shared: contract.shared.replace('## Delivery\n', `## Delivery\n- A delivery ticket names its host lane: \`${HOST_LINE}\`.\n`) }), []);
  // The boundary sentence vanishing with the line leaves approval and secrets with no carrier.
  assert.notDeepEqual(hostViolations({ ...contract, shared: contract.shared.replace(HUMAN_BOUNDARY, 'Approval steps stay where they are') }), []);
  // A shared contract that stops naming the seat leaves host work with no planned owner.
  assert.notDeepEqual(hostViolations({ ...contract, shared: contract.shared.replace('the live `general` seat', 'the live seat') }), []);
  // A release lane that claims the install is the acceptance the host seat cannot delegate.
  assert.notDeepEqual(hostViolations({ ...contract, release: contract.release.replace('never claims the install', 'completes the install') }), []);
  // A general contract that never reports the evidence leaves the ticket's acceptance unproven.
  // The phrase names the host bullet, so the goal clause's own sentence cannot stand in for it.
  assert.notDeepEqual(hostViolations({ ...contract, general: contract.general.replace('report the evidence on that ticket', 'note the action') }), []);
  // A role that repeats the lane line is the second copy the contract removes.
  assert.notDeepEqual(hostViolations({
    ...contract,
    catalog: { ...contract.catalog, 'roles/implementer.md': `${contract.catalog['roles/implementer.md']} ${HOST_LINE}` },
  }), []);
});

// The goal is one clause in the shared contract and one clause per seat: one sentence copied five
// times is ignored five times, so each role states its own job and each clause carries its own
// qualifier. The goal is never a number, so the carriers are also read for a budget returning.
const GOAL_CLAUSE = [
  'The fewest steps that still meet the done line',
  'The goal binds the work, never the workflow',
  pin('goal-gate-qualifier'),
  '`## NON-GOALS` on the ticket',
  '`## Non-goals` in its spec',
  // The budget is declared before the diff: the timing is what makes it a declaration
  // rather than an account of what the diff turned out to touch.
  'Scope is declared before the diff',
  'a breach is a finding rather than a block',
  'a re-forecast before the diff is always allowed',
];

const SEAT_CLAUSES = {
  planner: [
    'Serve the goal',
    '`## Non-goals` before the slice',
    'the fewest children that reach the done line',
    "every ticket's scope filled from the slice and never guessed",
    pin('planner-one-pass'),
    'several same-stage children preferred over one large one',
  ],
  implementer: [
    'Smallest complete diff inside the declared scope',
    pin('implementer-removal-test'),
    pin('implementer-receipts'),
    pin('implementer-receipts-owner'),
  ],
  reviewer: [
    pin('reviewer-smallest-first'),
    pin('reviewer-correctness-second'),
    'offer a deletion instead of a style nit',
    'record in the verdict the commands you ran',
  ],
  release: [
    'Promote the smallest thing that lands the epic',
    'no scope, no opportunistic fix',
    'nothing the approved slice did not name',
  ],
  general: [
    pin('general-host-step'),
    'report the evidence you found',
    'never let a claim stand in for a check',
  ],
};

function goalViolations({ shared, roles: roleText }) {
  const violations = [];
  const goal = /^## Goal\n([\s\S]*?)\n## /m.exec(shared)?.[1] ?? '';
  if (!goal) violations.push('shared: no `## Goal` section');
  // It opens the contract: the goal is read before any of the rules it governs.
  if (shared.indexOf('## Goal') > shared.indexOf('## Ownership') || !shared.startsWith('## Goal'))
    violations.push('shared: `## Goal` is not the first section');
  for (const phrase of GOAL_CLAUSE) if (!flat(goal).includes(phrase)) violations.push(`shared Goal: no ${phrase}`);
  for (const [role, phrases] of Object.entries(SEAT_CLAUSES))
    for (const phrase of phrases)
      if (!flat(roleText[role] ?? '').includes(phrase)) violations.push(`roles/${role}.md: no ${phrase}`);
  return violations;
}

function goalContract() {
  return {
    shared: read('shared/instructions.md'),
    roles: Object.fromEntries(Object.keys(SEAT_CLAUSES).map(role => [role, read(`roles/${role}.md`)])),
  };
}

test('the goal is one shared clause and five seat clauses, each carrying its qualifier', () => {
  const contract = goalContract();
  assert.deepEqual(goalViolations(contract), []);
  // A shared clause without its qualifier lets a seat save steps by skipping a gate.
  assert.notDeepEqual(goalViolations({ ...contract, shared: contract.shared.replace('never the workflow', 'often the workflow') }), []);
  assert.notDeepEqual(goalViolations({ ...contract, shared: without(contract.shared, 'goal-gate-qualifier') }), []);
  // A clause that loses its own qualifier is the sentence that can be satisfied by a shortcut.
  assert.notDeepEqual(goalViolations({ ...contract, roles: { ...contract.roles, implementer: contract.roles.implementer.replace('or it is removed', '') } }), []);
  // The obligation, not just the object: receipts that "are optional" are receipts no seat owes.
  assert.notDeepEqual(goalViolations({ ...contract, roles: { ...contract.roles, implementer: substitute(contract.roles.implementer, 'implementer-receipts-owner', 'are optional') } }), []);
  assert.notDeepEqual(goalViolations({ ...contract, roles: { ...contract.roles, release: contract.roles.release.replace('no opportunistic fix', 'fix what you find') } }), []);
  assert.notDeepEqual(goalViolations({ ...contract, roles: { ...contract.roles, general: contract.roles.general.replace('report the evidence you found', 'note the action') } }), []);
  // The Planner's own qualifier: a ticket that fits one pass by being cut is not a ticket that
  // fits because it was sliced small.
  assert.notDeepEqual(goalViolations({ ...contract, roles: { ...contract.roles, planner: without(contract.roles.planner, 'planner-one-pass') } }), []);
  // A budget declared around the diff is an account of the diff, not a budget.
  assert.notDeepEqual(goalViolations({ ...contract, shared: contract.shared.replace('Scope is declared before the', 'Scope is declared around the') }), []);
  // One sentence copied into every seat is the shape the six clauses exist to replace.
  const copied = { ...contract, roles: Object.fromEntries(Object.keys(SEAT_CLAUSES).map(role => [role, contract.roles.implementer])) };
  assert.notDeepEqual(goalViolations(copied), []);
});

// The pair is a Planner reading: candidate verification runs before the release, so the
// verification is the lower pair kind and the release is highest and last — stated by kind, read
// beside the promote recipe, which is the only promotion table.
const PLANNER_PAIR = [pin('pair-candidate-before-release'), "at the lower of the container's two highest stages", 'held in `backlog` until the verification is `done`', 'only on a `requirement` remedy'];
const PLANNER_PROMOTION = ['Promotion is `just promote <epic>`', pin('promotion-row-any-other'), 'it is the one kind no mode selects', 'the release is promoted only on a verification PASS'];
// The sentence beside the recipe: the epic-wide label picks the planned owner, and a move is a route.
// The precedence is the operative half — a lane that defers to the planned owner is the label
// unstated — so it is pinned beside the lane it wins over.
const PLANNER_PRECEDENCE = [pin('planner-precedence'), "for the epic's whole delivery lane", 'not a second promotion path', 'A later change of seat is a route, never a hand edit'];

function plannerPairViolations(planner) {
  const violations = [];
  const text = flat(planner);
  for (const phrase of PLANNER_PAIR) if (!text.includes(phrase)) violations.push(`roles/planner.md: no ${phrase}`);
  for (const phrase of PLANNER_PROMOTION) if (!text.includes(phrase)) violations.push(`roles/planner.md: no ${phrase}`);
  for (const phrase of PLANNER_PRECEDENCE) if (!text.includes(phrase)) violations.push(`roles/planner.md: no ${phrase}`);
  if (/final child is release[^.]+\bplus\b/.test(text)) violations.push('roles/planner.md: the old final-child reading returns');
  if (/final stage/.test(text)) violations.push('roles/planner.md: the pair is named by an ordinal');
  // The promotion table left this file: a row here is the second table the recipe removed.
  const rows = planner.split('\n').filter(line => /^\|/.test(line));
  if (rows.length) violations.push(`roles/planner.md: the promotion table is back with ${rows.length} rows`);
  if (!/routes\/table\.json/.test(planner)) violations.push('roles/planner.md: the table is not cited');
  return violations;
}

test('the planner reads the release plus its verification beside the promote recipe', () => {
  const planner = read('roles/planner.md');
  assert.deepEqual(plannerPairViolations(planner), []);
  // The superseded reading is the whole failure: an epic that ends on the release is unverified.
  assert.notDeepEqual(plannerPairViolations(without(planner, 'pair-candidate-before-release')), []);
  // A promotion table restored beside the recipe is the second mapping the table removed.
  assert.notDeepEqual(plannerPairViolations(`${planner}\n| any | release | \`release_progress\` |\n`), []);
  // A verification line that leaves the row open lets a mode promote it differently.
  assert.notDeepEqual(plannerPairViolations(planner.replace('by the same `promoted` row as any other', 'on its own row')), []);
  // Dropping either half of the precedence leaves the planned owner an unstated selector.
  assert.notDeepEqual(plannerPairViolations(planner.replace('the planned owner for the epic\'s whole delivery lane', 'several inputs')), []);
  // A lane that defers to the planned owner is the label unstated, so the precedence itself is
  // pinned and not only the lane it covers.
  assert.notDeepEqual(plannerPairViolations(substitute(planner, 'planner-precedence', 'defers to the planned owner')), []);
  assert.notDeepEqual(plannerPairViolations(planner.replace('a route, never a hand edit', 'a request for permission')), []);
});

// The close is one call whose answer is its one line (A1, A2, A4, A5, A6). The runtime posts a run's
// final answer on the ticket that started it, so a contract that only forbids a comment is the
// narrative the platform writes anyway: the close ends with the line `just close` prints, and that
// line is what the reader gets. The promotion is `promote.js`'s plan, so a second call that moves the
// frontier is the order this epic removes. The iteration close's order is stated once, in the Planner
// contract; the guide's passage carries the delivery and the line, and shared `## Handoffs` cites the
// section instead of restating either. A spec child filed on any class but `defect` is a new
// iteration after a pass.
const CLOSE_CALL = /`((?:just|multica) [^`]+)`/g;
// A comment a *run* posts is the narrative; the runtime's own delivery of the answer is required, so
// the guard names the actor: `the runtime posts a run's final answer as a comment` passes.
const CLOSE_RUN_COMMENT = /\b(?:the|a) run\b[^.]{0,80}?\b(?:posts?|writes?|adds?|replies\s+(?:with|to))\b[^.]{0,40}?\bcomments?\b/i;
const CLOSE_CITE = /`roles\/planner\.md`'s `## The close`/g;
const closeCalls = text => [...text.matchAll(CLOSE_CALL)].map(([, call]) => call);

function closeContractViolations({ planner, guide, shared, glossary = '' }) {
  const violations = [];
  const close = section(planner, '## The close');
  const passage = section(guide, '## An iteration is the unit of change');
  const handoffs = section(shared, '## Handoffs');
  if (!close) violations.push('roles/planner.md: no `## The close` section');
  if (!handoffs) violations.push('shared/instructions.md: no `## Handoffs` section');
  for (const [path, text] of [['roles/planner.md', close], ['docs/factory.md', passage]]) {
    const calls = closeCalls(text);
    if (!calls.some(call => /^just close\b/.test(call))) violations.push(`${path}: the close names no \`just close <epic>\` call`);
    if (!calls.some(call => /^multica issue edit-description\b/.test(call))) violations.push(`${path}: the iteration close names no ledger edit`);
    for (const call of calls.filter(call => /^multica issue comment (?:add|reply)\b/.test(call)))
      violations.push(`${path}: the close names a comment step (${call})`);
    // A second call that moves the frontier writes the stage twice: the plan is `promote.js`'s.
    for (const call of calls.filter(call => /^just promote\b/.test(call)))
      violations.push(`${path}: the close names a second promotion call (${call})`);
    if (CLOSE_RUN_COMMENT.test(flat(text))) violations.push(`${path}: the close states a comment the run posts`);
    if (!/only on a `requirement` remedy/.test(flat(text))) violations.push(`${path}: the spec child is filed whatever the verdict`);
    // A4's two statements, one carrier each and both of them in both carriers.
    if (!/the runtime posts a run's final answer[^.]{0,80}\bcomment/i.test(flat(text)))
      violations.push(`${path}: what the runtime does with a final answer is not stated`);
    if (!/the close's answer is its one line/.test(flat(text)))
      violations.push(`${path}: the close's answer is not stated as its one line`);
  }
  if (!/and nothing else/.test(flat(close))) violations.push('roles/planner.md: the stage close is not one call and nothing else');
  // A6: the order is stated once. The Planner contract carries the four acts in their order; the
  // guide's passage names the acts it owes without restating the order the run ends on, and its
  // next-iteration row agrees that the child it files is promoted.
  const acts = [close.indexOf('`just close <epic>`'), close.indexOf('`multica issue edit-description`'),
    close.indexOf('`just file`'), close.lastIndexOf('`just close <epic>`')];
  if (acts.some(at => at < 0) || acts.some((at, index) => index > 0 && at <= acts[index - 1]))
    violations.push('roles/planner.md: the iteration close is not close, ledger, file, close again in that order');
  if ([...passage.matchAll(/`just close <epic>`/g)].length !== 1)
    violations.push('docs/factory.md: the close\'s order is restated, not carried by the Planner contract');
  if (!/\| next iteration \|[^\n]*filed `backlog` and promoted/.test(guide))
    violations.push('docs/factory.md: the next-iteration row does not agree that the filed child is promoted');
  // The seats' own list of acts cannot carry a second promotion for the stage close: a Planner who
  // reads `just promote <epic>` where the stage closes ends its run with a narrative, not the line.
  const moves = section(guide, '## Who moves what');
  if (!moves.includes('`just close <epic>`'))
    violations.push('docs/factory.md: the Planner\'s stage close names no `just close <epic>`');
  if (moves.includes('`just promote <epic>`'))
    violations.push('docs/factory.md: the seats name `just promote <epic>` where a stage closes');
  // A4: shared cites the close once, names its call, and restates neither statement.
  const cited = [...handoffs.matchAll(CLOSE_CITE)].length;
  if (cited !== 1) violations.push(`shared/instructions.md: Handoffs cites the close ${cited} times, not once`);
  if (!/`just close <epic>`/.test(handoffs)) violations.push('shared/instructions.md: Handoffs does not name the close\'s one call');
  if (/the runtime posts|the close's answer is|close: stage/i.test(flat(handoffs)))
    violations.push('shared/instructions.md: Handoffs restates the close contract');
  // A6: the line's shape is the close page's, so the Planner contract cites that page and no carrier
  // keeps a copy of the line's fields. The copy is the enumeration — the stage that closed beside
  // the children it moved — because a paraphrase of four fields is the second shape the one render
  // exists to remove; a carrier that names one field is describing an act, and that stays.
  if (!/`docs\/specs\/the-close-the-runtime-delivers\.md`/.test(close))
    violations.push('roles/planner.md: the close does not cite the close\'s contract');
  for (const [path, text] of [['roles/planner.md', close], ['docs/factory.md', passage],
    ['shared/instructions.md', handoffs], ['GLOSSARY.md', glossary]]) {
    const carried = flat(text);
    if (/the stage that closed/.test(carried) && /the children it moved/.test(carried))
      violations.push(`${path}: the close's line fields are restated, not cited`);
  }
  return violations;
}

// The line's own fixture, read from the recipe: the render is the line's one home, so a close whose
// promotion moved `MIR-665` prints its key and nothing else — and an answer that adds prose after it
// is the narrative the runtime would post on the run's behalf.
const closeChild = (key, status, identity) => ({ id: identity, identifier: key, status, description: 'Kind: delivery' });
const closeParts = () => ({
  children: { stages: [
    { stage: 8, issues: [closeChild('MIR-663', 'done', 'c-663')] },
    { stage: 9, issues: [closeChild('MIR-665', 'backlog', 'c-665')] },
  ] },
  stage: 9,
  plans: [{ ticket: 'c-665' }],
});
const CLOSE_LINE = 'close: stage 8 → stage 9 · MIR-665';

test('the close is one call whose answer is its line, and the runtime delivers that line', () => {
  const planner = read('roles/planner.md');
  const guide = read('docs/factory.md');
  const shared = read('shared/instructions.md');
  const glossary = read('GLOSSARY.md');
  const contract = { planner, guide, shared, glossary };
  assert.deepEqual(closeContractViolations(contract), []);
  // The second carrier beside the close is the narrative the runtime already delivers, on either
  // carrier: a comment step named among the run's calls fails, and so does prose that has a run post
  // one. The runtime's own delivery is the statement the contract exists for, and it passes.
  const step = '- Post `multica issue comment add <epic>` with the stage summary.\n\n';
  assert.notDeepEqual(closeContractViolations({ ...contract, planner: planner.replace('## The close\n\n', `## The close\n\n${step}`) }), []);
  assert.notDeepEqual(closeContractViolations({ ...contract,
    guide: guide.replace('## An iteration is the unit of change\n\n', `## An iteration is the unit of change\n\n${step}`) }), []);
  assert.notDeepEqual(closeContractViolations({ ...contract, planner: planner.replace('The runtime posts a', 'The run posts a') }), []);
  // A second call that moves the frontier is the order this epic removes.
  assert.notDeepEqual(closeContractViolations({ ...contract,
    planner: planner.replace('one call applies the kind-keyed frontier', 'one call runs `just promote <epic>` —') }), []);
  assert.notDeepEqual(closeContractViolations({ ...contract,
    guide: guide.replace('A stage close is `just close <epic>` and nothing else', 'A stage close is `just promote <epic>` and nothing else') }), []);
  // A spec child filed on every class is a new iteration after a pass, on either carrier.
  assert.notDeepEqual(closeContractViolations({ ...contract, planner: planner.replace('only on a `requirement` remedy', 'on any verdict') }), []);
  assert.notDeepEqual(closeContractViolations({ ...contract, guide: guide.replace('only on a `requirement` remedy', 'on any verdict') }), []);
  // A stage close that adds its own act is the second call the promotion already made.
  assert.notDeepEqual(closeContractViolations({ ...contract, planner: planner.replace('and nothing else', 'and its own records') }), []);
  // Nor is the answer the line alone if the contract says the close posts a narrative instead.
  assert.notDeepEqual(closeContractViolations({ ...contract,
    guide: guide.replace("and the close's answer is its one line", 'and the close posts a stage summary') }), []);
  // A6: the order is stated once, so a guide that closes again after filing restates it.
  assert.notDeepEqual(closeContractViolations({ ...contract,
    guide: guide.replace('A stage close is `just close <epic>` and nothing else', 'A stage close is `just close <epic>` and nothing else; after filing the child, `just close <epic>` again') }), []);
  // And a Planner contract whose last act is the filing, not the promotion, has lost the order.
  assert.notDeepEqual(closeContractViolations({ ...contract,
    planner: planner.replace('and `just close <epic>` again', 'and stop there') }), []);
  // A seat section that closes the stage with `just promote <epic>` is the narrative back, because
  // that run's answer is not the close's line.
  assert.notDeepEqual(closeContractViolations({ ...contract,
    guide: guide.replace('Close the stage with `just close <epic>`,', 'Close the stage with `just promote <epic>`,') }), []);
  assert.notDeepEqual(closeContractViolations({ ...contract,
    guide: guide.replace('the next spec child is filed `backlog` and promoted', 'the next spec child is filed `backlog`') }), []);
  // And a Planner contract without the section is the close unstated.
  assert.notDeepEqual(closeContractViolations({ ...contract, planner: planner.replace('\n## The close\n', '\n## Closing\n') }), []);
  // A4: shared cites the section once and restates neither statement it carries.
  assert.notDeepEqual(closeContractViolations({ ...contract,
    shared: shared.replace("`roles/planner.md`'s `## The close`", 'the planner contract') }), []);
  assert.notDeepEqual(closeContractViolations({ ...contract,
    shared: shared.replace('- A stage close is not a transition', '- The runtime posts the answer as a comment.\n- A stage close is not a transition') }), []);
  // A6: the Planner contract cites the close's page instead of naming the line's four fields, and no
  // copy of those fields survives in the guide, the shared identity or the glossary.
  const fields = 'The line names the stage that closed and the children it moved.';
  assert.notDeepEqual(closeContractViolations({ ...contract,
    planner: planner.replace('The line\'s shape is the close\'s contract', `${fields} The line's shape is the close's contract`) }), []);
  assert.notDeepEqual(closeContractViolations({ ...contract,
    planner: planner.replace('`docs/specs/the-close-the-runtime-delivers.md` § D2', 'the close page § D2') }), []);
  assert.notDeepEqual(closeContractViolations({ ...contract,
    guide: guide.replace('The verdict is acceptance, not the merge', `${fields}\n\nThe verdict is acceptance, not the merge`) }), []);
  assert.notDeepEqual(closeContractViolations({ ...contract,
    shared: shared.replace('Cite it; restate neither.', `Cite it; restate neither. ${fields}`) }), []);
  assert.notDeepEqual(closeContractViolations({ ...contract, glossary: `${glossary}\n${fields}\n` }), []);
  // A5: the rendering half is a fixture over the recipe's own render — the line alone passes, and one
  // line of prose under it is the answer the runtime would post becoming a narrative again.
  const answer = renderClose(closeParts());
  assert.equal(closeAnswer(answer), CLOSE_LINE);
  assert.equal(renderClose(closeParts()).trimEnd(), CLOSE_LINE);
  assert.throws(() => closeAnswer(`${answer}\nClosed the epic; the next iteration is filed.`), /one line/);
  assert.throws(() => closeAnswer(`${answer}Verified on the fixture epic.`), /one line/);
});

// A ticket's state is one call (A5): the guide and the seat briefs name the read as `just ticket`,
// and the layout is `scripts/ticket.js`'s one home — a carrier that restates it is a second copy of a
// format the recipe renders, and a brief that names the platform read by hand is the four reads the
// call exists to replace.
const TICKET_CALL = /`just ticket </;
const TICKET_READ = /\bmultica issue (?:get|children|comment list|pull-requests)\b/;
const TICKET_LAYOUT = /`kind:`|`stage:`|`parent:`|\bfrontier {2}stage\b|`head [A-Z]+-\d+ →|[A-Z]+-\d+ {2}(?:backlog|todo|in_progress|in_review|blocked|done|cancelled) {2}/;
const BRIEF_FILES = ['general', 'implementer', 'planner', 'release', 'reviewer'];
const briefs = () => Object.fromEntries(BRIEF_FILES.map(name => [`roles/${name}.md`, read(`roles/${name}.md`)]));

function ticketCallViolations({ guide, briefs: carried }) {
  const violations = [];
  const routeTable = section(guide, '## The route table');
  if (!TICKET_CALL.test(routeTable)) violations.push('docs/factory.md: the route table names no `just ticket <key>` call');
  for (const [path, text] of Object.entries(carried)) {
    if (TICKET_LAYOUT.test(text)) violations.push(`${path}: restates the layout`);
    if (TICKET_READ.test(text) && !TICKET_CALL.test(text)) violations.push(`${path}: names a platform read with no \`just ticket\` call`);
  }
  return violations;
}

test('a ticket is one call, and no carrier restates the layout it renders', () => {
  const contract = { guide: read('docs/factory.md'), briefs: briefs() };
  assert.deepEqual(ticketCallViolations(contract), []);
  // The guide names the call where it names the reads; a section without it is the four reads back.
  assert.notDeepEqual(ticketCallViolations({ ...contract,
    guide: contract.guide.replace('`just ticket <key>` prints the state line', 'the ticket\'s state') }), []);
  // A brief that reads the platform by hand is the call unstated, on either read it replaces.
  for (const command of ['`multica issue get <ticket>`', '`multica issue children <epic>`'])
    assert.notDeepEqual(ticketCallViolations({ ...contract, briefs: { ...contract.briefs,
      'roles/planner.md': contract.briefs['roles/planner.md'].replace('`just ticket <epic>`', command) } }), []);
  // And the layout stays the recipe's: a brief that names its fields or quotes a rendered line is
  // the second carrier, whichever brief carries it.
  for (const quote of ['prints `kind:`, `stage:` and `parent:`', 'MIR-644  in_progress  implementer  kind: delivery'])
    assert.notDeepEqual(ticketCallViolations({ ...contract, briefs: { ...contract.briefs,
      'roles/implementer.md': `${contract.briefs['roles/implementer.md']}\n- ${quote}\n` } }), []);
});

// A pull request is one call (A5): the guide names `just pr` where it names the title, the base and
// the link read-back, and the implementer brief names it where it names the pull request. The
// recipe's rules stay the recipe's — a carrier that restates the base's mapping is the second copy
// D5 retires, because the call derives what the sentence would pin.
const PR_CALL = /`just pr(?![a-z])/;
const PR_RESTATED = [/its parent epic's key for a delivery child/, /`main` only for the release/,
  /the PR body carries the detail/];
const PR_CARRIERS = [
  ['## Commits', 'the title'],
  ['## Who moves what', 'the base'],
  ['## The handoff is proved', 'the link read-back'],
];

function prCallViolations({ guide, implementer }) {
  const violations = [];
  for (const [heading, fact] of PR_CARRIERS)
    if (!PR_CALL.test(flat(section(guide, heading)))) violations.push(`docs/factory.md ${heading}: names no \`just pr\` call for ${fact}`);
  if (!PR_CALL.test(flat(implementer))) violations.push('roles/implementer.md: names no `just pr` call');
  for (const pattern of PR_RESTATED) {
    if (pattern.test(flat(section(guide, '## Who moves what')))) violations.push('docs/factory.md ## Who moves what: restates the base the recipe derives');
    if (pattern.test(flat(implementer))) violations.push('roles/implementer.md: restates what the recipe derives');
  }
  return violations;
}

test('a pull request is one call, and no carrier restates what it derives', () => {
  const guide = read('docs/factory.md');
  const implementer = read('roles/implementer.md');
  const contract = { guide, implementer };
  assert.deepEqual(prCallViolations(contract), []);
  // Each of the three facts is a place a run types an identifier by hand, so a section that names
  // it without the call is the hand-composition the recipe replaces.
  const strip = text => text.replace(/`just pr(?![a-z])[^`]*`/g, 'the recipe');
  const withoutCall = (text, headings) => headings.length
    ? headings.reduce((mutated, heading) => {
      const original = section(mutated, heading);
      return mutated.replace(original, strip(original));
    }, text)
    : strip(text);
  for (const [heading] of PR_CARRIERS)
    assert.notDeepEqual(prCallViolations({ ...contract, guide: withoutCall(guide, [heading]) }), [], heading);
  // The base's mapping is the recipe's reading of `Kind:`, and a carrier that states it is the
  // second copy — whichever phrasing it uses.
  for (const mapping of ['its parent epic\'s key for a delivery child', '`main` only for the release'])
    assert.notDeepEqual(prCallViolations({ ...contract,
      guide: guide.replace('the call derives the base from the kind', `branch from the base the kind derives — ${mapping} —`) }), [], mapping);
  // And a brief that loses the call keeps the ritual it replaces.
  assert.notDeepEqual(prCallViolations({ ...contract, implementer: withoutCall(implementer, []) }), []);
});

// The review asks the goal's three questions before the verdict, and the exit rule is not edited:
// a verification has no base and no merge, so a fifth bullet would ask every PASS a question that
// does not apply.
const REVIEW_QUESTIONS = [
  'The smallest change.',
  'The declared scope.',
  'The receipts.',
  pin('checks-beyond-done-line'),
  pin('checks-addition-reason'),
  pin('checks-file-outside-scope'),
  pin('checks-branch-no-input'),
  pin('checks-not-run-written'),
  pin('checks-claim-is-blocking'),
  pin('checks-claim-blocking'),
];
// The order is the rule: the smallest change is asked before correctness is defended, so a swap is
// a different review even though the same three questions are present.
const REVIEW_ORDER = ['The smallest change', 'The declared scope', 'The receipts'];

function goalQuestionViolations(review) {
  const violations = [];
  const section = /^## The goal questions\n\n([\s\S]*?)\n## /m.exec(review)?.[1] ?? '';
  if (!section) violations.push('code-review: no `## The goal questions` section');
  const text = flat(section);
  for (const phrase of REVIEW_QUESTIONS) if (!text.includes(phrase)) violations.push(`code-review: no ${phrase}`);
  if (!/on the Standards axis and before the verdict is written/.test(text)) violations.push('code-review: the questions are not asked before the verdict');
  // Three questions, whatever their emphasis: the count and the order are two different rules, and
  // a fourth question is a fourth question whether or not its heading is bolded.
  if ([...section.matchAll(/^\d+\. /gm)].length !== 3) violations.push('code-review: the goal questions are not three');
  // Read the questions in the order they are asked, not only that they are all there.
  const asked = [...section.matchAll(/^\d+\. \*\*(.+?)\.\*\*/gm)].map(([, question]) => question);
  if (asked.join() !== REVIEW_ORDER.join())
    violations.push(`code-review: the goal questions are ${asked.join(', ')}, not the smallest change first`);
  // The section sits after the delivery checks and before the spec set read.
  const order = ['## Delivery checks', '## The goal questions', '## The spec PASS set read'].map(heading => review.indexOf(heading));
  if (order.some(index => index < 0) || order.join() !== [...order].sort((a, b) => a - b).join())
    violations.push('code-review: the goal questions are not between the delivery checks and the set read');
  // The exit rule is one ordered rule at three acts: three numbered steps, no bullet list, the
  // kind read that tells a spec PR from a delivery PR, and the three label reads.
  const rule = /## The exit rule\n\n([\s\S]*?)\n\n## /.exec(review)?.[1] ?? '';
  const acts = [...rule.matchAll(/^\d+\. \*\*(.+?)\*\*/gm)].map(([, act]) => act);
  if (acts.length !== 3) violations.push(`code-review: the exit rule is ${acts.length} acts, not three`);
  if (/^- /m.test(rule)) violations.push('code-review: the exit rule is a bullet list');
  if (!/first match wins/.test(rule)) violations.push('code-review: the rule is not ordered');
  if (!/an absent label means the agent acts/.test(rule)) violations.push('code-review: the rule does not state the absent-label read');
  for (const act of ['`Kind: spec`', '`Kind: release`', 'integration branch'])
    if (!rule.includes(act)) violations.push(`code-review: the exit rule has no ${act} act`);
  if (/base is `main`/.test(rule)) violations.push('code-review: the exit rule reads a release from `main` rather than its kind');
  // The spec act is conditional, which is what lets an iteration run unattended; the release act
  // and the implement act read the same way, absent meaning the agent.
  const oneLine = rule.replace(/\s+/g, ' ');
  if (!/Under `has-human-spec` the PR takes `pass`/.test(oneLine)) violations.push('code-review: a spec PR takes pass without the label');
  if (!/without the label it takes `merged` at the reviewed head/.test(oneLine)) violations.push('code-review: an absent spec label does not merge');
  if (!/under `has-human-release` it takes `pass`/.test(oneLine)) violations.push('code-review: the release act is unconditional');
  if (!/gh pr view [^\n]*--json baseRefName/.test(rule)) violations.push('code-review: the exit rule lost the base read');
  if (!/multica issue get [^\n]*--output json/.test(rule)) violations.push('code-review: the exit rule lost the label read');
  return violations;
}

test('the review asks the goal questions and leaves the exit rule alone', () => {
  const review = read('skills/code-review/SKILL.md');
  assert.deepEqual(goalQuestionViolations(review), []);
  // A review that drops the receipts lets "passing" be a claim rather than a run.
  assert.notDeepEqual(goalQuestionViolations(without(review, 'checks-claim-is-blocking')), []);
  // The consequence is the rule: a claim demoted from blocking to a note is the severity walked
  // away from, and it fails the pin that holds the severity, not a replace anchor.
  assert.notDeepEqual(goalQuestionViolations(substitute(review, 'checks-claim-blocking', 'is noted')), []);
  // The scope rule deleted whole — both its clauses and its consequence, not one phrase — is the
  // deletion A3 asks for.
  assert.notDeepEqual(goalQuestionViolations(review.replace(/\s*A file outside the\s+scope, or a branch no input breaks, is a finding\./, '')), []);
  // A review that asks correctness before the smallest change has reordered the rule itself.
  assert.notDeepEqual(goalQuestionViolations(review
    .replace('1. **The smallest change.**', '1. **The declared scope.**')
    .replace('2. **The declared scope.**', '2. **The smallest change.**')), []);
  // A fourth question is the gate the goal forbids, bolded or not. The line is appended to the
  // section's own end, so the fixture anchors on the section and not on a sentence a pin may be
  // reworded under.
  const goals = section(review, '## The goal questions');
  const withFourth = line => review.replace(goals, `${goals}\n${line}`);
  assert.notDeepEqual(goalQuestionViolations(withFourth('4. **The licence.** Not asked.')), []);
  assert.notDeepEqual(goalQuestionViolations(withFourth('4. Consider the licence before merging.')), []);
  assert.notDeepEqual(goalQuestionViolations(withFourth('4. **The licence:** not asked here.')), []);
  // A spec PR that always takes `pass` is the unconditional exit this slice makes conditional.
  assert.notDeepEqual(goalQuestionViolations(review.replace('Under `has-human-spec` the PR\n   takes `pass`', 'The PR\n   takes `pass`')), []);
  // A fourth act, or a bullet beside the three steps, is a menu rather than a rule.
  assert.notDeepEqual(goalQuestionViolations(review.replace('The kind is what tells', '- A verification completes on its verdict.\n- The kind is what tells')), []);
  // A review that asks the questions after the verdict has already written it.
  assert.notDeepEqual(goalQuestionViolations(review.replace('on the Standards axis and before the verdict is written', 'with the verdict')), []);
});

// The glossary defines the goal's terms once and stage 1 landed them; the pins here are the
// entry's absence, and the caps stay deleted.
const GOAL_TERMS = {
  '**goal**': 'checked by a reader against a diff, never by a count',
  '**non-goals**': 'changed before the diff rather than explained after it',
  '**declared budget**': 'Size is judged in files cited, never in a number',
  '**design section**': 'otherwise the slice states that its design is none',
  '**verification**': 'A verification opens no pull request',
  '**verdict class**': '`unverifiable` completes the ticket with an `inconclusive` verdict',
  '**deployed surface**': '`none` is a valid and checked surface',
  '**iterations ledger**': 'the epic body\'s `## Iterations` section',
};
const CAP_TERMS = ['1 KB', '800 bytes', '340 words', '130 words', '100 characters', 'over-cap'];

function goalGlossaryViolations({ glossary, catalog }) {
  const violations = [];
  const text = flat(glossary);
  for (const [term, phrase] of Object.entries(GOAL_TERMS)) {
    if (glossary.split(term).length - 1 !== 1) violations.push(`GLOSSARY.md: ${term} is not defined exactly once`);
    if (!text.includes(phrase)) violations.push(`GLOSSARY.md: ${term} does not say ${phrase}`);
  }
  // No cap returns to the carriers the goal clauses landed in, and nothing measures a length.
  for (const [path, body] of Object.entries(catalog)) {
    if (!/^(shared|roles|skills)\//.test(path)) continue;
    for (const term of CAP_TERMS) if (body.includes(term)) violations.push(`${path}: restates the ${term} cap`);
  }
  const goal = /^## Goal\n([\s\S]*?)\n## /m.exec(catalog['shared/instructions.md'] ?? '')?.[1] ?? '';
  const carriers = [goal, ...Object.keys(SEAT_CLAUSES).map(role => catalog[`roles/${role}.md`] ?? ''),
    /^## The goal questions\n\n([\s\S]*?)\n## /m.exec(catalog['skills/code-review/SKILL.md'] ?? '')?.[1] ?? ''];
  for (const body of carriers)
    if (/\b\d+\s*(?:bytes?|words?|lines?|characters?|chars?|kb)\b/i.test(body))
      violations.push('a goal carrier states a numeric budget');
  return violations;
}

test('the glossary defines the goal once and no cap returns to the carriers', () => {
  const contract = { glossary: read('GLOSSARY.md'), catalog: catalogText() };
  assert.deepEqual(goalGlossaryViolations(contract), []);
  // A second definition is the copy the glossary's one-entry rule forbids.
  assert.notDeepEqual(goalGlossaryViolations({ ...contract, glossary: `${contract.glossary}\n\n**goal** — the copy.` }), []);
  // A term without its qualifier is the definition that lets the goal become a count.
  assert.notDeepEqual(goalGlossaryViolations({
    ...contract,
    glossary: contract.glossary.replace('Size is judged in files cited, never in a number', 'Size is judged'),
  }), []);
  // A cap in a carrier is the measure the catalogue deleted.
  assert.notDeepEqual(goalGlossaryViolations({
    ...contract,
    catalog: { ...contract.catalog, 'roles/reviewer.md': `${contract.catalog['roles/reviewer.md']} Keep the verdict under 340 words.` },
  }), []);
  assert.notDeepEqual(goalGlossaryViolations({
    ...contract,
    catalog: { ...contract.catalog, 'shared/instructions.md': `${contract.catalog['shared/instructions.md']} The diff stays within 800 bytes.` },
  }), []);
});

/* ------------------------------------------------- the audit's three ticket checks */

// One live state, built to the catalogue's own declaration: the seven positions with no handler, the
// live label set, and the `hold-reason` definition, so a case adds only tickets and rules.
const auditTable = loadTable(ROOT);
const auditCatalog = loadTemplate();
const ticketBody = () => renderIssue({ repository: 'miran248/multica-workspace', kind: 'delivery', goal: 'A goal.',
  acceptance: ['A criterion.'], traps: [], non_goals: ['No scope.'] });
// Nothing may be left idle: one predicate, one line naming the fact that holds the ticket there,
// and every resting position silent. The two shapes this programme met have their own fixture.
const heartbeatRule = { id: 'wake-hb', kind: 'every', mode: 'continuous', enabled: true,
  interval_seconds: 86400, instruction: HEARTBEAT_INSTRUCTION };
const guardRule = (overrides = {}) => ({ id: 'wake-g', kind: 'event', mode: 'once', enabled: true,
  disabled_at: null, paused_reason: null, fire_count: 0, event_types: GUARD_EVENTS,
  instruction: GUARD_INSTRUCTION, ...overrides });
// The woken board's rules: every container carries its heartbeat and every child ticket its guard, so
// a fixture that does not name an issue's rules models the board `just wake <epic>` left behind. A
// test silences the default for one ticket by naming it in `wakes` — an empty array is no rule.
const woken = (issues, wakes = {}) => {
  const containers = new Set(issues.map(issue => issue.parent_issue_id).filter(Boolean));
  const filled = { ...wakes };
  for (const issue of issues) if (!(issue.id in filled)) filled[issue.id] = [containers.has(issue.id) ? heartbeatRule : guardRule()];
  return filled;
};
const auditLive = (issues, wakes = {}, pulls = []) => ({
  workflow: 'Factory',
  steps: auditTable.statuses.map(status => ({ status_key: status, handler: { type: 'none' } })),
  labels: Object.values(auditCatalog.labels).map(label => label.name),
  properties: [{ id: 'prop-1', name: 'hold-reason', type: 'select', config: { options: auditCatalog.properties['hold-reason'].options.map((name, index) => ({ id: `option-${index}`, name, color: '#6b7280' })) } }],
  issues,
  wakes: woken(issues, wakes),
  pulls,
});
const auditLines = (issues, wakes, pulls) => drift({ table: auditTable, catalog: auditCatalog, live: auditLive(issues, wakes, pulls) });
const auditTicket = (overrides = {}) => ({ id: 'ticket-1', identifier: 'MIR-10', status: 'in_progress', status_category: 'in_progress', description: ticketBody(), properties: {}, ...overrides });

test('a parentless ticket an agent seat owns is a line, and the human seat\'s own is not', () => {
  // The exemption is the human lane: its tickets are pulled by the person, not by a promotion.
  assert.deepEqual(auditLines([auditTicket({ assignee_type: 'agent' })]), ['MIR-10: parent ≠ absent']);
  assert.deepEqual(auditLines([auditTicket({ assignee_type: 'member' })]), []);
  // A child is reached by its promotion, and a closed ticket is not open.
  assert.deepEqual(auditLines([auditTicket({ assignee_type: 'agent', parent_issue_id: 'parent' })]), []);
  assert.deepEqual(auditLines([auditTicket({ assignee_type: 'agent', status: 'done', status_category: 'done' })]), []);
  // A container is a root by construction — `just file` requires a parent, so it can only emit a
  // child — and its own shape is not the child body: neither check judges it.
  assert.deepEqual(auditLines([
    auditTicket({ id: 'container', identifier: 'MIR-1', status: 'in_progress', status_category: 'in_progress', description: '## WHAT\n\nA container.\n' }),
    auditTicket({ id: 'child', identifier: 'MIR-2', parent_issue_id: 'container', assignee_type: 'agent' }),
  ]), []);
  // The report keeps its order: ticket keys ascending, whatever order the platform paged them in.
  assert.deepEqual(auditLines([
    auditTicket({ identifier: 'MIR-20', assignee_type: 'agent' }),
    auditTicket({ identifier: 'MIR-3', assignee_type: 'agent' }),
  ]), ['MIR-3: parent ≠ absent', 'MIR-20: parent ≠ absent']);
});

test('a wakeup rule outside the declared set is a line naming the rule', () => {
  const holding = auditTicket({ assignee_type: 'agent', status: 'in_progress', status_category: 'in_progress', parent_issue_id: 'parent' });
  const rules = wakes => auditLines([holding], { 'ticket-1': wakes });
  // Declared: what wires two tickets together, the reviewer's conflicts watch, and the container's two.
  assert.deepEqual(rules([{ kind: 'event', mode: 'once', enabled: true, condition: { type: 'other_issue', value: 'a-ticket' } }]), []);
  assert.deepEqual(rules([{ kind: 'event', mode: 'continuous', enabled: true, condition: { type: 'pull_request', event: 'conflicts' } }]), []);
  const assignee = { kind: 'event', mode: 'continuous', enabled: true, max_fires: 1000,
    event_types: ['issue.assignee_changed'],
    instruction: PARK_RELEASE_INSTRUCTION,
    condition: { type: 'issue_field', field: 'assignee', assignee_type: 'agent', assignee_id: '00000000-0000-4000-8000-000000000010' } };
  const heartbeat = { kind: 'every', mode: 'continuous', enabled: true, interval_seconds: 86400,
    instruction: HEARTBEAT_INSTRUCTION };
  const containerBody = '## WHAT\n\nA container.\n';
  // A container child names its gate: the child epic a container files carries `has-human-release`,
  // and a container child carrying no `has-human-*` label is the gate-less line below.
  const root = auditTicket({ ...holding, id: 'root-1', identifier: 'MIR-30', parent_issue_id: null, description: containerBody });
  const nested = auditTicket({ ...holding, id: 'nested-1', identifier: 'MIR-31', parent_issue_id: 'root-1', description: containerBody, labels: ['has-human-release'] });
  const deep = auditTicket({ ...holding, id: 'deep-1', identifier: 'MIR-33', parent_issue_id: 'nested-1', description: containerBody, labels: ['has-human-release'] });
  const leaf = auditTicket({ id: 'leaf-1', identifier: 'MIR-32', parent_issue_id: 'deep-1', assignee_type: 'agent' });
  const graph = [root, nested, deep, leaf];
  const graphRules = (id, wakes) => auditLines(graph, { [id]: wakes });
  // A container that files child epics is read from the graph: a container whose children include
  // a container — root and nested both have one — carries both declared rules with no label, at the
  // root and at depth. The shapes are the recipe's own: one every-24h heartbeat and one continuous
  // assignee park release with the raised budget.
  assert.deepEqual(graphRules('root-1', [assignee, heartbeat]), []);
  assert.deepEqual(graphRules('nested-1', [assignee, heartbeat]), []);
  // Each container rule is the declared member only with its exact catalogue instruction: a
  // missing or different instruction is drift, so the audit and the recipe's health read agree.
  assert.deepEqual(graphRules('root-1', [assignee, { ...heartbeat, instruction: 're-read nothing' }]),
    ['MIR-30: declared wake set ≠ continuous every 86400s']);
  assert.deepEqual(graphRules('root-1', [{ ...heartbeat, instruction: undefined }, assignee]),
    ['MIR-30: declared wake set ≠ continuous every 86400s']);
  assert.deepEqual(graphRules('root-1', [{ ...assignee, instruction: 'flip the park' }, heartbeat]),
    ['MIR-30: declared wake set ≠ continuous issue_field assignee']);
  assert.deepEqual(graphRules('root-1', [heartbeat, Object.fromEntries(Object.entries(assignee).filter(([key]) => key !== 'instruction'))]),
    ['MIR-30: declared wake set ≠ continuous issue_field assignee']);
  // The retired status-field park release, a cron cadence and a member assignee are outside the
  // declared shapes now that the recipe owns both rules. The live condition without its event type
  // and the legacy synthetic assignee condition are outside the set too: the table matches only the
  // shape the platform stores.
  assert.deepEqual(graphRules('root-1', [
    { kind: 'event', mode: 'continuous', enabled: true, condition: { type: 'issue_field', field: 'status', value: 'epic_progress' } },
    heartbeat,
  ]), ['MIR-30: declared wake set ≠ continuous issue_field status=epic_progress']);
  assert.deepEqual(graphRules('root-1', [{ ...assignee, event_types: [] }, heartbeat]),
    ['MIR-30: declared wake set ≠ continuous issue_field assignee']);
  assert.deepEqual(graphRules('root-1', [
    { ...assignee, condition: { type: 'assignee', assignee_type: 'agent', assignee_id: '00000000-0000-4000-8000-000000000010' } },
    heartbeat,
  ]), ['MIR-30: declared wake set ≠ continuous assignee']);
  assert.deepEqual(graphRules('nested-1', [assignee, { ...heartbeat, kind: 'cron', cron_expression: '0 8 * * *' }]),
    ['MIR-31: declared wake set ≠ continuous cron 0 8 * * *']);
  assert.deepEqual(graphRules('nested-1', [{ ...assignee, condition: { ...assignee.condition, assignee_type: 'member' } }, heartbeat]),
    ['MIR-31: declared wake set ≠ continuous issue_field assignee']);
  // A container that files children with an undeclared wake is a line by key.
  assert.deepEqual(graphRules('nested-1', [{ kind: 'event', mode: 'once', enabled: true, event_types: ['comment.created'] }]),
    ['MIR-31: declared wake set ≠ once comment.created']);
  // An ordinary container — one whose children include no container — carries the heartbeat and no
  // park release inside the declared set; a park release on it is a line, because only a container
  // that files child epics parks.
  const ordinary = auditTicket({ ...holding, id: 'ordinary-1', identifier: 'MIR-40', parent_issue_id: null, description: containerBody });
  const ordinaryChild = auditTicket({ id: 'ordinary-child', identifier: 'MIR-41', parent_issue_id: 'ordinary-1', assignee_type: 'agent' });
  assert.deepEqual(auditLines([ordinary, ordinaryChild], { 'ordinary-1': [heartbeat] }), []);
  assert.deepEqual(auditLines([ordinary, ordinaryChild], { 'ordinary-1': [assignee, heartbeat] }),
    ['MIR-40: declared wake set ≠ continuous issue_field assignee']);
  // The set is the table's, not a literal: dropping the heartbeat member makes the heartbeat drift.
  const declared = loadDeclared(ROOT);
  const withoutHeartbeat = { ...declared, wakes: declared.wakes.filter(member => member.name !== HEARTBEAT_NAME) };
  // A rule outside the dropped member keeps the other tickets of the graph off the idle line: the
  // cross-ticket condition is declared under either table, and the guard is the ticket's own.
  const wired = { id: 'wake-w', kind: 'event', mode: 'once', enabled: true, condition: { type: 'other_issue', value: 'a-ticket' } };
  assert.deepEqual(drift({ table: auditTable, catalog: auditCatalog, declared: withoutHeartbeat,
    live: auditLive(graph, { 'nested-1': [heartbeat], 'root-1': [wired], 'deep-1': [wired], 'leaf-1': [guardRule()] }) }),
  ['MIR-31: declared wake set ≠ continuous every 86400s']);
  // Invented: a bare fire-once rule, and the self-status condition the platform retired.
  assert.deepEqual(rules([{ kind: 'event', mode: 'once', enabled: true, event_types: ['comment.created'] }]),
    ['MIR-10: declared wake set ≠ once comment.created']);
  assert.deepEqual(rules([{ kind: 'event', mode: 'once', enabled: true, event_types: ['issue.status_changed'], condition: { type: 'issue_field', field: 'status', value: 'cancelled' } }]),
    ['MIR-10: declared wake set ≠ once issue_field status=cancelled']);
  // The terminal-run guard is the declared rule only with its exact catalogue instruction, mode once
  // and the three task events; a hand-typed guard or a continuous one is outside the set, and a
  // container is exempt because its heartbeat covers its terminal runs.
  const guard = { kind: 'event', mode: 'once', enabled: true, event_types: GUARD_EVENTS,
    instruction: GUARD_INSTRUCTION };
  assert.deepEqual(rules([guard]), []);
  assert.deepEqual(rules([{ ...guard, instruction: 'apply stuck on any end' }]),
    ['MIR-10: declared wake set ≠ once task.completed, task.failed, task.cancelled']);
  assert.deepEqual(rules([{ ...guard, instruction: undefined }]),
    ['MIR-10: declared wake set ≠ once task.completed, task.failed, task.cancelled']);
  assert.deepEqual(rules([{ ...guard, mode: 'continuous' }]),
    ['MIR-10: declared wake set ≠ continuous task.completed, task.failed, task.cancelled']);
  assert.deepEqual(graphRules('root-1', [assignee, heartbeat, guard]),
    ['MIR-30: declared wake set ≠ once task.completed, task.failed, task.cancelled']);
  // The heartbeat is a container's, not a child ticket's; a disabled rule is not wake drift at all,
  // and a ticket it leaves with nothing armed reads on the idle line.
  assert.deepEqual(rules([heartbeat]), ['MIR-10: declared wake set ≠ continuous every 86400s']);
  assert.deepEqual(rules([{ kind: 'event', mode: 'once', enabled: false, event_types: ['comment.created'] }]),
    ['MIR-10: a starter ≠ none (in_progress, no in-flight run, no armed rule)']);
});

test('a live body the writer refuses is a line by key, and legacy bodies are not drift', () => {
  const missing = ticketBody().replace(/^## TRAPS\n\n- none known\n\n/m, '');
  assert.match(auditLines([auditTicket({ identifier: 'MIR-8', status: 'in_progress', status_category: 'in_progress', assignee_type: 'agent', parent_issue_id: 'parent', description: missing })])[0],
    /^MIR-8: body lint ≠ /);
  // A body carrying none of the writer's headings predates the writer: legacy, not drift.
  assert.deepEqual(auditLines([auditTicket({ identifier: 'MIR-7', status: 'in_progress', status_category: 'in_progress', assignee_type: 'agent', parent_issue_id: 'parent', description: 'Repo: miran248/multica-workspace\n\n`README.md` is the front door.\n' })]), []);
  // The epic's keyed allowance is named rather than hidden, so a closed one still reports.
  assert.match(auditLines([auditTicket({ identifier: 'MIR-592', status: 'done', status_category: 'done', assignee_type: 'agent', parent_issue_id: 'parent', description: missing })])[0],
    /^MIR-592: body lint ≠ /);
});

test('a delivery pull request on `main` and a live `Branch:` line each print one line', () => {
  const live = { status: 'in_progress', status_category: 'in_progress', assignee_type: 'agent', parent_issue_id: 'parent' };
  const delivery = auditTicket({ ...live, identifier: 'MIR-20' });
  // The head is the delivering ticket's key and the kind names the base it must carry: a delivery
  // pull request lands on the epic's branch, so `main` is the line.
  assert.deepEqual(auditLines([delivery], {}, [{ headRefName: 'MIR-20', baseRefName: 'main' }]),
    ['MIR-20: base the epic branch ≠ main']);
  // The epic's key is the rule working, and the release is the one child whose base is `main`.
  assert.deepEqual(auditLines([delivery], {}, [{ headRefName: 'MIR-20', baseRefName: 'MIR-608' }]), []);
  const release = auditTicket({ ...live, identifier: 'MIR-30', description: ticketBody().replace('Kind: delivery', 'Kind: release') });
  assert.deepEqual(auditLines([release], {}, [{ headRefName: 'MIR-30', baseRefName: 'main' }]), []);
  // A live body that still carries the retired field is named once, and a closed body is history.
  const stale = auditTicket({ ...live, identifier: 'MIR-21',
    description: ticketBody().replace(/^Kind: delivery$/m, 'Kind: delivery\nBranch: MIR-608') });
  assert.deepEqual(auditLines([stale]), ['MIR-21: no Branch: line ≠ Branch: present']);
  assert.deepEqual(auditLines([{ ...stale, status: 'done', status_category: 'done' }]), []);
  // A body that carries neither line is two facts, each printed: the kind the lint needs and the
  // field the retirement removed.
  const missing = auditTicket({ ...live, identifier: 'MIR-22', description: ticketBody().replace(/^Kind: delivery$/m, 'Branch: MIR-608') });
  assert.deepEqual(auditLines([missing]), ['MIR-22: body lint ≠ Kind: is absent', 'MIR-22: no Branch: line ≠ Branch: present']);
});

/* --------------------------------------- the audit's three structural ticket checks */

// A fixture read in the platform's own shape: the flags `collect` passes are honoured, `issue list`
// hides cancelled issues unless `--include-closed`, and anything the audit has no business doing —
// any write — throws, so a report that wrote fails the test instead of hiding it. The pull requests
// are injected, so the read never reaches GitHub.
const fixtureRead = ({ issues, timelines = {}, runs = {}, wakes = {} }) => (workspace, ...args) => {
  const flag = name => { const index = args.indexOf(`--${name}`); return index === -1 ? null : args[index + 1]; };
  const [entity, action, third] = args;
  if (entity === 'workflow' && action === 'get')
    return { name: 'Factory', steps: auditTable.statuses.map(status => ({ status_key: status, handler: { type: 'none' } })) };
  if (entity === 'label' && action === 'list') return { labels: Object.values(auditCatalog.labels).map(label => ({ name: label.name })) };
  if (entity === 'property' && action === 'list') return auditLive([]).properties;
  if (entity === 'issue' && action === 'list') {
    const visible = issues.filter(issue => args.includes('--include-closed')
      || !['closed', 'cancelled'].includes(issue.status_category ?? issue.status));
    const offset = Number(flag('offset') ?? 0);
    const page = visible.slice(offset, offset + Number(flag('limit') ?? 50));
    return { issues: page, has_more: offset + page.length < visible.length };
  }
  if (entity === 'issue' && action === 'wakeup') return woken(issues, wakes)[args[3]] ?? [];
  if (entity === 'issue' && action === 'timeline') return timelines[args[2]] ?? [];
  if (entity === 'issue' && action === 'runs') return runs[args[2]] ?? [];
  throw new Error(`the audit reached for ${args.join(' ')}`);
};
const fixtureLines = (state) => {
  const live = collect('workspace', fixtureRead(state), { pulls: [] });
  return drift({ table: auditTable, catalog: auditCatalog, live });
};

// One epic, one child: the container is a root by construction, its body is not a child's, and the
// kind is what a stage's role is read from.
const fixtureEpic = (identifier, status = 'in_progress') => ({ id: `${identifier}-id`, identifier, status,
  status_category: status, assignee_type: 'agent', description: '## WHAT\n\nAn epic.\n', properties: {} });
const fixtureChild = (parent, identifier, stage, { status = 'backlog', kind = 'delivery' } = {}) => ({
  id: `${identifier}-id`, identifier, stage, status, status_category: status, parent_issue_id: `${parent}-id`,
  assignee_type: 'agent', properties: {}, description: ticketBody().replace(/^Kind: .*$/m, `Kind: ${kind}`),
});
const promotedRecord = (created_at, from = 'backlog/implementer', to = 'todo') => ({ type: 'comment', created_at,
  content: `**promoted** · \`${from}\` → \`${to}\` · [@implementer](mention://agent/00000000-0000-4000-8000-000000000010)` });
const positionMove = (from, to, created_at) => ({ type: 'activity', action: 'status_changed', created_at, details: { from, to } });
const mergedRecord = (created_at) => ({ type: 'comment', created_at, content: '**merged** · `in_review/reviewer` → `done`' });
const claimedRecord = (created_at) => ({ type: 'comment', created_at, content: '**claimed** · `todo/implementer` → `in_progress`' });
const run = (overrides = {}) => ({ id: 'run-1', kind: 'comment', status: 'completed',
  created_at: '2026-12-12T20:55:10Z', started_at: '2026-12-12T20:55:10Z', completed_at: '2026-12-12T20:56:40Z', ...overrides });

test('a fixture read prints the closed container, the stalled promotion and the unfiled child', () => {
  const state = { issues: [
    // A container whose children are all terminal is still a container: both children are
    // cancelled, so a read that hides them prints the epic as a ticket nothing can reach.
    fixtureEpic('MIR-1'),
    fixtureChild('MIR-1', 'MIR-2', 1, { status: 'cancelled' }),
    fixtureChild('MIR-1', 'MIR-3', 2, { status: 'cancelled' }),
    // The exemption is the container, not the parentless shape: an agent-owned root is a line.
    fixtureEpic('MIR-6'),
    // A promotion's announced move is what lands it. A record whose move never appears is a child
    // started from a position the board never held.
    fixtureEpic('MIR-10'),
    fixtureChild('MIR-10', 'MIR-7', 1),
    fixtureChild('MIR-10', 'MIR-8', 1, { status: 'in_progress' }),
    fixtureChild('MIR-10', 'MIR-9', 1, { status: 'in_progress' }),
    fixtureChild('MIR-10', 'MIR-11', 1, { status: 'in_progress' }),
    // A delivery child staged above a published pair, and a pair child beside an open work stage.
    fixtureEpic('MIR-20'),
    fixtureChild('MIR-20', 'MIR-21', 2, { status: 'in_progress' }),
    fixtureChild('MIR-20', 'MIR-22', 1, { kind: 'release' }),
    fixtureEpic('MIR-30'),
    fixtureChild('MIR-30', 'MIR-23', 3, { kind: 'verification' }),
    fixtureChild('MIR-30', 'MIR-24', 3, { status: 'in_progress' }),
    // The pair last is the rule working: two work stages, then the release and the verification.
    fixtureEpic('MIR-40'),
    fixtureChild('MIR-40', 'MIR-25', 1, { status: 'in_progress' }),
    fixtureChild('MIR-40', 'MIR-26', 2),
    fixtureChild('MIR-40', 'MIR-27', 3, { kind: 'release' }),
    fixtureChild('MIR-40', 'MIR-28', 4, { kind: 'verification' }),
  ], timelines: {
    // Stalled: the record announced backlog → todo and no position move ever landed.
    'MIR-7-id': [promotedRecord('2026-12-11T23:38:32Z')],
    // Landed: the shipped order writes the position first, and the record after it.
    'MIR-8-id': [positionMove('backlog', 'todo', '2026-12-12T00:28:31Z'), promotedRecord('2026-12-12T00:28:33Z')],
    // Landed: the order before the fix posted the record first and wrote behind it.
    'MIR-9-id': [promotedRecord('2026-12-11T23:56:44Z'), positionMove('backlog', 'todo', '2026-12-11T23:56:46Z')],
    // Prose is not a record: a `promoted` line below the first line stays inert.
    'MIR-11-id': [{ type: 'comment', created_at: '2026-12-12T00:00:00Z',
      content: `Stage 1 closed.\n\n${promotedRecord('2026-12-12T00:00:01Z').content}` }],
  } };
  const lines = fixtureLines(state);
  assert.deepEqual(lines, [
    'MIR-6: parent ≠ absent',
    'MIR-7: a position behind the promoted record ≠ none (record 2026-12-11T23:38:32Z, still backlog)',
    'MIR-21: staged below the pair ≠ stage 2, pair at 1',
    'MIR-23: staged above the open work ≠ stage 3, work at 3',
  ]);
  // Two runs over the same live state print the same report, and the read wrote nothing.
  assert.deepEqual(fixtureLines(state), lines);
});

test('a work child is measured against the pair in play, not one that has already run', () => {
  // The board a non-accepting verdict prescribes: iteration 1's pair is done at 6 and 7, iteration
  // 2's work is open at 8 and 9, and iteration 2's pair sits above it at 10 and 11. A child above a
  // pair that has run is inside the next iteration, not outside its own, so the terminal pair is
  // not the ruler and this board is silent.
  assert.deepEqual(fixtureLines({ issues: [
    fixtureEpic('MIR-50'),
    fixtureChild('MIR-50', 'MIR-51', 6, { status: 'done', kind: 'release' }),
    fixtureChild('MIR-50', 'MIR-52', 7, { status: 'done', kind: 'verification' }),
    fixtureChild('MIR-50', 'MIR-53', 8, { status: 'in_progress' }),
    fixtureChild('MIR-50', 'MIR-54', 9, { status: 'in_progress' }),
    fixtureChild('MIR-50', 'MIR-55', 10, { kind: 'release' }),
    fixtureChild('MIR-50', 'MIR-56', 11, { kind: 'verification' }),
  ] }), []);
  // The pair in play is still the ruler: work filed above an open pair is the line, and so is an
  // open pair published beside work that is still running.
  assert.deepEqual(fixtureLines({ issues: [
    fixtureEpic('MIR-60'),
    fixtureChild('MIR-60', 'MIR-61', 4, { kind: 'release' }),
    fixtureChild('MIR-60', 'MIR-62', 5, { status: 'in_progress' }),
  ] }), ['MIR-62: staged below the pair ≠ stage 5, pair at 4']);
  assert.deepEqual(fixtureLines({ issues: [
    fixtureEpic('MIR-70'),
    fixtureChild('MIR-70', 'MIR-71', 3, { kind: 'release' }),
    fixtureChild('MIR-70', 'MIR-72', 3, { status: 'in_progress' }),
  ] }), ['MIR-71: staged above the open work ≠ stage 3, work at 3']);
  // A pair that ran is history on both arms: a later iteration's open pair is the ruler, so the
  // finished pair above is not read as one published beside running work. The board such a release
  // would have needed — every work child terminal before the pair promotes — is the frontier read's,
  // and it is not this check that names it.
  assert.deepEqual(fixtureLines({ issues: [
    fixtureEpic('MIR-80'),
    fixtureChild('MIR-80', 'MIR-81', 3, { status: 'done', kind: 'release' }),
    fixtureChild('MIR-80', 'MIR-82', 3, { status: 'in_progress' }),
    fixtureChild('MIR-80', 'MIR-83', 5, { kind: 'release' }),
  ] }), []);
});

test('a mixed stage reads a container child as work, and a gate-less container child is named by key', () => {
  // A container child publishes no `Kind:` line — its shape is its children's — so its body is the
  // container's own and never the child template's.
  const childContainer = (parent, identifier, stage, { labels = [] } = {}) => ({
    ...fixtureChild(parent, identifier, stage), description: '## WHAT\n\nA child epic.\n', labels,
  });
  // A stage may hold a delivery ticket and a container child: both are work, so the pair staged above
  // the mixed stage waits on it and no slicing line prints for the stage.
  assert.deepEqual(fixtureLines({ issues: [
    fixtureEpic('MIR-100'),
    fixtureChild('MIR-100', 'MIR-101', 2),
    childContainer('MIR-100', 'MIR-102', 2, { labels: ['has-human-release'] }),
    fixtureChild('MIR-102', 'MIR-103', 1),
    fixtureChild('MIR-100', 'MIR-104', 3, { kind: 'release' }),
    fixtureChild('MIR-100', 'MIR-105', 4, { kind: 'verification' }),
  ] }), []);
  // The negative: the container child is work to the pair's own check too, so a pair published beside
  // one is the line a check that stopped at `delivery` leaves silent.
  assert.deepEqual(fixtureLines({ issues: [
    fixtureEpic('MIR-110'),
    childContainer('MIR-110', 'MIR-111', 3, { labels: ['has-human-release'] }),
    fixtureChild('MIR-111', 'MIR-112', 1),
    fixtureChild('MIR-110', 'MIR-113', 3, { kind: 'release' }),
  ] }), ['MIR-113: staged above the open work ≠ stage 3, work at 3']);
  // A container child names its gate: carrying none of the catalogue's `has-human-*` family is the
  // one illegal mixed shape, named by key. A container's runs are its own, so the child's silent
  // comment-started run is not a missing record beside the line.
  assert.deepEqual(fixtureLines({ issues: [
    fixtureEpic('MIR-120'),
    childContainer('MIR-120', 'MIR-121', 2),
    fixtureChild('MIR-121', 'MIR-122', 1),
  ], runs: { 'MIR-121-id': [run()] } }), ['MIR-121: a gate named ≠ none']);
  // A label outside the family is not a gate, and any member of the family names one: the gate read
  // never treats the absence as the agent's.
  assert.deepEqual(fixtureLines({ issues: [
    fixtureEpic('MIR-130'),
    { ...childContainer('MIR-130', 'MIR-131', 2), labels: ['bug'] },
    fixtureChild('MIR-131', 'MIR-132', 1),
  ] }), ['MIR-131: a gate named ≠ none']);
  assert.deepEqual(fixtureLines({ issues: [
    fixtureEpic('MIR-140'),
    childContainer('MIR-140', 'MIR-141', 2, { labels: ['has-human-implementer'] }),
    fixtureChild('MIR-141', 'MIR-142', 1),
  ] }), []);
  // A root epic names no gate at all: an absent label means the agent acts for a root, so it is silent.
  assert.deepEqual(fixtureLines({ issues: [fixtureEpic('MIR-150'), fixtureChild('MIR-150', 'MIR-151', 1)] }), []);
});

// The residual is one state read in three directions, and each direction has a fixture: the
// `promoted` record above, the record written before a position that never followed it, and a run
// that ended without writing a record at all.
test('the residual reads in three directions, and each has its fixture', () => {
  // A `none` row writes its record before its position, so a position that never followed the record
  // leaves the board at the position the record named as its `from`: the mirror of the stalled
  // promotion, named with the record's timestamp and the target it announced.
  const mirror = { issues: [
    fixtureEpic('MIR-90'),
    fixtureChild('MIR-90', 'MIR-91', 1, { status: 'in_review' }),
    fixtureChild('MIR-90', 'MIR-92', 1, { status: 'in_progress' }),
  ], timelines: {
    'MIR-91-id': [mergedRecord('2026-12-12T20:58:02Z')],
    // The third state's fact is the run: the ticket's last comment-started run ended inside this
    // window and posted no record, so the row it held was never applied.
    'MIR-92-id': [],
  }, runs: { 'MIR-92-id': [run()] } };
  assert.deepEqual(fixtureLines(mirror), [
    'MIR-91: a position behind the record ≠ none (record 2026-12-12T20:58:02Z → done, still in_review)',
    'MIR-92: a record from the run ≠ none (run run-1, ended 2026-12-12T20:56:40Z, still in_progress)',
  ]);
  // A record written inside the run's own window is the row landing: no line.
  assert.deepEqual(fixtureLines({ ...mirror, timelines: {
    'MIR-91-id': [mergedRecord('2026-12-12T20:58:02Z')],
    'MIR-92-id': [claimedRecord('2026-12-12T20:55:20Z')],
  } }), [
    'MIR-91: a position behind the record ≠ none (record 2026-12-12T20:58:02Z → done, still in_review)',
  ]);
  // A record behind the position is the row landed: the record's `to` is the position the board
  // holds, so the mirror is silent.
  assert.deepEqual(fixtureLines({ ...mirror, issues: [
    fixtureEpic('MIR-90'),
    fixtureChild('MIR-90', 'MIR-91', 1, { status: 'done' }),
    fixtureChild('MIR-90', 'MIR-92', 1, { status: 'in_progress' }),
  ] }), ['MIR-92: a record from the run ≠ none (run run-1, ended 2026-12-12T20:56:40Z, still in_progress)']);
  // 0.15.1's abnormal failed run is the same missing-record case as the silent completed run: the
  // audit reads the platform run record's terminal status, error and failure_reason off the run,
  // never the ticket's position, and prints the same missing-record line.
  assert.deepEqual(fixtureLines({ ...mirror, timelines: { 'MIR-91-id': [mergedRecord('2026-12-12T20:58:02Z')], 'MIR-92-id': [] },
    runs: { 'MIR-92-id': [run({ id: 'run-2', status: 'failed', error: 'pi RPC exited before agent_settled', failure_reason: 'agent_error.unknown' })] } }), [
    'MIR-91: a position behind the record ≠ none (record 2026-12-12T20:58:02Z → done, still in_review)',
    'MIR-92: a record from the run ≠ none (run run-2, ended 2026-12-12T20:56:40Z, still in_progress)',
  ]);
  // `no_agent_route` is a diagnostic only: a member mention or non-dispatch comment that created no
  // run is not a missing record, because no comment-started run exists to have ended.
  assert.deepEqual(fixtureLines({ issues: [fixtureEpic('MIR-98'), fixtureChild('MIR-98', 'MIR-99', 1, { status: 'in_progress' })],
    timelines: { 'MIR-99-id': [{ type: 'comment', created_at: '2026-12-12T21:00:00Z',
      content: 'A note for [@owner](mention://member/00000000-0000-4000-8000-000000000003) and no agent.' }] },
    runs: { 'MIR-99-id': [] } }), []);
  // A run still in flight has not ended, so it owes no record yet; a run of another kind is not one
  // a row started; and a run the platform cannot place in a window is not read at all.
  for (const silence of [
    { runs: { 'MIR-92-id': [run({ status: 'running', completed_at: null })] } },
    { runs: { 'MIR-92-id': [run({ kind: 'assignment' })] } },
    { runs: { 'MIR-92-id': [run({ started_at: null, created_at: null })] } },
  ]) assert.deepEqual(fixtureLines({ ...mirror, ...silence }), [
    'MIR-91: a position behind the record ≠ none (record 2026-12-12T20:58:02Z → done, still in_review)',
  ], JSON.stringify(silence.runs));
  // The `Kind:` is the row editor's ticket shape: a container's body carries none, so its runs are
  // not read as rows that went missing.
  assert.deepEqual(fixtureLines({ issues: [{ ...fixtureEpic('MIR-93', 'in_progress'), assignee_type: 'member' }],
    runs: { 'MIR-93-id': [run()] } }), []);
  // The latest comment-started run is the one read: an older silent run behind a run that recorded
  // the row is history, not a missing row.
  assert.deepEqual(fixtureLines({ issues: [fixtureEpic('MIR-94'), fixtureChild('MIR-94', 'MIR-95', 1)],
    timelines: { 'MIR-95-id': [positionMove('backlog', 'todo', '2026-12-12T20:59:00Z'), promotedRecord('2026-12-12T20:59:02Z')] },
    runs: { 'MIR-95-id': [run(), run({ id: 'run-2', created_at: '2026-12-12T20:58:50Z',
      started_at: '2026-12-12T20:58:50Z', completed_at: '2026-12-12T20:59:30Z' })] } }), []);
  // MIR-742's healed shape: the guard's `stuck` record landed after the silent run's window and
  // names it in the note, so the row is the silent run's and the ticket prints no missing record.
  const stuckRecord = (created_at, note) => ({ type: 'comment', created_at,
    content: `**stuck** · \`in_progress/implementer\` → \`blocked\` · [@planner](mention://agent/00000000-0000-4000-8000-000000000010)${note === null ? '' : `\n\n${note}`}` });
  const healed = { issues: [fixtureEpic('MIR-96'), { ...fixtureChild('MIR-96', 'MIR-97', 1, { status: 'blocked' }),
    properties: { 'prop-1': 'option-1' } }],
    timelines: { 'MIR-97-id': [stuckRecord('2026-12-12T20:59:00Z', 'run run-1 ended completed with no record')] },
    runs: { 'MIR-97-id': [run()] } };
  assert.deepEqual(fixtureLines(healed), []);
  // The negative: a `stuck` record naming another run, a longer id, or no run does not heal the
  // silent run, so the missing-record line still prints.
  for (const note of ['run run-2 ended completed with no record',
    'run run-10 ended completed with no record', null, 'the guard wrote a record'])
    assert.deepEqual(fixtureLines({ ...healed, timelines: { 'MIR-97-id': [stuckRecord('2026-12-12T20:59:00Z', note)] } }), [
      'MIR-97: a record from the run ≠ none (run run-1, ended 2026-12-12T20:56:40Z, still blocked)',
    ], String(note));
});

// Nothing may be left idle: one predicate, one line naming the fact that holds the ticket there,
// and every resting position silent. The two shapes this programme met have their own fixture.
test('the idle line names the fact that holds a ticket, and every resting position is silent', () => {
  const epic = fixtureEpic('MIR-200');
  const child = (overrides = {}) => fixtureChild('MIR-200', 'MIR-201', 1, { status: 'in_progress', ...overrides });
  const one = (state) => fixtureLines({ issues: [epic, child()], ...state,
    wakes: { 'MIR-200-id': [heartbeatRule], 'MIR-201-id': [], ...(state.wakes ?? {}) } });
  // MIR-641's shape: the comment-started run ended writing nothing and the ticket still sits in a
  // working position, no run in flight and its one guard spent. A spent guard is not armed — a
  // check that ignored its fire would keep the line silent — so the line prints with the fact.
  const idleLine = 'MIR-201: a starter ≠ none (in_progress, no in-flight run, no armed rule)';
  assert.deepEqual(one({ wakes: { 'MIR-201-id': [guardRule({ enabled: false, disabled_at: '2026-12-14T00:00:00Z', fire_count: 1 })] } }), [idleLine]);
  // A guard whose fire is spent while it still reads enabled is spent, not armed: it silences nothing.
  assert.deepEqual(one({ wakes: { 'MIR-201-id': [guardRule({ fire_count: 1 })] } }), [idleLine]);
  // A run still in flight is a starter, and so is an armed rule that has not spent its fire.
  assert.deepEqual(one({ runs: { 'MIR-201-id': [run({ status: 'running', completed_at: null })] } }), []);
  assert.deepEqual(one({ wakes: { 'MIR-201-id': [guardRule()] } }), []);
  // A blocker still open means something is awaited; a closed one is history.
  assert.deepEqual(one({ issues: [epic, { ...child(), blocked_by: [{ id: 'blocker', status: 'in_progress', closed: false }], blocked_count: 1 }] }), []);
  assert.deepEqual(one({ issues: [epic, { ...child(), blocked_by: [{ id: 'blocker', status: 'done', closed: true }], blocked_count: 0 }] }), [idleLine]);
  // The resting positions: a review gate, a hold, and the human lane's own queue — that lane is
  // pulled by the person, so no rule is its starter by design.
  for (const resting of [
    child({ identifier: 'MIR-202', status: 'in_review' }),
    { ...child({ identifier: 'MIR-203', status: 'blocked' }), properties: { 'prop-1': 'option-1' } },
  ]) assert.deepEqual(one({ issues: [epic, resting] }), [], resting.status);
  // A ticket at `todo` is never silent: the recovery-only position prints one line naming the
  // `claimed` row, whoever holds it.
  for (const holder of [{}, { assignee_type: 'member' }])
    assert.deepEqual(one({ issues: [epic, { ...fixtureChild('MIR-200', 'MIR-204', 1, { status: 'todo' }), ...holder }] }),
      ['MIR-204: the claimed recovery row ≠ none (still todo)']);
  // A child filed in `backlog` at a stage above the frontier is awaiting its promotion run.
  assert.deepEqual(fixtureLines({ issues: [epic, child(), fixtureChild('MIR-200', 'MIR-205', 2)] }), []);
  // A child under a container that has not started, or that the sweep cancelled, awaits the
  // container's own position: the sweep's remainder is the cancelled run's.
  assert.deepEqual(fixtureLines({ issues: [fixtureEpic('MIR-210', 'backlog'), fixtureChild('MIR-210', 'MIR-211', 1)],
    wakes: { 'MIR-211-id': [] } }), []);
  assert.deepEqual(fixtureLines({ issues: [fixtureEpic('MIR-220', 'cancelled'),
    fixtureChild('MIR-220', 'MIR-221', 1, { status: 'in_progress' })], wakes: { 'MIR-221-id': [] } }), []);
  // MIR-663's shape: the child was filed in `backlog` after the promotion edge had already fired
  // — it holds the frontier stage and nothing on the ticket is left to promote it. A backlog child
  // one stage above is resting, so only the frontier one prints.
  assert.deepEqual(fixtureLines({ issues: [fixtureEpic('MIR-230', 'in_progress'), fixtureChild('MIR-230', 'MIR-231', 8),
    fixtureChild('MIR-230', 'MIR-232', 9)], wakes: { 'MIR-231-id': [], 'MIR-232-id': [] } }),
  ['MIR-231: a starter ≠ none (backlog at frontier stage 8, no in-flight run, no armed rule)']);
  // A container left in `todo` prints the same recovery line even with its heartbeat armed, and
  // its frontier child in `backlog` is the idle state one level down.
  assert.deepEqual(fixtureLines({ issues: [fixtureEpic('MIR-240', 'todo'), fixtureChild('MIR-240', 'MIR-241', 1)],
    wakes: { 'MIR-240-id': [heartbeatRule], 'MIR-241-id': [] } }), [
    'MIR-240: the claimed recovery row ≠ none (still todo)',
    'MIR-241: a starter ≠ none (backlog at frontier stage 1, no in-flight run, no armed rule)',
  ]);
  // An `in_progress` container whose child is in flight and whose rules are armed is the programme
  // running, not an idle ticket: silent.
  assert.deepEqual(fixtureLines({ issues: [fixtureEpic('MIR-250', 'in_progress'),
    fixtureChild('MIR-250', 'MIR-251', 1, { status: 'in_progress' })],
  runs: { 'MIR-251-id': [run({ status: 'running', completed_at: null })] },
  wakes: { 'MIR-250-id': [heartbeatRule], 'MIR-251-id': [] } }), []);
  assert.deepEqual(fixtureLines({ issues: [fixtureEpic('MIR-260', 'in_progress'),
    fixtureChild('MIR-260', 'MIR-261', 1, { status: 'in_progress' })],
  runs: { 'MIR-261-id': [run({ status: 'running', completed_at: null })] },
  wakes: { 'MIR-260-id': [], 'MIR-261-id': [] } }), []);
  // The guide names the class only: the heal path is named once, in the Planner's heartbeat
  // contract, and the terminal-run guard is not that starter.
  const guide = flat(read('docs/factory.md'));
  const planner = flat(read('roles/planner.md'));
  assert.match(guide, /a ticket nothing can start — open, blocker-free, no run in flight, no armed rule, and a position no lane rests in — an open ticket left at `todo`, one line naming the `claimed` recovery row/);
  assert.doesNotMatch(guide, /the starter the audit's idle line names/);
  assert.equal(planner.split("the starter the audit's idle line names").length - 1, 1);
  assert.match(planner, /The heartbeat is the starter the audit's idle line names: it re-reads the container and its children, promotes a frontier child still in `backlog`, re-arms a spent guard/);
  assert.match(planner, /The terminal-run guard is not that starter, because a ticket whose run wrote its record never reaches it\./);
});

test('the declared wake set is the same five names in the contract and in the audit', () => {
  const shared = flat(read('shared/instructions.md'));
  assert.equal(DECLARED_WAKES.length, 5);
  assert.ok(DECLARED_WAKES.some(member => member.name === GUARD_NAME));
  assert.ok(DECLARED_WAKES.some(member => member.name === HEARTBEAT_NAME));
  assert.ok(DECLARED_WAKES.some(member => member.name === PARK_RELEASE_NAME));
  for (const member of DECLARED_WAKES) assert.ok(shared.includes(member.name), `shared does not name ${member.name}`);
  assert.match(shared, /a condition that names another ticket or a pull request/);
  assert.match(shared, /never re-armed/);
  assert.match(shared, /declared in `templates\/declared\.json`/);
  for (const member of DECLARED_WAKES) assert.equal(shared.split(member.name).length - 1, 1, `shared names ${member.name} more than once`);
  // For each container member the instruction is its own declared text, not a copy elsewhere.
  assert.ok(HEARTBEAT_INSTRUCTION && PARK_RELEASE_INSTRUCTION);
  assert.notEqual(HEARTBEAT_INSTRUCTION, PARK_RELEASE_INSTRUCTION);
  // The five names are the declaration; a sixth in either carrier is a second set.
  assert.doesNotMatch(shared, /also declared|a sixth/i);
  // The five seat briefs render the contract, so each carries the same five names: the bullet is
  // the set's one prose copy, and no role file repeats it.
  const agents = resolve(syntheticBinding(), ROOT).agents;
  for (const role of ROLES) {
    for (const member of DECLARED_WAKES) assert.ok(flat(agents[role].instructions).includes(member.name), `${role} brief does not name ${member.name}`);
    assert.match(flat(agents[role].instructions), /never re-armed/);
  }
  assert.deepEqual(readdirSync(join(ROOT, 'roles')).filter(name => read(`roles/${name}`).includes('never re-armed')), []);
});


test('a retired row prints one line for a carrier that re-adds its phrase, and a Retired: notice is silent', t => {
  const root = mkdtempSync(join(tmpdir(), 'declared-scan-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const phrase = 'a fixture-only retired sentence stays retired';
  const declared = { ...loadDeclared(ROOT), retired: [{ id: 'fixture-retired', terms: [phrase],
    replaced_by: { path: 'docs/specs/one-container-one-method-one-gate.md', section: 'D4' } }] };
  mkdirSync(join(root, 'docs'), { recursive: true });
  writeFileSync(join(root, 'docs/carrier.md'), `An instruction. The capability is ${phrase}.\n`);
  const expected = [`docs/carrier.md:1: no retired rule fixture-retired ≠ ${JSON.stringify(phrase)}`];
  assert.deepEqual(catalogueDrift({ declared, root, tracked: ['docs/carrier.md'] }), expected);
  // Only a line beginning Retired: is stripped; an imperative sentence naming the term still prints.
  writeFileSync(join(root, 'docs/carrier.md'), `Retired: ${phrase}.\nNote: Retired: ${phrase}.\n`);
  assert.deepEqual(catalogueDrift({ declared, root, tracked: ['docs/carrier.md'] }), [
    `docs/carrier.md:2: no retired rule fixture-retired ≠ ${JSON.stringify(phrase)}`,
  ]);
  // A phrase that wraps across lines still matches, with the line it starts on.
  writeFileSync(join(root, 'docs/carrier.md'), 'The capability is a fixture-only retired\nsentence stays retired.\n');
  assert.deepEqual(catalogueDrift({ declared, root, tracked: ['docs/carrier.md'] }), expected);
  // The record trees, the changelog and the declaring table are outside the scan by location.
  mkdirSync(join(root, 'docs/adr'), { recursive: true });
  mkdirSync(join(root, 'docs/specs'), { recursive: true });
  mkdirSync(join(root, 'templates'), { recursive: true });
  for (const path of ['docs/adr/0001.md', 'docs/specs/spec.md', 'CHANGELOG.md', 'templates/declared.json'])
    writeFileSync(join(root, path), `${phrase}\n`);
  assert.deepEqual(catalogueDrift({ declared, root, tracked: ['docs/adr/0001.md', 'docs/specs/spec.md', 'CHANGELOG.md', 'templates/declared.json'] }), []);
  // Dropping the row leaves the same carrier silent, so the fixture fails without it.
  const dropped = { ...declared, retired: [] };
  assert.deepEqual(catalogueDrift({ declared: dropped, root, tracked: ['docs/carrier.md'] }), []);
  assert.throws(() => assert.equal(catalogueDrift({ declared: dropped, root, tracked: ['docs/carrier.md'] }).length, 1), assert.AssertionError);
  assert.notDeepEqual(catalogueDrift({ declared: dropped, root, tracked: ['docs/carrier.md'] }), expected);
});

test('an open ticket at todo prints one line naming the claimed recovery row', () => {
  const todo = auditTicket({ identifier: 'MIR-300', status: 'todo', status_category: 'todo' });
  assert.deepEqual(auditLines([todo]), ['MIR-300: the claimed recovery row ≠ none (still todo)']);
  // Whether or not it carries rules: the default wake fixture arms every ticket.
  const container = auditTicket({ identifier: 'MIR-301', status: 'todo', status_category: 'todo', description: '## WHAT\n\nA container.\n' });
  assert.deepEqual(auditLines([container]), ['MIR-301: the claimed recovery row ≠ none (still todo)']);
  // Closed is history, and a ticket at any other position carries no todo line.
  assert.deepEqual(auditLines([{ ...todo, status: 'done', status_category: 'done' }]), []);
  assert.deepEqual(auditLines([{ ...todo, status: 'in_progress', status_category: 'in_progress' }]), []);
});

test('the routing retirements are declared with this spec, absent live and named when re-added', t => {
  const declared = loadDeclared(ROOT);
  const spec = 'docs/specs/one-row-per-transition.md';
  const ids = ['promoted-lands-todo', 'claimed-starts-nothing', 'guard-instruction-prose', 'container-promotion-mention'];
  const rows = ids.map(id => {
    const row = declared.retired.find(entry => entry.id === id);
    assert.ok(row, `${id} is not declared`);
    assert.equal(row.replaced_by.path, spec, `${id}: replacement is not this spec`);
    assert.match(row.replaced_by.section, /^D[1-9]/, `${id}: replacement names no section`);
    assert.ok(row.terms.length >= 1, `${id}: no measured terms`);
    return row;
  });
  // No live carrier holds a measured term: the tracked tree outside the record trees is clean.
  assert.deepEqual(catalogueDrift({ declared, root: ROOT }), []);
  // Each exact measured term a carrier re-adds prints its one line and fails the scan.
  const root = mkdtempSync(join(tmpdir(), 'routing-retired-scan-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  mkdirSync(join(root, 'docs'), { recursive: true });
  for (const row of rows) for (const term of row.terms) {
    writeFileSync(join(root, 'docs/carrier.md'), `An instruction.\n${term}.\n`);
    assert.deepEqual(catalogueDrift({ declared, root, tracked: ['docs/carrier.md'] }), [
      `docs/carrier.md:2: no retired rule ${row.id} ≠ ${JSON.stringify(term)}`,
    ]);
  }
});

test('the retired order is declared with its measured terms, absent live and named when re-added', t => {
  const declared = loadDeclared(ROOT);
  const row = declared.retired.find(entry => entry.id === 'release-then-verification');
  assert.ok(row, 'the retired order row is not declared');
  // The spec's D12 is the record of the measured terms; the declared row quotes them exactly.
  const spec = read('docs/specs/candidate-verification-and-release-readback.md');
  const d12 = /^### D12[^\n]*\n\n([\s\S]*?)\n\n### D13/m.exec(spec)?.[1] ?? '';
  const list = /exact measured terms \(([^)]*)\)/.exec(d12)?.[1] ?? '';
  const measured = [...list.matchAll(/`([^`]+)`/g)].map(([, term]) => term.replace(/\s+/g, ' '));
  assert.equal(measured.length, 5);
  assert.deepEqual(row.terms, measured);
  assert.deepEqual(row.replaced_by, {
    path: 'docs/specs/candidate-verification-and-release-readback.md', section: 'D1/D2',
  });
  // No live carrier holds any measured term: the tracked tree outside the record trees is clean.
  assert.deepEqual(catalogueDrift({ declared, root: ROOT }), []);
  // Each exact measured term a carrier re-adds prints its one line and fails the scan.
  const root = mkdtempSync(join(tmpdir(), 'retired-order-scan-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  mkdirSync(join(root, 'docs'), { recursive: true });
  for (const term of row.terms) {
    writeFileSync(join(root, 'docs/carrier.md'), `An instruction.\n${term}.\n`);
    assert.deepEqual(catalogueDrift({ declared, root, tracked: ['docs/carrier.md'] }), [
      `docs/carrier.md:2: no retired rule release-then-verification ≠ ${JSON.stringify(term)}`,
    ]);
  }
});

test('the closing-pair records are amended in place or superseded by name by the spec', () => {
  const amended = [
    'docs/adr/0039-verification-is-a-lane-on-the-general-seat.md',
    'docs/adr/0054-every-change-is-an-iteration.md',
    'docs/adr/0055-the-closing-pair-is-a-kind.md',
  ];
  for (const path of amended) {
    const body = read(path);
    assert.match(body, /^- Amended: 2026-12-14, MIR-806/m, `${path}: no dated MIR-806 amendment`);
    assert.match(body, /candidate-verification-and-release-readback\.md/, `${path}: no spec citation`);
  }
  const superseded = [
    'docs/adr/0040-a-released-epic-takes-a-fix-cycle-not-a-new-spec.md',
    'docs/adr/0041-every-release-is-followed-by-a-verification.md',
  ];
  for (const path of superseded) {
    const body = read(path);
    assert.doesNotMatch(body, /Amended: 2026-12-14, MIR-806/, `${path}: a superseded record was amended`);
    assert.match(body, /^- Status: Accepted,/m, `${path}: the superseded record lost its text`);
  }
  const spec = read('docs/specs/candidate-verification-and-release-readback.md');
  assert.match(spec, /0040-a-released-epic-takes-a-fix-cycle-not-a-new-spec\.md\) \| superseded by name/);
  assert.match(spec, /0041-every-release-is-followed-by-a-verification\.md\) \| superseded by name/);
});

test('a malformed declared table refuses at load and before any write', t => {
  const f = fixture(t);
  const path = join(f.root, 'templates/declared.json');
  const declared = JSON.parse(readFileSync(path, 'utf8'));
  delete declared.wakes;
  writeFileSync(path, JSON.stringify(declared));
  assert.throws(() => loadDeclared(f.root), /Invalid declared/);
  assert.throws(() => resolve(f.binding, f.root), /Invalid declared/);
});

// The 0.15.1 alignment is recorded once in ADR-0057, every live carrier cites it and the route
// table, and each adopted rule lives once where its reader is: the `no_agent_route` diagnostic in
// shared Handoffs, the abnormal-stop classification in the Planner's contract, the observability
// reading in the guide, the project bootstrap in the apply guide, and the container close in
// ADR-0018's dated amendment. No carrier takes a second routing vocabulary.
const ALIGNMENT_ADR = 'docs/adr/0057-the-alignment-with-multica-0-15-1.md';
const ALIGNMENT_CARRIERS = ['docs/factory.md', 'GLOSSARY.md', 'shared/instructions.md',
  'roles/general.md', 'roles/implementer.md', 'roles/planner.md', 'roles/release.md', 'roles/reviewer.md',
  'skills/code-review/SKILL.md', 'skills/epic/SKILL.md', 'skills/to-spec/SKILL.md', 'skills/to-tickets/SKILL.md'];
const ALIGNMENT_CLAUSES = [
  ['the floor', /floor is 0\.15\.1/],
  ['the queued-run reading', /`reason_code: coalesced`/],
  ['no_agent_route as a diagnostic', /`no_agent_route`[\s\S]*never a route/],
  ['the abnormal-stop reading', /abnormal ACP stop reason/],
  ['the unchanged wake declaration', /`templates\/declared\.json` stays the one wake declaration unchanged/],
  ['project create --workflow', /multica project create --workflow Factory/],
  ['the observability reading', /None is adopted|none is adopted/],
  ['the container close reading', /container close on a branch merge[\s\S]*ADR-0018/],
  ['the per-row refusal', /No row moves|no row moves/],
  ['the reopening condition', /status-keyed step handler can replace/],
  ['the seven positions', /seven built-in positions/],
];

function alignmentViolations(files = {}) {
  const violations = [];
  const readOf = path => files[path] ?? read(path);
  const adr = flat(readOf(ALIGNMENT_ADR));
  for (const [term, pattern] of ALIGNMENT_CLAUSES)
    if (!pattern.test(adr)) violations.push(`ADR-0057: no ${term}`);
  for (const path of [...ALIGNMENT_CARRIERS, 'docs/apply.md']) {
    const text = readOf(path);
    if (!text.includes('ADR-0057')) violations.push(`${path}: does not cite ADR-0057`);
    if (/route_by_instructions|\{\{status:/.test(text)) violations.push(`${path}: carries a second routing vocabulary`);
  }
  for (const path of ALIGNMENT_CARRIERS)
    if (!readOf(path).includes('routes/table.json')) violations.push(`${path}: does not cite the route table`);
  for (const [path, target] of [['docs/factory.md', 'adr/0057-'], ['GLOSSARY.md', 'docs/adr/0057-'], ['docs/apply.md', 'docs/adr/0057-']])
    if (!readOf(path).includes(target)) violations.push(`${path}: does not link the alignment record`);
  // Each adopted rule has one home: one occurrence across the carriers, none elsewhere.
  const once = (needle, home) => {
    for (const path of [...ALIGNMENT_CARRIERS, 'docs/apply.md']) {
      const count = readOf(path).split(needle).length - 1;
      if (path === home && count !== 1) violations.push(`${path}: not one copy of ${needle}`);
      if (path !== home && count > 0) violations.push(`${path}: a second copy of ${needle}`);
    }
  };
  once('no_agent_route', 'shared/instructions.md');
  once('abnormal ACP stop reason', 'roles/planner.md');
  once('run transcripts', 'docs/factory.md');
  const apply = readOf('docs/apply.md');
  if (!apply.includes('multica project create --workflow Factory')) violations.push('docs/apply.md: no project create --workflow bootstrap');
  if (/project workflow set/.test(apply)) violations.push('docs/apply.md: keeps the two-step create-then-set path');
  const amended = readOf('docs/adr/0018-the-pr-names-and-proves-its-ticket.md');
  if (!/Amended: 2026-12-14, MIR-775/.test(amended)) violations.push('ADR-0018: no dated amendment line');
  if (!/^## Amendment, 2026-12-14$/m.test(amended)) violations.push('ADR-0018: no dated amendment section');
  if (!/pr_automation/.test(amended)) violations.push('ADR-0018: the amendment does not record the container close reading');
  return violations;
}

test('the 0.15.1 alignment is recorded once, cited, and its rules each have one home', () => {
  assert.deepEqual(alignmentViolations(), []);
  const apply = read('docs/apply.md');
  assert.notDeepEqual(alignmentViolations({ 'docs/apply.md': apply.replace('multica project create --workflow Factory', 'multica project create') }), []);
  assert.notDeepEqual(alignmentViolations({ 'docs/apply.md': apply.replace('## Create a project', '## Create a project\n\nRun `project workflow set` after creating it.') }), []);
  assert.notDeepEqual(alignmentViolations({ 'shared/instructions.md': read('shared/instructions.md').replaceAll('no_agent_route', 'silent-comment') }), []);
  assert.notDeepEqual(alignmentViolations({ 'roles/planner.md': `${read('roles/planner.md')} The abnormal ACP stop reason is read.` }), []);
  assert.notDeepEqual(alignmentViolations({ 'GLOSSARY.md': read('GLOSSARY.md').replace('ADR-0057', 'an alignment note') }), []);
  assert.notDeepEqual(alignmentViolations({ [ALIGNMENT_ADR]: read(ALIGNMENT_ADR).replace(/status-keyed step handler can replace/, 'a later release changes it') }), []);
  assert.notDeepEqual(alignmentViolations({ 'docs/adr/0018-the-pr-names-and-proves-its-ticket.md': read('docs/adr/0018-the-pr-names-and-proves-its-ticket.md').replace(/Amended: 2026-12-14, MIR-775[^\n]*/, '') }), []);
});
