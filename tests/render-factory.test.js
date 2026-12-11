import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT, readJSON } from '../scripts/config.js';
import { GUIDE, MARKERS, WORKFLOW, renderDocument } from '../scripts/render-factory.js';

// The guide's position graph and position table are a projection of the workflow file: the suite
// renders them into memory and compares, so a hand edit inside either block is a failure and
// not a review finding. Both blocks are the whole rendering now — a step declares no handler, no
// edge and no presentation, so the table has nothing but the seven names — and the prose around
// them is pinned by tests/factory-workflow.test.js and tests/parity.test.js.
const workflow = readJSON(join(ROOT, WORKFLOW));
const document = readFileSync(join(ROOT, GUIDE), 'utf8');
const steps = new Map(workflow.steps.map(step => [step.status_key, step]));
const POSITIONS = ['backlog', 'todo', 'in_progress', 'in_review', 'blocked', 'done', 'cancelled'];
function block(text, name) {
  const [start, end] = MARKERS[name];
  const from = text.indexOf(start);
  const to = text.indexOf(end, from);
  return from < 0 || to < from ? '' : text.slice(from, to + end.length);
}

function guideViolations(text) {
  const violations = [];
  try {
    if (renderDocument(text, workflow) !== text) violations.push('the generated blocks differ from the workflow');
  } catch (error) {
    violations.push(error.message);
  }
  for (const name of Object.keys(MARKERS)) {
    const [start, end] = MARKERS[name];
    if (text.split(start).length !== 2 || text.split(end).length !== 2) violations.push(`expected one ${name} marker block`);
  }
  // The generated graph is the only drawing and the generated table the only position list.
  const prose = text.replace(block(text, 'graph'), '').replace(block(text, 'columns'), '');
  if ((text.match(/```mermaid/g) ?? []).length !== 1) violations.push('there is not exactly one generated graph');
  if (/```mermaid/.test(prose)) violations.push('a hand-written graph remains');
  if (/^\|\s*(?:Column|Position)\s*\|/m.test(prose)) violations.push('a hand-written position table remains');
  if (/^\|\s*Status\s*\|\s*Icon\s*\|\s*Colour\s*\|/m.test(prose)) violations.push('a hand-written presentation table remains');

  // The marker comments end with `-->`, so the blocks are read from the first line after the
  // start marker to the line before the end marker, where only the rendering lives.
  const body = name => block(text, name).split('\n').slice(1, -1).join('\n');
  const graph = body('graph');
  const columns = body('columns');
  for (const name of ['graph', 'columns'])
    if (/has-human-release|has-human-implementer/.test(block(text, name)))
      violations.push(`the generated ${name} restates a label`);
  // The graph is seven bare nodes: a `-->` or a `-.->` is an edge the workflow does not declare.
  if (/-->|-.->/.test(graph)) violations.push('the generated graph declares an edge');
  for (const key of steps.keys()) {
    if (!graph.includes(`  ${key}`)) violations.push(`the graph omits ${key}`);
    if (!columns.includes(`| \`${key}\` |`)) violations.push(`the position table omits ${key}`);
  }
  // No handler and no presentation is rendered: the step carries neither, so a seat name, an icon
  // or a colour in the block would be a value the workflow does not declare.
  for (const banned of ['Planner', 'Reviewer', 'Implementer', 'Release', 'General', 'human', '`half`', '`three_quarters`', '#0ea5e9', '#10b981'])
    if (columns.includes(banned) || graph.includes(banned)) violations.push(`the generated blocks render ${banned}`);
  return violations;
}

test('the guide is exactly what the renderer produces from the workflow', () => {
  assert.deepEqual(guideViolations(document), []);
});

test('the renderer is idempotent', () => {
  const once = renderDocument(document, workflow);
  assert.equal(renderDocument(once, workflow), once);
});

test('the graph is the seven positions and no edge, and the table carries no handler or presentation', () => {
  assert.deepEqual([...steps.keys()], POSITIONS);
  const graph = block(document, 'graph').split('\n').slice(1, -1).join('\n');
  const nodes = graph.split('\n').filter(line => /^ {2}\S+$/.test(line)).map(line => line.trim());
  assert.deepEqual(nodes, POSITIONS);
  assert.doesNotMatch(graph, /-->|-\.->/);
  assert.deepEqual(block(document, 'columns').split('\n').filter(line => line.startsWith('|')),
    ['| Position |', '| --- |', ...POSITIONS.map(key => `| \`${key}\` |`)]);
  assert.match(document, /routes\/table\.json/);
});

test('a hand edit inside the position table or the graph is a failure', () => {
  const columnEdit = document.replace('| `backlog` |', '| `backlog` | Planner |');
  assert.notEqual(columnEdit, document);
  assert.notDeepEqual(guideViolations(columnEdit), []);
  const graphEdit = document.replace('  in_progress\n', '  in_progress --> done\n');
  assert.notEqual(graphEdit, document);
  assert.notDeepEqual(guideViolations(graphEdit), []);
});

test('the renderer checks the guide offline', () => {
  const result = spawnSync(process.execPath, ['scripts/render-factory.js', '--check'], { cwd: ROOT, encoding: 'utf8' });
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /docs\/factory\.md is current/);
});
