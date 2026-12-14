/** The only creator of a ticket (ADR-0049). It renders `routes/issue.md` with the budgets enforced,
 *  and a parent and a stage are not optional: a ticket that is not a child of the ticket that
 *  created it is not one `just promote` can reach. Every missing input is refused before any read
 *  of the platform, so a loose ticket cannot be planned, let alone written. */
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { ROOT } from './config.js';
import { entrypoint } from './cli.js';
import { run } from './platform.js';
import { ISSUE_TEMPLATE, KINDS, NO_BASE, ancestryOf, baseOf, renderIssue } from './route.js';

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
its container descends from for the release and the verification, main only at the root — so
--branch is refused. A missing parent or stage is refused before any read of the platform, and a
body over budget before any write. --dry-run prints the derived base, the bytes it would create and
the one call.`;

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
