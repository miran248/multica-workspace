import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT, ROLES, resolve, syntheticBinding } from '../scripts/config.js';
import { floorSentence } from './support/platform.js';

// The workflow is the contract; the usage guide is what a human and an agent read. These
// tests pin the graph, the promotion table and the exit rule together, so a column that
// changes behaviour cannot leave the documentation describing the old one.
const resolved = resolve(syntheticBinding(), ROOT);
const workflow = resolved.shared.workflows.factory;
const steps = new Map(workflow.steps.map(step => [step.status_key, step]));
const TERMINAL = new Set(['done', 'cancelled']);
const ICONS = new Set(['dotted', 'circle', 'half', 'three_quarters', 'check', 'slash', 'cross']);
const REVIEWS = ['spec_review', 'agent_review', 'human_review', 'release_review'];
const WORK = ['spec_progress', 'agent_progress', 'human_progress', 'release_progress'];
// The review columns with no pull request to read: a verdict is their completion, so neither is a
// pull-request review and neither declares `awaiting_merge`.
const VERDICTS = ['verify_review', 'host_review'];
const PRESENTED = ['epic_progress', 'spec_progress', 'spec_review', 'agent_progress', 'human_progress', 'release_progress', 'host_progress', 'agent_review', 'human_review', 'release_review', 'host_review', 'awaiting_merge', 'verify_progress', 'verify_review'];
const COLUMNS = ['backlog', 'todo', 'epic_progress', 'spec_progress', 'spec_review', 'agent_progress', 'human_progress', 'release_progress', 'host_progress', 'agent_review', 'human_review', 'release_review', 'host_review', 'awaiting_merge', 'verify_progress', 'verify_review', 'blocked', 'done', 'cancelled'];
const LABELS = /has-human-release|has-human-implementer|manual-merge|human-assigned/;
const PREFIXED_HEAD = ['spec', '/<epic>'].join('');
const PREFIXED_PREFIX = ['spec', '/*'].join('');
const BARRIER = ['--until', '-children', '-done'].join('');
const CANCELLED_CONDITION = ['--until', '-status', ' cancelled'].join('');
// The deleted branchless topology lives only in the record that supersedes it. Build the
// needles from parts so this suite never reintroduces the strings it forbids.
const DELETED_TOPOLOGY = [['direct', 'to', 'main'].join('-'), ['integration: ', 'none'].join('')];
const guide = readFileSync(join(ROOT, 'docs/factory.md'), 'utf8');
const read = path => readFileSync(join(ROOT, path), 'utf8');

// The only edges the graph declares. Everything else the instructions carry is checked here
// as a route table: the target must be a real column, and the column must name it.
const ROUTES = {
  spec_progress: ['spec_review', 'blocked'],
  spec_review: ['spec_progress', 'awaiting_merge'],
  agent_progress: ['agent_review', 'blocked', 'spec_progress'],
  human_progress: ['human_review', 'blocked', 'spec_progress'],
  release_progress: ['release_review', 'blocked'],
  host_progress: ['host_review', 'blocked', 'spec_progress'],
  agent_review: ['agent_progress', 'awaiting_merge'],
  human_review: ['human_progress', 'awaiting_merge', 'spec_review'],
  release_review: ['release_progress', 'awaiting_merge'],
  host_review: ['host_progress', 'blocked', 'done'],
  awaiting_merge: ['spec_progress', 'agent_progress', 'human_progress', 'release_progress'],
  verify_progress: ['verify_review', 'blocked'],
  verify_review: ['verify_progress', 'done', 'host_progress'],
  // `blocked` names no column: the lane it triages back to is the one the ticket's timeline
  // records, and an enumeration here is the copy each new lane makes wrong.
  blocked: [],
};

test('the graph resolves nineteen columns, each with a legal edge and a seat', () => {
  assert.deepEqual([...steps.keys()], COLUMNS);
  for (const step of workflow.steps) {
    const key = step.status_key;
    const type = step.handler.type;
    if (type === 'agent') assert.ok(ROLES.includes(step.handler.role), `${key}: unknown agent role`);
    if (type === 'member') assert.equal(step.handler.role, 'human', `${key}: member handler must be the human`);
    if (type !== 'none') assert.ok(step.instructions?.trim(), `${key}: handled column has no instructions`);
    for (const target of [step.next_status_key, step.back_status_key]) {
      if (!target) continue;
      assert.notEqual(target, key, `${key}: edge points at itself`);
      assert.ok(steps.has(target), `${key}: unknown edge ${target}`);
    }
    if (TERMINAL.has(key)) {
      assert.equal(type, 'none', `${key}: terminal column must not hand off`);
      assert.equal(step.next_status_key ?? null, null, `${key}: terminal column must not advance`);
    } else if (type !== 'none') {
      // `blocked` is the one handled column whose target is read from the ticket rather than
      // fixed: a named column here would be the enumeration this lane deleted.
      if (key === 'blocked') assert.match(step.instructions, /returns to the lane its timeline records/);
      else assert.ok(
        workflow.steps.some(item => item.status_key !== key && step.instructions.includes(item.status_key)),
        `${key}: instructions do not name where the ticket moves`);
    }
  }
  assert.equal(steps.get('epic_progress').handler.type, 'none');
  // The platform clears instructions on a handler-less step, so a declared one can never be
  // read back and the sync can never converge. The state rule lives in the guide and the
  // Planner contract instead.
  assert.ok(!steps.get('epic_progress').instructions);
  assert.equal(steps.get('human_progress').handler.role, 'human');
  assert.equal(steps.get('awaiting_merge').handler.role, 'human');
  assert.equal(steps.get('release_progress').handler.type, 'agent');
  assert.equal(steps.get('release_progress').handler.role, 'release');
  assert.equal(steps.get('release_review').handler.role, 'reviewer');
  for (const key of steps.keys()) assert.doesNotMatch(key, /_gate$/, `${key}: a gate lane is not a state`);
});

test('the work columns carry their own name and the built-ins stay in Default', () => {
  // The Factory declares its own twins, so neither built-in work key survives among its steps.
  for (const builtin of ['in_progress', 'in_review']) assert.ok(!steps.has(builtin), `the Factory still declares ${builtin}`);
  // The catalogue binds one workflow and declares no steps for Default, which must keep
  // accepting every status a project hands it (ADR-0017).
  assert.deepEqual(Object.keys(resolved.shared.workflows), ['factory'], 'the catalogue declares the Factory and leaves Default to the platform');
  // A live carrier that still promotes, renders or names a built-in key is a ticket the sync
  // will move onto a column the prose no longer describes. The ledger is the one carrier that
  // names both keys, because a `map` event is their pair.
  for (const path of ['roles/planner.md', 'skills/to-tickets/SKILL.md', 'docs/factory.md', 'GLOSSARY.md'])
    assert.doesNotMatch(read(path), /\bin_(?:progress|review)\b/, `${path} still names a built-in work key`);
});

test('each pull-request review column declares awaiting_merge as its next and its own back status', () => {
  assert.deepEqual(REVIEWS.map(key => [key, steps.get(key).next_status_key, steps.get(key).back_status_key]), [
    ['spec_review', 'awaiting_merge', 'spec_progress'],
    ['agent_review', 'awaiting_merge', 'agent_progress'],
    ['human_review', 'awaiting_merge', 'human_progress'],
    ['release_review', 'awaiting_merge', 'release_progress']]);
  assert.equal(steps.get('agent_progress').next_status_key, 'agent_review');
  assert.equal(steps.get('human_progress').next_status_key, 'human_review');
  assert.equal(steps.get('release_progress').next_status_key, 'release_review');
  // The completion rule closes a merged ticket: a manual advance or a wrong send-back would close
  // it without one, so the human gate declares no edge at all.
  assert.equal(steps.get('awaiting_merge').next_status_key ?? null, null);
  assert.equal(steps.get('awaiting_merge').back_status_key ?? null, null);
});

