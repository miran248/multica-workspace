/** One call opens the delivering ticket's pull request and reads the link back. The run types the
 *  subject and the recipe types the identifiers: the title is `type(scope): summary, KEY` with the
 *  ticket's key appended, the head is that key (ADR-0022), the base is the one the body's `Kind:`
 *  derives (ADR-0055), and the body is the run's own description of the change: `routes/pr.md`
 *  renders its `{{body}}` slot from `--body-file` and closes with the ticket's workspace link.
 *  GitHub already renders the branch's commits and its diff, so the body restates neither; it says
 *  what the change is, why it exists and how it was verified, for a reader who cannot open the
 *  ticket. The refs are resolved from `origin`, so the prose describes the branch that was pushed.
 *
 *  Four facts are refused before anything is created, because each one is a link the platform would
 *  make differently from the one the ticket reads: a title that already carries a key of this
 *  workspace's shape (the recipe appends the ticket's, and a second key is a second link), a
 *  parenthesis-number (GitHub's own suffix, which nobody types), a subject with no
 *  `type(scope):` shape, and a rendered body whose closing keyword is followed by a key that is not
 *  the head's — the platform links that key, so the merge would complete that ticket and not this
 *  one (ADR-0018). A ticket that already holds an open linked pull request is refused too
 *  (ADR-0020), and a `verification` is refused outright because it opens no pull request at all.
 *
 *  The create is one `gh pr create`, and the read-back is the same call: the ticket's linked pull
 *  requests are read after the create — re-read while the platform's webhook catches up, because the
 *  create always lands before the link does — and the recipe fails loudly when the new pull request
 *  is never listed, because the empty read is the operator's fix (shared `## Handoffs`) and the run
 *  that would have applied `delivered` must not. The recipe never merges and never arms a merge: the
 *  exit rule stays `code-review`'s. */
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { DEFAULT_APP_URL, ROOT, readAsset } from './config.js';
import { entrypoint } from './cli.js';
import { run, unpack } from './platform.js';
import { NO_BASE, ancestryOf, assertSurfaceSlots, baseOf, kindOf, loadBudgets, renderTemplate, words } from './route.js';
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

/** The platform's closing keywords, and the link a body makes without meaning to: `close[sd]?`,
 *  `fix(e[sd])?` and `resolve[sd]?` in any case the platform folds, then an optional colon and any
 *  whitespace before the key. The whitespace is `\s+` and not a space, because markdown's soft
 *  break is one sentence to a reader and one link to the platform. The key's prefix is the head's
 *  own, exactly as `composeTitle` reads it, so a body that says `resolved UTF-8 parsing` names a
 *  token and not a ticket. The builder is a parameter's default so a fixture can run the same rows
 *  against a narrower copy — case-sensitive, without the colon, one family — and require the hole
 *  each one leaves to be visible: a pattern nothing can narrow is a rule nothing can prove. */
export const CLOSING = prefix => new RegExp(
  `\\b(?:close[sd]?|fix(?:e[sd])?|resolve[sd]?)(?::)?\\s+${prefix}-\\d+\\b`, 'gi');

/** The forbidden phrases a body carries: every closing keyword followed by a key of the head's
 *  prefix that is not the head's own. `pattern` is a builder from that prefix to a global regular
 *  expression, `CLOSING` by default; the pairs are `{ phrase, key }`, so a refusal can name the
 *  sentence it found and the ticket that sentence would complete. Only the key beside the keyword
 *  is the link rule — a body's own bare mention of a key links nothing and is not read here. */
export function closingReferences(body, key, { pattern = CLOSING } = {}) {
  const head = String(key ?? '');
  const prefix = /^([A-Za-z][A-Za-z0-9]*)-\d+$/.exec(head)?.[1];
  if (!prefix) return [];
  const found = [];
  for (const match of String(body ?? '').matchAll(pattern(prefix))) {
    const named = new RegExp(`\\b${prefix}-\\d+\\b`, 'i').exec(match[0])?.[0] ?? '';
    if (!named || named.toUpperCase() === head.toUpperCase()) continue;
    found.push({ phrase: match[0].replace(/\s+/g, ' ').trim(), key: named });
  }
  return found;
}

/** The body the render produced, or the refusal: the one seam `planPr` calls, beside the reads it
 *  already refuses on. The message carries the four facts a rerun needs — the phrase, the key it
 *  names, the head it does not name, and how many further phrases the body still holds — so one
 *  edit fixes all of them, and the escape it prints is the one shared `## Handoffs` states. */
export function readBody(body, key, { pattern = CLOSING } = {}) {
  const text = String(body ?? '');
  const found = closingReferences(text, key, { pattern });
  if (!found.length) return text;
  const [{ phrase, key: named }] = found;
  const further = found.length === 1 ? 'no other phrase in the body does the same'
    : `${found.length - 1} more phrase${found.length === 2 ? '' : 's'} in the body ${found.length === 2 ? 'does' : 'do'} the same`;
  throw new Error(`pr: the body reads ${JSON.stringify(phrase)} — a closing keyword followed by ${named}, which is not the head's; the platform links it, so the merge would complete ${named} and not ${key}. Quote the command bare (\`just close\`), or name its target as \`just close <epic>\`; ${further}`);
}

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

