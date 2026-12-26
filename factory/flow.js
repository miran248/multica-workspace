#!/usr/bin/env node
/** factory/flow.js — deterministic Change-factory routing, plan fields and wakeup reconciliation.
 *
 *  Pure exports:
 *    computeDestination(status, outcome, fields, context?) — the outcome table plus field-to-route
 *    substitution from the live fields block, the integration-parent open-child gate and child
 *    merge closure.
 *    desiredWakeups(ticketState) — the factory-owned wakeup rules derived from live ticket state.
 *    parseFields(description), updateFieldsBlock(description, key, value, reason).
 *    parseBaseline(description), parseAcceptance(description), parseAmendments(description),
 *    checkBaseline(description), captureBaseline(description, pairs).
 *
 *  CLI:
 *    route <ticket> <outcome> [--help]
 *    field <ticket> set <key> <value> --reason <text>
 *    baseline capture <ticket> [request-decisions|plan-acceptance|both]
 *    baseline check <ticket>
 *    wake <ticket>
 *    guard <ticket>    (the guard row of the wakeup table; kept as the `just guard` alias)
 */
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = dirname(fileURLToPath(import.meta.url));
const CLI = process.env.MULTICA_CLI_PATH || 'multica';

const USAGE = `usage: node factory/flow.js route <ticket> <outcome>
       node factory/flow.js field <ticket> set <key> <value> --reason <text>
       node factory/flow.js baseline capture <ticket> [request-decisions|plan-acceptance|both]
       node factory/flow.js baseline check <ticket>
       node factory/flow.js wake <ticket>
       node factory/flow.js guard <ticket>

route moves a ticket with multica issue status to the destination its outcome token resolves to
from the live fields block, refusing an integration parent advancing while any child is open,
then reconciles its factory-owned wakeups.
field validates and writes one live fields-block key with a one-line reason in the ticket body.
baseline capture writes the digested baseline pair and refuses an unrecorded spec edit.
baseline check verifies the digest chain, amendments, acceptance ids and proving checks.
wake converges factory-owned wakeups: the persistent guard on any active ticket, the persistent
pr-conflicts and pr-merged watchers for every open or draft linked PR, pr-checks only in merge or
verify, the children-done and issue-done relation watchers, and no stale or duplicate rules.
guard is the guard row of that table.`;

const FIELD_VALUES = {
  lane: ['design', 'fast'],
  risk: ['low', 'high'],
  deploy: ['yes', 'no'],
  verify: ['yes', 'no'],
  implement: ['agent', 'human'],
  merge: ['agent', 'human'],
  merge_mode: ['squash', 'merge', 'rebase'],
};
const FIELD_DEFAULTS = { merge: 'agent' };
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

// ---------- markdown sections (fence-aware) ----------

/** Split the ticket body into lines, marking fenced code blocks so headings or return: lines
 *  pasted inside a log or snippet cannot be read as live sections. */
