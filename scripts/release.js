/** A release's one unfixable fact is read before the head exists. `just release <ticket>` runs the
 *  target's precondition set and nothing else: the ticket is a release; its base branch — the parent
 *  container's branch, `main` at the root — is on origin and is an ancestor of the head; the head
 *  branch is pushed; the workspace resolves with an online runtime per bound provider and none below
 *  the platform floor; and the ticket holds no open pull request. A new-order release — its container
 *  publishes candidate verification below the release (D1) — also proves the candidate gate before a
 *  head exists: a verification child below it is `done` with a PASS naming a `candidate: <head> tree
 *  <tree>` line, the release head's tree equals that verified tree, the base is on origin and is an
 *  ancestor of the head, and the merge content does not change the verified tree. The verified
 *  identity is the tree, never the head or merge sha. A released-order container (its verification
 *  child sits above its release child) is the bootstrap exemption: it keeps the five existing
 *  preconditions and skips the four candidate preconditions. One named line prints per unmet
 *  precondition and the recipe exits non-zero, or `ready` prints when all hold.
 *
 *  This recipe is a gate and never a lane: it composes no head, writes nothing, pushes nothing and
 *  merges nothing. The release seat's acts stay the seat's, and a recipe that resolved a conflict to
 *  satisfy a precondition would own a conflict it cannot settle. */
import { parseArgs } from 'node:util';
import { ROOT, assertPlatformFloor, loadTemplate } from './config.js';
import { entrypoint } from './cli.js';
import { run, unpack } from './platform.js';
import { ancestryOf, baseOf, childKind, kindOf } from './route.js';
import { verdictOf } from './promote.js';
import { openLinks } from './ticket.js';
import { candidateOf, gitText, refSha, refTree } from './verify.js';
import { resolveWorkspace } from './workspace.js';

export { gitText };

/** The precondition names each line carries: a refusal is read by its name, never by its position
 *  in the output. The five existing preconditions keep the order the lane has always read; the
 *  four candidate preconditions follow them and are skipped for the released-order bootstrap. */
export const PRECONDITIONS = [
  ['kind', 'release kind'],
  ['base', 'base branch'],
  ['head', 'head branch'],
  ['workspace', 'workspace'],
  ['pull-request', 'open pull request'],
  ['verified-candidate', 'verified candidate'],
  ['candidate-tree', 'candidate tree'],
  ['behind-base', 'behind base'],
  ['merge-content', 'merge content'],
];
const NAME = Object.fromEntries(PRECONDITIONS);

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

/** The tree a merge of `origin/<base>` and `origin/<head>` would write, read without touching the
 *  index, refs or working tree. A conflict or an unreadable merge is a failed precondition, never an
 *  abort. */
function mergedTree(git, base, head) {
  try {
    const out = String(git(['merge-tree', '--write-tree', `refs/remotes/origin/${base}`, `refs/remotes/origin/${head}`]) ?? '');
    const tree = out.split('\n').map(line => line.trim()).find(line => /^[0-9a-f]{7,40}$/.test(line));
    return tree ?? null;
  } catch {
    return null;
  }
}

/** The container's staged pair, read from its own children: the release's own stage, whether a
 *  verification child sits above the release (the released-order bootstrap exemption), and the
 *  highest-staged verification child strictly below the release — a rework's fresh verification is
 *  the one that gates a re-staged release. The exemption is read from the pair's stages and nothing
 *  else. */
export function stagedPair(ticket, children) {
  const entries = (children?.stages ?? []).flatMap(stage => {
    const at = Number(stage?.stage);
    return (stage?.issues ?? []).map(issue => ({ issue, stage: Number.isFinite(at) ? at : null }));
  });
  const own = entries.find(entry => String(entry.issue.id) === String(ticket?.id)
    || (entry.issue.identifier && entry.issue.identifier === ticket?.identifier));
  const ticketStage = [null, undefined, ''].includes(ticket?.stage) ? null : Number(ticket.stage);
  const releaseStage = own?.stage ?? ticketStage;
  const verifications = entries.filter(entry => {
    try { return childKind(entry.issue) === 'verification'; } catch { return false; }
  });
  const releasedOrder = Number.isFinite(releaseStage)
    && verifications.some(entry => Number.isFinite(entry.stage) && entry.stage > releaseStage);
  if (releasedOrder) return { releasedOrder: true, releaseStage, verification: null };
  const below = Number.isFinite(releaseStage)
    ? verifications.filter(entry => Number.isFinite(entry.stage) && entry.stage < releaseStage)
      .sort((a, b) => a.stage - b.stage).at(-1)
    : verifications.sort((a, b) => (a.stage ?? -1) - (b.stage ?? -1)).at(-1);
  return { releasedOrder: false, releaseStage, verification: below?.issue ?? null };
}

/** The five existing preconditions and, for a new-order release, the four candidate preconditions
 *  against one read of the ticket. Every unmet precondition contributes one named line and nothing
 *  here writes; the base is derived from the kind and the parent's ancestry, so a nested release
 *  reads its parent container's branch and a root release reads `main`. */
