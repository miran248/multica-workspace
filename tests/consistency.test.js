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

test('the shared brief states active-ticket, overridable-gate and field-revision rules', () => {
  const shared = norm(read('factory/agents/_shared.md'));
  assert.match(shared,
    /While a ticket exists and is still active, its actors may change whatever the change needs[\s\S]*`## Request`, `## Decisions`, `## Plan`, non-goals, the fields block, the repository and the PR[\s\S]*without asking a human first/);
  assert.match(shared,
    /Human permission is reserved for the human lane \(owner\/admin-reserved operations, secrets and account-level actions\)/);
  assert.match(shared,
    /fields block is live state, not a lock[\s\S]*Any column may revise it in place[\s\S]*raising or lowering `risk`, or changing `lane`, `verify`, `deploy`, `implement` or `merge_mode`[\s\S]*one-line reason/);
  assert.match(shared,
    /Triage's values are starting defaults[\s\S]*apply a human override in place instead of leaving it for a human edit/);
  assert.match(shared,
    /human gates \(`human_implement` when `implement: human`, `human_merge` when `risk: high`\) are the default routes[\s\S]*not locks/);
  assert.match(shared, /Column ownership governs routing and moving only/);
  assert.match(shared,
    /Any activity inside or outside the ticket — chat, a ticket comment, a PR discussion or a direct body edit — can introduce a new decision of any kind[\s\S]*current actor records that decision in place in the ticket body[\s\S]*continues its column, with no extra gate, column move or separate permission step/);
  assert.match(shared,
    /A human decision can enter the ticket from capture onward: it is carried into `## Request` at creation, and any later activity while the ticket is active alters it/);
  assert.match(shared,
    /In chat, `general` may edit or comment on any active ticket directly[\s\S]*without going through the ticket's column actor, and records a human's chat decision on any active ticket directly; while never moving a ticket except the mechanical move a human decision implies and never implementing in chat. Capturing a new ticket still leaves its fields to triage/);
});

test('column and actor briefs point at the shared active-ticket and field rules', () => {
  const general = norm(read('factory/agents/general.md'));
  assert.match(general,
    /shared brief's active-ticket rule[\s\S]*edit or comment directly[\s\S]*without going through its column actor/);
  assert.match(general, /record a human's chat decision on any active ticket directly/);
  assert.match(general,
    /When a human decision requires a workflow move[\s\S]*apply that move directly in chat instead of asking for another confirmation/);
  assert.match(general, /never choose routing or decide a direction on your own/);
  assert.match(general, /never move a ticket except the mechanical move a human decision implies/);
  assert.match(general, /never implement in chat/);
  assert.match(general, /for a new ticket the `triage` actor owns the fields/);

  const triage = norm(read('factory/columns/triage.md'));
  assert.match(triage, /starting defaults; the shared brief's field-revision rule governs later revisions and human overrides/);
  assert.doesNotMatch(triage, /frozen/i);

  const review = norm(read('factory/columns/review.md'));
  assert.match(review, /shared brief's field-revision rule[\s\S]*raising or lowering `risk`/);
  assert.doesNotMatch(review, /never lower/i);

  const implement = norm(read('factory/columns/implement.md'));
  assert.match(implement, /shared brief's active-ticket and field-revision rules/);

  const plan = norm(read('factory/columns/plan.md'));
  assert.match(plan, /fields block is live state under the shared brief's field-revision rule/);

  const humanMerge = norm(read('factory/columns/human_merge.md'));
  assert.match(humanMerge, /lowers the risk, revise `risk`[\s\S]*shared brief's field-revision rule/);
});

test('the vocabulary table carries active-ticket, field-revision and overridable-gate terms', () => {
  const shared = read('factory/agents/_shared.md');
  const section = shared.slice(shared.indexOf('## Vocabulary'));
  assert.match(section, /^\| active ticket \|[^\n]*any activity can introduce a decision[^\n]*records in place[^\n]*without asking a human first/m);
  assert.match(section, /^\| field revision \|[^\n]*one-line reason/m);
  assert.match(section, /^\| human gate \|[^\n]*default routes[^\n]*overridable by a field revision/m);
  assert.match(section, /^\| risk \|[^\n]*revisable in place/m);
  assert.match(section, /^\| plan fields \|[^\n]*live fields block[^\n]*any column may revise it in place/m);
});

test('README, factory README and AGENTS.md document the active-ticket rules', () => {
  for (const file of ['README.md', 'factory/README.md', 'AGENTS.md']) {
    const text = norm(read(file));
    assert.match(text, /active ticket/i, `${file}: names active tickets`);
    assert.match(text, /fields block is live state/i, `${file}: describes the live fields block`);
    assert.match(text, /starting defaults/i, `${file}: names triage's values as starting defaults`);
    assert.match(text, /human override/i, `${file}: says a human override is applied in place`);
    assert.match(text, /not locks|rather than locks/i, `${file}: says human gates are overridable default routes`);
    assert.match(text, /any activity[^\n]*(?:inside or outside the ticket|can introduce a new decision)/i,
      `${file}: states the generic activity-to-decision rule`);
    assert.match(text, /records? (?:it|that decision|a human's chat decision)[^\n]*(?:in place|directly)/i,
      `${file}: says a decision is recorded in place by the current actor or general`);
    assert.match(text, /general[^\n]*edit or comment/i, `${file}: states general's active-ticket edit/comment rule`);
    assert.match(text, /mechanical move a human decision implies/i,
      `${file}: states general's mechanical-move exception`);
  }
});
