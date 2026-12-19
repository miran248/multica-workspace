#!/usr/bin/env node
/** factory/flow.js — deterministic Change-factory routing, plan fields and wakeup reconciliation.
 *
 *  Pure exports:
 *    computeDestination(status, outcome, fields, context?) — the outcome table plus field-to-route
 *    substitution from the live fields block.
 *    desiredWakeups(ticketState) — the factory-owned wakeup rules derived from live ticket state.
 *    parseFields(description), updateFieldsBlock(description, key, value, reason).
 *
 *  CLI:
 *    route <ticket> <outcome> [--help]
 *    field <ticket> set <key> <value> --reason <text>
 *    wake <ticket>
 *    guard <ticket>    (the guard row of the wakeup table; kept as the `just guard` alias)
 */
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = dirname(fileURLToPath(import.meta.url));
const CLI = process.env.MULTICA_CLI_PATH || 'multica';

const USAGE = `usage: node factory/flow.js route <ticket> <outcome>
       node factory/flow.js field <ticket> set <key> <value> --reason <text>
       node factory/flow.js wake <ticket>
       node factory/flow.js guard <ticket>

route moves a ticket with multica issue status to the destination its outcome token resolves to
from the live fields block, then reconciles its factory-owned wakeups.
field validates and writes one live fields-block key with a one-line reason in the ticket body.
wake converges factory-owned wakeups: guard on any active ticket, the human-merge PR merged
wakeup, the merge PR checks wakeup, blocked completion wakeups, and no stale or duplicate rules.
guard is the guard row of that table.`;

const FIELD_VALUES = {
  lane: ['design', 'fast'],
  risk: ['low', 'high'],
  deploy: ['yes', 'no'],
  verify: ['yes', 'no'],
  implement: ['agent', 'human'],
  merge_mode: ['squash', 'merge', 'rebase'],
};
const FIELD_DEFAULTS = {
  lane: 'fast', risk: 'low', deploy: 'no', verify: 'no', implement: 'agent', merge_mode: 'squash',
};
const TERMINAL_STATUSES = ['done', 'cancelled'];
const GUARD_EVENTS = ['task.failed', 'task.cancelled'];

const norm = s => (s ?? '').replace(/\s+/g, ' ').trim();

function cli(argv) {
  const out = execFileSync(CLI, [...argv, '--output', 'json'], {
    encoding: 'utf8', maxBuffer: 32 * 1024 * 1024, env: process.env,
  });
  return out.trim() ? JSON.parse(out) : {};
}

