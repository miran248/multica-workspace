/** One call opens the delivering ticket's pull request and reads the link back. The run types the
 *  subject and the recipe types the identifiers: the title is `type(scope): summary, KEY` with the
 *  ticket's key appended, the head is that key (ADR-0022), the base is the one the body's `Kind:`
 *  derives (ADR-0055), and the body is `routes/pr.md`'s render — the composed subject, the head and
 *  the base, the branch's commits against the base, its diffstat and a checks line, with the
 *  ticket's workspace link as a reference. Every slot is filled from git and the platform, so the
 *  body is self-sufficient outside the workspace and a run still types no prose into it.
 *
 *  Three facts are refused before anything is created, because each one is a link the platform
 *  would make differently from the one the ticket reads: a title that already carries a key of this
 *  workspace's shape (the recipe appends the ticket's, and a second key is a second link), a
 *  parenthesis-number (GitHub's own suffix, which nobody types), and a subject with no
 *  `type(scope):` shape. A ticket that already holds an open linked pull request is refused too
 *  (ADR-0020), and a `verification` is refused outright because it opens no pull request at all.
 *
 *  The create is one `gh pr create`, and the read-back is the same call: the ticket's linked pull
 *  requests are read after the create — re-read while the platform's webhook catches up, because the
 *  create always lands before the link does — and the recipe fails loudly when the new pull request
 *  is never listed, because the empty read is the operator's fix (shared `## Handoffs`) and the run
 *  that would have applied `delivered` must not. The recipe never merges and never arms a merge: the
 *  exit rule stays `code-review`'s. */
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { DEFAULT_APP_URL, ROOT, readAsset } from './config.js';
import { entrypoint } from './cli.js';
import { run, unpack } from './platform.js';
import { baseOf, kindOf, renderTemplate } from './route.js';
import { openLinks } from './ticket.js';

/** The pull-request body's one carrier: the template declares the slots and the recipe fills them
 *  from the pushed branch, so the gate reads the change without following a link a reader outside
 *  the workspace cannot open. */
export const PR_TEMPLATE = 'routes/pr.md';
/** The resolved content path a plan carries until `applyPr` writes the bytes beside it. */
export const BODY = '<body>';
/** The platform links a pull request from a webhook, so the create lands before the link does: the
 *  read-back waits inside the one call, bounded. Measured on this recipe's own delivery on
 *  2026-12-12 — #170 created at 21:58:54Z, unlisted at the immediate read, listed seconds later —
 *  so the budget is generous against a lag of seconds and a link that never arrives still fails. */
const LINK_ATTEMPTS = 10;
const LINK_PAUSE_MS = 2000;
/** A synchronous pause: the recipe is one process and the read-back is one call, so the wait cannot
 *  be a promise the caller might return before. */
const wait = ms => { Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms); };
/** The subject's shape: a Conventional Commits type, a scope, and a summary that is not empty. */
const SHAPE = /^[a-z][a-z0-9-]*\([a-z0-9][a-z0-9-]*\): \S/;
/** GitHub appends the pull request number to the squash subject, and that is the only parenthesis
 *  the subject carries: a title that already has one would squash as two. */
