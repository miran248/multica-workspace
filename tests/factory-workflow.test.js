import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROLES, ROOT, resolve, syntheticBinding } from '../scripts/config.js';
import { fixture } from './support/helpers.js';
import { PINS, flat, mutated, pin, pinViolations, section, substitute, without } from './support/pins.js';
import { floorSentence } from './support/platform.js';

// The workflow is the contract; the usage guide is what a human and an agent read. These tests pin
// the seven-position graph, the route table it cites, and the prose that governs both, so a graph
// that changes behaviour cannot leave the documentation describing the old one. The routes
// themselves live in `routes/table.json` and are pinned by tests/parity.test.js; the graph's
// agreement with that table is P1b there, and this file owns the graph's own shape.
const resolved = resolve(syntheticBinding(), ROOT);
const workflow = resolved.shared.workflows.factory;
const steps = new Map(workflow.steps.map(step => [step.status_key, step]));
const POSITIONS = ['backlog', 'todo', 'in_progress', 'in_review', 'blocked', 'done', 'cancelled'];
// The fourteen custom keys the pre-flip graph declared. They are the subject of the retirement
// map, so they are the one list this suite states; the set that remains is read from the workflow.
const RETIRED = ['epic_progress', 'spec_progress', 'spec_review', 'agent_progress', 'agent_review',
  'human_progress', 'human_review', 'release_progress', 'release_review', 'host_progress',
  'host_review', 'verify_progress', 'verify_review', 'awaiting_merge'];
const RETIRED_NOUN = new RegExp(`\\b(?:${RETIRED.join('|')})\\b`);
const LABELS = /has-human-release|has-human-implementer|manual-merge|human-assigned/;
const PREFIXED_HEAD = ['spec', '/<epic>'].join('');
const PREFIXED_PREFIX = ['spec', '/*'].join('');
const BARRIER = ['--until', '-children', '-done'].join('');
const CANCELLED_CONDITION = ['--until', '-status', ' cancelled'].join('');
// The deleted branchless topology lives only in the record that supersedes it. Build the
// needles from parts so this suite never reintroduces the strings it forbids.
const DELETED_TOPOLOGY = [['direct', 'to', 'main'].join('-'), ['integration: ', 'none'].join('')];
const HAND_WRITTEN = /multica issue (?:status|assign)\b/;
const guide = readFileSync(join(ROOT, 'docs/factory.md'), 'utf8');
const read = path => readFileSync(join(ROOT, path), 'utf8');

/** One authored section of the guide, by its heading, up to the next `## ` heading. */
const guideSection = heading => section(guide, heading);

// The graph's own shape. A position is the whole declaration: no handler, no edge, no
// presentation and no instruction. On 0.14.3 the platform discards a step's `instructions`
// whenever its handler is `none`, so the citation lives in the workflow's `description`, in every
// brief and in the guide rather than in a field the workspace cannot hold (MIR-586's halt).
test('the graph resolves the seven positions, each with no handler and no edge', () => {
  assert.deepEqual([...steps.keys()], POSITIONS);
  for (const step of workflow.steps) {
    assert.equal(step.handler.type, 'none', `${step.status_key}: a handler remains`);
    assert.equal(step.next_status_key ?? null, null, `${step.status_key}: a next remains`);
    assert.equal(step.back_status_key ?? null, null, `${step.status_key}: a back remains`);
    assert.equal(step.new_status ?? null, null, `${step.status_key}: a presentation remains`);
    assert.ok(!step.instructions, `${step.status_key}: a handler-less step cannot carry an instruction`);
  }
  // A presentation or an edge on any position is the graph routing again.
  for (const key of steps.keys()) assert.doesNotMatch(key, /_gate$/, `${key}: a gate lane is not a position`);
  // The catalogue binds one workflow and leaves Default to the platform, which must keep
  // accepting every status a project hands it (ADR-0017).
  assert.deepEqual(Object.keys(resolved.shared.workflows), ['factory'], 'the catalogue declares the Factory and leaves Default to the platform');
});

// The catalogue refuses the shape even though it accepts a workflow with no handoff step: an
// unknown edge, an unknown handler role and a duplicate status are still errors, and a workflow
// whose steps are all `handler: none` resolves.
test('a handoff-less workflow is accepted, and its shape is still refused', t => {
  const f = fixture(t);
  const path = join(f.root, 'templates/workflows/factory.json');
  const edit = mutate => {
    const definition = JSON.parse(readFileSync(path, 'utf8'));
    mutate(definition);
    writeFileSync(path, JSON.stringify(definition));
  };
  // The seven handler-less steps resolve offline.
  assert.doesNotThrow(() => resolve(f.binding, f.root));
  edit(definition => { definition.steps[1].next_status_key = 'nowhere'; });
  assert.throws(() => resolve(f.binding, f.root), /unknown target status nowhere/);
  edit(definition => {
    delete definition.steps[1].next_status_key;
    definition.steps[1].handler = { type: 'agent', role: 'archivist' };
  });
  assert.throws(() => resolve(f.binding, f.root), /unknown handler role archivist/);
  edit(definition => {
    delete definition.steps[1].handler;
    definition.steps.push({ status_key: 'todo' });
  });
  assert.throws(() => resolve(f.binding, f.root), /duplicate or empty status todo/);
});

// The retirement is one ledger event, and its targets are the seven positions: the platform moves
// a live ticket off each dropped key, and a drop with no event is refused at plan time (pinned in
// tests/sync.test.js). The graph itself declares no custom status and no presentation.
test('the fourteen custom keys retire through one map event, and the graph declares none of them', () => {
  const ledger = read('migrations/changelog.jsonl').trim().split('\n').map(line => JSON.parse(line));
  const maps = ledger.filter(event => event.kind === 'map' && event.name === 'Factory');
  // The last event for a retired key is the one that resolves, so a chain's intermediate target is
  // not required to be a position: the collapsed pair is.
  const pairs = {};
  for (const event of maps) for (const [from, to] of Object.entries(event.map)) pairs[from] = to;
  for (const key of RETIRED) assert.ok(Object.hasOwn(pairs, key), `${key} has no map pair`);
  for (const key of RETIRED) assert.ok(POSITIONS.includes(pairs[key]), `${key} maps outside the seven: ${pairs[key]}`);
  for (const event of maps) assert.ok(event.note && event.note.length <= 200, 'a map event carries no note');
  // The graph declares none of the retired keys and no custom status at all.
  for (const key of RETIRED) assert.ok(!steps.has(key), `the graph still declares ${key}`);
  assert.deepEqual(workflow.steps.filter(step => step.new_status), []);
  assert.doesNotMatch(read('templates/workflows/factory.json'), /new_status/);
});

// The exit rule lives once in code-review and the promotion mapping is the table's; no carrier
// restates either. The guide points at the skill and at the table.
test('the exit rule lives once and the promotion mapping lives in the table', () => {
  const review = read('skills/code-review/SKILL.md');
  const rule = /## The exit rule\n\n([\s\S]*?)\n\n## /.exec(review)?.[1] ?? '';
  assert.match(rule, /gh pr view .*--json baseRefName/);
  assert.match(rule, /multica issue get <parent> --output json/);
  for (const act of ['has-human-implementer', 'has-human-spec', 'has-human-release'])
    assert.ok(rule.includes(act), `the exit rule has no ${act}`);
  // One ordered rule at three acts: three numbered steps and no bullet list, because a bullet is a
  // menu and the order is the rule.
  assert.deepEqual([...rule.matchAll(/^\d+\. /gm)].map(([, ]) => 1).length, 3);
  assert.equal([...rule.matchAll(/^- /gm)].length, 0);

  // The promotion table left the Planner's file: the rows in `routes/table.json` are the mapping,
  // and `just promote` applies it.
  const planner = read('roles/planner.md');
  assert.deepEqual(planner.split('\n').filter(line => /^\|/.test(line)), []);
  assert.match(planner, /routes\/table\.json/);
  assert.match(planner, /just promote/);
  assert.match(planner, /has-human-release/);
  assert.match(planner, /has-human-implementer/);
  assert.doesNotMatch(planner, /production/i);
  assert.match(read('roles/release.md'), /production:/);

  // The guide cites the table and the skill; it no longer carries the five-row mapping.
  assert.match(guide, /routes\/table\.json/);
  assert.match(guide, /`skills\/code-review\/`/);
  assert.doesNotMatch(guide, /^\| any \| spec child \|/m);
  assert.doesNotMatch(guide, /the promotion table in `roles\/planner\.md`/);
  // No carrier but the gate names an epic label in a route; the guide names them where it states
  // the mode and the gate.
  for (const role of ['general', 'implementer', 'reviewer', 'release']) assert.doesNotMatch(read(`roles/${role}.md`), LABELS, `${role} names a label`);
  assert.doesNotMatch(read('shared/instructions.md'), LABELS);
  assert.match(read('skills/code-review/SKILL.md'), /has-human-release/);
  // The reviewer points at the rule instead of naming a position.
  assert.doesNotMatch(read('roles/reviewer.md'), RETIRED_NOUN);
  assert.match(read('roles/reviewer.md'), /exit rule/);
});

// One completion rule, one carrier: `code-review` states it once, the guide and the glossary cite
// it, and no carrier restates a clause. The exit rule and the completion rule answer different
// questions — who merges, and what closes a ticket — so each keeps its own section.
const COMPLETION_CLAUSES = [
  ['the merge', /A merge completes the ticket\./],
  ['the gate', new RegExp(pin('completion-gate'))],
  ['the gate condition', new RegExp(pin('completion-gate-condition'))],
  ['the no-PR class', new RegExp(pin('completion-no-pr'))],
  ['the citation duty', /A review cites this rule and restates none of it\./],
];
const RESTATED = [/merge completes (this|the) ticket/i, /there is no pull request to merge/, /when the human must merge/];