function parseArgs(argv, valueFlags = []) {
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

// ---------- plan fields ----------

function fieldSection(description) {
  const text = description ?? '';
  const m = /^## Fields\s*$/m.exec(text);
  if (!m) return null;
  const start = m.index;
  const bodyStart = start + m[0].length;
  const next = /\n## \S/m.exec(text.slice(bodyStart));
  const end = next ? bodyStart + next.index : text.length;
  return { start, bodyStart, end, body: text.slice(bodyStart, end) };
}

export function parseFields(description) {
  const fields = { ...FIELD_DEFAULTS };
  const section = fieldSection(description);
  if (!section) return fields;
  for (const line of section.body.split('\n')) {
    const m = /^\s*[-*]\s*([a-z_]+)\s*:\s*([^\s#]+)\s*$/i.exec(line);
    if (!m) continue;
    const key = m[1].toLowerCase();
    if (Object.hasOwn(FIELD_VALUES, key)) fields[key] = m[2].toLowerCase();
  }
  return fields;
}

export function updateFieldsBlock(description, key, value, reason) {
  const text = description ?? '';
  const section = fieldSection(text);
  let next = text;
  const bullet = new RegExp(`^(\\s*[-*]\\s*)${key}(\\s*:\\s*)[^\\n]*$`, 'mi');
  if (section) {
    if (bullet.test(section.body)) {
      const body = section.body.replace(bullet, `$1${key}$2${value}`);
      next = text.slice(0, section.bodyStart) + body + text.slice(section.end);
    } else {
      const clean = section.body.replace(/\s+$/, '');
      const body = `${clean}${clean ? '\n' : '\n'}- ${key}: ${value}\n`;
      next = text.slice(0, section.bodyStart) + body + text.slice(section.end);
    }
  } else {
    next = `${text.replace(/\s+$/, '')}\n\n## Fields\n\n- ${key}: ${value}\n`;
  }
  const revision = `- ${key} ${parseFields(description)[key]} -> ${value}: ${norm(reason)}`;
  const revisions = /^## Field revisions\s*$/m.exec(next);
  if (revisions) {
    const bodyStart = revisions.index + revisions[0].length;
    const after = next.slice(bodyStart);
    next = `${next.slice(0, bodyStart)}${after.replace(/\s+$/, '')}\n${revision}\n`;
  } else {
    next = `${next.replace(/\s+$/, '')}\n\n## Field revisions\n\n${revision}\n`;
  }
  return next;
}

// ---------- route table ----------

const RETURNED = Symbol('returned');

/** Outcome table: each row is the outcome token an actor reads off its brief and the nominal
 *  destination column before field-to-route substitution. */
const OUTCOMES = {
  triage: {
    'triaged-design': 'spec',
    'triaged-fast': 'implement',
    duplicate: 'cancelled',
    uncertain: 'human_triage',
    'not-a-change': 'done',
  },
  spec: {
    'go-plan': 'plan',
    'go-implement': 'implement',
    'go-done': 'done',
  },
  plan: {
    complete: 'implement',
  },
  implement: {
    green: 'review',
  },
  human_implement: {
    green: 'review',
  },
  review: {
    findings: 'implement',
    satisfied: 'merge',
  },
  verify: {
    fail: 'implement',
    pass: 'merge',
  },
  human_merge: {
    approved: 'merge',
    'send-back': 'implement',
    'already-merged': 'done',
    'head-mismatch': 'human_triage',
  },
  merge: {
    merged: 'done',
    'already-merged': 'done',
    'main-merged': 'review',
    conflict: 'implement',
    'checks-failed': 'implement',
    invalid: 'implement',
    'head-mismatch': 'human_triage',
  },
  rollout: {
    deployed: 'done',
  },
  host: {
    returned: RETURNED,
  },
  human_reply: {
    returned: RETURNED,
  },
  blocked: {
    returned: RETURNED,
  },
};

const UNIVERSAL_OUTCOMES = {
  blocked: 'blocked',
  'host-request': 'host',
  'human-request': 'human_triage',
  wait: 'human_reply',
  escalate: 'human_triage',
};

/** Outcomes whose generated wakeup may fire after the ticket already moved on; those are no-ops. */
const ADVANCEABLE_OUTCOMES = new Set(['already-merged', 'merged']);
const ADVANCED_STATUSES = ['rollout', 'done', 'cancelled'];
const NO_SUBSTITUTE = new Set(['human_merge:approved']);

function verifyRuns(fields) {
  return fields.risk === 'high' || fields.deploy === 'yes' || fields.verify === 'yes';
}

function normalizeFields(fields = {}) {
  const out = { ...FIELD_DEFAULTS };
  for (const [key, allowed] of Object.entries(FIELD_VALUES)) {
    if (fields[key] !== undefined && fields[key] !== null) out[key] = String(fields[key]).toLowerCase();
    if (!allowed.includes(out[key])) {
      throw new Error(`invalid ${key} value "${out[key]}" (expected ${allowed.join(' or ')})`);
    }
  }
  return out;
}

export function outcomesFor(status) {
  if (!OUTCOMES[status]) return null;
  return [...new Set([...Object.keys(OUTCOMES[status]), ...Object.keys(UNIVERSAL_OUTCOMES)])];
}

/** Pure route table with field-to-route substitution. `context.returnTo` is used only by the
 *  `returned` outcome of host, blocked and human_reply. */
export function computeDestination(status, outcome, fields, context = {}) {
  const f = normalizeFields(fields);
  const table = OUTCOMES[status];
  if (!table) throw new Error(`unknown status "${status}"`);
  let nominal;
  if (Object.hasOwn(table, outcome)) nominal = table[outcome];
  else if (Object.hasOwn(UNIVERSAL_OUTCOMES, outcome)) nominal = UNIVERSAL_OUTCOMES[outcome];
  else throw new Error(`outcome "${outcome}" is not valid from status "${status}"`);

  if (nominal === RETURNED) {
    if (context.returnTo) return context.returnTo;
    if (status === 'blocked') return 'triage';
    throw new Error(`outcome "returned" from ${status} needs a return: column key in the ticket body`);
  }

  let dest = nominal;
  if (!NO_SUBSTITUTE.has(`${status}:${outcome}`)) {
    if (dest === 'implement' && f.implement === 'human') {
      dest = 'human_implement';
    } else if (dest === 'merge') {
      if (verifyRuns(f) && status !== 'verify') {
        dest = 'verify';
      } else if (f.risk === 'high') {
        dest = 'human_merge';
      }
    } else if (dest === 'done' && f.deploy === 'yes' && (status === 'merge' || status === 'human_merge')) {
      dest = 'rollout';
    }
  }
  return dest;
}

// ---------- canonical guard instruction ----------

let cachedGuardInstruction;
export function canonicalGuardInstruction() {
  if (cachedGuardInstruction) return cachedGuardInstruction;
  const shared = readFileSync(join(ROOT, 'agents/_shared.md'), 'utf8');
  const m = /Canonical `\[factory-guard\]` instruction[\s\S]*?:\n`([^`]+)`/.exec(shared);
  if (!m) throw new Error('factory/agents/_shared.md carries no canonical [factory-guard] instruction');
  const instruction = norm(m[1]);
  if (!instruction.startsWith('[factory-wakeup:guard authority=')) {
    throw new Error('canonical [factory-guard] instruction must start with its factory-wakeup header');
  }
  cachedGuardInstruction = instruction;
  return instruction;
}

// ---------- desired wakeups ----------

function agentId(state, name) {
  const found = (state.agents ?? []).find(a => a.name === name);
  if (!found?.id) throw new Error(`live workspace has no ${name} agent; check \`multica agent list\``);
  return found.id;
}

