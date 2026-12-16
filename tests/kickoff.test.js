import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT, loadDeclared, loadTemplate, readAsset } from '../scripts/config.js';
import { loadTable, renderTemplate } from '../scripts/route.js';
import { executeKickoff, kickoffText, planKickoff, readbackMarker } from '../scripts/kickoff.js';
import { HEARTBEAT, GUARD } from '../scripts/wake.js';
import { agentId, seats } from './support/routes.js';
import { id } from './support/platform.js';

const PLANNER = agentId('planner');
const WORKSPACE_URL = 'https://multica.ai/fixture';
const CATALOGUE = Object.values(loadTemplate('default').labels)
  .map((label, index) => ({ id: id(900 + index), name: label.name }));
const member = seats().members[0];

const epic = (overrides = {}) => ({
  id: id(840), identifier: 'MIR-840', title: 'Epic: fixture', status: 'backlog',
  status_category: 'backlog', parent_issue_id: null, assignee_type: 'agent', assignee_id: PLANNER,
  stage: null, revision: 3, description_revision: 0,
  description: 'Repo: miran248/multica-workspace\n\n## WHAT\n\nA fixture epic.\n',
  labels: [], properties: {}, ...overrides,
});
const specChild = (overrides = {}) => ({
  id: id(841), identifier: 'MIR-841', title: 'Spec: fixture', status: 'backlog',
  status_category: 'backlog', parent_issue_id: id(840), assignee_type: 'agent',
  assignee_id: PLANNER, stage: 1, revision: 2, description_revision: 0,
  description: 'Repo: miran248/multica-workspace\nKind: spec\n\n## GOAL\n\nA spec.\n',
  labels: [], properties: {}, ...overrides,
});
const staged = (...issues) => ({ stages: [{ stage: 1, issues }], unstaged: [] });
const epicChildren = (child = specChild()) => staged(child);

const plan = (inputs = {}) => planKickoff({
  issue: epic(), children: epicChildren(), liveLabels: CATALOGUE, members: seats().members,
  agents: seats().agents, comments: [], rules: [], childRules: {},
  selected: ['enhancement', 'has-human-release'], workspaceUrl: WORKSPACE_URL,
  catalog: loadTemplate('default'), table: loadTable(), declared: loadDeclared(), root: ROOT,
  ...inputs,
});

/** A platform double for the kickoff reads and writes: the epic and its children, the live label
 *  catalogue, the member roster, comments, wake rules and wakeup create/update, with every write
 *  moving the ticket's revision as the platform's does. */