function completionViolations({ codeReview, guide: text, glossary }) {
  const violations = [];
  const rule = /## The completion rule\n\n([\s\S]*?)\n\n## /.exec(codeReview)?.[1] ?? '';
  if (!rule) violations.push('code-review: no completion rule section');
  for (const [term, clause] of COMPLETION_CLAUSES)
    if (!clause.test(rule.replace(/\s+/g, ' '))) violations.push(`code-review: the rule has no ${term}`);
  if ((codeReview.match(/## The completion rule\n/g) ?? []).length !== 1) violations.push('code-review: the rule is stated twice');
  // The guide's human passage and the glossary's gate entry read the rule, they do not copy it.
  const human = /^- \*\*Human\.\*\*([\s\S]*?)(?=\n- \*\*)/m.exec(text)?.[1] ?? '';
  if (!/completion rule/.test(human)) violations.push('docs/factory.md: the human passage does not cite the completion rule');
  if (/merge completes the ticket/.test(human)) violations.push('docs/factory.md: the human passage restates the completion rule');
  const gate = /\*\*in_review\*\* — ([\s\S]*?)\n\n/.exec(glossary)?.[1] ?? '';
  if (!/\*\*gate\*\*/.test(gate)) violations.push('GLOSSARY.md: in_review is not the gate');
  if (!/completion rule/.test(gate)) violations.push('GLOSSARY.md: the gate does not cite the completion rule');
  for (const [name, body] of [['docs/factory.md', text], ['GLOSSARY.md', glossary]])
    for (const restated of RESTATED)
      if (restated.test(body) && !/restates none of it/.test(body)) violations.push(`${name}: restates the completion rule`);
  return violations;
}

test('one completion rule, cited by the guide and the glossary and restated by none', () => {
  const contract = { codeReview: read('skills/code-review/SKILL.md'), guide, glossary: read('GLOSSARY.md') };
  assert.deepEqual(completionViolations(contract), []);
  // The exit rule still answers only who merges: its four bullets, and none of the completion
  // rule's sentences.
  const exit = /## The exit rule\n\n([\s\S]*?)\n\n## /.exec(contract.codeReview)?.[1] ?? '';
  assert.equal([...exit.matchAll(/^- /gm)].length, 0, 'the exit rule is a bullet list again');
  assert.doesNotMatch(exit, /merge completes the ticket/);
  // A rule that loses a clause, or gains a second copy, is the failure the pin is for.
  assert.notDeepEqual(completionViolations({ ...contract, codeReview: without(contract.codeReview, 'completion-no-pr') }), []);
  // The gate's condition is half the rule: a gate that holds "when the reviewer chooses" is the
  // epic's one act inverted, and the condition pin is what fails.
  assert.notDeepEqual(completionViolations({ ...contract, codeReview: substitute(contract.codeReview, 'completion-gate-condition', 'when the reviewer chooses') }), []);
  assert.notDeepEqual(completionViolations({ ...contract, codeReview: `${contract.codeReview}\n## The completion rule\n\nA merge completes the ticket.\n` }), []);
  // The citation duty is stated in the post-flip noun; the retired `column` sentence is the drift.
  assert.notDeepEqual(completionViolations({
    ...contract,
    codeReview: contract.codeReview.replace('A review cites this rule', 'A review column cites this rule'),
  }), []);
  // The guide and the glossary cite; a merge sentence put back in either is the copy this removes.
  assert.notDeepEqual(completionViolations({ ...contract, guide: contract.guide.replace("`code-review`'s completion rule makes the", 'the merge is the') }), []);
  assert.notDeepEqual(completionViolations({ ...contract, glossary: contract.glossary.replace('is the **gate**', 'is the human column') }), []);
});

test('no stale-review timer is armed and the stage wake is the promotion', () => {
  const catalog = ['roles', 'shared', 'skills', 'templates'].flatMap(directory =>
    readdirSync(join(ROOT, directory), { recursive: true })
      .filter(name => /\.(md|json)$/.test(name))
      .map(name => `${directory}/${name}`));
  for (const path of catalog) {
    assert.doesNotMatch(read(path), /\b90m\b|90-minute|90 minute/i, `${path} still registers the 90m timer`);
    assert.doesNotMatch(read(path), /comment\.created/, `${path} registers a comment.created wake`);
  }
  const planner = read('roles/planner.md');
  assert.match(planner, /`just wake <epic>`/);
  assert.match(planner, /rerun writes nothing/);
  assert.doesNotMatch(planner, /wakeup (?:list|update|create)|--until-assignee|--max-fires|--kind every/);
  assert.match(planner, /release readback/);
  assert.match(planner, /cancelled sweep/);
  assert.doesNotMatch(planner, /--until-children-done/);
  // The platform's stage wake is the promotion; no barrier and no closing condition is armed.
  const publish = guideSection('## The spec is a stage-1 child');
  assert.match(publish, /stage wake/);
  assert.doesNotMatch(publish, /--until-children-done/);
  assert.doesNotMatch(publish, /--until-status cancelled/);
  assert.doesNotMatch(publish, /gh pr list --base main/);
});

test('the guide carries the blocker model once and no retired sweep section', () => {
  assert.doesNotMatch(guide, /### The stale sweep/);
  assert.doesNotMatch(guide, /two or more hours/);
  const section = /^## One integration branch per epic\n\n([\s\S]*?)\n\n```text/m.exec(guide)?.[1] ?? '';
  assert.match(section, /`--blocked-by <dependency-epic>`/);
  assert.match(section, /`via: stage`/);
  assert.match(section, /no manual intra-epic edge/);
  assert.match(section, /release squash is on the branch the dependency descends from/);
  assert.match(section, /parks the\nticket in `blocked`/);
});

// The retired position nouns are the flip's own drift: a carrier that still names one routes a
// ticket to a status the graph no longer declares. The workflow file, the catalogue text and the
// guide are the carriers the graph stage owns.
test('no live carrier names a retired position after the flip', () => {
  const surfaces = ['roles', 'shared', 'skills', 'templates'].flatMap(directory =>
    readdirSync(join(ROOT, directory), { recursive: true })
      .filter(name => /\.(md|json)$/.test(name))
      .map(name => `${directory}/${name}`));
  for (const path of [...surfaces, 'docs/factory.md', 'GLOSSARY.md', 'docs/apply.md'])
    assert.doesNotMatch(read(path), RETIRED_NOUN, `${path} names a retired position`);
  // The three carriers MIR-584's review recorded, read at the lines it named.
  const planner = read('roles/planner.md');
  assert.doesNotMatch(planner, RETIRED_NOUN);
  assert.doesNotMatch(read('skills/to-tickets/SKILL.md'), RETIRED_NOUN);
  assert.doesNotMatch(read('skills/code-review/SKILL.md'), RETIRED_NOUN);
  // The change rule cites the unit, not a latch: a change after the merge is the next iteration's
  // spec, and the Planner applies the rule instead of restating it.
  const spec = read('skills/to-spec/SKILL.md');
  assert.doesNotMatch(spec, /freeze row|reslice window|revision PR/);
  assert.match(spec, /after that iteration's merge is the next iteration's spec/);
  assert.match(planner, /An iteration is the unit of change/);
  assert.match(planner, /`just kickoff <epic> --label <name>`/);
  assert.match(planner, /no `claimed` row is ever applied/);
  // Nothing in the table is named `freeze`, so neither carrier can cite it.
  const table = JSON.parse(read('routes/table.json'));
  assert.ok(!table.events.includes('freeze'));
});

test('no skill or glossary carries a gate twin or the deleted promotion lanes', () => {
  const tickets = read('skills/to-tickets/SKILL.md');
  assert.match(tickets, /the `promoted` row in `routes\/table\.json`/);
  // A host ticket is promoted by the row's `owner`, not by a label or a lane.
  assert.match(flat(tickets), new RegExp(pin('host-ticket-promoted')));
  assert.match(flat(tickets), new RegExp(pin('host-ticket-like-any-other')));
  assert.doesNotMatch(tickets, /four-row/);
  assert.doesNotMatch(tickets, /_gate|gate lane/);
  assert.doesNotMatch(tickets, /`in_progress` for agent work/);
  assert.doesNotMatch(tickets, RETIRED_NOUN);
  assert.match(flat(tickets), new RegExp(pin('never-create-started-child')));
  assert.doesNotMatch(tickets, /merge the current `main` in, resolve, run the full suite/);
  assert.match(tickets, /release procedure lives once in `roles\/release\.md`/);
  const glossary = read('GLOSSARY.md');
  assert.doesNotMatch(glossary, /_gate|gate lane/);
  assert.doesNotMatch(glossary, /seven reviewer-handled|column count/);
  for (const term of ['route table', 'position', 'event', 'record', 'hold-reason'])
    assert.ok(glossary.includes(`**${term}**`), `GLOSSARY.md does not describe ${term}`);
  for (const key of POSITIONS) assert.ok(glossary.includes(`**${key}**`), `GLOSSARY.md has no ${key} entry`);
  // The retired entries are gone: the columns, the lanes and the mode that selected a lane.
  for (const term of ['release lane', 'agent lane', 'host lane', 'human lane', 'declared status', 'factory mode', 'epic_progress'])
    assert.ok(!glossary.includes(`**${term}**`), `GLOSSARY.md keeps the retired ${term} entry`);
  assert.match(glossary, /has-human-release/);
});

test('the glossary reads the pair by kind and the base by ancestry', () => {
  const glossary = read('GLOSSARY.md');
  const text = flat(glossary);
  assert.match(glossary, /\*\*ticket kind\*\* — spec, delivery, release or verification,/);
  assert.match(text, new RegExp(pin('kind-two-bases')));
  assert.match(glossary, /targets its parent container's key/);
  assert.match(glossary, /\*\*spec child\*\*/);
  assert.match(text, new RegExp(pin('spec-child-kind')));
  assert.match(glossary, /published in the body as `Kind:`/);
  assert.match(glossary, /a body marker, not a stage read/);
  assert.match(text, /the release targets the branch its container descends from/);
  assert.match(text, /`main` only at the root/);
  assert.match(text, /reads its container's integration branch head/);
  assert.match(text, /the candidate tree/);
  assert.match(glossary, /\*\*release child\*\*/);
  assert.match(text, new RegExp(pin('release-child-published-slice')));
  assert.match(glossary, /whose `Kind:` is `release`/);
  assert.match(glossary, /\*\*slice release\*\* — the release child and the one squash/);
  assert.match(text, /root epic and a nested epic are one container shape at any depth/);
  assert.match(glossary, /\*\*container\*\* — a ticket with children/);
  // The ordinal reading the kind replaces, the main fallback and the two-level base are named nowhere.
  assert.doesNotMatch(glossary, /stage read, not a body marker/);
  assert.doesNotMatch(glossary, /stage before the final one|the final-stage child/);
  assert.doesNotMatch(glossary, /absent means `main`/);
  assert.doesNotMatch(glossary, /parent epic's key/);
  assert.doesNotMatch(glossary, /the release is the only child whose base is `main`/);
  assert.doesNotMatch(glossary, /surface is `main`/);
  assert.doesNotMatch(glossary, /final-stage child is the\s+release ticket/);
  assert.doesNotMatch(glossary, /\*\*slice release\*\* — the final-stage child/);
});

test('the glossary reads the gate and the verdict completion', () => {
  const glossary = read('GLOSSARY.md');
  const gate = /\*\*in_review\*\* — ([\s\S]*?)\n\n/.exec(glossary)?.[1] ?? '';
  assert.match(gate, /with the member\s+seat assigned it is the \*\*gate\*\*/);
  assert.match(gate, /[Aa] review that returns the ticket writes `in_progress` on the\s+author/);
  assert.match(gate, /completion rule/);
  const verification = /\*\*verification\*\* — ([\s\S]*?)\n\n/.exec(glossary)?.[1] ?? '';
  assert.match(verification, /the no-pull-request row\s+is its completion/);
  assert.doesNotMatch(gate, /Every pull-request review/);
});

// The handoff is the record and its one mention; the guide names the dispatch once and cites the
// shared contract rather than restating it. The link is read back before the move, in shared.
test('the linked PR is the handoff and the move or merge comes last', () => {
  const handoff = read('shared/instructions.md');
  assert.match(handoff, /^## Handoffs$/m);
  assert.match(handoff, /Linked PR is the handoff/);
  assert.match(handoff, /The body is the run's prose/);
  assert.match(handoff, /move or merge last/);
  assert.doesNotMatch(handoff, /comment is the handoff/i);
  // The guide describes the record and the mention as the dispatch, and the link read-back.
  const proved = flat(guideSection('## The handoff is proved'));
  assert.match(proved, /The record and its one mention are the dispatch/);
  assert.match(proved, /`--no-start`/);
  assert.ok(proved.includes(pin('handoff-mention-starts')));
  assert.ok(proved.includes(pin('handoff-member-notifies')));
  assert.ok(proved.includes(pin('handoff-reads-links')));
  assert.ok(proved.includes(pin('handoff-link-listed')));
  // The guide never restates the read-back's command.
  assert.doesNotMatch(guide.replace(/multica issue pull-requests\s+unlink/g, ''), /multica issue pull-requests/);
});

test('no carrier enables auto-merge; a PASS is the merge', () => {
  for (const path of ['roles/reviewer.md', 'roles/release.md', 'roles/implementer.md', 'skills/code-review/SKILL.md'])
    assert.doesNotMatch(read(path), /gh pr merge --auto|[Aa]rm auto-merge/, path);
  assert.doesNotMatch(read('templates/workflows/factory.json'), /auto-merge/);
  assert.doesNotMatch(guide, /arms auto-merge|PASS: auto-merge|auto-merged|deferred auto-merge/);
  assert.match(guide, /Auto-merge stays off/);
  assert.match(read('docs/apply.md'), /Leave \*\*Allow auto-merge\*\* off/);
  const apply = read('docs/apply.md');
  assert.match(apply, /base of the spec approval and every delivery PR/);
  assert.doesNotMatch(apply, /its only PR is the spec approval/);
  const adr = read('docs/adr/0006-comment-first-merge-last.md');
  assert.match(adr, /The comment is the handoff/);
  assert.match(adr, /allow_auto_merge/);
});

test('only a merge moves a ticket: no carrier handles a close', () => {
  // The platform writes nothing on a close and no wakeup observes one, so an instruction that
  // reacts to it would be a convention with no event behind it. A close is ambiguous too:
  // rejected, superseded, rebased and cancelled PRs close identically.
  assert.match(guide, /A close is not a workflow event/);
  assert.doesNotMatch(guide, /Close is a withdrawal/);
  assert.match(guide, /A review needs an open PR/);
  for (const path of ['roles', 'skills', 'shared'].flatMap(directory =>
    readdirSync(join(ROOT, directory), { recursive: true }).filter(name => name.endsWith('.md')).map(name => `${directory}/${name}`)))
    assert.doesNotMatch(read(path), /closed (pull request|PR)|withdrawal|Closing the pull request/i, `${path} handles a close`);
  const adr = read('docs/adr/0005-the-merged-spec-pr-is-the-approval.md');
  assert.match(adr, /A close is not a workflow event/);
  assert.doesNotMatch(adr, /A close without merge is a withdrawal/);
});

test('the spec PR carries the breakdown its merge approves', () => {
  const publish = guideSection('## The spec is a stage-1 child');
  assert.match(publish, /proposed breakdown/);
  assert.match(read('roles/planner.md'), /proposed breakdown/);
  for (const path of ['skills/to-spec/SKILL.md', 'skills/to-tickets/SKILL.md'])
    assert.match(read(path), /Proposed breakdown|proposed breakdown/, path);
});

test('the slice is published in the spec run, before stage 1 closes', () => {
  const planner = read('roles/planner.md');
  assert.match(planner, /Slice in the spec run/);
  assert.match(planner, /stage wake promotes/);
  const tickets = read('skills/to-tickets/SKILL.md');
  assert.match(tickets, /before the spec (PR|pull request) leaves/);
  assert.match(tickets, /--status backlog/);
  assert.match(tickets, /never the spec child/);
  assert.doesNotMatch(tickets, /After the spec child is done/);
  assert.doesNotMatch(tickets, /only the frontier is `todo`/);
  const publish = guideSection('## The spec is a stage-1 child');
  assert.match(publish, /publishes the whole iteration/);
  assert.match(publish, /No child is created after the merge/);
  assert.match(guide, /Publishing before the child closes/);
  assert.match(guide, /No child is created after the merge/);
  const adr = read('docs/adr/0007-publish-the-slice-in-the-spec-run.md');
  assert.match(adr, /One barrier wake per epic/);
});

// One topology: the spec run forks and records the epic's key as the integration branch, heads
// the spec PR with the spec child's key, and publishes every child with its planned owner. A
// prefixed head, a children-done barrier, a spec/* query or a restated force-push rule is a failure.
function specRunViolations({ planner, step: raw, tickets, specSkill, codeReview }) {
  const violations = [];
  const step = flat(raw);
  const within = (body, key) => body.includes(pin(key));
  if (!within(step, 'planner-creates-spec-child'))
    violations.push('the guide states no ticket-id integration branch fork');
  if (!within(step, 'forks-integration-branch') || !within(step, 'forks-integration-sha') || !/from its parent container's branch/.test(step))
    violations.push('the guide states no fork from its parent container at the spec sha');
  if (!/the spec PR, headed by the spec child's key/.test(step)) violations.push('the PR head is not the spec child key');
  if (!within(step, 'spec-pr-integration-base') || !within(step, 'spec-pr-links-child-only')) violations.push('the spec PR may target main');
  if (!/records \(`integration: <epic>`\)/.test(planner) && !/records `integration:/.test(specSkill))
    violations.push('no integration record');
  if (!/planned owner/.test(step)) violations.push('the set has no planned owner');
  if (!/`Kind: delivery`/.test(step)) violations.push('no kind line in the published set');
  if (!/`Repo: <owner\/name>`/.test(step)) violations.push('no repository beside the base');  if (!/release child/.test(step)) violations.push('no release child');
  if (!within(step, 'pair-published-last') || !within(step, 'pair-two-highest-stages'))
    violations.push('the pair is not published last by kind');
  if (step.includes(BARRIER)) violations.push('the guide arms a children-done barrier');
  if (step.includes(CANCELLED_CONDITION)) violations.push('the guide arms a closing condition');
  if (step.includes('gh pr list --base main')) violations.push('the guide queries main heads');
  if (step.includes(PREFIXED_HEAD)) violations.push('a prefixed head remains');
  for (const term of DELETED_TOPOLOGY) if (step.includes(term)) violations.push('the guide reintroduces the deleted topology');
  // The Planner contract carries the three branch roles, the route and the promotion boundary, and
  // cites the wake recipe rather than typing the hand sequence it replaced.
  for (const term of ['branches:', 'Slice in the spec run', 'stage wake promotes', 'just wake <epic>', 'release readback', 'cancelled sweep'])
    if (!planner.includes(term)) violations.push(`roles/planner.md: no ${term}`);
  if (/wakeup (?:list|update|create)|--until-assignee|--max-fires|--kind every/.test(planner))
    violations.push('roles/planner.md: types a hand wake sequence');
  for (const term of ['integration', 'spec PR', 'release PR'])
    if (!planner.includes(term)) violations.push(`roles/planner.md: no ${term} branch role`);
  if (planner.includes(BARRIER)) violations.push('roles/planner.md: arms a children-done barrier');
  if (planner.includes('gh pr list --base main')) violations.push('roles/planner.md: queries main heads');
  if (planner.includes(PREFIXED_HEAD)) violations.push('roles/planner.md: a prefixed head remains');
  if (!/the closing pair is candidate verification and the release/i.test(planner)) violations.push('roles/planner.md: no candidate-verification-then-release read');
  // The publisher writes the integration branch and every planned owner; the release writes main.
  const body = /<issue-template>([\s\S]*?)<\/issue-template>/.exec(tickets)?.[1] ?? '';
  if (!/^Kind: delivery/m.test(body)) violations.push('to-tickets: no kind line in the template');
  if (!/^Repo: <owner\/name>/m.test(body)) violations.push('to-tickets: no repository line in the template');
  if (!/above `Kind:`/.test(body)) violations.push('to-tickets: the repository is not above the kind');
  if (!/always present/.test(body)) violations.push('to-tickets: the Kind line is conditional');
  if (!/release child writes `Kind: release`/.test(body)) violations.push('to-tickets: the release child base is not main');
  if (!/same `Repo:`/.test(body)) violations.push('to-tickets: the release child repository is not the epic\'s');
  if (!/`Repo: <owner\/name>`/.test(tickets)) violations.push('to-tickets: the publish step does not write the repository');
  if (!/writes `Kind: release`/.test(tickets)) violations.push('to-tickets: the release body base is not main');
  if (!/the release child is `Kind: release` and its PR targets the branch its container descends from/.test(codeReview)) violations.push('code-review: the release child base does not read ancestry');
  if (!/planned owner/.test(tickets)) violations.push('to-tickets: no planned owner');
  if (!/no child is unassigned/.test(tickets)) violations.push('to-tickets: a child may be unassigned');
  if (!within(tickets, 'verification-child-published-backlog') || !within(tickets, 'verification-child-lower-stage') || !within(tickets, 'verification-child-empty-budget') || !/`Kind: verification`/.test(tickets))
    violations.push('to-tickets: the verification child is not published first in backlog at the lower stage with an empty budget and Kind: verification');
  if (!within(tickets, 'release-child-highest-last') || !within(tickets, 'release-child-held-backlog'))
    violations.push('to-tickets: the release child is not highest and last and held in backlog until the verification PASS');
  for (const clause of ['release procedure', 'release branch', 'included children', '`## NON-GOALS` union', 'Create no child after the merge that approves its set'])
    if (!tickets.includes(clause)) violations.push(`to-tickets: missing ${clause}`);
  for (const term of DELETED_TOPOLOGY) if (tickets.includes(term)) violations.push('to-tickets: reintroduces the deleted topology');
  if (tickets.includes(PREFIXED_HEAD)) violations.push('to-tickets: a prefixed head remains');
  if (!tickets.includes('release branch `<release-key>` into the branch its container descends from')) violations.push('to-tickets: the release head is not the release key');
  if (!/its parent container's key, `main` only at the root/.test(tickets)) violations.push('to-tickets: the base is not read at depth');
  // The spec skill records and targets the integration branch, never main.
  if (!/records `integration: <epic-key>`/.test(specSkill)) violations.push('to-spec: no integration record');
  if (!/forks that integration branch from `main` at the spec sha/.test(specSkill)) violations.push('to-spec: no fork from main');
  if (!/targets its approval PR at `<epic-key>`, never `main`/.test(specSkill)) violations.push('to-spec: the approval PR may target main');
  // The smallest epic is the publisher's rule; the spec skill routes to it instead of keeping a
  // third copy of the child set beside `to-tickets` and the guide.
  if (!/smallest epic `to-tickets` defines/.test(specSkill)) violations.push('to-spec: the smallest epic is not routed to the publisher');
  if (/one delivery child, the release and its verification/.test(specSkill) && /published by `to-tickets`/.test(specSkill))
    violations.push('to-spec: a second copy of the smallest-epic child set');
  if (/one delivery child and the final-stage release child/.test(specSkill))
    violations.push('to-spec: the release is still the final child');
  for (const term of DELETED_TOPOLOGY) if (specSkill.includes(term)) violations.push('to-spec: reintroduces the deleted topology');
  if (specSkill.includes(PREFIXED_HEAD)) violations.push('to-spec: a prefixed head remains');
  return violations;
}

test('the spec run forks, records and targets the integration branch', () => {
  const contract = {
    planner: read('roles/planner.md'),
    step: guideSection('## The spec is a stage-1 child'),
    tickets: read('skills/to-tickets/SKILL.md'),
    specSkill: read('skills/to-spec/SKILL.md'),
    codeReview: read('skills/code-review/SKILL.md'),
  };
  assert.deepEqual(specRunViolations(contract), []);
  // The failures the matrix exists to catch: a spec PR on main, a body with no base, a
  // prefixed head, a barrier, a main query, a restated lease and an ownerless child.
  const mainOnly = { ...contract, step: contract.step.replace('against the integration branch', 'against `main`') };
  assert.notDeepEqual(specRunViolations(mainOnly), []);
  const noBase = { ...contract, tickets: contract.tickets.replace(/^Kind: delivery.*$/m, '') };
  assert.notDeepEqual(specRunViolations(noBase), []);
  // A ticket body with no repository leaves a two-repository project to a guess.
  const noRepo = { ...contract, tickets: contract.tickets.replace(/^Repo: <owner\/name>.*$/m, '') };
  assert.notDeepEqual(specRunViolations(noRepo), []);
  // A publish step without the repository never writes the line the body must carry.
  const silentStep = { ...contract, step: contract.step.replace(/`Repo: <owner\/name>`/g, 'its repository') };
  assert.notDeepEqual(specRunViolations(silentStep), []);
  const noFork = { ...contract, step: contract.step.replace('forks the integration branch — the epic\'s key — from', 'creates a branch after') };
  assert.notDeepEqual(specRunViolations(noFork), []);
  const barrier = { ...contract, step: `${contract.step} ${BARRIER}` };
  assert.notDeepEqual(specRunViolations(barrier), []);
  const query = { ...contract, step: `${contract.step} gh pr list --base main` };
  assert.notDeepEqual(specRunViolations(query), []);
  const prefixed = { ...contract, specSkill: `${contract.specSkill} A ${PREFIXED_HEAD} head.` };
  assert.notDeepEqual(specRunViolations(prefixed), []);
  // A spec skill that restates the smallest epic's child set is the third copy the trim removes;
  // the two-child regression itself stays pinned where the set is published and verified.
  const restated = {
    ...contract,
    specSkill: `${contract.specSkill} A single-ticket breakdown is the smallest epic: one delivery child, the release and its verification child, published by \`to-tickets\`.`,
  };
  assert.notDeepEqual(specRunViolations(restated), []);
  const unassigned = { ...contract, tickets: contract.tickets.replace(/no child is unassigned/g, 'the human lane may be unassigned') };
  assert.notDeepEqual(specRunViolations(unassigned), []);
  const wrongBase = { ...contract, codeReview: contract.codeReview.replace("and its PR targets the branch its container descends from", "and its PR targets `main`") };
  assert.notDeepEqual(specRunViolations(wrongBase), []);
});

// The spec lane carries the iteration unit: the guide states the two sizes, the pair by kind and
// the epic body's ledger, the review case fails a second open spec PR, and the Planner applies the
// rule with no second copy. The deleted third size, the freeze machinery and its ordinal are named
// nowhere.
const ITERATION_RULE = ['one change is one iteration',
  'A decision is an iteration whose delivery tickets are documentation', 'the closing pair', 'by its `Kind:`', 'the ledger'];

function iterationViolations({ step: rawStep, review: rawReview, planner }) {
  const violations = [];
  const step = flat(rawStep);
  const review = flat(rawReview);
  for (const term of ITERATION_RULE)
    if (!step.includes(term)) violations.push(`the guide states no ${term}`);
  // The pair is read by kind, never by an ordinal: the ordinal could not name a repeated pair.
  if (/the final stage|stage before the final one|final-stage child/.test(step)) violations.push('the guide names the pair by an ordinal');
  // The unit stands at two sizes: a decision is an iteration of documentation, so the deleted size
  // returning where the sizes are stated is the finding.
  if (/at three sizes|A \*\*decision\*\* is a spec with no tickets/.test(step))
    violations.push('the guide states the deleted decision size');
  // The retired machinery is named nowhere in the rule: a found change is an iteration now. The
  // retirement notice states it in the negative, so strip that sentence before scanning.
  if (/reslice window|frozen slice|revision PR|revision pull request|freeze latch|superseded criterion/.test(step.replace(/No amendments section[^.]*scope\./g, '')))
    violations.push('the guide keeps the retired machinery');
  if (!/a second open spec pull request stays a defect/i.test(step)) violations.push('a second spec PR may be open');
  // The pair has one shape: filed last, re-staged above new work only while unstarted, and no
  // second iteration while the pair is in flight; the repeated-pair wording is gone.
  if (!/while the pair is unstarted/i.test(step)) violations.push('the guide omits the unstarted pair bound');
  if (!/while the pair is in flight no second iteration opens/i.test(step)) violations.push('the guide omits the in-flight pair case');
  if (!/every work child of its own container/i.test(step)) violations.push('the pair gate is not per container');
  if (/repeated pair/i.test(step)) violations.push('the guide keeps the repeated-pair shape');
  if (!step.includes(pin('spec-child-no-late-create')))
    violations.push('the child-set cut is not the approval merge');
  if (!/A spec PR is reviewed at `in_review` on the Reviewer/.test(review)) violations.push('the spec approval is not reviewed on the Reviewer');
  if (!/never merges or enables auto-merge on a spec PR/.test(review)) violations.push('the Reviewer may merge a spec PR');
  for (const term of ['second open spec', 'FAIL'])
    if (!review.includes(term)) violations.push(`the spec review case has no ${term}`);
  if (/reslice after the freeze/.test(review)) violations.push('the spec review case keeps the retired reslice FAIL');
  for (const term of ['An iteration is the unit of change', "the epic body's ledger", 'no approved set is amended'])
    if (!planner.includes(term)) violations.push(`roles/planner.md: no ${term}`);
  if (!/branches: epic integration/.test(planner)) violations.push('roles/planner.md: the integration branch is not the epic key');
  if (/reslice|freeze|revision PR|superseded/.test(planner)) violations.push('roles/planner.md: keeps the retired machinery');
  return violations;
}

test('the spec lane states the iteration unit and retires the freeze', () => {
  const contract = {
    step: `${guideSection('## An iteration is the unit of change')}\n\n${guideSection('## The spec is a stage-1 child')}`,
    review: guideSection('## Edge cases'),
    planner: read('roles/planner.md'),
  };
  assert.deepEqual(iterationViolations(contract), []);
  // A spec run without the unit makes every found change a new epic again.
  assert.notDeepEqual(iterationViolations({ ...contract, step: contract.step.replace(/one change is one iteration/g, 'a change is a new epic') }), []);
  // A guide that states the decision size again re-carries the deleted third.
  assert.notDeepEqual(iterationViolations({ ...contract, step: contract.step.replace('is stated at two sizes', 'is stated at three sizes') }), []);
  // A review that passes a second open spec PR leaves two live handoffs.
  assert.notDeepEqual(iterationViolations({ ...contract, review: contract.review.replace('a second open spec pull request', 'another pull request') }), []);
  // The repeated-pair shape returning or the in-flight case leaving fails the pair pin.
  assert.notDeepEqual(iterationViolations({ ...contract, step: contract.step.replace(/while the pair is in flight no second iteration opens/i, 'and the repeated pair repeats above it') }), []);
  assert.notDeepEqual(iterationViolations({ ...contract, step: contract.step.replace(/while the pair is unstarted/gi, 'always') }), []);
  // Removing the ledger leaves a failed verification carried by nothing.
  assert.notDeepEqual(iterationViolations({ ...contract, planner: contract.planner.replace("the epic body's ledger", 'the verdict') }), []);
  // A bare `integration` loses the qualifier shared and the guide define as the epic's key.
  assert.notDeepEqual(iterationViolations({ ...contract, planner: contract.planner.replace('branches: epic integration', 'branches: integration') }), []);
});

// One kickoff: the container's ceremony closes on one question, `just epic` creates the epic and
// its stage-1 spec child, the Planner applies the labels and records the human seat before the
// move, and the guide reads the same route once. A kickoff that starts nothing, or creates without
// an owner, is the defect; the interview is grilling's and carries none of the ceremony.
function kickoffViolations({ epic, grilling, planner, step, guide: text }) {
  const violations = [];
  const ceremony = flat(epic);
  if (!ceremony.includes(pin('kickoff-close-and-start')) || !ceremony.includes(pin('kickoff-apply-labels')))
    violations.push('epic: the packet has no close-and-start question');
  if (!ceremony.includes(pin('kickoff-acts-question'))) violations.push('epic: the kickoff does not ask which acts the human owns');
  if (/wayfinder|Mode labels/.test(`${epic} ${grilling}`))
    violations.push('epic: a retired container or a menu of modes is selected again');
  const contract = flat(planner);
  if (!contract.includes(pin('planner-kickoff-create')) || !contract.includes(pin('planner-planned-owner')))
    violations.push('roles/planner.md: the kickoff does not create in backlog with the project and the planned owner');
  if (!/`just epic` is that one door/.test(contract)) violations.push('roles/planner.md: the kickoff does not name the one door');
  if (!contract.includes(pin('planner-human-readback')))
    violations.push('roles/planner.md: the seat is not recorded as a readback');
  if (!/apply the labels/.test(contract))
    violations.push('roles/planner.md: the labels and the epic move are not before the child move');
  if (!/`just kickoff <epic> --label <name>`/.test(contract))
    violations.push('roles/planner.md: the kickoff does not cite the recipe');
  if (!/one `promoted` row per ticket/.test(contract) || !/a container is quiet/.test(contract) || !/no `claimed` row is ever applied/.test(contract))
    violations.push('roles/planner.md: the kickoff row is not the kind-keyed promoted row');
  if (!/`done` at acceptance/.test(contract)) violations.push('roles/planner.md: the epic never reaches done');
  if (!/`just kickoff <epic> --label <name>`/.test(flat(step))) violations.push('the guide cites no kickoff recipe');
  if (!/applies one `promoted` row per ticket/.test(flat(step))) violations.push('the guide states no kickoff row');
  if (!/never `claimed`/.test(flat(step))) violations.push('the guide kickoff still applies claimed');
  const kickoff = flat(section(text, '## The kickoff labels step'));
  if (!kickoff.includes(pin('kickoff-close-and-start')) || !kickoff.includes(pin('kickoff-apply-labels')))
    violations.push('docs/factory.md: the kickoff has no close-and-start question');
  if (!kickoff.includes(pin('kickoff-acts-question'))) violations.push('docs/factory.md: the kickoff does not ask which acts the human owns');
  if (!kickoff.includes(pin('kickoff-table-role')) || !kickoff.includes(pin('kickoff-approval-owner')))
    violations.push('docs/factory.md: the kickoff names no human seat');
  if (!kickoff.includes(pin('kickoff-creates-in-backlog')) || !kickoff.includes(pin('kickoff-planned-owner')))
    violations.push('docs/factory.md: the kickoff creates without an owner');
  if (!kickoff.includes(pin('kickoff-seat-readback'))) violations.push('docs/factory.md: the kickoff records no seat readback');
  if (!/`just epic` is the door for a container/.test(kickoff)) violations.push('docs/factory.md: the kickoff names no door');
  const mover = flat(/^- \*\*Planner\.\*\*[\s\S]*?(?=\n- \*\*)/m.exec(text)?.[0] ?? '');
  if (!/Create the epic in `backlog`/.test(mover))
    violations.push('docs/factory.md: the Planner section creates nothing');
  if (!mover.includes(pin('mover-seat-readback')) || !mover.includes(pin('kickoff-approval-owner')))
    violations.push('docs/factory.md: the Planner section records no seat readback');
  return violations;
}

test('the container ceremony ends on one question and the kickoff creates, labels and moves', () => {
  const contract = {
    epic: read('skills/epic/SKILL.md'),
    grilling: read('skills/grilling/SKILL.md'),
    planner: read('roles/planner.md'),
    step: guideSection('## The kickoff labels step'),
    guide,
  };
  assert.deepEqual(kickoffViolations(contract), []);
  // The placement ladder is the skill's argument: root, iteration, child epic, drill.
  for (const placement of ['root epic', 'iteration N', 'child epic', 'drill'])
    assert.match(contract.epic, new RegExp(`\\*\\*${placement}\\*\\*`), `epic: no ${placement} placement`);
  // The container's shape is its children's, so the skill declares no kind line.
  assert.doesNotMatch(contract.epic, /`Kind: epic`/);
  assert.doesNotMatch(contract.planner, new RegExp(DELETED_TOPOLOGY[0]));
  assert.doesNotMatch(contract.step, new RegExp(DELETED_TOPOLOGY[0]));
  // A labels-only packet never starts the factory.
  assert.notDeepEqual(kickoffViolations({
    ...contract,
    epic: contract.epic.replace('one close-and-start question: apply the chosen labels and start stage 1', 'The packet ends on the labels question.'),
  }), []);
  // A kickoff that creates without an owner is the hole the create rule closes.
  assert.notDeepEqual(kickoffViolations({
    ...contract,
    guide: contract.guide.replace('with the project and the planned owner', ''),
  }), []);
  assert.notDeepEqual(kickoffViolations({ ...contract, planner: contract.planner.replace('with the project and the planned owner', '') }), []);
  // An unconditional or unplaced seat can be fabricated or recorded off the epic.
  assert.notDeepEqual(kickoffViolations({ ...contract, planner: contract.planner.replace('`human` readback', 'the human seat') }), []);
  assert.notDeepEqual(kickoffViolations({ ...contract, planner: contract.planner.replace('`human` readback', 'a human seat') }), []);
  // An epic whose contract stops at in_progress never reaches done on acceptance.
  assert.notDeepEqual(kickoffViolations({ ...contract, planner: contract.planner.replace('`done` at acceptance', '') }), []);
  // A reintroduced menu of modes is the drift the acts question replaces.
  assert.notDeepEqual(kickoffViolations({ ...contract, epic: `${contract.epic}\n\nMode labels: autonomous or human.\n` }), []);
  // The ceremony leaving grilling is the point: the interview creates nothing and reads no tracker.
  assert.doesNotMatch(contract.grilling, /close-and-start question|Mode labels|readback/);
});
test('no carrier keeps a prefixed head, a barrier, an open-head query, a conflicts re-arm or an unassigned lane', () => {
  const surfaces = [
    ...['roles', 'shared', 'skills', 'templates'].flatMap(directory =>
      readdirSync(join(ROOT, directory), { recursive: true })
        .filter(name => /\.(md|json)$/.test(name))
        .map(name => `${directory}/${name}`)),
    'docs/factory.md',
    'docs/apply.md',
    'README.md',
    'GLOSSARY.md',
  ];
  for (const path of surfaces) {
    const text = read(path);
    for (const [term, needle] of [
      ['a prefixed head', PREFIXED_HEAD],
      ['a spec/* prefix', PREFIXED_PREFIX],
      ['a children-done barrier', BARRIER],
      ['an open-head query', 'gh pr list --base main'],
      ['a conflicts re-arm', 'wakeup create <ticket> --until-pr conflicts'],
    ]) assert.ok(!text.includes(needle), `${path} keeps ${term}`);
    for (const unassigned of ['human-lane child may be unassigned', 'only unassigned child', 'human lane is unassigned'])
      assert.ok(!text.includes(unassigned), `${path} leaves the human lane unassigned`);
  }
});

test('no catalog surface names the deleted topology', () => {
  const surfaces = [
    ...['roles', 'shared', 'skills', 'templates'].flatMap(directory =>
      readdirSync(join(ROOT, directory), { recursive: true })
        .filter(name => /\.(md|json)$/.test(name))
        .map(name => `${directory}/${name}`)),
    'docs/factory.md',
    'docs/apply.md',
    'docs/README.md',
    'README.md',
    'AGENTS.md',
    'GLOSSARY.md',
    ...readdirSync(join(ROOT, 'tests')).filter(name => name.endsWith('.js')).map(name => `tests/${name}`),
  ];
  for (const path of surfaces) {
    const text = read(path);
    for (const term of DELETED_TOPOLOGY) assert.ok(!text.includes(term), `${path} names the deleted topology`);
  }
});

// The delivery contract lives once in shared; the seats cite it and the guide names the record that
// dispatches. A brief that restates the base, the scope or the lease, or a run that writes a
// position by hand, is the failure this matrix catches.
function deliveryViolations({ shared, implementer, reviewer, guide: text, codeReview, briefs = {} }) {
  const violations = [];
  if (!/read the body's `Kind:`/.test(shared)) violations.push('shared: the base is not read from the kind');
  if (!/parent container's key/.test(shared)) violations.push('shared: the delivery base is not the parent container\'s key');
  if (!/`main` only at the root/.test(shared)) violations.push('shared: the release is not main only at the root');
  if (!/reads its container's\s+integration branch head/.test(shared)) violations.push('shared: the verification does not read its container\'s integration branch head');
  if (/absent means `main`|`Branch:`/.test(shared)) violations.push('shared: the retired base field or its fallback remains');
  // The five briefs render this paragraph from shared, so the derived base is what `just sync` deploys.
  for (const [role, instructions] of Object.entries(briefs)) {
    if (!/parent container's key/.test(instructions)) violations.push(`${role} brief: no derived base`);
    if (/absent means `main`|`Branch:`/.test(instructions)) violations.push(`${role} brief: the retired base field or its fallback remains`);
  }
  if (!/`## NON-GOALS`/.test(shared)) violations.push('shared: does not keep to Non-goals:');
  if (!/[Mm]erge the base in before review/.test(shared)) violations.push('shared: the base is not merged before review');
  for (const [name, body] of [['roles/implementer.md', implementer], ['roles/reviewer.md', reviewer]])
    for (const phrase of ['`Branch:`', '`## NON-GOALS`', 'Conventional Commits', 'squash', 'A rework commits to the same head'])
      if (body.includes(phrase)) violations.push(`${name}: repeats the delivery contract: ${phrase}`);
  if (!/exit rule/.test(reviewer)) violations.push('roles/reviewer.md: does not point at the exit rule');
  if (RETIRED_NOUN.test(reviewer)) violations.push('roles/reviewer.md: names a retired position');
  if (!/gh pr view .*--json baseRefName/.test(codeReview)) violations.push('code-review: no base lookup');
  if (!/multica issue get <parent> --output json/.test(codeReview)) violations.push('code-review: no label lookup');
  if (!/has-human-release/.test(codeReview)) violations.push('code-review: no label read');
  if (!/## The completion rule/.test(codeReview)) violations.push('code-review: no completion rule');
  // The guide's seats state no transition by hand: the row is the write.
  const mover = /^## Who moves what\n\n([\s\S]*?)\n\n## /m.exec(text)?.[1] ?? '';
  if (HAND_WRITTEN.test(mover)) violations.push('docs/factory.md: Who moves what writes a position or an assignee by hand');
  if (!/the row the exit rule chooses/.test(mover)) violations.push('docs/factory.md: the Reviewer does not choose a row');
  if (!/`just close <epic>`/.test(mover)) violations.push('docs/factory.md: the Planner closes the stage by hand');
  return violations;
}

test('the delivery contract, the base and the label read each have one home', () => {
  const contract = {
    shared: read('shared/instructions.md'),
    implementer: read('roles/implementer.md'),
    reviewer: read('roles/reviewer.md'),
    guide,
    codeReview: read('skills/code-review/SKILL.md'),
    briefs: Object.fromEntries(ROLES.map(role => [role, resolve(syntheticBinding(), ROOT).agents[role].instructions])),
  };
  assert.deepEqual(deliveryViolations(contract), []);
  // A seated brief that repeats the shared base rule is the duplication the contract removes.
  const restated = { ...contract, implementer: `- A rework commits to the same head. ${contract.implementer}` };
  assert.notDeepEqual(deliveryViolations(restated), []);
  // The shared base bullet's one shape is pinned: the old root-only wording and a fallback to main
  // both fail, so a nested container's release cannot silently lose its parent branch.
  assert.notDeepEqual(deliveryViolations({ ...contract,
    shared: contract.shared.replace("parent container's key", "parent epic's key") }), []);
  assert.notDeepEqual(deliveryViolations({ ...contract,
    shared: contract.shared.replace('`main` only at the root', '`main` for the release') }), []);
  assert.notDeepEqual(deliveryViolations({ ...contract,
    shared: contract.shared.replace(/reads its container's\s+integration branch head/, '`main`') }), []);
  // A reviewer that names a retired position instead of loading the rule is the second failure.
  const namesExit = { ...contract, reviewer: `${contract.reviewer} PASS moves to awaiting_merge.` };
  assert.notDeepEqual(deliveryViolations(namesExit), []);
  // A rule without its lookup commands is a remembered decision.
  const noLookup = { ...contract, codeReview: contract.codeReview.replace(/`gh pr view <pr> --json baseRefName`/, 'the base') };
  assert.notDeepEqual(deliveryViolations(noLookup), []);
  // A guide passage that writes a position or assigns a seat by hand is the write the recipe owns.
  const handWrite = { ...contract, guide: contract.guide.replace('Close the stage with `just close <epic>`,', 'Close the stage with `multica issue status`,') };
  assert.notDeepEqual(deliveryViolations(handWrite), []);
});

// The conflicts condition is one rule, found with `wakeup list` and replaced with `wakeup
// update`; the resolution contract keeps its one home in shared `## Delivery`. A re-arm with
// `wakeup create` duplicates the rule, so the suite forbids it.
const CONFLICT_HOMES = {
  '--until-pr conflicts': 'skills/code-review/SKILL.md',
  'Lockfile/disjoint hunks': 'shared/instructions.md',
  'Behind-but-clean': 'shared/instructions.md',
};

function mergeableViolations({ shared, codeReview, catalog }) {
  const violations = [];
  const review = codeReview.replace(/\s+/g, ' ');
  const delivery = /^## Delivery\n([\s\S]*?)\n## /m.exec(shared)?.[1] ?? '';
  if (!/[Aa]t every review/.test(review)) violations.push('code-review: the condition is not kept at every review');
  if (!review.includes('multica issue wakeup list <ticket>')) violations.push('code-review: no wakeup list');
  if (!review.includes('multica issue wakeup update <ticket> <wakeup-id> --until-pr conflicts --mode continuous --agent-id <seat>'))
    violations.push('code-review: no wakeup update');
  if (!/replaces one rule|replace its whole configuration/.test(review)) violations.push('code-review: update does not replace');
  if (/wakeup create <ticket> --until-pr conflicts --mode continuous/.test(review)) violations.push('code-review: re-arms with wakeup create');
  if (!/survives the PASS into the gate/.test(review)) violations.push('code-review: no surviving condition');
  for (const seat of ['Planner for a spec PR', 'Implementer for a delivery PR', 'Release seat for a release PR'])
    if (!review.includes(seat)) violations.push(`code-review: no ${seat}`);
  for (const phrase of ['A push after a PASS', "delta `H...H'`", 'fresh PASS', 'the `pass` row that PASSed it'])
    if (!review.includes(phrase)) violations.push(`code-review: no ${phrase}`);
  for (const phrase of ['merge the base', 'resolve inside `## NON-GOALS`', 'rerun the check', 'Lockfile/disjoint hunks', 'changed meaning', 'Behind-but-clean'])
    if (!delivery.includes(phrase)) violations.push(`shared Delivery: no ${phrase}`);
  for (const [path, text] of Object.entries(catalog))
    for (const [phrase, home] of Object.entries(CONFLICT_HOMES))
      if (path !== home && text.includes(phrase)) violations.push(`${path}: second copy of ${phrase}`);
  return violations;
}

test('the conflicts rule is found and updated in place, never re-created', () => {
  const catalog = ['roles', 'shared', 'skills', 'templates'].flatMap(directory =>
    readdirSync(join(ROOT, directory), { recursive: true })
      .filter(name => /\.(md|json)$/.test(name))
      .map(name => `${directory}/${name}`));
  const contract = {
    shared: read('shared/instructions.md'),
    codeReview: read('skills/code-review/SKILL.md'),
    catalog: Object.fromEntries(catalog.map(path => [path, read(path)])),
  };
  assert.deepEqual(mergeableViolations(contract), []);
  const splitInRole = { ...contract, catalog: { ...contract.catalog, 'roles/implementer.md': `${contract.catalog['roles/implementer.md']} Lockfile/disjoint hunks` } };
  assert.notDeepEqual(mergeableViolations(splitInRole), []);
  // The old create-replaces command is the duplicate the update replaces.
  const rearmed = { ...contract, codeReview: contract.codeReview.replace('multica issue wakeup update <ticket> <wakeup-id> --until-pr conflicts --mode continuous --agent-id <seat>', 'multica issue wakeup create <ticket> --until-pr conflicts --mode continuous --agent-id <seat>') };
  assert.notDeepEqual(mergeableViolations(rearmed), []);
  // Removing the delta re-review breaks the void-PASS contract.
  const fullReReview = { ...contract, codeReview: contract.codeReview.replace('delta `H...H\'`', 'full diff') };
  assert.notDeepEqual(mergeableViolations(fullReReview), []);
});

test('approval is the merge, not an approval comment', () => {
  assert.doesNotMatch(guide, /approval comment/);
  assert.doesNotMatch(guide, /approves the spec and the ticket breakdown/);
  assert.doesNotMatch(read('roles/planner.md'), /approval comment/);
  for (const path of ['skills/to-spec/SKILL.md', 'skills/to-tickets/SKILL.md', 'skills/grilling/SKILL.md'])
    assert.doesNotMatch(read(path), /approval-owner comment/, path);
});

test('the usage guide names the seven positions, the labels and the table', () => {
  for (const key of POSITIONS) assert.ok(guide.includes(`\`${key}\``), `docs/factory.md does not name ${key}`);
  for (const label of ['has-human-implementer', 'has-human-release']) assert.ok(guide.includes(`\`${label}\``), `docs/factory.md does not name ${label}`);
  for (const label of ['human-assigned', 'manual-merge']) assert.ok(!guide.includes(`\`${label}\``), `docs/factory.md still names ${label}`);
  assert.match(guide, /routes\/table\.json/);
  assert.match(guide, /`just route`, `just promote`, `just close` and `just audit`/);
  assert.doesNotMatch(guide, /four-row|four rows/);
  assert.match(guide, /`skills\/code-review\/`/);
  for (const mode of ['autonomous', 'human']) assert.ok(guide.toLowerCase().includes(mode), `docs/factory.md has no ${mode} mode`);
});

// The guide is what a human and a new repository read, and the trigger recipe is operator
// state, so both are pinned with the routes. A guide that still describes main-only delivery,
// a modes table that loses the two-merge cost, or an unfiltered trigger is the failure class
// this matrix exists to catch.
function guideViolations({ guide: text, apply }) {
  const violations = [];
  for (const [term, pattern] of [
    ['the integration branch', /integration branch/],
    ['the fork at the spec sha', /forks the integration branch[^.]*from its\s+parent container's branch, `main` only at the root, at the spec sha/],
    ['the spec PR base', /targets (it|that branch|the integration branch)/],
    ['the delivery base', /`Kind: delivery`/],
    ['the iteration unit', /iterations plus its closing pair/],
    ['the iterations ledger', /`## Iterations` section[^.]*ledger/],
    ['the release child', /release child/],
    ['integration branch cleanup', /Planner deletes the integration branch when it accepts/],
    ['one squash', /one squash/],
    ['integration branch scratch', /integration branch is scratch/],
    ['branch-scoped done', /branch-scoped `done`/],
    ['main-scoped epic acceptance', /`main`-scoped/],
    ['the two-merge has-human-release', /two human merges/],
    ['release order', /### Release order/],
    ['the cancelled-epic sweep', /cancelled-epic sweep/],
    ['the blocker carrier', /`--blocked-by <dependency-epic>`/],
    ['the stage wait', /`via: stage`/],
    ['no manual intra-epic edge', /no manual intra-epic edge/],
    ['the platform floor', floorSentence()],
    ['the floor refusal', /refuses a lower version before any plan or write/],
    ['the one topology', /Every epic takes this one topology/],
    ['the one closing question', /one close-and-start question: apply the chosen labels and start stage 1/],
    ['the acts question', /which acts the human owns/],
    ['the gate predicate', /iff every child names its gate/],
    ['the container door', /`just epic` is the door for a container/],
    ['the human seat', new RegExp(`${pin('kickoff-table-role')}[\\s\\S]*${pin('kickoff-approval-owner')}`)],
    ['the kickoff record', /records the `human` seat on the epic as a readback/],
    ['the link read-back', /linked pull requests[^.]*moves?\s+only when the PR is listed/],
    ['the kickoff labels step', /kickoff[^.]*labels|labels[^.]*kickoff/i],
    ['the owned create', /stage-1\s+(spec\s+)?child[^.]*project[^.]*planned owner/],
    ['the delivering ticket key', /delivering ticket's, never the epic's/],
    ['the spec child title', /spec child's title[^.]*repeating the epic key/],
    ['the exit-rule pointer', /`skills\/code-review\/`/],
    ['the table pointer', /routes\/table\.json/],
  ]) if (!pattern.test(text)) violations.push(`docs/factory.md: no ${term}`);
  for (const term of DELETED_TOPOLOGY)
    if (text.includes(term)) violations.push('docs/factory.md: keeps the deleted topology');
  if (/status entry reassigns natively|member handler binds it/.test(text)) violations.push('docs/factory.md: restates the creation rule');
  if (/N \+ 1/.test(text)) violations.push('docs/factory.md: keeps the N + 1 arithmetic');
  if (/single ticket defaults to/.test(text)) violations.push('docs/factory.md: keeps the single-ticket default');
  for (const [term, pattern] of [
    ['integration branch unprotected', /integration branch[^.\n]*unprotected/],
    ['Automatically delete head branches', /Automatically delete head branches/],
    ['Allow auto-merge off', /Allow auto-merge/],
    ['Require branches to be up to date on main', /Require branches to be up to date[^.\n]*`main`/],
    ['the push trigger', /push: branches: \[main\]/],
    ['the pull_request trigger', /pull_request: branches: \[main\]/],
  ]) if (!pattern.test(apply)) violations.push(`docs/apply.md: no ${term}`);
  return violations;
}

test('the guide carries the integration topology and the narrowed routes', () => {
  const contract = {
    guide,
    apply: read('docs/apply.md'),
  };
  assert.deepEqual(guideViolations(contract), []);
  // A guide that still describes main-only delivery is the graph the topology replaces.
  const noTopology = { ...contract, guide: contract.guide.replace(/integration branch/g, 'branch') };
  assert.notDeepEqual(guideViolations(noTopology), []);
  // The integration topology must keep its human-merge cost: the spec and the release.
  const noTwoMergeCost = { ...contract, guide: contract.guide.replace(/[^.]*costs two human merges[^.]*\./, '') };
  assert.notDeepEqual(guideViolations(noTwoMergeCost), []);
  // A guide that drops the read-back or the one question leaves the human on the old prose.
  assert.notDeepEqual(guideViolations({ ...contract, guide: contract.guide.replace(/linked pull requests[^.]*listed\./, '') }), []);
  assert.notDeepEqual(guideViolations({ ...contract, guide: contract.guide.replace('one close-and-start question: apply the chosen labels', 'one question: apply the chosen labels') }), []);
});

// A project may bind more than one repository, so the guide names the repository beside the base
// wherever the pair is read: the publish, the promotion, the human's PR and the Implementer's.
function repositoryViolations({ guide: text, tickets }) {
  const violations = [];
  const publish = /^## The spec is a stage-1 child\n\n([\s\S]*?)\n\n## /m.exec(text)?.[1] ?? '';
  const human = /^- \*\*Human\.\*\*[\s\S]*?(?=\n- \*\*)/m.exec(text)?.[0] ?? '';
  const planner = /^- \*\*Planner\.\*\*[\s\S]*?(?=\n- \*\*)/m.exec(text)?.[0] ?? '';
  const implementer = /^- \*\*Implementer\.\*\*[\s\S]*?(?=\n- \*\*|\n\n## )/m.exec(text)?.[0] ?? '';
  const release = /^### The release child\n\n([\s\S]*?)\n\n### /m.exec(text)?.[1] ?? '';
  if (!/`Repo: <owner\/name>`[^.]*`Kind:/.test(publish))
    violations.push('docs/factory.md: the publish does not name the repository beside the kind');
  if (!/`Repo: <owner\/name>`/.test(tickets)) violations.push('to-tickets: no repository in the publish step');
  if (!/`Repo:`/.test(human)) violations.push('docs/factory.md: the human PR is not opened in the ticket repository');
  if (!/`Repo: <owner\/name>`[^.]*`Kind:/.test(planner))
    violations.push('docs/factory.md: the Planner publish does not name the repository beside the kind');
  if (!/`Repo:`/.test(implementer)) violations.push('docs/factory.md: the Implementer read does not name the repository');
  if (!/same `Repo:`/.test(release)) violations.push('docs/factory.md: the release child does not carry the same repository');
  if (!/`Repo: <owner\/name>`/.test(tickets)) violations.push('to-tickets: no repository in the publish step');
  return violations;
}

test('the repository is published beside the base and read beside it', () => {
  const contract = { guide, tickets: read('skills/to-tickets/SKILL.md') };
  assert.deepEqual(repositoryViolations(contract), []);
  // A guide that names the branch alone leaves a two-repository project to a guess.
  assert.notDeepEqual(repositoryViolations({ ...contract, guide: contract.guide.replaceAll('`Repo:', 'the repository ') }), []);
  // A Planner publish that names the branch alone contradicts the publish section.
  assert.notDeepEqual(repositoryViolations({
    ...contract,
    guide: contract.guide.replace(/^- \*\*Planner\.\*\*[\s\S]*?(?=\n- \*\*)/m, (body) => body.replaceAll('`Repo: <owner/name>` and ', '')),
  }), []);
  // A release child without the repository leaves its pull request unanchored.
  assert.notDeepEqual(repositoryViolations({
    ...contract,
    guide: contract.guide.replace(/^### The release child\n\n([\s\S]*?)\n\n### /m, (_, body) => `### The release child\n\n${body.replace('the same `Repo:` and `Kind: release`', 'the base/source branch')}\n\n### `),
  }), []);
});

// A loop epic is a container in the same Factory workflow, so its rule lives in the guide and the
// Planner's own contract while the graph stays positioned only. A guide section that loses the
// iteration boundary, a dispatch rule that widens what a container may file, or a park that drifts
// back to `blocked` is the failure this matrix catches; the seven positions are asserted rather
// than assumed, so a loop position, handler or edge added to the workflow file fails here.
const COLUMN_SNAPSHOT = [
  ['backlog', 'none', null, null, null],
  ['todo', 'none', null, null, null],
  ['in_progress', 'none', null, null, null],
  ['in_review', 'none', null, null, null],
  ['blocked', 'none', null, null, null],
  ['done', 'none', null, null, null],
  ['cancelled', 'none', null, null, null],
];

const LOOP_GUIDE = [
  ['the container', /children include a container/],
  ['the container shape', new RegExp(pin('loop-one-container'))],
  ['the acceptance exemption', /no\s+acceptance readback/],
  ['the integration-branch exemption', /no integration branch/],
  ['the release-child exemption', /no release child/],
  ['the spec-child exemption', /no spec child/],
  ['the workflow it still enters', /not exempt\s+from the workflow/],
  ['the one gate', /spec PR merge,\s+which stays the only gate/],
  ['the iteration\'s one home', /A loop epic's iteration is the guide's iteration/],
  ['the platform wake', /platform's own sub-issue wake/],
  ['nothing filed ahead', /Nothing is filed ahead/],
  ['the counter', /`Highest stage used`/],
  ['the children created started', /child epic at `in_progress`/],
  ['the backlog exception', /exception to publishing into `backlog`/],
  ['the dispatch rule', new RegExp(`${pin('loop-dispatch-repository')}[\\s\\S]*${pin('loop-dispatch-leaf-finding')}`)],
  ['the charter read', /human reads the charter/],
  ['the decision shape', /a decision is an\s+iteration whose tickets are documentation/],
  ['the park', /park is the member seat at `in_progress`/],
  ['the prose exception', /read and flipped/],
  ['the park is not blocked', /`blocked` is not the park/],
  ['the park triggers', /same theme failing twice/],
  ['the counting rule', /in-flight count by phase/],
  ['the revisit trigger', /more than five\s+open child epics/],
  ['the unmerged-spec trigger', /unmerged across two iterations/],
  ['the standing constraint', /destination may never include its graph predicate[^.]*`drill` entry/],
  ['the cascade sweep', /cancelled-epic sweep over its whole subtree once and deepest first/],
  ['the child sweep', /per-epic sweep/],
];

const LOOP_CHARTER = [
  ['the container', /container whose children include a container/],
  ['the charter template', /## Destination[\s\S]*## Standing constraints[\s\S]*## Decisions so far[\s\S]*## Not yet specified[\s\S]*## Out of scope[\s\S]*## Highest stage used/],
  ['the posture', /spec agent, release human/],
  ['the posture applied', /carries `has-human-release` and no `has-human-spec`/],
  ['the journal', /One journal comment per iteration/],
  ['the dispatch rule', /one per repository of the project/],
  ['the wake recipe', /`just wake <epic>`/],
  ['the wake reconcile', /reconciles the container's two rules/],
  ['the park release', /park release/],
  ['the heartbeat floor', /heartbeat floor/],
  ['the re-enable', /re-enables a paused or spent rule/],
  ['the wake rerun', /rerun writes nothing/],
  ['the cold start', new RegExp(`${pin('cold-start-no-move')}[\\s\\S]*${pin('cold-start-silent')}`)],
  ['the creation run', new RegExp(pin('run-starts-for-assignee'))],
  ['the park release reassigns', /reassigns the epic to the Planner before it ends/],
  ['the park', /park is the member seat at `in_progress`/],
  ['the drill lane', /planned like any other ticket/],
];

function loopViolations({ guide: text, planner, snapshot }) {
  const violations = [];
  const loop = /^## The loop epic\n\n([\s\S]*?)\n\n## /m.exec(text)?.[1] ?? '';
  if (!loop) violations.push('docs/factory.md: no loop section');
  for (const [term, pattern] of LOOP_GUIDE) if (!pattern.test(loop)) violations.push(`docs/factory.md: no ${term}`);
  if (/one level up/.test(loop)) violations.push('docs/factory.md: the sweep is stated for one level up');
  for (const [term, pattern] of LOOP_CHARTER) if (!pattern.test(planner)) violations.push(`roles/planner.md: no ${term}`);
  // The park is prose in both carriers by ADR-0035's decision — the Planner's contract and the
  // guide — so the exception clause is not a duplicate to remove; the triggers and the counter
  // are the guide's alone, and the charter names the route out.
  for (const [path, body] of [['docs/factory.md', loop], ['roles/planner.md', planner]])
    if (!/named exception/.test(body)) violations.push(`${path}: the park is not a named exception`);
  if (!/`blocked` is not the park/.test(planner)) violations.push('roles/planner.md: the route out of a park is not named');
  if (!/means to abandon the programme says so at the park/.test(planner))
    violations.push('roles/planner.md: abandonment is declared nowhere');
  if (/wakeup (?:list|update|create)|--until-assignee|--max-fires|--kind every/.test(planner))
    violations.push('roles/planner.md: types a hand wake sequence');
  if (!/a triage position, never a parking spot/.test(text)) violations.push('docs/factory.md: `blocked` stopped being triage');
  if (!/planned like any other ticket/.test(planner) || !/promoted into `in_progress` on\s+it by its planned owner/.test(planner))
    violations.push('roles/planner.md: the drill is not promoted by the table like every other ticket');
  // The old premise must not return. The column does not decide a run, and the container is not
  // born silent: either sentence coming back is the error the correction removes.
  if (/creating the child epic there starts nothing|born silent/.test(planner))
    violations.push('roles/planner.md: the old premise returns');
  // The workflow file is asserted unchanged, not merely intended.
  if (JSON.stringify(snapshot) !== JSON.stringify(COLUMN_SNAPSHOT)) violations.push('templates/workflows/factory.json: the seven positions, handlers or edges changed');
  return violations;
}

test('the loop epic is a guide section, a dispatch rule and a park that leaves the graph alone', () => {
  const contract = {
    guide,
    planner: read('roles/planner.md'),
    snapshot: workflow.steps.map(step => [step.status_key, step.handler.type, step.handler.role ?? null, step.next_status_key ?? null, step.back_status_key ?? null]),
  };
  assert.deepEqual(loopViolations(contract), []);
  // A guide section without the iteration boundary turns the loop back into a timer's job.
  assert.notDeepEqual(loopViolations({ ...contract, guide: contract.guide.replace(/A loop epic's iteration is the guide's iteration/, 'An iteration is a batch') }), []);
  // A dispatch rule that lets a container file delivery tickets is the defect it exists to name.
  assert.notDeepEqual(loopViolations({ ...contract, guide: without(contract.guide, 'loop-dispatch-leaf-finding') }), []);
  // A sweep stated for one level up is the third act with no rule.
  assert.notDeepEqual(loopViolations({ ...contract, guide: contract.guide.replace(/cancelled-epic sweep over its whole subtree once and deepest first/, 'cancelled-epic sweep one level up') }), []);
  // A park that drifts back to `blocked` starts the triage run it was meant to avoid.
  assert.notDeepEqual(loopViolations({ ...contract, guide: contract.guide.replace(/`blocked` is not the park[^.]*\./, '`blocked` parks the container.') }), []);
  assert.notDeepEqual(loopViolations({ ...contract, guide: contract.guide.replace(/a triage position, never a parking spot/, 'a parking spot') }), []);
  // The Planner cites the recipe and types no hand sequence: a flag, a command or a lost clause
  // returns the memory this stage removes.
  assert.notDeepEqual(loopViolations({ ...contract, planner: `${contract.planner} wakeup update in place.` }), []);
  assert.notDeepEqual(loopViolations({ ...contract, planner: `${contract.planner} --until-assignee agent:<planner-id> --max-fires 1000.` }), []);
  assert.notDeepEqual(loopViolations({ ...contract, planner: contract.planner.replace(/`just wake <epic>`/g, 'the recipe') }), []);
  assert.notDeepEqual(loopViolations({ ...contract, planner: contract.planner.replace(/reconciles the container's two rules/, 'mentions the rules') }), []);
  assert.notDeepEqual(loopViolations({ ...contract, planner: contract.planner.replace(/re-enables a paused or spent rule/, 'names the paused rule') }), []);
  assert.notDeepEqual(loopViolations({ ...contract, planner: contract.planner.replace(/a rerun writes nothing/g, 'a rerun is cheap') }), []);
  // Site 2's clause dates the container's silence from the end of its creation run.
  assert.notDeepEqual(loopViolations({ ...contract, planner: without(contract.planner, 'cold-start-silent') }), []);
  // The old sentence returning is what the correction removes.
  assert.notDeepEqual(loopViolations({ ...contract, planner: `${contract.planner} \`in_progress\` handles nobody, so creating the child epic there starts nothing.` }), []);
  // A park whose release is the flip alone stops the programme at the next stage close.
  assert.notDeepEqual(loopViolations({ ...contract, planner: contract.planner.replace(/reassigns the epic to the Planner before it ends/, 'runs and ends') }), []);
  // Abandonment is declared at the park and nowhere else.
  assert.notDeepEqual(loopViolations({ ...contract, planner: contract.planner.replace(/means to abandon the programme says so at the park/, 'is cancelled by the sweep') }), []);
  assert.notDeepEqual(loopViolations({ ...contract, planner: contract.planner.replace(/park release/g, 'the wake rule') }), []);
  assert.notDeepEqual(loopViolations({ ...contract, planner: contract.planner.replace(/heartbeat floor/g, 'daily rule') }), []);
  // A loop position or handler in the workflow file is the graph change this slice never makes.
  const loopColumn = [...contract.snapshot.slice(0, 2), ['loop_progress', 'agent', 'planner', null, null], ...contract.snapshot.slice(2)];
  assert.notDeepEqual(loopViolations({ ...contract, snapshot: loopColumn }), []);
  const loopHandler = contract.snapshot.map(row => row[0] === 'blocked' ? ['blocked', 'member', 'human', null, null] : row);
  assert.notDeepEqual(loopViolations({ ...contract, snapshot: loopHandler }), []);
});

// The guide and the glossary state one container shape at any depth, one pair shape with the
// in-flight case, one subtree sweep and the dispatch rule as the container's; the two-level and
// repeated-pair sentences are named nowhere.
test('the guide and the glossary state one container shape at any depth and one pair shape', () => {
  const shapes = { 'docs/factory.md': guide, 'GLOSSARY.md': read('GLOSSARY.md') };
  for (const [path, text] of Object.entries(shapes)) {
    const body = flat(text);
    for (const retired of ['repeated pair', 'one level up', "parent epic's key",
      'the release is the only child whose base is `main`', 'surface is `main`', 'from `main` at the spec sha',
      '`main`-based pull request', 'its own `main`', 'only `main` waits for a person'])
      assert.ok(!body.includes(retired), `${path}: keeps ${retired}`);
  }
  const gate = flat(guideSection('## The gate'));
  assert.match(gate, /based on the branch its container descends from/);
  assert.match(gate, /`main` only at the root/);
  assert.match(gate, /its own release's base/);
  assert.match(flat(read('GLOSSARY.md')), /only the release waits for a person/);
  const pair = flat(guideSection('## An iteration is the unit of change'));
  assert.match(pair, /filed last by the spec run of the iteration they close/);
  assert.match(pair, /while the pair is unstarted/);
  assert.match(pair, /while the pair is in flight no second iteration opens/i);
  assert.match(pair, /every work child of its own container/);
  const sweep = flat(guideSection('### The cancelled-epic sweep'));
  assert.match(sweep, /whole subtree once, deepest first/);
  const loop = flat(guideSection('## The loop epic'));
  assert.match(loop, /dispatch repository rule is the container's/);
  assert.match(loop, /nothing at the frontier or the pair reads a repository count/);
  assert.match(flat(read('GLOSSARY.md')), /root epic and a nested epic are one container shape at any depth/);
});

// Stage 14: the five briefs, the shared contract and the three skills read one container shape at
// any depth, the pair's one shape with its in-flight case, the subtree sweep and the recipes. The
// root-only base, the repeated pair and the two-level sweep are named nowhere in them.
test('the briefs and the skills read the container, the pair and the base at depth', () => {
  const carriers = {
    'roles/planner.md': read('roles/planner.md'),
    'roles/release.md': read('roles/release.md'),
    'shared/instructions.md': read('shared/instructions.md'),
    'skills/epic/SKILL.md': read('skills/epic/SKILL.md'),
    'skills/to-tickets/SKILL.md': read('skills/to-tickets/SKILL.md'),
    'skills/code-review/SKILL.md': read('skills/code-review/SKILL.md'),
  };
  const retired = ['repeated pair', 'once the pair is filed', 'one level up',
    "parent epic's key", 'the release is the only child whose base is `main`',
    'the release is the only child whose pull request targets `main`', 'surface is `main`',
    'targets `main`', 'verifies `main`', '`main`-based pull request', 'only `main` waits',
    'nothing reaches `main` unseen', 'from `main` at the spec sha', 'forked from one `main`'];
  for (const [path, text] of Object.entries(carriers)) {
    const body = flat(text);
    for (const phrase of retired) assert.ok(!body.includes(phrase), `${path}: keeps ${phrase}`);
  }
  const planner = flat(carriers['roles/planner.md']);
  assert.match(planner, /A container is one shape at any depth/);
  assert.match(planner, /whole subtree once, deepest first/);
  assert.match(planner, /while the release is unstarted/);
  assert.match(planner, /joins the epic as a ticket below the pair/);
  assert.match(planner, /while the pair is in flight no second iteration opens/);
  assert.match(planner, /`just release <ticket>`/);
  assert.match(flat(carriers['roles/release.md']), /`just release <ticket>`/);
  const shared = flat(carriers['shared/instructions.md']);
  assert.match(shared, /read the body's `Kind:` and\s+the parent's ancestry/);
  assert.match(shared, /declared in `templates\/declared\.json`/);
  const epic = flat(carriers['skills/epic/SKILL.md']);
  assert.match(epic, /same\s+container shape at any depth/);
  assert.match(epic, /cut from its parent container's branch/);
  assert.match(epic, /only a root's release lands on `main`/);
  const tickets = flat(carriers['skills/to-tickets/SKILL.md']);
  assert.match(tickets, /targets its parent container's key/);
  assert.match(tickets, /targets the branch its container descends from/);
  assert.match(tickets, /reads its container's integration branch head as the candidate tree/);
  const review = flat(carriers['skills/code-review/SKILL.md']);
  assert.match(review, /The ticket carries `Kind: release`/);
  assert.match(review, /release pull request under `has-human-release`/);
  assert.ok(!/base is `main`/.test(review));
});

// A verification is a pair of positions on seats that already exist: the `general` seat works at
// `in_progress` and the Reviewer judges at `in_review`; the class decides the row, and no part of
// the delivery contract applies because the verification opens no pull request.
function verdictViolations({ text, table }) {
  const violations = [];
  const oneLine = flat(text);
  const raw = section(text, '## The verification lane');
  if (!raw) violations.push('docs/factory.md: no verification lane section');
  const within = flat(raw);
  for (const [term, pattern] of [
    ['the work seat', /[Tt]he `general`\s+seat runs candidate verification at `in_progress`/],
    ['the review seat', /the Reviewer judges the evidence at `in_review`/],
    ['the pair rule', new RegExp(pin('verification-before-release'))],
    ['the published pair', new RegExp(pin('verification-published-like-others'))],
    ['the pair\'s publication', new RegExp(`${pin('verification-lower-pair-stage')}[\\s\\S]*${pin('verification-backlog-empty-budget')}[\\s\\S]*${pin('release-highest-last')}`)],
    ['the promotion of both', /promoted by the `promoted` row/],
    ['ADR-0041', /ADR-0041/],
    ['ADR-0054', /ADR-0054/],
    ['the candidate surface', new RegExp(pin('verification-candidate-surface'))],
    ['the candidate line', new RegExp(pin('verification-candidate-line'))],
    ['the tree identity', new RegExp(pin('verification-tree-identity'))],
    ['the rework', new RegExp(pin('verification-defect-rework'))],
    ['the requirement split', new RegExp(pin('verification-requirement-gap'))],
    ['the completion is not a PASS', new RegExp(pin('verification-not-pass'))],
    ['the deployed-surface line', /`deployed-surface: <url \| package \| none>`/],
    ['none as a checked surface', /`none` is a valid and checked surface/],
    ['the defect class', /`defect`/],
    ['the deployment class', /`deployment`/],
    ['the unverifiable class', /`unverifiable`/],
    ['the no-PR row', /`pass-nopr`/],
    ['the deployment route', new RegExp(pin('fail-row-returns-author'))],
    ['the inconclusive verdict', /`inconclusive` verdict/],
    ['the ledger', /epic body's `## Iterations` ledger/],
    ['the measurement call', /`just measure <epic>`/],
    ['the completion on a verdict', /The completion is a verdict, not a merge/],
    ['the epic acceptance', /The \*\*epic's\*\* acceptance reads the release/],
    ['the no-PR exception', /A verification opens no pull request/],
    ['the untouched shared rule', /shared `## Handoffs`/],
    ['the untouched shared rule, stated', /not edited for this lane/],
  ]) if (!pattern.test(within)) violations.push(`docs/factory.md: the verification section has no ${term}`);
  // The seat that acts and the seat that judges are named in Who moves what, each with its duty.
  const mover = (/^- \*\*General\.\*\*[\s\S]*?(?=\n- \*\*)/m.exec(text)?.[0] ?? '').replace(/\s+/g, ' ');
  if (!/Owns candidate verification at `in_progress` on the general seat/.test(mover))
    violations.push('docs/factory.md: Who moves what has no General bullet owning candidate verification');
  if (!/execute each acceptance check against the surface the spec\s+declares/.test(mover))
    violations.push('docs/factory.md: the General bullet does not name the check it runs');
  if (!/it opens no pull request/.test(mover)) violations.push('docs/factory.md: the General bullet does not state the no-PR duty');
  const reviewer = /^- \*\*Reviewer\.\*\*[\s\S]*?(?=\n- \*\*)/m.exec(text)?.[0] ?? '';
  if (!/judges the evidence comment\s+where it was recorded/.test(reviewer))
    violations.push('docs/factory.md: the Reviewer evidence read is unstated');
  if (!/the Planner's release readback after that merge is the epic's\s+acceptance/.test(oneLine)) violations.push('docs/factory.md: Live acceptance does not read the release readback');
  // A failure names its carrier: the epic body's ledger is where the next iteration is read, and
  // no position, status or second lane may take its place.
  if (!/epic body's `## Iterations` ledger/.test(oneLine))
    violations.push('docs/factory.md: the verification section names no ledger');
  // The human lane's sentence is stated where the merge is described and in the table.
  if (!oneLine.includes(pin('human-lane-goal-question')) || !oneLine.includes(pin('human-lane-not-veto')))
    violations.push('docs/factory.md: the human lane sentence is missing');
  // Both statements of the smallest epic carry the verification: the topology sentence and the
  // Live acceptance row, which a verification run reads as its expected snapshot.
  if (!oneLine.includes(pin('smallest-epic')) || !oneLine.includes(pin('smallest-epic-verification')))
    violations.push('docs/factory.md: the smallest epic ends on the release');
  // The Live acceptance row is a table, so it is read by its first cell rather than quoted: the
  // row a verification run reads must name the release and its verification.
  const smallest = text.split('\n').find(line => /^\| smallest epic \|/.test(line)) ?? '';
  if (!smallest.includes(pin('smallest-epic-verification')))
    violations.push('docs/factory.md: the Live acceptance row publishes no verification');
  for (const single of ['one delivery child and the release child', 'one delivery child and the release, all'])
    if (oneLine.includes(single)) violations.push('docs/factory.md: the release is still the final publication');
  // The row the section cites exists: a `pass` row is the gate and `pass-nopr` is the no-PR
  // completion, so the verification's complete cannot be the gate's row.
  const rows = new Map(table.routes.map(route => [route.event, route]));
  if (rows.get('pass-nopr')?.to !== 'done') violations.push('routes/table.json: pass-nopr is not the completion');
  if (rows.get('pass')?.role !== 'human') violations.push('routes/table.json: pass is not the gate');
  return violations;
}

test('a verification completes on its verdict and the class decides the route', () => {
  const table = JSON.parse(read('routes/table.json'));
  const contract = { text: guide, table };
  assert.deepEqual(verdictViolations(contract), []);
  // A guide without the no-PR exception leaves shared Handoffs contradicting the section.
  assert.notDeepEqual(verdictViolations({ ...contract, text: contract.text.replace(/A verification opens no pull request/g, 'A verification opens a pull request') }), []);
  // A guide that omits the candidate tree or the rework fails its own rule pin.
  assert.notDeepEqual(verdictViolations({ ...contract, text: without(contract.text, 'verification-candidate-surface') }), []);
  assert.notDeepEqual(verdictViolations({ ...contract, text: without(contract.text, 'verification-defect-rework') }), []);
  assert.notDeepEqual(verdictViolations({ ...contract, text: without(contract.text, 'verification-requirement-gap') }), []);
  // A deployment failure described as a defect is the code cycle the class exists to prevent.
  assert.notDeepEqual(verdictViolations({ ...contract, text: without(contract.text, 'fail-row-returns-author') }), []);
  // The completion row must be the no-PR one; the gate's row notifies the human instead.
  const swapped = { ...table, routes: table.routes.map(route => (route.event === 'pass-nopr' ? { ...route, to: 'in_review' } : route)) };
  assert.notDeepEqual(verdictViolations({ ...contract, table: swapped }), []);
  // The published set ends on the release again if the verification stops being the last child.
  assert.notDeepEqual(verdictViolations({ ...contract, text: without(contract.text, 'verification-published-like-others') }), []);
  // A failure with no requirement split leaves the defect a parked ticket.
  assert.notDeepEqual(verdictViolations({ ...contract, text: without(contract.text, 'verification-requirement-gap') }), []);
  // A pair published with the verification highest is the old order returning.
  assert.notDeepEqual(verdictViolations({ ...contract, text: without(contract.text, 'verification-lower-pair-stage') }), []);
  // Without the ledger, a failing verification is carried by nothing.
  assert.notDeepEqual(verdictViolations({ ...contract, text: contract.text.replace(/epic body's\s+`## Iterations` ledger/, 'the epic body') }), []);
  // A General bullet that loses its duty is the position with no reader's instruction.
  assert.notDeepEqual(verdictViolations({ ...contract, text: contract.text.replaceAll(/execute each acceptance\s+check against the surface the spec\s+declares/g, 'run the checks') }), []);
  assert.notDeepEqual(verdictViolations({ ...contract, text: contract.text.replaceAll('it opens no pull request.', 'it opens a pull request.') }), []);
  // A smallest epic published without its verification is the two-child set ADR-0041 retires.
  assert.notDeepEqual(verdictViolations({
    ...contract,
    text: without(contract.text, 'smallest-epic-verification'),
  }), []);
  assert.notDeepEqual(verdictViolations({
    ...contract,
    text: contract.text.replace('the verification and the release, all `backlog`', 'the release, all `backlog`'),
  }), []);
  // A supersession that names only the Planner's reading leaves the earlier topology ADRs live.
  const adr = read('docs/adr/0041-every-release-is-followed-by-a-verification.md');
  assert.match(adr, /Supersedes:[\s\S]*0009-release-the-spec-as-one-squash\.md/);
  assert.match(adr, /Supersedes:[\s\S]*0016-every-grilled-slice-takes-the-integration-topology\.md/);
});

const LIVE_ROW_SCENARIOS = {
  'candidate PASS': /PASS permits the release/,
  'candidate defect': /rework delivery child and a fresh verification in the same iteration with no spec child/,
  'tree-mismatch refusal': /one named line per unmet precondition/,
  'post-merge readback': /merge sha's tree equal to the verified tree/,
  'host candidate pin separation': /built\/tagged and tested in an isolated sandbox/,
};

function liveRowViolations(live) {
  const rows = Object.fromEntries(live.split('\n').filter(line => /^\|/.test(line) && !/^\|\s*(?:Scenario|-)/.test(line))
    .map(line => {
      const cells = line.split('|').slice(1, -1).map(cell => cell.trim());
      return [cells[0], cells];
    }));
  const violations = [];
  for (const [scenario, pattern] of Object.entries(LIVE_ROW_SCENARIOS)) {
    if (!rows[scenario]) violations.push(`docs/factory.md: no live acceptance row ${scenario}`);
    else if (!pattern.test(rows[scenario][2])) violations.push(`docs/factory.md: the ${scenario} row has no expected evidence`);
  }
  return violations;
}

test('the guide live acceptance table carries the candidate-before-release rows', () => {
  const live = guide.slice(guide.indexOf('## Live acceptance'), guide.indexOf('## The platform floor'));
  assert.deepEqual(liveRowViolations(live), []);
  // The negative: a deleted row and a hollowed evidence cell each fail their own scenario.
  assert.deepEqual(liveRowViolations(live.replace(/^\| candidate PASS \|.*\n/m, '')), [
    'docs/factory.md: no live acceptance row candidate PASS',
  ]);
  assert.deepEqual(liveRowViolations(live.replace(/^\| candidate defect \|[^\n]*$/m, '| candidate defect | shape | nothing |')), [
    'docs/factory.md: the candidate defect row has no expected evidence',
  ]);
});

// The host lane is two positions on the seats that already exist, and it is act-only: the
// deliverable is an applied host state and its evidence, the review judges the recorded block and
// never re-runs the act, and the verdict — not a merge — is the completion. Its vocabulary is its
// own, and no part of it enters the human gate.
function hostViolations({ text }) {
  const violations = [];
  const section = /^## The host lane\n\n([\s\S]*?)\n\n## /m.exec(text)?.[1] ?? '';
  if (!section) violations.push('docs/factory.md: no host lane section');
  const stated = section.replace(/\s+/g, ' ');
  for (const [term, pattern] of [
    ['the work seat', /`general` at `in_progress` for the act/],
    ['the review seat', /the Reviewer at `in_review` for the verdict/],
    ['the act-only rule', new RegExp(pin('host-act-state-evidence'))],
    ['the no-PR rule', /opens no pull request/],
    ['the evidence block', /the commands run and what each returned, the host identity/],
    ['the state read', /the state read before and after, and the timestamp/],
    ['the one evidence shape', /the same block the verification lane writes and later reads/],
    ['the independent verdict', new RegExp(pin('host-judges-block'))],
    ['the pass route', new RegExp(pin('host-pass-route'))],
    ['the fail route', new RegExp(pin('host-fail-route'))],
    ['the unreachable route', /`unreachable` takes `stuck` with `hold-reason` `host-unreachable`/],
    ['the own vocabulary', /a verdict vocabulary is a route table/],
    ['ADR-0044', /ADR-0044/],
    ['the default pin untouched before merge', new RegExp(pin('host-candidate-default-pin'))],
    ['the candidate built and tagged', new RegExp(pin('host-candidate-built-tagged'))],
    ['the candidate isolated', new RegExp(pin('host-candidate-default-untouched'))],
    ['the installed digest read back', new RegExp(pin('host-candidate-installed-readback'))],
    ['the rollback target', new RegExp(pin('host-candidate-rollback-target'))],
  ]) if (!pattern.test(stated)) violations.push(`docs/factory.md: the host lane has no ${term}`);
  // The lane's own words are the old three, and the verification's classes never enter it.
  const own = stated.replace(/The verification's `defect[\s\S]*?does not have\./, '');
  for (const cls of ['`defect`', '`deployment`', '`unverifiable`'])
    if (own.includes(cls)) violations.push(`docs/factory.md: the host lane borrows ${cls}`);
  return violations;
}

test('the host lane is act-only and its verdict is the completion', () => {
  const contract = { text: guide };
  assert.deepEqual(hostViolations(contract), []);
  // A host review that waits at the human gate has invented a pull request to merge.
  assert.notDeepEqual(hostViolations({ ...contract, text: without(contract.text, 'host-pass-route') }), []);
  // A borrowed `deployment` class opens the fix cycle this lane does not have.
  assert.notDeepEqual(hostViolations({ ...contract, text: contract.text.replace(/The verification's `defect \| deployment \| unverifiable` is not reused/, 'The `deployment` class is reused') }), []);
  // A guide that loses the three words leaves both routes unstated.
  assert.notDeepEqual(hostViolations({ ...contract, text: contract.text.replace(/`unreachable` takes `stuck` with `hold-reason` `host-unreachable`/, 'an unreachable host parks the ticket') }), []);
  // A host candidate protocol that drops the untouched default pin or the rollback fails its pin.
  assert.notDeepEqual(hostViolations({ ...contract, text: without(contract.text, 'host-candidate-default-pin') }), []);
  assert.notDeepEqual(hostViolations({ ...contract, text: without(contract.text, 'host-candidate-rollback-target') }), []);
  assert.notDeepEqual(hostViolations({ ...contract, text: contract.text.replace(/^## The host lane\n\n([\s\S]*?)\n\n## /m, '') }), []);
});

// The slicing skills carry the two declarations that make the goal a budget: the spec template
// writes the non-goals and the design, and the publisher reads both before it slices.
function slicingSkillViolations({ spec, tickets }) {
  const violations = [];
  const template = /<spec-template>([\s\S]*?)<\/spec-template>/.exec(spec)?.[1] ?? '';
  if (!/^## Non-goals$/m.test(template)) violations.push('to-spec: the template has no Non-goals section');
  if (!/^## Design$/m.test(template)) violations.push('to-spec: the template has no Design section');
  if (template.indexOf('## Non-goals') < template.indexOf('## Solution')) violations.push('to-spec: Non-goals is before Solution');
  if (template.indexOf('## Design') < template.indexOf('## Non-goals')) violations.push('to-spec: Design is before Non-goals');
  if (!/`## Design: none — single ticket, <n> files`/.test(template)) violations.push('to-spec: no one-line design escape');
  if (!/deliberately does not do/.test(template)) violations.push('to-spec: the non-goal section restates nothing');
  if (!/deletion test/.test(template)) violations.push('to-spec: the design section names no seam test');
  // The two sections' content is the template's; the process names them instead of restating it.
  if (!/`## Non-goals` and `## Design` sections filled/.test(spec)) violations.push('to-spec: the process does not name the two sections');
  if (!/Read the spec's `## Design` and `## Non-goals` before slicing/.test(tickets)) violations.push('to-tickets: the design and non-goals are not read');
  if (!/partition the\nspec's declared budget/.test(tickets)) violations.push('to-tickets: the children do not partition the budget');
  if (!/never a reason to widen one ticket/.test(tickets)) violations.push('to-tickets: a non-goal does not stop a widening');
  if (!/published like any other/.test(tickets) || !/the same `promoted` row/.test(tickets))
    violations.push('to-tickets: the verification child has no promotion');
  if (!/its\s+budget is\s+empty/.test(tickets)) violations.push('to-tickets: the verification child has no empty budget');
  if (!/its kind is `verification`[\s\S]{0,140}opens no pull request[\s\S]{0,80}integration branch head[\s\S]{0,40}candidate tree/.test(tickets)) violations.push('to-tickets: the verification surface is not its container\'s integration branch candidate tree');
  return violations;
}

test('the two slicing skills carry the design, the non-goals and the verification child', () => {
  const contract = { spec: read('skills/to-spec/SKILL.md'), tickets: read('skills/to-tickets/SKILL.md') };
  assert.deepEqual(slicingSkillViolations(contract), []);
  // A template without the escape makes every one-ticket slice pay for a design essay.
  assert.notDeepEqual(slicingSkillViolations({ ...contract, spec: contract.spec.replaceAll('`## Design: none — single ticket, <n> files`', 'a design') }), []);
  // A publisher that reads the solution instead of the design and the non-goals slices the prose.
  assert.notDeepEqual(slicingSkillViolations({ ...contract, tickets: contract.tickets.replace("Read the spec's `## Design` and `## Non-goals` before slicing.", 'Slice the spec.') }), []);
  // A verification child with a full budget is a delivery child wearing another name.
  assert.notDeepEqual(slicingSkillViolations({ ...contract, tickets: contract.tickets.replace(/its\s+budget is\s+empty/, 'its budget is the slice') }), []);
  assert.notDeepEqual(slicingSkillViolations({ ...contract, spec: contract.spec.replace(/^## Design$/m, '') }), []);
});

test('the role briefs and the guide cite the table and recipes with bounded pins and mutations', () => {
  const files = ['roles/general.md', 'roles/implementer.md', 'roles/planner.md',
    'roles/release.md', 'roles/reviewer.md'];
  const pins = PINS.filter(entry => files.includes(entry.file));
  for (const key of ['planner-kickoff-recipe', 'planner-kickoff-one-row', 'planner-kickoff-container-quiet',
    'planner-kickoff-no-claimed', 'planner-todo-recovery', 'planner-guard-recipe',
    'planner-close-kind-keyed', 'implementer-prose-before-delivered', 'reviewer-merge-comment-first',
    'reviewer-prose-before-position', 'general-prose-before-position', 'release-prose-first'])
    assert.ok(pins.some(entry => entry.key === key), `no pin named ${key} in the role carriers`);
  assert.deepEqual(pinViolations(pins), []);
  for (const entry of pins) {
    const carriers = { [entry.file]: mutated(entry.file, entry) };
    assert.equal(pinViolations([entry], carriers).length, 1, `${entry.key}: the pin holds without its phrase`);
  }
  // The Planner cites every recipe of the routing contract: route, promote, close, guard and kickoff.
  const planner = read('roles/planner.md');
  for (const call of ['`just route', '`just promote', '`just close', '`just guard', '`just kickoff'])
    assert.ok(planner.includes(call), `roles/planner.md does not cite ${call}`);
  // The briefs that instruct a handoff before the row carry the prose-before-position order and the
  // recipe input that writes it.
  for (const file of ['roles/implementer.md', 'roles/reviewer.md', 'roles/general.md', 'roles/release.md']) {
    const text = read(file);
    assert.match(text, /handoff prose/i, `${file}: no handoff prose rule`);
    assert.match(text, /prose-file/, `${file}: no prose-file input`);
  }
});