function pullRequests(state) {
  const raw = state.pullRequests ?? state.pull_requests ?? [];
  if (Array.isArray(raw)) return raw;
  return raw.pull_requests ?? [];
}

function isOpenPr(pr) {
  if (pr.merged === true || pr.merged_at) return false;
  const st = String(pr.state ?? '').toLowerCase();
  if (st) return st === 'open';
  return !pr.closed_at;
}

function prChecksPending(pr) {
  if (!isOpenPr(pr)) return false;
  if (Number(pr.checks_failed ?? 0) > 0 || pr.checks_conclusion != null) return false;
  if (Number(pr.checks_running ?? 0) > 0 || Number(pr.checks_pending ?? 0) > 0) return true;
  if (['pending', 'queued', 'in_progress', 'running'].includes(String(pr.checks_rollup ?? '').toLowerCase())) return true;
  const total = Number(pr.checks_total ?? 0);
  const passed = Number(pr.checks_passed ?? 0);
  return total > 0 && passed < total;
}

function childrenList(children) {
  const out = [];
  const add = x => { if (x && (x.id || x.identifier)) out.push(x); };
  if (Array.isArray(children)) return children;
  for (const stage of children?.stages ?? []) {
    for (const key of ['issues', 'unstaged', 'children']) {
      if (Array.isArray(stage?.[key])) stage[key].forEach(add);
    }
    add(stage);
  }
  if (Array.isArray(children?.unstaged)) children.unstaged.forEach(add);
  if (Array.isArray(children?.children)) children.children.forEach(add);
  return [...new Map(out.map(x => [x.id ?? x.identifier, x])).values()];
}

function isTerminalRef(issue) {
  if (!issue) return false;
  if (issue.status_category) return ['done', 'cancelled'].includes(issue.status_category);
  return ['done', 'cancelled'].includes(issue.status);
}

function blockerRefs(ticket) {
  const raw = ticket.blocked_by ?? ticket.blockedBy ?? [];
  const out = [];
  for (const b of raw) {
    if (b == null) continue;
    if (typeof b === 'string') { out.push({ id: b, label: b }); continue; }
    if (b.via === 'stage') continue;
    if (isTerminalRef(b)) continue;
    const id = b.issue_id ?? b.issueId ?? b.id ?? b.identifier;
    if (id) out.push({ id, label: b.identifier ?? id });
  }
  return out;
}

