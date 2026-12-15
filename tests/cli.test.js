import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { cpSync, mkdirSync, readdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { ROOT } from '../scripts/config.js';
import { fixture } from './support/helpers.js';
import { declaredFloor } from './support/platform.js';

test('sync applies in a clean checkout and converges; failures propagate', t => {
  const f = fixture(t);
  const floor = declaredFloor();
  // A live skill the catalog no longer declares exercises the delete path.
  f.state.skills.push({ id: '00000000-0000-4000-8000-000000009999', name: 'retired-method', content: 'old', files: [] });
  for (const name of ['scripts', 'package.json']) cpSync(join(ROOT, name), join(f.root, name), { recursive: true });
  symlinkSync(join(ROOT, 'node_modules'), join(f.root, 'node_modules'));
  writeFileSync(join(f.root, '.gitignore'), '.local/\nnode_modules/\n');
  const git = (...args) => execFileSync('git', args, { cwd: f.root, stdio: 'pipe' });
  git('init', '-q');
  git('remote', 'add', 'origin', 'https://github.com/example/multica-workspace.git');
  git('add', '.');
  git('-c', 'user.name=Fixture', '-c', 'user.email=fixture@example.test', 'commit', '-qm', 'test: fixture');
  const statePath = join(f.root, '.local/state.json');
  mkdirSync(join(f.root, '.local'), { recursive: true });
  writeFileSync(statePath, JSON.stringify(f.state));
  const env = { ...process.env, PATH: `${join(ROOT, 'tests/support')}:${process.env.PATH}`, FAKE_STATE: statePath };
  const invoke = (cmd, args, extra = {}) => spawnSync(cmd, args, { cwd: f.root, env: { ...env, ...extra }, encoding: 'utf8' });

  const validated = invoke('node', ['scripts/config.js']);
  assert.equal(validated.status, 0, validated.stderr + validated.stdout);
  const first = invoke('node', ['scripts/sync.js']);
  assert.equal(first.status, 0, first.stderr + first.stdout);
  assert.match(first.stdout, /"status": "verified"/);
  assert.match(first.stdout, /"operations": [1-9]/);
  assert.match(first.stdout, /just schedule/);
  // The plan reports the floor, the CLI version and every bound runtime's version.
  assert.ok(first.stdout.includes(`"floor": "${floor}"`), 'the plan does not report the declared floor');
  assert.ok(first.stdout.includes(`"cli": "${floor}"`), 'the plan does not report the CLI version');
  assert.ok(first.stdout.includes(`"cli_version": "${floor}"`), 'the plan does not report a bound runtime version');
  assert.ok(!JSON.parse(readFileSync(statePath, 'utf8')).skills.some(skill => skill.name === 'retired-method'));
  const dryRun = invoke('node', ['scripts/sync.js', '--dry-run']);
  assert.equal(dryRun.status, 0, dryRun.stderr + dryRun.stdout);
  assert.ok(dryRun.stdout.includes(`"platform_floor": "${floor}"`), 'the dry run does not report the declared floor');
  assert.match(dryRun.stdout, new RegExp(`"versions": \\{\\s*"cli": "${floor.replaceAll('.', '\\.')}",\\s*"runtimes": \\{\\s*"general": \\{\\s*"id": "[0-9a-f-]+",\\s*"cli_version": "${floor.replaceAll('.', '\\.')}"`, 's'));
  const second = invoke('node', ['scripts/sync.js']);
  assert.equal(second.status, 0, second.stderr + second.stdout);
  assert.match(second.stdout, /"operations": 0/);

  const scheduled = invoke('node', ['scripts/schedule.js']);
  assert.equal(scheduled.status, 0, scheduled.stderr + scheduled.stdout);
  assert.match(scheduled.stdout, /"created": true/);
  const again = invoke('node', ['scripts/schedule.js']);
  assert.equal(again.status, 0, again.stderr + again.stdout);
  assert.match(again.stdout, /"created": false/);

  assert.equal(invoke('node', ['scripts/sync.js', '--help']).status, 0);
  const failed = invoke('node', ['scripts/sync.js'], { FAKE_ERROR: '1' });
  assert.equal(failed.status, 7);
  assert.match(failed.stderr, /fake diagnostic/);
  assert.notEqual(invoke('node', ['scripts/sync.js'], { FAKE_INVALID_JSON: '1' }).status, 0);
});

test('the real CLI validates offline and refuses a checkout with no origin', t => {
  const validate = spawnSync(process.execPath, ['scripts/config.js'], { cwd: ROOT, encoding: 'utf8' });
  assert.equal(validate.status, 0, validate.stderr);
  const f = fixture(t);
  const result = spawnSync(process.execPath, [join(ROOT, 'scripts/config.js')], { cwd: f.root, encoding: 'utf8' });
  assert.equal(result.status, 0, result.stderr);
});

// The recipe surface, in two halves: the recipes a test already runs as a process, and the ones
// whose `main` nothing reached. Those are reached here the way the factory runs them — a module
// invoked directly, so the guard is what calls `main` — and a recipe's `--help` is asserted against
// the text its refusal prints, because the usage a command throws is the usage it documents.
const REACHED_ELSEWHERE = ['config.js', 'render-factory.js', 'schedule.js', 'sync.js', 'toolchain.js'];
const REACHED_HERE = [
  { name: 'route', refusal: [] },
  { name: 'promote', refusal: [] },
  { name: 'close', refusal: [] },
  { name: 'measure', refusal: [] },
  { name: 'file', refusal: ['bogus'] },
  { name: 'epic', refusal: ['bogus'] },
  { name: 'kickoff', refusal: [] },
  { name: 'audit', refusal: ['bogus'] },
  { name: 'ticket', refusal: [] },
  { name: 'pr', refusal: [] },
  { name: 'verify', refusal: [] },
  { name: 'release', refusal: [] },
  { name: 'guard', refusal: [] },
  { name: 'readback', refusal: [] },
  { name: 'evidence', refusal: [] },
  { name: 'verdict', refusal: [] },
  { name: 'finding', refusal: ['bogus'] },
  { name: 'wake', refusal: [] },
  { name: 'property', refusal: ['bogus'] },
];

const invokeRecipe = (name, args) =>
  spawnSync(process.execPath, [join(ROOT, 'scripts', `${name}.js`), ...args], { cwd: ROOT, encoding: 'utf8' });

for (const recipe of REACHED_HERE) test(`the ${recipe.name} recipe runs through the guard alone`, () => {
  const help = invokeRecipe(recipe.name, ['--help']);
  assert.equal(help.status, 0, help.stderr);
  assert.equal(help.stderr, '');
  const usage = help.stdout.trim();
  assert.ok(usage.startsWith(`${recipe.name} `), `${recipe.name}: --help prints no usage`);
  // The refused invocation is the guard's own path: `main` throws, `entrypoint` prints and sets 1.
  const refused = invokeRecipe(recipe.name, recipe.refusal);
  assert.equal(refused.status, 1, `${recipe.name}: a refused invocation exits ${refused.status}: ${refused.stderr}`);
  assert.equal(refused.stdout, '');
  assert.equal(refused.stderr.trim(), usage, `${recipe.name}: the refusal does not print the usage it documents`);
});

// The pull request's body is the run's prose in a file: an inline body is refused, the file is
// required, and a file with nothing in it is refused too — each before any read, and each naming
// the reason rather than the flag parser's own message.
test('the pr recipe requires the description as a non-empty file and refuses an inline body', () => {
  const refused = invokeRecipe('pr', ['MIR-645', '--title', 'feat(pr): open the pull request', '--body', 'The detail the diff cannot say.']);
  assert.equal(refused.status, 1, refused.stdout);
  assert.match(refused.stderr, /--body is refused/);
  assert.match(refused.stderr, /routes\/pr\.md/);

  const absent = invokeRecipe('pr', ['MIR-645', '--title', 'feat(pr): open the pull request']);
  assert.equal(absent.status, 1, absent.stdout);
  assert.match(absent.stderr, /--body-file is required/);

  const empty = join(ROOT, '.local', 'cli-pr-empty.md');
  mkdirSync(dirname(empty), { recursive: true });
  writeFileSync(empty, '\n  \n');
  try {
    const blank = invokeRecipe('pr', ['MIR-645', '--title', 'feat(pr): open the pull request', '--body-file', empty]);
    assert.equal(blank.status, 1, blank.stdout);
    assert.match(blank.stderr, /is empty/);
  } finally {
    rmSync(empty, { force: true });
  }
});

// One entrypoint and one guard: the exit code, the printed usage and the writes belong to a `main`
// the module keeps private, and the single entry check is `cli.js`'s.
test('every script keeps its main private and one guard is the only entrypoint', () => {
  const scripts = readdirSync(join(ROOT, 'scripts')).filter(name => name.endsWith('.js'))
    .map(name => ({ name, source: readFileSync(join(ROOT, 'scripts', name), 'utf8') }));
  const mains = scripts.filter(({ source }) => /^function main\b/m.test(source)).map(({ name }) => name).sort();
  assert.deepEqual(mains, [...REACHED_ELSEWHERE, ...REACHED_HERE.map(recipe => `${recipe.name}.js`)].sort(),
    'a script with a main is not a recipe the suite runs, or a recipe left the surface');
  for (const { name, source } of scripts.filter(({ name }) => mains.includes(name))) {
    assert.doesNotMatch(source, /export (?:async )?function main\b/, `${name} exports main: a second door into a recipe`);
    assert.equal(source.match(/entrypoint\(import\.meta\.url, main\)/g)?.length, 1,
      `${name} does not run main through the one guard`);
  }
  assert.deepEqual(scripts.filter(({ source }) => source.includes('process.argv[1]')).map(({ name }) => name), ['cli.js'],
    'a second entry check reads the process argv');
});

test('the recipes and package scripts stay the commands the suite and CI run', () => {
  const justfile = readFileSync(join(ROOT, 'justfile'), 'utf8');
  for (const command of [
    'npm ci',
    'node scripts/config.js',
    'node --test',
    'node scripts/file.js "$@"',
    'node scripts/close.js "$@"',
    'node scripts/measure.js "$@"',
    'node scripts/pr.js "$@"',
    'node scripts/verify.js "$@"',
    'node scripts/release.js "$@"',
    'node scripts/kickoff.js "$@"',
    'node scripts/guard.js "$@"',
    'node scripts/readback.js "$@"',
    'node scripts/evidence.js "$@"',
    'node scripts/verdict.js "$@"',
    'node scripts/finding.js "$@"',
    'node scripts/wake.js "$@"',
    'node scripts/sync.js "$@"',
    'node scripts/schedule.js "$@"',
    'node scripts/property.js "$@"',
  ]) assert.ok(justfile.includes(command), `justfile lost: ${command}`);
  const pkg = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8'));
  assert.equal(pkg.scripts.validate, 'node scripts/config.js');
  assert.equal(pkg.scripts.test, 'node --test');
});
