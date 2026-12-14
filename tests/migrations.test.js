import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { loadLedger } from '../scripts/migrations.js';
import { ROOT, resolve } from '../scripts/config.js';
import { sync } from '../scripts/sync.js';
import { fixture, writes } from './support/helpers.js';
import { id } from './support/platform.js';

const ledgerPath = root => join(root, 'migrations/changelog.jsonl');
const writeLedger = (f, events) => writeFileSync(ledgerPath(f.root), events.map(event => JSON.stringify(event)).join('\n') + '\n');
const options = f => ({ root: f.root, runner: f.runner, stateDirectory: f.stateDirectory, source: f.source, log() {} });

test('the ledger loads in order and ignores blank lines', t => {
  const f = fixture(t);
  writeLedger(f, [{ kind: 'rename', entity: 'workflow', from: 'Delivery', to: 'Factory' }, { kind: 'retire', entity: 'label', name: 'stale' }]);
  const events = loadLedger(f.root);
  assert.deepEqual(events.map(event => [event.line, event.kind]), [[1, 'rename'], [2, 'retire']]);
});

test('the ledger rejects malformed events before any platform read', t => {
  for (const event of [
    { kind: 'move', entity: 'label', name: 'x' },
    { kind: 'rename', entity: 'nope', from: 'a', to: 'b' },
    { kind: 'rename', entity: 'label', from: 'a', to: 'b', extra: true },
    { kind: 'rename', entity: 'label', from: 'a', to: 'a' },
    { kind: 'retire', entity: 'label', name: 'bug' },
    { kind: 'rename', entity: 'autopilot', from: 'a', to: 'b' },
  ]) {
    const f = fixture(t); writeLedger(f, [event]);
    assert.throws(() => resolve(f.binding, f.root), /Migration ledger/);
  }
});

test('a rename must end at a declared name or chain into a later event', t => {
  const f = fixture(t);
  writeLedger(f, [{ kind: 'rename', entity: 'label', from: 'old', to: 'nowhere' }]);
  assert.throws(() => resolve(f.binding, f.root), /neither declared nor renamed later/);
  writeLedger(f, [{ kind: 'rename', entity: 'label', from: 'old', to: 'mid' }, { kind: 'rename', entity: 'label', from: 'mid', to: 'bug' }]);
  assert.doesNotThrow(() => resolve(f.binding, f.root));
});

test('a rename cannot start from a name the catalog still declares', t => {
  const f = fixture(t);
  writeLedger(f, [{ kind: 'rename', entity: 'label', from: 'bug', to: 'defect' }]);
  assert.throws(() => resolve(f.binding, f.root), /still declared/);
});

test('an event scoped to another workspace is ignored here', t => {
  const f = fixture(t);
  writeLedger(f, [{ kind: 'rename', entity: 'label', from: 'unrelated-old', to: 'unrelated-new', workspaces: ['another-workspace'] }]);
  assert.doesNotThrow(() => resolve(f.binding, f.root));
});

test('a `*`-scoped autopilot event applies in every workspace', t => {
  const f = fixture(t);
  // The catalog declares no `Retired sweep`; the event authorizes its retirement wherever it runs.
  writeLedger(f, [{ kind: 'retire', entity: 'autopilot', name: 'Retired sweep', workspaces: ['*'] }]);
  assert.deepEqual(resolve(f.binding, f.root).migrations.map(event => event.name), ['Retired sweep']);
  // A named slug still filters: the event does not leak into another workspace.
  writeLedger(f, [{ kind: 'retire', entity: 'autopilot', name: 'Retired sweep', workspaces: ['another-workspace'] }]);
  assert.deepEqual(resolve(f.binding, f.root).migrations, []);
  // The wildcard is a rendered autopilot title's scope, not a general one: another entity
  // scoped `*` is the unscoped default with no per-workspace title to justify it.
  writeLedger(f, [{ kind: 'retire', entity: 'label', name: 'in-use', workspaces: ['*'] }]);
  assert.throws(() => resolve(f.binding, f.root), /Invalid migration \/entity/);
});