/** The base the body's `Kind:` derives from the parent container's ancestry, and the one kind a pull
 *  request is refused for: a verification's evidence is the ticket, its surface is its container's
 *  integration branch — the candidate — and it opens no pull request. A `spec` or `delivery` child
 *  targets its parent container's key; the `release` targets the branch its parent container descends
 *  from, `main` only at the root. A ticket that names no readable parent is one refusal, never a base
 *  in `main`. */
export function prBase(ticket, parent, readAncestor) {
  const key = ticket?.identifier ?? ticket?.id;
  const kind = kindOf(ticket);
  if (kind === 'verification')
    throw new Error(`${key}: \`Kind: verification\` opens no pull request; its evidence is the ticket itself`);
  try {
    return baseOf(kind, ancestryOf(kind, parent, readAncestor));
  } catch (error) {
    if (error.message === NO_BASE) throw new Error(`${key}: ${NO_BASE}`, { cause: error });
    throw error;
  }
}

/** The body is the author's prose and the ticket's reference, and nothing the page already shows:
 *  the render puts `{{body}}` first and `{{link}}` last, so a reader outside the workspace has the
 *  change in words and a way back to the ticket. Both slots are facts the recipe holds — the prose
 *  comes from the run's `--body-file`, the link from the workspace — and an empty one is refused
 *  rather than dropped, because a body that loses its description is the dead link this replaces. */
export function renderPr({ ticket, workspaceUrl, body }, { root = ROOT, template = readAsset(PR_TEMPLATE, root) } = {}) {
  const key = String(ticket?.identifier ?? '');
  if (!key) throw new Error('The pull request body names the ticket and the ticket carries no identifier');
  if (!workspaceUrl) throw new Error('The pull request body names the ticket\'s workspace link and no workspace origin was read');
  const prose = String(body ?? '').trim();
  if (!prose) throw new Error('The pull request body renders `{{body}}` and nothing filled it; the description is the run\'s `--body-file`');
  const budget = loadBudgets(root).pr_body_words;
  if (words(prose) > budget) throw new Error(`The pull request body is ${words(prose)} words; the budget is ${budget}`);
  const values = { body: prose, link: `[${key}](${workspaceUrl}/issues/${key})` };
  assertSurfaceSlots('pull-request-body', values, root);
  return renderTemplate(template, values);
}

/** The pushed refs, resolved before anything is created: the prose describes the branch the
 *  reviewer fetches, and an unpushed head or base is refused by name rather than described from a
 *  checkout only this run can see. Nothing here is rendered — GitHub shows the commits and the
 *  diff, so the recipe only proves the change exists on the remote. */