export function checkRelease({ ticket, parent, children = null, readAncestor, links, workspace, git = gitText,
  pair = stagedPair(ticket, children), verificationComments = [] }) {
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

  let baseSha = null;
  let baseAncestor = null;
  if (baseError) {
    add('base', baseError);
  } else {
    baseSha = refSha(git, base);
    if (!baseSha) add('base', `origin/${base} is not on origin`);
    else if (!headSha) add('base', `origin/${base} cannot be proved an ancestor of the unpushed origin/${head}`);
    else if (!(baseAncestor = isAncestor(git, base, head)))
      add('base', `origin/${base} is not an ancestor of origin/${head}; the base is merged into the head first`);
  }

  if (!workspace?.ok) add('workspace', workspace?.detail ?? 'the workspace did not resolve');

  const open = openLinks(links);
  if (open.length) {
    const numbers = open.map(link => `#${link.number}`).join(', ');
    add('pull-request', `${numbers} ${open.length === 1 ? 'is' : 'are'} open on ${head}; a release holds none`);
  }

  if (kind === 'release' && !pair?.releasedOrder) {
    const verification = pair?.verification ?? null;
    const verificationKey = verification?.identifier ?? verification?.id;
    let verified = null;
    let verifiedDetail = null;
    if (!verification) {
      verifiedDetail = 'unverified candidate: no verification child sits below the release';
    } else if (verification.status !== 'done') {
      verifiedDetail = `unverified candidate: verification ${verificationKey} is ${verification.status}, not done with a PASS`;
    } else {
      const cls = verdictOf(verificationComments);
      if (cls !== 'pass') {
        verifiedDetail = `unverified candidate: verification ${verificationKey} verdict class ${cls ?? 'unrecorded'}`;
      } else {
        const evidence = candidateOf(verificationComments);
        if (!evidence) {
          verifiedDetail = `unverified candidate: verification ${verificationKey} PASS names no \`candidate: <head> tree <tree>\` line`;
        } else {
          verified = { ...evidence, verification };
        }
      }
    }
    if (!verified) add('verified-candidate', verifiedDetail);

    if (verified) {
      const headTree = headSha ? refTree(git, head) : null;
      if (!headTree) {
        add('candidate-tree', `candidate tree mismatch: origin/${head} has no readable tree; verified tree ${verified.tree}`);
      } else if (headTree !== verified.tree) {
        add('candidate-tree', `candidate tree mismatch: origin/${head} tree ${headTree} ≠ verified tree ${verified.tree}`);
      }
    }

    if (!baseError) {
      if (!baseSha) add('behind-base', `behind base: origin/${base} is not on origin`);
      else if (!headSha) add('behind-base', `behind base: origin/${base} cannot be proved an ancestor of the unpushed origin/${head}`);
      else {
        if (baseAncestor === null) baseAncestor = isAncestor(git, base, head);
        if (!baseAncestor)
          add('behind-base', `behind base: origin/${head} is behind origin/${base}; merge the base into the head before the gate runs`);
      }
    }

    if (verified && baseSha && headSha) {
      const tree = mergedTree(git, base, head);
      if (!tree) {
        add('merge-content', `merge content changed: merging origin/${base} and origin/${head} could not be read; verified tree ${verified.tree}`);
      } else if (tree !== verified.tree) {
        add('merge-content', `merge content changed: merging origin/${base} and origin/${head} yields tree ${tree}, verified tree ${verified.tree}`);
      }
    }
  }

  const ordered = PRECONDITIONS
    .map(([key]) => unmet.find(item => item.key === key))
    .filter(Boolean);
  return { ok: ordered.length === 0, base: base ?? null, head, unmet: ordered };
}

/** The recipe's stdout: one named line per unmet precondition, or `ready` when all hold. */
export function releaseText(result) {
  if (result.ok) return 'ready';
  return result.unmet.map(item => `unmet ${item.name}: ${item.detail}`).join('\n');
}

/** The reads one call makes: the ticket, its parent whose key the base derives, the links that
 *  answer the open-pull-request precondition, the container's staged children that answer the pair
 *  order, the candidate verification's comments that carry its verdict and candidate line, the lazy
 *  ancestor a nested release needs, and the workspace facts the selector and floor read. Nothing is
 *  written. */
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
  const children = parent ? read('issue', 'children', parent.id) : null;
  const pair = stagedPair(ticket, children);
  let verificationComments = [];
  if (!pair.releasedOrder && pair.verification)
    verificationComments = unpack(read('issue', 'comment', 'list', pair.verification.id), 'comments') ?? [];
  const links = unpack(read('issue', 'pull-requests', ticket.id), 'pull_requests') ?? [];
  const readAncestor = ref => read('issue', 'get', ref);
  const workspaceFacts = workspacePrecondition({
    root,
    runner: (...args) => { calls.push(args); return runner(...args); },
  });
  return { ticket, parent, children, pair, verificationComments, readAncestor, links, workspace: workspaceFacts, calls };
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
below the platform floor, and the ticket holds no open pull request. A new-order release also reads
the candidate gate before a head exists: a verification child below the release is done with a PASS
naming a candidate tree, the head's tree equals the verified tree, the base is on origin and is an
ancestor of the head, and the merge content does not change the verified tree. A released-order
container (verification above release) keeps the five existing preconditions and skips the four
candidate preconditions. One named line prints per unmet precondition and the command exits non-zero
without a write; ready prints when all hold. The recipe composes no head, pushes nothing and merges
nothing: the lane's acts stay the lane's.`;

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
