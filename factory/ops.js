#!/usr/bin/env node
/** factory/ops.js — common factory operations on a ticket (pure Node stdlib + the multica CLI).
 *  guard <ticket-id>: write the canonical `[factory-guard]` instruction from its one home in
 *  `factory/agents/_shared.md` and ensure the ticket carries exactly one enabled one-shot
 *  `task.failed`,`task.cancelled` event wakeup targeting the live `triage` actor: reuse a matching
 *  guard, converge or re-enable a drifted one in place, delete duplicates, create only when absent.
 *  The canonical instruction is passed natively with `--instruction` rather than an external file.
 *  retry <ticket-id> [--marker <marker>] [--message <text>] [--parent <comment-id>]: post the
 *  canonical retry comment with an explicit mention link to the ticket's current agent assignee
 *  (default marker `[factory-guard:<status key>]`, default message "Retry this column's step after
 *  the failed run."; --parent replies under a comment thread); refuse a non-agent assignee. Its
 *  comment body uses a unique temporary file inside the current workdir, removed afterward. */
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = dirname(fileURLToPath(import.meta.url));
const CLI = process.env.MULTICA_CLI_PATH || 'multica';
const GUARD_ACTOR = 'triage';
const GUARD_EVENTS = ['task.failed', 'task.cancelled'];
const USAGE = `usage: node factory/ops.js guard <ticket-id>
       node factory/ops.js retry <ticket-id> [--marker <marker>] [--message <text>] [--parent <comment-id>]

guard writes the canonical [factory-guard] instruction from factory/agents/_shared.md and ensures
the ticket has exactly one enabled one-shot task.failed,task.cancelled event wakeup targeting the
triage actor (reusing, converging or re-enabling an existing guard and deleting duplicates;
creating one only when absent).
retry posts the canonical retry comment with an explicit mention link to the ticket's current agent
assignee and refuses a non-agent assignee. The marker defaults to [factory-guard:<status key>]
from the ticket's status key and the message defaults to "Retry this column's step after the
failed run."; --marker, --message and --parent <comment-id> override them or reply in a thread.`;

const norm = s => (s ?? '').replace(/\s+/g, ' ').trim();

function canonicalGuardInstruction() {
  const shared = readFileSync(join(ROOT, 'agents/_shared.md'), 'utf8');
  const m = /Canonical `\[factory-guard\]` instruction[\s\S]*?:\n`([^`]+)`/.exec(shared);
  if (!m) throw new Error('factory/agents/_shared.md carries no canonical [factory-guard] instruction');
  const instruction = norm(m[1]);
  if (!instruction.startsWith('[factory-guard]')) {
    throw new Error('canonical [factory-guard] instruction must start with [factory-guard]');
  }
  return instruction;
}

function cli(argv) {
  const out = execFileSync(CLI, [...argv, '--output', 'json'], {
    encoding: 'utf8', maxBuffer: 32 * 1024 * 1024, env: process.env,
  });
  return out.trim() ? JSON.parse(out) : {};
}

function parse(argv, valueFlags) {
  const positional = [];
  const flags = {};
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--help' || arg === '-h') { console.log(USAGE); process.exit(0); }
    if (!arg.startsWith('--')) { positional.push(arg); continue; }
    const name = arg.slice(2);
    if (!valueFlags.includes(name)) throw new Error(`unknown flag: ${arg}`);
    if (i + 1 >= argv.length) throw new Error(`missing value for ${arg}`);
    flags[name] = argv[++i];
  }
  return { positional, flags };
}

const isGuard = w => typeof w.instruction === 'string' && w.instruction.trim().startsWith('[factory-guard]');

function guardMatches(w, triageId, instruction) {
  if (w.enabled === false || w.disabled_at) return false;
  if (w.kind !== 'event' || w.mode !== 'once' || w.agent_id !== triageId) return false;
  const events = [...(w.event_types ?? [])].sort();
  if (events.length !== GUARD_EVENTS.length || events.some((e, i) => e !== [...GUARD_EVENTS].sort()[i])) return false;
  return norm(w.instruction) === instruction;
}

function guard(ticketId) {
  if (!ticketId) throw new Error('usage: node factory/ops.js guard <ticket-id>');
  const instruction = canonicalGuardInstruction();
  const agents = cli(['agent', 'list']);
  const triage = agents.find(a => a.name === GUARD_ACTOR);
  if (!triage) throw new Error(`live workspace has no ${GUARD_ACTOR} agent; check \`multica agent list\``);
  const triageId = triage.id;

  const guards = cli(['issue', 'wakeup', 'list', ticketId]).filter(isGuard);
  const sorted = [...guards].sort((a, b) =>
    String(a.created_at ?? '').localeCompare(String(b.created_at ?? '')) ||
    String(a.id).localeCompare(String(b.id)));
  const keep = sorted.find(w => guardMatches(w, triageId, instruction)) ??
    sorted.find(w => w.enabled !== false && !w.disabled_at) ?? sorted[0];
  const duplicates = sorted.filter(w => w !== keep);
  const operations = [];

  const flags = [
    '--kind', 'event', '--event', GUARD_EVENTS.join(','), '--mode', 'once',
    '--agent-id', triageId, '--instruction', instruction,
  ];
  if (!keep) {
    const created = cli(['issue', 'wakeup', 'create', ticketId, ...flags]);
    operations.push(`create guard ${created.id}`);
  } else if (!guardMatches(keep, triageId, instruction)) {
    cli(['issue', 'wakeup', 'update', ticketId, keep.id, ...flags]);
    operations.push(`update guard ${keep.id}`);
  }
  for (const dup of duplicates) {
    cli(['issue', 'wakeup', 'delete', ticketId, dup.id]);
    operations.push(`delete duplicate guard ${dup.id}`);
  }

  const final = cli(['issue', 'wakeup', 'list', ticketId]).filter(isGuard);
  if (final.length !== 1) {
    throw new Error(`expected exactly one [factory-guard] wakeup on ticket ${ticketId}, found ${final.length}`);
  }
  if (!guardMatches(final[0], triageId, instruction)) {
    throw new Error(`[factory-guard] wakeup ${final[0].id} did not converge to the canonical one-shot guard`);
  }
  console.log(JSON.stringify({
    status: operations.length ? 'applied' : 'configured',
    ticket: ticketId,
    wakeup: final[0].id,
    instruction,
    operations,
  }, null, 2));
}

