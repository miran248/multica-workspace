import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

/** Every markdown file in the repository tree except released history in CHANGELOG.md. */
export function markdownSurfaces(root) {
  const out = [];
  const walk = dir => {
    for (const entry of readdirSync(dir)) {
      if (entry === 'node_modules' || entry === '.git' || entry === '.local') continue;
      const full = join(dir, entry);
      if (statSync(full).isDirectory()) walk(full);
      else if (entry.endsWith('.md') && entry !== 'CHANGELOG.md') out.push(full);
    }
  };
  walk(root);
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
