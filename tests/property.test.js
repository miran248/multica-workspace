import test from 'node:test';
import assert from 'node:assert/strict';
import { chmodSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { ROOT, loadTemplate, readJSON } from '../scripts/config.js';
import { property, propertyArgv } from '../scripts/property.js';
import { fixture, apply } from './support/helpers.js';

const editCatalog = (root, mutate) => {
  const path = join(root, 'templates/default.json');
  const catalog = readJSON(path);
  mutate(catalog);
  writeFileSync(path, JSON.stringify(catalog));
};

const optionsArgs = property => property.options.flatMap(option => ['--option', option]);

test('the recipe renders the declared create and update argv equal to the sync effect', t => {
  const f = fixture(t);
  const catalog = loadTemplate('default', f.root);
  const [declared] = Object.values(catalog.properties);

  const create = propertyArgv(catalog, 'create');
  assert.deepEqual(create, ['property', 'create', '--name', declared.name, '--type', declared.type,
    '--description', declared.description, ...optionsArgs(declared)]);

  const update = propertyArgv(catalog, 'update');
  assert.deepEqual(update, ['property', 'update', declared.name, '--name', declared.name,
    '--description', declared.description, ...optionsArgs(declared)]);
  assert.equal(update.includes('--type'), false, 'update carries --type, which the platform refuses');

  apply(f);
  const created = f.state.calls.find(([, entity, action]) => entity === 'property' && action === 'create');
  assert.ok(created, 'the sync effect never created the declared property');
  assert.deepEqual(created.slice(1), create, 'the create argv differs from the sync effect');

  const live = f.state.properties.find(item => item.name === declared.name);
  editCatalog(f.root, next => {
    next.properties[declared.name].options = [...next.properties[declared.name].options, 'never-started'];
  });
  const drifted = propertyArgv(loadTemplate('default', f.root), 'update');
  f.state.calls = [];
  apply(f);
  const recorded = f.state.calls.find(([, entity, action]) => entity === 'property' && action === 'update');
  assert.ok(recorded, 'the sync effect never updated the drifted property');
  assert.deepEqual(recorded.slice(1, 3), ['property', 'update']);
  assert.equal(recorded[3], live.id);
  assert.deepEqual(recorded.slice(4), drifted.slice(3), 'the update flags differ from the sync effect');
});

test('the name defaults only on a single-property declaration and an undeclared name refuses before any call', t => {
  const f = fixture(t);
  const catalog = loadTemplate('default', f.root);
  const [declared] = Object.values(catalog.properties);
  // The recipe runs unscoped under the shell's own workspace context; the double addresses its
  // fixture workspace, so the test binds the workspace the recipe leaves to the CLI.
  const runner = (...args) => f.runner(f.binding.workspace_id, ...args.slice(1));

  const record = property({ root: f.root, runner, verb: 'create' });
  assert.equal(record.name, declared.name);
  assert.equal(f.state.calls.length, 1);
  assert.deepEqual(f.state.calls[0].slice(1), propertyArgv(catalog, 'create'));

  f.state.calls = [];
  assert.throws(() => property({ root: f.root, runner, verb: 'update', name: 'not-declared' }),
    error => error.message.includes(declared.name) && error.message.includes('not-declared'));
  assert.equal(f.state.calls.length, 0, 'an undeclared name reached the platform');

  editCatalog(f.root, next => { next.properties['another'] = { ...next.properties[declared.name], name: 'another' }; });
  assert.throws(() => property({ root: f.root, runner, verb: 'create' }),
    error => error.message.includes(declared.name) && error.message.includes('another'));
  assert.equal(f.state.calls.length, 0);

  editCatalog(f.root, next => { next.properties = {}; });
  assert.throws(() => property({ root: f.root, runner, verb: 'create' }), /no properties/);
  assert.equal(f.state.calls.length, 0);
});

test('the platform refusal text and exit status propagate unchanged through the runner', t => {
  const bin = mkdtempSync(join(tmpdir(), 'property-bin-'));
  t.after(() => rmSync(bin, { recursive: true, force: true }));
  const fake = join(bin, 'multica');
  writeFileSync(fake, "#!/bin/sh\necho 'You do not have permission to access this resource' >&2\nexit 3\n");
  chmodSync(fake, 0o755);
  const refused = spawnSync(process.execPath, [join(ROOT, 'scripts/property.js'), 'create'], {
    cwd: ROOT, env: { ...process.env, PATH: `${bin}:${process.env.PATH}` }, encoding: 'utf8',
  });
  assert.equal(refused.status, 3, refused.stdout + refused.stderr);
  assert.match(refused.stderr, /You do not have permission to access this resource/);
  assert.equal(refused.stdout, '');
});
