#!/usr/bin/env node
/** factory/sync.js — provision the Change factory from factory/config.json.
 *  Pure Node stdlib + the multica CLI. Default mode is a dry-run plan; pass --apply to write.
 *  Idempotent: reads live state first and emits only the operations that differ. */
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync, unlinkSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { mcpEntries, mcpEntryFor } from './mcp.js';

const ROOT = dirname(fileURLToPath(import.meta.url));
const CLI = process.env.MULTICA_CLI_PATH || 'multica';
const args = process.argv.slice(2);
const APPLY = args.includes('--apply');
const RETIRE = args.includes('--retire');
const extraProjects = [];
for (let i = 0; i < args.length; i++) {
  if (args[i] === '--project' && args[i + 1]) { extraProjects.push(args[i + 1]); i++; }
  else if (args[i].startsWith('--project=')) extraProjects.push(args[i].slice('--project='.length));
  else if (args[i] === '--help' || args[i] === '-h') {
    console.log('usage: node factory/sync.js [--apply] [--retire] [--project <name>]...\n\nWithout --apply this prints the plan and writes nothing.\nProject bindings come only from --project and are preflighted before any write.\n--retire also rebinds every project on the old workflow to the Change workflow.\nIt archives the retired agents, deletes the retired autopilots, skills and labels, and deletes\nthe old workflow.');
    process.exit(0);
  } else if (args[i] !== '--apply' && args[i] !== '--retire') {
    console.error(`unknown argument: ${args[i]}`); process.exit(2);
  }
}

const cfg = JSON.parse(readFileSync(join(ROOT, 'config.json'), 'utf8'));
const read = rel => readFileSync(join(ROOT, rel), 'utf8');

// Model and effort travel together: an id a runtime does not list silently drops the pinned
// level, so every actor resolves both and an unsupported pair refuses offline before any write.
const EFFORTS = ['', 'off', 'minimal', 'low', 'medium', 'high', 'xhigh', 'max', 'ultra'];
// DeepSeek-family models expose three efforts plus the runtime default: low, high and max.
const DEEPSEEK_EFFORTS = ['low', 'high', 'max'];
const providerFor = (agent) => agent.provider ?? cfg.runtime_provider;
const modelFor = (agent) => agent.model ?? cfg.defaults?.models?.[providerFor(agent)] ?? '';
const thinkingFor = (agent) => agent.thinking_level ?? cfg.defaults?.thinking_level ?? '';
for (const a of cfg.agents) {
  const model = modelFor(a), level = thinkingFor(a);
  if (!EFFORTS.includes(level)) throw new Error(`${a.name}: invalid thinking_level "${level}"`);
  if (/deepseek/i.test(model) && level && !DEEPSEEK_EFFORTS.includes(level)) {
    throw new Error(`${a.name}: thinking_level "${level}" exceeds the DeepSeek-family cap (${DEEPSEEK_EFFORTS.join('|')})`);
  }
  const concurrency = a.max_concurrent_tasks;
  if (concurrency !== undefined && (!Number.isInteger(concurrency) || concurrency < 1 || concurrency > 50)) {
    throw new Error(`${a.name}: max_concurrent_tasks must be an integer 1-50`);
  }
}

function cli(argv, { json = true } = {}) {
  const full = json ? [...argv, '--output', 'json'] : argv;
  const out = execFileSync(CLI, full, { encoding: 'utf8', maxBuffer: 32 * 1024 * 1024, env: process.env });
  return json ? JSON.parse(out) : out;
}
const ops = [];
const log = (msg) => { ops.push(msg); console.log(`${APPLY ? 'apply' : 'plan '}: ${msg}`); };

