/** Read one verification child's candidate before the release merges: `just verify <ticket>` prints
 *  the container's integration branch head sha, its tree sha and the verdict class recorded on the
 *  verification ticket. The evidence line it prints, `candidate: <head-sha> tree <tree-sha>`, is the
 *  one carrier of the candidate identity the release gate reads back; the verified identity is the
 *  tree, never the candidate head sha alone, because a squash merge always makes a new commit.
 *
 *  The recipe is a gate and never a lane: it writes nothing and composes nothing. It refuses a
 *  ticket that is not `Kind: verification` and a container that still holds open work, because the
 *  candidate is the container's integration head only once every work child is terminal. Candidate
 *  verification reads the candidate, never `main`. */
import { execFileSync } from 'node:child_process';
import { parseArgs } from 'node:util';
import { ROOT } from './config.js';
import { entrypoint } from './cli.js';
import { run, unpack } from './platform.js';
import { WORK_KINDS, assertSurfaceSlots, childKind, kindOf, loadBudgets, loadTable, renderTemplate, surfaceTemplate } from './route.js';
import { verdictOf } from './promote.js';

const TERMINAL = new Set(['done', 'cancelled']);
const open = issue => !TERMINAL.has(issue?.status);

/** One git read, captured as text: the recipe reads the checkout it runs in and never writes it. */
export function gitText(args, { cwd = ROOT } = {}) {
  return execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
}

/** The remote-tracking ref's commit, or `null` when it is not on origin. */
export function refSha(git, ref) {
  try {
    const sha = String(git(['rev-parse', '--verify', '--quiet', `refs/remotes/origin/${ref}`]) ?? '').trim();
    return sha || null;
  } catch {
    return null;
  }
}

/** The tree sha of one origin-tracking ref, or `null` when the ref or its tree cannot be read. */
export function refTree(git, ref) {
  try {
    const tree = String(git(['rev-parse', '--verify', '--quiet', `refs/remotes/origin/${ref}^{tree}`]) ?? '').trim();
    return tree || null;
  } catch {
    return null;
  }
}

/** The fixed candidate evidence line: head sha and tree sha, one line and the one carrier of the
 *  candidate's identity. A prose comment that quotes a line mid-sentence is not a carrier; only a
 *  line beginning `candidate:` matches. */
export const CANDIDATE_LINE = /^candidate:\s*([0-9a-f]{7,40})\s+tree\s+([0-9a-f]{7,40})\s*$/gim;

export function candidateLine({ head, tree }) {
  return `candidate: ${head} tree ${tree}`;
}

/** The latest candidate line written on a verification's timeline, or `null` when no evidence line
 *  names a candidate. Comments are read in the order the platform returns them; the last carrier
 *  wins, so a fresh verification's evidence replaces an older one. */
export function candidateOf(comments) {
  let found = null;
  for (const comment of comments ?? []) {
    const text = String(comment?.content ?? '');
    for (const match of text.matchAll(CANDIDATE_LINE)) found = { head: match[1], tree: match[2] };
  }
  return found;
}

/** The container's open work: a delivery child or a child container still open. The spec child is
 *  the spec run's own and the pair is not work, so neither holds the candidate verification. */
export function openWork(children) {
  return [...(children?.stages ?? []).flatMap(stage => stage.issues ?? []), ...(children?.unstaged ?? [])]
    .filter(issue => open(issue) && WORK_KINDS.has(childKind(issue)));
}

/** The verdict's printed word: a PASS is the accepted class, any other class is itself, and a
 *  verification with no completion record prints `none`. */
export function verdictWord(verdict) {
  if (!verdict) return 'none';
  return verdict === 'pass' ? 'PASS' : verdict;
}