function ticketRef(ticket) {
  return ticket.identifier ?? ticket.id ?? '<ticket>';
}

/** Pure desired wakeup table. The ticket state is the live issue plus agents, wakeups, linked
 *  pull requests and children. Rules are factory-owned and every instruction starts with a
 *  `[factory-wakeup:<name> authority=...]` header. */
export function desiredWakeups(ticketState) {
  const ticket = ticketState.ticket ?? {};
  const status = ticket.status;
  if (!status || TERMINAL_STATUSES.includes(status)) return [];
  const ref = ticketRef(ticket);
  const rules = [];
  rules.push({
    name: 'guard',
    agentName: 'triage',
    agentId: agentId(ticketState, 'triage'),
    kind: 'event',
    eventTypes: [...GUARD_EVENTS].sort(),
    mode: 'once',
    condition: null,
    instruction: canonicalGuardInstruction(),
  });

  if (!Object.hasOwn(OUTCOMES, status)) return rules;
  const prs = pullRequests(ticketState);
  const openPrs = prs.filter(isOpenPr);

  if (status === 'human_merge' && openPrs.length > 0) {
    rules.push({
      name: 'pr-merged',
      agentName: 'merge',
      agentId: agentId(ticketState, 'merge'),
      kind: 'event',
      eventTypes: [],
      mode: 'once',
      condition: { type: 'pull_request', event: 'merged' },
      instruction: `[factory-wakeup:pr-merged authority=wakeup] Linked PR merged on the human merge gate; confirm the PR's merged head equals the approved head, record the squash commit SHA on main, the merged head and the readback in the ticket body, and run \`just route ${ref} already-merged\` (on a head mismatch run \`just route ${ref} head-mismatch\`).`,
    });
  }

  if (status === 'merge' && openPrs.some(prChecksPending)) {
    rules.push({
      name: 'pr-checks',
      agentName: 'merge',
      agentId: agentId(ticketState, 'merge'),
      kind: 'event',
      eventTypes: [],
      mode: 'once',
      condition: { type: 'pull_request', event: 'checks' },
      expiresIn: '2h',
      expiresInSeconds: 7200,
      instruction: `[factory-wakeup:pr-checks authority=column] Required checks finished on the PR head; re-run the merge column's preflight on ${ref}.`,
    });
  }

  if (status === 'blocked') {
    const assigneeId = ticket.assignee_type === 'agent' ? ticket.assignee_id : null;
    const hasAssignee = assigneeId && (ticketState.agents ?? []).some(a => a.id === assigneeId);
    if (hasAssignee) {
      const openChildren = childrenList(ticketState.children).filter(c => !isTerminalRef(c));
      if (openChildren.length > 0) {
        rules.push({
          name: 'children-done',
          agentName: ticketState.agents.find(a => a.id === assigneeId).name,
          agentId: assigneeId,
          kind: 'event',
          eventTypes: [],
          mode: 'once',
          condition: { type: 'children_done' },
          instruction: `[factory-wakeup:children-done authority=wakeup] Children of ${ref} are done; run \`just route ${ref} returned\` to resume the column recorded in the \`## Blocked\` block.`,
        });
      }
      for (const blocker of blockerRefs(ticket).sort((a, b) => String(a.id).localeCompare(String(b.id)))) {
        rules.push({
          name: `issue-done:${blocker.id}`,
          agentName: ticketState.agents.find(a => a.id === assigneeId).name,
          agentId: assigneeId,
          kind: 'event',
          eventTypes: [],
          mode: 'once',
          condition: { type: 'issue', issue_id: blocker.id, state: 'done' },
          instruction: `[factory-wakeup:issue-done:${blocker.id} authority=wakeup] Blocker ${blocker.label} finished; run \`just route ${ref} returned\` to resume the column recorded in the \`## Blocked\` block.`,
        });
      }
    }
  }
  return rules;
}

// ---------- reconciliation ----------