test('every custom status declares a known icon and a hex colour', () => {
  for (const step of workflow.steps.filter(item => item.new_status)) {
    assert.ok(ICONS.has(step.new_status.icon), `${step.status_key}: unknown icon ${step.new_status.icon}`);
    assert.match(step.new_status.color, /^#[0-9a-f]{6}$/i, `${step.status_key}: invalid colour`);
    assert.ok(['unstarted', 'started', 'done', 'cancelled'].includes(step.new_status.category), `${step.status_key}: invalid category`);
  }
  for (const key of PRESENTED) assert.ok(steps.get(key)?.new_status, `${key} does not declare its presentation`);
  assert.deepEqual(workflow.steps.filter(step => step.new_status).map(step => step.status_key), PRESENTED);
});

test('entering a column reassigns the ticket to the seat that handles it', () => {
  const enter = (issue, key) => {
    const step = steps.get(key);
    assert.ok(step, `unknown column ${key}`);
    if (step.handler.type === 'agent') issue.assignee = step.handler.role;
    if (step.handler.type === 'member') issue.assignee = 'human';
    issue.status = key;
  };
  const walk = path => {
    const issue = { status: 'todo', assignee: 'planner' };
    for (const key of path) enter(issue, key);
    return issue;
  };

  const autonomous = walk(['agent_progress', 'agent_review', 'done']);
  assert.equal(autonomous.assignee, 'reviewer');

  const manualMerge = walk(['agent_progress', 'agent_review', 'awaiting_merge']);
  assert.equal(manualMerge.status, 'awaiting_merge');
  assert.equal(manualMerge.assignee, 'human');

  const humanOnly = walk(['human_progress', 'human_review', 'done']);
  assert.equal(humanOnly.status, 'done');
  assert.equal(humanOnly.assignee, 'reviewer');

  const humanMerge = walk(['human_progress', 'human_review', 'awaiting_merge']);
  assert.equal(humanMerge.status, 'awaiting_merge');
  assert.equal(humanMerge.assignee, 'human');

  const release = walk(['release_progress', 'release_review', 'done']);
  assert.equal(release.assignee, 'reviewer');

  const releaseMerge = walk(['release_progress', 'release_review', 'awaiting_merge']);
  assert.equal(releaseMerge.status, 'awaiting_merge');
  assert.equal(releaseMerge.assignee, 'human');

  // A verification completes on its verdict, not on a merge, and ends with the Reviewer.
  const verification = walk(['verify_progress', 'verify_review', 'done']);
  assert.equal(verification.status, 'done');
  assert.equal(verification.assignee, 'reviewer');

  const specApproval = walk(['spec_progress', 'spec_review', 'awaiting_merge']);
  assert.equal(specApproval.status, 'awaiting_merge');
  assert.equal(specApproval.assignee, 'human');

  // A host act completes on its verdict, not on a merge: the lane ends on the Reviewer and is
  // never routed into the human gate, because it has no pull request to merge.
  const host = walk(['host_progress', 'host_review', 'done']);
  assert.equal(host.status, 'done');
  assert.equal(host.assignee, 'reviewer');
});

test('the route table resolves: every named target is a column and every column names its targets', () => {
  for (const [key, targets] of Object.entries(ROUTES)) {
    const text = steps.get(key)?.instructions ?? '';
    for (const target of targets) assert.ok(text.includes(target), `${key} does not route ${target}`);
  }
  for (const step of workflow.steps) {
    if (!step.instructions) continue;
    for (const [, mentioned] of step.instructions.matchAll(/\b(backlog|todo|epic_progress|spec_progress|spec_review|agent_progress|human_progress|release_progress|host_progress|agent_review|human_review|release_review|host_review|awaiting_merge|verify_progress|verify_review|blocked|done|cancelled)\b/g))
      assert.ok(steps.has(mentioned), `${step.status_key} names unknown status ${mentioned}`);
  }
  const merge = steps.get('awaiting_merge').instructions;
  assert.match(merge, /is the human gate rather than one lane's/);
  assert.match(merge, /completion rule makes the merge the completion/);
  assert.match(merge, /approves the spec, its proposed breakdown and the published children/);
  assert.doesNotMatch(merge, /move (it|this ticket) to done/);
  assert.doesNotMatch(merge, /[Mm]erge completes (this|the) ticket/);
  // The timeline is the only triage route: a lane list beside it is the copy this column dropped.
  assert.match(steps.get('blocked').instructions, /timeline records/);
  assert.doesNotMatch(steps.get('blocked').instructions, /[a-z]+_(progress|review)/);
  assert.doesNotMatch(steps.get('blocked').instructions, /Blocked by/);
});

test('the exit rule lives once and the promotion table lives once', () => {
  const review = read('skills/code-review/SKILL.md');
  const rule = /## The exit rule\n\n([\s\S]*?)\n\n## /.exec(review)?.[1] ?? '';
  assert.match(rule, /gh pr view .*--json baseRefName/);
  assert.match(rule, /multica issue get <parent> --output json/);
  assert.match(rule, /has-human-release/);
  assert.equal([...rule.matchAll(/^- /gm)].length, 4);

  const planner = read('roles/planner.md');
  const rows = planner.split('\n').filter(line => /^\|/.test(line)).filter(line => !/^\|[- |]+$/.test(line)).slice(1);
  assert.deepEqual(rows, [
    '| any | spec child | `spec_progress` |',
    '| neither or `has-human-release` | delivery | `agent_progress` |',
    '| `has-human-implementer` | delivery | `human_progress` |',
    '| `general` | delivery | `host_progress` |',
    '| any | release | `release_progress` |',
  ]);
  assert.match(planner, /has-human-release/);
  assert.match(planner, /has-human-implementer/);
  assert.doesNotMatch(planner, /production/i);
  assert.match(read('roles/release.md'), /production:/);

  // No column instruction restates the exit rule or names an epic label. The one exception is the
  // human gate, which names the condition it serves and then cites the rule that reads it.
  for (const step of workflow.steps) {
    if (step.status_key === 'awaiting_merge') continue;
    assert.doesNotMatch(step.instructions ?? '', LABELS, `${step.status_key} names a label`);
  }
  assert.match(steps.get('awaiting_merge').instructions, /`main`-based pull request lands here under `has-human-release`/);
  // The reviewer points at the rule instead of naming a column exit.
  assert.doesNotMatch(read('roles/reviewer.md'), /awaiting_merge/);
  assert.match(read('roles/reviewer.md'), /exit rule/);
  // Outside the Planner's table and code-review's rule, no role names the labels.
  for (const role of ['general', 'implementer', 'reviewer', 'release']) assert.doesNotMatch(read(`roles/${role}.md`), LABELS, `${role} names a label`);
  assert.doesNotMatch(read('shared/instructions.md'), LABELS);
  assert.match(read('skills/code-review/SKILL.md'), /has-human-release/);
});

// One completion rule, one carrier: `code-review` states it once, every review column and the human
// gate cite it, and no column restates a clause. The exit rule and the completion rule answer
// different questions — who merges, and what closes a ticket — so each keeps its own section and
// neither gains the other's sentence.
const COMPLETION_CLAUSES = [
  ['the merge', /A merge completes the ticket\./],
  ['the gate', /`awaiting_merge` when the human must merge/],
  ['the spec approval', /`spec_review` in every mode/],
  ['the main-based pull request', /a `main`-based pull request under `has-human-release`/],
  ['the no-PR class', /`done` when there is no pull request to merge/],
  ['the citation duty', /A review column cites this rule and restates none of it\./],
];
const RESTATED = [/merge completes (this|the) ticket/i, /there is no pull request to merge/, /when the human must merge/];

function completionViolations({ codeReview, columns, guide: text, glossary }) {
  const violations = [];
  const section = /## The completion rule\n\n([\s\S]*?)\n\n## /.exec(codeReview)?.[1] ?? '';
  if (!section) violations.push('code-review: no completion rule section');
  for (const [term, clause] of COMPLETION_CLAUSES)
    if (!clause.test(section.replace(/\s+/g, ' '))) violations.push(`code-review: the rule has no ${term}`);
  if ((codeReview.match(/## The completion rule\n/g) ?? []).length !== 1) violations.push('code-review: the rule is stated twice');
  for (const key of [...REVIEWS, ...VERDICTS, 'awaiting_merge'])
    if (!/completion rule/.test(columns[key] ?? '')) violations.push(`${key}: does not cite the completion rule`);
  for (const [key, body] of Object.entries(columns))
    for (const restated of RESTATED)
      if (restated.test(body)) violations.push(`${key}: restates the completion rule`);
  // The guide's human passage and the glossary's human-lane entry read the rule, they do not copy it.
  const human = /^- \*\*Human\.\*\*([\s\S]*?)(?=\n- \*\*)/m.exec(text)?.[1] ?? '';
  if (!/completion rule/.test(human)) violations.push('docs/factory.md: the human passage does not cite the completion rule');
  if (/merge completes the ticket/.test(human)) violations.push('docs/factory.md: the human passage restates the completion rule');
  const lane = /\*\*human lane\*\* — ([\s\S]*?)\n\n/.exec(glossary)?.[1] ?? '';
  if (!/human gate/.test(lane)) violations.push('GLOSSARY.md: the human lane is not the gate');
  if (!/completion rule/.test(lane)) violations.push('GLOSSARY.md: the human lane does not cite the completion rule');
  return violations;
}

test('one completion rule, cited by every review column and restated by none', () => {
  const contract = {
    codeReview: read('skills/code-review/SKILL.md'),
    columns: Object.fromEntries(workflow.steps.map(step => [step.status_key, step.instructions ?? ''])),
    guide,
    glossary: read('GLOSSARY.md'),
  };
  assert.deepEqual(completionViolations(contract), []);
  // The exit rule still answers only who merges: its four bullets, and none of the new sentences.
  const exit = /## The exit rule\n\n([\s\S]*?)\n\n## /.exec(contract.codeReview)?.[1] ?? '';
  assert.equal([...exit.matchAll(/^- /gm)].length, 4);
  assert.doesNotMatch(exit, /merge completes the ticket/);
  // A second copy in a column is the defect: the rule has one carrier and the columns cite it.
  for (const key of [...REVIEWS, ...VERDICTS]) {
    const copy = `${contract.columns[key]} A merge completes this ticket, so do not move it.`;
    assert.notDeepEqual(completionViolations({ ...contract, columns: { ...contract.columns, [key]: copy } }), [], `${key}: a restated clause is not caught`);
    const uncited = contract.columns[key].replace('completion rule', 'exit rule');
    assert.notDeepEqual(completionViolations({ ...contract, columns: { ...contract.columns, [key]: uncited } }), [], `${key}: a missing citation is not caught`);
  }
  // A rule that loses a clause, or gains a second copy, is the failure the pin is for.
  assert.notDeepEqual(completionViolations({ ...contract, codeReview: contract.codeReview.replace(/`done` when there is no pull request\s+to merge/, 'closing it by hand') }), []);
  assert.notDeepEqual(completionViolations({ ...contract, codeReview: `${contract.codeReview}\n## The completion rule\n\nA merge completes the ticket.\n` }), []);
  // The guide and the glossary cite; a merge sentence put back in either is the copy this removes.
  assert.notDeepEqual(completionViolations({ ...contract, guide: contract.guide.replace(/`code-review`'s completion rule makes the merge the completion/, 'the merge is the completion') }), []);
  assert.notDeepEqual(completionViolations({ ...contract, guide: contract.guide.replace(/`code-review`'s completion rule makes the merge the completion/, '`code-review`\'s completion rule applies, since the merge completes the ticket') }), []);
  assert.notDeepEqual(completionViolations({ ...contract, glossary: contract.glossary.replace(/not the lane's own column but the human gate/, 'the human merge column') }), []);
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
  assert.match(planner, /wakeup list/);
  assert.match(planner, /wakeup update/);
  assert.match(planner, /release readback/);
  assert.match(planner, /cancelled sweep/);
  assert.doesNotMatch(planner, /--until-children-done/);
  // The platform's stage wake is the promotion; no barrier and no closing condition is armed.
  const step = steps.get('spec_progress').instructions;
  assert.match(step, /release readback/);
  assert.match(step, /cancelled sweep/);
  assert.doesNotMatch(step, /--until-children-done/);
  assert.doesNotMatch(step, /--until-status cancelled/);
  assert.doesNotMatch(step, /gh pr list --base main/);
});

test('the guide carries the blocker model once and no retired sweep section', () => {
  assert.doesNotMatch(guide, /### The stale sweep/);
  assert.doesNotMatch(guide, /two or more hours/);
  const section = /^## One integration branch per spec\n\n([\s\S]*?)\n\n```text/m.exec(guide)?.[1] ?? '';
  assert.match(section, /`--blocked-by <dependency-epic>`/);
  assert.match(section, /`via: stage`/);
  assert.match(section, /no manual intra-epic edge/);
  assert.match(section, /release squash is on `main`/);
  assert.match(section, /parks the\n?ticket in `blocked`/);
});

test('no skill or glossary carries a gate twin or the deleted promotion lanes', () => {
  const tickets = read('skills/to-tickets/SKILL.md');
  assert.match(tickets, /the promotion table in `roles\/planner\.md`/);
  // A host ticket is promoted by the table's planned-owner row, not by a label.
  assert.match(tickets, /a host ticket published to the `general` seat is promoted into `host_progress` by the same table/);
  assert.doesNotMatch(tickets, /four-row/);
  assert.doesNotMatch(tickets, /_gate|gate lane/);
  assert.doesNotMatch(tickets, /`in_progress` for agent work/);
  // The never-create list names the declared column, not the built-in the rename retired.
  assert.match(tickets, /Never create a child `todo`, `agent_progress`/);
  assert.doesNotMatch(tickets, /merge the current `main` in, resolve, run the full suite/);
  assert.match(tickets, /release procedure lives once in `roles\/release\.md`/);
  const glossary = read('GLOSSARY.md');
  assert.doesNotMatch(glossary, /_gate|gate lane/);
  assert.doesNotMatch(glossary, /seven reviewer-handled|column count/);
  for (const term of ['release_progress', 'release_review', 'awaiting_merge', 'exit rule'])
    assert.ok(glossary.includes(term), `GLOSSARY.md does not describe ${term}`);
  assert.match(glossary, /has-human-release/);
});

test('the glossary reads the verification as the final-stage child', () => {
  const glossary = read('GLOSSARY.md');
  assert.match(glossary, /\*\*ticket kind\*\* — delivery, release or verification,/);
  assert.match(glossary, /the release ticket is the child of the\s+stage before the final one/);
  assert.match(glossary, /the verification ticket is the final-stage child/);
  assert.match(glossary, /\*\*release child\*\* — the child of a published slice's release stage/);
  assert.match(glossary, /\*\*slice release\*\* — the release child and the one squash/);
  assert.doesNotMatch(glossary, /final-stage child is the\s+release ticket/);
  assert.doesNotMatch(glossary, /the final-stage child of a published slice/);
  assert.doesNotMatch(glossary, /\*\*slice release\*\* — the final-stage child/);
});

test('the glossary reads the human gate and the verdict completion', () => {
  const glossary = read('GLOSSARY.md');
  const lane = /\*\*human lane\*\* — ([\s\S]*?)\n\n/.exec(glossary)?.[1] ?? '';
  assert.match(lane, /not the lane's own column but the human gate/);
  assert.match(lane, /a spec\s+approval always lands there/);
  assert.match(lane, /a verdict review's verdict/);
  assert.match(lane, /`code-review`'s completion rule/);
  assert.doesNotMatch(lane, /Every pull-request review declares/);
});

test('the linked PR is the handoff and the move or merge comes last', () => {
  for (const key of WORK) {
    assert.match(steps.get(key).instructions, /linked (spec )?PR is the handoff/, `${key} does not hand off the PR`);
    assert.match(steps.get(key).instructions, /last action/, `${key} does not move last`);
  }
  assert.match(steps.get('spec_review').instructions, /post the PASS at the exact head[^.]*then move/);
  for (const key of REVIEWS) {
    assert.match(steps.get(key).instructions, /awaiting_merge/, `${key} does not declare awaiting_merge`);
  }
  for (const key of ['agent_review', 'human_review', 'release_review']) {
    assert.match(steps.get(key).instructions, /exit rule and the completion rule in `code-review`/, `${key} does not point at the rule`);
    assert.match(steps.get(key).instructions, new RegExp(`back to ${steps.get(key).back_status_key}`), `${key} does not name its back status`);
  }
  const handoff = read('shared/instructions.md');
  assert.match(handoff, /^## Handoffs$/m);
  assert.match(handoff, /Linked PR is the handoff/);
  assert.match(handoff, /empty body not a finding/);
  assert.doesNotMatch(handoff, /comment is the handoff/i);
});

test('no column enables auto-merge; a PASS is the merge', () => {
  for (const step of workflow.steps) {
    const text = step.instructions ?? '';
    assert.doesNotMatch(text, /gh pr merge --auto|[Aa]rm auto-merge/, `${step.status_key} arms auto-merge`);
  }
  for (const key of [...REVIEWS, 'awaiting_merge'])
    assert.match(steps.get(key).instructions, /[Nn]ever (merge or )?enable auto-merge/, `${key} does not forbid auto-merge`);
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

test('only a merge moves a ticket: no column handles a close', () => {
  // The platform writes nothing on a close and no wakeup observes one, so an instruction that
  // reacts to it would be a convention with no event behind it. A close is ambiguous too:
  // rejected, superseded, rebased and cancelled PRs close identically.
  for (const step of workflow.steps) {
    const text = step.instructions ?? '';
    assert.doesNotMatch(text, /closed (pull request|PR)|withdrawal|Closing the pull request/i, `${step.status_key} handles a close`);
  }
  // A review still needs something to review; that is an entry precondition, not a close handler.
  for (const key of REVIEWS) {
    const text = steps.get(key).instructions;
    assert.match(text, /not open/, `${key} does not check for an open PR`);
    assert.match(text, new RegExp(`back to ${steps.get(key).back_status_key}`), `${key} does not name its back status`);
  }
  assert.match(guide, /A close is not a workflow event/);
  assert.doesNotMatch(guide, /Close is a withdrawal/);
  assert.match(guide, /A review needs an open PR/);
  const adr = read('docs/adr/0005-the-merged-spec-pr-is-the-approval.md');
  assert.match(adr, /A close is not a workflow event/);
  assert.doesNotMatch(adr, /A close without merge is a withdrawal/);
});

test('the spec PR carries the breakdown its merge approves', () => {
  for (const key of ['spec_progress', 'spec_review'])
    assert.match(steps.get(key).instructions, /proposed breakdown/, `${key} does not name the breakdown`);
  assert.match(guide, /proposed breakdown/);
  assert.match(read('roles/planner.md'), /proposed breakdown/);
  for (const path of ['skills/to-spec/SKILL.md', 'skills/to-tickets/SKILL.md'])
    assert.match(read(path), /Proposed breakdown|proposed breakdown/, path);
});

test('the slice is published in the spec run, before stage 1 closes', () => {
  const planner = read('roles/planner.md');
  assert.match(planner, /Slice in the spec run/);
  assert.match(planner, /stage wake promotes/);
  const tickets = read('skills/to-tickets/SKILL.md');
  assert.match(tickets, /before the spec PR leaves `spec_progress`/);
  assert.match(tickets, /--status backlog/);
  assert.match(tickets, /never the spec child/);
  assert.doesNotMatch(tickets, /After the spec child is done/);
  assert.doesNotMatch(tickets, /only the frontier is `todo`/);
  const step = steps.get('spec_progress').instructions;
  assert.match(step, /Publish the whole slice/);
  assert.match(step, /create no child after the merge/);
  assert.match(step, /existing children reconciled in place/);
  assert.match(guide, /Publishing before the child closes/);
  assert.match(guide, /No child is created after the merge/);
  const adr = read('docs/adr/0007-publish-the-slice-in-the-spec-run.md');
  assert.match(adr, /One barrier wake per epic/);
});

// One topology: the spec run forks and records the epic's key as the integration branch, heads
// the spec PR with the spec child's key, and publishes every child with its planned owner. A
// prefixed head, a children-done barrier, a spec/* query or a restated force-push rule is a failure.
function specRunViolations({ planner, step, tickets, specSkill, codeReview }) {
  const violations = [];
  if (!/This spec's integration branch is the one it records/.test(step))
    violations.push('spec_progress: no ticket-id integration branch fork');
  if (!/forked from `main` at the spec sha/.test(step)) violations.push('spec_progress: no fork from main');
  if (!/heads the spec child's key/.test(step)) violations.push('spec_progress: the PR head is not the spec child key');
  if (!/targets that branch, never `main`/.test(step)) violations.push('spec_progress: the spec PR may target main');
  if (!/records \(`integration: <epic>`\)/.test(step)) violations.push('spec_progress: no integration record');
  if (!/added commit/.test(step)) violations.push('spec_progress: a rework is not additive');
  if (/force-with-lease|never `--force`|--mirror/.test(step)) violations.push('spec_progress: restates the rewrite flags');
  if (!/shared `## Delivery`/.test(step)) violations.push('spec_progress: does not defer the rewrite rule to shared Delivery');
  if (!/planned owner/.test(step)) violations.push('spec_progress: the set has no planned owner');
  if (!/`Branch: <epic>`/.test(step)) violations.push('spec_progress: no ticket-id Branch line');
  if (!/`Repo: <owner\/name>`/.test(step)) violations.push('spec_progress: no repository beside the base');
  if (!/release child/.test(step)) violations.push('spec_progress: no release child');
  if (!/verification child that follows it last, in the final stage/.test(step))
    violations.push('spec_progress: the verification child is not the final publication');
  if (!/release readback/.test(step)) violations.push('spec_progress: no release readback');
  if (!/cancelled sweep/.test(step)) violations.push('spec_progress: no cancelled sweep');
  if (step.includes(BARRIER)) violations.push('spec_progress: arms a children-done barrier');
  if (step.includes(CANCELLED_CONDITION)) violations.push('spec_progress: arms a closing condition');
  if (step.includes('gh pr list --base main')) violations.push('spec_progress: queries main heads');
  if (step.includes(PREFIXED_HEAD)) violations.push('spec_progress: a prefixed head remains');
  for (const term of DELETED_TOPOLOGY) if (step.includes(term)) violations.push('spec_progress: reintroduces the deleted topology');
  // The Planner contract carries the three branch roles, the route and the promotion boundary.
  for (const term of ['branches:', 'Slice in the spec run', 'stage wake promotes', 'wakeup list', 'wakeup update', 'release readback', 'cancelled sweep'])
    if (!planner.includes(term)) violations.push(`roles/planner.md: no ${term}`);
  for (const term of ['integration', 'spec PR', 'release PR'])
    if (!planner.includes(term)) violations.push(`roles/planner.md: no ${term} branch role`);
  if (planner.includes(BARRIER)) violations.push('roles/planner.md: arms a children-done barrier');
  if (planner.includes('gh pr list --base main')) violations.push('roles/planner.md: queries main heads');
  if (planner.includes(PREFIXED_HEAD)) violations.push('roles/planner.md: a prefixed head remains');
  if (!/final child is release/.test(planner)) violations.push('roles/planner.md: no release-kind read');
  // The publisher writes the integration branch and every planned owner; the release writes main.
  const body = /<issue-template>([\s\S]*?)<\/issue-template>/.exec(tickets)?.[1] ?? '';
  if (!/^Branch: <epic-key>/m.test(body)) violations.push('to-tickets: no ticket-id Branch line in the template');
  if (!/^Repo: <owner\/name>/m.test(body)) violations.push('to-tickets: no repository line in the template');
  if (!/above `Branch:`/.test(body)) violations.push('to-tickets: the repository is not above the base');
  if (!/always present/.test(body)) violations.push('to-tickets: the Branch line is conditional');
  if (!/release child writes `Branch: main`/.test(body)) violations.push('to-tickets: the release child base is not main');
  if (!/same `Repo:`/.test(body)) violations.push('to-tickets: the release child repository is not the epic\'s');
  if (!/`Repo: <owner\/name>`/.test(tickets)) violations.push('to-tickets: the publish step does not write the repository');
  if (!/its body writes `Branch: main`/.test(tickets)) violations.push('to-tickets: the release body base is not main');
  if (!/release child's line is `main`/.test(codeReview)) violations.push('code-review: the release child base is not main');
  if (!/planned owner/.test(tickets)) violations.push('to-tickets: no planned owner');
  if (!/no child is unassigned/.test(tickets)) violations.push('to-tickets: a child may be unassigned');
  if (!/verification child that follows it is the final publication/.test(tickets))
    violations.push('to-tickets: the verification child is not the final publication');
  if (!/created last, in `backlog`, in the final stage, with an empty budget and `Branch: main`/.test(tickets))
    violations.push('to-tickets: the verification child is not last, backlog, final stage, empty and main');
  for (const clause of ['release procedure', 'release branch', 'included children', '`Touch:` union', 'Create no child after the merge that approves its set'])
    if (!tickets.includes(clause)) violations.push(`to-tickets: missing ${clause}`);
  for (const term of DELETED_TOPOLOGY) if (tickets.includes(term)) violations.push('to-tickets: reintroduces the deleted topology');
  if (tickets.includes(PREFIXED_HEAD)) violations.push('to-tickets: a prefixed head remains');
  if (!tickets.includes('release branch `<release-key>` → `main`')) violations.push('to-tickets: the release head is not the release key');
  // The spec skill records and targets the integration branch, never main.
  if (!/records `integration: <epic-key>`/.test(specSkill)) violations.push('to-spec: no integration record');
  if (!/forks that integration branch from `main` at the spec sha/.test(specSkill)) violations.push('to-spec: no fork from main');
  if (!/targets its approval PR at `<epic-key>`, never `main`/.test(specSkill)) violations.push('to-spec: the approval PR may target main');
  // The smallest epic is the publisher's rule; the spec skill routes to it instead of keeping a
  // third copy of the child set beside `to-tickets` and the guide.
  if (!/smallest epic `to-tickets` defines/.test(specSkill)) violations.push('to-spec: the smallest epic is not routed to the publisher');
  if (/one delivery child, the release and its verification child, published by `to-tickets`/.test(specSkill))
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
    step: steps.get('spec_progress').instructions,
    tickets: read('skills/to-tickets/SKILL.md'),
    specSkill: read('skills/to-spec/SKILL.md'),
    codeReview: read('skills/code-review/SKILL.md'),
  };
  assert.deepEqual(specRunViolations(contract), []);
  // The failures the matrix exists to catch: a spec PR on main, a body with no base, a
  // prefixed head, a barrier, a main query, a restated lease and an ownerless child.
  const mainOnly = { ...contract, step: contract.step.replace(/This spec's integration branch is the one it records/, 'targets the spec PR at `main`') };
  assert.notDeepEqual(specRunViolations(mainOnly), []);
  const noBase = { ...contract, tickets: contract.tickets.replace(/^Branch: <epic-key>.*$/m, '') };
  assert.notDeepEqual(specRunViolations(noBase), []);
  // A ticket body with no repository leaves a two-repository project to a guess.
  const noRepo = { ...contract, tickets: contract.tickets.replace(/^Repo: <owner\/name>.*$/m, '') };
  assert.notDeepEqual(specRunViolations(noRepo), []);
  // A publish step without the repository never writes the line the body must carry.
  const silentStep = { ...contract, step: contract.step.replace(/`Repo: <owner\/name>`/g, 'its repository') };
  assert.notDeepEqual(specRunViolations(silentStep), []);
  const noFork = { ...contract, step: contract.step.replace('forked from `main` at the spec sha', 'created later') };
  assert.notDeepEqual(specRunViolations(noFork), []);
  const barrier = { ...contract, step: `${contract.step} ${BARRIER}` };
  assert.notDeepEqual(specRunViolations(barrier), []);
  const query = { ...contract, step: `${contract.step} gh pr list --base main` };
  assert.notDeepEqual(specRunViolations(query), []);
  const prefixed = { ...contract, specSkill: `${contract.specSkill} A ${PREFIXED_HEAD} head.` };
  assert.notDeepEqual(specRunViolations(prefixed), []);
  const lease = { ...contract, step: `${contract.step} git push --force-with-lease=<remote-ref>:<expected-sha>` };
  assert.notDeepEqual(specRunViolations(lease), []);
  // A spec skill that restates the smallest epic's child set is the third copy the trim removes;
  // the two-child regression itself stays pinned where the set is published and verified.
  const restated = {
    ...contract,
    specSkill: `${contract.specSkill} A single-ticket breakdown is the smallest epic: one delivery child, the release and its verification child, published by \`to-tickets\`.`,
  };
  assert.notDeepEqual(specRunViolations(restated), []);
  const unassigned = { ...contract, tickets: contract.tickets.replace(/no child is unassigned/g, 'the human lane may be unassigned') };
  assert.notDeepEqual(specRunViolations(unassigned), []);
  const wrongBase = { ...contract, codeReview: contract.codeReview.replace("release child's line is `main`", "release child's line is the integration branch") };
  assert.notDeepEqual(specRunViolations(wrongBase), []);
});

// The spec lane carries the change window and the freeze latch: the step instruction states
// the in-place rework and the new-epic consequence, the review fails a second open spec PR or
// a post-freeze revision, and the Planner contract names the route without a second copy.
const SPEC_LANE = ['reslice window', 'revision PR', 'fresh PASS', 'freeze', 'new epic', 'superseded'];

function changeWindowViolations({ step, review, planner }) {
  const violations = [];
  for (const term of [...SPEC_LANE, 'started status'])
    if (!new RegExp(term, 'i').test(step)) violations.push(`spec_progress: no ${term}`);
  // The flags and the fetch live once in shared Delivery; the column carries the route only.
  if (/force-with-lease|never `--force`|--mirror/.test(step)) violations.push('spec_progress: restates the rewrite flags');
  if (!/rewrite follows shared `## Delivery`/.test(step)) violations.push('spec_progress: the rewrite rule is not in shared Delivery');
  if (!/no second spec (PR|pull request) is open/i.test(step)) violations.push('spec_progress: a second spec PR may be open');
  if (!/superseded and cited/.test(step)) violations.push('spec_progress: the superseded acceptance is not cited');
  if (!/create no child after the merge that approves its set/.test(step))
    violations.push('spec_progress: the child-set cut is not the approval merge');
  if (/once the spec PR opens/.test(step)) violations.push('spec_progress: a child is still forbidden once the spec PR opens');
  for (const term of ['second open spec', 'after the freeze', 'FAIL'])
    if (!review.includes(term)) violations.push(`spec_review: no ${term}`);
  for (const term of SPEC_LANE)
    if (!new RegExp(term, 'i').test(planner)) violations.push(`roles/planner.md: no ${term}`);
  if (!/branches: epic integration/.test(planner)) violations.push('roles/planner.md: the integration branch is not the epic key');
  // The new epic is the route after the freeze, not part of the in-window sequence.
  if (!/freeze; else new epic, superseded/.test(planner)) violations.push('roles/planner.md: the new epic is not conditional');
  return violations;
}

test('the spec lane names the reslice window, the freeze latch and the new-epic consequence', () => {
  const contract = {
    step: steps.get('spec_progress').instructions,
    review: steps.get('spec_review').instructions,
    planner: read('roles/planner.md'),
  };
  assert.deepEqual(changeWindowViolations(contract), []);
  // A spec run without the window amends an approved set in the new-epic territory.
  assert.notDeepEqual(changeWindowViolations({ ...contract, step: contract.step.replace(/reslice window/g, 'rework') }), []);
  // A review that passes a second open spec PR leaves two live handoffs.
  assert.notDeepEqual(changeWindowViolations({ ...contract, review: contract.review.replace('A second open spec pull request', 'A pull request') }), []);
  // A Planner contract without the freeze arms the old open-ended slice.
  assert.notDeepEqual(changeWindowViolations({ ...contract, planner: contract.planner.replace(/freeze/g, 'boundary') }), []);
  // Dropping `else` folds the new epic back into the in-window sequence ADR-0019 forbids.
  assert.notDeepEqual(changeWindowViolations({ ...contract, planner: contract.planner.replace('freeze; else new epic', 'freeze; new epic') }), []);
  // A bare `integration` loses the qualifier shared and the guide define as the epic's key.
  assert.notDeepEqual(changeWindowViolations({ ...contract, planner: contract.planner.replace('branches: epic integration', 'branches: integration') }), []);
});

// One kickoff: the packet closes on one question, the Planner creates the epic and its stage-1
// child, applies the labels and records the human seat before the move, and the guide reads the
// same route once. A kickoff that starts nothing, or creates without an owner, is the defect.
function kickoffViolations({ grilling, planner, step, guide }) {
  const violations = [];
  if (!/one close-and-start question: apply the chosen labels and start stage 1/.test(grilling))
    violations.push('grilling: the packet has no close-and-start question');
  if (!/invoked explicitly and never tied to grilling/.test(grilling))
    violations.push('grilling: wayfinder is not the explicit-invocation method');
  if (/wayfinder map, not a factory shape/.test(grilling)) violations.push('grilling: a non-empty frontier selects a wayfinder map');
  if (!/Create epic, stage-1 child in `backlog` \(project, planned owner\)/.test(planner))
    violations.push('roles/planner.md: the kickoff does not create in backlog with the project and the planned owner');
  if (!/record `human` readback/.test(planner))
    violations.push('roles/planner.md: the seat is not recorded as a readback');
  if (!/apply labels[^.]*move to `epic_progress`, child to `spec_progress`/.test(planner))
    violations.push('roles/planner.md: the labels and the epic move are not before the child move');
  if (!/- Create epic, stage-1 child .*child to `spec_progress`\.$/m.test(planner))
    violations.push('roles/planner.md: the move is not the kickoff last action');
  if (!/`done` at acceptance/.test(planner)) violations.push('roles/planner.md: the epic never reaches done');
  if (!/kickoff[^.]*labels[^.]*before this move/i.test(step)) violations.push('spec_progress: the kickoff labels are not applied before the move');
  const kickoff = /^## The kickoff labels step\n\n([\s\S]*?)\n\n## /m.exec(guide)?.[1] ?? '';
  if (!/one close-and-start question: apply the chosen mode labels and start\s+stage 1/.test(kickoff))
    violations.push('docs/factory.md: the kickoff has no close-and-start question');
  if (!/human seat the project's workflow binds to the\s+`human`\s+role from the live handler/.test(kickoff))
    violations.push('docs/factory.md: the kickoff names no human seat');
  if (!/creates\s+the epic in `backlog` and the stage-1 spec child with the project\s+and the planned owner/.test(kickoff))
    violations.push('docs/factory.md: the kickoff creates without an owner');
  if (!/records the `human` seat on the epic as a readback/.test(kickoff)) violations.push('docs/factory.md: the kickoff records no seat readback');
  const mover = /^- \*\*Planner\.\*\*[\s\S]*?(?=\n- \*\*)/m.exec(guide)?.[0] ?? '';
  if (!/Create the epic in `backlog` and the stage-1 spec child/.test(mover))
    violations.push('docs/factory.md: the Planner section creates nothing');
  if (!/record the one `human` seat from the live handler on the epic as a\s+readback/.test(mover))
    violations.push('docs/factory.md: the Planner section records no seat readback');
  return violations;
}

test('the grilling packet ends on one question and the kickoff creates, labels and moves', () => {
  const contract = {
    grilling: read('skills/grilling/SKILL.md'),
    planner: read('roles/planner.md'),
    step: steps.get('spec_progress').instructions,
    guide,
  };
  assert.deepEqual(kickoffViolations(contract), []);
  assert.match(contract.grilling, /Every grilling produces an epic with its stage-1 spec child/);
  // The smallest epic's child set is the publisher's, so grilling routes to it; the stale
  // two-child variant it used to carry is the copy this slice removes.
  assert.match(contract.grilling, /the smallest epic is the one `to-tickets` publishes/);
  assert.doesNotMatch(contract.grilling, /one delivery child and the release\b/);
  assert.match(contract.grilling, /opens in `backlog`/);
  assert.doesNotMatch(contract.grilling, /opens in `todo`/);
  assert.doesNotMatch(contract.grilling, /\*\*Shape\*\*/);
  assert.doesNotMatch(contract.planner, new RegExp(DELETED_TOPOLOGY[0]));
  assert.doesNotMatch(contract.step, new RegExp(DELETED_TOPOLOGY[0]));
  // A labels-only packet never starts the factory.
  assert.notDeepEqual(kickoffViolations({
    ...contract,
    grilling: contract.grilling.replace('one close-and-start question: apply the chosen labels and start stage 1', 'The packet ends on the labels question.'),
  }), []);
  // A kickoff that creates without an owner is the hole the create rule closes.
  assert.notDeepEqual(kickoffViolations({
    ...contract,
    guide: contract.guide.replace('with the project and the planned owner, ', ''),
  }), []);
  assert.notDeepEqual(kickoffViolations({ ...contract, planner: contract.planner.replace('(project, planned owner)', '') }), []);
  // An unconditional or unplaced seat can be fabricated or recorded off the epic.
  assert.notDeepEqual(kickoffViolations({ ...contract, planner: contract.planner.replace('`human` readback', 'the human seat') }), []);
  assert.notDeepEqual(kickoffViolations({ ...contract, planner: contract.planner.replace('`human` readback', 'a human seat') }), []);
  // An epic whose contract stops at epic_progress never reaches done on acceptance.
  assert.notDeepEqual(kickoffViolations({ ...contract, planner: contract.planner.replace('`done` at acceptance', '') }), []);
  // A reintroduced wayfinder-map sentence selects a container the user never asked for.
  assert.notDeepEqual(kickoffViolations({
    ...contract,
    grilling: `${contract.grilling} A non-empty frontier is a wayfinder map, not a factory shape.`,
  }), []);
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
    assert.doesNotMatch(text, /human-lane child may be unassigned|only unassigned child|human lane is unassigned/, `${path} leaves the human lane unassigned`);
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

// The delivery contract lives once in shared; the columns carry only their own route and the
// review columns point at the one exit rule. A column that restates the base or the label
// read, or a reviewer that names a column exit, is the failure this matrix catches.
function deliveryViolations({ shared, implementer, reviewer, inProgress, humanProgress, inReview, humanReview, releaseReview, awaitingMerge, codeReview }) {
  const violations = [];
  if (!/`Branch:`/.test(shared)) violations.push('shared: no body-derived branch');
  if (!/absen[ct]e? means `main`/.test(shared)) violations.push('shared: main is not the default base');
  if (!/Base: the ticket's `Branch:`/.test(shared)) violations.push('shared: the PR is not targeted at the base');
  if (!/[Mm]erge the base in before review/.test(shared)) violations.push('shared: the base is not merged before review');
  if (!/`## Touch`/.test(shared)) violations.push('shared: does not keep to Touch:');
  for (const [name, text] of [['roles/implementer.md', implementer], ['roles/reviewer.md', reviewer]])
    for (const phrase of ['`Branch:`', '`## Touch`', 'Conventional Commits', 'squash'])
      if (text.includes(phrase)) violations.push(`${name}: repeats the delivery contract: ${phrase}`);
  for (const [name, text] of [['agent_progress', inProgress], ['human_progress', humanProgress]]) {
    if (/`Branch:`/.test(text)) violations.push(`${name}: restates the base rule`);
    if (/`## Touch`|`Touch:`/.test(text)) violations.push(`${name}: restates the scope rule`);
    if (/[Mm]erge the base/.test(text)) violations.push(`${name}: restates the base-merge rule`);
  }
  for (const [name, text, back] of [
    ['agent_review', inReview, 'agent_progress'],
    ['human_review', humanReview, 'human_progress'],
    ['release_review', releaseReview, 'release_progress'],
  ]) {
    if (!/exit rule and the completion rule in `code-review`/.test(text)) violations.push(`${name}: does not point at the rules`);
    if (!/awaiting_merge/.test(text)) violations.push(`${name}: no awaiting_merge route`);
    if (!new RegExp(`back to ${back}`).test(text)) violations.push(`${name}: no back status ${back}`);
    if (LABELS.test(text)) violations.push(`${name}: names an epic label`);
  }
  if (!/human gate rather than one lane's/.test(awaitingMerge)) violations.push('awaiting_merge: is not described as the gate');
  if (!/completion rule makes the merge the completion/.test(awaitingMerge)) violations.push('awaiting_merge: does not cite the completion rule');
  if (!/exit rule/.test(reviewer)) violations.push('roles/reviewer.md: does not point at the exit rule');
  if (/awaiting_merge/.test(reviewer)) violations.push('roles/reviewer.md: names a column exit');
  if (!/gh pr view .*--json baseRefName/.test(codeReview)) violations.push('code-review: no base lookup');
  if (!/multica issue get <parent> --output json/.test(codeReview)) violations.push('code-review: no label lookup');
  if (!/has-human-release/.test(codeReview)) violations.push('code-review: no label read');
  if (!/## The completion rule/.test(codeReview)) violations.push('code-review: no completion rule');
  return violations;
}

test('the delivery contract, the base and the label read each have one home', () => {
  const contract = {
    shared: read('shared/instructions.md'),
    implementer: read('roles/implementer.md'),
    reviewer: read('roles/reviewer.md'),
    inProgress: steps.get('agent_progress').instructions,
    humanProgress: steps.get('human_progress').instructions,
    inReview: steps.get('agent_review').instructions,
    humanReview: steps.get('human_review').instructions,
    releaseReview: steps.get('release_review').instructions,
    awaitingMerge: steps.get('awaiting_merge').instructions,
    codeReview: read('skills/code-review/SKILL.md'),
  };
  assert.deepEqual(deliveryViolations(contract), []);
  // A work column that repeats the shared base rule is the duplication the contract removes.
  const restated = { ...contract, inProgress: `${contract.inProgress} Read \`Branch:\` under \`## Parent\`.` };
  assert.notDeepEqual(deliveryViolations(restated), []);
  // A reviewer that names a column exit instead of loading the rule is the second failure.
  const namesExit = { ...contract, reviewer: `${contract.reviewer} PASS moves to awaiting_merge.` };
  assert.notDeepEqual(deliveryViolations(namesExit), []);
  // A rule without its lookup commands is a remembered decision.
  const noLookup = { ...contract, codeReview: contract.codeReview.replace(/`gh pr view <pr> --json baseRefName`/, 'the base') };
  assert.notDeepEqual(deliveryViolations(noLookup), []);
  // A human column that names a label is the third copy the scan must catch: the gate names the
  // condition it serves, and `code-review`'s completion rule is what reads it.
  const labelInColumn = { ...contract, inReview: `${contract.inReview} Applies under \`has-human-release\`.` };
  assert.notDeepEqual(deliveryViolations(labelInColumn), []);
});

// The conflicts condition is one rule, found with `wakeup list` and replaced with `wakeup
// update`; the resolution contract keeps its one home in shared `## Delivery`. A re-arm with
// `wakeup create` duplicates the rule, so the suite forbids it.
const CONFLICT_HOMES = {
  '--until-pr conflicts': 'skills/code-review/SKILL.md',
  'Lockfile/disjoint hunks': 'shared/instructions.md',
  'Behind-but-clean': 'shared/instructions.md',
};

function mergeableViolations({ shared, codeReview, catalog, columns }) {
  const violations = [];
  const review = codeReview.replace(/\s+/g, ' ');
  const delivery = /^## Delivery\n([\s\S]*?)\n## /m.exec(shared)?.[1] ?? '';
  if (!/[Aa]t every review/.test(review)) violations.push('code-review: the condition is not kept at every review');
  if (!review.includes('multica issue wakeup list <ticket>')) violations.push('code-review: no wakeup list');
  if (!review.includes('multica issue wakeup update <ticket> <wakeup-id> --until-pr conflicts --mode continuous --agent-id <seat>'))
    violations.push('code-review: no wakeup update');
  if (!/replaces one rule|replace its whole configuration/.test(review)) violations.push('code-review: update does not replace');
  if (/wakeup create <ticket> --until-pr conflicts --mode continuous/.test(review)) violations.push('code-review: re-arms with wakeup create');
  if (!/survives the PASS into `awaiting_merge`/.test(review)) violations.push('code-review: no surviving condition');
  for (const seat of ['Planner for a spec PR', 'Implementer for a delivery PR', 'Release seat for a release PR'])
    if (!review.includes(seat)) violations.push(`code-review: no ${seat}`);
  for (const phrase of ['A push after a PASS', "delta `H...H'`", 'fresh PASS', 'review column that PASSed it'])
    if (!review.includes(phrase)) violations.push(`code-review: no ${phrase}`);
  for (const phrase of ['merge the base', 'resolve inside `## Touch`', 'rerun the check', 'Lockfile/disjoint hunks', 'changed meaning', 'Behind-but-clean'])
    if (!delivery.includes(phrase)) violations.push(`shared Delivery: no ${phrase}`);
  for (const [path, text] of Object.entries(catalog))
    for (const [phrase, home] of Object.entries(CONFLICT_HOMES))
      if (path !== home && text.includes(phrase)) violations.push(`${path}: second copy of ${phrase}`);
  for (const [key, text] of Object.entries(columns))
    for (const phrase of Object.keys(CONFLICT_HOMES))
      if (text.includes(phrase)) violations.push(`${key}: column restates ${phrase}`);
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
    columns: Object.fromEntries(workflow.steps.map(step => [step.status_key, step.instructions ?? ''])),
  };
  assert.deepEqual(mergeableViolations(contract), []);
  // A column that restates the condition is the second copy the contract removes.
  const armedColumn = { ...contract, columns: { ...contract.columns, agent_review: `${contract.columns.agent_review} --until-pr conflicts` } };
  assert.notDeepEqual(mergeableViolations(armedColumn), []);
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

test('the usage guide names every column, the labels and the promotion route', () => {
  for (const key of steps.keys()) assert.ok(guide.includes(`\`${key}\``), `docs/factory.md does not name ${key}`);
  for (const label of ['has-human-implementer', 'has-human-release']) assert.ok(guide.includes(`\`${label}\``), `docs/factory.md does not name ${label}`);
  for (const label of ['human-assigned', 'manual-merge']) assert.ok(!guide.includes(`\`${label}\``), `docs/factory.md still names ${label}`);
  assert.match(guide, /the promotion table in `roles\/planner\.md`/);
  assert.doesNotMatch(guide, /four-row|four rows/);
  assert.match(guide, /`skills\/code-review\/`/);
  for (const mode of ['autonomous', 'human']) assert.ok(guide.toLowerCase().includes(mode), `docs/factory.md has no ${mode} mode`);
});

// The guide is what a human and a new repository read, and the trigger recipe is operator
// state, so both are pinned with the routes. A guide that still describes main-only delivery,
// a modes table that loses the two-merge cost, or an unfiltered trigger is the failure class
// this matrix exists to catch.
function guideViolations({ guide: text, apply, workflowFile }) {
  const violations = [];
  for (const [term, pattern] of [
    ['the integration branch', /integration branch/],
    ['the fork at the spec sha', /forks? the integration branch[^.]*from `main` at the spec sha/],
    ['the spec PR base', /targets (it|that branch|the integration branch)/],
    ['the delivery base', /`Branch: <epic-key>`/],
    ['the release child', /release child/],
    ['the release head', /release child: <release-key> → main/],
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
    ['the one topology', /Every grilling produces an epic/],
    ['the one closing question', /one close-and-start question: apply the chosen mode labels and start\s+stage 1/],
    ['the human seat', /human seat the project's workflow binds to the\s+`human`\s+role from the live handler/],
    ['the kickoff record', /records the `human` seat on the epic as a readback/],
    ['the link read-back', /linked pull requests[^.]*moves?\s+only when the PR is listed/],
    ['the kickoff labels step', /kickoff[^.]*labels|labels[^.]*kickoff/i],
    ['the owned create', /stage-1\s+(spec\s+)?child[^.]*project[^.]*planned owner/],
    ['the delivering ticket key', /delivering ticket's, never the epic's/],
    ['the spec child title', /spec child's title[^.]*repeating the epic key/],
    ['the epic state', /`epic_progress`/],
    ['the release lane', /`release_progress`/],
    ['the exit-rule pointer', /`skills\/code-review\/`/],
    ['the promotion pointer', /the promotion table in `roles\/planner\.md`/],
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
  if (!/push:\s*\n\s*branches: \[main\]/.test(workflowFile)) violations.push('.github/workflows/validate.yaml: no push filter');
  if (!/pull_request:\s*\n\s*branches: \[main\]/.test(workflowFile)) violations.push('.github/workflows/validate.yaml: no pull_request filter');
  return violations;
}

test('the guide carries the integration topology and the narrowed routes', () => {
  const contract = {
    guide,
    apply: read('docs/apply.md'),
    workflowFile: read('.github/workflows/validate.yaml'),
  };
  assert.deepEqual(guideViolations(contract), []);
  // A guide that still describes main-only delivery is the graph the topology replaces.
  const noTopology = { ...contract, guide: contract.guide.replace(/integration branch/g, 'branch') };
  assert.notDeepEqual(guideViolations(noTopology), []);
  // The integration topology must keep its human-merge cost: the spec and the release.
  const noTwoMergeCost = { ...contract, guide: contract.guide.replace(/Under\s+`has-human-release`,\s*one topology costs two human merges[^.]*\./, '') };
  assert.notDeepEqual(guideViolations(noTwoMergeCost), []);
  // A guide that drops the read-back or the one question leaves the human on the old prose.
  assert.notDeepEqual(guideViolations({ ...contract, guide: contract.guide.replace(/linked pull requests[^.]*listed\./, '') }), []);
  assert.notDeepEqual(guideViolations({ ...contract, guide: contract.guide.replace('one close-and-start question: apply the chosen mode labels', 'one question: apply the chosen mode labels') }), []);
  // The reference trigger is the recipe a new repository copies.
  const unfiltered = { ...contract, workflowFile: contract.workflowFile.replace(/\n\s*branches: \[main\]/g, '') };
  assert.notDeepEqual(guideViolations(unfiltered), []);
});

// A project may bind more than one repository, so the guide names the repository beside the base
// wherever the pair is read: the publish, the promotion, the human's PR and the Implementer's.
function repositoryViolations({ guide: text, step, tickets }) {
  const violations = [];
  const publish = /^## The spec is a stage-1 child\n\n([\s\S]*?)\n\n## /m.exec(text)?.[1] ?? '';
  const promotion = /^## Promotion and the exit rule\n\n([\s\S]*?)\n\n## /m.exec(text)?.[1] ?? '';
  const human = /^- \*\*Human\.\*\*[\s\S]*?(?=\n- \*\*)/m.exec(text)?.[0] ?? '';
  const planner = /^- \*\*Planner\.\*\*[\s\S]*?(?=\n- \*\*)/m.exec(text)?.[0] ?? '';
  const implementer = /^- \*\*Implementer\.\*\*[\s\S]*?(?=\n- \*\*|\n\n## )/m.exec(text)?.[0] ?? '';
  const release = /^### The release child\n\n([\s\S]*?)\n\n### /m.exec(text)?.[1] ?? '';
  if (!/`Repo: <owner\/name>`[^.]*`Branch:/.test(publish))
    violations.push('docs/factory.md: the publish does not name the repository beside the base');
  if (!/`Repo:`/.test(promotion)) violations.push('docs/factory.md: the promotion does not hand over the repository');
  if (!/`Repo:`/.test(human)) violations.push('docs/factory.md: the human PR is not opened in the ticket repository');
  if (!/`Repo: <owner\/name>`[^.]*`Branch:/.test(planner))
    violations.push('docs/factory.md: the Planner publish does not name the repository beside the base');
  if (!/`Repo:`/.test(implementer)) violations.push('docs/factory.md: the Implementer read does not name the repository');
  if (!/same `Repo:`/.test(release)) violations.push('docs/factory.md: the release child does not carry the same repository');
  if (!/`Repo: <owner\/name>`/.test(step)) violations.push('spec_progress: no repository');
  if (!/`Repo: <owner\/name>`/.test(tickets)) violations.push('to-tickets: no repository in the publish step');
  return violations;
}

test('the repository is published beside the base and read beside it', () => {
  const contract = { guide, step: steps.get('spec_progress').instructions, tickets: read('skills/to-tickets/SKILL.md') };
  assert.deepEqual(repositoryViolations(contract), []);
  // A guide that names the branch alone leaves a two-repository project to a guess.
  assert.notDeepEqual(repositoryViolations({ ...contract, guide: contract.guide.replace(/`Repo:/g, '') }), []);
  // A promotion that hands over the branch alone loses the repository.
  assert.notDeepEqual(repositoryViolations({
    ...contract,
    guide: contract.guide.replace(/^## Promotion and the exit rule\n\n([\s\S]*?)\n\n## /m, (_, body) => `## Promotion and the exit rule\n\n${body.replace(/Promotion hands the handler[\s\S]*?never by a relation\.\n\n/, '')}\n\n## `),
  }), []);
  // A Planner publish that names the branch alone contradicts the publish section.
  assert.notDeepEqual(repositoryViolations({
    ...contract,
    guide: contract.guide.replace(/^- \*\*Planner\.\*\*[\s\S]*?(?=\n- \*\*)/m, (body) => body.replace('its `Repo: <owner/name>` and ', '')),
  }), []);
  // A release child without the repository leaves its pull request unanchored.
  assert.notDeepEqual(repositoryViolations({
    ...contract,
    guide: contract.guide.replace(/^### The release child\n\n([\s\S]*?)\n\n### /m, (_, body) => `### The release child\n\n${body.replace('the same `Repo:` and the base/source branch', 'the base/source branch')}\n\n### `),
  }), []);
});

// A loop epic is a container in the same Factory workflow, so its rule lives in the guide and the
// Planner's own contract while the graph stays untouched. A guide section that loses the
// iteration boundary, a dispatch rule that widens what a container may file, or a park that drifts
// back to `blocked` is the failure this matrix catches; the nineteen columns are asserted rather
// than assumed, so a loop status, column or handler added to the workflow file fails here.
const COLUMN_SNAPSHOT = [
  ['backlog', 'none', null, null, null],
  ['todo', 'none', null, null, null],
  ['epic_progress', 'none', null, null, null],
  ['spec_progress', 'agent', 'planner', 'spec_review', null],
  ['spec_review', 'agent', 'reviewer', 'awaiting_merge', 'spec_progress'],
  ['agent_progress', 'agent', 'implementer', 'agent_review', null],
  ['human_progress', 'member', 'human', 'human_review', null],
  ['release_progress', 'agent', 'release', 'release_review', null],
  ['host_progress', 'agent', 'general', 'host_review', null],
  ['agent_review', 'agent', 'reviewer', 'awaiting_merge', 'agent_progress'],
  ['human_review', 'agent', 'reviewer', 'awaiting_merge', 'human_progress'],
  ['release_review', 'agent', 'reviewer', 'awaiting_merge', 'release_progress'],
  ['host_review', 'agent', 'reviewer', 'done', 'host_progress'],
  ['awaiting_merge', 'member', 'human', null, null],
  ['verify_progress', 'agent', 'general', 'verify_review', null],
  ['verify_review', 'agent', 'reviewer', 'done', 'verify_progress'],
  ['blocked', 'agent', 'planner', null, null],
  ['done', 'none', null, null, null],
  ['cancelled', 'none', null, null, null],
];

const LOOP_GUIDE = [
  ['the container', /`has-loop`[^.]*container/],
  ['the acceptance exemption', /no\s+acceptance readback/],
  ['the integration-branch exemption', /no integration branch/],
  ['the release-child exemption', /no release child/],
  ['the spec-child exemption', /no spec child/],
  ['the workflow it still enters', /not exempt\s+from the workflow/],
  ['the one gate', /spec PR merge,\s+which stays the only gate/],
  ['the iteration boundary', /One iteration is one stage/],
  ['the platform wake', /platform's own sub-issue wake/],
  ['nothing filed ahead', /Nothing is filed ahead/],
  ['the counter', /`Highest stage used`/],
  ['the children created started', /child epic in `epic_progress`[\s\S]{0,120}in\s+`spec_progress`/],
  ['the backlog exception', /exception to publishing into `backlog`/],
  ['the dispatch rule', /child\s+epics, one per repository of that project, or `wayfinder:\*` decision tickets/],
  ['the crossroads', /crossroads — a stage holding one `wayfinder:\*` decision ticket/],
  ['the pairing', /`has-loop` and `wayfinder:map` together/],
  ['the park', /park is `human_progress`/],
  ['the prose exception', /instruction says \*implement\s+this ticket\*/],
  ['the park is not blocked', /`blocked` is not the park/],
  ['the park triggers', /same theme failing twice/],
  ['the counting rule', /in-flight count by phase/],
  ['the revisit trigger', /more than five\s+open child epics/],
  ['the unmerged-spec trigger', /unmerged across two iterations/],
  ['the standing constraint', /destination may never include `has-loop`[^.]*`drill` entry/],
  ['the cascade sweep', /cancelled-epic sweep one level up/],
  ['the child sweep', /per-epic sweep/],
];

const LOOP_CHARTER = [
  ['the container', /`has-loop` container/],
  ['the map template', /## Destination[\s\S]*## Standing constraints[\s\S]*## Decisions so far[\s\S]*## Not yet specified[\s\S]*## Out of scope[\s\S]*## Highest stage used/],
  ['the journal', /One journal comment per iteration/],
  ['the dispatch rule', /one per repository of the project, or `wayfinder:\*` decision tickets/],
  ['the park release', /--until-status epic_progress --mode continuous --max-fires 1000/],
  ['the park-release budget', /continuous condition defaults to twenty fires/],
  ['the heartbeat', /--kind every --every 24h/],
  ['the re-arm', /`wakeup update` in place/],
  ['the cold start', /no status move and no sub-issue wake[\s\S]{0,140}silent from the moment its creation run ends/],
  ['the creation run', /A run starts for the issue's agent assignee, not from the column/],
  ['the park release reassigns', /reassigns the epic to the Planner before it ends/],
  ['the park', /park is `human_progress`/],
  ['the drill lane', /planned like any other ticket/],
];

function loopViolations({ guide: text, planner, snapshot }) {
  const violations = [];
  const loop = /^## The loop epic\n\n([\s\S]*?)\n\n## /m.exec(text)?.[1] ?? '';
  if (!loop) violations.push('docs/factory.md: no loop section');
  for (const [term, pattern] of LOOP_GUIDE) if (!pattern.test(loop)) violations.push(`docs/factory.md: no ${term}`);
  for (const [term, pattern] of LOOP_CHARTER) if (!pattern.test(planner)) violations.push(`roles/planner.md: no ${term}`);
  // The park is prose in both carriers by ADR-0035's decision — the Planner's contract and the
  // guide — so the exception clause is not a duplicate to remove; the triggers and the counter
  // are the guide's alone, and the charter names the route out.
  for (const [path, body] of [['docs/factory.md', loop], ['roles/planner.md', planner]])
    if (!/named exception/.test(body)) violations.push(`${path}: the park is not a named exception`);
  if (!/`blocked` is not the park/.test(planner)) violations.push('roles/planner.md: the route out of a park is not named');
  if (!/means to abandon the programme says so at the park/.test(planner))
    violations.push('roles/planner.md: abandonment is declared nowhere');
  if (!/a triage column, never a parking spot/.test(text)) violations.push('docs/factory.md: `blocked` stopped being triage');
  if (!/planned like any other ticket/.test(planner) || !/promoted into `host_progress` by\s+its planned owner/.test(planner))
    violations.push('roles/planner.md: the drill is not promoted by the table like every other ticket');
  // The old premise must not return. The column does not decide a run, and the container is not
  // born silent: either sentence coming back is the error the correction removes.
  if (/creating the child epic there starts nothing|born silent/.test(planner))
    violations.push('roles/planner.md: the old premise returns');
  // The workflow file is asserted unchanged, not merely intended.
  if (JSON.stringify(snapshot) !== JSON.stringify(COLUMN_SNAPSHOT)) violations.push('templates/workflows/factory.json: the nineteen columns, handlers or edges changed');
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
  assert.notDeepEqual(loopViolations({ ...contract, guide: contract.guide.replace(/One iteration is one stage/, 'An iteration is a batch') }), []);
  // A dispatch rule that lets a container file delivery tickets is the defect it exists to name.
  assert.notDeepEqual(loopViolations({ ...contract, guide: contract.guide.replace(/child\s+epics, one per repository of that project, or `wayfinder:\*` decision tickets/, 'child epics or delivery tickets') }), []);
  // A park that drifts back to `blocked` starts the triage run it was meant to avoid.
  assert.notDeepEqual(loopViolations({ ...contract, guide: contract.guide.replace(/`blocked` is not the park[^.]*\./, '`blocked` parks the container.') }), []);
  assert.notDeepEqual(loopViolations({ ...contract, guide: contract.guide.replace(/a triage column, never a parking spot/, 'a parking spot') }), []);
  // A park release without the raised budget is the rule that pauses itself at the twentieth
  // flip, which the heartbeat's run then has to find and re-arm.
  assert.notDeepEqual(loopViolations({ ...contract, planner: contract.planner.replace(/ --max-fires 1000/g, '') }), []);
  assert.notDeepEqual(loopViolations({ ...contract, planner: contract.planner.replace(/continuous condition defaults to twenty fires/, 'the rule repeats until it stops') }), []);
  // Site 2's clause dates the container's silence from the end of its creation run: deleted, the
  // wakes paragraph reads as if the next status move dispatched the epic.
  assert.notDeepEqual(loopViolations({ ...contract, planner: contract.planner.replace(/no status move and no sub-issue wake[\s\S]{0,140}silent from the moment its creation run ends/, 'the column dispatches the epic') }), []);
  // The old sentence returning is what the correction removes, and no positive pin watches that
  // phrase any more: the case re-inserts it, so the charter's negative is what has to catch it.
  assert.notDeepEqual(loopViolations({ ...contract, planner: `${contract.planner} \`epic_progress\` handles nobody, so creating the child epic there starts nothing.` }), []);
  // A park whose release is the flip alone stops the programme at the next stage close.
  assert.notDeepEqual(loopViolations({ ...contract, planner: contract.planner.replace(/reassigns the epic to the Planner before it ends/, 'runs and ends') }), []);
  // The park's exception clause is ADR-0035's, in both carriers: deleted from the charter, the
  // glossary and the ADR would point at a copy that is not there.
  assert.notDeepEqual(loopViolations({ ...contract, planner: contract.planner.replace(/it is a named exception: that column's instruction/, 'its column instructs') }), []);
  // Abandonment is declared at the park and nowhere else: the sweep runs once the human has said so.
  assert.notDeepEqual(loopViolations({ ...contract, planner: contract.planner.replace(/means to abandon the programme says so at the park/, 'is cancelled by the sweep') }), []);
  assert.notDeepEqual(loopViolations({ ...contract, planner: contract.planner.replace(/--kind every --every 24h/, '--every day') }), []);
  // A loop status or handler in the workflow file is the graph change this slice never makes.
  const loopColumn = [...contract.snapshot.slice(0, 2), ['loop_progress', 'agent', 'planner', null, null], ...contract.snapshot.slice(2)];
  assert.notDeepEqual(loopViolations({ ...contract, snapshot: loopColumn }), []);
  const loopHandler = contract.snapshot.map(row => row[0] === 'blocked' ? ['blocked', 'member', 'human', null, null] : row);
  assert.notDeepEqual(loopViolations({ ...contract, snapshot: loopHandler }), []);
});

// A verification is a lane on the seats that already exist: a work column on the only
// unsandboxed seat, a review column whose verdict is its completion, and two classes of failure
// routed away from a code cycle. It opens no pull request, so no part of the delivery contract —
// the link, the base, the merge column — applies to it, and a handler or edge change fails here.
function verdictViolations({ progress, review, blocked, merge }) {
  const violations = [];
  if (progress.handler.type !== 'agent' || progress.handler.role !== 'general')
    violations.push('verify_progress: not an agent column on general');
  if (review.handler.type !== 'agent' || review.handler.role !== 'reviewer')
    violations.push('verify_review: not an agent column on the Reviewer');
  if (progress.next_status_key !== 'verify_review') violations.push('verify_progress: next is not verify_review');
  if (review.next_status_key !== 'done') violations.push('verify_review: next is not done');
  if (review.back_status_key !== 'verify_progress') violations.push('verify_review: back is not verify_progress');
  for (const [name, text] of [['verify_progress', progress.instructions ?? ''], ['verify_review', review.instructions ?? '']])
    if (/awaiting_merge/.test(text)) violations.push(`${name}: routes into the human merge`);
  if (!/opens no pull request/.test(progress.instructions ?? '')) violations.push('verify_progress: does not open no PR');
  if (!/evidence comment/.test(progress.instructions ?? '')) violations.push('verify_progress: the evidence is not the deliverable');
  if (!/move the ticket to verify_review/.test(progress.instructions ?? '')) violations.push('verify_progress: does not name where it moves');
  if (!/last action/.test(progress.instructions ?? '')) violations.push('verify_progress: the move is not last');
  for (const cls of ['`defect`', '`deployment`', '`unverifiable`'])
    if (!(review.instructions ?? '').includes(cls)) violations.push(`verify_review: does not name the ${cls} class`);
  if (!/no pull request and no merge/.test(review.instructions ?? '')) violations.push('verify_review: restates a merge');
  if (!/move to done is your last action/.test(review.instructions ?? '')) violations.push('verify_review: done is not the last action');
  if (!/A `deployment` class opens no code cycle: move the ticket to host_progress/.test(review.instructions ?? ''))
    violations.push('verify_review: a deployment failure opens a code cycle');
  if (!/commands the verification ran/.test(review.instructions ?? '')) violations.push('verify_review: the receipts are not read');
  if (!/never re-run the deployment/.test(review.instructions ?? '')) violations.push('verify_review: the deployment is re-run rather than judged');
  if (/Open (the|a) (verification )?pull request/.test(progress.instructions ?? '')) violations.push('verify_progress: opens a pull request');
  if (!/back to verify_progress/.test(review.instructions ?? '')) violations.push('verify_review: no route back on unjudgeable evidence');
  // The lane a triage ticket resumes in is the one its timeline records, so `blocked` names no
  // column at all — the lane the ticket came from is what the woken run reads, not a list here.
  if (/[a-z]+_(progress|review)/.test(blocked ?? '')) violations.push('blocked: the timeline route is restated as an enumeration');
  if (!/Merge what improves the codebase; a breach of the goal is a question to answer, not a veto\./.test(merge ?? ''))
    violations.push('awaiting_merge: the human lane sentence is missing');
  return violations;
}

test('a verification completes on its verdict and the class decides the route', () => {
  const contract = {
    progress: steps.get('verify_progress'),
    review: steps.get('verify_review'),
    blocked: steps.get('blocked').instructions,
    merge: steps.get('awaiting_merge').instructions,
  };
  assert.deepEqual(verdictViolations(contract), []);
  assert.deepEqual(VERDICTS, ['verify_review', 'host_review']);
  // The four PR review columns and the four PR work columns stay what they were: a verdict is
  // neither, so no shared rule can be read against a column with no link.
  assert.deepEqual(REVIEWS.map(key => steps.get(key).next_status_key), ['awaiting_merge', 'awaiting_merge', 'awaiting_merge', 'awaiting_merge']);
  assert.equal(WORK.length, 4);
  assert.equal(VERDICTS.length, 2);
  // Each declared presentation is the one the table renders.
  assert.deepEqual(['verify_progress', 'verify_review'].map(key => steps.get(key).new_status.name), ['Verify progress', 'Verify review']);
  // A handler swap is the failure the snapshot and this matrix both exist to catch.
  assert.notDeepEqual(verdictViolations({ ...contract, progress: { ...contract.progress, handler: { type: 'agent', role: 'reviewer' } } }), []);
  assert.notDeepEqual(verdictViolations({ ...contract, review: { ...contract.review, next_status_key: 'awaiting_merge' } }), []);
  // A review that re-runs the deployment instead of judging the evidence is the second failure.
  assert.notDeepEqual(verdictViolations({ ...contract, review: { ...contract.review, instructions: contract.review.instructions.replace('never re-run the deployment', 're-run the deployment') } }), []);
  // A deployment failure treated as a defect pays for a code cycle it does not need.
  assert.notDeepEqual(verdictViolations({ ...contract, review: { ...contract.review, instructions: contract.review.instructions.replace('A `deployment` class opens no code cycle: move the ticket to host_progress', 'A `deployment` class opens a code cycle') } }), []);
  // A verification work column that opens a pull request re-enters the delivery contract.
  assert.notDeepEqual(verdictViolations({ ...contract, progress: { ...contract.progress, instructions: `${contract.progress.instructions} Open the verification pull request.` } }), []);
  // A `blocked` that lists the lanes again is the copy the graph no longer has.
  assert.notDeepEqual(verdictViolations({ ...contract, blocked: 'Triage why the ticket stopped: spec work to spec_progress, a release to release_progress.' }), []);
});

// The host lane is two columns on the seats that already exist, and it is act-only: the
// deliverable is an applied host state and its evidence, the review judges the recorded block and
// never re-runs the act, and the verdict — not a merge — is the completion. Its vocabulary is its
// own, and no part of it enters the human gate.
function hostViolations({ progress, review, guide: text }) {
  const violations = [];
  const act = progress.instructions ?? '';
  const verdict = review.instructions ?? '';
  if (progress.handler.type !== 'agent' || progress.handler.role !== 'general')
    violations.push('host_progress: not an agent column on general');
  if (review.handler.type !== 'agent' || review.handler.role !== 'reviewer')
    violations.push('host_review: not an agent column on the Reviewer');
  if (progress.next_status_key !== 'host_review') violations.push('host_progress: next is not host_review');
  if (review.next_status_key !== 'done') violations.push('host_review: next is not done');
  if (review.back_status_key !== 'host_progress') violations.push('host_review: back is not host_progress');
  for (const [name, body] of [['host_progress', act], ['host_review', verdict]])
    if (/awaiting_merge/.test(body)) violations.push(`${name}: routes into the human gate`);
  // The evidence block is the five fields the verification lane already writes and reads.
  for (const [term, field] of [
    ['the commands run', /commands you ran/],
    ['their returns', /what each returned/],
    ['the host identity', /host identity/],
    ['the state before and after', /state read before and after/],
    ['the timestamp', /timestamp/]])
    if (!field.test(act)) violations.push(`host_progress: the evidence block has no ${term}`);
  if (!/opens no pull request/.test(act)) violations.push('host_progress: opens a pull request');
  if (!/evidence comment is the handoff/.test(act)) violations.push('host_progress: the evidence is not the handoff');
  if (!/move the ticket to host_review/.test(act)) violations.push('host_progress: does not name where it moves');
  if (!/last action/.test(act)) violations.push('host_progress: the move is not last');
  for (const word of ['`pass`', '`fail`', '`unreachable`'])
    if (!verdict.includes(word)) violations.push(`host_review: does not name the ${word} verdict`);
  if (!/never re-run the act/.test(verdict)) violations.push('host_review: the act is re-run rather than judged');
  if (!/move it to done/.test(verdict)) violations.push('host_review: pass is not the completion');
  if (!/move the ticket back to host_progress/.test(verdict)) violations.push('host_review: fail is not the return');
  if (!/moves to blocked/.test(verdict)) violations.push('host_review: unreachable is not parked for the Planner');
  if (!/verdict is the completion/.test(verdict)) violations.push('host_review: the verdict is not the completion');
  if (!/no pull request and no merge/.test(verdict)) violations.push('host_review: restates a merge');
  // A verdict vocabulary is a route table, so the verification's classes cannot be lent out.
  for (const cls of ['`defect`', '`deployment`', '`unverifiable`'])
    if (verdict.includes(cls)) violations.push(`host_review: borrows the verification's ${cls} class`);
  // The guide states the lane once, and it is not a second rule: the seats, the evidence block,
  // the three verdicts with their routes, the no-PR duty and the presentation.
  const section = /^## The host lane\n\n([\s\S]*?)\n\n## /m.exec(text)?.[1] ?? '';
  if (!section) violations.push('docs/factory.md: no host lane section');
  const stated = section.replace(/\s+/g, ' ');
  for (const [term, pattern] of [
    ['the work seat', /`host_progress` is handled by `general`, the only unsandboxed seat/],
    ['the review seat', /`host_review` by the Reviewer/],
    ['the act-only rule', /A host ticket's deliverable is an applied host state plus its evidence/],
    ['the no-PR rule', /opens no pull request/],
    ['the evidence block', /the commands run and what each returned, the host identity/],
    ['the state read', /the state read before and after, and the timestamp/],
    ['the one evidence shape', /the same block the verification lane writes and later reads/],
    ['the independent verdict', /judges that block where it was recorded and never re-runs the act/],
    ['the pass route', /`pass` completes the ticket to `done`/],
    ['the fail route', /`fail` returns it to `host_progress`/],
    ['the unreachable route', /`unreachable` moves it to `blocked`/],
    ['the own vocabulary', /a verdict vocabulary is a route table/],
    ['the presentation', /slate/],
    ['ADR-0044', /ADR-0044/],
  ]) if (!pattern.test(stated)) violations.push(`docs/factory.md: the host lane has no ${term}`);
  return violations;
}

test('the host lane is act-only and its verdict is the completion', () => {
  const contract = { progress: steps.get('host_progress'), review: steps.get('host_review'), guide };
  assert.deepEqual(hostViolations(contract), []);
  // Slate on both columns, half for the act and three-quarters for the verdict.
  assert.deepEqual(['host_progress', 'host_review'].map(key => [steps.get(key).new_status.icon, steps.get(key).new_status.color]),
    [['half', '#64748b'], ['three_quarters', '#64748b']]);
  // A seat swap is the failure the snapshot and this matrix both exist to catch.
  assert.notDeepEqual(hostViolations({ ...contract, progress: { ...contract.progress, handler: { type: 'agent', role: 'implementer' } } }), []);
  // A host review that waits at the human gate has invented a pull request to merge.
  assert.notDeepEqual(hostViolations({ ...contract, review: { ...contract.review, next_status_key: 'awaiting_merge' } }), []);
  // An act column that opens a pull request re-enters the delivery contract this lane has none of.
  assert.notDeepEqual(hostViolations({ ...contract, progress: { ...contract.progress, instructions: contract.progress.instructions.replace('This column opens no pull request', 'This column opens a pull request') } }), []);
  // A review that re-runs the act judges its own work.
  assert.notDeepEqual(hostViolations({ ...contract, review: { ...contract.review, instructions: contract.review.instructions.replace('never re-run the act', 're-run the act') } }), []);
  // A borrowed `deployment` class opens the fix cycle this lane does not have.
  assert.notDeepEqual(hostViolations({ ...contract, review: { ...contract.review, instructions: `${contract.review.instructions} A \`deployment\` class files a fix.` } }), []);
  // A guide that loses the three words leaves both routes unstated.
  assert.notDeepEqual(hostViolations({ ...contract, guide: contract.guide.replace(/`unreachable` moves it to `blocked`/, 'an unreachable host parks the ticket') }), []);
  assert.notDeepEqual(hostViolations({ ...contract, guide: contract.guide.replace(/^## The host lane\n\n([\s\S]*?)\n\n## /m, '') }), []);
});

// The guide states the lane once and it is not a second rule: the section carries the pairs, the
// classes and the no-PR exception, the promotion paragraph states the one kind no label selects,
// and the promotion table carries the five rows the Planner's does.
function verificationGuideViolations({ guide: text, merge }) {
  const violations = [];
  const flat = text.replace(/\s+/g, ' ');
  const section = /^## The verification lane\n\n([\s\S]*?)\n\n## /m.exec(text)?.[1] ?? '';
  if (!section) violations.push('docs/factory.md: no verification lane section');
  for (const [term, pattern] of [
    ['the work seat', /`verify_progress` is handled by `general`/],
    ['the review seat', /`verify_review` is handled by the Reviewer/],
    ['the pair rule', /A release is always followed by a verification/],
    ['the pair repetition', /the pair repeats/],
    ['the published pair', /verification child is published in the spec run like every other child/],
    ['the final-stage publication', /last, in `backlog`, in\s+the final stage, after the release it verifies/],
    ['ADR-0041', /ADR-0041/],
    ['the ADR-0019 reading', /ADR-0040's amendment to ADR-0019's freeze/],
    ['the approved-slice reading', /the freeze\s+latches the \*approved slice\*/],
    ['the non-reslice', /not a reslice and needs no revision PR/],
    ['the deployed-surface line', /`deployed-surface: <url \| package \| none>`/],
    ['none as a checked surface', /`none` is a valid and checked surface/],
    ['the defect class', /`defect`/],
    ['the deployment class', /`deployment`/],
    ['the unverifiable class', /`unverifiable`/],
    ['the deployment route', /No code cycle: the verification ticket moves to `host_progress`/],
    ['the inconclusive verdict', /`inconclusive` verdict/],
    ['the fix cycle', /a fix cycle inside the same epic/],
    ['the fix cycle without a spec child', /no spec child/],
    ['the uncapped cycles', /Cycles are uncapped/],
    ['the same-class park', /same class on\s+two consecutive cycles parks the epic in `human_progress`/],
    ['the completion on a verdict', /The completion is a verdict, not a merge/],
    ['the done edge', /`verify_review` declares `done` as its `next` and\s+`verify_progress` as its `back`/],
    ['the epic acceptance', /The \*\*epic's\*\* acceptance reads that verdict/],
    ['the no-PR exception', /A verification opens no pull request/],
    ['the untouched shared rule', /shared `## Handoffs`/],
    ['the untouched shared rule, stated', /not edited for this lane/],
  ]) if (!pattern.test(section)) violations.push(`docs/factory.md: the verification section has no ${term}`);
  const promotion = /^## Promotion and the exit rule\n\n([\s\S]*?)\n\n## /m.exec(text)?.[1] ?? '';
  if (!/A verification child is promoted to `verify_progress`/.test(promotion))
    violations.push('docs/factory.md: the promotion section does not promote a verification');
  if (!/no label selects a verification/.test(promotion)) violations.push('docs/factory.md: the promotion paragraph does not say why it is prose');
  const rows = promotion.split('\n').filter(line => /^\|/.test(line) && !/^\| ---/.test(line)).slice(1);
  if (rows.length !== 5) violations.push(`docs/factory.md: the promotion table has ${rows.length} rows, not five`);
  // `stage` is the platform's parallel barrier, so the release and its verification cannot share
  // the final stage: publishing them together promotes both at once and verifies the integration
  // branch instead of `main`.
  if ((flat.match(/then the release child, and the verification child last, in the final stage/g) ?? []).length !== 2)
    violations.push('docs/factory.md: the release and its verification are not staged apart');
  // The seat that acts and the seat that judges are named in Who moves what, each with its own
  // duty: a bullet that loses either sentence leaves a column with no reader's instruction.
  const mover = /^- \*\*General\.\*\*[\s\S]*?(?=\n- \*\*)/m.exec(text)?.[0] ?? '';
  if (!/Owns `verify_progress`/.test(mover))
    violations.push('docs/factory.md: Who moves what has no General bullet owning verify_progress');
  if (!/execute each acceptance check against the surface the spec\s+declares/.test(mover))
    violations.push('docs/factory.md: the General bullet does not name the check it runs');
  if (!/it opens no pull request/.test(mover)) violations.push('docs/factory.md: the General bullet does not state the no-PR duty');
  const reviewer = /^- \*\*Reviewer\.\*\*[\s\S]*?(?=\n- \*\*)/m.exec(text)?.[0] ?? '';
  if (!/`verify_review`/.test(reviewer)) violations.push('docs/factory.md: the Reviewer bullet does not own verify_review');
  if (!/it judges the evidence comment where it was\s+recorded/.test(reviewer))
    violations.push('docs/factory.md: the Reviewer evidence read is unstated');
  if (!/the verification's verdict is the epic's acceptance/.test(text)) violations.push('docs/factory.md: Live acceptance does not read the verdict');
  // The freeze keeps its meaning only if the fix cycle is carved out of it where the freeze is
  // stated: a reader of that paragraph alone would file a new epic for a one-line defect.
  if (!/A fix cycle inside a released epic\s+is not that change/.test(flat))
    violations.push('docs/factory.md: the freeze section does not reconcile the fix cycle');
  // The human lane's sentence is stated where the merge is described and in the column.
  if (!flat.includes('Merge what improves the codebase; a breach of the goal is a question to answer, not a veto.'))
    violations.push('docs/factory.md: the human lane sentence is missing');
  if (!/Merge what improves the codebase/.test(merge ?? ''))
    violations.push('awaiting_merge: the human lane sentence is missing');
  // Both statements of the smallest epic carry the verification: the topology sentence and the
  // Live acceptance row, which a verification run reads as its expected snapshot.
  if (!/The smallest epic is the same topology: one delivery child, the release and its verification/.test(flat))
    violations.push('docs/factory.md: the smallest epic ends on the release');
  if (!/\| smallest epic \| a single-ticket breakdown \| the slice publishes one delivery child, the release and its verification, all `backlog`/.test(text))
    violations.push('docs/factory.md: the Live acceptance row publishes no verification');
  if (/one delivery child and the release child|one delivery child and the release, all/.test(flat))
    violations.push('docs/factory.md: the release is still the final publication');
  return violations;
}

test('the guide carries the verification lane, its classes and the promotion prose', () => {
  const contract = { guide, merge: steps.get('awaiting_merge').instructions };
  assert.deepEqual(verificationGuideViolations(contract), []);
  // A guide without the no-PR exception leaves shared Handoffs contradicting the column.
  assert.notDeepEqual(verificationGuideViolations({ ...contract, guide: contract.guide.replace(/A verification opens no pull request/g, 'A verification opens a pull request') }), []);
  // A deployment failure described as a defect is the code cycle the class exists to prevent.
  assert.notDeepEqual(verificationGuideViolations({ ...contract, guide: contract.guide.replace('No code cycle: the verification ticket moves to `host_progress`', 'The verification ticket moves to `blocked` and a fix is filed') }), []);
  // A verification row contradicts the five-row table and the Planner's copy of it.
  assert.notDeepEqual(verificationGuideViolations({
    ...contract,
    guide: contract.guide.replace('| any | release | `release_progress` |', '| any | release | `release_progress` |\n| any | verification | `verify_progress` |'),
  }), []);
  // A promotion paragraph that drops the verification kind leaves it with no lane.
  assert.notDeepEqual(verificationGuideViolations({ ...contract, guide: contract.guide.replace(/A verification child is promoted to `verify_progress`[^\n]*\n/, '') }), []);
  assert.notDeepEqual(verificationGuideViolations({ ...contract, merge: contract.merge.replace('Merge what improves the codebase; a breach of the goal is a question to answer, not a veto.', '') }), []);
  // The published set ends on the release again if the verification stops being the last child.
  assert.notDeepEqual(verificationGuideViolations({ ...contract, guide: contract.guide.replace(/verification child is published in the spec run like every other child/, 'release child is published in the spec run last') }), []);
  // A fix cycle with no ADR-0019 reading leaves the freeze's new-epic rule contradicting it.
  assert.notDeepEqual(verificationGuideViolations({ ...contract, guide: contract.guide.replace(/This is ADR-0040's amendment to ADR-0019's freeze[:\s\S]{0,400}?no revision PR\./, 'The fix cycle is additive.') }), []);
  // A release published beside its verification in the final stage verifies the wrong branch.
  assert.notDeepEqual(verificationGuideViolations({ ...contract, guide: contract.guide.replace(/then the release child, and the verification child last, in the final\s+stage/, 'then the release child and the verification child last in the final stage') }), []);
  assert.notDeepEqual(verificationGuideViolations({ ...contract, guide: contract.guide.replace(/A fix cycle inside a released epic\s+is not that change[^.]*\./, '') }), []);
  // A General bullet that loses its duty is the column with no reader's instruction.
  assert.notDeepEqual(verificationGuideViolations({ ...contract, guide: contract.guide.replace(/execute each acceptance check against the surface the spec\s+declares/, 'run the checks') }), []);
  assert.notDeepEqual(verificationGuideViolations({ ...contract, guide: contract.guide.replace(/it opens no pull request\./, 'it opens a pull request.') }), []);
  // A smallest epic published without its verification is the two-child set ADR-0041 retires.
  assert.notDeepEqual(verificationGuideViolations({
    ...contract,
    guide: contract.guide.replace('The smallest epic is the same topology: one delivery child, the release and its verification.', 'The smallest epic is the same topology: one delivery child and the release child.'),
  }), []);
  assert.notDeepEqual(verificationGuideViolations({
    ...contract,
    guide: contract.guide.replace('the slice publishes one delivery child, the release and its verification, all `backlog`', 'the slice publishes one delivery child and the release, all `backlog`'),
  }), []);
  // A supersession that names only the Planner's reading leaves the earlier topology ADRs live.
  const adr = read('docs/adr/0041-every-release-is-followed-by-a-verification.md');
  assert.match(adr, /Supersedes:[\s\S]*0009-release-the-spec-as-one-squash\.md/);
  assert.match(adr, /Supersedes:[\s\S]*0016-every-grilled-slice-takes-the-integration-topology\.md/);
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
  if (!/verification child is published like any other and promoted to `verify_progress`/.test(tickets))
    violations.push('to-tickets: the verification child has no promotion');
  if (!/its budget is\nempty/.test(tickets)) violations.push('to-tickets: the verification child has no empty budget');
  if (!/`Branch:` line is `main`/.test(tickets)) violations.push('to-tickets: the verification surface is not main');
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
  assert.notDeepEqual(slicingSkillViolations({ ...contract, tickets: contract.tickets.replace(/its budget is\nempty/, 'its budget is the slice') }), []);
  assert.notDeepEqual(slicingSkillViolations({ ...contract, spec: contract.spec.replace(/^## Design$/m, '') }), []);
});
