#!/usr/bin/env node
/** factory/drill/plan.js — build a replay manifest for the factory drill.
 *
 *  Phase A (archived factory epics, no old-factory rerun):
 *    node factory/drill/plan.js --source MIR-873 [--source MIR-861] [--limit 4]
 *
 *  Phase B (external benchmark, 8 instances):
 *    node factory/drill/plan.js --benchmark path/to/swe-rebench-8.json [--limit 8]
 *
 *  Writes .local/drill/manifest.json by default; prints the manifest when --out is "-".
 *  Reads archived Multica state only; writes nothing to the workspace or the repo. */
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = dirname(fileURLToPath(import.meta.url));
const REPO = resolve(ROOT, '../..');
const CLI = process.env.MULTICA_CLI_PATH || 'multica';

const args = process.argv.slice(2);
const sources = [];
let benchmark = null, limit = null, out = resolve(REPO, '.local/drill/manifest.json');
for (let i = 0; i < args.length; i++) {
  const a = args[i];
  if (a === '--source' && args[i + 1]) { sources.push(args[++i]); }
  else if (a.startsWith('--source=')) sources.push(a.slice('--source='.length));
  else if (a === '--benchmark' && args[i + 1]) benchmark = args[++i];
  else if (a.startsWith('--benchmark=')) benchmark = a.slice('--benchmark='.length);
  else if (a === '--limit' && args[i + 1]) limit = Number(args[++i]);
  else if (a.startsWith('--limit=')) limit = Number(a.slice('--limit='.length));
  else if (a === '--out' && args[i + 1]) out = args[++i];
  else if (a.startsWith('--out=')) out = a.slice('--out='.length);
  else if (a === '--help' || a === '-h') {
    console.log('usage: node factory/drill/plan.js [--source <epic-key>]... [--benchmark <file>] [--limit N] [--out <path|->]');
    process.exit(0);
  } else { console.error(`unknown argument: ${a}`); process.exit(2); }
}
if (!sources.length && !benchmark) {
  console.error('need --source <epic-key> (Phase A) or --benchmark <file> (Phase B)');
  process.exit(2);
}
const cap = limit ?? (benchmark ? 8 : 4);

function cli(argv) {
  const outText = execFileSync(CLI, [...argv, '--output', 'json'], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  return JSON.parse(outText);
}
function tryCli(argv, fallback) {
  try { return cli(argv); } catch { return fallback; }
}
function section(body, heading) {
  const re = new RegExp(`^##\\s+${heading}\\s*$`, 'mi');
  const m = re.exec(body);
  if (!m) return '';
  const rest = body.slice(m.index + m[0].length);
  const next = rest.search(/^##\s+/m);
  return (next === -1 ? rest : rest.slice(0, next)).trim();
}
function headerValue(body, name) {
  const m = new RegExp(`^${name}:\\s*(.+)$`, 'mi').exec(body);
  return m ? m[1].trim() : '';
}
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
  const humanTouches = events.filter(e => {
    if (e.action === 'created') return false;
    if (e.actor_type === 'member') return true;
    if (e.action === 'status_changed' && /^human_/.test(e.details?.to ?? '')) return true;
    return false;
  }).length;
  const comments = events.filter(e => e.type === 'comment').length;
  return {
    status: issue.status,
    cycle_seconds: secondsBetween(issue.created_at, issue.updated_at),
    runs: Array.isArray(runs) ? runs.length : (runs.tasks ?? []).length ?? null,
    human_touches: humanTouches,
    comments,
    input_tokens: usage.total_input_tokens ?? null,
    output_tokens: usage.total_output_tokens ?? null,
    cost_usd_ticks: usage.cost_usd_ticks ?? null,
    pull_requests: (prs.pull_requests ?? []).map(p => ({ number: p.number, state: p.state, merged_at: p.merged_at ?? null, url: p.html_url ?? p.url ?? null })),
  };
}

const manifest = {
  schema_version: 1,
  phase: benchmark ? 'B' : 'A',
  created_at: new Date().toISOString(),
  policy: {
    human: 'scripted stand-in, fixed across both phases; never runs host commands',
    model: 'same model and thinking level for every actor',
    fairness: 'same task text, base commit, sandbox and human policy across compared runs',
  },
  source: { epics: [], benchmark: benchmark ?? null },
  tasks: [],
};

if (benchmark) {
  const data = JSON.parse(readFileSync(benchmark, 'utf8'));
  const items = Array.isArray(data) ? data : data.instances ?? data.tasks ?? [];
  if (!items.length) { console.error('benchmark file carries no instances'); process.exit(1); }
  for (const item of items.slice(0, cap)) {
    const firstLine = String(item.problem_statement ?? item.problem ?? item.request ?? '').split('\n')[0].trim();
    manifest.tasks.push({
      id: item.instance_id ?? item.id,
      title: item.title ?? (firstLine || item.instance_id || item.id),
      repo: item.repo ?? item.repo_name ?? null,
      base_commit: item.base_commit ?? null,
      request: item.problem_statement ?? item.problem ?? item.request ?? '',
      non_goals: item.non_goals ?? '',
      difficulty: item.meta?.llm_score?.difficulty_score ?? item.difficulty ?? null,
      evaluation: 'held-out benchmark tests (run by the benchmark harness, not the factory)',
      baseline: null,
    });
  }
} else {
  for (const key of sources) {
    if (manifest.tasks.length >= cap) break;
    const epic = cli(['issue', 'get', key]);
    manifest.source.epics.push({ key: epic.identifier ?? key, id: epic.id, title: epic.title });
    const children = cli(['issue', 'children', epic.id]);
    const issues = (children.stages ?? []).flatMap(s => s.issues ?? []);
    for (const issue of issues) {
      if (manifest.tasks.length >= cap) break;
      const body = issue.description ?? '';
      const kind = headerValue(body, 'Kind').toLowerCase();
      // Kind: delivery on current tickets; older factory epics carry no Kind, so take a done child
      // whose title is not a spec, release or verification ticket.
      const isDelivery = kind ? kind === 'delivery' : !/^(spec|release|verify|epic)\b/i.test(issue.title);
      if (!isDelivery) continue;
      if (issue.status !== 'done') continue;
      const goal = section(body, 'GOAL') || section(body, 'Request') || section(body, 'What') || body.trim();
      const acceptance = section(body, 'ACCEPTANCE');
      const nonGoals = section(body, 'NON-GOALS') || section(body, 'Non-goals') || section(body, 'Out of scope');
      const request = [goal, acceptance ? `Acceptance:\n${acceptance}` : ''].filter(Boolean).join('\n\n');
      manifest.tasks.push({
        id: issue.identifier,
        title: issue.title,
        repo: headerValue(body, 'Repo') || null,
        base_commit: null,
        request,
        non_goals: nonGoals,
        source_issue_id: issue.id,
        baseline: metricsFor(issue),
      });
    }
  }
}

const payload = JSON.stringify(manifest, null, 2) + '\n';
if (out === '-') process.stdout.write(payload);
else {
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, payload);
  console.error(`wrote ${out}: ${manifest.tasks.length} ${manifest.phase} task(s)`);
}