function ownedWakeupName(w) {
  const instr = typeof w.instruction === 'string' ? w.instruction.trim() : '';
  const m = /^\[factory-wakeup:([^\s\]]+)\s+authority=(?:wakeup|column)\]/.exec(instr);
  if (m) return m[1];
  if (instr.startsWith('[factory-guard]')) return 'guard';
  return null;
}

function conditionEqual(a, b) {
  if (!a || !b) return false;
  if ((a.type ?? '') !== (b.type ?? '')) return false;
  if (a.type === 'pull_request') return (a.event ?? 'merged') === (b.event ?? 'merged');
  if (a.type === 'children_done') return true;
  if (a.type === 'issue' || a.type === 'issue_state') {
    const aid = a.issue_id ?? a.issueId ?? a.issue;
    const bid = b.issue_id ?? b.issueId ?? b.issue;
    const astate = a.state ?? a.until_issue_state ?? 'done';
    const bstate = b.state ?? 'done';
    return String(aid) === String(bid) && astate === bstate;
  }
  return JSON.stringify(a) === JSON.stringify(b);
}

function wakeupMatches(w, rule) {
  if (w.enabled === false || w.disabled_at) return false;
  if (w.agent_id !== rule.agentId) return false;
  if (norm(w.instruction) !== norm(rule.instruction)) return false;
  if ((w.mode ?? 'once') !== (rule.mode ?? 'once')) return false;
  if (w.kind !== 'event') return false;
  if (rule.condition) {
    const events = w.event_types ?? [];
    if (events.length > 0) return false;
    if (!conditionEqual(w.condition, rule.condition)) return false;
    if (rule.expiresInSeconds != null && w.expiry_seconds != null) {
      if (Number(w.expiry_seconds) !== rule.expiresInSeconds) return false;
    }
    return true;
  }
  if (w.condition) return false;
  const events = [...(w.event_types ?? [])].sort();
  const expected = [...(rule.eventTypes ?? [])].sort();
  if (events.length !== expected.length || events.some((e, i) => e !== expected[i])) return false;
  return true;
}

function ruleFlags(rule) {
  const flags = ['--agent-id', rule.agentId, '--instruction', rule.instruction];
  if (rule.condition) {
    if (rule.condition.type === 'pull_request') {
      flags.push('--until-pr', rule.condition.event);
      if (rule.expiresIn) flags.push('--expires-in', rule.expiresIn);
    } else if (rule.condition.type === 'children_done') {
      flags.push('--until-children-done');
    } else if (rule.condition.type === 'issue') {
      flags.push('--until-issue', rule.condition.issue_id, '--until-issue-state', rule.condition.state ?? 'done');
    }
  } else {
    flags.push('--kind', rule.kind ?? 'event', '--event', rule.eventTypes.join(','), '--mode', rule.mode ?? 'once');
  }
  return flags;
}

function byCreated(a, b) {
  return String(a.created_at ?? '').localeCompare(String(b.created_at ?? '')) ||
    String(a.id).localeCompare(String(b.id));
}

/** Converge the live ticket's factory-owned wakeups to desiredWakeups. `only` limits the run to
 *  one rule name (the guard alias) without touching other factory-owned rows. */
