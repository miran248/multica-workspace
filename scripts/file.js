/** The only creator of a ticket (ADR-0049). It renders `routes/issue.md` with the budgets enforced,
 *  and a parent and a stage are not optional: a ticket that is not a child of the ticket that
 *  created it is not one `just promote` can reach. Every missing input is refused before any read
 *  of the platform, so a loose ticket cannot be planned, let alone written. A closing-pair child
 *  reads its parent's open siblings and refuses the stage that would publish the pair in the
 *  released order: candidate verification sits below the release, and the release is the highest
 *  and last child — the released-order bootstrap exemption is the existing pair's, never a new
 *  set's. */
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { ROOT } from './config.js';
import { entrypoint } from './cli.js';
import { run } from './platform.js';
import { ISSUE_TEMPLATE, KINDS, NO_BASE, WORK_KINDS, ancestryOf, baseOf, childKind, renderIssue } from './route.js';

/** The resolved path the create carries until `applyFile` writes the body beside it. */
export const BODY = '<body>';

/** Everything that can be checked offline is checked here, in the order a caller can fix it: the
 *  required inputs first, then the body the renderer refuses. Nothing in this function reads the
 *  platform, so a caller missing a parent is refused before a single call leaves the machine. */
export function planFile(parts, { root = ROOT, template } = {}) {
  const title = String(parts.title ?? '').trim();
  const parent = String(parts.parent ?? '').trim();
  const owner = String(parts.owner ?? '').trim();
  const repository = String(parts.repository ?? '').trim();
  const kind = String(parts.kind ?? '').trim();
  const stage = Number(parts.stage);
  if (!title) throw new Error('file: --title is required; a created ticket is named');
  if (!parent) throw new Error('file: --parent is required; a ticket that is not a child of the ticket that created it is unreachable (ADR-0049)');
  if (!owner) throw new Error('file: --owner is required; every ticket carries its planned owner');
  if (!repository) throw new Error('file: --repo is required; the body writes Repo:');
  // The base is a fact of the graph, so the flag that set it per ticket is refused rather than
  // ignored: a body that could name a base would let a delivery pull request land on `main`.
  if (parts.branch !== undefined && parts.branch !== null)
    throw new Error("file: --branch is retired; a child's base is derived from its `Kind:` and its parent container's ancestry, so no body names a base");
  if (!kind)
    throw new Error(`file: --kind is required; it is one of ${KINDS.join(', ')} and a child's base is derived from it, never defaulted`);
  if (!KINDS.includes(kind))
    throw new Error(`file: --kind is one of ${KINDS.join(', ')}; a child's base is derived from it and there is no fallback`);
  if (!Number.isInteger(stage) || stage < 1)
    throw new Error(`file: --stage is required and is an ordinal of at least 1; it is ${JSON.stringify(parts.stage ?? null)}`);
  const body = renderIssue({
    repository, kind,
    goal: parts.goal, acceptance: parts.acceptance ?? [], traps: parts.traps ?? [], non_goals: parts.non_goals ?? [],
  }, { root, template });
  return { title, parent, owner, repository, kind, stage, body };
}

const PAIR_KINDS = new Set(['release', 'verification']);
const TERMINAL = new Set(['done', 'cancelled']);

/** The closing pair is candidate verification below the release, the release the highest and last
 *  child; a container whose verification sits above its release was published in the released order
 *  and is the bootstrap exemption the recipes read from its staged pair — never the order a new set
 *  is published in. Filing a pair child reads its parent's open siblings and returns the refusal
 *  for the stage that would publish a pair outside the contract, or `null` when the stage is inside
 *  it: the verification sits strictly below the release (so a sibling release's own stage is refused
 *  too, where the pair would be published in neither order and the release withheld forever) and
 *  above every open work child, and the release is strictly above every open sibling. A sibling
 *  whose kind cannot be read is the audit's line, not this refusal. */
export function pairOrderViolation({ kind, stage }, children) {
  if (!PAIR_KINDS.has(kind)) return null;
  for (const item of children?.stages ?? []) {
    const at = Number(item?.stage);
    if (!Number.isFinite(at)) continue;
    for (const sibling of item.issues ?? []) {
      if (!sibling || TERMINAL.has(sibling.status)) continue;
      let siblingKind;
      try { siblingKind = childKind(sibling); } catch { continue; }
      const key = sibling.identifier ?? sibling.id;
      if (kind === 'release' && at >= stage)
        return `file: the release is the highest and last child; ${key} is open at stage ${at}, so the release cannot sit at stage ${stage}`;
      if (kind === 'verification' && siblingKind === 'release' && at <= stage)
        return `file: a verification child sits below its release; ${key} is open at stage ${at}, so the verification must sit at a lower stage and the release is the highest and last child`;
      if (kind === 'verification' && WORK_KINDS.has(siblingKind) && at >= stage)
        return `file: the verification is the epic's second-highest stage, above every work child; ${key} is open at stage ${at}, so the verification cannot sit at stage ${stage}`;
    }
  }
  return null;
}

/** One create, carrying the parent, the project that parent sits in, the stage, the planned owner
 *  and `backlog`: the ticket arrives reachable, owned and proposed, in a single call. The project is
 *  the parent's, because a ticket is created inside the container that created it; the base is
 *  derived from the kind and the parent container's ancestry, never carried in the body. */
