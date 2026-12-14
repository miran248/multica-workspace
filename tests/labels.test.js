import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { sync } from '../scripts/sync.js';
import { ROOT, readJSON, resolve } from '../scripts/config.js';
import { fixture, writes } from './support/helpers.js';
import { id } from './support/platform.js';

const options = f => ({ root: f.root, runner: f.runner, stateDirectory: f.stateDirectory, source: f.source, log() {} });
const catalog = () => readJSON(join(ROOT, 'templates/default.json')).labels;
// The five names the ledger retires, in the order the events were written.
const RETIRED = ['ready-for-agent', 'ready-for-human', 'needs-triage', 'needs-info', 'wontfix'];
const ledger = () => readFileSync(join(ROOT, 'migrations/changelog.jsonl'));
const editCatalog = (f, mutate) => {
  const path = join(f.root, 'templates/default.json'), value = readJSON(path);
  mutate(value.labels);
  writeFileSync(path, JSON.stringify(value));
};
const writeLedger = (f, events) => writeFileSync(join(f.root, 'migrations/changelog.jsonl'),
  events.map(event => JSON.stringify(event)).join('\n') + '\n');

test('the shared catalog declares five issue labels: the two category labels and the three epic flags', () => {
  const labels = catalog(), entries = Object.entries(labels);
  assert.equal(entries.length, 5);
  // The category half is exactly the `triage: true` entries; the flags are the rest.
  assert.deepEqual(entries.filter(([, label]) => label.triage === true).map(([key]) => key).sort(), ['bug', 'enhancement']);
  assert.deepEqual(entries.filter(([, label]) => label.triage === false).map(([key]) => key).sort(),
    ['has-human-implementer', 'has-human-release', 'has-human-spec']);
  // The five wayfinder labels are gone with the skill that read them: a label no role reads is the
  // defect the retirement removes, and the catalogue is where it is declared.
  assert.deepEqual(Object.keys(labels).filter(key => key.startsWith('wayfinder-')), []);
  // The five retired names leave the catalogue and its declared names alike; the ledger event is
  // the other half, and P4 reads both together.
  for (const name of RETIRED) {
    assert.ok(!Object.hasOwn(labels, name), `${name} is still declared`);
    assert.ok(!Object.values(labels).some(label => label.name === name), `${name} is still a declared name`);
  }
  for (const [key, label] of entries) {
    assert.equal(label.name, key, key);
    assert.equal(label.resource_type, 'issue', key);
    assert.match(label.color, /^#[0-9a-f]{6}$/, key);
    assert.ok(label.description.length > 0, key);
  }
  const liveNames = Object.values(labels).map(label => label.name);
  assert.equal(new Set(liveNames).size, liveNames.length);
  assert.ok(!Object.keys(labels).includes('production'), 'a production label is declared');
  for (const old of ['human-assigned', 'manual-merge']) assert.ok(!liveNames.includes(old), old);
});

test('every agent instruction carries the canonical-role-to-label mapping', t => {
  const f = fixture(t), resolved = resolve(f.binding, f.root);
  const mapping = 'Triage labels (canonical role → workspace issue label): bug→bug, enhancement→enhancement. ' +
    'Every triaged issue carries exactly one category label; a blocked ticket carries its `hold-reason` property instead.';
  for (const role of Object.keys(resolved.agents)) assert.ok(resolved.agents[role].instructions.includes(mapping), role);
});

test('README and the catalog label descriptions name no retired label', () => {
  const readme = readFileSync(join(ROOT, 'README.md'), 'utf8');
  const descriptions = Object.values(catalog()).map(label => label.description).join('\n');
  for (const name of ['has-loop', ...RETIRED, 'wayfinder-']) {
    assert.ok(!readme.includes(name), `README names the retired label ${name}`);
    assert.ok(!descriptions.includes(name), `a label description names the retired label ${name}`);
  }
});

test('duplicate catalog label names are refused before any write', t => {
  const f = fixture(t);
  editCatalog(f, labels => { labels['has-human-spec'].name = 'bug'; });
  assert.throws(() => resolve(f.binding, f.root), /Duplicate label name/);
});

test('sync creates the five labels by name and then converges', t => {
  const f = fixture(t);
  const result = sync({ ...options(f), repository: f.binding.repository });
  assert.equal(result.result.status, 'verified');
  assert.deepEqual(f.state.labels.map(label => label.name).sort(), Object.values(catalog()).map(label => label.name).sort());
  for (const [, definition] of Object.entries(catalog())) {
    const live = f.state.labels.find(label => label.name === definition.name);
    assert.equal(live.color, definition.color);
    assert.equal(live.description, definition.description);
  }
  f.state.calls = [];
  const second = sync({ ...options(f), repository: f.binding.repository });
  assert.equal(second.result.operations, 0);
  assert.equal(writes(f.state).length, 0);
});

test('a same-name live label is updated in place, never duplicated', t => {
  const f = fixture(t);
  f.state.labels.push({ id: id(810), name: 'has-human-spec', color: '#111111', description: 'stale', resource_type: 'issue' });
  sync({ ...options(f), repository: f.binding.repository });
  assert.equal(f.state.labels.filter(label => label.name === 'has-human-spec').length, 1);
  const live = f.state.labels.find(label => label.id === id(810));
  assert.equal(live.color, catalog()['has-human-spec'].color);
  assert.equal(f.state.labels.length, 5);
});

test('a drifted live label is updated in place and keeps its identity', t => {
  const f = fixture(t);
  sync({ ...options(f), repository: f.binding.repository });
  const live = f.state.labels.find(label => label.name === 'bug');
  live.color = '#000000';
  live.description = 'stale';
  f.state.calls = [];
  sync({ ...options(f), repository: f.binding.repository });
  const after = f.state.labels.find(label => label.id === live.id);
  assert.equal(after.color, catalog().bug.color);
  assert.equal(after.description, catalog().bug.description);
  assert.equal(f.state.labels.length, 5);
});

test('a catalog label rename declared in the ledger keeps the live label identity', t => {
  const f = fixture(t);
  sync({ ...options(f), repository: f.binding.repository });
  const before = f.state.labels.find(label => label.name === 'bug');
  editCatalog(f, labels => { labels.bug.name = 'defect'; });
  writeLedger(f, [{ kind: 'rename', entity: 'label', from: 'bug', to: 'defect' }]);
  sync({ ...options(f), repository: f.binding.repository });
  const after = f.state.labels.find(label => label.id === before.id);
  assert.equal(after.name, 'defect');
  assert.ok(!f.state.labels.some(label => label.name === 'bug'));
  assert.equal(f.state.labels.length, 5);
  assert.match(resolve(f.binding, f.root).agents.general.instructions, /bug→defect/);
});

test('a rename onto a name another live label already uses is refused', t => {
  const f = fixture(t);
  sync({ ...options(f), repository: f.binding.repository });
  f.state.labels.push({ id: id(814), name: 'defect', color: '#123456', description: 'other', resource_type: 'issue' });
  editCatalog(f, labels => { labels.bug.name = 'defect'; });
  writeLedger(f, [{ kind: 'rename', entity: 'label', from: 'bug', to: 'defect' }]);
  f.state.calls = [];
  assert.throws(() => sync({ ...options(f), repository: f.binding.repository }), /both bug and defect exist as label/);
  assert.equal(writes(f.state).length, 0);
});

test('an unused undeclared label is retired', t => {
  const f = fixture(t);
  f.state.labels.push({ id: id(813), name: 'unused-flag', color: '#123456', description: 'stale', resource_type: 'issue', usage_count: 0 });
  const result = sync({ ...options(f), repository: f.binding.repository });
  assert.deepEqual(result.result.retired, [{ entity: 'label', key: 'unused-flag' }]);
  assert.ok(!f.state.labels.some(label => label.name === 'unused-flag'));
});

test('a used undeclared label refuses until a retire event authorizes the detach', t => {
  const f = fixture(t);
  f.state.labels.push({ id: id(815), name: 'in-use', color: '#123456', description: 'x', resource_type: 'issue', usage_count: 2 });
  assert.throws(() => sync({ ...options(f), repository: f.binding.repository }), /in-use is used by 2 issue/);
  assert.ok(f.state.labels.some(label => label.name === 'in-use'));
  writeLedger(f, [{ kind: 'retire', entity: 'label', name: 'in-use' }]);
  const result = sync({ ...options(f), repository: f.binding.repository });
  assert.deepEqual(result.result.retired, [{ entity: 'label', key: 'in-use' }]);
});

test('a sync deletes the five retired labels, and the category half survives it', t => {
  const f = fixture(t);
  // The five live labels carry the usage counts the catalogue measured before the retirement;
  // `ready-for-agent`'s fifty uses are why one write cannot resolve without the other.
  const live = { 'ready-for-agent': 50, 'ready-for-human': 2, 'needs-triage': 1, 'needs-info': 0, wontfix: 0 };
  for (const [index, [name, usage]] of Object.entries(live).entries())
    f.state.labels.push({ id: id(860 + index), name, color: '#123456', description: 'retired', resource_type: 'issue', usage_count: usage });
  assert.throws(() => sync({ ...options(f), repository: f.binding.repository }), /ready-for-agent is used by 50 issue/);
  // The repository's own ledger is the authorizing half of the pair.
  writeFileSync(join(f.root, 'migrations/changelog.jsonl'), ledger());
  const result = sync({ ...options(f), repository: f.binding.repository });
  assert.equal(result.result.status, 'verified');
  assert.deepEqual(result.result.retired.map(item => item.key).sort(), [...RETIRED].sort());
  for (const name of RETIRED) assert.ok(!f.state.labels.some(label => label.name === name), `${name} survived the sync`);
  for (const name of ['bug', 'enhancement']) assert.ok(f.state.labels.some(label => label.name === name), `${name} did not survive the sync`);
  assert.equal(f.state.labels.length, 5);
});

test('a declared label with the wrong live resource type stops the run before any write', t => {
  const f = fixture(t);
  sync({ ...options(f), repository: f.binding.repository });
  f.state.labels.find(label => label.name === 'bug').resource_type = 'skill';
  f.state.calls = [];
  assert.throws(() => sync({ ...options(f), repository: f.binding.repository }), /Label resource type drift: bug/);
  assert.equal(writes(f.state).length, 0);
});

test('a declared label missing from the workspace is recreated by name', t => {
  const f = fixture(t);
  sync({ ...options(f), repository: f.binding.repository });
  f.state.labels = f.state.labels.filter(label => label.name !== 'bug');
  f.state.calls = [];
  sync({ ...options(f), repository: f.binding.repository });
  assert.ok(f.state.labels.some(label => label.name === 'bug'));
  assert.equal(f.state.labels.length, 5);
});

test('the shared instructions file stays the generic capped contract', () => {
  assert.ok(!readFileSync(join(ROOT, 'shared/instructions.md'), 'utf8').includes('Triage labels'));
});
