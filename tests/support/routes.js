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
    members: [{ user_id: id(3), role: 'owner', name: 'miran' }],
  };
}

export function ticket(overrides = {}) {
  return {
    id: id(500), identifier: 'MIR-1', status: 'in_progress', title: 'A fixture ticket',
    assignee_type: 'agent', assignee_id: agentId('implementer'), description: '', ...overrides,
  };
}

/** One record as the template posts it: a four-line fence inside a comment. */
export const fence = ({ status, role, reason, from }) =>
  ['```route', `status:${status}`, `role:${role}`, `reason:${reason}`, `from:${from}`, '```'].join('\n');

let sequence = 0;
export const comment = (content, created_at = '2026-12-10T00:00:00Z') =>
  ({ id: id(900 + (sequence++)), content, created_at });

export const record = (status, role, reason, from) => comment(`## WHAT\n\nfixture\n\n${fence({ status, role, reason, from })}\n`);

const WRITE_ACTIONS = new Set(['status', 'assign', 'property']);

/** A run a comment started may reply under its trigger and may not post a top-level comment;
 *  `commentTriggered` is that run, and the double refuses the same write the platform refuses. */
export function platformDouble({ issue = ticket(), comments = [], agents = seats().agents, members = seats().members, commentTriggered = false } = {}) {
  const calls = [];
  const state = { issue: { ...issue }, comments: [...comments], properties: {} };
  const runner = (workspace, ...args) => {
    calls.push(args);
    const [entity, action, sub] = args;
    const flag = name => { const index = args.indexOf(`--${name}`); return index < 0 ? null : args[index + 1]; };
    if (entity === 'issue' && action === 'get') return { ...state.issue };
    if (entity === 'issue' && action === 'comment' && sub === 'list') return state.comments;
    if (entity === 'issue' && action === 'comment' && sub === 'add') {
      if (commentTriggered && !flag('parent'))
        throw new Error('Request conflict: comment-triggered tasks cannot create top-level comments; set parent_id (--parent) to the trigger comment');
      const content = readFileSync(flag('content-file'), 'utf8');
      const posted = { ...comment(content), parent_id: flag('parent') };
      state.comments.push(posted);
      return { id: posted.id };
    }
    if (entity === 'issue' && action === 'status') {
      state.issue.status = args[3];
      return { ...state.issue };
    }
    if (entity === 'issue' && action === 'assign') {
      if (args.includes('--unassign')) { state.issue.assignee_id = null; state.issue.assignee_type = null; }
      else {
        state.issue.assignee_id = flag('to-id');
        state.issue.assignee_type = agents.some(agent => agent.id === flag('to-id')) ? 'agent' : 'member';
      }
      return { ...state.issue };
    }
    if (entity === 'issue' && action === 'property') {
      if (sub === 'set') state.properties[flag('name')] = flag('value');
      if (sub === 'unset') delete state.properties[flag('name')];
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
