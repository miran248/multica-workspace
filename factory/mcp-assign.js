#!/usr/bin/env node
/** factory/mcp-assign.js — human-lane assignment of declared workspace MCP servers to every actor.
 *  Run with a human/owner `multica` credential. Pure Node stdlib + the multica CLI.
 *  Discovers every workspace visible to `multica workspace list` by default, or only the workspace
 *  names/IDs passed as arguments. Resolves each declared server from factory/config.json
 *  (`mcp_servers`) by name against each workspace's live `workspace mcp list`; no workspace or
 *  server ID is hardcoded. Idempotent: adds missing assignments enabled, enables disabled ones,
 *  leaves enabled assignments alone, and a repeat run is a no-op. */
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = dirname(fileURLToPath(import.meta.url));
const CLI = process.env.MULTICA_CLI_PATH || 'multica';
const args = process.argv.slice(2);
let dryRun = false;
const selectors = [];
const usage = () => {
  console.log('usage: node factory/mcp-assign.js [--dry-run] [<workspace-name-or-id>]...\n\n' +
    'Human-lane (workspace owner/admin) recipe: assigns every declared workspace MCP server in\n' +
    'factory/config.json (`mcp_servers`) enabled to every actor in each selected workspace. With no\n' +
    'workspace arguments it selects every workspace visible to `multica workspace list`; otherwise\n' +
    'each argument matches a workspace name or ID. Run with a human `multica` credential.');
};
for (const arg of args) {
  if (arg === '--help' || arg === '-h') { usage(); process.exit(0); }
  else if (arg === '--dry-run') dryRun = true;
  else if (arg.startsWith('-')) { console.error(`unknown argument: ${arg}`); process.exit(2); }
  else selectors.push(arg);
}

const cfg = JSON.parse(readFileSync(join(ROOT, 'config.json'), 'utf8'));
const declaredMcp = cfg.mcp_servers ?? [];

function cli(argv, workspaceId) {
  const env = { ...process.env };
  if (workspaceId) env.MULTICA_WORKSPACE_ID = workspaceId;
  const out = execFileSync(CLI, [...argv, '--output', 'json'], {
    encoding: 'utf8', maxBuffer: 32 * 1024 * 1024, env,
  });
  return out.trim() ? JSON.parse(out) : {};
}
const mcpEntries = (assigned) => Array.isArray(assigned) ? assigned : assigned?.servers ?? assigned?.mcp_servers ?? [];
const mcpEntryFor = (entries, server, name) => entries.find(x =>
  x?.id === server.id || x?.server_id === server.id || x?.mcp_server_id === server.id ||
  x?.server?.id === server.id || x?.name === name || x?.server_name === name);

if (!declaredMcp.length) {
  console.log(JSON.stringify({ status: 'configured', mode: dryRun ? 'dry-run' : 'apply', operations: [], workspaces: [] }, null, 2));
  process.exit(0);
}

const allWorkspaces = cli(['workspace', 'list']);
let workspaces;
if (!selectors.length) {
  workspaces = allWorkspaces;
} else {
  const seen = new Set();
  workspaces = [];
  for (const selector of selectors) {
    const match = allWorkspaces.find(w => w.id === selector || w.name === selector || w.slug === selector);
    if (!match) throw new Error(`workspace not found: ${selector}`);
    if (seen.has(match.id)) continue;
    seen.add(match.id);
    workspaces.push(match);
  }
}
if (!workspaces.length) throw new Error('no workspaces selected; check `multica workspace list`');

// Preflight every selected workspace before any write, so a missing library entry or actor read
// error cannot leave a partially converged run behind.
const plan = [];
for (const ws of workspaces) {
  const library = cli(['workspace', 'mcp', 'list'], ws.id);
  const byName = new Map(library.map(s => [s.name, s]));
  for (const name of declaredMcp) {
    if (!byName.has(name)) {
      throw new Error(`workspace ${ws.name} (${ws.id}) MCP library has no ${name} entry; add it to the workspace library first (owner/admin human lane)`);
    }
  }
  const agents = cli(['agent', 'list'], ws.id);
  const actors = [];
  for (const agent of agents) {
    const entries = mcpEntries(cli(['agent', 'mcp', 'list', agent.id], ws.id));
    const assignments = [];
    for (const name of declaredMcp) {
      const server = byName.get(name);
      const entry = mcpEntryFor(entries, server, name);
      let action = 'unchanged';
      if (!entry) action = 'add';
      else if (entry.enabled === false || entry.disabled === true) action = 'enable';
      assignments.push({ name, serverId: server.id, action });
      if (action !== 'unchanged') plan.push({ ws, agent, name, serverId: server.id, action });
    }
    actors.push({ id: agent.id, name: agent.name, assignments });
  }
  // Read back each workspace's assignments after apply to prove convergence.
  plan.push({ ws, agents, actors });
}

const work = plan.filter(item => item.agent);
const report = plan.filter(item => item.actors);
const ops = [];
for (const item of work) {
  const label = `${item.ws.name}/${item.agent.name}: ${item.action} ${item.name}`;
  ops.push(label);
  console.log(`${dryRun ? 'plan ' : 'apply'}: ${label}`);
  if (!dryRun) {
    if (item.action === 'add') cli(['agent', 'mcp', 'add', item.agent.id, item.serverId], item.ws.id);
    else if (item.action === 'enable') cli(['agent', 'mcp', 'enable', item.agent.id, item.serverId], item.ws.id);
  }
}

if (!dryRun) {
  for (const wsReport of report) {
    const { ws, actors } = wsReport;
    const library = cli(['workspace', 'mcp', 'list'], ws.id);
    const byName = new Map(library.map(s => [s.name, s]));
    for (const actor of actors) {
      const entries = mcpEntries(cli(['agent', 'mcp', 'list', actor.id], ws.id));
      for (const name of declaredMcp) {
        const entry = mcpEntryFor(entries, byName.get(name), name);
        if (!entry || entry.enabled === false || entry.disabled === true) {
          throw new Error(`workspace ${ws.name} actor ${actor.name}: ${name} assignment did not converge enabled`);
        }
      }
    }
  }
}

const workspacesOut = report.map(({ ws, actors }) => ({
  id: ws.id,
  name: ws.name,
  actors: actors.map(actor => ({
    id: actor.id,
    name: actor.name,
    assignments: actor.assignments.map(a => ({ server: a.name, action: a.action })),
  })),
  operations: work.filter(item => item.ws.id === ws.id).map(item => `${item.agent.name}: ${item.action} ${item.name}`),
}));

console.log(JSON.stringify({
  status: ops.length ? (dryRun ? 'pending' : 'applied') : 'configured',
  mode: dryRun ? 'dry-run' : 'apply',
  operations: ops,
  workspaces: workspacesOut,
}, null, 2));
