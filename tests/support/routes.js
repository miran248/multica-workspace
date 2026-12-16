// Route fixtures: a ticket, its seats and its records, plus a platform double that records the
// writes a plan makes. The table, the budgets and the catalogue are read from the repository —
// nothing here restates a row, a status or a budget.
import { readFileSync } from 'node:fs';
import { ROLES } from '../../scripts/config.js';
import { id } from './platform.js';

export const agentId = name => id(100 + ROLES.indexOf(name));

export function seats() {
  return {
    agents: ROLES.map(name => ({ id: agentId(name), name })),
    human: id(3),
    members: [{ user_id: id(3), role: 'owner', name: 'owner' }],
  };
}

export function ticket(overrides = {}) {
  return {
    id: id(500), identifier: 'MIR-1', status: 'in_progress', title: 'A fixture ticket',
    assignee_type: 'agent', assignee_id: agentId('implementer'), description: '', revision: 7, ...overrides,
  };
}

/** One record as the template posts it: the line, on the comment's first line, and no note. */
export const line = ({ event, from, to, mention }) => {
  const pair = from?.status ? `${from.status}/${from.role}` : 'none';
  const head = `**${event}** · \`${pair}\` → \`${to}\``;
  return mention ? `${head} · ${mention}` : head;
};

let sequence = 0;
export const comment = (content, created_at = '2026-12-10T00:00:00Z') =>
  ({ id: id(900 + (sequence++)), content, created_at });

export const record = row => comment(`${line(row)}\n`);

const WRITE_ACTIONS = new Set(['status', 'assign', 'property']);

/** A run a comment started may reply under its trigger and may not post a top-level comment;
 *  `commentTriggered` is that run, and the double refuses the same write the platform refuses. The
 *  run list is the reader's own input: `runs` is what `issue runs` answers — a list, or a function of
 *  the ticket id — and `task` names the one run this process is executing. `messages` is one run's
 *  own log by run id, the second read `just measure` makes. `children` and `links` are the two reads
 *  `just ticket` makes beside the ticket and its comments, and `parent` is the ticket `issue get`
 *  answers for a read of the parent's key — the double refuses any other reference, as the platform
 *  does. */
export function platformDouble({ issue = ticket(), comments = [], commentsFor = {}, agents = seats().agents, members = seats().members, commentTriggered = false, noAgentRoute = false, runs = [], timeline = [], messages = {}, children = { stages: [] }, links = [], parent = null } = {}) {
  const calls = [];
  const state = { issue: { ...issue }, comments: [...comments], properties: {} };
  // The epic's children are the promotion's own targets: a close writes each child's row, so the
  // double answers a child's `issue get` and moves that child rather than the epic it was read from.
  const childIssues = () => (children?.stages ?? []).flatMap(stage => stage.issues ?? []).concat(children?.unstaged ?? []);
  const held = reference => [state.issue, parent, ...childIssues()].find(item => item && [item.id, item.identifier].includes(reference));
  const bump = item => { item.revision = Number(item.revision ?? 0) + 1; };
  // Every write moves the ticket, as the platform's does: the row reads the revision before it
  // posts, so a stale plan is refused rather than half-applied.
  const moved = () => bump(state.issue);
  const runner = (workspace, ...args) => {
    calls.push(args);
    const [entity, action, sub] = args;
    const flag = name => { const index = args.indexOf(`--${name}`); return index < 0 ? null : args[index + 1]; };
    if (entity === 'issue' && action === 'get') {
      const found = held(sub);
      if (found) return { ...found };
      throw new Error(`Missing issue ${sub}`);
    }
    if (entity === 'issue' && action === 'runs') return structuredClone(typeof runs === 'function' ? runs(sub) : runs);
    if (entity === 'issue' && action === 'timeline') return structuredClone(typeof timeline === 'function' ? timeline(sub) : timeline);
    if (entity === 'issue' && action === 'run-messages') return structuredClone(messages[sub] ?? []);
    if (entity === 'issue' && action === 'children') return structuredClone(children);
    if (entity === 'issue' && action === 'pull-requests') return { pull_requests: structuredClone(links) };
    if (entity === 'issue' && action === 'comment' && sub === 'list') return structuredClone(commentsFor[args[3]] ?? state.comments);
    if (entity === 'issue' && action === 'comment' && sub === 'add') {
      if (commentTriggered && !flag('parent'))
        throw new Error('Request conflict: comment-triggered tasks cannot create top-level comments; set parent_id (--parent) to the trigger comment');
      const content = readFileSync(flag('content-file'), 'utf8');
      const posted = { ...comment(content), parent_id: flag('parent') };
      state.comments.push(posted);
      moved();
      // 0.15.1 reports a comment that triggers no agent on the response and stderr; the response
      // shape is modelled here so a row proves it treats the diagnostic as output and not a block.
      return { id: posted.id, ...(noAgentRoute ? { no_agent_route: true } : {}) };
    }
    if (entity === 'issue' && action === 'status') {
      const target = held(args[2]) ?? state.issue;
      target.status = args[3];
      bump(target);
      return { ...target };
    }
    if (entity === 'issue' && action === 'assign') {
      const target = held(args[2]) ?? state.issue;
      if (args.includes('--unassign')) { target.assignee_id = null; target.assignee_type = null; }
      else {
        target.assignee_id = flag('to-id');
        target.assignee_type = agents.some(agent => agent.id === flag('to-id')) ? 'agent' : 'member';
      }
      bump(target);
      return { ...target };
    }
    if (entity === 'issue' && action === 'property') {
      if (sub === 'set') state.properties[flag('name')] = flag('value');
      if (sub === 'unset') delete state.properties[flag('name')];
      moved();
      return {};
    }
    if (entity === 'agent' && action === 'list') return { agents };
    if (entity === 'workspace' && action === 'member' && sub === 'list') return { members };
    throw new Error(`Unexpected command ${args.join(' ')}`);
  };
  const writes = () => calls.filter(([entity, action, sub]) =>
    (entity === 'issue' && WRITE_ACTIONS.has(action)) || (entity === 'issue' && action === 'comment' && sub === 'add'));
  return { runner, calls, state, writes };
}
