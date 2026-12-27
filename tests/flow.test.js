import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { chmodSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  canonicalGuardInstruction,
  captureBaseline,
  checkBaseline,
  computeDestination,
  desiredWakeups,
  outcomesFor,
  parseAcceptance,
  parseAmendments,
  parseBaseline,
  parseFields,
} from '../factory/flow.js';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const FLOW = join(ROOT, 'factory/flow.js');
const norm = s => (s ?? '').replace(/\s+/g, ' ').trim();

const FIELDS = (over = {}) => {
  const f = {
    lane: 'fast', risk: 'low', deploy: 'no', verify: 'no', implement: 'agent', merge: 'agent',
    merge_mode: 'squash',
    ...over,
  };
  return `## Fields\n\n- lane: ${f.lane}\n- risk: ${f.risk}\n- deploy: ${f.deploy}\n` +
    `- verify: ${f.verify}\n- implement: ${f.implement}\n- merge: ${f.merge}\n` +
    `- merge_mode: ${f.merge_mode}\n\n` +
    `## Request\n\nDo the change.\n\n` +
    `## Decisions\n\nKeep the change.\n\n` +
    `## Plan\n\nDo the step.\n\n` +
    `## Acceptance\n\n- AC-1: The change is delivered. — check: \`npm test\`\n`;
};

const HEADER = /^\[factory-wakeup:[^\s\]]+ authority=(wakeup|column)\]/;

// ---------- pure route table ----------

test('computeDestination covers every outcome × field combination with field-to-route substitution', () => {
  const cases = [
    ['triage', 'triaged-design', 'spec'],
    ['triage', 'triaged-fast', 'IMPLEMENT'],
    ['triage', 'duplicate', 'cancelled'],
    ['triage', 'uncertain', 'human_triage'],
    ['triage', 'not-a-change', 'done'],
    ['spec', 'go-plan', 'plan'],
    ['spec', 'go-implement', 'IMPLEMENT'],
    ['spec', 'go-done', 'done'],
    ['plan', 'complete', 'IMPLEMENT'],
    ['implement', 'green', 'review'],
    ['human_implement', 'green', 'review'],
    ['human_implement', 'defer', 'human_implement'],
    ['human_implement', 'cancel', 'cancelled'],
    ['human_triage', 'continue-triage', 'triage'],
    ['human_triage', 'continue-spec', 'spec'],
    ['human_triage', 'continue-plan', 'plan'],
    ['human_triage', 'continue-implement', 'IMPLEMENT'],
    ['human_triage', 'continue-human_implement', 'human_implement'],
    ['human_triage', 'continue-review', 'review'],
    ['human_triage', 'continue-verify', 'verify'],
    ['human_triage', 'continue-host', 'host'],
    ['human_triage', 'continue-human_merge', 'human_merge'],
    ['human_triage', 'continue-merge', 'REVIEW_SATISFIED'],
    ['human_triage', 'continue-rollout', 'rollout'],
    ['human_triage', 'continue-human_triage', 'human_triage'],
    ['human_triage', 'continue-human_reply', 'human_reply'],
    ['human_triage', 'cancel', 'cancelled'],
    ['human_triage', 'defer', 'human_triage'],
    ['review', 'findings', 'IMPLEMENT'],
    ['review', 'satisfied', 'REVIEW_SATISFIED'],
    ['verify', 'fail', 'IMPLEMENT'],
    ['verify', 'pass', 'VERIFY_PASS'],
    ['merge', 'merged', 'DONE_OR_ROLLOUT'],
    ['merge', 'already-merged', 'DONE_OR_ROLLOUT'],
    ['merge', 'main-merged', 'review'],
    ['merge', 'base-merged', 'review'],
    ['merge', 'base-merged-clean', 'REVIEW_SATISFIED'],
    ['merge', 'conflict', 'IMPLEMENT'],
    ['merge', 'checks-failed', 'IMPLEMENT'],
    ['merge', 'invalid', 'IMPLEMENT'],
    ['merge', 'head-mismatch', 'human_triage'],
    ['human_merge', 'approved', 'merge'],
    ['human_merge', 'send-back', 'IMPLEMENT'],
    ['human_merge', 'already-merged', 'DONE_OR_ROLLOUT'],
    ['human_merge', 'head-mismatch', 'human_triage'],
    ['human_merge', 'defer', 'human_merge'],
    ['human_merge', 'cancel', 'cancelled'],
    ['rollout', 'deployed', 'done'],
    ['triage', 'host-request', 'host'],
    ['triage', 'human-request', 'human_triage'],
    ['triage', 'wait', 'human_reply'],
    ['triage', 'escalate', 'human_triage'],
    ['human_reply', 'defer', 'human_reply'],
  ];
  const values = [
    ['lane', ['fast', 'design']],
    ['risk', ['low', 'high']],
    ['deploy', ['no', 'yes']],
    ['verify', ['no', 'yes']],
    ['implement', ['agent', 'human']],
    ['merge', ['agent', 'human']],
  ];
  const combos = values.reduce((rows, [key, vals]) =>
    rows.flatMap(row => vals.map(v => ({ ...row, [key]: v }))), [{ merge_mode: 'squash' }]);
  for (const fields of combos) {
    const verifyRuns = fields.risk === 'high' || fields.deploy === 'yes' || fields.verify === 'yes';
    const mergeDestination = () => {
      if (verifyRuns) return 'verify';
      return fields.merge === 'human' ? 'human_merge' : 'merge';
    };
    const expected = nominal => {
      if (nominal === 'IMPLEMENT') return fields.implement === 'human' ? 'human_implement' : 'implement';
      if (nominal === 'REVIEW_SATISFIED') return mergeDestination();
      if (nominal === 'VERIFY_PASS') return fields.merge === 'human' ? 'human_merge' : 'merge';
      if (nominal === 'DONE_OR_ROLLOUT') return fields.deploy === 'yes' ? 'rollout' : 'done';
      return nominal;
    };
    for (const [status, outcome, nominal] of cases) {
      assert.equal(
        computeDestination(status, outcome, fields),
        expected(nominal),
        `${status}/${outcome} with ${JSON.stringify(fields)}`,
      );
    }
  }
});

test('computeDestination handles scoped return outcomes, field validation and invalid input', () => {
  const fields = {
    lane: 'fast', risk: 'high', deploy: 'no', verify: 'yes', implement: 'human', merge: 'agent',
    merge_mode: 'squash',
  };
  assert.equal(computeDestination('host', 'host-returned', fields, { returnTo: 'implement' }), 'human_implement',
    'returned columns reapply field-to-route substitution');
  assert.equal(computeDestination('human_reply', 'reply-returned', fields, { returnTo: 'review' }), 'review');
  assert.equal(computeDestination('human_triage', 'human-request-returned', fields, { returnTo: 'spec' }), 'spec');
  assert.equal(computeDestination('human_merge', 'approved', fields), 'merge',
    'approval at the human gate moves to merge instead of substituting back to human_merge');
  assert.equal(computeDestination('verify', 'pass', { ...fields, risk: 'high' }), 'merge',
    'high risk deepens verification but never routes the merge to the human gate');
  assert.equal(computeDestination('verify', 'pass', { ...fields, risk: 'high', merge: 'human' }), 'human_merge',
    'merge: human is the only field that routes a merge outcome to the human merge gate');
  assert.equal(computeDestination('verify', 'pass', { ...fields, risk: 'low', verify: 'no', deploy: 'no' }), 'merge',
    'merge: agent lands a verified change autonomously');
  assert.equal(computeDestination('review', 'satisfied', { ...fields, risk: 'low', verify: 'no', deploy: 'no', merge: 'human' }), 'human_merge',
    'review satisfied reaches the human gate when merge: human');
  assert.equal(
    computeDestination('verify', 'pass', {
      lane: 'fast', risk: 'low', deploy: 'no', verify: 'yes', implement: 'agent', merge_mode: 'squash',
    }),
    'merge',
    'an absent merge field defaults to agent',
  );
  assert.throws(() => computeDestination('human_reply', 'reply-returned', fields, { returnTo: 'done' }),
    /not a returnable non-terminal column/);
  assert.throws(() => computeDestination('human_reply', 'reply-returned', fields, { returnTo: 'cancelled' }),
    /not a returnable non-terminal column/);
  assert.throws(() => computeDestination('triage', 'blocked', fields), /not valid/,
    'blocked is no longer an outcome token');
  assert.throws(() => computeDestination('implement', 'unblocked', fields), /not valid/,
    'unblocked is no longer an outcome token');
  assert.equal(outcomesFor('blocked'), null, 'blocked is no longer a Change status');
  assert.ok(!outcomesFor('triage').includes('blocked'), 'no status exposes a blocked outcome');
  assert.ok(!outcomesFor('backlog').includes('unblocked'), 'no status exposes an unblocked outcome');
  assert.throws(() => computeDestination('review', 'nope', fields), /not valid/);
  assert.throws(() => computeDestination('nope', 'satisfied', fields), /unknown status/);
  assert.throws(() => computeDestination('done', 'conflict', fields), /unknown status/);
  assert.throws(() => computeDestination('nope', 'conflict', fields), /unknown status/);
  assert.throws(() => computeDestination('host', 'host-returned', fields), /return: column key/);
  assert.throws(() => computeDestination('implement', 'green', { ...fields, risk: 'maybe' }), /invalid risk/);
  assert.throws(() => computeDestination('review', 'satisfied', { ...fields, merge_mode: undefined }), /missing plan field "merge_mode"/);
});

test('computeDestination refuses an integration parent advancing to review, verify, merge or closure while any child is open', () => {
  const fields = { lane: 'fast', risk: 'low', deploy: 'no', verify: 'no', implement: 'agent', merge_mode: 'squash' };
  for (const [status, outcome] of [
    ['implement', 'green'],
    ['review', 'satisfied'],
    ['verify', 'pass'],
    ['human_triage', 'continue-review'],
    ['merge', 'merged'],
  ]) {
    assert.throws(() => computeDestination(status, outcome, fields, { openChildren: 1 }),
      /integration parent has 1 open child ticket\(s\) and cannot advance/,
      `${status}/${outcome} is refused while a child is open`);
  }
  assert.throws(() => computeDestination('merge', 'already-merged', fields, { openChildren: 1 }),
    /integration parent has 1 open child ticket\(s\) and cannot advance/,
    'an open child also refuses parent closure');
  assert.equal(computeDestination('implement', 'green', fields, { openChildren: 0 }), 'review',
    'zero terminal children do not block the parent advance');
  assert.equal(computeDestination('implement', 'conflict', fields, { openChildren: 2 }), 'implement',
    'a parent may stay in its current column while children are open');
});