const PAREN_NUMBER = /\(\s*#\d+\s*\)/;

/** The subject the run types, or a refusal naming what makes the title unreadable: the run types
 *  `type(scope): summary` and the recipe appends the key, so a subject that carries its own
 *  identifiers is the second carrier this refuses rather than repairs. */
export function readSubject(value) {
  const subject = String(value ?? '').trim();
  if (!subject)
    throw new Error('pr: --title is required; the run types `type(scope): summary` and the recipe appends the ticket key');
  if (PAREN_NUMBER.test(subject))
    throw new Error(`pr: the title carries ${PAREN_NUMBER.exec(subject)[0]}; GitHub appends the pull request number to the squash and that is the only parenthesis the subject has`);
  if (!SHAPE.test(subject))
    throw new Error(`pr: ${JSON.stringify(subject)} is not \`type(scope): summary\`; the subject is Conventional Commits and the recipe appends the key`);
  return subject;
}

/** The composed title: the subject and the ticket's key, and a subject that already carries any key
 *  of this workspace's shape is refused — the ticket's own would be typed twice, and another
 *  ticket's would link the pull request to it (ADR-0018). The shape is the ticket's own prefix, so a
 *  summary that spells a token like `UTF-8` is not read as a key. */
export function composeTitle(subject, ticket) {
  const key = String(ticket?.identifier ?? '');
  const prefix = /^([A-Za-z][A-Za-z0-9]*)-\d+$/.exec(key)?.[1];
  if (!prefix)
    throw new Error(`${ticket?.id ?? 'the ticket'} carries no identifier (${JSON.stringify(key || null)}); the title and the head are its key`);
  const carried = new RegExp(`\\b${prefix}-\\d+\\b`, 'i').exec(subject);
  if (carried)
    throw new Error(`pr: the title already carries ${carried[0]}; the recipe appends ${key} and one pull request links to one ticket`);
  return `${subject}, ${key}`;
}

/** The base the body's `Kind:` derives, and the one kind a pull request is refused for: a
 *  verification's evidence is the ticket and it opens none. The parent's key is the base of a
 *  `spec` or a `delivery` child, so a ticket that names no parent is refused rather than based on
 *  nothing. */
export function prBase(ticket, parent) {
  const key = ticket?.identifier ?? ticket?.id;
  const kind = kindOf(ticket);
  if (kind === 'verification')
    throw new Error(`${key}: \`Kind: verification\` opens no pull request; its evidence is the ticket itself`);
  const base = baseOf(kind, parent?.identifier);
  if (!base)
    throw new Error(`${key}: \`Kind: ${kind}\` bases on its parent epic's key and the ticket names no parent`);
  return base;
}

/** The body is the template's render and every slot carries a fact: the composed subject, the head
 *  and the base, the commits the base does not carry, the diffstat they add, the ticket's key and
 *  the ticket's workspace link as the reference line. A slot the recipe could not fill is refused
 *  rather than dropped, because a body that silently loses its commits is the empty handoff the
 *  link alone was — and the run still has no prose input, so the render cannot disagree with git. */
export function renderPr({ ticket, workspaceUrl, subject, head, base, facts }, { root = ROOT, template = readAsset(PR_TEMPLATE, root) } = {}) {
  const key = String(ticket?.identifier ?? '');
  if (!key) throw new Error('The pull request body names the ticket and the ticket carries no identifier');
  if (!workspaceUrl) throw new Error('The pull request body names the ticket\'s workspace link and no workspace origin was read');
  for (const [slot, value] of Object.entries({ subject, head, base, commits: facts?.commits, files: facts?.files }))
    if (!String(value ?? '').trim()) throw new Error(`The pull request body renders \`{{${slot}}}\` and nothing filled it`);
  return renderTemplate(template, {
    subject: String(subject), head: String(head), base: String(base), key,
    commits: String(facts.commits), files: String(facts.files),
    link: `[${key}](${workspaceUrl}/issues/${key})`,
  });
}

/** The pushed branch's own facts, read from git: the commits the base does not carry and the
 *  diffstat they add. The refs are the remote's, so the body describes what the reviewer fetches —
 *  an unpushed local commit in the body would be a fact only this checkout holds. The body is
 *  rendered before the pull request exists, so nothing about the create is read here. */
export function readBranch({ head, base }, { cwd = ROOT, git = gitText } = {}) {
  const remote = ref => {
    try {
      return String(git(['rev-parse', '--verify', '--quiet', `refs/remotes/origin/${ref}`], { cwd })).trim();
    } catch {
      throw new Error(`pr: origin/${ref} is not in this checkout; the body renders the pushed branch, so it is pushed before the recipe runs`);
    }
  };
  remote(head);
  remote(base);
  const commits = String(git(['log', '--no-decorate', '--format=- %h %s', `origin/${base}..origin/${head}`], { cwd })).trim();
  const files = String(git(['diff', '--stat', `origin/${base}...origin/${head}`], { cwd })).trim();
  for (const [slot, value] of Object.entries({ commits, files }))
    if (!value) throw new Error(`pr: origin/${head} carries no \`{{${slot}}}\` against origin/${base}; a body with an empty section is not the handoff`);
  return { commits, files };
}

/** One git read, captured as text: the recipe reads the checkout it runs in, and a command that
 *  fails throws with git's own message rather than a body missing a section. */
export function gitText(args, { cwd = ROOT } = {}) {
  return execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
}

/** The workspace the ticket lives in: its origin from `--app-url` / the environment, and the slug
 *  the platform answers, so the link a reader follows is the one `shared ## Delivery` renders. */
export function workspaceUrlOf(workspace, { appUrl = process.env.MULTICA_APP_URL ?? DEFAULT_APP_URL } = {}) {
  const slug = workspace?.slug;
  if (!slug) throw new Error('Workspace identity unavailable: `multica workspace get` answers no slug, so the ticket\'s link cannot be rendered');
  return `${appUrl}/${slug}`;
}

/** The reads one call makes: the ticket, the parent whose key a `spec` or `delivery` base is, and
 *  the linked pull requests the one-link rule and the read-back read. No comment and no child: a
 *  pull request is opened from a ticket's body and its links, never from its timeline. */
export function readPr({ runner = run, workspace, reference }) {
  const calls = [];
  const read = (...args) => {
    calls.push(args);
    return runner(workspace, ...args);
  };
  const ticket = read('issue', 'get', reference);
  const parent = ticket.parent_issue_id ? read('issue', 'get', ticket.parent_issue_id) : null;
  const links = unpack(read('issue', 'pull-requests', ticket.id), 'pull_requests') ?? [];
  return { ticket, parent, links, calls };
}

/** The plan is everything the create carries and nothing else: the title it composes, the head the
 *  ticket's key names, the base its `Kind:` derives, the body `routes/pr.md` renders, and the one
 *  call. Every refusal happens here, before a byte leaves the machine. */
export function planPr({ ticket, parent, links, subject, workspaceUrl, facts }, { root = ROOT, git = gitText } = {}) {
  const title = composeTitle(readSubject(subject), ticket);
  const head = String(ticket.identifier);
  const base = prBase(ticket, parent);
  const open = openLinks(links);
  if (open.length)
    throw new Error(`${head} already holds ${open.length === 1 ? 'an open linked pull request' : 'open linked pull requests'} (${open.map(link => `#${link.number}`).join(', ')}); ADR-0020 allows one, so a second is closed and relinked or the rework commits to the same head`);
  const branch = facts ?? readBranch({ head, base }, { cwd: root, git });
  const body = renderPr({ ticket, workspaceUrl, subject: title, head, base, facts: branch }, { root });
  return { ticket: ticket.id, key: head, title, base, body,
    write: { command: ['pr', 'create', '--title', title, '--head', head, '--base', base, '--body-file', BODY], content: body } };
}

/** The one `gh` call. The repository is the checkout's, so `--repo` is never typed and a run in the
 *  wrong directory fails loudly instead of opening a pull request in another repository. */
export function gh(args, { cwd = ROOT } = {}) {
  return execFileSync('gh', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] }).trim();
}