function kickoffPlatform({
  issue = epic(), child = specChild(), liveLabels = CATALOGUE, members = seats().members,
  agents = seats().agents, comments = [], rules = {}, childRules = {}, runs = [],
} = {}) {
  const calls = [];
  const issues = new Map();
  const register = item => {
    issues.set(item.id, item);
    if (item.identifier) issues.set(item.identifier, item);
  };
  register(issue);
  register(child);
  const commentsByIssue = new Map([[issue.id, structuredClone(comments)], [child.id, []]]);
  const rulesByIssue = new Map();
  for (const [issueId, list] of Object.entries({ [issue.id]: rules, [child.id]: childRules }))
    rulesByIssue.set(issueId, structuredClone(Array.isArray(list) ? list : []));
  let nextComment = 1;
  let nextRule = 1;
  const flag = (args, name) => {
    const index = args.indexOf(`--${name}`);
    return index < 0 ? null : args[index + 1];
  };
  const held = reference => issues.get(reference);
  const bump = item => { item.revision = Number(item.revision ?? 0) + 1; };
  const seconds = value => ({ s: 1, m: 60, h: 3600, d: 86400 }[String(value).slice(-1)] * Number(String(value).slice(0, -1))) || null;
  const ruleFrom = (args, ruleId, issueId) => {
    const kind = flag(args, 'kind') ?? 'event';
    const mode = flag(args, 'mode') ?? (kind === 'event' ? 'once' : 'continuous');
    const until = flag(args, 'until-assignee');
    const event = flag(args, 'event');
    const every = flag(args, 'every');
    const [assigneeType, assigneeId] = until ? until.split(':') : [null, null];
    return {
      id: ruleId, issue_id: issueId, agent_id: flag(args, 'agent-id'), kind, mode,
      enabled: true, disabled_at: null, paused_reason: null,
      event_types: event ? String(event).split(',') : until ? ['issue.assignee_changed'] : [],
      instruction: flag(args, 'instruction'),
      interval_seconds: every ? seconds(every) : null,
      max_fires: flag(args, 'max-fires') === null ? null : Number(flag(args, 'max-fires')),
      fire_count: 0,
      condition: until ? { type: 'issue_field', field: 'assignee', assignee_type: assigneeType, assignee_id: assigneeId } : null,
    };
  };
  const runner = (workspace, ...args) => {
    calls.push(args);
    const [entity, action, sub] = args;
    if (entity === 'workspace' && action === 'get') return { id: 'ws', slug: 'fixture' };
    if (entity === 'workspace' && action === 'member' && sub === 'list') return { members };
    if (entity === 'agent' && action === 'list') return { agents };
    if (entity === 'label' && action === 'list') return { labels: structuredClone(liveLabels) };
    if (entity !== 'issue') throw new Error(`Unexpected command ${args.join(' ')}`);
    if (action === 'get') {
      const found = held(args[2]);
      if (!found) throw new Error(`Missing issue ${args[2]}`);
      return structuredClone(found);
    }
    if (action === 'children') {
      const children = held(args[2])?.id ?? args[2];
      return {
        stages: [{ stage: 1, issues: [structuredClone(issues.get(child.id))] }].filter(() => children === issue.id),
        unstaged: [],
      };
    }
    if (action === 'runs') return { runs: structuredClone(typeof runs === 'function' ? runs(args[2]) : runs) };
    if (action === 'comment' && sub === 'list')
      return { comments: structuredClone(commentsByIssue.get(args[3]) ?? []) };
    if (action === 'comment' && sub === 'add') {
      const target = held(args[3]);
      if (!target) throw new Error(`Missing issue ${args[3]}`);
      const content = readFileSync(flag(args, 'content-file'), 'utf8');
      const posted = { id: id(950 + nextComment++), content, created_at: '2026-12-15T15:30:00Z',
        ...(flag(args, 'parent') ? { parent_id: flag(args, 'parent') } : {}) };
      commentsByIssue.get(target.id).push(posted);
      bump(target);
      return { id: posted.id };
    }
    if (action === 'label' && sub === 'add') {
      const target = held(args[3]);
      const label = liveLabels.find(item => item.id === args[4]);
      if (!target || !label) throw new Error(`Unexpected label add ${args.join(' ')}`);
      if (!target.labels.some(item => (item?.name ?? item) === label.name)) target.labels.push(label.name);
      bump(target);
      return structuredClone(target);
    }
    if (action === 'edit-description') {
      const target = held(args[2]);
      const old = readFileSync(flag(args, 'old-file'), 'utf8');
      const next = readFileSync(flag(args, 'new-file'), 'utf8');
      const occurrences = String(target.description ?? '').split(old).length - 1;
      if (occurrences !== 1)
        throw new Error(`edit-description matched ${occurrences} times`);
      target.description = String(target.description ?? '').replace(old, next);
      target.description_revision = Number(target.description_revision ?? 0) + 1;
      bump(target);
      return structuredClone(target);
    }
    if (action === 'update') {
      const target = held(args[2]);
      const content = readFileSync(flag(args, 'description-file'), 'utf8');
      target.description = content;
      target.description_revision = Number(target.description_revision ?? 0) + 1;
      bump(target);
      return structuredClone(target);
    }
    if (action === 'status') {
      const target = held(args[2]);
      target.status = args[3];
      target.status_category = args[3];
      bump(target);
      return structuredClone(target);
    }
    if (action === 'assign') {
      const target = held(args[2]);
      if (args.includes('--unassign')) { target.assignee_id = null; target.assignee_type = null; }
      else { target.assignee_id = flag(args, 'to-id'); target.assignee_type = 'agent'; }
      bump(target);
      return structuredClone(target);
    }
    if (action === 'property') {
      const target = held(args[2]);
      if (sub === 'set') target.properties[flag(args, 'name')] = flag(args, 'value');
      if (sub === 'unset') delete target.properties[flag(args, 'name')];
      bump(target);
      return {};
    }
    if (action === 'wakeup' && sub === 'list')
      return structuredClone(rulesByIssue.get(args[3]) ?? []);
    if (action === 'wakeup' && sub === 'create') {
      const target = args[3];
      const list = rulesByIssue.get(target) ?? [];
      const rule = ruleFrom(args, `wake-${nextRule++}`, target);
      list.push(rule);
      rulesByIssue.set(target, list);
      return structuredClone(rule);
    }
    if (action === 'wakeup' && sub === 'update') {
      const target = args[3];
      const list = rulesByIssue.get(target) ?? [];
      const index = list.findIndex(rule => rule.id === args[4]);
      if (index < 0) throw new Error(`Missing wakeup ${args[4]}`);
      list[index] = ruleFrom(args, args[4], target);
      return structuredClone(list[index]);
    }
    throw new Error(`Unexpected command ${args.join(' ')}`);
  };
  const writes = () => calls.filter(([entity, action, sub]) => {
    if (entity !== 'issue') return false;
    if (action === 'label') return sub === 'add';
    if (action === 'comment') return sub === 'add';
    if (action === 'wakeup') return ['create', 'update'].includes(sub);
    if (action === 'property') return true;
    return ['edit-description', 'update', 'status', 'assign'].includes(action);
  });
  const writeSignature = () => writes().map(call => {
    const [entity, action, sub] = call;
    const flagOf = name => { const index = call.indexOf(`--${name}`); return index < 0 ? null : call[index + 1]; };
    if (entity === 'issue' && action === 'label') return `label ${call[3]} ${call[4]}`;
    if (entity === 'issue' && action === 'comment') return `comment ${call[3]}`;
    if (entity === 'issue' && action === 'edit-description') return `edit-description ${call[2]}`;
    if (entity === 'issue' && action === 'status') return `status ${call[2]} ${call[3]}`;
    if (entity === 'issue' && action === 'wakeup') return `wakeup ${sub} ${call[3]}`;
    return `${action} ${sub ?? ''} ${flagOf('name') ?? ''}`.trim();
  });
  const readbackComments = issueId => (commentsByIssue.get(issueId) ?? [])
    .filter(comment => comment.content.includes(readbackMarker(readAsset('routes/kickoff.md'))));
  return { runner, calls, writes, writeSignature, issues, commentsByIssue, rulesByIssue, readbackComments };
}

