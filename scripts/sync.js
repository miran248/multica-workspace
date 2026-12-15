/** One command: resolve this workspace live, apply the catalog by name, read back.
 *  Nothing is authored locally: a converged run leaves Git and the workspace untouched. */
import { parseArgs } from 'node:util';
import { ROOT } from './config.js';
import { entrypoint } from './cli.js';
import { run } from './platform.js';
import { resolveWorkspace } from './workspace.js';
import { deploy, sourceIdentity } from './deploy.js';
import { buildPlan } from './deployment.js';

const USAGE = `sync [--app-url URL] [--keep-unmanaged] [--dry-run]

Resolves workspace identity, owners, the bound runtime of each role (a role may pin its own
provider family; otherwise it binds the oldest online runtime of the catalog's required
provider), this checkout's origin and the issue-link base (--app-url or MULTICA_APP_URL,
default https://multica.ai), then reconciles the catalog by name. --dry-run prints the plan
without writing anything.`;

export function sync(options = {}) {
  const resolved = resolveWorkspace(options);
  if (!resolved.repository) throw new Error("No GitHub origin: the rendered prompt must carry this catalog's own URL. Add one with `git remote add origin <url>`.");
  const result = deploy(resolved.binding, true, { ...options });
  return { ...resolved, result };
}

/** The plan `--dry-run` prints and the readback reads: the resolved binding and the plan against
 *  live state, writing nothing. */
export function syncPlan({ root = ROOT, runner = run, appUrl, keepUnmanaged = false } = {}) {
  const resolved = resolveWorkspace({ root, runner, appUrl });
  if (!resolved.repository) throw new Error("No GitHub origin: the rendered prompt must carry this catalog's own URL. Add one with `git remote add origin <url>`.");
  const plan = buildPlan(resolved.binding, { root, runner, keepUnmanaged });
  return { resolved, plan };
}

function main(args = process.argv.slice(2)) {
  const parsed = parseArgs({ args, allowPositionals: true, options: {
    'app-url': { type: 'string' },
    'keep-unmanaged': { type: 'boolean', default: false },
    'dry-run': { type: 'boolean', default: false }, help: { type: 'boolean', short: 'h' },
  } });
  if (parsed.values.help) { console.log(USAGE); return; }
  if (parsed.positionals.length) throw new Error('sync takes no positional arguments');
  if (parsed.values['dry-run']) {
    const { resolved, plan } = syncPlan({ root: ROOT, runner: run, appUrl: parsed.values['app-url'], keepUnmanaged: parsed.values['keep-unmanaged'] });
    const { binding } = resolved;
    console.log(JSON.stringify({ workspace: binding.identity.workspace_slug, repository: resolved.repository,
      versions: binding.versions, ...plan, source: sourceIdentity(ROOT),
      status: plan.operations.length ? 'pending' : 'configured', verification: 'plan only; not applied' }, null, 2));
    return;
  }
  const resolved = resolveWorkspace({ root: ROOT, appUrl: parsed.values['app-url'] });
  if (!resolved.repository) throw new Error("No GitHub origin: the rendered prompt must carry this catalog's own URL. Add one with `git remote add origin <url>`.");
  const { binding } = resolved;
  const result = deploy(binding, true, { keepUnmanaged: parsed.values['keep-unmanaged'] });
  console.log(JSON.stringify({
    workspace: binding.identity.workspace_slug, repository: resolved.repository,
    platform: { floor: result.platform_floor, cli: binding.versions.cli, runtimes: binding.versions.runtimes },
    status: result.status, operations: result.operations, pruned: result.retired,
    sync_control: result.sync_control, migrations: result.migrations,
    source_revision: result.source.revision, verified_at: result.verified_at, journal: result.journal,
    next: result.sync_control === 'configured' ? 'Catalog converged; schedule and status remain operator state.' : 'Run `just schedule` to install the scheduled sync.',
  }, null, 2));
}

entrypoint(import.meta.url, main);