test('two chained renames apply in order and keep the object identity', t => {
  const f = fixture(t);
  f.state.labels.push({ id: id(820), name: 'ancient-label', color: '#111111', description: 'x', resource_type: 'issue' });
  const path = join(f.root, 'templates/default.json'), catalog = JSON.parse(readFileSync(path, 'utf8'));
  catalog.labels['has-human-spec'].name = 'loop-flag';
  writeFileSync(path, JSON.stringify(catalog));
  writeLedger(f, [
    { kind: 'rename', entity: 'label', from: 'ancient-label', to: 'middle-label' },
    { kind: 'rename', entity: 'label', from: 'middle-label', to: 'loop-flag' },
  ]);
  sync({ ...options(f), repository: f.binding.repository });
  assert.ok(!f.state.labels.some(label => label.name === 'ancient-label' || label.name === 'middle-label'));
  assert.equal(f.state.labels.find(label => label.name === 'loop-flag').id, id(820));
});

test('the two epic-label renames keep the live identity and their issues', t => {
  const f = fixture(t);
  f.state.labels.push({ id: id(830), name: 'human-assigned', color: '#d946ef', description: 'old', resource_type: 'issue', usage_count: 3 });
  f.state.labels.push({ id: id(831), name: 'manual-merge', color: '#f97316', description: 'old', resource_type: 'issue', usage_count: 2 });
  writeLedger(f, [
    { kind: 'rename', entity: 'label', from: 'human-assigned', to: 'has-human-implementer' },
    { kind: 'rename', entity: 'label', from: 'manual-merge', to: 'has-human-release' },
  ]);
  const result = sync({ ...options(f), repository: f.binding.repository });
  assert.equal(result.result.status, 'verified');
  const implements_ = f.state.labels.find(label => label.id === id(830));
  const releases = f.state.labels.find(label => label.id === id(831));
  assert.equal(implements_.name, 'has-human-implementer');
  assert.equal(implements_.usage_count, 3);
  assert.equal(releases.name, 'has-human-release');
  assert.equal(releases.usage_count, 2);
  assert.ok(!f.state.labels.some(label => ['human-assigned', 'manual-merge'].includes(label.name)));
  assert.equal(f.state.labels.length, 5);
  assert.deepEqual(result.result.migrations, ['human-assigned→has-human-implementer', 'manual-merge→has-human-release']);
});

test('the five label retire events load in order and resolve the catalogue', t => {
  const f = fixture(t);
  writeFileSync(ledgerPath(f.root), readFileSync(ledgerPath(ROOT)));
  const events = resolve(f.binding, f.root).migrations.filter(event => event.kind === 'retire' && event.entity === 'label');
  assert.deepEqual(events.map(event => event.name),
    ['ready-for-agent', 'ready-for-human', 'needs-triage', 'needs-info', 'wontfix']);
  assert.equal(new Set(events.map(event => event.name)).size, 5);
  for (const event of events) assert.ok(event.note.length > 0, `${event.name}: no note`);
});

test('a retired label still in use is refused until its own event is present', t => {
  const f = fixture(t);
  writeFileSync(ledgerPath(f.root), readFileSync(ledgerPath(ROOT)));
  f.state.labels.push({ id: id(840), name: 'needs-triage', color: '#123456', description: 'x', resource_type: 'issue', usage_count: 1 });
  // The line is load-bearing per name, not per file: drop this label's event and the same run
  // refuses the detach with the usage count it would orphan.
  const complete = readFileSync(ledgerPath(f.root), 'utf8');
  writeFileSync(ledgerPath(f.root), complete.split('\n').filter(line => !line.includes('"needs-triage"')).join('\n'));
  assert.throws(() => sync({ ...options(f), repository: f.binding.repository }), /needs-triage is used by 1 issue/);
  writeFileSync(ledgerPath(f.root), complete);
  const result = sync({ ...options(f), repository: f.binding.repository });
  assert.deepEqual(result.result.retired, [{ entity: 'label', key: 'needs-triage' }]);
});

test('purging a consumed rename leaves the catalog as the only declaration', t => {
  const f = fixture(t);
  const path = join(f.root, 'templates/default.json'), catalog = JSON.parse(readFileSync(path, 'utf8'));
  catalog.labels['has-human-spec'].name = 'loop-flag';
  writeFileSync(path, JSON.stringify(catalog));
  writeLedger(f, [{ kind: 'rename', entity: 'label', from: 'has-human-spec', to: 'loop-flag' }]);
  sync({ ...options(f), repository: f.binding.repository });
  writeFileSync(ledgerPath(f.root), '');
  f.state.calls = [];
  const result = sync({ ...options(f), repository: f.binding.repository });
  assert.equal(result.result.operations, 0);
  assert.equal(writes(f.state).length, 0);
});

