import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

export const MAX_SENTENCE_WORDS = 35;
export const MAX_PARAGRAPH_WORDS = 90;

/** Markdown files in scope for the plain-language caps. CHANGELOG.md is released history. */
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

/** Remove non-prose constructs before counting words. */
export function stripProse(text) {
  let out = text.replace(/^---\n[\s\S]*?\n---\n?/, '');
  out = out.replace(/```[\s\S]*?```/g, '');
  out = out.replace(/<!--[\s\S]*?-->/g, '');
  out = out.split('\n').filter(line => !/^\s*\|/.test(line)).join('\n');
  out = out.replace(/`[^`]*`/g, '');
  out = out.replace(/\]\([^)]*\)/g, ']');
  out = out.replace(/https?:\/\/\S+/g, '');
  return out;
}

/** Split markdown prose into paragraphs and list items; hard-wrapped lines join. */
export function proseBlocks(text) {
  const lines = stripProse(text).split('\n');
  const blocks = [];
  let current = [];
  const flush = () => {
    if (current.length) blocks.push(current.join(' ').replace(/\s+/g, ' ').trim());
    current = [];
  };
  for (const raw of lines) {
    const line = raw.trimEnd();
    if (!line.trim()) { flush(); continue; }
    if (/^\s*#/.test(line)) { flush(); continue; }
    const list = /^\s*(?:[-*+]|\d+[.)])\s+/.exec(line);
    if (list) {
      flush();
      current = [line.slice(list[0].length).trim()];
      continue;
    }
    if (current.length) current.push(line.trim());
    else current = [line.trim()];
  }
  flush();
  return blocks.filter(Boolean);
}

/** Split prose into sentences at ., ! or ? followed by whitespace. */
export function proseSentences(block) {
  return block.split(/(?<=[.!?])\s+/).map(s => s.trim()).filter(Boolean);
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
