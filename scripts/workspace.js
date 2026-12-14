/** Resolve one workspace binding from the live platform. Nothing here is persisted:
 *  workspace, owners, each role's runtime and source repository are re-read on every run. */
import { execFileSync } from 'node:child_process';
import { DEFAULT_APP_URL, ROLES, loadTemplate, roleProviders } from './config.js';
import { run, unpack } from './platform.js';

/** Normalize an origin URL to its web form; a fork keeps its own address. */
export function normalizeRepository(url) {
  const match = /^git@([^:]+):(.+?)(?:\.git)?$/.exec(url) ?? /^https:\/\/([^/]+)\/(.+?)(?:\.git)?$/.exec(url);
  return match ? `https://${match[1]}/${match[2]}` : null;
}

export function sourceRepository(root = process.cwd()) {
  try {
    return normalizeRepository(execFileSync('git', ['remote', 'get-url', 'origin'], { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim());
  } catch { return null; }
}

/** The online registrations of one provider family, oldest first: the first binds and the rest
 *  are the duplicates the plan names beside the binding it did not take. Missing `created_at`
 *  reads as the oldest; the tie breaks on `id`. */
export function onlineRuntimes(runtimes, workspaceId, provider) {
  if (!provider) throw new Error('No required runtime provider in the catalog defaults');
  return runtimes
    .filter(runtime => runtime.workspace_id === workspaceId
      && (runtime.provider ?? 'dsh') === provider && runtime.status === 'online')
    .sort((a, b) => String(a.created_at ?? '').localeCompare(String(b.created_at ?? '')) || String(a.id).localeCompare(String(b.id)));
}

/** The provider-agnostic selector: the oldest online runtime of *a* provider family. A second
 *  registration of the same family is a duplicate, never a refusal — it is named by the plan and
 *  does not displace the binding, so a repeated sync keeps every role on the runtime it already
 *  held and a built-in re-registering beside a pinned profile cannot block a write. Missing
 *  `created_at` reads as the oldest; the tie breaks on `id`. Only zero online runtimes refuses.
 *  It runs once per distinct provider the catalog binds. */
export function selectRuntime(runtimes, workspaceId, provider) {
  const candidates = onlineRuntimes(runtimes, workspaceId, provider);
  if (!candidates.length) throw new Error(`No online ${provider} runtime in this workspace; the catalog requires at least one`);
  return candidates[0];
}

/** One selection per role, from the role's own provider: roles that share a provider share its
 *  runtime, and a role that pins a different provider gets the runtime of that family. */
export function selectRuntimes(runtimes, workspaceId, providers) {
  const selected = new Map();
  for (const provider of new Set(Object.values(providers)))
    selected.set(provider, selectRuntime(runtimes, workspaceId, provider));
  return Object.fromEntries(Object.entries(providers).map(([role, provider]) => [role, selected.get(provider)]));
}

/** The approval gate compares the comment author's user_id, so the owner set comes from the
 *  member list: the first owner by user_id is the primary report recipient. */
export function resolveOwners(members) {
  const owners = members
    .filter(member => member.role === 'owner' && (member.user_id ?? member.id))
    .map(member => ({ user_id: member.user_id ?? member.id, name: member.name ?? 'owner' }))
    .sort((a, b) => a.user_id.localeCompare(b.user_id));
  if (!owners.length) throw new Error('Workspace has no owner; the approval gate needs one');
  return owners;
}

export function bindingFor({ workspace, owners, runtimes, repository, versions, appUrl = process.env.MULTICA_APP_URL ?? DEFAULT_APP_URL }) {
  return {
    workspace_id: workspace.id,
    human_user_id: owners[0].user_id,
    owner_ids: owners.map(owner => owner.user_id),
    app_url: appUrl,
    versions,
    identity: { workspace_name: workspace.name ?? workspace.slug, workspace_slug: workspace.slug, human_name: owners[0].name },
    agent_runtimes: Object.fromEntries(ROLES.map(role => [role, runtimes[role].id])),
    repository,
  };
}

/** The two platform facts the floor check reads: the CLI that applies this catalog and every
 *  bound runtime's `metadata.cli_version`, which executes the runs it dispatches. Each role is
 *  named with its runtime, because a role may bind its own provider family. */
export function platformVersions(runtimes, runner = run) {
  // A read that fails leaves the fact unreadable, which the resolver refuses and names.
  let cli = null;
  try { cli = runner('', 'version')?.version ?? null; } catch { cli = null; }
  return { cli, runtimes: Object.fromEntries(Object.entries(runtimes).map(([role, runtime]) =>
    [role, { id: runtime.id, cli_version: runtime?.metadata?.cli_version ?? null }])) };
}

export function resolveWorkspace({ root = process.cwd(), runner = run, appUrl, repository = sourceRepository(root) } = {}) {
  const workspace = runner('', 'workspace', 'get');
  if (!workspace?.id || !workspace?.slug) throw new Error('Workspace identity unavailable; run inside the target workspace runtime');
  const members = unpack(runner(workspace.id, 'workspace', 'member', 'list'), 'members');
  const owners = resolveOwners(members);
  const online = unpack(runner(workspace.id, 'runtime', 'list'), 'runtimes');
  const runtimes = selectRuntimes(online, workspace.id, roleProviders(loadTemplate('default', root)));
  const versions = platformVersions(runtimes, runner);
  return { workspace, owners, runtimes, repository, versions, binding: bindingFor({ workspace, owners, runtimes, repository, versions, appUrl }) };
}
