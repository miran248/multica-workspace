/** A release's one unfixable fact is read before the head exists. `just release <ticket>` runs the
 *  target's precondition set and nothing else: the ticket is a release; its base branch — the parent
 *  container's branch, `main` at the root — is on origin and is an ancestor of the head; the head
 *  branch is pushed; the workspace resolves with an online runtime per bound provider and none below
 *  the platform floor; and the ticket holds no open pull request. One named line prints per unmet
 *  precondition and the recipe exits non-zero, or `ready` prints when all five hold.
 *
 *  This recipe is a gate and never a lane: it composes no head, writes nothing, pushes nothing and
 *  merges nothing. The release seat's acts stay the seat's, and a recipe that resolved a conflict to
 *  satisfy a precondition would own a conflict it cannot settle. */
import { execFileSync } from 'node:child_process';
import { parseArgs } from 'node:util';
import { ROOT, assertPlatformFloor, loadTemplate } from './config.js';
import { entrypoint } from './cli.js';
import { run, unpack } from './platform.js';
import { ancestryOf, baseOf, kindOf } from './route.js';
import { openLinks } from './ticket.js';
import { resolveWorkspace } from './workspace.js';

/** The five precondition names each line carries: a refusal is read by its name, never by its
 *  position in the output. The order is the lane's own. */
export const PRECONDITIONS = [
  ['kind', 'release kind'],
  ['base', 'base branch'],
  ['head', 'head branch'],
  ['workspace', 'workspace'],
  ['pull-request', 'open pull request'],
];
const NAME = Object.fromEntries(PRECONDITIONS);

/** One git read, captured as text: the gate reads the checkout it runs in and never writes it. */
export function gitText(args, { cwd = ROOT } = {}) {
  return execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
}

/** The workspace half of the set: the catalog's selector resolves one online runtime per bound
 *  provider — a second registration is normal and never a refusal — and every bound runtime and the
 *  CLI sit at or above the declared floor. A failure is a named line, not an abort, so the other
 *  preconditions still print. */
export function workspacePrecondition({ root = ROOT, runner = run } = {}) {
  try {
    const resolved = resolveWorkspace({ root, runner, repository: null });
    assertPlatformFloor(loadTemplate('default', root).platform.floor, resolved.versions);
    return { ok: true, detail: null };
  } catch (error) {
    return { ok: false, detail: error.message };
  }
}

/** The remote-tracking ref's commit, or `null` when it is not on origin. */
function refSha(git, ref) {
  try {
    const sha = String(git(['rev-parse', '--verify', '--quiet', `refs/remotes/origin/${ref}`]) ?? '').trim();
    return sha || null;
  } catch {
    return null;
  }
}

/** Whether `origin/<base>` is an ancestor of `origin/<head>`. A failing `merge-base --is-ancestor`
 *  is the behind-base fact this gate exists to catch, not an error to abort on. */
function isAncestor(git, base, head) {
  try {
    git(['merge-base', '--is-ancestor', `refs/remotes/origin/${base}`, `refs/remotes/origin/${head}`]);
    return true;
  } catch {
    return false;
  }
}

/** The five preconditions against one read of the ticket. Every unmet precondition contributes one
 *  named line and nothing here writes; the base is derived from the kind and the parent's ancestry,
 *  so a nested release reads its parent container's branch and a root release reads `main`. */