export function reconcileWakeups(ticketId, options = {}) {
  if (!ticketId) throw new Error('a ticket id is required');
  const only = options.only ?? null;
  const issue = cli(['issue', 'get', ticketId]);
  const agents = cli(['agent', 'list']);
  const liveWakeups = cli(['issue', 'wakeup', 'list', ticketId]);
  const ticketState = { ticket: issue, agents, wakeups: liveWakeups };
  if (!only && (issue.status === 'human_merge' || issue.status === 'merge')) {
    ticketState.pullRequests = cli(['issue', 'pull-requests', ticketId]);
  }
  if (!only && issue.status === 'blocked') {
    ticketState.children = cli(['issue', 'children', ticketId]);
  }
  let desired = desiredWakeups(ticketState);
  if (only) desired = desired.filter(r => r.name === only);

  const owned = liveWakeups
    .map(w => ({ w, name: ownedWakeupName(w) }))
    .filter(x => x.name !== null && (!only || x.name === only));
  const byName = new Map();
  for (const entry of owned) {
    if (!byName.has(entry.name)) byName.set(entry.name, []);
    byName.get(entry.name).push(entry);
  }
  const desiredNames = new Set(desired.map(r => r.name));
  const operations = [];

  for (const rule of desired) {
    const sorted = [...(byName.get(rule.name) ?? [])].sort((a, b) => byCreated(a.w, b.w));
    const keep = sorted.find(x => wakeupMatches(x.w, rule)) ??
      sorted.find(x => x.w.enabled !== false && !x.w.disabled_at) ??
      sorted[0];
    if (!keep) {
      const created = cli(['issue', 'wakeup', 'create', ticketId, ...ruleFlags(rule)]);
      operations.push(`create ${rule.name} ${created.id}`);
    } else {
      if (!wakeupMatches(keep.w, rule)) {
        cli(['issue', 'wakeup', 'update', ticketId, keep.w.id, ...ruleFlags(rule)]);
        operations.push(`update ${rule.name} ${keep.w.id}`);
      }
      for (const dup of sorted.filter(x => x !== keep)) {
        cli(['issue', 'wakeup', 'delete', ticketId, dup.w.id]);
        operations.push(`delete duplicate ${rule.name} ${dup.w.id}`);
      }
    }
  }
  for (const [name, rows] of byName) {
    if (desiredNames.has(name)) continue;
    for (const row of [...rows].sort((a, b) => byCreated(a.w, b.w))) {
      cli(['issue', 'wakeup', 'delete', ticketId, row.w.id]);
      operations.push(`delete stale ${name} ${row.w.id}`);
    }
  }

  const finalWakeups = cli(['issue', 'wakeup', 'list', ticketId]);
  const finalOwned = finalWakeups
    .map(w => ({ w, name: ownedWakeupName(w) }))
    .filter(x => x.name !== null && (!only || x.name === only));
  for (const rule of desired) {
    const matches = finalOwned.filter(x => x.name === rule.name && wakeupMatches(x.w, rule));
    if (matches.length !== 1) {
      throw new Error(`expected exactly one ${rule.name} wakeup on ticket ${ticketId}, found ${matches.length}`);
    }
  }
  for (const row of finalOwned) {
    if (!desiredNames.has(row.name)) {
      throw new Error(`stale factory-owned wakeup ${row.w.id} (${row.name}) remained on ticket ${ticketId}`);
    }
  }
  return {
    status: operations.length ? 'applied' : 'configured',
    ticket: issue.identifier ?? ticketId,
    wakeups: finalOwned.map(x => ({ id: x.w.id, name: x.name })),
    operations,
  };
}

// ---------- commands ----------

