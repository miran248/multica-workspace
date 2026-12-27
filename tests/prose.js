import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

/** Documented daemon sidecar paths relative to a daemon run root. */
export const DAEMON_SIDECAR_PATHS = Object.freeze([
  '.multica/',
  '.pi/skills/',
  '.claude/skills/',
  '.codex/skills/',
  '.cursor/skills/',
  '.gemini/skills/',
  '.opencode/skills/',
]);

/** True when a repository-relative path lives inside a documented daemon sidecar path. */
export function isDaemonSidecarPath(relPath) {
  const posix = String(relPath).replaceAll('\\', '/').replace(/^\.\//, '');
  return DAEMON_SIDECAR_PATHS.some(prefix => posix === prefix.slice(0, -1) || posix.startsWith(prefix));
}

/** A daemon run root in either checkout mode carries the daemon's `.multica/` sidecar at its root. */
export function isRunRoot(root) {
  return existsSync(join(root, '.multica'));
}

/**
 * Remove the auto-managed MULTICA-RUNTIME block only from the working AGENTS.md of a daemon run
 * root in either checkout mode. Anywhere else the block is ordinary content, and
 * tests/consistency.test.js rejects a committed or staged block marker in AGENTS.md.
 */
export function stripRuntimeBlock(text, { root, rel } = {}) {
  const posix = String(rel ?? '').replaceAll('\\', '/').replace(/^\.\//, '');
  if (!root || posix !== 'AGENTS.md' || !isRunRoot(root)) return text;
  return text.replace(/\r?\n?<!-- BEGIN MULTICA-RUNTIME[\s\S]*?<!-- END MULTICA-RUNTIME -->\r?\n?/g, '');
}

/** Count alphanumeric word tokens. */
export function wordCount(text) {
  return (text.match(/[\p{L}\p{N}]+(?:[-'][\p{L}\p{N}]+)*/gu) ?? []).length;
}

/** Every markdown file in the repository tree except released history in CHANGELOG.md and daemon sidecars. */
export function markdownSurfaces(root) {
  const out = [];
  const walk = dir => {
    for (const entry of readdirSync(dir)) {
      const full = join(dir, entry);
      const rel = relative(root, full).replaceAll('\\', '/');
      if (entry === 'node_modules' || entry === '.git' || entry === '.local' || isDaemonSidecarPath(rel)) continue;
      if (statSync(full).isDirectory()) walk(full);
      else if (entry.endsWith('.md') && entry !== 'CHANGELOG.md') out.push(full);
    }
  };
  walk(root);
  return out.sort();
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