export function checkRelease({ ticket, parent, readAncestor, links, workspace, git = gitText }) {
  const unmet = [];
  const add = (key, detail) => unmet.push({ key, name: NAME[key], detail });
  const head = String(ticket?.identifier ?? ticket?.id ?? '');

  let kind = null;
  let kindDetail = null;
  try {
    kind = kindOf(ticket);
  } catch (error) {
    kindDetail = error.message;
  }
  if (kind === null) add('kind', kindDetail);
  else if (kind !== 'release') add('kind', `${head} is Kind: ${kind}, not a release`);

  let base = null;
  let baseError = null;
  if (kind) {
    try {
      base = baseOf(kind, ancestryOf(kind, parent, readAncestor));
    } catch (error) {
      baseError = error.message;
    }
  } else {
    baseError = kindDetail;
  }

  const headSha = head ? refSha(git, head) : null;
  if (!headSha) add('head', `origin/${head} is not on origin; the head branch is pushed before the gate runs`);

  if (baseError) {
    add('base', baseError);
  } else {
    const baseSha = refSha(git, base);
    if (!baseSha) add('base', `origin/${base} is not on origin`);
    else if (!headSha) add('base', `origin/${base} cannot be proved an ancestor of the unpushed origin/${head}`);
    else if (!isAncestor(git, base, head))
      add('base', `origin/${base} is not an ancestor of origin/${head}; the base is merged into the head first`);
  }

  if (!workspace?.ok) add('workspace', workspace?.detail ?? 'the workspace did not resolve');

  const open = openLinks(links);
  if (open.length) {
    const numbers = open.map(link => `#${link.number}`).join(', ');
    add('pull-request', `${numbers} ${open.length === 1 ? 'is' : 'are'} open on ${head}; a release holds none`);
  }

  const ordered = PRECONDITIONS
    .map(([key]) => unmet.find(item => item.key === key))
    .filter(Boolean);
  return { ok: ordered.length === 0, base: base ?? null, head, unmet: ordered };
}

/** The recipe's stdout: one named line per unmet precondition, or `ready` when all five hold. */
export function releaseText(result) {
  if (result.ok) return 'ready';
  return result.unmet.map(item => `unmet ${item.name}: ${item.detail}`).join('\n');
}

/** The reads one call makes: the ticket, its parent whose key the base derives, the links that
 *  answer the open-pull-request precondition, the lazy ancestor a nested release needs, and the
 *  workspace facts the selector and floor read. Nothing is written. */
export function readRelease({ runner = run, workspace, reference, root = ROOT } = {}) {
  const calls = [];
  const read = (...args) => {
    calls.push(args);
    return runner(workspace, ...args);
  };
  const ticket = read('issue', 'get', reference);
  let parent = null;
  if (ticket.parent_issue_id) {
    try { parent = read('issue', 'get', ticket.parent_issue_id); } catch { parent = null; }
  }
  const links = unpack(read('issue', 'pull-requests', ticket.id), 'pull_requests') ?? [];
  const readAncestor = ref => read('issue', 'get', ref);
  const workspaceFacts = workspacePrecondition({
    root,
    runner: (...args) => { calls.push(args); return runner(...args); },
  });
  return { ticket, parent, readAncestor, links, workspace: workspaceFacts, calls };
}

export function executeRelease({ runner = run, workspace, reference, root = ROOT, git = gitText } = {}) {
  const read = readRelease({ runner, workspace, reference, root });
  const result = checkRelease({ ...read, git });
  return { ...result, calls: read.calls };
}

/* ---------------------------------------------------------------- the recipe */

const USAGE = `release <ticket>

Reads a release ticket's preconditions and nothing else: the ticket is a release, its base branch —
the parent container's branch, main at the root — is on origin and is an ancestor of the head, the
head branch is pushed, the workspace resolves with an online runtime per bound provider and none
below the platform floor, and the ticket holds no open pull request. One named line prints per
unmet precondition and the command exits non-zero without a write; ready prints when all five hold.
The recipe composes no head, pushes nothing and merges nothing: the lane's acts stay the lane's.`;

function main(args = process.argv.slice(2)) {
  const parsed = parseArgs({ args, allowPositionals: true, options: {
    help: { type: 'boolean', short: 'h' },
  } });
  if (parsed.values.help) { console.log(USAGE); return; }
  const [reference] = parsed.positionals;
  if (!reference || parsed.positionals.length > 1) throw new Error(USAGE);
  const workspace = run('', 'workspace', 'get').id;
  const result = executeRelease({ workspace, reference });
  console.log(releaseText(result));
  if (!result.ok) process.exitCode = 1;
}

entrypoint(import.meta.url, main);
