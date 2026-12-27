import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

/** Directories the daemon injects into a shared in-place checkout and later removes. */
export const DAEMON_SIDECAR_DIRS = new Set([
  '.multica', '.pi', '.claude', '.codex', '.cursor', '.gemini', '.opencode', '.agents',
]);

export function isDaemonSidecarDir(name) {
  return DAEMON_SIDECAR_DIRS.has(name);
}

/** Remove the auto-managed MULTICA-RUNTIME block appended to AGENTS.md in a shared checkout. */
export function stripRuntimeBlock(text) {
  return text.replace(/\r?\n?<!-- BEGIN MULTICA-RUNTIME[\s\S]*?<!-- END MULTICA-RUNTIME -->\r?\n?/g, '');
}

/** Every markdown file in the repository tree except released history in CHANGELOG.md and daemon sidecars. */
export function markdownSurfaces(root) {
  const out = [];
  const walk = dir => {
    for (const entry of readdirSync(dir)) {
      if (entry === 'node_modules' || entry === '.git' || entry === '.local' || isDaemonSidecarDir(entry)) continue;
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