export function verifyText({ candidate, verdict }, { root = ROOT } = {}) {
  const values = { candidate: candidateLine(candidate), verdict: verdictWord(verdict) };
  assertSurfaceSlots('candidate-identity', values, root);
  const rendered = renderTemplate(surfaceTemplate('candidate-identity', root), values);
  const lines = rendered.replace(/\n+$/, '').split('\n');
  const budget = loadBudgets(root).candidate_lines;
  if (lines.length > budget)
    throw new Error(`just verify rendered ${lines.length} lines; routes/budgets.json declares candidate_lines: ${budget} — a fact is never truncated to fit`);
  return rendered.trimEnd();
}

/** The candidate read `just verify` and `just evidence` share: the ticket's parent container, the
 *  open-work refusal, and the integration branch head and tree from origin. Nothing is written. */
export function readCandidate({ runner = run, workspace, ticket, git = gitText, label = 'verify' } = {}) {
  const key = ticket?.identifier ?? ticket?.id;
  const parent = ticket.parent_issue_id ? runner(workspace, 'issue', 'get', ticket.parent_issue_id) : null;
  const container = parent?.identifier ?? parent?.id;
  if (!container)
    throw new Error(`${label}: ${key} names no parent container it can read; the candidate is its container's integration branch, never main`);
  const children = runner(workspace, 'issue', 'children', parent.id);
  const waiting = openWork(children);
  if (waiting.length)
    throw new Error(`${label}: container ${container} has open work (${waiting.map(child => child.identifier ?? child.id).join(', ')}); candidate verification reads the candidate only once every work child is terminal`);
  const head = refSha(git, container);
  if (!head)
    throw new Error(`${label}: origin/${container} is not on origin; the candidate head cannot be read`);
  const tree = refTree(git, container);
  if (!tree)
    throw new Error(`${label}: origin/${container} has no readable tree; the candidate identity is its tree`);
  return { parent, container, candidate: { head, tree } };
}

/** The reads one call makes: the verification ticket, its parent container's candidate read, and the
 *  comments that answer the recorded verdict. Nothing is written. */
export function executeVerify({ runner = run, workspace, reference, git = gitText, root = ROOT } = {}) {
  const ticket = runner(workspace, 'issue', 'get', reference);
  const key = ticket?.identifier ?? ticket?.id;
  let kind = null;
  if (/^Kind:/mi.test(String(ticket?.description ?? ''))) {
    try { kind = kindOf(ticket); } catch (error) { throw new Error(`verify: ${error.message}`); }
  }
  if (kind !== 'verification')
    throw new Error(`verify: ${key} is ${kind ? `Kind: ${kind}` : 'a container'}, not a verification; just verify reads a verification child's candidate`);
  const { parent, container, candidate } = readCandidate({ runner, workspace, ticket, git });
  const comments = unpack(runner(workspace, 'issue', 'comment', 'list', ticket.id), 'comments') ?? [];
  const verdict = verdictOf(comments, loadTable(root));
  return { ticket, parent, container, candidate, verdict, text: verifyText({ candidate, verdict }) };
}

/* ---------------------------------------------------------------- the recipe */

const USAGE = `verify <ticket>

Reads a verification child's candidate and prints its identity and recorded verdict:
\`candidate: <head-sha> tree <tree-sha>\` and \`verdict: PASS|<class>|none\`. The candidate is its
container's integration branch head; the verified identity is the tree, because a squash merge always
makes a new commit. Refuses a ticket that is not \`Kind: verification\` and a container with open
work. The recipe writes nothing and composes nothing.`;

function main(args = process.argv.slice(2)) {
  const parsed = parseArgs({ args, allowPositionals: true, options: {
    help: { type: 'boolean', short: 'h' },
  } });
  if (parsed.values.help) { console.log(USAGE); return; }
  const [reference] = parsed.positionals;
  if (!reference || parsed.positionals.length > 1) throw new Error(USAGE);
  const workspace = run('', 'workspace', 'get').id;
  const { text } = executeVerify({ workspace, reference });
  console.log(text);
}

entrypoint(import.meta.url, main);
