/** The container's own door (D2): `just epic` opens an epic and its stage-1 spec child in `backlog`,
 *  the way `just file` opens a child — an offline plan first, one platform create each, the parent's
 *  project, the planned owner, and a rerun that writes nothing. The container carries no `Kind:` line,
 *  because a container's shape is its children's (`GLOSSARY.md`'s loop entry); the spec child is
 *  rendered by the same renderer `just file` uses and carries `Kind: spec`, so the base is read from
 *  the kind and there is no ritual left for a run to improvise.
 *
 *  A rerun is read, never inferred: the container is found by title under its parent (or in its
 *  project, for a root epic) before anything is written, so the second run of the same command names
 *  the container it found and creates nothing. */
import { parseArgs } from 'node:util';
import { ROOT } from './config.js';
import { entrypoint } from './cli.js';
import { run } from './platform.js';
import { BODY, applyFile } from './file.js';
import { ISSUE_TEMPLATE, renderIssue } from './route.js';

/** The placeholders a plan carries until the platform answers: the spec child's `--parent` is the
 *  container's live id, a child epic's `--parent` is its container's id, and a root epic's
 *  `--project` is the one the plan states. A plan is offline, so it names the read that fills it. */
export const CONTAINER = '<container>';
export const PLACEMENT = '<parent>';
export const PROJECT = '<project>';

/** Everything a caller can fix offline is refused here, before one platform read: the container's
 *  name, the spec child's, the planned owner, the repository its body writes, and the placement the
 *  two creates carry — a parent (a child epic) or a project (a root epic), and the stage a child
 *  epic sits at. The spec child is always the container's stage 1. */
export function planEpic(parts, { root = ROOT, template } = {}) {
  const title = String(parts.title ?? '').trim();
  const specTitle = String(parts.spec ?? '').trim();
  const owner = String(parts.owner ?? '').trim();
  const repository = String(parts.repository ?? '').trim();
  const parent = String(parts.parent ?? '').trim();
  const project = String(parts.project ?? '').trim();
  const stage = Number(parts.stage);
  if (!title) throw new Error('epic: --title is required; a container is named');
  if (!specTitle) throw new Error('epic: --spec-title is required; its stage-1 spec child is named');
  if (!owner) throw new Error('epic: --owner is required; the container and its spec child carry the planned owner');
  if (!repository) throw new Error('epic: --repo is required; the spec child\'s body writes Repo:');
  // A container carries no `Kind:` line and no base, so the flag that would set one per ticket is
  // refused rather than ignored.
  if (parts.branch !== undefined && parts.branch !== null)
    throw new Error('epic: --branch is retired; a container carries no base and its spec child\'s is derived from `Kind: spec`');
  if (!parent && !project)
    throw new Error('epic: --parent or --project is required; a child epic sits at a stage of its container, and a root epic is read by its project');
  if (parent && !(Number.isInteger(stage) && stage >= 1))
    throw new Error(`epic: --stage is required for a child epic and is an ordinal of at least 1; it is ${JSON.stringify(parts.stage ?? null)}`);
  const body = renderIssue({
    repository, kind: 'spec',
    goal: parts.goal, acceptance: parts.acceptance ?? [], traps: parts.traps ?? [], non_goals: parts.non_goals ?? [],
  }, { root, template });
  // A child epic's project is its container's, which the plan resolves at write time; a root
  // epic's is the one the plan states. Either way the create carries one, because a ticket is
  // created inside the project that created it.
  const container = { command: ['issue', 'create', '--title', title, '--assignee', owner, '--status', 'backlog',
    '--project', project || PROJECT, ...(parent ? ['--parent', PLACEMENT, '--stage', String(stage)] : [])] };
  // The spec child carries its project the way `just file`'s create does (`scripts/file.js:59`): a
  // ticket is created inside the project that created it, and the resolution above already has it.
  const spec = {
    command: ['issue', 'create', '--title', specTitle, '--parent', CONTAINER, '--project', project || PROJECT,
      '--stage', '1', '--assignee', owner, '--status', 'backlog', '--description-file', BODY],
    content: body,
  };
  return { title, specTitle, owner, repository, parent, project, stage: parent ? stage : null, body, writes: [container, spec] };
}

/** Every issue of one project, one page at a time, until the platform says there is no more: a
 *  single page is fifty tickets, and a container is not guaranteed to be on the first. */
function paged(workspace, project, runner) {
  const issues = [];
  for (let offset = 0; ; ) {
    const page = runner(workspace, 'issue', 'list', '--project', project, '--offset', String(offset)) ?? {};
    const batch = page.issues ?? [];
    issues.push(...batch);
    if (!page.has_more || !batch.length) return issues;
    offset += batch.length;
  }
}

/** The rerun read and the two creates. A container already titled under its parent — or, for a root
 *  epic, already titled in its project — is the second run of this command: it is named, and nothing
 *  is written. The spec child's parent is the container's live id, which is why the plan carries a
 *  placeholder rather than a guess. */