test('a map event names the workflow, its old-to-new pairs and a note', t => {
  const f = fixture(t);
  writeLedger(f, [{ kind: 'map', entity: 'workflow', name: 'Factory', map: { gone: 'todo' }, note: 'retire the old column' }]);
  const events = resolve(f.binding, f.root).migrations;
  assert.deepEqual(events.map(event => [event.kind, event.entity, event.name, event.map]),
    [['map', 'workflow', 'Factory', { gone: 'todo' }]]);
});

test('a map event refuses a shape that could not move an issue', t => {
  for (const [event, why] of [
    [{ kind: 'map', entity: 'workflow', name: 'Factory', note: 'no pairs' }, 'no pairs'],
    [{ kind: 'map', entity: 'workflow', name: 'Factory', map: {}, note: 'empty' }, 'an empty pair map'],
    [{ kind: 'map', entity: 'workflow', name: 'Factory', map: { '': 'todo' }, note: 'blank key' }, 'an empty source'],
    [{ kind: 'map', entity: 'workflow', name: 'Factory', map: { gone: '' }, note: 'blank target' }, 'an empty target'],
    [{ kind: 'map', entity: 'label', name: 'Factory', map: { gone: 'todo' }, note: 'wrong entity' }, 'a pair on another entity'],
    [{ kind: 'map', entity: 'workflow', name: 'Factory', map: { gone: 'todo' } }, 'no note'],
    [{ kind: 'rename', entity: 'label', from: 'gone', to: 'bug', map: { gone: 'todo' } }, 'a map on another kind'],
  ]) {
    const f = fixture(t); writeLedger(f, [event]);
    assert.throws(() => resolve(f.binding, f.root), /Migration ledger/, why);
  }
});

test('a map event fails closed on a source still declared, a target nowhere, or an unknown workflow', t => {
  for (const [event, why, pattern] of [
    [{ kind: 'map', entity: 'workflow', name: 'Factory', map: { in_progress: 'todo' }, note: 'x' }, 'a source the catalog still declares', /in_progress is still declared in Factory/],
    [{ kind: 'map', entity: 'workflow', name: 'Factory', map: { gone: 'nowhere' }, note: 'x' }, 'a target no step carries', /nowhere is neither declared nor mapped later/],
    [{ kind: 'map', entity: 'workflow', name: 'Ghost', map: { gone: 'todo' }, note: 'x' }, 'a workflow the catalog does not declare', /Ghost is not a declared workflow/],
  ]) {
    const f = fixture(t); writeLedger(f, [event]);
    assert.throws(() => resolve(f.binding, f.root), pattern, why);
    // Resolution is offline: a malformed event blocks before anything is read or written.
    assert.equal(f.state.calls.length, 0, `${why}: resolution read the platform`);
  }
});

test('a map event may chain into a later event for the same workflow, and may not repeat a source', t => {
  const f = fixture(t);
  writeLedger(f, [
    { kind: 'map', entity: 'workflow', name: 'Factory', map: { gone: 'middle' }, note: 'first' },
    { kind: 'map', entity: 'workflow', name: 'Factory', map: { middle: 'todo' }, note: 'second' },
  ]);
  assert.doesNotThrow(() => resolve(f.binding, f.root));
  // The chain is what makes `middle` a declared end state; without it the first event is refused.
  writeLedger(f, [{ kind: 'map', entity: 'workflow', name: 'Factory', map: { gone: 'middle' }, note: 'first' }]);
  assert.throws(() => resolve(f.binding, f.root), /middle is neither declared nor mapped later/);
  // Two events moving the same source are ambiguous, so the ledger refuses the second name.
  writeLedger(f, [
    { kind: 'map', entity: 'workflow', name: 'Factory', map: { gone: 'todo' }, note: 'first' },
    { kind: 'map', entity: 'workflow', name: 'Factory', map: { gone: 'backlog' }, note: 'second' },
  ]);
  assert.throws(() => resolve(f.binding, f.root), /duplicate map source/);
});
