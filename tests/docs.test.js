import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { ROOT } from '../scripts/config.js';

const read = path => readFileSync(join(ROOT, path), 'utf8');

test('the knowledge layer exists and the routing file links to it', () => {
  for (const path of ['GLOSSARY.md', 'docs/README.md', 'docs/adr/README.md', 'docs/specs/README.md', 'docs/apply.md', 'docs/factory.md'])
    assert.equal(existsSync(join(ROOT, path)), true, `${path} is missing`);

  const routing = read('AGENTS.md');
  for (const link of ['docs/README.md', 'GLOSSARY.md', 'docs/adr/', 'docs/specs/'])
    assert.ok(routing.includes(link), `AGENTS.md does not link ${link}`);
});

test('every relative link in the catalog documentation resolves', () => {
  const docs = readdirSync(join(ROOT, 'docs'), { recursive: true })
    .filter(name => name.endsWith('.md')).map(name => `docs/${name}`);
  const sources = ['AGENTS.md', 'README.md', 'GLOSSARY.md', ...docs];
  const dangling = [];
  for (const source of sources) {
    for (const [, target] of read(source).matchAll(/\]\(([^)]+)\)/g)) {
      if (/^(https?:|#|mailto:)/.test(target) || target.startsWith('<')) continue;
      const path = join(ROOT, dirname(source), target.split('#')[0]);
      if (!existsSync(path)) dangling.push(`${source}: ${target}`);
    }
  }
  assert.deepEqual(dangling, []);
});

test('the review keeps its three headings and one-line findings, and no cap returns', () => {
  const readme = read('README.md');
  const shared = read('shared/instructions.md');
  // Length is the author's judgement, not a gate: no byte or word cap survives in the README
  // or the shared contract, and nothing measures a contract's length.
  assert.doesNotMatch(readme, /^## Brevity caps$/m);
  for (const cap of ['1 KB', '800 bytes', '340 words', '130 words', '100 characters', 'over-cap'])
    for (const [path, text] of [['README.md', readme], ['shared/instructions.md', shared]])
      assert.ok(!text.includes(cap), `${path} restates the ${cap} cap`);
  // The review keeps its three headings and one-line findings, with no line or byte cap.
  for (const heading of ['## What', '## Evidence', '## Next']) assert.ok(shared.includes(heading), `shared omits ${heading}`);
  assert.match(shared, /one-line findings/);
  assert.doesNotMatch(shared, /10 rendered lines/);
  assert.doesNotMatch(shared, /findings list|evidence table/i);
  assert.doesNotMatch(readme, /10 rendered lines/);
  assert.doesNotMatch(readme, /findings list|evidence table/i);
});

test('every ADR is numbered and one decision long', () => {
  const files = readdirSync(join(ROOT, 'docs/adr')).filter(name => name.endsWith('.md') && name !== 'README.md');
  assert.ok(files.length > 0);
  for (const name of files) {
    assert.match(name, /^\d{4}-[a-z0-9-]+\.md$/, `${name} is not numbered`);
    const text = read(`docs/adr/${name}`);
    for (const heading of ['## Context', '## Decision', '## Consequences'])
      assert.ok(text.includes(heading), `${name} is missing ${heading}`);
  }
});

test('every spec records its acceptance instead of a pending proposal', () => {
  const files = readdirSync(join(ROOT, 'docs/specs')).filter(name => name.endsWith('.md') && name !== 'README.md');
  assert.ok(files.length > 0);
  for (const name of files) {
    const body = read(`docs/specs/${name}`);
    assert.match(body.split('\n')[0], /^# /, `${name} does not open with its title`);
    assert.match(body, /^Accepted \d{4}-\d{2}-\d{2}\./m, `${name} does not record an acceptance date`);
    assert.ok(!/^Proposed\./m.test(body), `${name} still reads as proposed`);
  }
});
