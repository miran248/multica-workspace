import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { markdownSurfaces, readScriptProse, stripRuntimeBlock } from './prose.js';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const SHARED = join(ROOT, 'factory/agents/_shared.md');

function parseGlossary() {
  const rows = [];
  const text = readFileSync(SHARED, 'utf8');
  const section = text.slice(text.indexOf('\n## Vocabulary\n'));
  for (const line of section.split('\n')) {
    if (!line.startsWith('|')) continue;
    const cells = line.slice(1, line.endsWith('|') ? -1 : undefined).split('|').map(c => c.trim());
    if (cells.length !== 3) continue;
    if (cells[0] === 'Term' || /^-+$/.test(cells[0])) continue;
    rows.push({ term: cells[0], meaning: cells[1], avoid: cells[2] });
  }
  return rows;
}

/** Code spans and fenced blocks carry platform commands, flags and file paths, not prose. */
function stripCode(text) {
  return text.replace(/```[\s\S]*?```/g, '').replace(/`[^`]*`/g, '');
}

function lineAt(text, index) {
  return text.slice(0, index).split('\n').length;
}

test('the shared brief defines unique canonical terms and banned synonyms', () => {
  const rows = parseGlossary();
  assert.ok(rows.length >= 20, `expected a real glossary, got ${rows.length} rows`);
  const terms = new Set();
  const aliases = new Map();
  for (const row of rows) {
    assert.ok(row.term, 'every row names a term');
    assert.ok(row.meaning && row.meaning !== '—', `${row.term}: needs a meaning`);
    const key = row.term.toLowerCase();
    assert.ok(!terms.has(key), `duplicate term: ${row.term}`);
    terms.add(key);
    if (!row.avoid || row.avoid === '—') continue;
    for (const raw of row.avoid.split(',')) {
      const alias = raw.trim().replace(/^`|`$/g, '');
      if (!alias) continue;
      const a = alias.toLowerCase();
      assert.ok(!terms.has(a), `${row.term}: banned synonym "${alias}" is itself a canonical term`);
      assert.ok(!aliases.has(a), `${row.term}: "${alias}" already banned under ${aliases.get(a)}`);
      aliases.set(a, row.term);
    }
  }
});

test('banned synonyms do not appear in docs, briefs, catalogue skills or script prose', () => {
  const rows = parseGlossary();
  const aliases = new Map();
  for (const row of rows) {
    if (!row.avoid || row.avoid === '—') continue;
    for (const raw of row.avoid.split(',')) {
      const alias = raw.trim().replace(/^`|`$/g, '');
      if (alias) aliases.set(alias.toLowerCase(), row.term);
    }
  }
  const canonicalTerms = rows.map(r => r.term).sort((a, b) => b.length - a.length);
  const escape = word => word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const files = markdownSurfaces(ROOT);
  // Short, commented list of genuine skill-domain compounds, never a factory concept.
  const domainAllow = [
    { file: /^skills\/improve-codebase-architecture\/(SKILL|HTML-REPORT)\.md$/, pattern: /\bcard\b/gi, reason: 'UI report card' },
    { file: /^skills\/prototype\/(SKILL|UI)\.md$/, pattern: /\bcard\b/gi, reason: 'UI card in a prototype page' },
    { file: /^skills\/prototype\/SKILL\.md$/, pattern: /\btask runner\b/gi, reason: "the project's task runner" },
  ];
  const failures = [];
  const scan = (rel, text) => {
    for (const term of canonicalTerms) {
      const pattern = new RegExp(`\\b${term.split(/\s+/).map(escape).join('\\s+')}\\b`, 'gi');
      text = text.replace(pattern, m => m.replace(/[^\n]/g, ' '));
    }
    for (const allowed of domainAllow) {
      if (allowed.file.test(rel)) text = text.replace(allowed.pattern, m => m.replace(/[^\n]/g, ' '));
    }
    for (const [alias, term] of aliases) {
      const pattern = new RegExp(`\\b${alias.split(/\s+/).map(escape).join('\\s+')}\\b`, 'gi');
      for (const m of text.matchAll(pattern)) {
        failures.push(`${rel}:${lineAt(text, m.index)} uses "${m[0]}" instead of "${term}"`);
      }
    }
  };
  for (const file of files) {
    const rel = relative(ROOT, file).replaceAll('\\', '/');
    const raw = stripRuntimeBlock(readFileSync(file, 'utf8'), { root: ROOT, rel });
    // The vocabulary table itself lists the banned synonyms.
    const prose = file === SHARED ? raw.slice(0, raw.indexOf('\n## Vocabulary\n')) : raw;
    scan(rel, stripCode(prose));
  }
  for (const { file, literal } of readScriptProse(ROOT)) {
    // Machine event-type tokens are not prose; mask them before the word check.
    const text = literal.replace(/\btask\.(?:failed|cancelled)\b/g, ' ');
    scan(file, text);
  }
  assert.deepEqual(failures, []);
});

test('the vocabulary adds the baseline, amendment, acceptance criterion, review state and collector rows', () => {
  const rows = parseGlossary();
  const byTerm = new Map(rows.map(row => [row.term, row]));
  assert.match(byTerm.get('baseline')?.meaning ?? '', /## Baseline[\s\S]*just baseline check/);
  assert.match(byTerm.get('amendment')?.meaning ?? '', /A-n[\s\S]*## Amendments[\s\S]*material/i);
  assert.match(byTerm.get('acceptance criterion')?.meaning ?? '', /AC-n[\s\S]*## Acceptance[\s\S]*inspect:/);
  assert.match(byTerm.get('review state')?.meaning ?? '', /## Review state[\s\S]*updated in place/);
  assert.match(byTerm.get('collector')?.meaning ?? '', /\[collector:<head>\][\s\S]*\[collector-ready:<head>\]/);
  for (const term of ['baseline', 'amendment', 'acceptance criterion', 'review state', 'collector']) {
    assert.ok(byTerm.get(term)?.avoid && byTerm.get(term).avoid !== '—',
      `${term}: names banned synonyms`);
  }
});

test('the vocabulary defines destination, domain, initiative, epic and checkpoint with their banned synonyms', () => {
  const rows = parseGlossary();
  const byTerm = new Map(rows.map(row => [row.term, row]));
  const expected = {
    destination: { avoid: 'goal, vision, north star', meaning: /destination doc|desired state/i },
    domain: { avoid: 'pillar, vertical', meaning: /domain map|group/i },
    initiative: { avoid: 'program, theme, workstream', meaning: /planning unit|epics/i },
    epic: { avoid: 'story, user story', meaning: /planning unit|change tickets/i },
    checkpoint: { avoid: 'phase, milestone', meaning: /observable condition|checkpoint/i },
  };
  for (const [term, shape] of Object.entries(expected)) {
    const row = byTerm.get(term);
    assert.ok(row, `the vocabulary defines ${term}`);
    assert.equal(row.avoid, shape.avoid, `${term}: bans the agreed synonyms`);
    assert.match(row.meaning, shape.meaning, `${term}: states its meaning`);
    assert.doesNotMatch(row.meaning, new RegExp(`^an? ${term} is`, 'i'),
      `${term}: defines the term directly instead of with itself`);
  }
  const parent = byTerm.get('integration parent');
  assert.ok(parent, 'the integration parent row remains');
  assert.equal(parent.avoid, 'parent flow', 'the integration parent row only bans parent flow');
  assert.match(parent.meaning,
    /epic[\s\S]*integration parent|integration parent[\s\S]*epic/i,
    'the integration parent row distinguishes an epic from an integration parent');
});

test('the vocabulary defines both checkout modes and the daemon sidecar term', () => {
  const rows = parseGlossary();
  const byTerm = new Map(rows.map(row => [row.term, row]));
  const shared = byTerm.get('shared in-place checkout');
  assert.ok(shared, 'the vocabulary defines shared in-place checkout');
  assert.match(shared.meaning, /current directory[\s\S]*never runs `multica repo checkout`/);
  assert.equal(shared.avoid, 'shared tree, shared workdir');
  const managed = byTerm.get('managed task workdir');
  assert.ok(managed, 'the vocabulary defines managed task workdir');
  assert.match(managed.meaning,
    /no repository[\s\S]*`multica repo checkout <project repository url>`[\s\S]*checked-out repository directory/);
  assert.equal(managed.avoid, 'task directory, sandbox workdir');
  const sidecar = byTerm.get('daemon sidecar');
  assert.ok(sidecar, 'the vocabulary defines daemon sidecar');
  assert.match(sidecar.meaning,
    /run root[\s\S]*shared in-place checkout[\s\S]*managed task workdir[\s\S]*`\.multica\/`[\s\S]*`\.pi\/skills\/`[\s\S]*`MULTICA-RUNTIME`[\s\S]*never adds, commits, edits, deletes or reverts/i);
});

test('the shared brief carries the vocabulary and sync provisions it into every actor', () => {
  const shared = readFileSync(SHARED, 'utf8');
  assert.match(shared, /^## Vocabulary$/m);
  const sync = readFileSync(join(ROOT, 'factory/sync.js'), 'utf8');
  assert.match(sync, /function actorInstructions[\s\S]*?agents\/_shared\.md/);
  const readme = readFileSync(join(ROOT, 'README.md'), 'utf8');
  assert.doesNotMatch(readme, /\]\([^)]*GLOSSARY\.md\)/i, 'README must not link to a removed GLOSSARY.md');
  assert.match(readme, /## Vocabulary[\s\S]*factory\/agents\/_shared\.md/, 'README vocabulary points at the shared brief');
});

test('the vocabulary replaces the blocked block with a wait marker and names relation wakeups', () => {
  const rows = parseGlossary();
  const byTerm = new Map(rows.map(row => [row.term, row]));
  assert.ok(!byTerm.has('blocked block'), 'blocked block is replaced as a canonical term');
  const wait = byTerm.get('wait marker');
  assert.ok(wait, 'the vocabulary defines the wait marker');
  assert.match(wait.meaning, /`## Blocked`/);
  assert.match(wait.meaning, /action, the blocker or relation and what stays settled/);
  assert.match(wait.meaning, /no `return:` line and no route/);
  assert.equal(wait.avoid, 'blocked block, blocker note');
  const relation = byTerm.get('relation wakeup');
  assert.ok(relation, 'the vocabulary defines the native relation wakeup');
  assert.match(relation.meaning, /platform-native sub-issue wakeup and blocker-cleared enqueue/);
  assert.match(relation.meaning, /no factory wakeup rule and writes no status route/);
  assert.equal(relation.avoid, 'relation watcher, child watcher, blocker watcher');
  const reconciler = byTerm.get('wakeup reconciler');
  assert.match(reconciler.meaning, /legacy `children-done` and `issue-done:\*` rows/);
  assert.match(reconciler.meaning, /when its PR is gone/);
  assert.doesNotMatch(reconciler.meaning, /relation is gone/);
  const guard = byTerm.get('factory guard');
  assert.match(guard.meaning, /`multica issue wakeup checkin` with nothing to report/);
});
