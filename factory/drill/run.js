#!/usr/bin/env node
/** factory/drill/run.js — replay a drill manifest through the Change workflow and measure it.
 *
 *  Dry run (default): prints the replay tasks and their archived baseline; writes nothing.
 *    node factory/drill/run.js --manifest .local/drill/manifest.json --project <name>
 *
 *  Apply (Phase A, one project/repo): creates one ticket per task in the `triage` column of the
 *  given project, polls until each reaches a terminal column (or the timeout), collects the same
 *  metrics as the baseline and writes the comparison.
 *    node factory/drill/run.js --manifest .local/drill/manifest.json --project <name> --apply
 *
 *  Phase B (each benchmark instance has its own repo/base commit): pass --project-prefix. The
 *  driver creates one private seed repository per task at its base commit, a project on the
 *  Change workflow bound to that repo, and the replay ticket there.
 *    node factory/drill/run.js --manifest .local/drill/manifest.json --project-prefix drill-b --apply
 *
 *  Options:
 *    --no-wait       create the targets/tickets and exit without polling
 *    --once          poll/collect once, apply scripted-human acts, and exit (for resumed checks)
 *    --patch-dir <d> save each merged PR diff as <instance-id>.patch when a task finishes
 *    --owner <login> GitHub owner for Phase B seed repositories (default: gh api user)
 *
 *  When a ticket enters a `human_*` column the driver applies the fixed scripted-human policy:
 *  it never runs host commands, never handles secrets or owner/admin operations, and never
 *  approves a merge. Each scripted act is recorded in the result's scripted_human list and
 *  counted in human_touches beside the timeline's human-column entries. */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = dirname(fileURLToPath(import.meta.url));
const REPO = resolve(ROOT, '../..');
const CLI = process.env.MULTICA_CLI_PATH || 'multica';

const args = process.argv.slice(2);
let manifestPath = resolve(REPO, '.local/drill/manifest.json');
let outPath = resolve(REPO, '.local/drill/results.json');
let projectName = null, projectPrefix = null, ownerArg = null, workflowName = 'Change';
let patchDir = null;
let apply = false, noWait = false, once = false;
let pollSeconds = 15, timeoutMinutes = 180;
for (let i = 0; i < args.length; i++) {
  const a = args[i];
  if (a === '--manifest' && args[i + 1]) manifestPath = args[++i];
  else if (a.startsWith('--manifest=')) manifestPath = a.slice('--manifest='.length);
  else if (a === '--out' && args[i + 1]) outPath = args[++i];
  else if (a.startsWith('--out=')) outPath = a.slice('--out='.length);
  else if (a === '--project' && args[i + 1]) projectName = args[++i];
  else if (a.startsWith('--project=')) projectName = a.slice('--project='.length);
  else if (a === '--project-prefix' && args[i + 1]) projectPrefix = args[++i];
  else if (a.startsWith('--project-prefix=')) projectPrefix = a.slice('--project-prefix='.length);
  else if (a === '--owner' && args[i + 1]) ownerArg = args[++i];
  else if (a.startsWith('--owner=')) ownerArg = a.slice('--owner='.length);
  else if (a === '--workflow' && args[i + 1]) workflowName = args[++i];
  else if (a.startsWith('--workflow=')) workflowName = a.slice('--workflow='.length);
  else if (a === '--patch-dir' && args[i + 1]) patchDir = args[++i];
  else if (a.startsWith('--patch-dir=')) patchDir = a.slice('--patch-dir='.length);
  else if (a === '--poll' && args[i + 1]) pollSeconds = Number(args[++i]);
  else if (a.startsWith('--poll=')) pollSeconds = Number(a.slice('--poll='.length));
  else if (a === '--timeout' && args[i + 1]) timeoutMinutes = Number(args[++i]);
  else if (a.startsWith('--timeout=')) timeoutMinutes = Number(a.slice('--timeout='.length));
  else if (a === '--apply') apply = true;
  else if (a === '--no-wait') noWait = true;
  else if (a === '--once') once = true;
  else if (a === '--help' || a === '-h') {
    console.log('usage: node factory/drill/run.js --manifest <path> [--project <name> | --project-prefix <p>] [--apply] [--no-wait] [--once] [--patch-dir <dir>] [--poll 15] [--timeout 180] [--out <path>]');
    process.exit(0);
  } else { console.error(`unknown argument: ${a}`); process.exit(2); }
}

