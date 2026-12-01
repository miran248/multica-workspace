import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT } from '../scripts/config.js';

// The deploy chain is two inert workflows and two release-please files under templates/repo/,
// joined by one tag. The live deploy is GitHub's behavior; these pins prove the text an adopter
// copies still carries the edge, the guard, the lookup, the tag and the green no-tag exit.
const PRODUCER = 'templates/repo/.github/workflows/release-please.yaml';
const CONSUMER = 'templates/repo/.github/workflows/release-deploy.yaml';
const NAME = /^name: ([a-z0-9]+(?:-[a-z0-9]+)*)$/m;

const read = path => readFileSync(join(ROOT, path), 'utf8');
const walk = directory => readdirSync(join(ROOT, directory), { withFileTypes: true }).flatMap(entry => {
  const path = `${directory}/${entry.name}`;
  return entry.isDirectory() ? walk(path) : [path];
});
const workflows = [...walk('.github/workflows'), ...walk('templates/repo')]
  .filter(path => /\.ya?ml$/.test(path))
  .sort();
const nameOf = text => text.match(NAME)?.[1] ?? null;
const block = (text, key) => {
  const lines = text.split('\n');
  const start = lines.findIndex(line => line === `${key}:`);
  if (start < 0) return null;
  const rest = lines.slice(start + 1);
  const end = rest.findIndex(line => /^[a-z]/.test(line));
  return (end < 0 ? rest : rest.slice(0, end)).join('\n');
};
const keys = text => (block(text, 'on') ?? '').split('\n')
  .filter(line => /^ {2}[a-z_]+:$/.test(line))
  .map(line => line.trim().slice(0, -1));
const permissions = text => (block(text, 'permissions') ?? '').split('\n')
  .filter(line => /^ {2}[a-z-]+:/.test(line))
  .map(line => line.trim());

test('every shipped workflow carries a top-level bare kebab-case name and .yaml extension', () => {
  assert.ok(workflows.length >= 3, 'the walk found no shipped workflows');
  const problems = [];
  for (const path of workflows) {
    if (!path.endsWith('.yaml')) problems.push(`${path}: not .yaml`);
    if (nameOf(read(path)) == null) problems.push(`${path}: no top-level bare kebab-case name`);
  }
  assert.deepEqual(problems, []);
});

test('the producer is release-please on push to main with the three writes', () => {
  const text = read(PRODUCER);
  assert.equal(nameOf(text), 'release-please');
  assert.deepEqual(keys(text), ['push']);
  assert.match(block(text, 'on'), /^ {2}push:\n {4}branches: \[main\]/);
  assert.deepEqual(permissions(text), ['contents: write', 'issues: write', 'pull-requests: write']);
  assert.match(text, /uses: googleapis\/release-please-action@v4\b/);
  assert.equal((text.match(/uses: /g) ?? []).length, 1, 'the producer has more than one step');
  assert.match(text, /config-file: release-please-config\.json/);
  assert.match(text, /manifest-file: \.release-please-manifest\.json/);
});

test('the consumer watches exactly release-please and carries no push trigger', () => {
  const text = read(CONSUMER);
  assert.equal(nameOf(text), 'release-deploy');
  assert.deepEqual(keys(text), ['workflow_run']);
  const trigger = block(text, 'on');
  assert.match(trigger, /^ {4}workflows: \[release-please\]$/m);
  assert.match(trigger, /^ {4}types: \[completed\]$/m);
  assert.match(trigger, /^ {4}branches: \[main\]$/m);
  assert.doesNotMatch(text, /^\s*push:/m);
  // No shipped workflow watches its own name: a self-watch is a loop.
  for (const path of workflows) {
    const file = read(path);
    const watch = block(file, 'on')?.match(/workflows: \[([^\]]+)\]/)?.[1];
    if (watch) assert.ok(!watch.split(',').map(item => item.trim()).includes(nameOf(file)), `${path} watches itself`);
  }
});

test('the consumer fires only on success and deploys the tag, not the sha', () => {
  const text = read(CONSUMER);
  assert.match(text, /github\.event\.workflow_run\.conclusion == 'success'/);
  assert.match(text, /ref: \$\{\{ github\.event\.workflow_run\.head_sha \}\}/);
  assert.ok(text.indexOf('git fetch --tags') > text.indexOf('github.event.workflow_run.head_sha'));
  assert.ok(text.includes(`git tag --points-at "$SHA" --list 'v*' | sort -V | tail -1`));
  assert.match(text, /ref: \$\{\{ steps\.tag\.outputs\.tag \}\}/);
  const message = text.indexOf('no release tag at $SHA; nothing to deploy');
  const exit = text.indexOf('exit 0');
  const deploy = text.indexOf('- name: Deploy');
  assert.ok(message >= 0 && exit > message, 'the empty result does not exit after its message');
  assert.ok(deploy > exit, 'the deploy step starts before the no-tag exit');
  assert.match(text.slice(deploy), /steps\.tag\.outputs\.tag/);
  assert.deepEqual(permissions(text), ['contents: read']);
  assert.match(block(text, 'concurrency'), /cancel-in-progress: false/);
});

test('the config picks simple with one root package and the manifest seeds 0.0.0', () => {
  assert.deepEqual(JSON.parse(read('templates/repo/release-please-config.json')), {
    'release-type': 'simple',
    'include-component-in-tag': false,
    packages: { '.': {} },
  });
  assert.deepEqual(JSON.parse(read('templates/repo/.release-please-manifest.json')), { '.': '0.0.0' });
});

test('validate.yaml replaces validate.yml and its live references move', () => {
  assert.deepEqual(walk('.github/workflows').filter(path => path.endsWith('.yml')), []);
  for (const path of ['docs/apply.md', 'tests/factory-workflow.test.js']) {
    const text = read(path);
    assert.ok(text.includes('validate.yaml'), `${path} does not cite validate.yaml`);
    assert.ok(!text.includes('validate.yml'), `${path} still cites validate.yml`);
  }
  // An accepted spec is a record, not live documentation.
  assert.match(read('docs/specs/catalog-rollout.md'), /validate\.yml/);
});
