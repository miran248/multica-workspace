import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const GLOSSARY = join(ROOT, 'GLOSSARY.md');

function parseGlossary() {
  const rows = [];
  for (const line of readFileSync(GLOSSARY, 'utf8').split('\n')) {
    if (!line.startsWith('|')) continue;
    const cells = line.slice(1, line.endsWith('|') ? -1 : undefined).split('|').map(c => c.trim());
    if (cells.length !== 3) continue;
    if (cells[0] === 'Term' || /^-+$/.test(cells[0])) continue;
    rows.push({ term: cells[0], meaning: cells[1], avoid: cells[2] });
  }
  return rows;
}

function markdownFiles(dir) {
  const out = [];
  for (const entry of readdirSync(dir)) {
    if (entry === 'node_modules' || entry === '.git' || entry === '.local') continue;
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) out.push(...markdownFiles(full));
    else if (entry.endsWith('.md')) out.push(full);
  }
  return out;
}

/** Code spans and fenced blocks carry platform commands, flags and file paths, not prose. */
function stripCode(text) {
  return text.replace(/```[\s\S]*?```/g, '').replace(/`[^`]*`/g, '');
}

function lineAt(text, index) {
  return text.slice(0, index).split('\n').length;
}

test('GLOSSARY.md defines unique canonical terms and banned synonyms', () => {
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

test('banned synonyms do not appear in the README, AGENTS.md or factory briefs', () => {
  const aliases = new Map();
  for (const row of parseGlossary()) {
    if (!row.avoid || row.avoid === '—') continue;
    for (const raw of row.avoid.split(',')) {
      const alias = raw.trim().replace(/^`|`$/g, '');
      if (alias) aliases.set(alias.toLowerCase(), row.term);
    }
  }
  const files = [
    join(ROOT, 'README.md'),
    join(ROOT, 'AGENTS.md'),
    ...markdownFiles(join(ROOT, 'factory')),
  ];
  const failures = [];
  for (const file of files) {
    const text = stripCode(readFileSync(file, 'utf8'));
    for (const [alias, term] of aliases) {
      const pattern = new RegExp(`\\b${alias.split(/\s+/).map(w => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('\\s+')}\\b`, 'gi');
      for (const m of text.matchAll(pattern)) {
        const rel = file.slice(ROOT.length + 1);
        failures.push(`${rel}:${lineAt(text, m.index)} uses "${m[0]}" instead of "${term}"`);
      }
    }
  }
  assert.deepEqual(failures, []);
});

test('factory/sync.js embeds GLOSSARY.md in every actor brief', () => {
  const sync = readFileSync(join(ROOT, 'factory/sync.js'), 'utf8');
  assert.match(sync, /GLOSSARY\.md/, 'sync.js must read the glossary');
  assert.match(sync, /function actorInstructions[\s\S]*?GLOSSARY/, 'actorInstructions must include the glossary');
});