function norm(s) { return (s ?? '').replace(/\r\n/g, '\n').trim(); }
function deleteSkill(s, label) {
  log(`${label} ${s.name}`);
  if (APPLY) {
    cli(['skill', 'delete', s.id, '--yes'], { json: false });
    live.skills = live.skills.filter(x => x.id !== s.id);
  }
}
function descriptionOf(s) {
  if (s.description) return s.description;
  const m = /^---\n[\s\S]*?^description:\s*(.+)$/m.exec(norm(read(s.content)));
  if (!m) throw new Error(`skill ${s.name}: no description and no frontmatter description.`);
  return m[1].trim().replace(/^["']|["']$/g, '');
}
function actorInstructions(a) {
  return `${norm(read('agents/_shared.md'))}\n\n${norm(read(a.instructions))}`;
}

// ---------- live state ----------
// `agent list` rows omit instructions, so read each agent's full details through `agent get`.
const liveAgents = cli(['agent', 'list']).map(a => ({ ...a, ...cli(['agent', 'get', a.id]) }));
const live = {
  agents: liveAgents,
  runtimes: cli(['runtime', 'list']),
  statuses: cli(['issue-status', 'list']),
  workflows: cli(['workflow', 'list']),
  skills: cli(['skill', 'list']),
  mcpLibrary: cli(['workspace', 'mcp', 'list']),
  projects: cli(['project', 'list']),
  autopilots: cli(['autopilot', 'list']).autopilots ?? [],
  user: cli(['user', 'profile', 'get']),
};
const agentByName = new Map(live.agents.map(a => [a.name, a]));
const statusByKey = new Map(live.statuses.map(s => [s.key, s]));
const projectByTitle = new Map(live.projects.map(p => [p.title, p]));
const runtimeFor = (provider) => {
  const r = live.runtimes
    .filter(x => x.provider === provider && x.status === 'online')
    .sort((a, b) => String(a.created_at).localeCompare(String(b.created_at)))[0];
  if (!r) throw new Error(`no online runtime for provider ${provider}.`);
  return r;
};
const usedProviders = [...new Set(cfg.agents.map(providerFor))];
const runtimes = Object.fromEntries(usedProviders.map(p => [p, runtimeFor(p)]));
const memberId = live.user.id;

// Workspace MCP servers are declared once for every actor. Resolve every declared server from
// the workspace library before any write: adding a missing library entry is an owner/admin
// (human lane) operation, so sync refuses and names that lane instead of attempting it.
const declaredMcp = cfg.mcp_servers ?? [];
const mcpByName = new Map(live.mcpLibrary.map(s => [s.name, s]));
for (const name of declaredMcp) {
  if (!mcpByName.has(name)) {
    throw new Error(`workspace MCP library has no ${name} entry. Adding one is a human lane (owner/admin) operation.`);
  }
}

// Assigning a workspace MCP server to an actor (`agent mcp add`/`enable`) is a human-lane operation
// the platform refuses to every agent seat (exit 3). Preflight existing declared actors before any
// write: a missing or disabled declared assignment refuses with the human-run recipe instead of
// aborting mid-apply. Actors created by this run start unassigned and are reported for that recipe.
const preexistingAgentNames = new Set(live.agents.map(a => a.name));
const mcpBlockers = [];
for (const a of cfg.agents) {
  if (!preexistingAgentNames.has(a.name)) continue;
  const cur = agentByName.get(a.name);
  const entries = mcpEntries(cli(['agent', 'mcp', 'list', cur.id]));
  for (const name of declaredMcp) {
    const entry = mcpEntryFor(entries, mcpByName.get(name), name);
    if (!entry) mcpBlockers.push(`${a.name}: ${name} missing`);
    else if (entry.enabled === false || entry.disabled === true) mcpBlockers.push(`${a.name}: ${name} disabled`);
  }
}
if (mcpBlockers.length) {
  throw new Error(`workspace MCP assignments need the human lane. Run 'just mcp-assign' with a workspace owner credential: ${mcpBlockers.join(', ')}.`);
}
const pendingMcpForNewActors = [];
for (const a of cfg.agents) {
  if (preexistingAgentNames.has(a.name)) continue;
  for (const name of declaredMcp) pendingMcpForNewActors.push(`${a.name}: ${name}`);
}

// Project bindings come only from --project. Resolve every one before any write so an
// --apply cannot leave a partial configuration behind.
const projects = [...new Set(extraProjects)];
const projectBindings = projects.map(name => {
  const project = projectByTitle.get(name);
  if (!project) throw new Error(`project not found: ${name}`);
  const effective = cli(['project', 'workflow', 'get', project.id]);
  const effectiveId = effective.id ?? effective.workflow_id ?? effective.workflow?.id;
  return { name, project, effectiveId };
});

// ---------- 1. statuses ----------
for (const col of cfg.columns.filter(c => !c.system)) {
  const cur = statusByKey.get(col.key);
  if (!cur) {
    log(`status create ${col.key} (${col.name})`);
    if (APPLY) {
      const created = cli(['issue-status', 'create', '--key', col.key, '--name', col.name,
        '--category', col.category, '--color', col.color, '--icon', col.icon]);
      statusByKey.set(col.key, created);
    }
    continue;
  }
  const diffs = [];
  if (cur.name !== col.name) diffs.push('name');
  if (col.color && cur.color !== col.color) diffs.push('color');
  if (col.icon && cur.icon !== col.icon) diffs.push('icon');
  if (diffs.length) {
    log(`status update ${col.key}: ${diffs.join(', ')}`);
    if (APPLY) {
      const a = ['issue-status', 'update', col.key, '--name', col.name];
      if (col.color) a.push('--color', col.color);
      if (col.icon) a.push('--icon', col.icon);
      cli(a);
    }
  }
}

// ---------- 2. agents ----------
for (const a of cfg.agents) {
  const desired = actorInstructions(a);
  const rt = runtimes[providerFor(a)];
  const model = modelFor(a);
  const level = thinkingFor(a);
  const concurrency = a.max_concurrent_tasks;
  const cur = agentByName.get(a.name);
  if (!cur) {
    log(`agent create ${a.name} (${rt.provider}, model ${model || 'default'}, thinking ${level || 'default'}${concurrency ? `, concurrency ${concurrency}` : ''})`);
    if (APPLY) {
      const create = ['agent', 'create', '--name', a.name, '--description', a.description,
        '--instructions', desired, '--runtime-id', rt.id,
        '--permission-mode', 'public_to', '--public-to-workspace',
        '--model', model, '--thinking-level', level];
      if (concurrency) create.push('--max-concurrent-tasks', String(concurrency));
      const created = cli(create);
      agentByName.set(a.name, { ...created, instructions: desired, runtime_id: rt.id, model, thinking_level: level, max_concurrent_tasks: concurrency });
    }
    continue;
  }
  const diffs = [];
  if (norm(cur.instructions) !== desired) diffs.push('instructions');
  if ((cur.description ?? '') !== a.description) diffs.push('description');
  if (cur.runtime_id !== rt.id) diffs.push('runtime');
  if ((cur.model ?? '') !== model) diffs.push(`model ${cur.model || 'default'} -> ${model || 'default'}`);
  if ((cur.thinking_level ?? '') !== level) diffs.push(`thinking_level ${cur.thinking_level || 'default'} -> ${level || 'default'}`);
  if (concurrency !== undefined && (cur.max_concurrent_tasks ?? null) !== concurrency) diffs.push(`max_concurrent_tasks ${cur.max_concurrent_tasks ?? 'default'} -> ${concurrency}`);
  // Invocation permission is create-time only: `agent update --permission-mode` is owner-only
  // (exit 3 for every agent runtime), so sync never tries to change it on an existing agent.
  if (diffs.length) {
    log(`agent update ${a.name}: ${diffs.join(', ')}`);
    if (APPLY) {
      const u = ['agent', 'update', cur.id, '--instructions', desired, '--description', a.description,
        '--runtime-id', rt.id, '--model', model, '--thinking-level', level];
      if (concurrency) u.push('--max-concurrent-tasks', String(concurrency));
      cli(u);
      cur.instructions = desired; cur.description = a.description; cur.runtime_id = rt.id;
      cur.model = model; cur.thinking_level = level; cur.max_concurrent_tasks = concurrency;
    }
  }
}

// ---------- 2b. workspace MCP assignments (human lane) ----------
// Sync never calls `agent mcp add`/`enable`: the preflight above refused before any write when an
// existing declared actor is missing a declared assignment or has it disabled. Newly created
// actors start unassigned and are reported in plan/apply output for `just mcp-assign`
// (factory/mcp-assign.js) to assign.

// ---------- 3. skills + assignment ----------
const skillIds = new Map(live.skills.map(s => [s.name, s.id]));
for (const s of cfg.skills) {
  const desired = norm(read(s.content));
  const description = descriptionOf(s);
  const cur = live.skills.find(x => x.name === s.name);
  if (!cur) {
    log(`skill create ${s.name}`);
    if (APPLY) {
      const created = cli(['skill', 'create', '--name', s.name, '--description', description,
        '--content-file', resolve(ROOT, s.content)]);
      skillIds.set(s.name, created.id);
      live.skills.push({ ...created, name: s.name });
    }
  } else {
    const full = cli(['skill', 'get', cur.id, '--with-content']);
    if (norm(full.content) !== desired || (full.description ?? '') !== description) {
      log(`skill update ${s.name}`);
      if (APPLY) cli(['skill', 'update', cur.id, '--base-revision', String(full.revision),
        '--content-file', resolve(ROOT, s.content), '--description', description]);
    }
  }
}

// Undeclared workspace skills converge away: only the skills declared in the catalogue remain.
const declaredSkillNames = new Set(cfg.skills.map(s => s.name));
const retireSkillNames = new Set(RETIRE ? (cfg.retire?.skills ?? []) : []);
for (const s of live.skills.filter(x => !declaredSkillNames.has(x.name) && !retireSkillNames.has(x.name))) {
  deleteSkill(s, 'skill delete');
}

// Assignments converge per actor: each declared actor's skill set replaces stale assignments.
for (const a of cfg.agents) {
  const desired = cfg.skills.filter(s => (s.agents ?? []).includes(a.name)).map(s => s.name).sort();
  let cur = agentByName.get(a.name);
  if (APPLY && !cur?.id) cur = cli(['agent', 'list']).find(x => x.name === a.name);
  if (!cur?.id) {
    if (desired.length) log(`skill set ${a.name}: (after create) ${desired.join(',')}`);
    continue;
  }
  const assigned = cli(['agent', 'skills', 'list', cur.id]);
  const liveNames = (Array.isArray(assigned) ? assigned : []).map(x => x.name).filter(Boolean).sort();
  if (JSON.stringify(liveNames) === JSON.stringify(desired)) continue;
  log(`skill set ${a.name}: ${liveNames.join(',') || '(none)'} -> ${desired.join(',') || '(none)'}`);
  if (APPLY) {
    const ids = desired.map(n => skillIds.get(n));
    if (ids.some(id => !id)) throw new Error(`${a.name}: unresolved skill id for ${desired.filter(n => !skillIds.get(n)).join(', ')}`);
    cli(['agent', 'skills', 'set', cur.id, '--skill-ids', ids.join(',')]);
  }
}

// ---------- 4. workflow + handoffs ----------
const wfName = cfg.workflow.name;
let workflow = live.workflows.find(w => w.name === wfName);
let wfSteps = new Map();
const loadWorkflow = () => {
  if (!workflow) return;
  const full = cli(['workflow', 'get', workflow.id]);
  workflow = full;
  wfSteps = new Map((full.steps ?? []).map(s => [s.status_key, s]));
};
const desiredKeys = cfg.columns.map(c => c.key);
const stepsFile = join(ROOT, '.workflow-steps.json');
const writeStepsFile = (steps) => writeFileSync(stepsFile, JSON.stringify(steps, null, 2));
const writeStepsFor = (keys) => writeStepsFile(keys.map(k => ({ status_key: k })));
const writeSteps = () => writeStepsFor(desiredKeys);

if (!workflow) {
  log(`workflow create ${wfName} (${desiredKeys.length} steps)`);
  if (APPLY) {
    writeSteps();
    const created = cli(['workflow', 'create', '--name', wfName, '--description', cfg.workflow.description, '--steps-file', stepsFile]);
    workflow = created;
    loadWorkflow();
  }
} else {
  loadWorkflow();
  const liveKeys = (workflow.steps ?? []).map(s => s.status_key);
  const stepsDiffer = JSON.stringify(liveKeys) !== JSON.stringify(desiredKeys);
  const descDiffer = (workflow.description ?? '') !== cfg.workflow.description;
  if (stepsDiffer || descDiffer) {
    const what = [stepsDiffer ? `steps ${liveKeys.join(',')} -> ${desiredKeys.join(',')}` : null, descDiffer ? 'description' : null].filter(Boolean).join('; ');
    log(`workflow update ${wfName}: ${what}`);
    if (APPLY) {
      const a = ['workflow', 'update', workflow.id];
      if (stepsDiffer) { writeSteps(); a.push('--steps-file', stepsFile); }
      if (descDiffer) a.push('--description', cfg.workflow.description);
      cli(a); loadWorkflow();
    }
  }
}

for (const col of cfg.columns) {
  if (col.system) continue;
  const step = wfSteps.get(col.key);
  const instructions = norm(read(col.instructions));
  const isAgent = Boolean(col.actor);
  let agent = isAgent ? agentByName.get(col.actor) : null;
  if (isAgent && APPLY && !agent?.id) agent = cli(['agent', 'list']).find(x => x.name === col.actor);
  const wantHandlerType = isAgent ? 'agent' : 'member';
  const wantHandlerId = isAgent ? agent?.id : memberId;
  let same = false;
  if (step && wantHandlerId) {
    const h = step.handler ?? {};
    same = h.type === wantHandlerType && h.id === wantHandlerId &&
      norm(step.instructions) === instructions &&
      (isAgent ? Boolean(step.route_by_instructions) : true) &&
      (col.next ? step.next_status_key === col.next : true);
  }
  if (same) continue;
  log(`workflow handoff ${col.key} -> ${isAgent ? `agent ${col.actor}` : `member ${live.user.name}`}${isAgent ? ' (route by instructions)' : col.next ? ` (next ${col.next})` : ''}`);
  if (APPLY && workflow) {
    const a = ['workflow', 'handoff', 'set', workflow.id, col.key,
      '--handler', isAgent ? col.actor : memberId,
      '--instructions-file', resolve(ROOT, col.instructions)];
    if (isAgent) a.push('--route-by-instructions');
    else if (col.next) a.push('--next', col.next);
    cli(a);
  }
}
// Keep Change statuses out of the workspace Default workflow by removing its leftover Change
// columns. Default still accepts every workspace status by platform contract; only its stale
// board steps are cleaned up.
const defaultWorkflow = live.workflows.find(w => w.is_default || w.name === 'Default');
if (defaultWorkflow) {
  const full = cli(['workflow', 'get', defaultWorkflow.id]);
  const changeKeys = new Set(cfg.columns.filter(c => !c.system).map(c => c.key));
  const liveKeys = (full.steps ?? []).map(s => s.status_key);
  // Keep the full step objects so configured handlers, instructions and routes on kept columns survive.
  const keptSteps = (full.steps ?? []).filter(s => !changeKeys.has(s.status_key));
  const keptKeys = keptSteps.map(s => s.status_key);
  if (keptSteps.length !== liveKeys.length) {
    log(`workflow update ${full.name ?? 'Default'}: steps ${liveKeys.join(',')} -> ${keptKeys.join(',')}`);
    if (APPLY) {
      writeStepsFile(keptSteps);
      cli(['workflow', 'update', full.id, '--steps-file', stepsFile]);
    }
  }
}

if (APPLY) {
  try { unlinkSync(stepsFile); } catch {}
  if (workflow) loadWorkflow();
}

// ---------- 5. project workflow assignment ----------
for (const { name, project, effectiveId } of projectBindings) {
  const targetId = workflow?.id;
  if (targetId && effectiveId === targetId) continue;
  log(`project workflow set ${name} -> ${wfName}`);
  if (APPLY) cli(['project', 'workflow', 'set', project.id, wfName]);
}

// ---------- 6. autopilots ----------
const agentColumns = cfg.columns.filter(c => c.actor).map(c => c.key);
const idlingColumns = cfg.columns.filter(c => !c.terminal && !c.actor).map(c => c.key);
const terminalColumns = cfg.columns.filter(c => c.terminal).map(c => c.key);
for (const spec of cfg.autopilots ?? []) {
  const prompt = norm(read(spec.prompt))
    .replaceAll('{{agent_columns}}', agentColumns.join(', '))
    .replaceAll('{{idling_columns}}', idlingColumns.join(', '))
    .replaceAll('{{terminal_columns}}', terminalColumns.join(', '));
  const agent = agentByName.get(spec.agent);
  const wantMode = spec.mode ?? 'run_only';
  let ap = live.autopilots.find(x => x.title === spec.title);
  if (!ap) {
    log(`autopilot create ${spec.title} (agent ${spec.agent}, cron ${spec.cron})`);
    if (APPLY) {
      const created = cli(['autopilot', 'create', '--title', spec.title, '--description', prompt,
        '--mode', wantMode, '--agent', spec.agent]);
      ap = created.autopilot ?? created;
      live.autopilots.push(ap);
    }
  } else {
    const full = cli(['autopilot', 'get', ap.id]);
    const cur = full.autopilot ?? full;
    const diffs = [];
    if (norm(cur.description) !== prompt) diffs.push('prompt');
    const wantAgentId = agent?.id ?? null;
    if (wantAgentId && cur.assignee_id !== wantAgentId) diffs.push('agent');
    if ((cur.execution_mode ?? '') !== wantMode) diffs.push(`mode ${cur.execution_mode || 'default'} -> ${wantMode}`);
    // Enabled/disabled status is owned by the workspace, never reconciled from the declaration.
    if (diffs.length) {
      log(`autopilot update ${spec.title}: ${diffs.join(', ')}`);
      if (APPLY) {
        const u = ['autopilot', 'update', ap.id, '--description', prompt, '--agent', spec.agent,
          '--mode', wantMode];
        cli(u);
      }
    }
  }
  if (ap?.id || APPLY) {
    const id = ap?.id ?? live.autopilots.find(x => x.title === spec.title)?.id;
    if (id) {
      const triggers = (cli(['autopilot', 'trigger-list', id]).triggers) ?? [];
      const schedules = triggers.filter(t => t.kind === 'schedule');
      const keep = schedules[0];
      if (!keep) {
        log(`autopilot trigger add ${spec.title}: schedule "${spec.cron}" ${spec.timezone}`);
        if (APPLY) cli(['autopilot', 'trigger-add', id, '--kind', 'schedule', '--cron', spec.cron, '--timezone', spec.timezone, '--label', spec.title]);
      } else if (keep.cron_expression !== spec.cron || keep.timezone !== spec.timezone || keep.enabled === false) {
        log(`autopilot trigger update ${spec.title}: ${keep.cron_expression} ${keep.timezone ?? ''} -> ${spec.cron} ${spec.timezone}`);
        if (APPLY) cli(['autopilot', 'trigger-update', id, keep.id, '--cron', spec.cron, '--timezone', spec.timezone, '--enabled']);
      }
      for (const extra of schedules.slice(1)) {
        log(`autopilot trigger delete ${spec.title}: duplicate schedule ${extra.cron_expression} (${extra.id})`);
        if (APPLY) cli(['autopilot', 'trigger-delete', id, extra.id]);
      }
    }
  }
}

// ---------- 7. retirement (explicit; run after the drill) ----------
if (RETIRE) {
  const r = cfg.retire ?? {};
  const oldWorkflow = live.workflows.find(w => w.name === r.workflow);
  const oldWorkflowId = oldWorkflow?.id;
  const mapArgs = Object.entries(r.project_status_map ?? {}).flatMap(([from, to]) => ['--map', `${from}=${to}`]);
  // Rebind every project still on the old workflow to Change; then delete the old workflow.
  // Archived projects still hold the old workflow and block its deletion, so retirement reads them too.
  for (const p of [...live.projects, ...cli(['project', 'list', '--archived'])]) {
    const eff = cli(['project', 'workflow', 'get', p.id]);
    const effId = eff.id ?? eff.workflow_id ?? eff.workflow?.id;
    if (!oldWorkflowId || effId !== oldWorkflowId) continue;
    log(`retire project ${p.title}: ${r.workflow} -> ${wfName}`);
    if (APPLY) cli(['project', 'workflow', 'set', p.id, wfName, ...mapArgs]);
  }
  if (oldWorkflowId) {
    log(`retire workflow delete ${r.workflow}`);
    if (APPLY) cli(['workflow', 'delete', oldWorkflowId]);
  }
  for (const name of r.agents ?? []) {
    const a = live.agents.find(x => x.name === name);
    if (!a || a.archived_at) continue;
    log(`retire agent archive ${name}`);
    if (APPLY) cli(['agent', 'archive', a.id]);
  }
  for (const title of r.autopilots ?? []) {
    for (const ap of live.autopilots.filter(x => x.title === title)) {
      log(`retire autopilot delete ${title}`);
      if (APPLY) cli(['autopilot', 'delete', ap.id], { json: false });
    }
  }
  for (const name of r.skills ?? []) {
    // A retired legacy skill name that the current declaration also declares is converged instead
    // of deleted. Legacy `epic` is undeclared and deleted; `integration-parent` is the declared factory-local skill.
    if (declaredSkillNames.has(name)) continue;
    for (const s of live.skills.filter(x => x.name === name)) {
      deleteSkill(s, 'retire skill delete');
    }
  }
  if ((r.labels ?? []).length) {
    const labels = cli(['label', 'list']);
    for (const name of r.labels) {
      for (const l of labels.filter(x => x.name === name)) {
        log(`retire label delete ${name}`);
        if (APPLY) cli(['label', 'delete', l.id]);
      }
    }
  }
}

console.log(JSON.stringify({
  status: ops.length ? (APPLY ? 'applied' : 'pending') : 'configured',
  mode: APPLY ? 'apply' : 'dry-run',
  operations: ops,
  workflow: wfName,
  projects,
  runtimes: Object.fromEntries(Object.entries(runtimes).map(([p, r]) => [p, { id: r.id, name: r.name }])),
  member: { id: memberId, name: live.user.name },
  ...(pendingMcpForNewActors.length ? {
    humanLane: { recipe: 'just mcp-assign', pendingMCPAssignments: pendingMcpForNewActors },
  } : {}),
}, null, 2));
