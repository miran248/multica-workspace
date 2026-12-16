#!/usr/bin/env node
/** factory/drill/run.js — replay a drill manifest through the Change workflow and measure it.
 *
 *  Dry run (default): prints the replay tasks and their archived baseline; writes nothing.
 *    node factory/drill/run.js --manifest .local/drill/manifest.json --project <name>
 *
 *  Apply: creates one ticket per task in the `triage` column, polls until each reaches a terminal
 *  column (or the timeout), collects the same metrics as the baseline and writes the comparison.
 *    node factory/drill/run.js --manifest .local/drill/manifest.json --project <name> --apply
 *
 *  When a ticket enters a `human_*` column the driver waits for the scripted human stand-in; it
 *  never runs human host commands and never approves a merge. Each entry into a human column is
 *  counted in `human_touches`. */
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = dirname(fileURLToPath(import.meta.url));
const REPO = resolve(ROOT, '../..');
const CLI = process.env.MULTICA_CLI_PATH || 'multica';

const args = process.argv.slice(2);
let manifestPath = resolve(REPO, '.local/drill/manifest.json');
let outPath = resolve(REPO, '.local/drill/results.json');
let projectName = null, apply = false, pollSeconds = 15, timeoutMinutes = 180;
for (let i = 0; i < args.length; i++) {
  const a = args[i];
  if (a === '--manifest' && args[i + 1]) manifestPath = args[++i];
  else if (a.startsWith('--manifest=')) manifestPath = a.slice('--manifest='.length);
  else if (a === '--out' && args[i + 1]) outPath = args[++i];
  else if (a.startsWith('--out=')) outPath = a.slice('--out='.length);
  else if (a === '--project' && args[i + 1]) projectName = args[++i];
  else if (a.startsWith('--project=')) projectName = a.slice('--project='.length);
  else if (a === '--poll' && args[i + 1]) pollSeconds = Number(args[++i]);
  else if (a.startsWith('--poll=')) pollSeconds = Number(a.slice('--poll='.length));
  else if (a === '--timeout' && args[i + 1]) timeoutMinutes = Number(args[++i]);
  else if (a.startsWith('--timeout=')) timeoutMinutes = Number(a.slice('--timeout='.length));
  else if (a === '--apply') apply = true;
  else if (a === '--help' || a === '-h') {
    console.log('usage: node factory/drill/run.js --manifest <path> --project <name> [--apply] [--poll 15] [--timeout 180] [--out <path>]');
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
function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }
function secondsBetween(a, b) {
  const start = Date.parse(a), end = Date.parse(b);
  return Number.isFinite(start) && Number.isFinite(end) ? Math.max(0, Math.round((end - start) / 1000)) : null;
}
function metricsFor(issue) {
  const id = issue.id;
  const timeline = tryCli(['issue', 'timeline', id], []) ?? [];
  const events = Array.isArray(timeline) ? timeline : timeline.events ?? [];
  const runs = tryCli(['issue', 'runs', id], []) ?? [];
  const usage = tryCli(['issue', 'usage', id], {}) ?? {};
  const prs = tryCli(['issue', 'pull-requests', id], {}) ?? {};
  const humanEntries = events.filter(e => e.action === 'status_changed' && /^human_/.test(e.details?.to ?? ''))
    .map(e => e.details.to);
  const humanTouches = events.filter(e => {
    if (e.action === 'created') return false;
    if (e.actor_type === 'member') return true;
    if (e.action === 'status_changed' && /^human_/.test(e.details?.to ?? '')) return true;
    return false;
  }).length;
  return {
    status: issue.status,
    cycle_seconds: secondsBetween(issue.created_at, issue.updated_at),
    runs: Array.isArray(runs) ? runs.length : (runs.tasks ?? []).length ?? null,
    human_touches: humanTouches,
    human_columns: [...new Set(humanEntries)].sort(),
    comments: events.filter(e => e.type === 'comment').length,
    input_tokens: usage.total_input_tokens ?? null,
    output_tokens: usage.total_output_tokens ?? null,
    cost_usd_ticks: usage.cost_usd_ticks ?? null,
    pull_requests: (prs.pull_requests ?? []).map(p => ({ number: p.number, state: p.state, merged_at: p.merged_at ?? null, url: p.html_url ?? p.url ?? null })),
  };
}
const delta = (before, after) => (before == null || after == null) ? null : after - before;

const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
if (!manifest.tasks?.length) { console.error('manifest carries no tasks'); process.exit(1); }

if (!apply) {
  console.log(`phase ${manifest.phase}: ${manifest.tasks.length} replay task(s), dry run — nothing created`);
  for (const t of manifest.tasks) {
    const b = t.baseline;
    console.log(`  ${t.id} ${t.title.slice(0, 70)}${b ? `  [baseline: ${b.runs} runs, ${b.human_touches} human, ${b.cycle_seconds}s]` : ''}`);
  }
  if (!projectName) console.error('next: pass --project <name> --apply to create the replay tickets');
  process.exit(0);
}
if (!projectName) { console.error('--project <name> is required with --apply'); process.exit(2); }

const project = cli(['project', 'list']).find(p => p.title === projectName);
if (!project) { console.error(`project not found: ${projectName}`); process.exit(1); }

let results = { manifest: manifestPath, phase: manifest.phase, started_at: new Date().toISOString(), results: [] };
try {
  const prior = JSON.parse(readFileSync(outPath, 'utf8'));
  if (prior.manifest === manifestPath) results = prior;
} catch {}
const byTask = new Map(results.results.map(r => [r.task_id, r]));
const tmpDir = resolve(REPO, '.local/drill/tickets');
mkdirSync(tmpDir, { recursive: true });

for (const task of manifest.tasks) {
  let rec = byTask.get(task.id);
  if (!rec) {
    const body = [
      '## Request', task.request.trim(),
      task.non_goals ? `## Non-goals\n${task.non_goals.trim()}` : null,
      `## Drill\nReplay of archived source ${task.id}${task.repo ? ` (${task.repo})` : ''}. Treat this ticket as an ordinary change request; do not fetch or cite the source ticket.`,
    ].filter(Boolean).join('\n\n') + '\n';
    const file = resolve(tmpDir, `${String(task.id).replace(/[^A-Za-z0-9_-]/g, '_')}.md`);
    writeFileSync(file, body);
    const created = cli(['issue', 'create', '--title', `Replay: ${task.id} ${task.title}`.slice(0, 180),
      '--description-file', file, '--project', project.id, '--status', 'triage']);
    rec = { task_id: task.id, title: task.title, issue_id: created.id, identifier: created.identifier, baseline: task.baseline ?? null };
    results.results.push(rec);
    byTask.set(task.id, rec);
    console.log(`created ${created.identifier ?? created.id} for ${task.id}`);
  }
  writeFileSync(outPath, JSON.stringify(results, null, 2) + '\n');
}

const deadline = Date.now() + timeoutMinutes * 60 * 1000;
while (Date.now() < deadline) {
  let pending = 0;
  for (const rec of results.results) {
    if (['done', 'cancelled'].includes(rec.status)) continue;
    const issue = cli(['issue', 'get', rec.issue_id]);
    rec.identifier = issue.identifier ?? rec.identifier;
    rec.status = issue.status;
    if (['done', 'cancelled'].includes(issue.status)) {
      rec.metrics = metricsFor(issue);
      rec.finished_at = issue.updated_at;
      const b = rec.baseline ?? {};
      rec.delta = {
        runs: delta(b.runs, rec.metrics.runs),
        human_touches: delta(b.human_touches, rec.metrics.human_touches),
        comments: delta(b.comments, rec.metrics.comments),
        cycle_seconds: delta(b.cycle_seconds, rec.metrics.cycle_seconds),
        input_tokens: delta(b.input_tokens, rec.metrics.input_tokens),
        output_tokens: delta(b.output_tokens, rec.metrics.output_tokens),
      };
      console.log(`done ${rec.identifier}: ${rec.metrics.runs} runs, ${rec.metrics.human_touches} human touches${rec.metrics.human_columns.length ? ` (${rec.metrics.human_columns.join(',')})` : ''}`);
    } else {
      pending++;
      if (/^human_/.test(issue.status)) console.log(`waiting ${rec.identifier} in ${issue.status} for the scripted human stand-in`);
    }
  }
  writeFileSync(outPath, JSON.stringify(results, null, 2) + '\n');
  if (!pending) break;
  await sleep(pollSeconds * 1000);
}

writeFileSync(outPath, JSON.stringify(results, null, 2) + '\n');
console.log(`wrote ${outPath}`);