export function readBranch({ head, base }, { cwd = ROOT, git = gitText } = {}) {
  const remote = ref => {
    try {
      return String(git(['rev-parse', '--verify', '--quiet', `refs/remotes/origin/${ref}`], { cwd })).trim();
    } catch {
      throw new Error(`pr: origin/${ref} is not in this checkout; the body describes the pushed branch, so it is pushed before the recipe runs`);
    }
  };
  return { head: remote(head), base: remote(base) };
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

/** The reads one call makes: the ticket, the parent whose ancestry the base is, the linked pull
 *  requests the one-link rule and the read-back read, and the lazy ancestor read a release at depth
 *  needs — made only when the base asks for it, so no root ticket pays a second call. No comment and
 *  no child: a pull request is opened from a ticket's body and its links, never from its timeline. */
export function readPr({ runner = run, workspace, reference }) {
  const calls = [];
  const read = (...args) => {
    calls.push(args);
    return runner(workspace, ...args);
  };
  const ticket = read('issue', 'get', reference);
  let parent = null;
  if (ticket.parent_issue_id) {
    try {
      parent = read('issue', 'get', ticket.parent_issue_id);
    } catch (error) {
      throw new Error(`${ticket.identifier ?? ticket.id}: ${NO_BASE}`, { cause: error });
    }
  }
  const links = unpack(read('issue', 'pull-requests', ticket.id), 'pull_requests') ?? [];
  const readAncestor = reference => read('issue', 'get', reference);
  return { ticket, parent, links, calls, readAncestor };
}

/** The plan is everything the create carries and nothing else: the title it composes, the head the
 *  ticket's key names, the base its `Kind:` derives, the body `routes/pr.md` renders, and the one
 *  call. Every refusal happens here, before a byte leaves the machine. */
export function planPr({ ticket, parent, readAncestor, links, subject, workspaceUrl, body }, { root = ROOT, git = gitText } = {}) {
  const title = composeTitle(readSubject(subject), ticket);
  const head = String(ticket.identifier);
  const base = prBase(ticket, parent, readAncestor);
  const open = openLinks(links);
  if (open.length)
    throw new Error(`${head} already holds ${open.length === 1 ? 'an open linked pull request' : 'open linked pull requests'} (${open.map(link => `#${link.number}`).join(', ')}); ADR-0020 allows one, so a second is closed and relinked or the rework commits to the same head`);
  // The render is pure, so it sits ahead of the git read: the bytes the create would carry are what
  // the platform reads, and a body that cannot pass costs no call of any kind.
  const content = readBody(renderPr({ ticket, workspaceUrl, body }, { root }), head);
  readBranch({ head, base }, { cwd: root, git });
  return { ticket: ticket.id, key: head, title, base, body: content,
    write: { command: ['pr', 'create', '--title', title, '--head', head, '--base', base, '--body-file', BODY], content } };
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
export function executePr({ runner = run, workspace, reference, title, workspaceUrl, body, root = ROOT, git = gitText, dryRun = false, github = gh, attempts = LINK_ATTEMPTS, pause = wait } = {}) {
  // The subject is the one input that needs no read at all, so it is judged first: a title the
  // recipe cannot compose costs no platform call. `planPr` reads it again, because that function is
  // the whole check for a caller that plans without this one.
  readSubject(title);
  const read = readPr({ runner, workspace, reference });
  const plan = planPr({ ticket: read.ticket, parent: read.parent, readAncestor: read.readAncestor, links: read.links, subject: title, workspaceUrl, body }, { root, git });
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

const USAGE = `pr <ticket> --title "type(scope): summary" --body-file <path> [--dry-run]

Opens the delivering ticket's pull request and reads the link back in one call. The title is the
subject with the ticket's key appended — a subject that already carries this workspace's key, a
parenthesis-number or no \`type(scope):\` shape is refused — the head is the ticket's key, the base
is the one its \`Kind:\` derives from the parent container's ancestry (its parent container's key
for a \`spec\` or \`delivery\` child, the branch its container descends from for the release, and
its container's integration branch — the release candidate — for the verification, \`main\` only at
the root, and a \`verification\` is refused because it opens none),
and the body is
${PR_TEMPLATE} rendered: the run's own prose from --body-file — what the change is, why it exists and
how it was verified — closed by the ticket's workspace link as its last line. GitHub already renders
the commits and the diff, so the body restates neither, and --body is refused. A closing keyword
followed by a key that is not the head's is refused, because the platform links it and the merge
would complete that ticket: quote the command bare (\`just close\`) or name its target as
\`just close <epic>\`. A ticket that already holds an open linked pull request is refused, and the
create is proved by the same call — the ticket's links are read back until the new pull request is
listed, and a link that never arrives fails loudly. The recipe never merges and never arms a merge.
--dry-run prints the title, the head, the base, the body and the one create, and writes nothing.`;

function main(args = process.argv.slice(2)) {
  const parsed = parseArgs({ args, allowPositionals: true, options: {
    title: { type: 'string' }, body: { type: 'string' }, 'body-file': { type: 'string' },
    'app-url': { type: 'string' },
    'dry-run': { type: 'boolean', default: false }, help: { type: 'boolean', short: 'h' },
  } });
  if (parsed.values.help) { console.log(USAGE); return; }
  const [reference] = parsed.positionals;
  if (!reference || parsed.positionals.length > 1) throw new Error(USAGE);
  // The description is the run's, written to a file so it survives the command line and reads as
  // prose rather than as one shell argument; an inline body is refused because it is the same
  // sentence, one quoting accident away from being silently mangled.
  if (parsed.values.body !== undefined)
    throw new Error(`pr: --body is refused; the description is ${PR_TEMPLATE}'s \`{{body}}\` and the run writes it to a file handed over by --body-file`);
  if (!parsed.values['body-file'])
    throw new Error(`pr: --body-file is required; the body is the run's prose about the change and ${PR_TEMPLATE} has no other source for it`);
  let body;
  try {
    body = readFileSync(parsed.values['body-file'], 'utf8');
  } catch (error) {
    throw new Error(`pr: --body-file ${JSON.stringify(parsed.values['body-file'])} cannot be read (${error.code ?? error.message}); the description is a file the run writes`);
  }
  if (!String(body).trim())
    throw new Error(`pr: --body-file ${JSON.stringify(parsed.values['body-file'])} is empty; a pull request with no description is the dead link this replaces`);
  const workspace = run('', 'workspace', 'get');
  const result = executePr({ workspace: workspace.id, reference, title: parsed.values.title, body,
    workspaceUrl: workspaceUrlOf(workspace, { appUrl: parsed.values['app-url'] }),
    dryRun: parsed.values['dry-run'] });
  console.log(parsed.values['dry-run'] ? prText(result) : result.created.url);
}

entrypoint(import.meta.url, main);
