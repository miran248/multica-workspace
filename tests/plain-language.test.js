import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { markdownSurfaces, readScriptProse, stripRuntimeBlock } from './prose.js';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const read = rel => stripRuntimeBlock(readFileSync(join(ROOT, rel), 'utf8'), { root: ROOT, rel });
const norm = s => s.replace(/\s+/g, ' ').trim();

function sectionOf(markdown, heading) {
  const lines = markdown.split('\n');
  let inFence = false;
  let start = -1;
  const out = [];
  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    if (/^```/.test(line.trim())) inFence = !inFence;
    if (start < 0) {
      if (!inFence && line === `## ${heading}`) start = i + 1;
      continue;
    }
    if (!inFence && /^## /.test(line)) break;
    out.push(line);
  }
  return start < 0 ? '' : out.join('\n');
}

test('the plain-language rulebook has one home and the docs point at it', () => {
  const agents = read('AGENTS.md');
  const section = sectionOf(agents, 'Plain language');
  assert.ok(section, 'AGENTS.md carries the ## Plain language rulebook');
  const text = norm(section);
  for (const principle of ['relevance', 'findability', 'comprehensibility', 'usability']) {
    assert.match(text, new RegExp(`\\b${principle}\\b`, 'i'), `names the ${principle} principle`);
  }
  assert.match(text, /ISO 24495-1:2023/);
  assert.match(text, /ISO\/IEC\/IEEE 26514:2022/);
  assert.match(text, /WCAG 2\.2/);
  assert.match(text, /derived from ISO 24495-1/);
  assert.doesNotMatch(text, /at most \d+ words|\b\d+\s+words?\b|word-count|counting method|word cap/i,
    'the rulebook caps no sentence or paragraph length and describes no word-count method');
  assert.match(text, /no reading-level index gate/);
  assert.match(text, /fresh-reader spot check/);
  assert.match(text, /not certified|certification is not claimed/i);
  assert.match(text, /what is true now[\s\S]*what was decided[\s\S]*what (?:the reader|you) must do next/i);
  assert.match(text, /tests\/plain-language\.test\.js/);

  for (const file of ['README.md', 'factory/README.md']) {
    const doc = norm(read(file));
    assert.match(doc, /## Plain language/, `${file} points at the AGENTS.md rulebook`);
    assert.match(doc, /AGENTS\.md/, `${file} names the rulebook home`);
    assert.doesNotMatch(doc, /at most \d+ words|\b\d+\s+words?\b|\b\d+-word\b|word-count|counting method|ISO\/IEC\/IEEE 26514|WCAG 2\.2/,
      `${file} points at the rulebook instead of restating it`);
  }
  const full = norm(agents);
  assert.match(full, /tests\/plain-language\.test\.js/);
  assert.doesNotMatch(full, /plain-language caps/i,
    'AGENTS.md makes no stale claim that plain-language caps are enforced');
  assert.doesNotMatch(full, /at most \d+ words|\b\d+\s+words?\b|\b\d+-word\b|word-count|counting method|word cap/i,
    'AGENTS.md states no word cap or word-count method outside the rulebook');
});

test('markdown checks skip daemon sidecars and strip the runtime block at a daemon run root in both checkout modes', t => {
  const dir = mkdtempSync(join(tmpdir(), 'factory-sidecar-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  mkdirSync(join(dir, '.multica', 'project'), { recursive: true });
  writeFileSync(join(dir, '.multica', 'project', 'resources.json'), '{}');
  writeFileSync(join(dir, '.multica', 'notes.md'), '# injected sidecar\n');
  mkdirSync(join(dir, '.pi', 'skills', 'demo'), { recursive: true });
  writeFileSync(join(dir, '.pi', 'skills', 'demo', 'SKILL.md'), '# injected skill\n');
  mkdirSync(join(dir, '.claude', 'skills', 'demo'), { recursive: true });
  writeFileSync(join(dir, '.claude', 'skills', 'demo', 'SKILL.md'), '# injected skill\n');
  const runtime = '<!-- BEGIN MULTICA-RUNTIME (auto-managed; do not edit) -->\n## Runtime\n\ninjected task prose\n<!-- END MULTICA-RUNTIME -->\n';
  writeFileSync(join(dir, 'AGENTS.md'), `# repo\n\nTracked content.\n\n${runtime}`);

  assert.deepEqual(markdownSurfaces(dir).map(file => relative(dir, file).replaceAll('\\', '/')), ['AGENTS.md'],
    'a shared in-place checkout skips daemon sidecar directories');
  assert.equal(stripRuntimeBlock(readFileSync(join(dir, 'AGENTS.md'), 'utf8'), { root: dir, rel: 'AGENTS.md' }).trim(),
    '# repo\n\nTracked content.', 'the shared in-place checkout runtime block is removed before content checks');

  const managed = mkdtempSync(join(tmpdir(), 'factory-managed-workdir-'));
  t.after(() => rmSync(managed, { recursive: true, force: true }));
  mkdirSync(join(managed, '.multica', 'project'), { recursive: true });
  writeFileSync(join(managed, '.multica', 'project', 'resources.json'), '{}');
  mkdirSync(join(managed, '.pi', 'skills', 'demo'), { recursive: true });
  writeFileSync(join(managed, '.pi', 'skills', 'demo', 'SKILL.md'), '# injected skill\n');
  writeFileSync(join(managed, 'AGENTS.md'), `# task workdir\n\n${runtime}`);
  const repo = join(managed, 'multica-workspace');
  mkdirSync(repo);
  writeFileSync(join(repo, 'AGENTS.md'), '# repo\n\nTracked content.\n');
  writeFileSync(join(repo, 'README.md'), '# repo readme\n');
  assert.deepEqual(markdownSurfaces(managed).map(file => relative(managed, file).replaceAll('\\', '/')),
    ['AGENTS.md', 'multica-workspace/AGENTS.md', 'multica-workspace/README.md'],
    'a managed task workdir skips root daemon sidecars and scans the run-root and checked-out repository markdown');
  assert.equal(stripRuntimeBlock(readFileSync(join(managed, 'AGENTS.md'), 'utf8'), { root: managed, rel: 'AGENTS.md' }).trim(),
    '# task workdir', 'the managed task workdir run-root AGENTS.md drops the injected runtime block');
  assert.deepEqual(markdownSurfaces(repo).map(file => relative(repo, file).replaceAll('\\', '/')),
    ['AGENTS.md', 'README.md'], 'the checked-out repository directory scans repository markdown');
  assert.equal(stripRuntimeBlock(readFileSync(join(repo, 'AGENTS.md'), 'utf8'), { root: repo, rel: 'AGENTS.md' }),
    '# repo\n\nTracked content.\n', 'the checked-out repository directory keeps ordinary repository AGENTS.md content');
});

test('markdown surfaces use one recursive walker over every markdown file except CHANGELOG.md', () => {
  const surfaces = markdownSurfaces(ROOT).map(file => relative(ROOT, file));
  for (const expected of [
    'AGENTS.md', 'README.md', 'MIGRATION.md', 'factory/README.md', 'factory/sync.md',
    'factory/agents/_shared.md', 'factory/columns/review.md',
    'factory/skills/review/SKILL.md', 'skills/research/SKILL.md',
    'skills/tdd/SKILL.md', 'skills/grilling/SKILL.md',
  ]) {
    assert.ok(surfaces.includes(expected), `the walker covers ${expected}`);
  }
  assert.ok(!surfaces.includes('CHANGELOG.md'), 'the walker excludes released history CHANGELOG.md');
  assert.ok(surfaces.every(file => file.endsWith('.md')), 'the walker returns only markdown files');
});

test('the shared brief carries the ticket-body template section', () => {
  const shared = read('factory/agents/_shared.md');
  const section = sectionOf(shared, 'Ticket-body templates');
  assert.ok(section, 'shared brief carries ## Ticket-body templates');
  const text = norm(section);
  assert.match(text, /what is true now/i);
  assert.match(text, /what was decided/i);
  assert.match(text, /what you must do next/i);
  assert.match(text, /`## Runtime output` rule/);
  assert.match(text, /`AGENTS\.md` `## Plain language` rulebook/);
  assert.match(text, /three action blocks that move the ticket on return/);
  assert.match(text, /`## Blocked` is a wait marker/);
  assert.match(text, /Only blocks that move the ticket on return carry `return:`/);
  assert.match(text, /The headings, field keys and machine markers do not change/);
  assert.doesNotMatch(text, /`return:` keys, field keys and machine markers do not change/);
  for (const heading of ['Request', 'Decisions', 'Plan', 'Fields', 'Waiting', 'Blocked', 'Host request', 'Host evidence', 'Human request', 'Human evidence', 'Baseline', 'Amendments', 'Acceptance', 'Review state']) {
    assert.ok(section.includes(`## ${heading}`), `template section names ## ${heading}`);
  }
  for (const block of ['Waiting', 'Host request', 'Human request']) {
    const re = new RegExp('^## ' + block + '$\\n([\\s\\S]*?)(?=\\n\\n)', 'm');
    const body = section.match(re)?.[1] ?? '';
    assert.match(body, /return:/, `${block} template carries the return: line`);
    assert.match(body, /^Action:/, `${block} template leads with the exact action`);
  }
  const blockedBody = section.match(/^## Blocked$\n([\s\S]*?)(?=\n\n)/m)?.[1] ?? '';
  assert.match(blockedBody, /^Action:/, 'Blocked template leads with the exact action');
  assert.doesNotMatch(blockedBody, /return:/, 'Blocked wait marker carries no return: line');
  assert.match(text, /wait marker for a pending relation, blocker or missing information/);
  const fields = section.match(/### `## Fields`[\s\S]*?```text\n([\s\S]*?)```/)?.[1] ?? '';
  assert.deepEqual(
    fields.split('\n').map(line => line.trim()).filter(Boolean),
    ['## Fields', '- lane: design', '- risk: low', '- deploy: no', '- verify: yes',
      '- implement: agent', '- merge: agent', '- merge_mode: squash'],
    'the ## Fields fenced shape carries only field bullets',
  );
  for (const [block, token] of [['Host evidence', 'host-returned'], ['Human evidence', 'human-request-returned']]) {
    const body = section.match(new RegExp('^## ' + block + '$\\n([\\s\\S]*?)\\n```', 'm'))?.[1] ?? '';
    assert.ok(body.includes(`just route <ticket> ${token}`),
      `${block} template names the just route <ticket> ${token} form`);
  }
  assert.match(shared, /the canonical `\[factory-guard\]` instruction|Canonical `\[factory-guard\]` instruction/);
  const baseline = section.match(/### `## Baseline`[\s\S]*?```text\n([\s\S]*?)```/)?.[1] ?? '';
  assert.match(baseline, /- request-decisions: sha256:<hex>/);
  assert.match(baseline, /- plan-acceptance: sha256:<hex>/);
  const amendments = section.match(/### `## Amendments`[\s\S]*?```text\n([\s\S]*?)```/)?.[1] ?? '';
  assert.match(amendments, /- A-1: <change> — reason: <reason> — pair: <request-decisions\|plan-acceptance> — material: <yes\|no> — approved: <human approval reference or none> — digest: sha256:<hex>/);
  const acceptance = section.match(/### `## Acceptance`[\s\S]*?```text\n([\s\S]*?)```/)?.[1] ?? '';
  assert.match(acceptance, /- AC-1: <criterion> — check: <exact command or inspect: <what and where>>/);
  const reviewState = section.match(/### `## Review state`[\s\S]*?```text\n([\s\S]*?)```/)?.[1] ?? '';
  for (const row of ['head:', 'AC-1:', 'F-1:', 'specialist:']) {
    assert.ok(reviewState.includes(`- ${row}`), `Review state template carries ${row}`);
  }
});

test('the general brief points at the shared runtime output rule', () => {
  const general = norm(read('factory/agents/general.md'));
  assert.match(general, /shared brief's `## Runtime output` rule/);
});

test('longer markdown surfaces carry semantic headings', () => {
  const missing = [];
  for (const file of markdownSurfaces(ROOT)) {
    const rel = relative(ROOT, file).replaceAll('\\', '/');
    const text = stripRuntimeBlock(readFileSync(file, 'utf8'), { root: ROOT, rel });
    if (text.split('\n').length <= 25) continue;
    const withoutFences = text.replace(/```[\s\S]*?```/g, '');
    if (!/^#{1,6} /m.test(withoutFences)) missing.push(relative(ROOT, file));
  }
  assert.deepEqual(missing, []);
});

test('the project language does not claim certification', () => {
  const claim = /(?<!not )(?<!never )certified (?:to|for|under|against) ISO|certification (?:to|for|under|against) ISO|ISO 24495-1[- ]certified|claims? certification|compliant with ISO 24495/i;
  const failures = [];
  for (const file of markdownSurfaces(ROOT)) {
    const rel = relative(ROOT, file).replaceAll('\\', '/');
    const text = stripRuntimeBlock(readFileSync(file, 'utf8'), { root: ROOT, rel });
    const m = claim.exec(text);
    if (m) failures.push(`${relative(ROOT, file)}: ${m[0]}`);
  }
  for (const { file, literal } of readScriptProse(ROOT)) {
    const m = claim.exec(literal);
    if (m) failures.push(`${file}: ${m[0]}`);
  }
  assert.deepEqual(failures, []);
  const agents = read('AGENTS.md');
  assert.match(agents, /derived from ISO 24495-1/);
});