function cli(argv) {
  const outText = execFileSync(CLI, [...argv, '--output', 'json'], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  return JSON.parse(outText);
}
function tryCli(argv, fallback) {
  try { return cli(argv); } catch { return fallback; }
}
function gh(argv) {
  return execFileSync('gh', argv, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 }).trim();
}
function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }
function secondsBetween(a, b) {
  const start = Date.parse(a), end = Date.parse(b);
  return Number.isFinite(start) && Number.isFinite(end) ? Math.max(0, Math.round((end - start) / 1000)) : null;
}
function section(body, heading) {
  const re = new RegExp(`^##\\s+${heading}\\s*$`, 'mi');
  const m = re.exec(body ?? '');
  if (!m) return '';
  const rest = body.slice(m.index + m[0].length);
  const next = rest.search(/^##\s+/m);
  return (next === -1 ? rest : rest.slice(0, next)).trim();
}
function listIssues(projectId) {
  const res = cli(['issue', 'list', '--project', projectId, '--include-closed', '--limit', '100']);
  return Array.isArray(res) ? res : res.issues ?? [];
}
function metricsFor(issue, scriptedActions = []) {
  const id = issue.id;
  const timeline = tryCli(['issue', 'timeline', id], []) ?? [];
  const events = Array.isArray(timeline) ? timeline : timeline.events ?? [];
  const runs = tryCli(['issue', 'runs', id], []) ?? [];
  const usage = tryCli(['issue', 'usage', id], {}) ?? {};
  const prs = tryCli(['issue', 'pull-requests', id], {}) ?? {};
  const humanEntries = events.filter(e => e.action === 'status_changed' && /^human_/.test(e.details?.to ?? ''))
    .map(e => e.details.to);
  const timelineTouches = events.filter(e => {
    if (e.action === 'created') return false;
    if (e.actor_type === 'member') return true;
    if (e.action === 'status_changed' && /^human_/.test(e.details?.to ?? '')) return true;
    return false;
  }).length;
  // Scripted-human acts are recoverable from the timeline too, so a fresh checkout that lost
  // .local state still counts them: agent status moves out of a human column, and the stand-in's
  // explicit spec replies.
  const scriptedFromTimeline = events.filter(e =>
    (e.action === 'status_changed' && e.actor_type === 'agent' && /^human_/.test(e.details?.from ?? '')) ||
    (e.type === 'comment' && /Scripted human stand-in/.test(e.content ?? ''))
  ).length;
  const scriptedTouches = Math.max(scriptedActions.length, scriptedFromTimeline);
  return {
    status: issue.status,
    cycle_seconds: secondsBetween(issue.created_at, issue.updated_at),
    runs: Array.isArray(runs) ? runs.length : (runs.tasks ?? []).length ?? null,
    human_touches: timelineTouches + scriptedTouches,
    human_touches_timeline: timelineTouches,
    scripted_human_touches: scriptedTouches,
    scripted_human: scriptedActions,
    human_columns: [...new Set(humanEntries)].sort(),
    comments: events.filter(e => e.type === 'comment').length,
    input_tokens: usage.total_input_tokens ?? null,
    output_tokens: usage.total_output_tokens ?? null,
    cache_read_tokens: usage.total_cache_read_tokens ?? null,
    cost_usd_ticks: usage.cost_usd_ticks ?? null,
    resolved: null,
    pull_requests: (prs.pull_requests ?? []).map(p => ({ number: p.number, state: p.state, merged_at: p.merged_at ?? null, url: p.html_url ?? p.url ?? null })),
  };
}
const delta = (before, after) => (before == null || after == null) ? null : after - before;

/** Phase B seed repo: private repo under the run's GitHub owner, seeded at the task base commit. */
function seedRepo(fullName, task) {
  const url = `https://github.com/${fullName}.git`;
  let hasMain = '';
  try { hasMain = execFileSync('git', ['ls-remote', '--heads', url, 'main'], { encoding: 'utf8' }).trim(); } catch {}
  if (hasMain) return url;
  const tmp = mkdtempSync(join(tmpdir(), 'drill-seed-'));
  try {
    const tgz = join(tmp, 'src.tar.gz');
    execFileSync('curl', ['-sSL', '--max-time', '300', '-o', tgz,
      `https://codeload.github.com/${task.repo}/tar.gz/${task.base_commit}`], { stdio: 'pipe' });
    const extract = join(tmp, 'src');
    mkdirSync(extract);
    execFileSync('tar', ['-xzf', tgz, '-C', extract, '--strip-components=1']);
    execFileSync('git', ['init', '-q', '-b', 'main'], { cwd: extract });
    execFileSync('git', ['add', '-A'], { cwd: extract });
    execFileSync('git', ['commit', '-q', '-m', `seed: ${task.id} at ${task.base_commit}`], { cwd: extract });
    execFileSync('git', ['push', '-q', '-u', url, 'main'], { cwd: extract });
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
  return url;
}
function projectTitleFor(index) {
  if (!projectPrefix) return projectName;
  return `${projectPrefix}${String(index + 1).padStart(2, '0')}`;
}
function ensurePhaseBTarget(task, index) {
  const title = projectTitleFor(index);
  const owner = ownerArg || gh(['api', 'user', '--jq', '.login']);
  const fullName = `${owner}/${title}`;
  let exists = true;
  try { gh(['repo', 'view', fullName, '--json', 'name']); } catch { exists = false; }
  if (!exists) {
    console.log(`creating private seed repo ${fullName}`);
    gh(['repo', 'create', fullName, '--private', '--description',
      `Throwaway replay target for the Change factory drill (Phase B ${task.id})`]);
  }
  const repoUrl = seedRepo(fullName, task);
  const project = tryCli(['project', 'list'], []).find(p => p.title === title);
  if (project) return { title, full_name: fullName, repo_url: repoUrl, project_id: project.id };
  console.log(`creating project ${title} on workflow ${workflowName}`);
  const created = cli(['project', 'create', '--title', title,
    '--description', 'Throwaway replay target for the Change factory drill (Phase B)',
    '--repo', repoUrl, '--workflow', workflowName]);
  return { title, full_name: fullName, repo_url: repoUrl, project_id: created.id };
}
function findTicketFor(projectId, task) {
  const issues = listIssues(projectId);
  return issues.find(i => String(i.title ?? '').includes(String(task.id))) ?? null;
}

const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
if (!manifest.tasks?.length) { console.error('manifest carries no tasks'); process.exit(1); }

if (!apply) {
  console.log(`phase ${manifest.phase}: ${manifest.tasks.length} replay task(s), dry run — nothing created`);
  for (const t of manifest.tasks) {
    const b = t.baseline;
    console.log(`  ${t.id} ${t.title.slice(0, 70)}${b ? `  [baseline: ${b.runs} runs, ${b.human_touches} human, ${b.cycle_seconds}s]` : ''}`);
  }
  if (!projectName && !projectPrefix) console.error('next: pass --project <name> (Phase A) or --project-prefix <prefix> (Phase B) with --apply');
  process.exit(0);
}
if (!projectName && !projectPrefix) { console.error('--project <name> or --project-prefix <prefix> is required with --apply'); process.exit(2); }

let results = {
  manifest: manifestPath,
  phase: manifest.phase,
  started_at: new Date().toISOString(),
  policy: manifest.policy,
  results: [],
};
try {
  const prior = JSON.parse(readFileSync(outPath, 'utf8'));
  if (prior.manifest === manifestPath && prior.results?.length) results = prior;
} catch {}
const byTask = new Map(results.results.map(r => [r.task_id, r]));

function save() {
  mkdirSync(dirname(outPath), { recursive: true });
  writeFileSync(outPath, JSON.stringify(results, null, 2) + '\n');
}

// Rebuild missing records from live state (a fresh checkout has no .local state).
{
  const projects = tryCli(['project', 'list'], []);
  for (const [index, task] of manifest.tasks.entries()) {
    if (byTask.has(task.id)) continue;
    const title = projectTitleFor(index);
    const project = projects.find(p => p.title === title);
    if (!project) continue;
    const issue = findTicketFor(project.id, task);
    if (!issue) continue;
    const owner = projectPrefix ? (ownerArg || gh(['api', 'user', '--jq', '.login'])) : null;
    const rec = {
      task_id: task.id,
      title: issue.title ?? task.title ?? task.id,
      issue_id: issue.id,
      identifier: issue.identifier,
      project: { title, project_id: project.id, ...(owner ? { repo_full_name: `${owner}/${title}` } : {}) },
      repo: task.repo ?? null,
      base_commit: task.base_commit ?? null,
      baseline: task.baseline ?? null,
      status: issue.status,
      scripted_human: [],
    };
    results.results.push(rec);
    byTask.set(task.id, rec);
    console.log(`discovered ${issue.identifier ?? issue.id} for ${task.id}`);
  }
}

if (results.results.length < manifest.tasks.length) {
  for (const [index, task] of manifest.tasks.entries()) {
    if (byTask.has(task.id)) continue;
    const target = projectPrefix ? ensurePhaseBTarget(task, index) : null;
    const projectId = target ? target.project_id : cli(['project', 'list']).find(p => p.title === projectName)?.id;
    if (!projectId) { console.error(`project not found: ${projectName}`); process.exit(1); }
    const body = [
      '## Request', task.request.trim(),
      task.non_goals ? `## Non-goals\n${task.non_goals.trim()}` : null,
      `## Drill\nReplay of archived source ${task.id}. Treat this ticket as an ordinary change request; do not fetch benchmark solutions or held-out tests.`,
    ].filter(Boolean).join('\n\n') + '\n';
    const tmpDir = resolve(REPO, '.local/drill/tickets');
    mkdirSync(tmpDir, { recursive: true });
    const file = resolve(tmpDir, `${String(task.id).replace(/[^A-Za-z0-9_-]/g, '_')}.md`);
    writeFileSync(file, body);
    const created = cli(['issue', 'create', '--title', `Replay: ${task.id} ${task.title}`.slice(0, 180),
      '--description-file', file, '--project', projectId, '--status', 'triage']);
    const rec = {
      task_id: task.id,
      title: task.title,
      issue_id: created.id,
      identifier: created.identifier,
      project: target ? { title: target.title, project_id: target.project_id, repo_full_name: target.full_name } : { title: projectName, project_id: projectId },
      repo: task.repo ?? null,
      base_commit: task.base_commit ?? null,
      baseline: task.baseline ?? null,
      status: 'triage',
      scripted_human: [],
    };
    results.results.push(rec);
    byTask.set(task.id, rec);
    console.log(`created ${created.identifier ?? created.id} for ${task.id}`);
  }
  save();
}
if (noWait) {
  console.log(`wrote ${outPath} (${results.results.length} ticket(s); not waiting)`);
  process.exit(0);
}

const agents = cli(['agent', 'list']);
const specAgentId = agents.find(a => a.name === 'spec')?.id ?? null;
const humanDir = resolve(REPO, '.local/drill/human');
mkdirSync(humanDir, { recursive: true });

function recordAction(rec, action) {
  rec.scripted_human ??= [];
  rec.scripted_human.push({ at: new Date().toISOString(), ...action });
  console.log(`scripted human on ${rec.identifier}: ${action.action}${action.to ? ` -> ${action.to}` : ''}`);
}
function appendHumanEvidence(issue, text) {
  const body = `${(issue.description ?? '').trimEnd()}\n\n## Human evidence\n\n${text}\n`;
  const file = resolve(humanDir, `${issue.id}-evidence.md`);
  writeFileSync(file, body);
  cli(['issue', 'update', issue.id, '--description-file', file,
    '--description-base-revision', String(issue.revision ?? 0)]);
}
function handleHumanAction(rec, issue) {
  const body = issue.description ?? '';
  if (issue.status === 'human_triage') {
    const request = section(body, 'Human request');
    const returnKey = /return:\s*([a-z_]+)/i.exec(request)?.[1];
    if (request && returnKey) {
      const nonRead = /(secret|token|credential|password|owner|admin|provision|restart|deploy|apply|delete|remove|write|create|grant|revoke|install|migrate|scale|update)/i;
      const readOnly = /(read|inspect|show|list|cat|\bls\b|status|check|describe|dump|print|grep|find|verify|query)/i.test(request) && !nonRead.test(request);
      if (readOnly) {
        appendHumanEvidence(issue, 'Scripted human stand-in: read-only request acknowledged; no host command executed.');
        cli(['issue', 'status', issue.id, returnKey]);
        recordAction(rec, { from: 'human_triage', to: returnKey, action: 'human_request_evidence', read_only: true });
      } else {
        rec.needs_human = 'human_request_requires_human';
        console.log(`stopped ${rec.identifier}: human request needs a real human`);
      }
      return;
    }
    if (/implement:\s*human/i.test(body)) {
      rec.needs_human = 'human_implement_requested';
      console.log(`stopped ${rec.identifier}: fields request a human implementer`);
      return;
    }
    cli(['issue', 'status', issue.id, 'implement']);
    recordAction(rec, { from: 'human_triage', to: 'implement', action: 'continue' });
    return;
  }
  if (issue.status === 'human_merge') {
    rec.needs_human = 'human_merge_gate';
    console.log(`stopped ${rec.identifier}: human_merge approval is the human's decision`);
    return;
  }
  if (issue.status === 'human_implement') {
    rec.needs_human = 'human_implement';
    console.log(`stopped ${rec.identifier}: human implementer column`);
    return;
  }
  if (issue.status === 'spec' && specAgentId) {
    const active = tryCli(['issue', 'runs', issue.id, '--active'], []);
    const activeRuns = Array.isArray(active) ? active : active.tasks ?? [];
    if (activeRuns.length) return;
    const timeline = tryCli(['issue', 'timeline', issue.id], []);
    const events = Array.isArray(timeline) ? timeline : timeline.events ?? [];
    const comments = events.filter(e => e.type === 'comment');
    const last = comments.at(-1);
    if (!last || last.actor_id !== specAgentId || rec.spec_replied_to === last.id) return;
    const file = resolve(humanDir, `${issue.id}-spec-reply.md`);
    writeFileSync(file, `[@spec](mention://agent/${specAgentId}) Scripted human stand-in: use the defaults recorded in the ticket and proceed with the proposed recap; go.\n`);
    cli(['issue', 'comment', 'add', issue.id, '--content-file', file]);
    rec.spec_replied_to = last.id;
    recordAction(rec, { from: 'spec', to: 'spec', action: 'go', reply_to: last.id });
  }
}

function savePatch(rec, metrics) {
  if (!patchDir) return;
  const pr = metrics.pull_requests?.find(p => p.state === 'MERGED' || p.state === 'merged' || p.merged_at) ?? metrics.pull_requests?.[0];
  if (!pr || !rec.project?.repo_full_name) return;
  try {
    const diff = execFileSync('gh', ['pr', 'diff', '--repo', rec.project.repo_full_name, String(pr.number)], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
    mkdirSync(patchDir, { recursive: true });
    const file = resolve(patchDir, `${String(rec.task_id).replace(/[^A-Za-z0-9_.-]/g, '_')}.patch`);
    writeFileSync(file, diff);
    rec.patch_file = file;
    rec.patch_dir = patchDir;
  } catch (e) {
    rec.patch_error = String(e.message ?? e).slice(0, 200);
  }
}

async function pass() {
  let pending = 0;
  let active = 0;
  for (const rec of results.results) {
    if (['done', 'cancelled'].includes(rec.status) && rec.metrics) {
      if (patchDir && rec.patch_dir !== patchDir) savePatch(rec, rec.metrics);
      continue;
    }
    if (rec.needs_human) continue;
    active++;
    const issue = cli(['issue', 'get', rec.issue_id]);
    rec.identifier = issue.identifier ?? rec.identifier;
    rec.status = issue.status;
    if (/^human_/.test(issue.status) || issue.status === 'spec') handleHumanAction(rec, issue);
    if (rec.needs_human) continue;
    if (['done', 'cancelled'].includes(issue.status)) {
      const fresh = cli(['issue', 'get', rec.issue_id]);
      const metrics = metricsFor(fresh, rec.scripted_human ?? []);
      rec.metrics = metrics;
      rec.finished_at = fresh.updated_at;
      const b = rec.baseline ?? {};
      rec.delta = rec.phase === 'A' ? {
        runs: delta(b.runs, metrics.runs),
        human_touches: delta(b.human_touches, metrics.human_touches),
        comments: delta(b.comments, metrics.comments),
        cycle_seconds: delta(b.cycle_seconds, metrics.cycle_seconds),
        input_tokens: delta(b.input_tokens, metrics.input_tokens),
        output_tokens: delta(b.output_tokens, metrics.output_tokens),
      } : null;
      savePatch(rec, metrics);
      console.log(`done ${rec.identifier}: ${metrics.runs} runs, ${metrics.human_touches} human touches${metrics.human_columns.length ? ` (${metrics.human_columns.join(',')})` : ''}`);
    } else {
      pending++;
      if (/^human_/.test(issue.status)) console.log(`waiting ${rec.identifier} in ${issue.status} for the scripted human stand-in`);
      else if (!once) console.log(`waiting ${rec.identifier} in ${issue.status}`);
    }
  }
  save();
  return { pending, active };
}

if (once) {
  const { pending, active } = await pass();
  console.log(`wrote ${outPath}: ${results.results.length - pending} terminal/stopped, ${pending} still active`);
  process.exit(0);
}

const deadline = Date.now() + timeoutMinutes * 60 * 1000;
while (Date.now() < deadline) {
  const { pending } = await pass();
  if (!pending) break;
  await sleep(pollSeconds * 1000);
}

save();
console.log(`wrote ${outPath}`);