export function executeEpic(plan, { runner = run, workspace, dryRun = false, root = ROOT } = {}) {
  const parent = plan.parent ? runner(workspace, 'issue', 'get', plan.parent) : null;
  const project = parent?.project_id ?? plan.project;
  if (!project)
    throw new Error('The container names no project; a root epic is created in the project the plan carries');
  // A root epic is found by paging the project's issues until `has_more` is false: the first page
  // holds fifty tickets and the container this command wrote last time may be past it, which would
  // make a rerun create a second one.
  const siblings = plan.parent
    ? (runner(workspace, 'issue', 'children', parent.id)?.stages ?? []).flatMap(entry => entry.issues ?? [])
    : paged(workspace, project, runner).filter(issue => !issue.parent_issue_id);
  const found = siblings.find(issue => issue.title === plan.title);
  if (found) return { ...plan, project, container: found, spec: null, writes: [], created: null };
  if (dryRun) return { ...plan, project, container: { identifier: CONTAINER }, spec: null, created: null };
  const [containerWrite, specWrite] = plan.writes;
  // The container carries no body: its page is the charter the kickoff writes, so this is one call
  // with nothing to hand over, and only the spec child needs `applyFile`'s body file.
  const container = runner(workspace, ...containerWrite.command.map(argument =>
    (argument === PLACEMENT ? parent.id : argument === PROJECT ? project : argument)));
  const spec = applyFile({ ...specWrite, command: specWrite.command.map(argument =>
    (argument === CONTAINER ? container.id : argument === PROJECT ? project : argument)) },
    { runner, workspace, root });
  return { ...plan, project, container, spec, created: { container, spec } };
}

/** The dry run's stdout and the shape a real one writes: the spec child's rendered body, then the
 *  two calls, each carrying the placeholder its parent resolves to. */
export function epicText(plan) {
  const command = write => write.command.map(argument => (argument === BODY ? '-' : argument)).join(' ');
  return [`template ${ISSUE_TEMPLATE}`, plan.body.trimEnd(), '',
    `write: multica ${command(plan.writes[0])}`, `write: multica ${command(plan.writes[1])}`].join('\n');
}

/** What a run prints: the container it found and wrote nothing for, the two calls a dry run would
 *  make, or the two keys a real run created. A rerun under `--dry-run` is the first case, not the
 *  second: it has nothing to print bytes for. */
export function epicOutput(result, dryRun) {
  if (!result.writes.length)
    return `nothing to write: ${result.container.identifier} already exists at ${result.container.status ?? 'its position'}`;
  if (dryRun) return epicText(result);
  return `${result.created.container.identifier} ${result.title}\n${result.created.spec.identifier} ${result.specTitle}`;
}

const USAGE = `epic --title <text> --spec-title <text> --owner <seat> --repo <owner/name>
      (--parent <ticket> --stage <n> | --project <id>) [--goal <text>] [--acceptance <text>]...
      [--trap <text>]... [--non-goal <text>]... [--dry-run]

The container's door: it opens an epic and its stage-1 spec child in backlog, on the planned owner,
in the parent's project (a child epic) or in --project (a root epic). The container carries no Kind:
line; the spec child is rendered by ${ISSUE_TEMPLATE} like every other child and carries Kind: spec.
A missing title, spec title, owner, repository or placement is refused before any read of the
platform, and a rerun of the same command names the container it found and writes nothing.
--dry-run prints the spec child's bytes and the two calls it would make.`;

export function main(args = process.argv.slice(2)) {
  const parsed = parseArgs({ args, allowPositionals: true, options: {
    title: { type: 'string' }, 'spec-title': { type: 'string' }, owner: { type: 'string' }, repo: { type: 'string' },
    parent: { type: 'string' }, stage: { type: 'string' }, project: { type: 'string' }, branch: { type: 'string' },
    goal: { type: 'string' }, acceptance: { type: 'string', multiple: true }, trap: { type: 'string', multiple: true },
    'non-goal': { type: 'string', multiple: true }, 'dry-run': { type: 'boolean', default: false }, help: { type: 'boolean', short: 'h' },
  } });
  if (parsed.values.help) { console.log(USAGE); return; }
  if (parsed.positionals.length) throw new Error(USAGE);
  const plan = planEpic({
    title: parsed.values.title, spec: parsed.values['spec-title'], owner: parsed.values.owner,
    repository: parsed.values.repo, parent: parsed.values.parent, stage: parsed.values.stage,
    project: parsed.values.project, branch: parsed.values.branch, goal: parsed.values.goal,
    acceptance: parsed.values.acceptance, traps: parsed.values.trap, non_goals: parsed.values['non-goal'],
  });
  const workspace = run('', 'workspace', 'get').id;
  console.log(epicOutput(executeEpic(plan, { workspace, dryRun: parsed.values['dry-run'] }), parsed.values['dry-run']));
}

entrypoint(import.meta.url, main);
