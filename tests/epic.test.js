import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT } from '../scripts/config.js';
import { CONTAINER, epicOutput, epicText, executeEpic, planEpic } from '../scripts/epic.js';
import { id } from './support/platform.js';

const PARTS = {
  title: 'Epic: one container', spec: 'Spec: one container', owner: 'planner',
  repository: 'miran248/multica-workspace', parent: 'MIR-600', stage: '2',
  goal: 'One container opens in one call.', acceptance: ['The epic and its spec child exist.'],
  traps: ['A rerun writes nothing.'], non_goals: ['No second door.'],
};

/** A platform double: the parent read, the live children read, one create each, and a project's
 *  issues in pages of two — the shape `issue list` returns, `has_more` and all. The body the spec
 *  child hands over is read back from the path the call carries, as the platform does. */
function double({ children = [], root = [] } = {}) {
  const calls = [];
  const runner = (workspace, ...args) => {
    calls.push(args);
    if (args[0] === 'issue' && args[1] === 'get')
      return { id: id(600), identifier: 'MIR-600', project_id: id(9), description: 'the container body' };
    if (args[0] === 'issue' && args[1] === 'children') return { stages: children };
    if (args[0] === 'issue' && args[1] === 'list') {
      const offset = Number(args[args.indexOf('--offset') + 1] || 0), page = root.slice(offset, offset + 2);
      return { issues: page, has_more: offset + page.length < root.length };
    }
    if (args[0] === 'issue' && args[1] === 'create') {
      const spec = args[args.indexOf('--title') + 1].startsWith('Spec');
      return { id: id(spec ? 601 : 600), identifier: spec ? 'MIR-601' : 'MIR-600',
        description: args.includes('--description-file')
          ? readFileSync(args[args.indexOf('--description-file') + 1], 'utf8') : '' };
    }
    throw new Error(`Unexpected command ${args.join(' ')}`);
  };
  const creates = () => calls.filter(([entity, action]) => entity === 'issue' && action === 'create');
  return { calls, runner, creates };
}

test('the container door refuses a loose epic before any read, and the spec child carries its kind', () => {
  const plan = planEpic(PARTS);
  assert.match(plan.body, /^Repo: miran248\/multica-workspace\nKind: spec$/m);
  assert.equal(plan.writes.length, 2);
  // Every missing input is refused offline: no runner is reached, so the create below would throw
  // if the door read the platform before it refused.
  const runner = () => { throw new Error('the door read the platform before it refused the plan'); };
  for (const [patch, expected] of [
    [{ title: '' }, /--title is required/],
    [{ spec: '' }, /--spec-title is required/],
    [{ owner: ' ' }, /--owner is required/],
    [{ repository: '' }, /--repo is required/],
    [{ parent: '', project: '' }, /--parent or --project is required/],
    [{ stage: '' }, /--stage is required for a child epic/],
    [{ stage: '0' }, /--stage is required for a child epic/],
    [{ branch: 'MIR-600' }, /--branch is retired/],
  ]) {
    assert.throws(() => planEpic({ ...PARTS, ...patch }), expected, JSON.stringify(patch));
    assert.throws(() => executeEpic(planEpic({ ...PARTS, ...patch }), { runner, workspace: 'w' }), expected, JSON.stringify(patch));
  }
  // A container carries no kind of its own and no base, so the spec child is the only body written.
  assert.doesNotMatch(plan.writes[0].command.join(' '), /--description-file|Kind:/);
  assert.match(plan.writes[1].command.join(' '), /--parent <container>/);
  assert.match(plan.writes[1].command.join(' '), /--stage 1 /);
  assert.match(plan.writes[1].command.join(' '), /--status backlog/);
});

test('one run creates the container and its stage-1 spec child, in backlog, on the planned owner', () => {
  const platform = double();
  const run = executeEpic(planEpic(PARTS), { runner: platform.runner, workspace: 'w' });
  const creates = platform.creates();
  assert.equal(creates.length, 2, 'the door is two creates and no third');
  const [container, spec] = creates;
  assert.equal(run.created.container.identifier, 'MIR-600');
  assert.equal(run.created.spec.identifier, 'MIR-601');
  // The container: the parent's project, the planned owner, `backlog`, and the stage of the
  // container that files it — the spec child's own stage is always 1.
  assert.equal(container[container.indexOf('--title') + 1], PARTS.title);
  assert.equal(container[container.indexOf('--project') + 1], id(9), 'the project is the parent\'s');
  assert.equal(container[container.indexOf('--parent') + 1], id(600));
  assert.equal(container[container.indexOf('--stage') + 1], '2');
  assert.equal(container[container.indexOf('--assignee') + 1], 'planner');
  assert.equal(container[container.indexOf('--status') + 1], 'backlog');
  // The spec child: its parent is the container just created, its stage is 1, and its body is the
  // rendered `Kind: spec` one — the same renderer `just file` uses.
  assert.equal(spec[spec.indexOf('--parent') + 1], id(600), 'the spec child is not a child of the container');
  assert.equal(spec[spec.indexOf('--project') + 1], id(9), 'the spec child carries no project, and file.js\'s create does');
  assert.equal(spec[spec.indexOf('--stage') + 1], '1');
  assert.equal(spec[spec.indexOf('--status') + 1], 'backlog');
  assert.equal(spec[spec.indexOf('--assignee') + 1], 'planner');
  assert.equal(run.created.spec.description, planEpic(PARTS).body);
});