/** The body is written beside the checkout, so `--body-file` reads a path inside the working
 *  directory and nothing of the run survives the call. The create prints the pull request's URL,
 *  which is the only thing this returns: a create whose output is not one is refused, because a link
 *  nothing can read is not a handoff. */
export function applyPr(write, { github = gh, root = ROOT } = {}) {
  const directory = join(root, '.local');
  mkdirSync(directory, { recursive: true });
  const temporary = mkdtempSync(join(directory, 'pr-'));
  try {
    const body = join(temporary, 'body.md');
    writeFileSync(body, write.content);
    const output = String(github(write.command.map(argument => (argument === BODY ? body : argument)), { cwd: root }) ?? '').trim();
    const created = /\/pull\/(\d+)$/.exec(output);
    if (!created)
      throw new Error(`gh pr create printed ${JSON.stringify(output)}, which is not a pull request URL; the link cannot be read back`);
    return { number: Number(created[1]), url: output };
  } finally {
    rmSync(temporary, { recursive: true, force: true });
  }
}

/** The create and the read-back are one call: the ticket's linked pull requests are read after the
 *  create — again while the platform's webhook catches up, which is why this waits rather than
 *  declaring the run's second step — and a pull request the platform never lists is the operator's
 *  fix stated where it is found, so the run that would have applied `delivered` now cannot. */