export function executeFile(plan, { runner = run, workspace, dryRun = false, root = ROOT } = {}) {
  let parent;
  try {
    parent = runner(workspace, 'issue', 'get', plan.parent);
  } catch (error) {
    throw new Error(`file: ${NO_BASE}`, { cause: error });
  }
  const project = parent?.project_id;
  if (!project)
    throw new Error(`The parent ${parent?.identifier ?? parent?.id ?? plan.parent} names no project; a created ticket inherits the project that created it`);
  const ancestry = ancestryOf(plan.kind, parent, reference => runner(workspace, 'issue', 'get', reference));
  const epic = ancestry[0];
  const base = baseOf(plan.kind, ancestry);
  // A pair child reads its siblings: the pair is read by kind and the released order is refused at
  // the door, so no new set is ever published in it.
  const siblings = PAIR_KINDS.has(plan.kind) ? runner(workspace, 'issue', 'children', parent.id) : null;
  const violation = pairOrderViolation(plan, siblings);
  if (violation) throw new Error(violation);
  const write = {
    command: ['issue', 'create', '--title', plan.title, '--parent', parent.id, '--project', project,
      '--stage', String(plan.stage), '--assignee', plan.owner, '--status', 'backlog', '--description-file', BODY],
    content: plan.body,
  };
  const created = dryRun ? null : applyFile(write, { runner, workspace, root });
  return { ...plan, project, parent: parent.id, epic, base, write, created };
}

/** The body is written beside the checkout, so `--description-file` reads a path inside the working
 *  directory and nothing of the run survives it. */
export function applyFile(write, { runner = run, workspace, root = ROOT } = {}) {
  const directory = join(root, '.local');
  mkdirSync(directory, { recursive: true });
  const temporary = mkdtempSync(join(directory, 'file-'));
  try {
    const body = join(temporary, 'body.md');
    writeFileSync(body, write.content);
    return runner(workspace, ...write.command.map(argument => (argument === BODY ? body : argument)));
  } finally {
    rmSync(temporary, { recursive: true, force: true });
  }
}

/** The dry run's stdout and the shape a real one writes: the derived base, the rendered body, then
 *  the one call. */
export function fileText(plan) {
  const command = plan.write.command.map(argument => (argument === BODY ? '-' : argument));
  return [`template ${ISSUE_TEMPLATE}`, `base: ${plan.base}`, plan.body.trimEnd(), '', `write: multica ${command.join(' ')}`].join('\n');
}

const USAGE = `file --title <text> --parent <ticket> --stage <n> --owner <seat> --repo <owner/name>
      --kind <spec|delivery|release|verification> [--goal <text>] [--acceptance <text>]... [--trap <text>]...
      [--non-goal <text>]... [--dry-run]

The only creator of a ticket: it renders ${ISSUE_TEMPLATE} with its budgets enforced and creates the
ticket as a child of --parent at --stage, in the parent's project, assigned to --owner and in backlog.
--kind is required and is the body's Kind: line; the pull request's base is derived from it and the
parent container's ancestry — its parent container's key for a spec or delivery child, the branch
its container descends from for the release, main only at the root, and its container's integration
branch — the release candidate — for the verification — so --branch is refused. A verification
child is published below the release and the release highest and last; filing a pair child in the
released order (verification above release) is refused, because that order is the bootstrap
exemption the staged pair is read in and never a new set's. A missing parent or stage is refused
before any read of the platform, and a body over budget before any write. --dry-run prints the
derived base, the bytes it would create and the one call.`;

/** The recipe refuses before the workspace read: `planFile` is the whole offline check, and it runs
 *  first, so `main` cannot reach the platform with a loose ticket. */
function main(args = process.argv.slice(2)) {
  const parsed = parseArgs({ args, allowPositionals: true, options: {
    title: { type: 'string' }, parent: { type: 'string' }, stage: { type: 'string' }, owner: { type: 'string' },
    repo: { type: 'string' }, kind: { type: 'string' }, branch: { type: 'string' }, goal: { type: 'string' },
    acceptance: { type: 'string', multiple: true }, trap: { type: 'string', multiple: true },
    'non-goal': { type: 'string', multiple: true },
    'dry-run': { type: 'boolean', default: false }, help: { type: 'boolean', short: 'h' },
  } });
  if (parsed.values.help) { console.log(USAGE); return; }
  if (parsed.positionals.length) throw new Error(USAGE);
  const plan = planFile({
    title: parsed.values.title, parent: parsed.values.parent, stage: parsed.values.stage,
    owner: parsed.values.owner, repository: parsed.values.repo, kind: parsed.values.kind, branch: parsed.values.branch,
    goal: parsed.values.goal, acceptance: parsed.values.acceptance,
    traps: parsed.values.trap, non_goals: parsed.values['non-goal'],
  });
  const workspace = run('', 'workspace', 'get').id;
  const created = executeFile(plan, { workspace, dryRun: parsed.values['dry-run'] });
  if (parsed.values['dry-run']) console.log(fileText(created));
  else console.log(`${created.created.identifier} ${created.created.title ?? created.title}`);
}

entrypoint(import.meta.url, main);