test('a root epic is created in its own project and names no parent', () => {
  const platform = double();
  const plan = planEpic({ ...PARTS, parent: '', stage: '', project: id(9) });
  const run = executeEpic(plan, { runner: platform.runner, workspace: 'w' });
  const [container] = platform.creates();
  assert.ok(!container.includes('--parent'), 'a root epic carries a parent');
  assert.ok(!container.includes('--stage'), 'a root epic carries a stage');
  assert.equal(container[container.indexOf('--project') + 1], id(9));
  assert.equal(run.created.spec.identifier, 'MIR-601');
  // The rerun read is the project's root tickets, which is how a root epic is found again.
  assert.ok(platform.calls.some(([entity, action, flag]) => entity === 'issue' && action === 'list' && flag === '--project'));
});

test('a root rerun pages the project until it finds the container, and writes nothing', () => {
  // Five tickets on the first two pages, the container on the third: a single-page read would miss
  // it and create a second container, which is the duplicate the rerun exists to refuse.
  const fillers = [0, 1, 2, 3].map(index => ({ id: id(800 + index), identifier: `MIR-80${index}`, title: `Other ${index}`, parent_issue_id: id(600) }));
  const existing = { id: id(700), identifier: 'MIR-700', title: PARTS.title, status: 'backlog', parent_issue_id: null };
  const platform = double({ root: [...fillers, existing] });
  const run = executeEpic(planEpic({ ...PARTS, parent: '', stage: '', project: id(9) }), { runner: platform.runner, workspace: 'w' });
  assert.equal(platform.creates().length, 0, 'the rerun created a second container');
  assert.equal(run.container.identifier, 'MIR-700');
  const pages = platform.calls.filter(([entity, action]) => entity === 'issue' && action === 'list');
  assert.deepEqual(pages.map(([, , , , , offset]) => offset), ['0', '2', '4'], 'the read did not page to the end');
});

test('a rerun names the container it found and writes nothing', () => {
  const existing = { id: id(700), identifier: 'MIR-700', title: PARTS.title, status: 'backlog' };
  const platform = double({ children: [{ stage: 2, issues: [existing] }] });
  const run = executeEpic(planEpic(PARTS), { runner: platform.runner, workspace: 'w' });
  assert.equal(platform.creates().length, 0, 'the rerun created a ticket');
  assert.equal(run.created, null);
  assert.equal(run.container.identifier, 'MIR-700');
  assert.deepEqual(run.writes.length, 0);
});

test('a dry run prints both calls and writes nothing', () => {
  const platform = double();
  const run = executeEpic(planEpic(PARTS), { runner: platform.runner, workspace: 'w', dryRun: true });
  assert.equal(platform.creates().length, 0);
  const printed = epicText(run);
  assert.match(printed, /^template routes\/issue\.md$/m);
  assert.ok(printed.includes(planEpic(PARTS).body.trimEnd()));
  assert.match(printed, /write: multica issue create --title Epic: one container --assignee planner --status backlog --project <project> --parent <parent> --stage 2/);
  assert.match(printed, /write: multica issue create --title Spec: one container --parent <container> --project <project> --stage 1 --assignee planner --status backlog --description-file -/);
  assert.equal(run.container.identifier, CONTAINER);
});

test('a rerun prints what it found, never bytes it has not written', () => {
  // The input that breaks without the guard: a rerun under `--dry-run`, which carries no writes and
  // would otherwise be rendered as a plan.
  const existing = { id: id(700), identifier: 'MIR-700', title: PARTS.title, status: 'backlog' };
  const platform = double({ children: [{ stage: 2, issues: [existing] }] });
  const rerun = executeEpic(planEpic(PARTS), { runner: platform.runner, workspace: 'w', dryRun: true });
  assert.equal(epicOutput(rerun, true), 'nothing to write: MIR-700 already exists at backlog');
  // A dry run that would write prints the two calls; a real one prints the two keys it created.
  const fresh = executeEpic(planEpic(PARTS), { runner: double().runner, workspace: 'w', dryRun: true });
  assert.match(epicOutput(fresh, true), /^template routes\/issue\.md$/m);
  const created = executeEpic(planEpic(PARTS), { runner: double().runner, workspace: 'w' });
  assert.equal(epicOutput(created, false), 'MIR-600 Epic: one container\nMIR-601 Spec: one container');
});

test('the recipe is registered beside the creator it mirrors', () => {
  const justfile = readFileSync(join(ROOT, 'justfile'), 'utf8');
  assert.match(justfile, /^# Open a container and its stage-1 spec child.*\nepic \*args:\n {4}node scripts\/epic\.js "\$@"$/m);
  assert.match(justfile, /^file \*args:\n {4}node scripts\/file\.js "\$@"$/m);
});