function retry(ticketId, flags) {
  if (!ticketId) throw new Error('usage: node factory/ops.js retry <ticket-id>');
  const issue = cli(['issue', 'get', ticketId]);
  if (issue.assignee_type !== 'agent' || !issue.assignee_id) {
    throw new Error(`ticket ${issue.identifier ?? ticketId} has no agent assignee to wake; route it to human_triage instead`);
  }
  const statusKey = issue.status ?? issue.status_name;
  if (!flags.marker && !statusKey) {
    throw new Error(`ticket ${issue.identifier ?? ticketId} has no status key for the default [factory-guard:<column>] marker`);
  }
  const marker = flags.marker ?? `[factory-guard:${statusKey}]`;
  const message = flags.message ?? "Retry this column's step after the failed run.";
  const agents = cli(['agent', 'list']);
  const assignee = agents.find(a => a.id === issue.assignee_id);
  const name = assignee?.name ?? issue.assignee_id;
  const content = `${marker} ${message} [@${name}](mention://agent/${issue.assignee_id})`;
  // CLI 0.17.0 only accepts file inputs inside the current working directory; create a unique
  // temporary directory there and remove it after the comment is posted (or on failure).
  const dir = mkdtempSync(join(process.cwd(), '.factory-ops-'));
  let comment;
  try {
    const contentFile = join(dir, 'comment.txt');
    writeFileSync(contentFile, content, 'utf8');
    const argv = ['issue', 'comment', 'add', ticketId, '--content-file', contentFile];
    if (flags.parent) argv.push('--parent', flags.parent);
    comment = cli(argv);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
  console.log(JSON.stringify({
    status: 'applied',
    ticket: issue.identifier ?? ticketId,
    assignee: { id: issue.assignee_id, name },
    marker,
    comment: comment.id ?? null,
  }, null, 2));
}

const [command, ...rest] = process.argv.slice(2);
if (!command || command === '--help' || command === '-h') { console.log(USAGE); process.exit(command ? 0 : 2); }
if (command === 'guard') {
  const { positional } = parse(rest, []);
  guard(positional[0]);
} else if (command === 'retry') {
  const { positional, flags } = parse(rest, ['marker', 'message', 'parent']);
  retry(positional[0], flags);
} else {
  throw new Error(`unknown command: ${command}\n${USAGE}`);
}
