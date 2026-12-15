/** The one-line finding: one renderer, `routes/finding.md`. The severity vocabulary is declared
 *  once in `routes/surfaces.json`; a missing slot, an undeclared severity or a render past
 *  `finding_lines` is refused rather than rendered short or wrapped. The recipe prints the line
 *  and writes nothing: a finding lives in the review or verdict comment, or in a `just route
 *  --evidence` bullet, and `just verdict` embeds lines from this same renderer. */
import { parseArgs } from 'node:util';
import { ROOT, loadSurfaces } from './config.js';
import { entrypoint } from './cli.js';
import { assertSurfaceSlots, renderSurface } from './route.js';

export const FINDING_SLOTS = ['severity', 'file', 'line', 'trigger', 'consequence', 'fix'];
const clean = value => String(value ?? '').trim();

/** The rendered line, without its trailing newline: the slots in `routes/finding.md`'s order, each
 *  non-empty and the severity one the table declares. */
export function renderFinding(slots, { root = ROOT } = {}) {
  const values = {};
  const missing = [];
  for (const name of FINDING_SLOTS) {
    const value = clean(slots?.[name]);
    if (!value) missing.push(name);
    values[name] = value;
  }
  if (missing.length)
    throw new Error(`finding: ${missing.join(', ')} ${missing.length === 1 ? 'is' : 'are'} missing; every slot renders the one line`);
  const severities = loadSurfaces(root).severities;
  if (!severities.includes(values.severity))
    throw new Error(`finding: severity ${values.severity} is not one of the declared severities ${severities.join(', ')}`);
  assertSurfaceSlots('finding', values, root);
  return renderSurface('finding', values, { root }).trimEnd();
}

/** The declared severities, as the prefix a rendered finding line carries. */
const findingPattern = root => {
  const severities = loadSurfaces(root).severities;
  return new RegExp(`^(?:${severities.map(value => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')}) — .+?:\\d+: .+; .+; .+$`);
};

/** Whether one line is a finding in the declared shape: the check the verdict uses to find the
 *  findings among its evidence lines, never a second renderer. */
export function isFindingLine(value, { root = ROOT } = {}) {
  return findingPattern(root).test(clean(value));
}

/** The finding lines of one evidence block, in order, as rendered by `just finding`. */
export function findingLinesOf(text, { root = ROOT } = {}) {
  const pattern = findingPattern(root);
  return String(text ?? '').split('\n').map(line => line.trim()).filter(line => pattern.test(line));
}

/* ---------------------------------------------------------------- the recipe */

const USAGE = `finding --severity <P2> --file <path> --line <n> --trigger <text> --consequence <text> --fix <text>

Renders the one-line finding from routes/finding.md's slots:
\`<severity> — <file>:<line>: <trigger>; <consequence>; <fix>\`. The severity is one of the
declared severities in routes/surfaces.json; a missing slot is refused before anything prints.
Prints that one line to stdout and writes nothing: the finding lives in a review or verdict
comment, or in a just route --evidence bullet.`;

function main(args = process.argv.slice(2)) {
  const parsed = parseArgs({ args, allowPositionals: true, options: {
    severity: { type: 'string' }, file: { type: 'string' }, line: { type: 'string' },
    trigger: { type: 'string' }, consequence: { type: 'string' }, fix: { type: 'string' },
    help: { type: 'boolean', short: 'h' },
  } });
  if (parsed.values.help) { console.log(USAGE); return; }
  if (parsed.positionals.length) throw new Error(USAGE);
  const line = renderFinding(parsed.values);
  console.log(line);
}

entrypoint(import.meta.url, main);