test('computeDestination closes a child ticket at done when its merge lands in the integration branch', () => {
  const fields = { lane: 'fast', risk: 'low', deploy: 'yes', verify: 'yes', implement: 'agent', merge_mode: 'squash' };
  assert.equal(computeDestination('merge', 'merged', fields, { isChild: true }), 'done');
  assert.equal(computeDestination('merge', 'already-merged', fields, { isChild: true }), 'done');
  assert.equal(computeDestination('merge', 'merged', fields), 'rollout',
    'the integration parent still carries rollout for its merged integration PR');
});

test('the conflict route outcome is status-agnostic and substitutes implement', () => {
  const fields = {
    lane: 'fast', risk: 'low', deploy: 'no', verify: 'no', implement: 'agent', merge: 'agent',
    merge_mode: 'squash',
  };
  const active = ['backlog', 'todo', 'triage', 'spec', 'plan', 'implement', 'review', 'verify',
    'host', 'merge', 'rollout', 'human_triage', 'human_implement', 'human_reply', 'human_merge'];
  for (const status of active) {
    assert.equal(computeDestination(status, 'conflict', fields), 'implement', `${status} conflict route`);
  }
  assert.equal(computeDestination('review', 'conflict', { ...fields, implement: 'human' }), 'human_implement',
    'conflict route substitutes human_implement when implement: human');
  assert.equal(computeDestination('human_merge', 'conflict', fields), 'implement',
    'conflict route is not blocked by the human merge gate');
  assert.ok(outcomesFor('backlog').includes('conflict'), 'backlog exposes the universal conflict outcome');
  assert.ok(outcomesFor('todo').includes('conflict'), 'todo exposes the universal conflict outcome');
  assert.ok(outcomesFor('backlog').includes('already-merged'), 'backlog exposes the closure outcome');
  assert.equal(outcomesFor('done'), null, 'terminal statuses expose no outcomes');
  for (const status of active) {
    assert.equal(computeDestination(status, 'head-mismatch', fields), 'human_triage', `${status} mismatch`);
    const expected = status === 'merge' || status === 'human_merge' ? 'done' : 'human_triage';
    assert.equal(computeDestination(status, 'already-merged', fields), expected,
      `${status} already-merged closes only at the approved gates`);
  }
});

