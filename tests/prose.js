import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

/** Markdown files in scope for the plain-language checks. CHANGELOG.md is released history. */
export function markdownSurfaces(root) {
  const out = [];
  const add = path => { if (path.endsWith('.md')) out.push(path); };
  for (const name of ['AGENTS.md', 'README.md', 'MIGRATION.md', 'factory/README.md', 'factory/sweep.md', 'factory/sync.md']) {
    add(join(root, name));
  }
  for (const dir of ['factory/agents', 'factory/columns']) {
    for (const entry of readdirSync(join(root, dir))) {
      if (entry.endsWith('.md')) add(join(root, dir, entry));
    }
  }
  const walk = dir => {
    for (const entry of readdirSync(dir)) {
      if (entry === 'node_modules' || entry === '.git') continue;
      const full = join(dir, entry);
      if (statSync(full).isDirectory()) walk(full);
      else if (entry.endsWith('.md')) add(full);
    }
  };
  walk(join(root, 'factory/skills'));
  walk(join(root, 'skills'));
  return out.sort();
}

/** Count alphanumeric word tokens. */
export function wordCount(text) {
  return (text.match(/[\p{L}\p{N}]+(?:[-'][\p{L}\p{N}]+)*/gu) ?? []).length;
}

export function stripComments(source) {
  return source
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .split('\n')
    .filter(line => !/^\s*\/\//.test(line))
    .join('\n');
}

/** Extract human-facing prose literals from a script source. */
export function scriptProseLiterals(source) {
  const clean = stripComments(source);
  const out = [];
  const re = /'((?:[^'\\\n]|\\.)*)'|"((?:[^"\\\n]|\\.)*)"|`((?:[^`\\]|\\.)*)`/g;
  for (const m of clean.matchAll(re)) {
    let value = m[1] ?? m[2] ?? m[3] ?? '';
    value = value.replace(/\\n/g, '\n').replace(/\\t/g, ' ').replace(/\\'/g, "'").replace(/\\"/g, '"').replace(/\\`/g, '`');
    value = value.replace(/\$\{[^}]*\}/g, ' ');
    value = value.replace(/`[^`\n]*`/g, '');
    if (wordCount(value) < 4) continue;
    out.push(value);
  }
  return out;
}

export function readScriptProse(root) {
  const out = [];
  for (const name of ['flow.js', 'ops.js', 'sync.js', 'mcp-assign.js']) {
    const path = join(root, 'factory', name);
    for (const literal of scriptProseLiterals(readFileSync(path, 'utf8'))) {
      out.push({ file: relative(root, path), literal });
    }
  }
  return out;
}