function scanLines(description) {
  let fenceChar = null;
  let fenceLen = 0;
  return (description ?? '').split('\n').map((text, index) => {
    const trimmed = text.trim();
    if (fenceChar) {
      const close = new RegExp(`^${fenceChar}{${fenceLen},}\\s*$`);
      if (close.test(trimmed)) { fenceChar = null; fenceLen = 0; }
      return { text, index, fenced: true };
    }
    const open = /^(`{3,}|~{3,})/.exec(trimmed);
    if (open) {
      fenceChar = open[1][0];
      fenceLen = open[1].length;
      return { text, index, fenced: true };
    }
    return { text, index, fenced: false };
  });
}

function headingMatch(lines, title) {
  const expected = `## ${title}`;
  const matches = lines.filter(l => !l.fenced && l.text.trim() === expected);
  if (matches.length > 1) throw new Error(`ambiguous "${expected}" section in the ticket body`);
  return matches[0] ?? null;
}

function sectionRange(description, title) {
  const lines = scanLines(description);
  const heading = headingMatch(lines, title);
  if (!heading) return null;
  let end = lines.length;
  for (let i = heading.index + 1; i < lines.length; i++) {
    if (!lines[i].fenced && /^##\s+/.test(lines[i].text.trim())) { end = i; break; }
  }
  return { lines, headingIndex: heading.index, end };
}

function sectionLines(description, title) {
  const range = sectionRange(description, title);
  if (!range) return null;
  return range.lines.slice(range.headingIndex + 1, range.end)
    .filter(l => !l.fenced)
    .map(l => l.text);
}

/** Raw fence-aware section body up to the next unfenced level-2 heading. */
function sectionBody(description, title) {
  const range = sectionRange(description, title);
  if (!range) return null;
  return range.lines.slice(range.headingIndex + 1, range.end)
    .map(l => l.text)
    .join('\n');
}

function normalizeSpecText(text) {
  return (text ?? '').normalize('NFC').replace(/\s+/g, ' ').trim();
}

function sha256Hex(text) {
  return createHash('sha256').update(text, 'utf8').digest('hex');
}

const BASELINE_PAIRS = {
  'request-decisions': {
    label: '## Request / ## Decisions',
    sections: ['Request', 'Decisions'],
    payload: (a, b) => `## Request\n${a}\n## Decisions\n${b}`,
  },
  'plan-acceptance': {
    label: '## Plan / ## Acceptance',
    sections: ['Plan', 'Acceptance'],
    payload: (a, b) => `## Plan\n${a}\n## Acceptance\n${b}`,
  },
};
const DIGEST_VALUE = /^sha256:([0-9a-f]{64})$/;

function pairDigest(description, pair) {
  const spec = BASELINE_PAIRS[pair];
  if (!spec) throw new Error(`unknown baseline pair "${pair}"`);
  const [first, second] = spec.sections.map(name => {
    const body = sectionBody(description, name);
    return normalizeSpecText(body ?? '');
  });
  return `sha256:${sha256Hex(spec.payload(first, second))}`;
}

function allPairDigests(description) {
  const out = {};
  for (const pair of Object.keys(BASELINE_PAIRS)) out[pair] = pairDigest(description, pair);
  return out;
}

// ---------- baseline, acceptance, amendments ----------

export function parseBaseline(description) {
  const lines = sectionLines(description, 'Baseline');
  if (lines === null) throw new Error('missing ## Baseline block in the ticket body');
  const entries = {};
  for (const raw of lines) {
    const line = raw.trim();
    if (!line) continue;
    const m = /^[-*]\s+(request-decisions|plan-acceptance)\s*:\s*(\S+)\s*$/.exec(line);
    if (!m) throw new Error(`malformed ## Baseline line: ${line}`);
    const [, pair, value] = m;
    if (Object.hasOwn(entries, pair)) {
      throw new Error(`duplicate ${pair} entry in ## Baseline`);
    }
    if (!DIGEST_VALUE.test(value)) {
      throw new Error(`malformed digest for ${pair} in ## Baseline: ${value}`);
    }
    entries[pair] = value;
  }
  if (Object.keys(entries).length === 0) {
    throw new Error('missing baseline digest entries in ## Baseline');
  }
  return entries;
}

const VAGUE_CHECKS = new Set([
  'looks good', 'looks fine', 'looks ok', 'looks right', 'seems good', 'seems fine',
  'ok', 'okay', 'good', 'fine', 'none', 'n/a', 'na', 'manual', 'manually', 'manual check',
  'check manually', 'review', 'reviewed', 'verified', 'yes', 'no', 'pass', 'passes', 'works',
  'should work', 'tbd', 'todo', 'as expected', 'works as expected',
]);

function checkVague(check) {
  const value = check.trim();
  if (!value) return 'has no check';
  if (/^inspect\s*:/i.test(value)) {
    const rest = value.replace(/^inspect\s*:/i, '').trim();
    if (!rest || VAGUE_CHECKS.has(rest.toLowerCase().replace(/[.!]+$/, ''))) {
      return 'has an empty or vague inspect clause';
    }
    return null;
  }
  const plain = value.toLowerCase().replace(/[.!]+$/, '').replace(/\s+/g, ' ');
  if (VAGUE_CHECKS.has(plain)) return `has a vague check: "${value}"`;
  if (/^(looks?|seems?) (good|fine|ok|right)$/.test(plain)) return `has a vague check: "${value}"`;
  if (/^(run|check|test) (it|this|manually|by hand)$/.test(plain)) return `has a vague check: "${value}"`;
  if (!/[a-z0-9]/i.test(value)) return 'has no executable check or inspect clause';
  return null;
}

export function parseAcceptance(description) {
  const lines = sectionLines(description, 'Acceptance');
  if (lines === null) return null;
  const rows = [];
  let previous = 0;
  for (const raw of lines) {
    const line = raw.trim();
    if (!line) continue;
    if (!/^[-*]\s+AC-/.test(line)) {
      throw new Error(`malformed acceptance row in ## Acceptance: ${line}`);
    }
    const m = /^[-*]\s+(AC-(\d+))\s*:\s*(.*?)\s+—\s+check:\s*(.*?)\s*$/.exec(line);
    if (!m) {
      const id = /^[-*]\s+(AC-(\d+))/.exec(line)?.[1] ?? line.split(/\s+/)[1] ?? line;
      throw new Error(`malformed acceptance row ${id} in ## Acceptance`);
    }
    const [, id, number, criterion, check] = m;
    const n = Number(number);
    if (!Number.isInteger(n) || n <= 0) {
      throw new Error(`malformed acceptance id ${id} in ## Acceptance`);
    }
    if (n <= previous) {
      throw new Error(`acceptance id ${id} in ## Acceptance must be unique and ascending`);
    }
    previous = n;
    if (!criterion.trim()) throw new Error(`acceptance criterion ${id} in ## Acceptance is empty`);
    const vague = checkVague(check);
    if (vague) throw new Error(`acceptance criterion ${id} in ## Acceptance ${vague}`);
    rows.push({ id, n, criterion: criterion.trim(), check: check.trim() });
  }
  if (rows.length === 0) throw new Error('## Acceptance has no acceptance criteria');
  return rows;
}

const PLACEHOLDER_APPROVALS = new Set([
  'none', 'n/a', 'na', 'nil', 'null', 'tbd', 'tba', 'todo', 'pending', 'unknown', 'yes', 'y',
  'approved', 'approval', 'ok', 'okay', 'fine', 'good', 'no', 'n', 'false', 'rejected',
  'declined', 'denied', 'disapproved', 'refused', 'not approved', 'notapproved', 'never',
  '-', '—',
]);

function amendmentApprovalPlaceholder(value) {
  const normalized = value.trim().toLowerCase().replace(/[.!?]+$/, '').replace(/\s+/g, ' ');
  return normalized === '' || PLACEHOLDER_APPROVALS.has(normalized);
}

function amendmentRowError(line) {
  const id = /^[-*]\s+(A-\d+)/.exec(line)?.[1];
  return new Error(id
    ? `malformed amendment row ${id} in ## Amendments`
    : `malformed amendment row in ## Amendments: ${line}`);
}

function parseAmendmentRow(line) {
  const parts = line.split(/\s+—\s+(?=(?:reason|pair|material|approved|digest):)/);
  if (parts.length !== 6) throw amendmentRowError(line);
  const head = /^[-*]\s+(A-(\d+))\s*:\s*(.*)$/.exec(parts[0]);
  if (!head) throw amendmentRowError(line);
  const fields = {};
  const labels = ['reason', 'pair', 'material', 'approved', 'digest'];
  for (let i = 0; i < labels.length; i++) {
    const m = new RegExp('^' + labels[i] + '\\s*:\\s*(.*)$').exec(parts[i + 1]);
    if (!m) throw amendmentRowError(line);
    fields[labels[i]] = m[1].trim();
  }
  const [, id, numberText, change] = head;
  return {
    id,
    number: Number(numberText),
    change: change.trim(),
    reason: fields.reason,
    pair: fields.pair,
    material: fields.material,
    approved: fields.approved,
    digest: fields.digest,
  };
}

export function parseAmendments(description) {
  const lines = sectionLines(description, 'Amendments');
  if (lines === null) return [];
  const rows = [];
  let previous = 0;
  for (const raw of lines) {
    const line = raw.trim();
    if (!line) continue;
    const parsed = parseAmendmentRow(line);
    const { id, number: n, change, reason, pair, material, approved, digest } = parsed;
    if (!Number.isInteger(n) || n <= 0) throw new Error(`malformed amendment id ${id} in ## Amendments`);
    if (n <= previous) throw new Error(`amendment id ${id} in ## Amendments must be unique and increasing`);
    previous = n;
    if (!change) throw new Error(`amendment ${id} in ## Amendments has no change description`);
    if (!reason) throw new Error(`amendment ${id} in ## Amendments is missing a reason`);
    if (!['request-decisions', 'plan-acceptance'].includes(pair)) {
      throw new Error(`malformed pair for amendment ${id} in ## Amendments: ${pair}`);
    }
    if (!['yes', 'no'].includes(material)) {
      throw new Error(`malformed material flag for amendment ${id} in ## Amendments: ${material}`);
    }
    if (!DIGEST_VALUE.test(digest)) {
      throw new Error(`malformed digest for amendment ${id} in ## Amendments: ${digest}`);
    }
    if (!approved) {
      throw new Error(`amendment ${id} in ## Amendments is missing an approval value`);
    }
    if (material === 'yes' && amendmentApprovalPlaceholder(approved)) {
      throw new Error(`amendment ${id} in ## Amendments is material and has no human approval`);
    }
    rows.push({ id, n, change, reason, pair, material, approved, digest });
  }
  return rows;
}

function expectedBaselineChain(baseline, amendments) {
  const expected = { ...baseline };
  for (const row of amendments) {
    if (!Object.hasOwn(expected, row.pair)) {
      throw new Error(`amendment ${row.id} in ## Amendments references ${row.pair} with no baseline digest in ## Baseline`);
    }
    expected[row.pair] = row.digest;
  }
  return expected;
}

/** Verify the baseline chain, amendment rows and acceptance list. Throws a named error on any failure. */
export function checkBaseline(description) {
  const baseline = parseBaseline(description);
  const amendments = parseAmendments(description);
  const expected = expectedBaselineChain(baseline, amendments);
  for (const pair of Object.keys(expected)) {
    const spec = BASELINE_PAIRS[pair];
    const computed = pairDigest(description, pair);
    if (computed !== expected[pair]) {
      throw new Error(`unrecorded change in ${spec.label}: expected ${expected[pair]}, computed ${computed}`);
    }
  }
  const hasAcceptance = sectionBody(description, 'Acceptance') !== null;
  let acceptance = null;
  if (hasAcceptance || Object.hasOwn(expected, 'plan-acceptance')) {
    acceptance = parseAcceptance(description);
    if (!acceptance) throw new Error('missing ## Acceptance section for the plan-acceptance baseline');
  }
  return {
    ok: true,
    baseline,
    amendments,
    acceptance: acceptance ?? [],
    digests: expected,
  };
}

function replaceSectionContent(description, title, bodyLines) {
  const text = description ?? '';
  const range = sectionRange(text, title);
  if (!range) {
    const trimmed = text.replace(/\s+$/, '');
    return `${trimmed}${trimmed ? '\n\n' : ''}## ${title}\n\n${bodyLines.join('\n')}\n`;
  }
  const lines = range.lines.map(l => l.text);
  const tail = lines.slice(range.end);
  const head = lines.slice(0, range.headingIndex + 1);
  const replacement = ['', ...bodyLines];
  const next = [...head, ...replacement, ...(tail.length ? ['', ...tail] : [''])];
  return next.join('\n');
}

function updateBaselineBlock(description, entries) {
  const baseline = sectionLines(description, 'Baseline');
  let original = {};
  if (baseline !== null) {
    // Re-read only valid existing bullets so an unrelated line is never silently dropped.
    original = parseBaseline(description);
  }
  const order = Object.keys(BASELINE_PAIRS);
  const merged = { ...original, ...entries };
  const bullets = order.filter(pair => Object.hasOwn(merged, pair))
    .map(pair => `- ${pair}: ${merged[pair]}`);
  return replaceSectionContent(description, 'Baseline', bullets);
}

/** Pure capture: return the next description and whether it changed. Fails closed on an unrecorded edit. */
export function captureBaseline(description, pairs = ['request-decisions', 'plan-acceptance']) {
  const wanted = [...new Set(pairs)];
  for (const pair of wanted) {
    if (!Object.hasOwn(BASELINE_PAIRS, pair)) throw new Error(`unknown baseline pair "${pair}"`);
  }
  const existingLines = sectionLines(description, 'Baseline');
  const existing = existingLines === null ? {} : parseBaseline(description);
  const amendments = parseAmendments(description);
  const expected = expectedBaselineChain(existing, amendments);
  for (const pair of Object.keys(existing)) {
    const computed = pairDigest(description, pair);
    if (computed !== expected[pair]) {
      throw new Error(`conflicting body edit in ${BASELINE_PAIRS[pair].label}: no recorded amendment matches the current digest`);
    }
  }
  const additions = {};
  for (const pair of wanted) {
    if (Object.hasOwn(existing, pair)) continue;
    if (pair === 'plan-acceptance') {
      const acceptance = parseAcceptance(description);
      if (!acceptance) throw new Error('missing ## Acceptance section before capturing plan-acceptance');
    }
    additions[pair] = pairDigest(description, pair);
  }
  const baselineEntries = { ...existing, ...additions };
  const effective = { ...expected, ...additions };
  if (Object.keys(additions).length === 0) {
    return { changed: false, description: description ?? '', baseline: existing, digests: effective };
  }
  const next = updateBaselineBlock(description ?? '', additions);
  return { changed: true, description: next, baseline: baselineEntries, digests: effective };
}

// ---------- plan fields ----------

function escapeReason(reason) {
  return norm(reason).replace(/[\\`*_[\]()<>#@]/g, ch => `\\${ch}`);
}

export function parseFields(description) {
  const lines = sectionLines(description, 'Fields');
  if (lines === null) throw new Error('ticket body has no ## Fields block');
  const raw = {};
  for (const line of lines) {
    const m = /^\s*[-*]\s*([a-z_]+)\s*:\s*([^\s#]+)\s*$/i.exec(line);
    if (!m) continue;
    const key = m[1].toLowerCase();
    if (!Object.hasOwn(FIELD_VALUES, key)) continue;
    if (Object.hasOwn(raw, key)) throw new Error(`duplicate ${key} entry in the ## Fields block`);
    raw[key] = m[2].toLowerCase();
  }
  for (const key of Object.keys(FIELD_VALUES)) {
    if (!Object.hasOwn(raw, key)) {
      if (Object.hasOwn(FIELD_DEFAULTS, key)) {
        raw[key] = FIELD_DEFAULTS[key];
        continue;
      }
      throw new Error(`## Fields block is missing ${key}`);
    }
  }
  return normalizeFields(raw);
}

export function updateFieldsBlock(description, key, value, reason) {
  const text = description ?? '';
  const range = sectionRange(text, 'Fields');
  if (!range) throw new Error('ticket body has no ## Fields block');
  const oldValue = parseFields(text)[key];
  const lines = range.lines.map(l => ({ ...l }));
  const bullet = new RegExp(`^(\\s*[-*]\\s*)${key}(\\s*:\\s*)[^\\n]*$`, 'mi');
  let replaced = false;
  for (let i = range.headingIndex + 1; i < range.end; i++) {
    if (lines[i].fenced) continue;
    if (bullet.test(lines[i].text)) {
      lines[i].text = lines[i].text.replace(bullet, `$1${key}$2${value}`);
      replaced = true;
      break;
    }
  }
  if (!replaced) {
    let insertAt = range.end;
    while (insertAt > range.headingIndex + 1 && lines[insertAt - 1].text.trim() === '') insertAt--;
    lines.splice(insertAt, 0, { text: `- ${key}: ${value}`, index: -1, fenced: false });
  }
  let next = lines.map(l => l.text).join('\n');
  const revision = `- ${key} ${oldValue} -> ${value}: ${escapeReason(reason)}`;
  const revRange = sectionRange(next, 'Field revisions');
  if (revRange) {
    const revLines = revRange.lines.map(l => ({ ...l }));
    let insertAt = revRange.end;
    while (insertAt > revRange.headingIndex + 1 && revLines[insertAt - 1].text.trim() === '') insertAt--;
    revLines.splice(insertAt, 0, { text: revision, index: -1, fenced: false });
    next = revLines.map(l => l.text).join('\n');
  } else {
    next = `${next.replace(/\s+$/, '')}\n\n## Field revisions\n\n${revision}`;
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
  human_implement: {
    green: 'review',
    defer: 'human_implement',
    cancel: 'cancelled',
  },
  implement: {
    green: 'review',
  },
  human_triage: {
    'continue-triage': 'triage',
    'continue-spec': 'spec',
    'continue-plan': 'plan',
    'continue-implement': 'implement',
    'continue-human_implement': 'human_implement',
    'continue-review': 'review',
    'continue-verify': 'verify',
    'continue-host': 'host',
    'continue-human_merge': 'human_merge',
    'continue-merge': 'merge',
    'continue-rollout': 'rollout',
    'continue-human_triage': 'human_triage',
    'continue-human_reply': 'human_reply',
    'human-request-returned': RETURNED,
    cancel: 'cancelled',
    defer: 'human_triage',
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
    defer: 'human_merge',
    cancel: 'cancelled',
  },
  merge: {
    merged: 'done',
    'main-merged': 'review',
    'base-merged': 'review',
    'base-merged-clean': 'merge',
    'checks-failed': 'implement',
    invalid: 'implement',
  },
  rollout: {
    deployed: 'done',
  },
  host: {
    'host-returned': RETURNED,
  },
  human_reply: {
    'reply-returned': RETURNED,
    defer: 'human_reply',
  },
  blocked: {
    unblocked: RETURNED,
  },
};

const UNIVERSAL_OUTCOMES = {
  'already-merged': 'done',
  blocked: 'blocked',
  conflict: 'implement',
  'head-mismatch': 'human_triage',
  'host-request': 'host',
  'human-request': 'human_triage',
  wait: 'human_reply',
  escalate: 'human_triage',
};

const RETURN_OUTCOME_SOURCE = {
  'host-returned': 'host',
  'reply-returned': 'human_reply',
  unblocked: 'blocked',
  'human-request-returned': 'human_triage',
};
const RETURN_HEADINGS = {
  'host-returned': 'Host request',
  'reply-returned': 'Waiting',
  unblocked: 'Blocked',
  'human-request-returned': 'Human request',
};
const RETURN_CAPABLE = new Set(Object.values(RETURN_OUTCOME_SOURCE));
const ACTIVE_STATUSES = new Set([...Object.keys(OUTCOMES), 'backlog', 'todo']);
const RETURNABLE_STATUSES = ACTIVE_STATUSES;

/** Outcomes whose generated wakeup may fire after the ticket already moved on; those are no-ops. */
const ADVANCEABLE_OUTCOMES = new Set(['already-merged', 'merged', 'conflict', 'head-mismatch']);
const ADVANCED_STATUSES = ['rollout', 'done', 'cancelled'];
const NO_SUBSTITUTE = new Set(['human_merge:approved']);
const ADVANCE_GATE_DESTINATIONS = new Set(['review', 'verify', 'human_merge', 'merge']);

export class OpenChildrenError extends Error {}

function openChildCount(context = {}) {
  const count = Number(context.openChildren ?? 0);
  return Number.isFinite(count) && count > 0 ? count : 0;
}

function isChildContext(context = {}) {
  return Boolean(context.isChild);
}

function isChildTicket(ticket) {
  return Boolean(ticket?.parent_issue_id ?? ticket?.parent_id ?? ticket?.parent);
}

function verifyRuns(fields) {
  return fields.risk === 'high' || fields.deploy === 'yes' || fields.verify === 'yes';
}

function normalizeFields(fields) {
  if (!fields || typeof fields !== 'object') throw new Error('plan fields are required');
  const out = {};
  for (const [key, allowed] of Object.entries(FIELD_VALUES)) {
    if (fields[key] === undefined || fields[key] === null || fields[key] === '') {
      if (Object.hasOwn(FIELD_DEFAULTS, key)) {
        out[key] = FIELD_DEFAULTS[key];
        continue;
      }
      throw new Error(`missing plan field "${key}"`);
    }
    const value = String(fields[key]).toLowerCase();
    if (!allowed.includes(value)) {
      throw new Error(`invalid ${key} value "${value}". Expected ${allowed.join(' or ')}.`);
    }
    out[key] = value;
  }
  return out;
}

export function outcomesFor(status) {
  if (!OUTCOMES[status]) return ACTIVE_STATUSES.has(status) ? Object.keys(UNIVERSAL_OUTCOMES) : null;
  return [...new Set([...Object.keys(OUTCOMES[status]), ...Object.keys(UNIVERSAL_OUTCOMES)])];
}

/** Pure route table with field-to-route substitution. `context.returnTo` is used only by the
 *  scoped return outcomes of host, human_reply, blocked and human_triage. */
export function computeDestination(status, outcome, fields, context = {}) {
  const f = normalizeFields(fields);
  if (!ACTIVE_STATUSES.has(status)) throw new Error(`unknown status "${status}"`);
  const table = OUTCOMES[status];
  let nominal;
  if (table && Object.hasOwn(table, outcome)) nominal = table[outcome];
  else if (Object.hasOwn(UNIVERSAL_OUTCOMES, outcome)) nominal = UNIVERSAL_OUTCOMES[outcome];
  else throw new Error(`outcome "${outcome}" is not valid from status "${status}"`);

  let dest;
  if (nominal === RETURNED) {
    let target = context.returnTo;
    if (!target && status === 'blocked') target = 'triage';
    if (!target) throw new Error(`outcome "${outcome}" from ${status} needs a return: column key in the ticket body`);
    target = String(target).toLowerCase();
    if (!RETURNABLE_STATUSES.has(target)) {
      throw new Error(`return: column "${target}" is not a returnable non-terminal column`);
    }
    dest = target;
  } else {
    dest = nominal;
  }
  if (!NO_SUBSTITUTE.has(`${status}:${outcome}`)) {
    if (dest === 'implement' && f.implement === 'human') {
      dest = 'human_implement';
    } else if (dest === 'merge') {
      if (verifyRuns(f) && status !== 'verify') {
        dest = 'verify';
      } else if (f.merge === 'human') {
        dest = 'human_merge';
      }
    } else if (dest === 'done' && outcome === 'already-merged' &&
      status !== 'merge' && status !== 'human_merge') {
      dest = 'human_triage';
    } else if (dest === 'done' && f.deploy === 'yes' &&
      (status === 'merge' || status === 'human_merge' || outcome === 'already-merged' || outcome === 'merged')) {
      if (!isChildContext(context)) dest = 'rollout';
    }
  }
  const openChildren = openChildCount(context);
  const closesParent = (status === 'merge' || status === 'human_merge') &&
    (dest === 'done' || dest === 'rollout');
  if (openChildren > 0 && (ADVANCE_GATE_DESTINATIONS.has(dest) || closesParent)) {
    throw new OpenChildrenError(`integration parent has ${openChildren} open child ticket(s) and cannot advance to "${dest}" while any child is open.`);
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
  if (st) return st === 'open' || st === 'draft';
  return !pr.closed_at;
}

/** True when an open or draft PR reports a conflict; false when it reports clean; null when the
 *  forge snapshot exposes no conflict signal (for example non-GitHub providers). */
function prConflictState(pr) {
  if (!isOpenPr(pr)) return null;
  const mergeable = String(pr.mergeable ?? '').toLowerCase();
  const stateStatus = String(pr.merge_state_status ?? '').toLowerCase();
  const mergeableState = String(pr.mergeable_state ?? '').toLowerCase();
  if (mergeable === 'conflicting' || stateStatus === 'dirty' || mergeableState === 'dirty') return true;
  if (mergeable === 'mergeable' || stateStatus === 'clean' || mergeableState === 'clean') return false;
  return null;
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
 *  pull requests and children. Rules are factory-owned, persistent/continuous, and every
 *  instruction starts with a `[factory-wakeup:<name> authority=...]` header. Active tickets keep
 *  their guard, watchers for every open or draft linked PR and open child/blocker relation after firing;
 *  the reconciler removes them only on a terminal ticket or when the PR/relation is gone. */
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
    mode: 'continuous',
    condition: null,
    instruction: canonicalGuardInstruction(),
  });

  const openPrs = pullRequests(ticketState).filter(isOpenPr);
  if (openPrs.length > 0) {
    rules.push({
      name: 'pr-conflicts',
      agentName: 'implement',
      agentId: agentId(ticketState, 'implement'),
      kind: 'event',
      eventTypes: [],
      mode: 'continuous',
      condition: { type: 'pull_request', event: 'conflicts' },
      instruction: `[factory-wakeup:pr-conflicts authority=wakeup] Linked PR conflict detected on ${ref}. Re-read \`multica issue pull-requests ${ref} --output json\`. Only if ${ref} is still in ${status} and an open or draft linked PR is conflicting on its current head, run \`just route ${ref} conflict\` to send the ticket back to implement against its base.`,
    });
    if (status === 'verify' || status === 'merge') {
      rules.push({
        name: 'pr-checks',
        agentName: status,
        agentId: agentId(ticketState, status),
        kind: 'event',
        eventTypes: [],
        mode: 'continuous',
        condition: { type: 'pull_request', event: 'checks' },
        instruction: `[factory-wakeup:pr-checks authority=column] Linked PR checks finished or failed on ${ref}. Resume the current gate's preflight or verification on ${ref}.`,
      });
    }
    const base = isChildTicket(ticket) ? 'the integration parent\'s branch' : '`main`';
    const closure = isChildTicket(ticket)
      ? 'this child ticket closes at `done` there only from merge or human_merge, and otherwise routes to human_triage for a human decision'
      : 'a root or integration parent reaches `rollout` when `deploy: yes`, otherwise `done`, only from merge or human_merge, and otherwise routes to human_triage for a human decision';
    rules.push({
      name: 'pr-merged',
      agentName: 'merge',
      agentId: agentId(ticketState, 'merge'),
      kind: 'event',
      eventTypes: [],
      mode: 'continuous',
      condition: { type: 'pull_request', event: 'merged' },
      instruction: `[factory-wakeup:pr-merged authority=wakeup] Linked PR merged on ${ref}. Perform the shared ticket-closure already-merged check and readback. Verify the PR's merged head equals the approved head, then record the squash commit SHA on ${base}, the merged head and the readback in the ticket body. Then run \`just route ${ref} already-merged\` (${closure}; on a head mismatch run \`just route ${ref} head-mismatch\`).`,
    });
  }

  const assigneeId = ticket.assignee_type === 'agent' ? ticket.assignee_id : null;
  const assignee = assigneeId && (ticketState.agents ?? []).find(a => a.id === assigneeId);
  if (assignee) {
    const openChildren = childrenList(ticketState.children).filter(c => !isTerminalRef(c));
    if (openChildren.length > 0) {
      rules.push({
        name: 'children-done',
        agentName: assignee.name,
        agentId: assigneeId,
        kind: 'event',
        eventTypes: [],
        mode: 'continuous',
        condition: { type: 'children_done' },
        instruction: `[factory-wakeup:children-done authority=wakeup] Children of ${ref} are done; if ${ref} sits in blocked, run \`just route ${ref} unblocked\` to resume the column recorded in the \`## Blocked\` block.`,
      });
    }
    for (const blocker of blockerRefs(ticket).sort((a, b) => String(a.id).localeCompare(String(b.id)))) {
      rules.push({
        name: `issue-done:${blocker.id}`,
        agentName: assignee.name,
        agentId: assigneeId,
        kind: 'event',
        eventTypes: [],
        mode: 'continuous',
        condition: { type: 'issue', issue_id: blocker.id, state: 'done' },
        instruction: `[factory-wakeup:issue-done:${blocker.id} authority=wakeup] Blocker ${blocker.label} finished; if ${ref} sits in blocked, run \`just route ${ref} unblocked\` to resume the column recorded in the \`## Blocked\` block.`,
      });
    }
  }
  return rules;
}

// ---------- reconciliation ----------

const KNOWN_RULE_NAMES = new Set(['guard', 'pr-conflicts', 'pr-checks', 'pr-merged', 'children-done']);
function knownRuleName(name) {
  return KNOWN_RULE_NAMES.has(name) || /^issue-done:.+$/.test(name);
}

function ownedWakeupName(w) {
  const instr = typeof w.instruction === 'string' ? w.instruction.trim() : '';
  const m = /^\[factory-wakeup:([^\s\]]+)\s+authority=(?:wakeup|column)\]/.exec(instr);
  if (m && knownRuleName(m[1])) return m[1];
  if (instr.startsWith('[factory-guard]')) return 'guard';
  return null;
}

function prEventName(event) {
  const name = String(event ?? 'merged');
  return name === 'checks_finished' ? 'checks' : name;
}

function conditionEqual(a, b) {
  if (!a || !b) return false;
  if ((a.type ?? '') !== (b.type ?? '')) return false;
  if (a.type === 'pull_request') return prEventName(a.event) === prEventName(b.event);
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
  if (w.paused_reason) {
    const breaker = w.paused_reason === 'loop' || w.paused_reason === 'rate';
    const guardBreaker = rule.name === 'guard' && w.paused_reason === 'max_fires';
    if (breaker || guardBreaker) return true;
    return false;
  }
  if (w.agent_id !== rule.agentId) return false;
  if (norm(w.instruction) !== norm(rule.instruction)) return false;
  if ((w.mode ?? 'once') !== (rule.mode ?? 'continuous')) return false;
  if (w.kind !== 'event') return false;
  if (rule.condition) {
    const events = w.event_types ?? [];
    if (events.length > 0) return false;
    if (!conditionEqual(w.condition, rule.condition)) return false;
    if (w.expiry_seconds != null) return false;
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
    } else if (rule.condition.type === 'children_done') {
      flags.push('--until-children-done');
    } else if (rule.condition.type === 'issue') {
      flags.push('--until-issue', rule.condition.issue_id, '--until-issue-state', rule.condition.state ?? 'done');
    }
    flags.push('--mode', rule.mode ?? 'continuous');
  } else {
    flags.push('--kind', rule.kind ?? 'event', '--event', rule.eventTypes.join(','), '--mode', rule.mode ?? 'continuous');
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
  if (!only && !TERMINAL_STATUSES.includes(issue.status)) {
    ticketState.pullRequests = cli(['issue', 'pull-requests', ticketId]);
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
      throw new Error(`expected exactly one ${rule.name} wakeup on ticket ${ticketId}; found ${matches.length}`);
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

function returnKeyFor(issue, outcome) {
  const heading = RETURN_HEADINGS[outcome];
  if (!heading) throw new Error(`outcome "${outcome}" is not a return outcome`);
  const lines = sectionLines(issue.description ?? '', heading);
  if (lines === null) {
    if (outcome === 'unblocked') return 'triage';
    throw new Error(`ticket ${issue.identifier ?? issue.id} has no ## ${heading} block`);
  }
  const matches = lines
    .map(line => /^\s*(?:[-*]\s*)?return:\s*`?([a-z][a-z0-9_]*)`?\s*$/i.exec(line))
    .filter(Boolean);
  if (matches.length > 1) {
    throw new Error(`ambiguous return: key in the ## ${heading} block`);
  }
  if (matches.length === 1) return matches[0][1].toLowerCase();
  if (outcome === 'unblocked') return 'triage';
  throw new Error(`ticket ${issue.identifier ?? issue.id} has no return: line in its ## ${heading} block`);
}

function advancedNoop(status, outcome) {
  return ADVANCEABLE_OUTCOMES.has(outcome) && ADVANCED_STATUSES.includes(status);
}

function baselinePairsForRoute(status, outcome, fields) {
  if (status === 'spec' && outcome.startsWith('go-')) return ['request-decisions'];
  if (status === 'plan' && outcome === 'complete') return ['plan-acceptance'];
  if (status === 'implement' && outcome === 'green' && fields.lane === 'fast') return ['request-decisions', 'plan-acceptance'];
  return [];
}

function writeIssueDescription(ticketId, issue, next) {
  const dir = mkdtempSync(join(process.cwd(), '.factory-flow-'));
  const cleanup = () => rmSync(dir, { recursive: true, force: true });
  const onSignal = sig => { cleanup(); process.exit(sig === 'SIGINT' ? 130 : 143); };
  process.once('exit', cleanup);
  process.once('SIGINT', onSignal);
  process.once('SIGTERM', onSignal);
  try {
    const file = join(dir, 'description.md');
    writeFileSync(file, next, { encoding: 'utf8', mode: 0o600 });
    const argv = ['issue', 'update', ticketId, '--description-file', file];
    if (issue.description_revision !== undefined) {
      argv.push('--description-base-revision', String(issue.description_revision));
    }
    cli(argv);
  } finally {
    process.removeListener('exit', cleanup);
    process.removeListener('SIGINT', onSignal);
    process.removeListener('SIGTERM', onSignal);
    cleanup();
  }
  return cli(['issue', 'get', ticketId]);
}

function verifyBaselineReadback(readback, captured, pairs, ticketLabel) {
  const recorded = parseBaseline(readback.description ?? '');
  for (const pair of pairs) {
    if (!Object.hasOwn(recorded, pair)) {
      throw new Error(`baseline capture for ${pair} did not read back on ticket ${ticketLabel}`);
    }
    if (recorded[pair] !== captured.baseline[pair]) {
      throw new Error(`baseline capture for ${pair} read back ${recorded[pair]} instead of ${captured.baseline[pair]} on ticket ${ticketLabel}`);
    }
  }
  checkBaseline(readback.description ?? '');
}

function routeCommand(ticketId, outcome) {
  if (!ticketId || !outcome) throw new Error('usage: node factory/flow.js route <ticket> <outcome>');
  const issue = cli(['issue', 'get', ticketId]);
  const returnSource = RETURN_OUTCOME_SOURCE[outcome];
  if (returnSource && issue.status !== returnSource) {
    if (!RETURN_CAPABLE.has(issue.status)) {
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
    throw new Error(`stale wakeup or invalid outcome "${outcome}" for status "${issue.status}": outcome is only valid from "${returnSource}"`);
  }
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
  if (outcome === 'conflict') {
    const prs = pullRequests(cli(['issue', 'pull-requests', ticketId]));
    const openStates = prs.filter(isOpenPr).map(prConflictState);
    if (openStates.length === 0 || openStates.includes(false)) {
      console.log(JSON.stringify({
        status: 'configured',
        ticket: issue.identifier ?? ticketId,
        from: issue.status,
        outcome,
        moved: false,
        reason: 'conflict no longer present',
      }, null, 2));
      return;
    }
  }
  const fields = parseFields(issue.description ?? '');
  const children = childrenList(cli(['issue', 'children', ticketId]));
  const context = {
    ...(returnSource ? { returnTo: returnKeyFor(issue, outcome) } : {}),
    openChildren: children.filter(c => !isTerminalRef(c)).length,
    isChild: isChildTicket(issue),
  };
  let destination;
  try {
    destination = computeDestination(issue.status, outcome, fields, context);
  } catch (err) {
    if (err instanceof OpenChildrenError) throw err;
    throw new Error(`stale wakeup or invalid outcome "${outcome}" for status "${issue.status}": ${err.message}`);
  }
  const capturePairs = baselinePairsForRoute(issue.status, outcome, fields);
  let baselineDigests = null;
  if (capturePairs.length > 0) {
    const captured = captureBaseline(issue.description ?? '', capturePairs);
    if (captured.changed) {
      const readback = writeIssueDescription(ticketId, issue, captured.description);
      verifyBaselineReadback(readback, captured, capturePairs, issue.identifier ?? ticketId);
    }
    baselineDigests = captured.digests;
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
    ...(baselineDigests ? { baseline: baselineDigests } : {}),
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
  const readback = writeIssueDescription(ticketId, issue, next);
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

const BASELINE_CAPTURE_USAGE = 'usage: node factory/flow.js baseline capture <ticket> [request-decisions|plan-acceptance|both]';
const BASELINE_CHECK_USAGE = 'usage: node factory/flow.js baseline check <ticket>';

function baselineCommand(positional) {
  const [action, ticketId, ...rest] = positional;
  if (action === 'capture') {
    if (!ticketId || rest.length > 1) throw new Error(BASELINE_CAPTURE_USAGE);
    const pairArg = rest[0];
    let pairs;
    if (!pairArg || pairArg === 'both') pairs = ['request-decisions', 'plan-acceptance'];
    else if (Object.hasOwn(BASELINE_PAIRS, pairArg)) pairs = [pairArg];
    else throw new Error(`unknown baseline pair "${pairArg}" (expected request-decisions, plan-acceptance or both)\n${BASELINE_CAPTURE_USAGE}`);
    const issue = cli(['issue', 'get', ticketId]);
    const captured = captureBaseline(issue.description ?? '', pairs);
    if (captured.changed) {
      const readback = writeIssueDescription(ticketId, issue, captured.description);
      verifyBaselineReadback(readback, captured, pairs, issue.identifier ?? ticketId);
    }
    console.log(JSON.stringify({
      status: captured.changed ? 'applied' : 'configured',
      ticket: issue.identifier ?? ticketId,
      pairs,
      digests: captured.digests,
      operations: captured.changed ? [`baseline capture ${pairs.join(' ')}`] : [],
    }, null, 2));
    return;
  }
  if (action === 'check') {
    if (!ticketId || rest.length > 0) throw new Error(BASELINE_CHECK_USAGE);
    const issue = cli(['issue', 'get', ticketId]);
    const result = checkBaseline(issue.description ?? '');
    console.log(JSON.stringify({
      status: 'ok',
      ok: true,
      ticket: issue.identifier ?? ticketId,
      digests: result.digests,
      baseline: result.baseline,
      amendments: result.amendments.map(row => row.id),
      acceptance: result.acceptance.map(row => row.id),
    }, null, 2));
    return;
  }
  if (!action) throw new Error(`${BASELINE_CAPTURE_USAGE}\n${BASELINE_CHECK_USAGE}`);
  throw new Error(`unknown baseline action "${action}" (expected capture or check)\n${BASELINE_CAPTURE_USAGE}\n${BASELINE_CHECK_USAGE}`);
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
  } else if (command === 'baseline') {
    const { positional } = parseArgs(rest);
    baselineCommand(positional);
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
