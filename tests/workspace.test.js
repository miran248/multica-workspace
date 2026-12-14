import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { chmodSync, existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import { resolveWorkspace, normalizeRepository, selectRuntime, resolveOwners } from '../scripts/workspace.js';
import { buildPlan, deploy, stateDirectory, withWorkspaceLock, sourceIdentity } from '../scripts/deploy.js';
import { ROLES, readJSON, resolve } from '../scripts/config.js';
import { fixture, apply, writes, PI_RUNTIME, DSH_RUNTIME } from './support/helpers.js';
import { belowFloor, declaredFloor, id } from './support/platform.js';

const runner = f => (...args) => f.runner(...args);

/** The role that pins a provider in the default catalog, and the one that inherits the default. */
const PINNED = 'general', INHERITED = 'planner';

test('the live binding gives each role the single online runtime of its own provider', t => {
  const f = fixture(t);
  const { binding, runtimes, owners } = resolveWorkspace({ root: f.root, runner: runner(f), repository: 'https://github.com/acme/catalog' });
  assert.equal(binding.workspace_id, id(1));
  assert.equal(binding.human_user_id, id(3));
  assert.deepEqual(binding.owner_ids, [id(3)]);
  assert.equal(binding.identity.workspace_slug, 'fixture');
  assert.equal(binding.repository, 'https://github.com/acme/catalog');
  assert.deepEqual(Object.keys(binding.agent_runtimes).sort(), [...ROLES].sort());
  // A role without `provider` binds `defaults.required_provider`; `general` pins `dsh`.
  assert.equal(binding.agent_runtimes[PINNED], DSH_RUNTIME);
  assert.match(runtimes[PINNED].provider, /dsh/);
  for (const role of ROLES.filter(role => role !== PINNED)) {
    assert.equal(binding.agent_runtimes[role], PI_RUNTIME);
    assert.equal(runtimes[role].provider, 'pi');
  }
  const floor = declaredFloor();
  assert.deepEqual(binding.versions.runtimes[PINNED], { id: DSH_RUNTIME, cli_version: floor });
  assert.deepEqual(binding.versions.runtimes[INHERITED], { id: PI_RUNTIME, cli_version: floor });
  assert.equal(owners[0].name, 'miran');
});

test('a role that pins no provider binds the catalog default, not a live family', t => {
  const f = fixture(t);
  const path = join(f.root, 'templates/default.json'), catalog = readJSON(path);
  delete catalog.agents[PINNED].provider;
  writeFileSync(path, JSON.stringify(catalog));
  const { binding } = resolveWorkspace({ root: f.root, runner: runner(f) });
  for (const role of ROLES) assert.equal(binding.agent_runtimes[role], PI_RUNTIME);
});

test('a missing online runtime of a pinned provider refuses; a duplicate binds the older registration', t => {
  const missing = fixture(t);
  missing.state.runtimes = missing.state.runtimes.filter(runtime => runtime.provider !== 'dsh');
  assert.throws(() => resolveWorkspace({ root: missing.root, runner: runner(missing) }), /No online dsh runtime/);
  const duplicate = fixture(t);
  duplicate.state.runtimes.push({ ...duplicate.state.runtimes.find(runtime => runtime.provider === 'dsh'),
    id: id(8), created_at: '2026-12-12T00:00:00Z' });
  // A second registration of the same family is ignored, not a refusal: the older one already binds.
  assert.equal(resolveWorkspace({ root: duplicate.root, runner: runner(duplicate) }).binding.agent_runtimes[PINNED], DSH_RUNTIME);
});

test('the plan names the runtime each bound role took and the duplicate it ignored; zero online refuses first', t => {
  const f = fixture(t);
  const duplicate = { ...f.state.runtimes.find(runtime => runtime.provider === 'dsh'), id: id(8), created_at: '2026-12-12T00:00:00Z' };
  f.state.runtimes.push(duplicate);
  const plan = buildPlan(f.binding, f);
  assert.equal(writes(f.state).length, 0, 'a dry run wrote to the platform');
  assert.deepEqual(plan.runtimes.map(row => row.role).sort(), [...ROLES].sort());
  assert.deepEqual(plan.runtimes.find(row => row.role === PINNED),
    { role: PINNED, provider: 'dsh', runtime_id: DSH_RUNTIME, ignored: [duplicate.id] });
  for (const row of plan.runtimes.filter(row => row.role !== PINNED))
    assert.deepEqual(row, { role: row.role, provider: 'pi', runtime_id: PI_RUNTIME, ignored: [] });
  // A zero-online inventory refuses in resolution, before buildPlan can print a line.
  const zero = fixture(t);
  zero.state.runtimes = zero.state.runtimes.map(runtime => ({ ...runtime, status: 'offline' }));
  assert.throws(() => buildPlan(resolveWorkspace({ root: zero.root, runner: runner(zero) }).binding, zero), /No online dsh runtime/);
  assert.equal(writes(zero.state).length, 0);
});

test('the floor covers every bound runtime and names the role, the runtime and its version', t => {
  const f = fixture(t);
  const floor = declaredFloor(), below = belowFloor();
  f.state.runtimes.find(runtime => runtime.provider === 'dsh').metadata.cli_version = below;
  const { binding } = resolveWorkspace({ root: f.root, runner: runner(f), repository: 'https://github.com/acme/catalog' });
  // A matching CLI could otherwise dispatch to the lower runtime and pass.
  assert.equal(binding.versions.cli, floor);
  assert.throws(() => resolve(binding, f.root), new RegExp(`Platform floor ${floor} or newer required.*${PINNED} \\(bound runtime ${DSH_RUNTIME}\\) at ${below.replaceAll('.', '\\.')}`));
});

test('the runtime selector binds the oldest online runtime of the configured provider', () => {
  const pi = { id: id(2), workspace_id: id(1), provider: 'pi', status: 'online', created_at: '2026-12-01T00:00:00Z' };
  const piOffline = { id: id(3), workspace_id: id(1), provider: 'pi', status: 'offline', created_at: '2026-11-01T00:00:00Z' };
  const piNewer = { ...pi, id: id(7), created_at: '2026-12-02T00:00:00Z' };
  const dsh = { id: id(4), workspace_id: id(1), provider: 'dsh', status: 'online', created_at: '2026-12-01T00:00:00Z' };
  const codex = { id: id(5), workspace_id: id(1), provider: 'codex', status: 'online', created_at: '2026-12-01T00:00:00Z' };
  const foreign = { id: id(6), workspace_id: id(9), provider: 'pi', status: 'online', created_at: '2026-11-01T00:00:00Z' };
  assert.equal(selectRuntime([pi, piOffline, dsh, codex, foreign], id(1), 'pi').id, pi.id);
  assert.equal(selectRuntime([pi, dsh], id(1), 'dsh').id, dsh.id);
  // A newer registration never displaces the binding, whatever order the inventory arrives in.
  assert.equal(selectRuntime([pi, piNewer, dsh], id(1), 'pi').id, pi.id);
  assert.equal(selectRuntime([piNewer, pi, dsh], id(1), 'pi').id, pi.id);
  // A tie on `created_at` breaks on `id`, so the selection is deterministic.
  assert.equal(selectRuntime([{ ...piNewer, created_at: pi.created_at }, pi], id(1), 'pi').id, pi.id);
  assert.throws(() => selectRuntime([piOffline, dsh, codex, foreign], id(1), 'pi'), /No online pi runtime/);
  assert.throws(() => selectRuntime([pi], id(1)), /No required runtime provider/);
});

test('the selector takes the provider from the catalog, so a pre-cutover dsh workspace still resolves', t => {
  const f = fixture(t);
  const path = join(f.root, 'templates/default.json'), catalog = readJSON(path);
  catalog.defaults.required_provider = 'dsh';
  catalog.defaults.model = 'deepseek-official/deepseek-flash';
  delete catalog.agents[PINNED].provider;
  writeFileSync(path, JSON.stringify(catalog));
  const { binding } = resolveWorkspace({ root: f.root, runner: runner(f) });
  for (const role of ROLES) assert.equal(binding.agent_runtimes[role], DSH_RUNTIME);
});

test('owners come from role=owner and user_id, sorted for determinism', () => {
  const members = [{ id: id(8), user_id: id(9), role: 'owner', name: 'b' }, { id: id(7), user_id: id(3), role: 'owner', name: 'a' }, { id: id(6), user_id: id(5), role: 'member', name: 'c' }];
  assert.deepEqual(resolveOwners(members).map(owner => owner.user_id), [id(3), id(9)]);
  assert.throws(() => resolveOwners([{ user_id: id(5), role: 'member' }]), /no owner/);
});

test('origin normalization supports ssh and https and rejects other shapes', () => {
  assert.equal(normalizeRepository('git@github.com:acme/catalog.git'), 'https://github.com/acme/catalog');
  assert.equal(normalizeRepository('https://github.com/acme/catalog.git'), 'https://github.com/acme/catalog');
  assert.equal(normalizeRepository('/srv/repos/catalog.git'), null);
});

test('the source repository comes from git origin and stays null without one', t => {
  const f = fixture(t);
  assert.equal(resolveWorkspace({ root: f.root, runner: runner(f) }).repository, null);
  execFileSync('git', ['init', '-q'], { cwd: f.root });
  execFileSync('git', ['remote', 'add', 'origin', 'git@github.com:acme/catalog.git'], { cwd: f.root });
  assert.equal(resolveWorkspace({ root: f.root, runner: runner(f) }).repository, 'https://github.com/acme/catalog');
});

test('a foreign workspace is never read and a moved workspace refuses writes', t => {
  const f = fixture(t);
  const scoped = (workspace, ...args) => { if (workspace && workspace !== id(1)) throw Error('cross-workspace denied'); return f.runner(workspace, ...args); };
  apply(f, { runner: scoped });
  assert.equal(f.state.agents.length, 5);
  const g = fixture(t); g.state.workspace.id = id(99); g.state.calls = [];
  assert.throws(() => apply(g), /Workspace changed during the run/);
  assert.equal(writes(g.state).length, 0);
});

test('the synchronous lock prevents a second writer and names the holder', t => {
  const f = fixture(t);
  withWorkspaceLock('fixture', f.stateDirectory, 'owner-run', () => {
    assert.throws(() => apply(f), /already syncing \(pid \d+, run owner-run\)/);
  });
  assert.equal(writes(f.state).length, 0);
});

test('two workspaces sync at the same time without contending', t => {
  const f = fixture(t);
  const held = [];
  const result = withWorkspaceLock('fixture', f.stateDirectory, 'first', () => withWorkspaceLock('other', f.stateDirectory, 'second', () => {
    held.push(existsSync(join(f.stateDirectory, 'fixture.lock')), existsSync(join(f.stateDirectory, 'other.lock')));
    return 'both';
  }));
  assert.equal(result, 'both');
  assert.deepEqual(held, [true, true]);
  assert.equal(existsSync(join(f.stateDirectory, 'fixture.lock')), false);
});

test('a lock left by a dead writer is reclaimed', t => {
  const f = fixture(t); mkdirSync(f.stateDirectory, { recursive: true });
  const dead = spawnSync(process.execPath, ['-e', '']).pid;
  writeFileSync(join(f.stateDirectory, 'fixture.lock'), JSON.stringify({ pid: dead, run_id: 'interrupted' }));
  assert.equal(withWorkspaceLock('fixture', f.stateDirectory, 'replacement', () => 'ran'), 'ran');
});

test('an unwritable state directory reports the directory, not contention', t => {
  const f = fixture(t); mkdirSync(f.stateDirectory, { recursive: true }); chmodSync(f.stateDirectory, 0o500);
  t.after(() => { if (existsSync(f.stateDirectory)) chmodSync(f.stateDirectory, 0o700); });
  assert.throws(() => withWorkspaceLock('fixture', f.stateDirectory, 'blocked', () => {}), /not writable/);
});

test('state stays inside the checkout and follows CONFIG_SYNC_STATE', t => {
  const f = fixture(t);
  assert.equal(stateDirectory(f.root), join(f.root, '.local/config-sync'));
  process.env.CONFIG_SYNC_STATE = join(f.root, 'elsewhere');
  t.after(() => { delete process.env.CONFIG_SYNC_STATE; });
  assert.equal(stateDirectory(f.root), join(f.root, 'elsewhere'));
});

const commit = root => {
  execFileSync('git', ['init', '-q'], { cwd: root });
  writeFileSync(join(root, '.gitignore'), '.local/\n');
  execFileSync('git', ['add', '.'], { cwd: root });
  execFileSync('git', ['-c', 'user.name=Fixture', '-c', 'user.email=fixture@example.test', 'commit', '-qm', 'test: fixture'], { cwd: root });
};
test('a clean checkout applies and a dirty one refuses before any write', t => {
  const f = fixture(t); commit(f.root);
  f.source = () => sourceIdentity(f.root);
  writeFileSync(join(f.root, 'roles/general.md'), 'dirty');
  assert.throws(() => deploy(f.binding, true, { ...f, source: sourceIdentity }), /Uncommitted source input/);
  assert.equal(writes(f.state).length, 0);
  rmSync(join(f.root, 'roles/general.md'));
  execFileSync('git', ['checkout', '--', 'roles/general.md'], { cwd: f.root });
  apply(f, { source: sourceIdentity });
  assert.equal(f.state.agents.length, 5);
  assert.ok(!readdirSync(f.root).includes('workspaces'));
});
