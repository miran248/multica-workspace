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
        const bound = new Set([...m[2].matchAll(/`([a-z][a-z0-9_-]*)`/g)]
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

test('the shared brief states active-ticket, idling-status, overridable-gate and field-revision rules', () => {
  const shared = norm(read('factory/agents/_shared.md'));
  assert.match(shared,
    /While a ticket exists and is still active, its actors may change whatever the change needs[\s\S]*`## Request`, `## Decisions`, `## Plan`, non-goals, the fields block, the repository and the PR[\s\S]*without asking a human first/);
  assert.match(shared,
    /Human permission is reserved for the human lane \(owner\/admin-reserved operations, secrets and account-level actions\)/);
  assert.match(shared,
    /idling status\*\* is a column where a ticket waits for a human or an external trigger rather than an agent's next step: `backlog`, `todo`, `blocked`, `human_triage`, `human_implement` and `human_merge` \(`done` and `cancelled` are terminal, not idling\)/);
  assert.match(shared,
    /Any activity of any kind on the ticket — a ticket comment, a human decision in chat, a PR discussion or update, a direct body edit, or a wakeup event such as a child closing, a dependency finishing, access being granted or missing input being supplied — makes a ticket idling in any column an active ticket: the actor woken by that activity records the decision in place in the ticket body[\s\S]*routes the ticket to the next step its brief names, carrying out the decided step\. It is not left parked for a second move/);
  assert.match(shared,
    /human gates remain approval gates for `merge`[\s\S]*activity that implies another step \(such as back to `implement`\) routes there, and an answer that leaves the pending decision with the human is recorded in the body and routed back to that human column rather than parking silently/);
  assert.match(shared,
    /fields block is live state, not a lock[\s\S]*Any column may revise it in place[\s\S]*raising or lowering `risk`, or changing `lane`, `verify`, `deploy`, `implement` or `merge_mode`[\s\S]*one-line reason/);
  assert.match(shared,
    /Triage's values are starting defaults[\s\S]*apply a human override in place instead of leaving it for a human edit/);
  assert.match(shared,
    /human gates \(`human_implement` when `implement: human`, `human_merge` when `risk: high`\) are the default routes[\s\S]*not locks; on a human gate the human's move is still the approval itself/);
  assert.match(shared, /Column ownership governs routing and moving only/);
  assert.match(shared,
    /A human decision can enter the ticket from capture onward: it is carried into `## Request` at creation, and any later activity while the ticket is active alters it/);
  assert.match(shared,
    /In chat, `general` may edit or comment on any active ticket directly[\s\S]*without going through the ticket's column actor, and records a human's chat decision on any active ticket directly, routing an idling ticket to the next step the decision implies while leaving a human gate's approval move to the human; it never implements in chat\. Capturing a new ticket still leaves its fields to triage/);
  assert.match(shared,
    /Under the idling-status rule:[\s\S]*Whenever you move a ticket to `blocked`, write a `## Blocked` block[\s\S]*activates the idling ticket and the woken actor routes it to `return:`/);
  assert.match(shared,
    /A human comment that carries the result of a `## Human request` block is the decision: that activity activates the idling ticket[\s\S]*## Human evidence/);
  assert.doesNotMatch(shared, /mechanical resume|mechanical move/i);
  assert.doesNotMatch(shared, /wakes an agent to answer|wakes you to answer|not to move the ticket/i);
  assert.doesNotMatch(shared, /ticket sits in `human_triage` and a human comment/);
});

test('column and actor briefs point at the shared active-ticket, idling and field rules', () => {
  const general = norm(read('factory/agents/general.md'));
  assert.match(general,
    /shared brief's active-ticket and idling-status rules[\s\S]*edit or comment directly[\s\S]*without going through its column actor/);
  assert.match(general, /record a human's chat decision on any active ticket directly/);
  assert.match(general,
    /activates an idling ticket: apply the workflow move it implies directly instead of asking for another confirmation, leaving a human gate's approval move to the human/);
  assert.match(general, /never choose routing or decide a direction on your own/);
  assert.match(general, /never write an assignee/);
  assert.match(general, /never implement in chat/);
  assert.match(general, /for a new ticket the `triage` actor owns the fields/);
  assert.doesNotMatch(general, /mechanical move/i);
  assert.doesNotMatch(general, /Never move a ticket you do not own/i);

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
  assert.match(humanMerge,
    /shared brief's idling-status rule[\s\S]*activity that implies another step \(such as back to `implement`\) routes there, and an answer that leaves the pending decision with you is recorded in the body and routed back to `human_merge` rather than parking silently/);
  assert.doesNotMatch(humanMerge, /not to move/i);

  const humanImplement = norm(read('factory/columns/human_implement.md'));
  assert.match(humanImplement,
    /shared brief's idling-status rule[\s\S]*activity that implies another step[\s\S]*routed back to `human_implement` rather than parking silently/);

  const humanTriage = norm(read('factory/columns/human_triage.md'));
  assert.match(humanTriage,
    /shared brief's idling-status rule[\s\S]*activates the idling ticket[\s\S]*records the decision in place in the ticket body and routes the ticket to the next step its brief names/);
  assert.match(humanTriage,
    /## Human request[\s\S]*same rule that comment is the decision[\s\S]*## Human evidence/);
  assert.doesNotMatch(humanTriage, /ticket sits in `blocked`/);
  assert.doesNotMatch(humanTriage, /The comment is the decision\. Once it is recorded/);
});

test('the vocabulary table carries active-ticket, idling-status, field-revision and overridable-gate terms', () => {
  const shared = read('factory/agents/_shared.md');
  const section = shared.slice(shared.indexOf('## Vocabulary'));
  assert.match(section, /^\| active ticket \|[^\n]*any activity on a ticket idling in any column activates it[^\n]*actor woken records the decision in place[^\n]*without asking a human first/m);
  assert.match(section, /^\| idling status \|[^\n]*`backlog`, `todo`, `blocked`, `human_triage`, `human_implement`, `human_merge`[^\n]*terminal, not idling/m);
  assert.match(section, /^\| field revision \|[^\n]*one-line reason/m);
  assert.match(section, /^\| human gate \|[^\n]*default routes[^\n]*overridable by a field revision[^\n]*activity on an idling gate ticket/m);
  assert.doesNotMatch(section, /not to move the ticket/i);
  assert.match(section, /^\| risk \|[^\n]*revisable in place/m);
  assert.match(section, /^\| plan fields \|[^\n]*live fields block[^\n]*any column may revise it in place/m);
});

test('README, factory README and AGENTS.md document the active-ticket and idling-status rules', () => {
  for (const file of ['README.md', 'factory/README.md', 'AGENTS.md']) {
    const text = norm(read(file));
    assert.match(text, /active ticket/i, `${file}: names active tickets`);
    assert.match(text, /idling status/i, `${file}: names idling statuses`);
    assert.match(text,
      /`backlog`, `todo`, `blocked`, `human_triage`, `human_implement` and `human_merge` \(`done` and `cancelled` are terminal, not idling\)/i,
      `${file}: names the idling-status set and terminal columns`);
    assert.match(text, /fields block is live state/i, `${file}: describes the live fields block`);
    assert.match(text, /starting defaults/i, `${file}: names triage's values as starting defaults`);
    assert.match(text, /human override/i, `${file}: says a human override is applied in place`);
    assert.match(text, /not locks|rather than locks/i, `${file}: says human gates are overridable default routes`);
    assert.match(text, /any activity of any kind on the ticket/i,
      `${file}: states the generic activity-to-decision rule`);
    assert.match(text, /records? (?:it|that decision|the decision|a human's chat decision)[^\n]*(?:in place|directly)/i,
      `${file}: says a decision is recorded in place by the current actor or general`);
    assert.match(text, /human decision can enter at capture in `## Request`/i,
      `${file}: states a human decision enters at capture and later activity alters it`);
    assert.match(text, /activity on an idling gate ticket/i,
      `${file}: says activity on an idling gate ticket is not parked`);
    assert.match(text, /general[^\n]*edit or comment/i, `${file}: states general's active-ticket edit/comment rule`);
    assert.doesNotMatch(text, /mechanical move|mechanical resume/i,
      `${file}: drops the removed mechanical-move carve-out`);
    assert.doesNotMatch(text, /not to move the ticket/i,
      `${file}: drops the removed human-gate carve-out`);
  }
});