function sectionBody(description, heading) {
  const lines = (description ?? '').split('\n');
  const start = lines.findIndex(line => line.trim() === heading);
  if (start === -1) return null;
  let end = lines.findIndex((line, i) => i > start && /^## /.test(line));
  if (end === -1) end = lines.length;
  return lines.slice(start + 1, end).join('\n');
}

function returnKeyFor(issue) {
  const description = issue.description ?? '';
  const heading = issue.status === 'host' ? '## Host request'
    : issue.status === 'human_reply' ? '## Waiting'
    : issue.status === 'blocked' ? '## Blocked' : null;
  if (heading) {
    const body = sectionBody(description, heading);
    const km = body && /\breturn:\s*`?([a-z][a-z0-9_]*)`?/i.exec(body);
    if (km) return km[1];
  }
  if (issue.status === 'blocked') return 'triage';
  throw new Error(`ticket ${issue.identifier ?? issue.id} has no return: column key in its ${heading ?? 'body'} block`);
}

function advancedNoop(status, outcome) {
  return ADVANCEABLE_OUTCOMES.has(outcome) && ADVANCED_STATUSES.includes(status);
}

function routeCommand(ticketId, outcome) {
  if (!ticketId || !outcome) throw new Error('usage: node factory/flow.js route <ticket> <outcome>');
  const issue = cli(['issue', 'get', ticketId]);
  if (advancedNoop(issue.status, outcome)) {
    console.log(JSON.stringify({
      status: 'configured',
      ticket: issue.identifier ?? ticketId,
      from: issue.status,
      outcome,
      moved: false,
      reason: 'live state advanced',
    }, null, 2));
    return;
  }
  const fields = parseFields(issue.description ?? '');
  const context = outcome === 'returned' ? { returnTo: returnKeyFor(issue) } : {};
  let destination;
  try {
    destination = computeDestination(issue.status, outcome, fields, context);
  } catch (err) {
    throw new Error(`stale wakeup or invalid outcome "${outcome}" for status "${issue.status}": ${err.message}`);
  }
  const moved = destination !== issue.status;
  if (moved) cli(['issue', 'status', ticketId, destination]);
  const wakeups = reconcileWakeups(ticketId);
  console.log(JSON.stringify({
    status: moved ? 'applied' : 'configured',
    ticket: issue.identifier ?? ticketId,
    from: issue.status,
    outcome,
    to: destination,
    moved,
    wakeups,
  }, null, 2));
}

function fieldCommand(positional, flags) {
  const [ticketId, action, key, value] = positional;
  if (!ticketId || action !== 'set' || !key || !value) {
    throw new Error('usage: node factory/flow.js field <ticket> set <key> <value> --reason <text>');
  }
  if (!Object.hasOwn(FIELD_VALUES, key)) {
    throw new Error(`unknown field "${key}" (valid: ${Object.keys(FIELD_VALUES).join(', ')})`);
  }
  const lower = String(value).toLowerCase();
  if (!FIELD_VALUES[key].includes(lower)) {
    throw new Error(`invalid ${key} value "${value}" (expected ${FIELD_VALUES[key].join(' or ')})`);
  }
  const reason = norm(flags.reason);
  if (!reason) throw new Error('--reason <text> is required for a field revision');
  const issue = cli(['issue', 'get', ticketId]);
  const description = issue.description ?? '';
  const before = parseFields(description)[key];
  if (before === lower) {
    console.log(JSON.stringify({
      status: 'configured', ticket: issue.identifier ?? ticketId, key, value: lower, operations: [],
    }, null, 2));
    return;
  }
  const next = updateFieldsBlock(description, key, lower, reason);
  const dir = mkdtempSync(join(process.cwd(), '.factory-flow-'));
  try {
    const file = join(dir, 'description.md');
    writeFileSync(file, next, 'utf8');
    const argv = ['issue', 'update', ticketId, '--description-file', file];
    if (issue.description_revision !== undefined) {
      argv.push('--description-base-revision', String(issue.description_revision));
    }
    cli(argv);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
  const readback = cli(['issue', 'get', ticketId]);
  const after = parseFields(readback.description ?? '')[key];
  if (after !== lower) throw new Error(`field ${key} did not read back as "${lower}" (got "${after}")`);
  console.log(JSON.stringify({
    status: 'applied',
    ticket: issue.identifier ?? ticketId,
    key,
    from: before,
    to: lower,
    reason,
    operations: [`field ${key} ${before} -> ${lower}`],
  }, null, 2));
}

function guardCommand(ticketId) {
  if (!ticketId) throw new Error('usage: node factory/flow.js guard <ticket-id>');
  const result = reconcileWakeups(ticketId, { only: 'guard' });
  const wakeup = result.wakeups.find(w => w.name === 'guard')?.id;
  console.log(JSON.stringify({
    ...result,
    wakeup,
    instruction: canonicalGuardInstruction(),
  }, null, 2));
}

function main() {
  const [command, ...rest] = process.argv.slice(2);
  if (!command || command === '--help' || command === '-h') { console.log(USAGE); process.exit(command ? 0 : 2); }
  if (command === 'route') {
    const { positional } = parseArgs(rest);
    routeCommand(positional[0], positional[1]);
  } else if (command === 'field') {
    const { positional, flags } = parseArgs(rest, ['reason']);
    fieldCommand(positional, flags);
  } else if (command === 'wake') {
    const { positional } = parseArgs(rest);
    if (!positional[0]) throw new Error('usage: node factory/flow.js wake <ticket>');
    console.log(JSON.stringify(reconcileWakeups(positional[0]), null, 2));
  } else if (command === 'guard') {
    const { positional } = parseArgs(rest);
    guardCommand(positional[0]);
  } else {
    throw new Error(`unknown command: ${command}\n${USAGE}`);
  }
}

const isMain = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) main();
