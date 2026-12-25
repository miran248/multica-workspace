#!/usr/bin/env node
/** factory/ops.js — ticket comment operations on a ticket (pure Node stdlib + the multica CLI).
 *  guard <ticket-id>: the `just guard` alias for the guard row of the wakeup reconciler in
 *  `factory/flow.js` (`[factory-wakeup:guard authority=wakeup] [factory-guard] ...`); it keeps one
 *  persistent continuous guard, converging or re-enabling it in place and deleting duplicates.
 *  retry <ticket-id> [--marker <marker>] [--message <text>] [--parent <comment-id>]: post the
 *  canonical retry comment with an explicit mention link to the ticket's current agent assignee
 *  (default marker `[factory-guard:<status key>]`, default message "Retry this column's step after
 *  the failed run."; --parent replies under a comment thread); refuse a non-agent assignee. Its
 *  comment body uses a unique temporary file inside the current workdir, removed afterward. */
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { canonicalGuardInstruction, reconcileWakeups } from './flow.js';

const CLI = process.env.MULTICA_CLI_PATH || 'multica';
const USAGE = `usage: node factory/ops.js guard <ticket-id>
       node factory/ops.js retry <ticket-id> [--marker <marker>] [--message <text>] [--parent <comment-id>]

guard is the alias for the guard row of the wakeup reconciler.
It keeps one enabled persistent continuous task.failed,task.cancelled event wakeup for the triage
actor, with the canonical [factory-wakeup:guard authority=wakeup] [factory-guard] instruction.
retry posts the canonical retry comment with an explicit mention link to the ticket's current agent
assignee and refuses a non-agent assignee.
The marker defaults to [factory-guard:<status key>] from the ticket's status key.
The default message is "Retry this column's step after the failed run."
--marker, --message and --parent <comment-id> override the marker or message, or reply in a thread.`;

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

function guard(ticketId) {
  if (!ticketId) throw new Error('usage: node factory/ops.js guard <ticket-id>');
  const result = reconcileWakeups(ticketId, { only: 'guard' });
  const wakeup = result.wakeups.find(w => w.name === 'guard')?.id;
  console.log(JSON.stringify({
    ...result,
    wakeup,
    instruction: canonicalGuardInstruction(),
  }, null, 2));
}

function retry(ticketId, flags) {
  if (!ticketId) throw new Error('usage: node factory/ops.js retry <ticket-id>');
  const issue = cli(['issue', 'get', ticketId]);
  if (issue.assignee_type !== 'agent' || !issue.assignee_id) {
    throw new Error(`ticket ${issue.identifier ?? ticketId} has no agent assignee to wake. Route it to human_triage instead.`);
  }
  const statusKey = issue.status ?? issue.status_name;
  if (!flags.marker && !statusKey) {
    throw new Error(`ticket ${issue.identifier ?? ticketId} has no status key for the default [factory-guard:<column>] marker.`);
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
