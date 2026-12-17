import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const cfg = JSON.parse(readFileSync(join(ROOT, 'factory/config.json'), 'utf8'));
const read = rel => readFileSync(join(ROOT, rel), 'utf8');
const norm = s => s.replace(/\s+/g, ' ').trim();

test('the shared brief does not reference config.json', () => {
  assert.doesNotMatch(read('factory/agents/_shared.md'), /config\.json/);
});

test('actor descriptions match the ownership their briefs declare', () => {
  const actorNames = new Set(cfg.agents.map(a => a.name));
  const columnActors = new Map(cfg.columns.filter(c => c.actor).map(c => [c.key, c.actor]));
  for (const a of cfg.agents) {
    const brief = norm(read(`factory/${a.instructions}`));
    const opening = brief.split(/(?<=\.)\s/)[0] ?? brief;
    for (const m of opening.matchAll(/`([a-z][a-z0-9_]*)`/g)) {
      if (!columnActors.has(m[1])) continue;
      assert.equal(columnActors.get(m[1]), a.name,
        `${a.name}: brief claims column ${m[1]} owned by ${columnActors.get(m[1])}`);
    }
    for (const m of brief.matchAll(/([A-Z][A-Za-z' -]+?) belongs to `([a-z][a-z0-9_-]*)`/g)) {
      const [, subject, owner] = m;
      if (owner === a.name) continue;
      assert.ok(actorNames.has(owner), `${a.name}: brief names unknown owner ${owner}`);
      for (const word of subject.toLowerCase().match(/[a-z]{4,}/g) ?? []) {
        assert.doesNotMatch(a.description, new RegExp(`\\b${word}\\b`, 'i'),
          `${a.name}: description claims "${subject.trim()}" which its brief assigns to ${owner}`);
      }
    }
  }
});

test('skill bindings claimed in docs match factory/config.json', () => {
  const actorNames = new Set(cfg.agents.map(a => a.name));
  const bySkill = new Map(cfg.skills.map(s => [s.name, new Set(s.agents ?? [])]));
  const docs = ['README.md', 'AGENTS.md', 'factory/README.md', 'factory/agents/_shared.md'];
  const claims = [];
  for (const file of docs) {
    const text = norm(read(file));
    const patterns = [
      /`skills\/([a-z][a-z0-9-]*)\/SKILL\.md`[^.]*?\b(?:is )?bound (?:only )?to ([^.,;]+)/g,
      /`([a-z][a-z0-9-]*)` skill (?:is )?bound (?:only )?to ([^.,;]+)/g,
    ];
    for (const re of patterns) {
      for (const m of text.matchAll(re)) {
        const bound = new Set([...m[2].matchAll(/`([a-z][a-z0-9-]*)`/g)]
          .map(x => x[1]).filter(name => actorNames.has(name)));
        claims.push({ file, skill: m[1], bound });
      }
    }
  }
  assert.ok(claims.length > 0, 'docs must state at least one skill binding');
  for (const claim of claims) {
    const expected = bySkill.get(claim.skill);
    assert.ok(expected, `${claim.file}: claims unknown skill ${claim.skill}`);
    assert.deepEqual([...claim.bound].sort(), [...expected].sort(),
      `${claim.file}: ${claim.skill} binding claim disagrees with factory/config.json`);
  }
  for (const skill of cfg.skills.filter(s => s.content.startsWith('skills/'))) {
    assert.ok(claims.some(c => c.skill === skill.name),
      `factory-local skill ${skill.name} has no documented binding claim`);
  }
});

test('the shared brief carries the CodeGraph, hygiene and current-state rules', () => {
  const shared = norm(read('factory/agents/_shared.md'));
  assert.match(shared, /`codegraph` MCP server when it is bound[\s\S]*`codegraph` CLI only where MCP is unavailable/);
  assert.match(shared, /`grep`\/`read` only for non-code files[\s\S]*read the exact file before editing/);
  assert.match(shared, /graph cannot answer or a codebase map is missing[\s\S]*read-only `scout` specialist/);
  assert.match(shared, /`codegraph init -y`[\s\S]*commit the generated `\.codegraph\/\.gitignore`[\s\S]*never add `\.codegraph\/` to the root `\.gitignore`/);
  assert.match(shared, /states only what is true now[\s\S]*history stays in git and the issue thread/);
});

test('the repository commits CodeGraph hygiene and the generic discovery line', () => {
  const codegraphIgnore = read('.codegraph/.gitignore');
  assert.match(codegraphIgnore, /^# CodeGraph data files/);
  assert.match(codegraphIgnore, /^\*$/m);
  assert.match(codegraphIgnore, /^!\.gitignore$/m);
  assert.doesNotMatch(read('.gitignore'), /^\s*\.codegraph\/?\s*$/m,
    'the root .gitignore must never ignore .codegraph/');

  const discoveryLine = 'Use CodeGraph for code discovery before `grep` or reading files: the `codegraph` MCP server when bound, otherwise the `codegraph` CLI; `grep`/`read` only for non-code files, and always read the exact file before editing.';
  assert.ok(norm(read('factory/agents/_shared.md')).includes(discoveryLine),
    'shared brief carries the generic discovery line');
  assert.ok(norm(read('AGENTS.md')).includes(discoveryLine),
    'AGENTS.md carries the generic discovery line');
});