test('A1 A2 A3 A4 A6 the kickoff plan orders labels, readback, ledger, the two promoted rows then the wakes', () => {
  const subject = plan();
  // The label adds are the two answered labels and no other catalogue label.
  const labelAdds = subject.writes.filter(write => write.kind === 'label');
  assert.deepEqual(labelAdds.map(write => write.command.slice(0, 4).join(' ')),
    [`issue label add ${id(840)}`, `issue label add ${id(840)}`]);
  assert.deepEqual(labelAdds.map(write => write.command[4]),
    [CATALOGUE.find(label => label.name === 'enhancement').id,
      CATALOGUE.find(label => label.name === 'has-human-release').id]);

  // The readback is the one MIR-829 template render, top-level on the epic.
  assert.equal(subject.readback.write.command.join(' '),
    `issue comment add ${id(840)} --content-file <readback>`);
  assert.equal(subject.readback.text,
    `**Operator state, read back once for the programme.** The \`human\` seat is **${member.name}** (\`${member.user_id}\`), role \`owner\` — the table's \`human\` role and the workspace's approval owner. Mode is \`has-human-release\` only: \`main\` is the member's merge, and the spec and delivery pull requests merge at the reviewed head by the Reviewer. No child of this epic selects a human implementer or a human spec merge.\n`);

  // The ledger row is the one MIR-829 ledger template render from the live children.
  assert.equal(subject.ledger.row,
    `| 1 | [MIR-841](${WORKSPACE_URL}/issues/MIR-841) | 1 | pending · none |`);
  assert.ok(subject.ledger.write.command.includes('edit-description'));
  assert.match(subject.ledger.write.new, /## Iterations/);
  assert.ok(subject.ledger.write.new.includes(subject.ledger.row));

  // Two distinct tickets, one row each: the container quiet, the stage-1 spec child mentioned.
  assert.equal(subject.promotions.plans.length, 2);
  assert.notEqual(subject.promotions.container.ticket, subject.promotions.specChild.ticket);
  const container = subject.promotions.container;
  assert.equal(container.starter, null);
  assert.doesNotMatch(container.comment, /mention:\/\//);
  assert.equal(container.writes.length, 2);
  assert.match(container.writes[0].command.slice(0, 3).join(' '), /issue comment add/);
  assert.ok(container.writes[1].command.join(' ').includes('status') && container.writes[1].command.join(' ').includes('in_progress --no-start'));
  const spec = subject.promotions.specChild;
  assert.equal(spec.starter, 'record');
  assert.match(spec.comment, new RegExp(`mention://agent/${PLANNER}`));
  assert.equal(spec.writes.length, 2);
  assert.match(spec.writes[0].command.join(' '), /issue status .* in_progress --no-start/);
  assert.match(spec.writes[1].command.join(' '), /issue comment add/);
  assert.ok(spec.writes[1].content.startsWith('**promoted** · `backlog/planner` → `in_progress` · '));

  // The wake plan is included after the promotions: heartbeat on the container, guard on the child.
  assert.deepEqual(subject.wake.operations.map(operation => [operation.key, operation.action]),
    [[HEARTBEAT, 'create'], [GUARD, 'create']]);
  const wakeCommands = subject.wake.writes.map(command => command.join(' '));
  assert.deepEqual(subject.writes.slice(-subject.wake.writes.length).map(write => write.command.join(' ')), wakeCommands);
  assert.match(wakeCommands[0], /issue wakeup create .* --kind every --every 24h .*/);
  assert.match(wakeCommands[1], new RegExp(`issue wakeup create ${id(841)} .* --mode once .*`));

  // The full plan order: labels, readback, ledger, container row, spec-child row, wakes — and never claimed.
  assert.deepEqual(subject.writes.slice(0, 4).map(write => write.kind),
    ['label', 'label', 'comment', 'ledger-edit']);
  assert.deepEqual(subject.writes.slice(4, 6).map(write => write.command[1]), ['comment', 'status']);
  assert.deepEqual(subject.writes.slice(6, 8).map(write => write.command[1]), ['status', 'comment']);
  assert.ok(!subject.writes.some(write => /claimed/.test(write.command.join(' '))));
  assert.ok(!subject.promotions.plans.some(row => /claimed/.test(row.comment)));
});

test('A1 A4 A6 a kickoff applies the plan in order and a rerun with the same inputs writes nothing', () => {
  const platform = kickoffPlatform();
  const first = executeKickoff({
    runner: platform.runner, workspace: 'w', reference: id(840), workspaceUrl: WORKSPACE_URL,
    labels: ['enhancement', 'has-human-release'],
  });
  assert.equal(platform.writes().length, 10, 'the kickoff is labels, readback, ledger, two rows and the wakes');
  assert.deepEqual(platform.writeSignature(), [
    `label ${id(840)} ${CATALOGUE.find(label => label.name === 'enhancement').id}`,
    `label ${id(840)} ${CATALOGUE.find(label => label.name === 'has-human-release').id}`,
    `comment ${id(840)}`,
    `edit-description ${id(840)}`,
    `comment ${id(840)}`,
    `status ${id(840)} in_progress`,
    `status ${id(841)} in_progress`,
    `comment ${id(841)}`,
    `wakeup create ${id(840)}`,
    `wakeup create ${id(841)}`,
  ]);
  const subject = platform.issues.get(id(840));
  const child = platform.issues.get(id(841));
  assert.deepEqual(subject.labels, ['enhancement', 'has-human-release']);
  assert.equal(subject.status, 'in_progress');
  assert.equal(child.status, 'in_progress');
  assert.equal(platform.readbackComments(id(840)).length, 1);
  assert.equal(platform.readbackComments(id(840))[0].content, first.readback.text);
  assert.equal(platform.readbackComments(id(840))[0].parent_id, undefined, 'the readback is a top-level comment');
  assert.match(subject.description, /^## Iterations$/m);
  assert.ok(subject.description.includes(first.ledger.row));
  assert.equal(platform.rulesByIssue.get(id(840)).length, 1);
  assert.equal(platform.rulesByIssue.get(id(841)).length, 1);
  assert.equal(platform.rulesByIssue.get(id(841))[0].mode, 'once');

  // A dry run writes nothing and prints the planned writes in the same order.
  const untouched = kickoffPlatform();
  const dry = executeKickoff({
    runner: untouched.runner, workspace: 'w', reference: id(840), workspaceUrl: WORKSPACE_URL,
    labels: ['enhancement', 'has-human-release'], dryRun: true,
  });
  assert.equal(untouched.writes().length, 0);
  const text = kickoffText(dry);
  assert.match(text, /^write: multica issue label add .*$/m);
  assert.ok(text.indexOf('issue label add') < text.indexOf('issue comment add'));
  assert.ok(text.indexOf('issue edit-description') < text.indexOf('issue status'));

  // A rerun with the same inputs writes nothing at all: rules, labels, readback, ledger and rows stay.
  platform.calls.length = 0;
  const rerun = executeKickoff({
    runner: platform.runner, workspace: 'w', reference: id(840), workspaceUrl: WORKSPACE_URL,
    labels: ['enhancement', 'has-human-release'],
  });
  assert.equal(platform.writes().length, 0, 'a kickoff rerun wrote the ticket');
  assert.equal(rerun.writes.length, 0);
  assert.match(kickoffText(rerun), /nothing to write/);
  assert.equal(platform.readbackComments(id(840)).length, 1);
  assert.equal(platform.rulesByIssue.get(id(840)).length, 1);
  assert.equal(platform.rulesByIssue.get(id(841)).length, 1);
  assert.equal(platform.commentsByIssue.get(id(840)).length, 2, 'a rerun posted another comment');
});

test('A5 a kickoff refuses a non-container, an unknown label and invalid input before any write', () => {
  const cases = [
    [{ issue: epic({ description: 'Repo: miran248/multica-workspace\nKind: delivery\n' }) }, /publishes a `Kind:`/],
    [{ issue: epic({ description: 'Repo: miran248/multica-workspace\nKind: bogus\n' }) }, /not one of/],
    [{ selected: ['enhancement', 'ready-for-agent'] }, /outside the label catalogue/],
    [{ selected: [] }, /--label is required/],
    [{ selected: ['has-human-spec'], liveLabels: CATALOGUE.filter(label => label.name !== 'has-human-spec') },
      /no live catalogue entry/],
    [{ children: { stages: [{ stage: 2, issues: [specChild({ stage: 2 })] }], unstaged: [] } }, /stage-1 spec child/],
  ];
  for (const [patch, expected] of cases) {
    assert.throws(() => plan(patch), expected);
    const platform = kickoffPlatform(patch.issue ? { issue: patch.issue } : {});
    const inputs = {
      runner: platform.runner, workspace: 'w', reference: id(840), workspaceUrl: WORKSPACE_URL,
      labels: patch.selected ?? ['enhancement', 'has-human-release'],
      ...(patch.liveLabels ? {} : {}),
    };
    // The live label list in the double is the fixture's own; drive the refusal through the plan when
    // the double cannot carry the mutation.
    if (!patch.liveLabels && !patch.children) {
      assert.throws(() => executeKickoff(inputs), expected);
      assert.equal(platform.writes().length, 0, `the refusal wrote a ticket for ${expected}`);
    }
  }
});

test('A2 A4 the readback and ledger already in place are not written again, and the wake stays idempotent', () => {
  const marker = readbackMarker(readAsset('routes/kickoff.md'));
  const existing = { id: id(970), content: `${marker} The \`human\` seat is **owner**.\n`, created_at: '2026-12-15T13:34:05Z' };
  const ledgerBody = 'Repo: miran248/multica-workspace\n\n## WHAT\n\nA fixture epic.\n\n## Iterations\n\n| iteration | spec child | stages | verdict |\n| --- | --- | --- | --- |\n| 1 | [MIR-841](https://multica.ai/fixture/issues/MIR-841) | 1 | pending · none |\n';
  const subject = plan({
    issue: epic({ labels: ['enhancement'], description: ledgerBody }),
    comments: [existing],
  });
  assert.equal(subject.readback.existing, true);
  assert.equal(subject.readback.write, null);
  assert.equal(subject.ledger.existing, true);
  assert.equal(subject.ledger.write, null);
  assert.deepEqual(subject.labels.writes.map(write => write.command[4]),
    [CATALOGUE.find(label => label.name === 'has-human-release').id]);

  const platform = kickoffPlatform({ issue: epic({ labels: ['enhancement'], description: ledgerBody }), comments: [existing] });
  executeKickoff({
    runner: platform.runner, workspace: 'w', reference: id(840), workspaceUrl: WORKSPACE_URL,
    labels: ['enhancement', 'has-human-release'],
  });
  assert.equal(platform.readbackComments(id(840)).length, 1, 'a second readback was posted');
  assert.equal(platform.issues.get(id(840)).description, ledgerBody, 'the existing ledger row was rewritten');
});

test('A2 an epic body opened empty receives the ledger section once, and a rerun leaves it alone', () => {
  const platform = kickoffPlatform({ issue: epic({ description: '' }) });
  executeKickoff({
    runner: platform.runner, workspace: 'w', reference: id(840), workspaceUrl: WORKSPACE_URL,
    labels: ['enhancement', 'has-human-release'],
  });
  const body = platform.issues.get(id(840)).description;
  assert.match(body, /^## Iterations$/m);
  assert.ok(body.includes('| 1 | [MIR-841](https://multica.ai/fixture/issues/MIR-841) | 1 | pending · none |'));
  assert.ok(platform.writes().some(call => call[0] === 'issue' && call[1] === 'update' && call.includes('--description-file')));
  const before = platform.issues.get(id(840)).description;
  platform.calls.length = 0;
  const rerun = executeKickoff({
    runner: platform.runner, workspace: 'w', reference: id(840), workspaceUrl: WORKSPACE_URL,
    labels: ['enhancement', 'has-human-release'],
  });
  assert.equal(rerun.writes.length, 0);
  assert.equal(platform.writes().length, 0);
  assert.equal(platform.issues.get(id(840)).description, before);
});

test('A6 the kickoff recipe is registered beside epic, reuses the route and wake plans, and restates no template bytes', () => {
  const justfile = readFileSync(join(ROOT, 'justfile'), 'utf8');
  assert.match(justfile, /^# Kick off an epic's mechanical acts.*\nkickoff \*args:\n {4}node scripts\/kickoff\.js "\$@"$/m);
  const source = readAsset('scripts/kickoff.js');
  assert.match(source, /planRoute\(/);
  assert.match(source, /applyPlan\(/);
  assert.match(source, /planWake\(/);
  for (const bytes of ['**Operator state, read back once for the programme.**', '{{seat_name}}', '| {{iteration}} | {{spec_child}} |'])
    assert.ok(!source.includes(bytes), `scripts/kickoff.js restates template bytes: ${bytes}`);
});