test('parseFields requires a complete, unambiguous live fields block and defaults absent merge to agent', () => {
  assert.deepEqual(parseFields(FIELDS({ lane: 'design', risk: 'high', deploy: 'yes', implement: 'human', merge: 'human' })), {
    lane: 'design', risk: 'high', deploy: 'yes', verify: 'no', implement: 'human', merge: 'human', merge_mode: 'squash',
  });
  assert.throws(() => parseFields('## Request\n\nno fields block'), /no ## Fields block/);
  assert.throws(() => parseFields('## Fields\n\n- lane: fast\n- risk: low\n'), /missing deploy/);
  assert.equal(parseFields(FIELDS().replace('- merge: agent\n', '')).merge, 'agent',
    'a pre-existing fields block without merge defaults to agent');
  assert.throws(() => parseFields(FIELDS({ risk: 'maybe' })), /invalid risk/);
  assert.throws(() => parseFields(FIELDS({ merge: 'maybe' })), /invalid merge/);
  assert.throws(() => parseFields(`${FIELDS()}\n## Fields\n\n- lane: fast\n`), /ambiguous "## Fields"/);
  assert.equal(parseFields(`${FIELDS()}
\`\`\`
## Fields
- lane: fast
\`\`\`
`).risk, 'low',
    'a fenced snippet heading cannot override the live fields block');
  assert.deepEqual(parseFields(`${FIELDS()}\n\`\`\`\n- risk: high\n\`\`\`\n`).risk, 'low',
    'a fenced snippet cannot override the live fields block');
});

// ---------- pure desired wakeups ----------

const AGENTS = [
  { id: 'ag-triage', name: 'triage' },
  { id: 'ag-merge', name: 'merge' },
  { id: 'ag-implement', name: 'implement' },
  { id: 'ag-review', name: 'review' },
  { id: 'ag-verify', name: 'verify' },
];

function ticketState(over = {}) {
  return {
    ticket: {
      id: 't-1', identifier: 'MIR-1', status: 'implement', description: FIELDS(),
      assignee_type: 'agent', assignee_id: 'ag-implement', blocked_by: [],
    },
    agents: AGENTS,
    wakeups: [],
    pullRequests: [],
    children: { stages: [], unstaged: [], total: 0 },
    ...over,
  };
}

function names(rules) {
  return rules.map(r => r.name).sort();
}

test('desiredWakeups keeps a persistent continuous guard on active tickets and no rules on terminal tickets', () => {
  const active = ['backlog', 'todo', 'triage', 'spec', 'plan', 'implement', 'review', 'verify',
    'host', 'merge', 'rollout', 'human_triage', 'human_implement', 'human_reply', 'human_merge'];
  for (const status of active) {
    const rules = desiredWakeups(ticketState({ ticket: { ...ticketState().ticket, status } }));
    assert.deepEqual(names(rules), ['guard'], `${status}: guard only without a matching condition`);
    assert.equal(rules[0].agentId, 'ag-triage');
    assert.deepEqual(rules[0].eventTypes, ['task.cancelled', 'task.failed']);
    assert.equal(rules[0].mode, 'continuous', `${status}: guard stays alive after firing`);
    assert.equal(rules[0].instruction, canonicalGuardInstruction());
    assert.match(rules[0].instruction, /^\[factory-wakeup:guard authority=wakeup\] \[factory-guard\]/);
    assert.match(rules[0].instruction, /multica issue wakeup checkin <ticket-id> <rule-id>/);
    assert.match(rules[0].instruction, /\[factory-guard:<column>\]/);
    assert.match(rules[0].instruction, /move it to human_triage/);
    const activeBranch = rules[0].instruction.slice(
      rules[0].instruction.indexOf('If another run'),
      rules[0].instruction.indexOf('If the ticket sits'));
    assert.match(activeBranch, /\[WAKEUP\] block offers the exact multica issue wakeup checkin/,
      'the active-run branch gates check-in on the [WAKEUP] offer');
    assert.match(activeBranch, /when it does not offer that command, post one short comment naming the active run/,
      'without the offer the active-run branch comments instead of checking in');
    const retryBranch = rules[0].instruction.slice(
      rules[0].instruction.indexOf('If the ticket sits'),
      rules[0].instruction.indexOf('If the same failure'));
    assert.doesNotMatch(retryBranch, /checkin/, 'the retry branch comments instead of checking in');
    const escalationBranch = rules[0].instruction.slice(rules[0].instruction.indexOf('If the same failure'));
    assert.doesNotMatch(escalationBranch, /checkin/, 'the escalation branch moves the ticket instead of checking in');
  }
  for (const status of ['done', 'cancelled']) {
    assert.deepEqual(desiredWakeups(ticketState({ ticket: { ...ticketState().ticket, status } })), []);
  }
});

test('desiredWakeups derives persistent PR watchers for open or draft linked PRs across active columns', () => {
  const active = ['backlog', 'todo', 'triage', 'spec', 'plan', 'implement', 'review', 'verify',
    'host', 'merge', 'rollout', 'human_triage', 'human_implement', 'human_reply', 'human_merge'];
  const open = [{ state: 'open', checks_running: 0, checks_failed: 0, checks_passed: 0, checks_total: 0 }];
  for (const status of active) {
    const rules = desiredWakeups(ticketState({
      ticket: { ...ticketState().ticket, status },
      pullRequests: { pull_requests: open },
    }));
    const expected = status === 'verify' || status === 'merge'
      ? ['guard', 'pr-checks', 'pr-conflicts', 'pr-merged']
      : ['guard', 'pr-conflicts', 'pr-merged'];
    assert.deepEqual(names(rules), expected, status);
    for (const rule of rules) {
      assert.equal(rule.mode, 'continuous', `${status}/${rule.name}: persistent after firing`);
      assert.equal(rule.expiresIn, undefined, `${status}/${rule.name}: no expiry`);
      assert.equal(rule.expiresInSeconds, undefined, `${status}/${rule.name}: no expiry`);
      if (rule.name.startsWith('pr-')) {
        assert.doesNotMatch(rule.instruction, /checkin/, `${rule.name}: condition rules never check in`);
      }
    }
    const conflicts = rules.find(r => r.name === 'pr-conflicts');
    assert.equal(conflicts.agentId, 'ag-implement');
    assert.deepEqual(conflicts.condition, { type: 'pull_request', event: 'conflicts' });
    assert.match(conflicts.instruction, /^\[factory-wakeup:pr-conflicts authority=wakeup\]/);
    assert.match(conflicts.instruction, /just route MIR-1 conflict/);
    assert.ok(conflicts.instruction.includes(`still in ${status}`),
      `${status}: the conflict wakeup re-checks the observed column`);
    assert.match(conflicts.instruction, /multica issue pull-requests MIR-1 --output json/);
    const merged = rules.find(r => r.name === 'pr-merged');
    assert.equal(merged.agentId, 'ag-merge');
    assert.deepEqual(merged.condition, { type: 'pull_request', event: 'merged' });
    assert.match(merged.instruction, /^\[factory-wakeup:pr-merged authority=wakeup\]/);
    assert.match(merged.instruction, /already-merged/);
    assert.doesNotMatch(merged.instruction, /integration target/);
  }
  const verify = desiredWakeups(ticketState({
    ticket: { ...ticketState().ticket, status: 'verify' },
    pullRequests: { pull_requests: open },
  }));
  const verifyChecks = verify.find(r => r.name === 'pr-checks');
  assert.equal(verifyChecks.agentId, 'ag-verify', 'checks during verify resume the verify column');
  assert.deepEqual(verifyChecks.condition, { type: 'pull_request', event: 'checks' });
  assert.match(verifyChecks.instruction, /^\[factory-wakeup:pr-checks authority=column\]/);
  const merge = desiredWakeups(ticketState({
    ticket: { ...ticketState().ticket, status: 'merge' },
    pullRequests: { pull_requests: open },
  }));
  assert.equal(merge.find(r => r.name === 'pr-checks').agentId, 'ag-merge',
    'checks during merge resume the merge preflight');

  const rootMerged = verify.find(r => r.name === 'pr-merged');
  assert.equal(rootMerged.agentId, 'ag-merge');
  assert.deepEqual(rootMerged.condition, { type: 'pull_request', event: 'merged' });
  assert.match(rootMerged.instruction, /^\[factory-wakeup:pr-merged authority=wakeup\]/);
  assert.match(rootMerged.instruction, /record the squash commit SHA on `main`/);
  assert.match(rootMerged.instruction, /reaches `rollout` when `deploy: yes`, otherwise `done`/);

  const childAtGate = desiredWakeups(ticketState({
    ticket: { ...ticketState().ticket, status: 'human_merge', parent_issue_id: 'p-1' },
    pullRequests: { pull_requests: open },
  }));
  const childRule = childAtGate.find(r => r.name === 'pr-merged');
  assert.match(childRule.instruction, /record the squash commit SHA on the integration parent's branch/);
  assert.match(childRule.instruction, /child ticket closes at `done`/);
  assert.doesNotMatch(childRule.instruction, /squash commit SHA on `main`/);

  const draft = desiredWakeups(ticketState({
    ticket: { ...ticketState().ticket, status: 'review' },
    pullRequests: [{ state: 'draft' }],
  }));
  assert.deepEqual(names(draft), ['guard', 'pr-conflicts', 'pr-merged'],
    'a draft PR is open for watcher purposes');
  const closed = desiredWakeups(ticketState({
    ticket: { ...ticketState().ticket, status: 'implement' },
    pullRequests: [{ state: 'closed' }],
  }));
  assert.deepEqual(names(closed), ['guard'], 'a closed PR removes its watchers');
  const mergedPr = desiredWakeups(ticketState({
    ticket: { ...ticketState().ticket, status: 'human_merge' },
    pullRequests: [{ state: 'merged', merged_at: '2026-01-01T00:00:00Z' }],
  }));
  assert.deepEqual(names(mergedPr), ['guard'], 'a merged PR removes its open-PR watchers');
});

test('desiredWakeups emits no children-done or issue-done:* rules while relations are open in any column', () => {
  const base = ticketState({ ticket: { ...ticketState().ticket, status: 'implement' } });
  const withChild = desiredWakeups(ticketState({
    ...base,
    children: { stages: [], unstaged: [{ id: 'c-1', identifier: 'MIR-2', status: 'in_progress' }], total: 1 },
  }));
  assert.deepEqual(names(withChild), ['guard'],
    'an open child derives no factory relation watcher');

  const withBlocker = desiredWakeups(ticketState({
    ticket: {
      ...base.ticket,
      blocked_by: [{ id: 'i-2', identifier: 'MIR-3', via: 'manual' }],
    },
  }));
  assert.deepEqual(names(withBlocker), ['guard'],
    'an open blocker derives no factory relation watcher');

  const withBoth = desiredWakeups(ticketState({
    ticket: {
      ...base.ticket,
      status: 'review',
      blocked_by: [{ id: 'i-2', identifier: 'MIR-3', via: 'manual' }],
    },
    children: { stages: [], unstaged: [{ id: 'c-1', identifier: 'MIR-2', status: 'in_progress' }], total: 1 },
  }));
  assert.deepEqual(names(withBoth), ['guard'],
    'open children and blockers derive no factory relation watcher rules in any column');
  for (const rule of [...withChild, ...withBlocker, ...withBoth]) {
    assert.deepEqual(rule.condition, null, 'the guard is the only derived event rule without a PR');
  }
});

test('every desired wakeup instruction starts with a factory-wakeup authority header', () => {
  const states = [
    ticketState(),
    ticketState({ ticket: { ...ticketState().ticket, status: 'implement' }, pullRequests: [{ state: 'open' }] }),
    ticketState({ ticket: { ...ticketState().ticket, status: 'human_merge' }, pullRequests: [{ state: 'open' }] }),
    ticketState({ ticket: { ...ticketState().ticket, status: 'merge' }, pullRequests: [{ state: 'open', checks_pending: 1, checks_total: 1 }] }),
    ticketState({
      ticket: { ...ticketState().ticket, status: 'implement', blocked_by: [{ id: 'i-9', identifier: 'MIR-9' }] },
      children: { stages: [], unstaged: [{ id: 'c-9', status: 'todo' }], total: 1 },
    }),
  ];
  for (const state of states) {
    for (const rule of desiredWakeups(state)) {
      assert.match(rule.instruction, HEADER, rule.name);
    }
  }
});

// ---------- fake multica convergence ----------

const FAKE = `#!/usr/bin/env node
import { readFileSync, writeFileSync } from 'node:fs';
import { isAbsolute, relative, resolve } from 'node:path';
const path = process.env.FAKE_MULTICA_STATE;
const s = JSON.parse(readFileSync(path, 'utf8'));
const save = () => writeFileSync(path, JSON.stringify(s, null, 2));
const argv = process.argv.slice(2);
const pos = [];
const flags = {};
for (let i = 0; i < argv.length; i++) {
  const a = argv[i];
  if (a.startsWith('--')) {
    const eq = a.indexOf('=');
    if (eq > 0) flags[a.slice(2, eq)] = a.slice(eq + 1);
    else if (argv[i + 1] !== undefined && !argv[i + 1].startsWith('--')) flags[a.slice(2)] = argv[++i];
    else flags[a.slice(2)] = true;
  } else pos.push(a);
}
s.calls = s.calls ?? [];
s.calls.push(argv.join(' '));
const cwd = process.cwd();
const inCwd = file => {
  const rel = relative(cwd, resolve(cwd, file));
  return rel === '' || (!rel.startsWith('..') && !isAbsolute(rel));
};
for (const name of ['description-file', 'instruction-file']) {
  if (flags[name] === undefined) continue;
  const file = resolve(cwd, flags[name]);
  if (!inCwd(file)) { process.stderr.write('--' + name + ' path resolves outside the current working directory\\n'); process.exit(1); }
  s.files = s.files ?? [];
  s.files.push(file);
}
const out = v => { process.stdout.write(JSON.stringify(v ?? {})); save(); };
const cmd = pos[0] === 'agent' ? 'agent list'
  : pos[1] === 'wakeup' ? 'issue wakeup ' + pos[2]
  : pos[1] === 'pull-requests' ? 'issue pull-requests'
  : pos[1] === 'children' ? 'issue children'
  : pos[0] === 'issue' ? 'issue ' + pos[1] : '';
const conditionFromFlags = () => {
  if (flags['until-pr'] !== undefined) {
    const event = flags['until-pr'] === 'checks' ? 'checks_finished' : flags['until-pr'];
    return { type: 'pull_request', event };
  }
  return null;
};
const expiry = () => {
  if (!flags['expires-in']) return null;
  const m = /^(\\d+)([mh])$/.exec(String(flags['expires-in']));
  if (!m) return null;
  return Number(m[1]) * (m[2] === 'h' ? 3600 : 60);
};
if (cmd === 'agent list') out(s.agents);
else if (cmd === 'issue get') out(s.issue);
else if (cmd === 'issue pull-requests') out(s.pull_requests);
else if (cmd === 'issue children') out(s.children);
else if (cmd === 'issue status') {
  s.issue.status = pos[3];
  out(s.issue);
} else if (cmd === 'issue update') {
  if (flags['description-file']) s.issue.description = readFileSync(resolve(cwd, flags['description-file']), 'utf8');
  if (flags['description-base-revision'] !== undefined) s.issue.description_revision = Number(s.issue.description_revision ?? 0) + 1;
  if (s.tamperUpdatePair) {
    const re = new RegExp('(' + s.tamperUpdatePair + ': )sha256:[0-9a-f]{64}');
    s.issue.description = s.issue.description.replace(re, '$1sha256:' + '0'.repeat(64));
  }
  out(s.issue);
} else if (cmd === 'issue wakeup list') out(s.wakeups);
else if (cmd === 'issue wakeup create') {
  const next = s.nextWakeup ?? s.wakeups.length + 1;
  const id = 'w-' + next;
  s.nextWakeup = next + 1;
  const wakeup = {
    id,
    issue_id: pos[3],
    kind: flags.kind ?? 'event',
    event_types: typeof flags.event === 'string' ? flags.event.split(',') : [],
    mode: flags.mode ?? 'once',
    agent_id: flags['agent-id'],
    instruction: flags.instruction,
    condition: conditionFromFlags(),
    expiry_seconds: expiry(),
    enabled: true,
    disabled_at: null,
    paused_reason: null,
    created_at: '2026-01-01T00:' + String(s.wakeups.length).padStart(2, '0') + ':00Z',
  };
  s.wakeups.push(wakeup);
  out(wakeup);
} else if (cmd === 'issue wakeup update') {
  const wakeup = s.wakeups.find(w => w.id === pos[4]);
  if (!wakeup) { process.stderr.write('wakeup not found\\n'); process.exit(1); }
  wakeup.kind = flags.kind ?? 'event';
  wakeup.event_types = typeof flags.event === 'string' ? flags.event.split(',') : [];
  wakeup.mode = flags.mode ?? 'once';
  wakeup.agent_id = flags['agent-id'];
  wakeup.instruction = flags.instruction;
  wakeup.condition = conditionFromFlags();
  wakeup.expiry_seconds = expiry();
  wakeup.enabled = true;
  wakeup.disabled_at = null;
  wakeup.paused_reason = null;
  out(wakeup);
} else if (cmd === 'issue wakeup delete') {
  s.wakeups = s.wakeups.filter(w => w.id !== pos[4]);
  out({});
} else { process.stderr.write('fake multica: unhandled ' + argv.join(' ') + '\\n'); process.exit(3); }
`;

function stateWith(over = {}) {
  const base = {
    agents: AGENTS,
    issue: {
      id: 't-1', identifier: 'MIR-1', status: 'implement', description: FIELDS(),
      assignee_type: 'agent', assignee_id: 'ag-implement', blocked_by: [], description_revision: 1,
    },
    wakeups: [],
    pull_requests: { pull_requests: [] },
    children: { stages: [], unstaged: [], total: 0 },
    calls: [],
    files: [],
  };
  return {
    ...base,
    ...over,
    issue: { ...base.issue, ...(over.issue ?? {}) },
  };
}

function fixture(initialState = stateWith()) {
  const dir = mkdtempSync(join(tmpdir(), 'flow-'));
  const fake = join(dir, 'multica');
  writeFileSync(fake, FAKE);
  chmodSync(fake, 0o755);
  const statePath = join(dir, 'state.json');
  writeFileSync(statePath, JSON.stringify(initialState, null, 2));
  const run = (args = []) => {
    const text = execFileSync(process.execPath, [FLOW, ...args], {
      cwd: dir,
      env: { ...process.env, MULTICA_CLI_PATH: fake, FAKE_MULTICA_STATE: statePath },
      encoding: 'utf8', maxBuffer: 16 * 1024 * 1024,
    });
    const start = text.indexOf('\n{');
    return JSON.parse(start === -1 ? text : text.slice(start + 1));
  };
  const state = () => JSON.parse(readFileSync(statePath, 'utf8'));
  const saveState = next => writeFileSync(statePath, JSON.stringify(next, null, 2));
  return { run, state, saveState, workdir: dir };
}

test('wake creates the desired rules, converges on a second run and headers every instruction', () => {
  const f = fixture();
  const first = f.run(['wake', 't-1']);
  assert.equal(first.status, 'applied');
  let s = f.state();
  assert.equal(s.wakeups.length, 1);
  assert.equal(norm(s.wakeups[0].instruction), canonicalGuardInstruction());
  assert.match(s.wakeups[0].instruction, HEADER);
  assert.equal(s.wakeups[0].agent_id, 'ag-triage');
  assert.equal(s.wakeups[0].mode, 'continuous');

  s.calls = [];
  f.saveState(s);
  const second = f.run(['wake', 't-1']);
  assert.equal(second.status, 'configured');
  assert.deepEqual(second.operations, []);
  assert.ok(!f.state().calls.some(c => /issue wakeup (create|update|delete)/.test(c)),
    'a converged second run writes nothing');

  s = f.state();
  s.issue.status = 'merge';
  s.pull_requests = { pull_requests: [{ state: 'open', checks_running: 0 }] };
  f.saveState(s);
  const gate = f.run(['wake', 't-1']);
  assert.equal(gate.status, 'applied');
  s = f.state();
  assert.equal(s.wakeups.length, 4);
  assert.deepEqual(s.wakeups.map(w => w.instruction.match(/^\[factory-wakeup:([^\s\]]+)/)?.[1]).sort(),
    ['guard', 'pr-checks', 'pr-conflicts', 'pr-merged']);
  const merged = s.wakeups.find(w => w.instruction.startsWith('[factory-wakeup:pr-merged'));
  assert.ok(merged, 'pr-merged watcher is created for an open PR');
  assert.equal(merged.condition.event, 'merged');
  assert.equal(merged.agent_id, 'ag-merge');
  assert.equal(merged.mode, 'continuous');
  const conflicts = s.wakeups.find(w => w.instruction.startsWith('[factory-wakeup:pr-conflicts'));
  assert.equal(conflicts.condition.event, 'conflicts');
  assert.equal(conflicts.agent_id, 'ag-implement');
  assert.equal(conflicts.mode, 'continuous');
  for (const w of s.wakeups) assert.match(w.instruction, HEADER);

  s.calls = [];
  f.saveState(s);
  assert.deepEqual(f.run(['wake', 't-1']).operations, []);
});

test('wake removes duplicates and stale factory-owned rules while leaving unrelated wakeups', () => {
  const canonical = canonicalGuardInstruction();
  const guard = extra => ({
    id: 'w-keep', issue_id: 't-1', kind: 'event', event_types: ['task.failed', 'task.cancelled'],
    mode: 'continuous', agent_id: 'ag-triage', instruction: canonical, condition: null,
    enabled: true, disabled_at: null, created_at: '2026-01-01T00:00:00Z', ...extra,
  });
  const f = fixture(stateWith({
    wakeups: [
      guard(),
      guard({ id: 'w-dup', created_at: '2026-01-01T00:01:00Z' }),
      {
        id: 'w-stale', issue_id: 't-1', kind: 'event', event_types: [], mode: 'once',
        agent_id: 'ag-merge', condition: { type: 'pull_request', event: 'merged' },
        instruction: '[factory-wakeup:pr-merged authority=wakeup] old rule',
        enabled: true, disabled_at: null, created_at: '2026-01-01T00:02:00Z',
      },
      {
        id: 'w-custom', issue_id: 't-1', kind: 'event', event_types: ['comment.created'], mode: 'continuous',
        agent_id: 'ag-implement', condition: null,
        instruction: 'custom reminder, not factory-owned', enabled: true, disabled_at: null,
        created_at: '2026-01-01T00:03:00Z',
      },
      {
        id: 'w-foreign', issue_id: 't-1', kind: 'event', event_types: ['comment.created'], mode: 'continuous',
        agent_id: 'ag-implement', condition: null,
        instruction: '[factory-wakeup:custom authority=wakeup] quoted but not a reconciler rule',
        enabled: true, disabled_at: null, created_at: '2026-01-01T00:04:00Z',
      },
    ],
  }));
  const result = f.run(['wake', 't-1']);
  assert.equal(result.status, 'applied');
  assert.ok(result.operations.includes('delete duplicate guard w-dup'));
  assert.ok(result.operations.includes('delete stale pr-merged w-stale'));
  const s = f.state();
  assert.deepEqual(s.wakeups.map(w => w.id).sort(), ['w-custom', 'w-foreign', 'w-keep']);
  assert.equal(s.wakeups.filter(w => w.instruction.startsWith('[factory-wakeup:guard')).length, 1);
  s.calls = [];
  f.saveState(s);
  assert.deepEqual(f.run(['wake', 't-1']).operations, [], 'second run is a no-op after cleanup');
});

test('wake recognizes and deletes legacy children-done and issue-done:* watcher rows then no-ops', () => {
  const f = fixture(stateWith({
    issue: { status: 'implement', blocked_by: [{ id: 'i-2', identifier: 'MIR-3', via: 'manual' }] },
    children: { stages: [], unstaged: [{ id: 'c-1', identifier: 'MIR-2', status: 'in_progress' }], total: 1 },
    wakeups: [
      {
        id: 'w-child', issue_id: 't-1', kind: 'event', event_types: [], mode: 'continuous',
        agent_id: 'ag-implement', condition: { type: 'children_done' },
        instruction: '[factory-wakeup:children-done authority=wakeup] old relation rule',
        enabled: true, disabled_at: null, created_at: '2026-01-01T00:00:00Z',
      },
      {
        id: 'w-issue', issue_id: 't-1', kind: 'event', event_types: [], mode: 'continuous',
        agent_id: 'ag-implement', condition: { type: 'issue', issue_id: 'i-2', state: 'done' },
        instruction: '[factory-wakeup:issue-done:i-2 authority=wakeup] old relation rule',
        enabled: true, disabled_at: null, created_at: '2026-01-01T00:01:00Z',
      },
    ],
  }));
  const first = f.run(['wake', 't-1']);
  assert.equal(first.status, 'applied');
  assert.ok(first.operations.includes('delete stale children-done w-child'));
  assert.ok(first.operations.includes('delete stale issue-done:i-2 w-issue'));
  let s = f.state();
  assert.deepEqual(s.wakeups.map(w => w.instruction.match(/^\[factory-wakeup:([^\s\]]+)/)?.[1]), ['guard'],
    'only the desired guard remains after legacy relation cleanup');
  assert.match(s.wakeups[0].instruction, /checkin/);
  s.calls = [];
  f.saveState(s);
  const second = f.run(['wake', 't-1']);
  assert.equal(second.status, 'configured');
  assert.deepEqual(second.operations, []);
  assert.ok(!f.state().calls.some(c => /issue wakeup (create|update|delete)/.test(c)),
    'the second reconciliation run is a no-op');
});

test('route deletes legacy relation watcher rows while moving the ticket', () => {
  const f = fixture(stateWith({
    issue: { status: 'implement', description: FIELDS() },
    wakeups: [
      {
        id: 'w-child', issue_id: 't-1', kind: 'event', event_types: [], mode: 'continuous',
        agent_id: 'ag-implement', condition: { type: 'children_done' },
        instruction: '[factory-wakeup:children-done authority=wakeup] old relation rule',
        enabled: true, disabled_at: null, created_at: '2026-01-01T00:00:00Z',
      },
    ],
  }));
  const routed = f.run(['route', 't-1', 'green']);
  assert.equal(routed.to, 'review');
  assert.ok(routed.wakeups.operations.includes('delete stale children-done w-child'));
  assert.deepEqual(f.state().wakeups.map(w => w.instruction.match(/^\[factory-wakeup:([^\s\]]+)/)?.[1]), ['guard']);
});

test('wake adopts a legacy guard in place and updates drifted condition rules without duplicating them', () => {
  const f = fixture(stateWith({
    issue: { status: 'human_merge' },
    pull_requests: { pull_requests: [{ state: 'open' }] },
    wakeups: [
      {
        id: 'w-legacy', issue_id: 't-1', kind: 'event', event_types: ['task.failed', 'task.cancelled'],
        mode: 'once', agent_id: 'ag-triage', instruction: '[factory-guard] stale instruction',
        condition: null, enabled: true, disabled_at: null, created_at: '2026-01-01T00:00:00Z',
      },
      {
        id: 'w-pr', issue_id: 't-1', kind: 'event', event_types: [], mode: 'once',
        agent_id: 'ag-triage', condition: { type: 'pull_request', event: 'merged' },
        instruction: '[factory-wakeup:pr-merged authority=wakeup] drifted',
        enabled: true, disabled_at: null, created_at: '2026-01-01T00:01:00Z',
      },
    ],
  }));
  const result = f.run(['wake', 't-1']);
  assert.equal(result.status, 'applied');
  assert.ok(result.operations.includes('update guard w-legacy'));
  assert.ok(result.operations.includes('update pr-merged w-pr'));
  assert.ok(result.operations.some(op => /^create pr-conflicts /.test(op)));
  assert.ok(!result.operations.some(op => /^create pr-checks /.test(op)),
    'human_merge has no pr-checks watcher');
  const s = f.state();
  assert.equal(s.wakeups.length, 3);
  const guard = s.wakeups.find(w => w.id === 'w-legacy');
  assert.equal(guard.instruction, canonicalGuardInstruction());
  assert.equal(guard.mode, 'continuous');
  const pr = s.wakeups.find(w => w.id === 'w-pr');
  assert.equal(pr.agent_id, 'ag-merge');
  assert.equal(pr.mode, 'continuous');
  assert.match(pr.instruction, /^\[factory-wakeup:pr-merged authority=wakeup\]/);
});

test('route moves with multica issue status and reconciles wakeups for the new status', () => {
  const f = fixture(stateWith({
    issue: { status: 'verify', description: FIELDS({ risk: 'high', verify: 'yes' }) },
    pull_requests: { pull_requests: [{ state: 'open' }] },
  }));
  const result = f.run(['route', 't-1', 'pass']);
  assert.equal(result.status, 'applied');
  assert.equal(result.from, 'verify');
  assert.equal(result.to, 'merge');
  const s = f.state();
  assert.equal(s.issue.status, 'merge');
  assert.ok(s.calls.some(c => /issue status t-1 merge/.test(c)), 'moves through multica issue status');
  const names = s.wakeups.map(w => w.instruction.match(/^\[factory-wakeup:([^\s\]]+)/)?.[1]).sort();
  assert.deepEqual(names, ['guard', 'pr-checks', 'pr-conflicts', 'pr-merged'],
    'merge keeps the pr-checks preflight watcher alongside the persistent PR watchers');
  for (const w of s.wakeups) assert.match(w.instruction, HEADER);

  const gated = fixture(stateWith({
    issue: { status: 'verify', description: FIELDS({ risk: 'high', verify: 'yes', merge: 'human' }) },
    pull_requests: { pull_requests: [{ state: 'open' }] },
  }));
  const gateResult = gated.run(['route', 't-1', 'pass']);
  assert.equal(gateResult.to, 'human_merge');
  const gateState = gated.state();
  assert.equal(gateState.issue.status, 'human_merge');
  const gateNames = gateState.wakeups.map(w => w.instruction.match(/^\[factory-wakeup:([^\s\]]+)/)?.[1]).sort();
  assert.deepEqual(gateNames, ['guard', 'pr-conflicts', 'pr-merged'],
    'human_merge keeps the persistent PR watchers without pr-checks');
  for (const w of gateState.wakeups) assert.match(w.instruction, HEADER);

  const merged = fixture(stateWith({
    issue: { status: 'merge', description: FIELDS({ deploy: 'yes' }) },
  }));
  const routed = merged.run(['route', 't-1', 'merged']);
  assert.equal(routed.to, 'rollout');
  assert.equal(merged.state().issue.status, 'rollout');
  assert.deepEqual(merged.state().wakeups.map(w => w.instruction.startsWith('[factory-wakeup:guard')), [true]);

  const legacy = fixture(stateWith({
    issue: { status: 'verify', description: FIELDS().replace('- merge: agent\n', '') },
  }));
  assert.equal(legacy.run(['route', 't-1', 'pass']).to, 'merge',
    'pre-existing tickets without merge still route as merge: agent');
});

test('route refuses an integration parent advancing while a linked child is still open', () => {
  const f = fixture(stateWith({
    issue: { status: 'implement' },
    children: { stages: [], unstaged: [{ id: 'c-1', identifier: 'MIR-2', status: 'in_progress' }], total: 1 },
  }));
  assert.throws(() => f.run(['route', 't-1', 'green']),
    err => /integration parent has 1 open child ticket\(s\) and cannot advance to "review"/.test(String(err.stderr || err.message)));
  const s = f.state();
  assert.equal(s.issue.status, 'implement');
  assert.ok(!s.calls.some(c => /issue status/.test(c)), 'a refused parent advance does not move the ticket');

  const doneChild = fixture(stateWith({
    issue: { status: 'implement' },
    children: { stages: [], unstaged: [{ id: 'c-1', status: 'done', status_category: 'done' }], total: 1 },
  }));
  assert.equal(doneChild.run(['route', 't-1', 'green']).to, 'review',
    'the parent advances once every child is terminal');
});

test('route closes a child ticket at done when its PR merges into the integration parent branch', () => {
  const f = fixture(stateWith({
    issue: { status: 'merge', description: FIELDS({ deploy: 'yes', verify: 'yes' }), parent_issue_id: 'p-1' },
  }));
  const routed = f.run(['route', 't-1', 'merged']);
  assert.equal(routed.to, 'done');
  assert.equal(f.state().issue.status, 'done');
  assert.deepEqual(f.state().wakeups, []);
});

test('route clears wakeups when a terminal move completes and no-ops an advanced wakeup', () => {
  const f = fixture(stateWith({ issue: { status: 'merge', description: FIELDS() } }));
  f.run(['wake', 't-1']);
  const done = f.run(['route', 't-1', 'merged']);
  assert.equal(done.to, 'done');
  assert.equal(f.state().issue.status, 'done');
  assert.deepEqual(f.state().wakeups, [], 'terminal tickets carry no factory-owned wakeups');

  const s = f.state();
  s.calls = [];
  f.saveState(s);
  const noop = f.run(['route', 't-1', 'already-merged']);
  assert.equal(noop.moved, false);
  assert.equal(noop.reason, 'live state advanced');
  assert.ok(!f.state().calls.some(c => /issue status/.test(c)), 'advanced wakeup no-ops without a move');
});

test('route refuses a stale wakeup whose outcome is not valid from the live status', () => {
  const f = fixture(stateWith({ issue: { status: 'review' } }));
  assert.throws(() => f.run(['route', 't-1', 'merged']),
    err => /stale wakeup or invalid outcome "merged" for status "review"/.test(String(err.stderr || err.message)));
  const s = f.state();
  assert.equal(s.issue.status, 'review');
  assert.ok(!s.calls.some(c => /issue status/.test(c)));
});

test('route scoped return tokens resume only their own return block and reapply substitution', () => {
  const waiting = fixture(stateWith({
    issue: {
      status: 'human_reply',
      description: `${FIELDS()}\n## Waiting\n\npending item\nreturn: spec\n`,
    },
  }));
  assert.equal(waiting.run(['route', 't-1', 'reply-returned']).to, 'spec');

  const host = fixture(stateWith({
    issue: {
      status: 'host',
      description: `${FIELDS({ implement: 'human' })}\n## Host request\n\nreturn: implement\n`,
    },
  }));
  assert.equal(host.run(['route', 't-1', 'host-returned']).to, 'human_implement',
    'host-returned reapplies field-to-route substitution');

  const noBlockedRoute = fixture(stateWith({
    issue: {
      status: 'implement',
      description: `${FIELDS()}\n## Blocked\n\nAction: wait for MIR-2\nreturn: plan\n`,
    },
  }));
  assert.throws(() => noBlockedRoute.run(['route', 't-1', 'blocked']),
    err => /stale wakeup or invalid outcome "blocked" for status "implement"/.test(String(err.stderr || err.message)));
  assert.throws(() => noBlockedRoute.run(['route', 't-1', 'unblocked']),
    err => /stale wakeup or invalid outcome "unblocked" for status "implement"/.test(String(err.stderr || err.message)));
  assert.equal(noBlockedRoute.state().issue.status, 'implement');
  assert.ok(!noBlockedRoute.state().calls.some(c => /issue status/.test(c)),
    'blocked and unblocked cannot move the ticket');

  const triage = fixture(stateWith({
    issue: {
      status: 'human_triage',
      description: `${FIELDS()}\n## Human request\n\nreturn: review\n`,
    },
  }));
  assert.equal(triage.run(['route', 't-1', 'human-request-returned']).to, 'review');
});

test('route conflict routes only while the live PR still conflicts and from any active column', () => {
  const conflicting = [{ state: 'open', mergeable: 'conflicting', merge_state_status: 'dirty' }];
  for (const status of ['backlog', 'review', 'verify', 'human_merge', 'merge']) {
    const f = fixture(stateWith({
      issue: { status, description: FIELDS() },
      pull_requests: { pull_requests: conflicting },
    }));
    const result = f.run(['route', 't-1', 'conflict']);
    assert.equal(result.from, status);
    assert.equal(result.to, 'implement', `${status} conflict routes to implement`);
    assert.equal(f.state().issue.status, 'implement');
  }
  const human = fixture(stateWith({
    issue: { status: 'review', description: FIELDS({ implement: 'human' }) },
    pull_requests: { pull_requests: conflicting },
  }));
  assert.equal(human.run(['route', 't-1', 'conflict']).to, 'human_implement');

  const alreadyReworking = fixture(stateWith({
    issue: { status: 'implement' },
    pull_requests: { pull_requests: conflicting },
  }));
  const same = alreadyReworking.run(['route', 't-1', 'conflict']);
  assert.equal(same.moved, false);
  assert.equal(alreadyReworking.state().issue.status, 'implement');

  const staleDone = fixture(stateWith({ issue: { status: 'done' } }));
  const stale = staleDone.run(['route', 't-1', 'conflict']);
  assert.equal(stale.moved, false);
  assert.equal(stale.reason, 'live state advanced');
  assert.ok(!staleDone.state().calls.some(c => /issue status/.test(c)), 'a stale conflict wakeup no-ops');
});

test('route conflict no-ops when the PR is resolved or gone and accepts forge snapshot shapes', () => {
  const resolved = fixture(stateWith({
    issue: { status: 'review' },
    pull_requests: { pull_requests: [{ state: 'open', mergeable: 'mergeable', merge_state_status: 'clean' }] },
  }));
  const resolvedResult = resolved.run(['route', 't-1', 'conflict']);
  assert.equal(resolvedResult.moved, false);
  assert.equal(resolvedResult.reason, 'conflict no longer present');
  assert.equal(resolved.state().issue.status, 'review');
  assert.ok(!resolved.state().calls.some(c => /issue status/.test(c)));

  const gone = fixture(stateWith({
    issue: { status: 'review' },
    pull_requests: { pull_requests: [{ state: 'closed' }] },
  }));
  assert.equal(gone.run(['route', 't-1', 'conflict']).reason, 'conflict no longer present');

  const snapshotShapes = [
    { provider: 'forgejo', state: 'open', mergeable_state: 'dirty' },
    { provider: 'gitea', state: 'draft', merge_state_status: 'dirty' },
    { provider: 'gitlab', state: 'open', mergeable: 'conflicting' },
    { provider: 'forgejo', state: 'open' },
  ];
  for (const pr of snapshotShapes) {
    const f = fixture(stateWith({
      issue: { status: 'review' },
      pull_requests: { pull_requests: [pr] },
    }));
    assert.equal(f.run(['route', 't-1', 'conflict']).to, 'implement',
      `confirmed conflict routes for ${JSON.stringify(pr)}`);
  }
});

test('route already-merged closes only from approved gates and routes pre-gate columns to human triage', () => {
  for (const status of ['merge', 'human_merge']) {
    const f = fixture(stateWith({ issue: { status, description: FIELDS() } }));
    const result = f.run(['route', 't-1', 'already-merged']);
    assert.equal(result.from, status);
    assert.equal(result.to, 'done', `${status} already-merged closes the ticket`);
    assert.equal(f.state().issue.status, 'done');
  }
  const deploy = fixture(stateWith({
    issue: { status: 'merge', description: FIELDS({ deploy: 'yes' }) },
  }));
  assert.equal(deploy.run(['route', 't-1', 'already-merged']).to, 'rollout');

  for (const status of ['backlog', 'todo', 'triage', 'spec', 'plan', 'implement', 'review',
    'verify', 'human_implement', 'host', 'human_triage', 'human_reply']) {
    const f = fixture(stateWith({ issue: { status, description: FIELDS({ deploy: 'yes' }) } }));
    const result = f.run(['route', 't-1', 'already-merged']);
    assert.equal(result.from, status);
    assert.equal(result.to, 'human_triage',
      `${status} cannot close a merged PR without the approved gates`);
    assert.equal(f.state().issue.status, 'human_triage');
  }
  const mismatch = fixture(stateWith({ issue: { status: 'review', description: FIELDS() } }));
  assert.equal(mismatch.run(['route', 't-1', 'head-mismatch']).to, 'human_triage');

  const advanced = fixture(stateWith({ issue: { status: 'done' } }));
  const stale = advanced.run(['route', 't-1', 'already-merged']);
  assert.equal(stale.moved, false);
  assert.equal(stale.reason, 'live state advanced');
  assert.ok(!advanced.state().calls.some(c => /issue status/.test(c)));
});

test('route refuses terminal return columns and stale completion wakeups from other columns', () => {
  const terminalReturn = fixture(stateWith({
    issue: {
      status: 'human_reply',
      description: `${FIELDS()}\n## Waiting\n\nAction: answer\nreturn: done\n`,
    },
  }));
  assert.throws(() => terminalReturn.run(['route', 't-1', 'reply-returned']),
    err => /not a returnable non-terminal column/.test(String(err.stderr || err.message)));
  assert.equal(terminalReturn.state().issue.status, 'human_reply');
  assert.ok(!terminalReturn.state().calls.some(c => /issue status/.test(c)));

  const mergeReturn = fixture(stateWith({
    issue: {
      status: 'human_reply',
      description: `${FIELDS({ risk: 'high', verify: 'yes' })}\n## Waiting\n\nAction: answer\nreturn: merge\n`,
    },
  }));
  assert.equal(mergeReturn.run(['route', 't-1', 'reply-returned']).to, 'verify',
    'return: merge reapplies verify substitution');

  const crossColumn = fixture(stateWith({
    issue: {
      status: 'host',
      description: `${FIELDS()}\n## Waiting\n\nAction: answer\nreturn: review\n`,
    },
  }));
  assert.throws(() => crossColumn.run(['route', 't-1', 'reply-returned']),
    err => /stale wakeup or invalid outcome "reply-returned" for status "host"/.test(String(err.stderr || err.message)));
  assert.equal(crossColumn.state().issue.status, 'host');

  const advanced = fixture(stateWith({ issue: { status: 'done' } }));
  const noop = advanced.run(['route', 't-1', 'reply-returned']);
  assert.equal(noop.moved, false);
  assert.equal(noop.reason, 'live state advanced');
  assert.ok(!advanced.state().calls.some(c => /issue status/.test(c)));
});

test('route refuses ambiguous or fenced return keys and fails closed on missing fields', () => {
  const ambiguous = fixture(stateWith({
    issue: {
      status: 'human_reply',
      description: `${FIELDS()}\n## Waiting\n\nreturn: spec\nreturn: plan\n`,
    },
  }));
  assert.throws(() => ambiguous.run(['route', 't-1', 'reply-returned']),
    err => /ambiguous return: key/.test(String(err.stderr || err.message)));

  const fenced = fixture(stateWith({
    issue: {
      status: 'host',
      description: `${FIELDS()}\n## Host request\n\nreturn: review\n\n\`\`\`\nreturn: done\n\`\`\`\n`,
    },
  }));
  assert.equal(fenced.run(['route', 't-1', 'host-returned']).to, 'review',
    'a fenced snippet cannot supply the return key');

  const noFields = fixture(stateWith({
    issue: { status: 'review', description: '## Request\n\nno fields block\n' },
  }));
  assert.throws(() => noFields.run(['route', 't-1', 'satisfied']),
    err => /no ## Fields block/.test(String(err.stderr || err.message)));
  assert.equal(noFields.state().issue.status, 'review');
  assert.ok(!noFields.state().calls.some(c => /issue status/.test(c)));

  const partialFields = fixture(stateWith({
    issue: {
      status: 'review',
      description: '## Fields\n\n- lane: fast\n- risk: low\n',
    },
  }));
  assert.throws(() => partialFields.run(['route', 't-1', 'satisfied']),
    err => /missing deploy/.test(String(err.stderr || err.message)));
  assert.equal(partialFields.state().issue.status, 'review');
});

test('wake converges a drifted pr-checks expiry and leaves unknown factory-like headers alone', () => {
  const state = stateWith({
    issue: { status: 'merge' },
    pull_requests: { pull_requests: [{ state: 'open', checks_running: 1, checks_total: 1 }] },
  });
  const rules = desiredWakeups({
    ticket: state.issue,
    agents: AGENTS,
    wakeups: [],
    pullRequests: state.pull_requests,
    children: state.children,
  });
  const guard = rules.find(r => r.name === 'guard');
  const checks = rules.find(r => r.name === 'pr-checks');
  const seed = id => ({
    id, issue_id: 't-1', kind: 'event', mode: 'continuous', agent_id: 'ag-merge',
    event_types: [], condition: { type: 'pull_request', event: 'checks' },
    instruction: checks.instruction, expiry_seconds: 7200, enabled: true, disabled_at: null,
    created_at: '2026-01-01T00:00:00Z',
  });
  state.wakeups = [
    {
      id: 'w-guard', issue_id: 't-1', kind: 'event', mode: 'continuous', agent_id: 'ag-triage',
      event_types: ['task.failed', 'task.cancelled'], condition: null,
      instruction: guard.instruction, enabled: true, disabled_at: null,
      created_at: '2026-01-01T00:00:00Z',
    },
    seed('w-checks'),
  ];
  const f = fixture(state);
  const result = f.run(['wake', 't-1']);
  assert.equal(result.status, 'applied');
  assert.ok(result.operations.includes('update pr-checks w-checks'));
  const checksAfter = f.state().wakeups.find(w => w.id === 'w-checks');
  assert.equal(checksAfter.expiry_seconds, null, 'persistent watchers carry no expiry');
  assert.equal(checksAfter.mode, 'continuous');
  assert.deepEqual(f.run(['wake', 't-1']).operations, []);
});

test('wake re-arms consumed persistent watchers in place and removes them only on a terminal ticket', () => {
  const f = fixture(stateWith({
    issue: { status: 'review' },
    pull_requests: { pull_requests: [{ state: 'open' }] },
  }));
  f.run(['wake', 't-1']);
  let s = f.state();
  assert.equal(s.wakeups.length, 3);
  for (const w of s.wakeups) { w.enabled = false; w.disabled_at = '2026-01-02T00:00:00Z'; }
  s.calls = [];
  f.saveState(s);
  const rearmed = f.run(['wake', 't-1']);
  assert.equal(rearmed.status, 'applied');
  assert.ok(!rearmed.operations.some(op => /^create /.test(op)),
    'existing watchers are re-armed in place instead of duplicated');
  const after = f.state();
  assert.equal(after.wakeups.length, 3);
  assert.ok(after.wakeups.every(w => w.enabled === true && w.disabled_at === null && w.mode === 'continuous'),
    'every factory-owned watcher stays alive and continuous');

  const conflictWakeup = after.wakeups.find(w => w.instruction.startsWith('[factory-wakeup:pr-conflicts'));
  conflictWakeup.paused_reason = 'max_fires';
  const guardWakeup = after.wakeups.find(w => w.instruction.startsWith('[factory-wakeup:guard'));
  guardWakeup.paused_reason = 'max_fires';
  f.saveState(after);
  const resumed = f.run(['wake', 't-1']);
  assert.equal(resumed.status, 'applied');
  assert.ok(resumed.operations.some(op => op.startsWith('update pr-conflicts ')),
    'a paused watcher is re-armed');
  assert.ok(!resumed.operations.some(op => op.startsWith('update guard ')),
    'a guard paused at the circuit breaker is left paused');
  const resumedState = f.state();
  assert.equal(resumedState.wakeups.find(w => w.id === conflictWakeup.id).paused_reason, null);
  assert.equal(resumedState.wakeups.find(w => w.id === guardWakeup.id).paused_reason, 'max_fires');

  guardWakeup.paused_reason = null;
  const cleanResumed = f.state();
  cleanResumed.wakeups.find(w => w.id === guardWakeup.id).paused_reason = null;
  cleanResumed.issue.status = 'done';
  f.saveState(cleanResumed);
  const cleared = f.run(['wake', 't-1']);
  assert.equal(cleared.status, 'applied');
  assert.deepEqual(f.state().wakeups, [], 'terminal tickets carry no factory-owned wakeups');
});

test('wake matches the platform-normalized checks_finished condition event', () => {
  const f = fixture(stateWith({
    issue: { status: 'merge' },
    pull_requests: { pull_requests: [{ state: 'open' }] },
  }));
  f.run(['wake', 't-1']);
  const s = f.state();
  const checks = s.wakeups.find(w => w.instruction.startsWith('[factory-wakeup:pr-checks'));
  assert.deepEqual(checks.condition, { type: 'pull_request', event: 'checks_finished' },
    'the fake mirrors Multica storing --until-pr checks as checks_finished');
  f.saveState(s);
  const result = f.run(['wake', 't-1']);
  assert.equal(result.status, 'configured');
  assert.deepEqual(result.operations, [],
    'the platform checks_finished event matches the desired checks watcher');
});

test('field validates and writes the fields block plus a one-line reason, cleaning temp files', () => {
  const f = fixture();
  const result = f.run(['field', 't-1', 'set', 'risk', 'high', '--reason', 'touches auth [see](mention://member/x)']);
  assert.equal(result.status, 'applied');
  assert.equal(result.from, 'low');
  assert.equal(result.to, 'high');
  const s = f.state();
  assert.equal(parseFields(s.issue.description).risk, 'high');
  assert.match(s.issue.description, /## Field revisions[\s\S]*- risk low -> high: touches auth/);
  assert.ok(!s.issue.description.includes('[see](mention://member/x)'), 'reason markdown and mention links are escaped');
  assert.ok(s.calls.some(c => c.includes('issue update t-1 --description-file')));
  assert.equal(s.issue.description_revision, 2);
  assert.deepEqual(readdirSync(f.workdir).filter(x => x.startsWith('.factory-flow-')), [],
    'temporary description file is removed');
  assert.deepEqual(s.files.length, 1);

  const noop = f.run(['field', 't-1', 'set', 'risk', 'high', '--reason', 'same value']);
  assert.equal(noop.status, 'configured');

  const merge = f.run(['field', 't-1', 'set', 'merge', 'human', '--reason', 'human will merge this change']);
  assert.equal(merge.status, 'applied');
  assert.equal(merge.from, 'agent');
  assert.equal(merge.to, 'human');
  assert.equal(parseFields(f.state().issue.description).merge, 'human');
  assert.match(f.state().issue.description, /- merge agent -> human: human will merge this change/);
});

test('field repairs a pre-existing fields block without merge', () => {
  const legacy = FIELDS().replace('- merge: agent\n', '');
  const f = fixture(stateWith({ issue: { description: legacy } }));
  const result = f.run(['field', 't-1', 'set', 'merge', 'human', '--reason', 'human will merge']);
  assert.equal(result.status, 'applied');
  assert.equal(result.from, 'agent');
  assert.equal(result.to, 'human');
  const description = f.state().issue.description;
  assert.match(description, /- merge: human/);
  assert.equal(parseFields(description).merge, 'human');
  assert.match(description, /- merge agent -> human: human will merge/);
});

test('field rejects unknown keys, invalid values and a missing reason before writing', () => {
  const f = fixture();
  assert.throws(() => f.run(['field', 't-1', 'set', 'risk', 'maybe', '--reason', 'x']),
    err => /invalid risk value/.test(String(err.stderr || err.message)));
  assert.throws(() => f.run(['field', 't-1', 'set', 'merge', 'maybe', '--reason', 'x']),
    err => /invalid merge value/.test(String(err.stderr || err.message)));
  assert.throws(() => f.run(['field', 't-1', 'set', 'bogus', 'yes', '--reason', 'x']),
    err => /unknown field/.test(String(err.stderr || err.message)));
  assert.throws(() => f.run(['field', 't-1', 'set', 'risk', 'high']),
    err => /--reason/.test(String(err.stderr || err.message)));
  assert.ok(!f.state().calls.some(c => c.includes('issue update')));
});

// ---------- baseline, amendments and acceptance ----------

import { createHash } from 'node:crypto';

const normalize = s => s.normalize('NFC').replace(/\s+/g, ' ').trim();
const digestOf = (label, a, b) => createHash('sha256')
  .update(`## ${label[0]}\n${normalize(a)}\n## ${label[1]}\n${normalize(b)}`, 'utf8').digest('hex');

function sections({ request = 'Do the change.', decisions = 'Keep the change.', plan = 'Do the step.', acceptance = '- AC-1: The change is delivered. — check: `npm test`', extra = '' } = {}) {
  return `${FIELDS().split('\n\n## Request')[0]}\n\n## Request\n\n${request}\n\n## Decisions\n\n${decisions}\n\n## Plan\n\n${plan}\n\n## Acceptance\n\n${acceptance}\n${extra}`;
}

function baselineFor(body, pairs = ['request-decisions', 'plan-acceptance']) {
  return captureBaseline(body, pairs).description;
}

test('baseline digests follow the normalized SHA-256 pair shape', () => {
  const body = sections();
  const captured = captureBaseline(body, ['request-decisions', 'plan-acceptance']);
  assert.equal(captured.changed, true);
  assert.equal(captured.digests['request-decisions'],
    `sha256:${digestOf(['Request', 'Decisions'], 'Do the change.', 'Keep the change.')}`);
  assert.equal(captured.digests['plan-acceptance'],
    `sha256:${digestOf(['Plan', 'Acceptance'], 'Do the step.', '- AC-1: The change is delivered. — check: `npm test`')}`);
  assert.match(captured.description, /## Baseline\n\n- request-decisions: sha256:[0-9a-f]{64}\n- plan-acceptance: sha256:[0-9a-f]{64}/);
  assert.equal(captureBaseline(captured.description, ['request-decisions', 'plan-acceptance']).changed, false,
    'a second capture is idempotent');
});

test('baseline normalization is invariant to whitespace and NFC and sensitive to token changes', () => {
  const base = sections();
  const baseDigests = captureBaseline(base, ['request-decisions', 'plan-acceptance']).digests;
  const variants = [
    sections({ request: '  Do   the\n\nchange.  ', decisions: 'Keep the   change.', plan: 'Do\nthe step.' }),
    sections({ request: 'Do the change.', decisions: 'Keep the change.', plan: 'Do the step.', acceptance: '- AC-1:   The change is delivered.   —   check:   `npm test`' }),
    sections({ request: 'Do\u00a0the change.', decisions: 'Keep\u00a0the change.', plan: 'Do\u00a0the step.' }),
  ];
  for (const variant of variants) {
    assert.deepEqual(captureBaseline(variant, ['request-decisions', 'plan-acceptance']).digests, baseDigests);
    assert.equal(checkBaseline(baselineFor(base)).ok, true);
  }
  const reflow = baselineFor(base).replace('Do the change.', '  Do   the\n\nchange.  ');
  assert.equal(checkBaseline(reflow).ok, true, 'checkBaseline passes on a whitespace-only reflow');
  const changed = sections({ request: 'Do the other change.' });
  const changedDigests = captureBaseline(changed, ['request-decisions', 'plan-acceptance']).digests;
  assert.notEqual(changedDigests['request-decisions'], baseDigests['request-decisions'],
    'a token change changes the request-decisions digest');
  assert.equal(changedDigests['plan-acceptance'], baseDigests['plan-acceptance'],
    'a Request change leaves the plan-acceptance digest alone');
  const nfcBodies = ['Café', 'Cafe\u0301'].map(word => sections({ request: `Change ${word}.` }));
  assert.equal(captureBaseline(nfcBodies[0], ['request-decisions']).digests['request-decisions'],
    captureBaseline(nfcBodies[1], ['request-decisions']).digests['request-decisions'],
    'NFC normalization makes composed and decomposed forms equal');
});

test('baseline check fails closed with the offending section or row named', () => {
  const body = sections();
  const withBaseline = baselineFor(body);
  assert.equal(checkBaseline(withBaseline).ok, true);
  assert.throws(() => checkBaseline(body), /missing ## Baseline block/);
  assert.throws(() => checkBaseline(withBaseline.replace('Do the change.', 'Do another change.')),
    /unrecorded change in ## Request \/ ## Decisions/);
  assert.throws(() => checkBaseline(withBaseline.replace(/request-decisions: sha256:[0-9a-f]{64}/, 'request-decisions: not-a-digest')),
    /malformed digest for request-decisions in ## Baseline/);
  assert.throws(() => checkBaseline(`${withBaseline}\n## Amendments\n\n- A-1: broken row\n`),
    /malformed amendment row A-1 in ## Amendments/);
});

test('acceptance ids are unique and ascending and vague checks fail', () => {
  assert.deepEqual(parseAcceptance(sections()), [
    { id: 'AC-1', n: 1, criterion: 'The change is delivered.', check: '`npm test`' },
  ]);
  assert.equal(parseAcceptance(sections({ acceptance: '- AC-1: One. — check: inspect: README.md and AGENTS.md' }))[0].check,
    'inspect: README.md and AGENTS.md');
  assert.throws(() => parseAcceptance(sections({ acceptance: '- AC-2: First. — check: `npm test`\n- AC-1: Out of order. — check: `npm test`' })),
    /AC-1 in ## Acceptance must be unique and ascending/);
  assert.equal(parseAcceptance(sections({ acceptance: '- AC-1: One. — check: `npm test`\n- AC-3: Gap. — check: `npm test`' })).length, 2,
    'ascending ids remain valid without a contiguous gap check');
  assert.throws(() => parseAcceptance(sections({ acceptance: '- AC-1: One. — check: looks good' })),
    /acceptance criterion AC-1 in ## Acceptance has a vague check/);
  assert.throws(() => parseAcceptance(sections({ acceptance: '- AC: missing id — check: `npm test`' })),
    /malformed acceptance row in ## Acceptance/);
  assert.throws(() => parseAcceptance(sections({ acceptance: '- AC-1: One. — check: inspect:' })),
    /acceptance criterion AC-1 in ## Acceptance has an empty or vague inspect clause/);
  assert.throws(() => parseAcceptance(sections({ acceptance: '' })),
    /## Acceptance has no acceptance criteria/);
});

test('amendments record a reasoned change and material rows require approval', () => {
  const body = sections();
  const withBaseline = baselineFor(body);
  const changedNoBaseline = sections({ request: 'Do the amended change.' });
  const newDigest = captureBaseline(changedNoBaseline, ['request-decisions']).digests['request-decisions'];
  const changed = withBaseline.replace('Do the change.', 'Do the amended change.');
  const row = (over = {}) => `- A-1: ${over.change ?? 'Clarify the request.'} — reason: ${over.reason ?? 'Matches the review.'} — pair: request-decisions — material: ${over.material ?? 'no'} — approved: ${over.approved ?? 'none'} — digest: ${over.digest ?? newDigest}`;
  const amended = `${changed.replace(/\s+$/, '')}\n\n## Amendments\n\n${row()}\n`;
  const result = checkBaseline(amended);
  assert.equal(result.ok, true);
  assert.equal(parseAmendments(amended)[0].id, 'A-1');
  assert.equal(parseAmendments(amended)[0].material, 'no');
  assert.throws(() => checkBaseline(`${changed.replace(/\s+$/, '')}\n\n## Amendments\n\n${row({ reason: '' })}\n`),
    /amendment A-1 in ## Amendments is missing a reason/);
  assert.throws(() => checkBaseline(`${changed.replace(/\s+$/, '')}\n\n## Amendments\n\n${row({ material: 'yes' })}\n`),
    /amendment A-1 in ## Amendments is material and has no human approval/);
  for (const placeholder of ['None.', 'n/a', 'TBD', 'yes', '  pending  ', 'approved.', 'no', 'false', 'rejected', 'declined', 'denied', 'not approved']) {
    assert.throws(() => checkBaseline(`${changed.replace(/\s+$/, '')}\n\n## Amendments\n\n${row({ material: 'yes', approved: placeholder })}\n`),
      /amendment A-1 in ## Amendments is material and has no human approval/,
      `placeholder approval "${placeholder}" is refused`);
  }
  assert.equal(checkBaseline(`${changed.replace(/\s+$/, '')}\n\n## Amendments\n\n${row({ material: 'yes', approved: 'human comment 42' })}\n`).ok, true);
  assert.throws(() => checkBaseline(`${withBaseline.replace(/\s+$/, '')}\n\n## Amendments\n\n${row({ digest: 'sha256:nope' })}\n`),
    /malformed digest for amendment A-1 in ## Amendments/);
  assert.throws(() => parseAmendments(`${withBaseline}\n## Amendments\n\n${row()}\n- A-1: duplicate — reason: x — pair: request-decisions — material: no — approved: none — digest: sha256:${'0'.repeat(64)}\n`),
    /amendment id A-1 in ## Amendments must be unique and increasing/);
  assert.throws(() => parseAmendments(`${withBaseline}\n## Amendments\n\n- A-2: second — reason: x — pair: request-decisions — material: no — approved: none — digest: sha256:${'0'.repeat(64)}\n- A-1: first — reason: y — pair: request-decisions — material: no — approved: none — digest: sha256:${'0'.repeat(64)}\n`),
    /amendment id A-1 in ## Amendments must be unique and increasing/);
});

test('amendment rows parse linearly and fail closed on a long malformed row', () => {
  const withBaseline = baselineFor(sections());
  const row = `- A-1: x${' — reason: y'.repeat(8000)}`;
  const started = performance.now();
  assert.throws(() => parseAmendments(`${withBaseline}\n## Amendments\n\n${row}\n`),
    /malformed amendment row A-1 in ## Amendments/);
  assert.ok(performance.now() - started < 1500, 'malformed amendment line does not stall parsing');
});

test('baseline capture and route fail closed when the readback digest differs', () => {
  const capture = fixture(stateWith({
    issue: { description: sections() },
    tamperUpdatePair: 'request-decisions',
  }));
  assert.throws(() => capture.run(['baseline', 'capture', 't-1', 'request-decisions']),
    err => /baseline capture for request-decisions read back sha256:0{64} instead of sha256:[0-9a-f]{64}/.test(String(err.stderr || err.message)));

  const route = fixture(stateWith({
    issue: { status: 'spec', description: sections({ acceptance: '' }) },
    tamperUpdatePair: 'request-decisions',
  }));
  assert.throws(() => route.run(['route', 't-1', 'go-plan']),
    err => /baseline capture for request-decisions read back sha256:0{64} instead of sha256:[0-9a-f]{64}/.test(String(err.stderr || err.message)));
  const state = route.state();
  assert.equal(state.issue.status, 'spec', 'a mismatched baseline readback does not move the ticket');
  assert.ok(!state.calls.some(c => c.includes('issue status t-1 plan')));
});

test('baseline command prints per-action usage and rejects an unexpected positional on check', () => {
  const f = fixture(stateWith({ issue: { description: sections() } }));
  assert.throws(() => f.run(['baseline']),
    err => /baseline capture <ticket>/.test(String(err.stderr || err.message))
      && /baseline check <ticket>/.test(String(err.stderr || err.message))
      && !/unknown baseline action/.test(String(err.stderr || err.message)));
  assert.throws(() => f.run(['baseline', 'bogus', 't-1']),
    err => /unknown baseline action "bogus"/.test(String(err.stderr || err.message)));
  assert.throws(() => f.run(['baseline', 'check', 't-1', 'request-decisions']),
    err => /baseline check <ticket>/.test(String(err.stderr || err.message))
      && !/baseline capture/.test(String(err.stderr || err.message)));
  assert.throws(() => f.run(['baseline', 'capture', 't-1', 'bogus']),
    err => /unknown baseline pair "bogus"[\s\S]*baseline capture <ticket> \[request-decisions\|plan-acceptance\|both\]/.test(String(err.stderr || err.message)));
  const captured = f.run(['baseline', 'capture', 't-1']);
  assert.equal(captured.status, 'applied');
  assert.deepEqual(captured.pairs, ['request-decisions', 'plan-acceptance'],
    'an omitted pair defaults to both');
});

test('route captures baseline digests for spec go-*, plan complete and fast-lane implement', () => {
  const spec = fixture(stateWith({
    issue: { status: 'spec', description: FIELDS({ lane: 'design' }) },
  }));
  const go = spec.run(['route', 't-1', 'go-plan']);
  assert.equal(go.to, 'plan');
  let state = spec.state();
  assert.equal(state.issue.status, 'plan');
  const baseline = parseBaseline(state.issue.description);
  assert.ok(baseline['request-decisions']);
  assert.equal(baseline['plan-acceptance'], undefined, 'spec go captures only request-decisions');
  assert.ok(state.calls.some(c => c.includes('issue update t-1 --description-file')));
  assert.ok(state.calls.some(c => c.includes('--description-base-revision 1')));
  assert.ok(state.issue.description.includes('## Acceptance'), 'unrelated sections stay intact');
  assert.equal(checkBaseline(state.issue.description).ok, true);

  const plan = spec.run(['route', 't-1', 'complete']);
  assert.equal(plan.to, 'implement');
  state = spec.state();
  assert.equal(parseBaseline(state.issue.description)['request-decisions'], baseline['request-decisions']);
  assert.ok(parseBaseline(state.issue.description)['plan-acceptance']);
  assert.equal(checkBaseline(state.issue.description).ok, true);

  const fast = fixture(stateWith({ issue: { status: 'implement', description: FIELDS() } }));
  const green = fast.run(['route', 't-1', 'green']);
  assert.equal(green.to, 'review');
  const fastBaseline = parseBaseline(fast.state().issue.description);
  assert.ok(fastBaseline['request-decisions']);
  assert.ok(fastBaseline['plan-acceptance']);
  assert.equal(checkBaseline(fast.state().issue.description).ok, true);

  const fastNoPlan = fixture(stateWith({
    issue: {
      status: 'implement',
      description: FIELDS().replace(/## Plan\n\nDo the step\.\n\n/, ''),
    },
  }));
  assert.equal(fastNoPlan.run(['route', 't-1', 'green']).to, 'review');
  assert.ok(parseBaseline(fastNoPlan.state().issue.description)['plan-acceptance'],
    'a fast-lane change with no ## Plan section still captures plan-acceptance');
});

test('baseline capture preserves unrelated blocks, is idempotent and refuses an unrecorded edit', () => {
  const body = `${sections({ extra: '\n## Notes\n\nKeep this block.\n' })}`;
  const f = fixture(stateWith({
    issue: { description: body },
  }));
  const first = f.run(['baseline', 'capture', 't-1', 'both']);
  assert.equal(first.status, 'applied');
  const afterFirst = f.state();
  assert.ok(afterFirst.issue.description.includes('## Notes\n\nKeep this block.'), 'unrelated block preserved');
  assert.match(afterFirst.issue.description, /## Baseline/);
  assert.equal(afterFirst.issue.description_revision, 2);
  assert.ok(afterFirst.calls.some(c => c.includes('--description-base-revision 1')));
  assert.deepEqual(f.state().files.length, 1);

  const callsBefore = f.state().calls.length;
  const second = f.run(['baseline', 'capture', 't-1', 'both']);
  assert.equal(second.status, 'configured');
  assert.deepEqual(second.operations, []);
  assert.equal(f.state().calls.filter(c => c.includes('issue update')).length, 1,
    'second capture writes nothing');
  assert.ok(f.state().calls.length > callsBefore);

  const state = f.state();
  state.issue.description = state.issue.description.replace('Do the change.', 'Do the edited change.');
  state.calls = [];
  f.saveState(state);
  assert.throws(() => f.run(['baseline', 'capture', 't-1', 'both']),
    err => /conflicting body edit in ## Request \/ ## Decisions/.test(String(err.stderr || err.message)));
  assert.ok(!f.state().calls.some(c => c.includes('issue update')),
    'an unrecorded body edit is not captured over');

  const changed = sections({ request: 'Do the edited change.' });
  const newDigest = captureBaseline(changed, ['request-decisions']).digests['request-decisions'];
  state.issue.description = `${state.issue.description.replace(/\s+$/, '')}\n\n## Amendments\n\n- A-1: Clarify the request. — reason: review finding. — pair: request-decisions — material: no — approved: none — digest: ${newDigest}\n`;
  f.saveState(state);
  const amendedCapture = f.run(['baseline', 'capture', 't-1', 'both']);
  assert.equal(amendedCapture.status, 'configured',
    'a recorded amendment makes the edit acceptable without overwriting the baseline');
  assert.equal(amendedCapture.digests['request-decisions'], newDigest,
    'capture reports the amended chain digest');
  assert.equal(f.run(['baseline', 'check', 't-1']).ok, true);

  const material = fixture(stateWith({
    issue: {
      description: `${state.issue.description.replace(/\s+$/, '')}\n- A-2: Material change. — reason: needed. — pair: request-decisions — material: yes — approved: none — digest: ${newDigest}\n`,
    },
  }));
  assert.throws(() => material.run(['baseline', 'check', 't-1']),
    err => /amendment A-2 in ## Amendments is material and has no human approval/.test(String(err.stderr || err.message)));
});

test('computeDestination routes base-merged-clean to verify when verify runs and keeps merge otherwise', () => {
  const fields = { lane: 'fast', risk: 'low', deploy: 'no', verify: 'no', implement: 'agent', merge: 'agent', merge_mode: 'squash' };
  assert.equal(computeDestination('merge', 'base-merged-clean', fields), 'merge',
    'equal patch-id with no verify continues preflight in merge');
  assert.equal(computeDestination('merge', 'base-merged-clean', { ...fields, verify: 'yes' }), 'verify',
    'equal patch-id routes to verify when verify runs');
  assert.equal(computeDestination('merge', 'base-merged-clean', { ...fields, merge: 'human' }), 'human_merge');
  assert.equal(computeDestination('merge', 'base-merged', fields), 'review',
    'a different patch-id keeps base-merged as a full review round');
});