export function executePr({ runner = run, workspace, reference, title, workspaceUrl, facts, root = ROOT, dryRun = false, github = gh, attempts = LINK_ATTEMPTS, pause = wait } = {}) {
  // The subject is the one input that needs no read at all, so it is judged first: a title the
  // recipe cannot compose costs no platform call. `planPr` reads it again, because that function is
  // the whole check for a caller that plans without this one.
  readSubject(title);
  const read = readPr({ runner, workspace, reference });
  const plan = planPr({ ticket: read.ticket, parent: read.parent, links: read.links, subject: title, workspaceUrl, facts }, { root });
  const calls = [...read.calls];
  if (dryRun) return { ...plan, calls, created: null };
  const created = applyPr(plan.write, { github, root });
  const reads = () => {
    calls.push(['issue', 'pull-requests', plan.ticket]);
    return unpack(runner(workspace, 'issue', 'pull-requests', plan.ticket), 'pull_requests') ?? [];
  };
  if (!readBack(reads, created.number, { attempts, pause }))
    throw new Error(`${plan.key}: pull request #${created.number} (${created.url}) is not listed on the ticket after ${attempts} reads; the handoff is not proved — the operator's fix is the key in the title or the head, a relink with \`multica issue pull-requests link\`, or the repository integration (shared ## Handoffs), and no row is applied`);
  return { ...plan, calls, created };
}

/** The read-back is the ticket's own link list, re-read while the webhook catches up, and it answers
 *  one question: is the pull request the create named listed? A number the list never holds is a
 *  false after the last read, never a guess that the create worked. */
export function readBack(reads, number, { attempts = LINK_ATTEMPTS, pause = wait } = {}) {
  let links = reads();
  for (let attempt = 1; !links.some(link => link.number === number) && attempt < attempts; attempt += 1) {
    pause(LINK_PAUSE_MS);
    links = reads();
  }
  return links.some(link => link.number === number);
}

/** The dry run's stdout: the template, the title, the head and the base it derived, the bytes and
 *  the one create. Nothing is written, so the receipt is the plan itself (A6). */
export function prText(plan) {
  const command = plan.write.command.map(argument => (argument === BODY ? '-' : argument));
  return [`template ${PR_TEMPLATE}`, `title: ${plan.title}`, `head: ${plan.key}`, `base: ${plan.base}`,
    plan.body.trimEnd(), '', `write: gh ${command.join(' ')}`].join('\n');
}

/* ---------------------------------------------------------------- the recipe */

const USAGE = `pr <ticket> --title "type(scope): summary" [--dry-run]

Opens the delivering ticket's pull request and reads the link back in one call. The title is the
subject with the ticket's key appended — a subject that already carries this workspace's key, a
parenthesis-number or no \`type(scope):\` shape is refused — the head is the ticket's key, the base
is the one its \`Kind:\` derives (the parent epic's key for a \`spec\` or a \`delivery\` child, \`main\`
for the release, and a \`verification\` is refused because it opens none), and the body is
${PR_TEMPLATE} rendered: the composed subject, the head and the base, the branch's commits against
the base, its diffstat and a checks line, with the ticket's workspace link as a reference, so
--body is refused. A ticket
that already holds an open linked pull request is refused, and the create is proved by the same
call — the ticket's links are read back until the new pull request is listed, and a link that never
arrives fails loudly. The recipe never merges and never arms a merge. --dry-run prints the title,
the head, the base, the body and the one create, and writes nothing.`;

function main(args = process.argv.slice(2)) {
  const parsed = parseArgs({ args, allowPositionals: true, options: {
    title: { type: 'string' }, body: { type: 'string' }, 'app-url': { type: 'string' },
    'dry-run': { type: 'boolean', default: false }, help: { type: 'boolean', short: 'h' },
  } });
  if (parsed.values.help) { console.log(USAGE); return; }
  const [reference] = parsed.positionals;
  if (!reference || parsed.positionals.length > 1) throw new Error(USAGE);
  // The body is the template's, so a run that types one is refused rather than ignored: the prose
  // it would post is the ticket's second carrier.
  if (parsed.values.body !== undefined)
    throw new Error(`pr: --body is refused; the body is ${PR_TEMPLATE} rendered from the pushed branch — the subject, the head and base, the commits, the files and the ticket's link — so a run types no prose into it`);
  const workspace = run('', 'workspace', 'get');
  const result = executePr({ workspace: workspace.id, reference, title: parsed.values.title,
    workspaceUrl: workspaceUrlOf(workspace, { appUrl: parsed.values['app-url'] }),
    dryRun: parsed.values['dry-run'] });
  console.log(parsed.values['dry-run'] ? prText(result) : result.created.url);
}

entrypoint(import.meta.url, main);
