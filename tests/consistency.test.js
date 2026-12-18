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

test('the shared brief applies the Change factory knowledge contract and keeps docs contracts opt-in', () => {
  const shared = norm(read('factory/agents/_shared.md'));
  assert.match(shared, /Change factory contract for repository knowledge applies in any change touching the target repository, not only the first interaction[\s\S]*fold live knowledge — including `GLOSSARY\.md`, stale `docs\/` trees, indexes and duplicated docs — into `AGENTS\.md` \(rules, structure, operations, `## Vocabulary`\) and `README\.md`/);
  assert.match(shared, /Inline the latest point-in-time record conclusions into `AGENTS\.md` as current rules[\s\S]*delete the record files and other obsolete constructs rather than keeping linked archives[\s\S]*git history preserves them[\s\S]*re-derive or test any uncertain conclusion/);
  assert.match(shared, /cleanup bounded to the repository's knowledge surface and its links[\s\S]*The only linked knowledge exceptions for a target repository are a migration runbook and release notes/);
  assert.match(shared, /Do not create per-repository tickets to retrofit this hygiene/);
  assert.match(shared, /Respect the target repository's own documentation contract by default; applying the Change factory contract is opt-in[\s\S]*ticket's Request or Decisions[\s\S]*human decision at any time while the ticket is active[\s\S]*in chat, on the ticket or by a direct body edit[\s\S]*no separate permission step[\s\S]*explicit escape hatch/);
  assert.doesNotMatch(shared, /before or at ticket start|active ticket is the authorization|without a separate human comment or approval/);
});

test('the repository docs state the Change factory knowledge contract and opt-in rule', () => {
  for (const file of ['README.md', 'factory/README.md']) {
    const text = norm(read(file));
    assert.match(text, /Change factory contract for repository knowledge:? applies in any change touching the (?:target )?repository, not only the first interaction/,
      `${file} scopes the knowledge contract to any change, not only the first interaction`);
    assert.match(text, /`GLOSSARY\.md`, stale `docs\/` trees, indexes and duplicated docs/,
      `${file} names the stale knowledge constructs`);
    assert.match(text, /`AGENTS\.md` \(rules, structure, operations, `## Vocabulary`\) and `README\.md`/,
      `${file} documents folding live knowledge into AGENTS.md and README.md`);
    assert.match(text, /The only linked knowledge exceptions for a target repository are a migration runbook and release notes/,
      `${file} names the explicit linked knowledge exceptions`);
    assert.match(text, /Respect the target repository's own documentation contract by default; applying the Change factory contract is opt-in[\s\S]*ticket's Request or Decisions[\s\S]*human decision at any time while the ticket is active[\s\S]*no separate permission step[\s\S]*explicit escape hatch/,
      `${file} documents the flipped default and opt-in Change factory contract`);
    assert.doesNotMatch(text, /before or at ticket start|active ticket is the authorization|without a separate human comment or approval/,
      `${file} drops the ticket-local authorization cutoff`);
  }
  const agents = norm(read('AGENTS.md'));
  assert.match(agents, /Repository hygiene follows the shared brief[\s\S]*Change factory contract for repository knowledge applies in any change touching a target repository[\s\S]*a target repository's live project and domain knowledge lives in its `AGENTS\.md` and `README\.md`[\s\S]*the only linked knowledge exceptions are a migration runbook and release notes[\s\S]*`GLOSSARY\.md`[\s\S]*`docs\/`[\s\S]*record conclusions are inlined in `AGENTS\.md` as current rules[\s\S]*Respect a target repository's own documentation contract by default; applying the Change factory contract is opt-in[\s\S]*ticket's Request or Decisions[\s\S]*human decision at any time while the ticket is active[\s\S]*no separate permission step/);
  assert.doesNotMatch(agents, /before or at ticket start|active ticket authorizes it without a separate human comment or approval/);
});

test('the AGENTS.md knowledge claim is reconciled with its Knowledge links', () => {
  const agents = read('AGENTS.md');
  const knowledge = agents.match(/^## Knowledge\n([\s\S]*?)^## /m)?.[1] ?? '';
  const linkedDocs = [...knowledge.matchAll(/\[[^\]]+\]\(([^)#]+\.md)\)/g)].map(m => m[1]);
  for (const expected of ['factory/README.md', 'factory/agents/_shared.md', 'MIGRATION.md', 'CHANGELOG.md']) {
    assert.ok(linkedDocs.includes(expected), `AGENTS.md Knowledge links ${expected}`);
  }
  const rawHygiene = agents.match(/^- Repository hygiene follows the shared brief:[\s\S]*?(?=^- |^## )/m)?.[0] ?? '';
  const hygiene = norm(rawHygiene);
  assert.ok(hygiene, 'AGENTS.md carries the repository hygiene rule');
  assert.doesNotMatch(hygiene, /live knowledge lives in this file and `README\.md`/,
    'the knowledge claim is scoped to target repositories, not asserted of this repository alone');
  assert.match(hygiene, /This repository is the factory itself[\s\S]*factory sources linked under `## Knowledge`/);
  for (const doc of linkedDocs) {
    const base = doc.split('/').pop();
    assert.ok(hygiene.includes(`\`${doc}\``) || hygiene.includes(`\`${base}\``),
      `AGENTS.md hygiene claim reconciles linked knowledge ${doc}`);
  }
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
