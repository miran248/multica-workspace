import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { chmodSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const ASSIGN = join(ROOT, 'factory/mcp-assign.js');

/** A stateful fake `multica` scoped by MULTICA_WORKSPACE_ID, with several workspaces. */
const FAKE = `#!/usr/bin/env node
import { readFileSync, writeFileSync } from 'node:fs';
const path = process.env.FAKE_MULTICA_STATE;
const s = JSON.parse(readFileSync(path, 'utf8'));
const save = () => writeFileSync(path, JSON.stringify(s, null, 2));
const argv = process.argv.slice(2);
const pos = [];
for (let i = 0; i < argv.length; i++) {
  const a = argv[i];
  if (a.startsWith('--')) { if (argv[i + 1] !== undefined && !argv[i + 1].startsWith('--')) i++; continue; }
  pos.push(a);
}
const wsId = process.env.MULTICA_WORKSPACE_ID ?? '';
s.calls = s.calls ?? [];
s.calls.push((wsId ? wsId + ' ' : '') + argv.join(' '));
const ws = s.workspaces.find(w => w.id === wsId);
const out = v => { process.stdout.write(JSON.stringify(v ?? {})); save(); };
const cmd = pos.slice(0, 2).join(' ');
if (cmd === 'workspace list') out(s.workspaces.map(w => ({ id: w.id, name: w.name, slug: w.slug })));
else if (!ws) { process.stderr.write('unknown workspace ' + wsId + '\\n'); process.exit(2); }
else if (cmd === 'workspace mcp' && pos[2] === 'list') out(ws.mcp_servers ?? []);
else if (cmd === 'agent list') out(ws.agents ?? []);
else if (cmd === 'agent mcp' && pos[2] === 'list') out((ws.agent_mcp ?? {})[pos[3]] ?? []);
else if (cmd === 'agent mcp' && pos[2] === 'add') {
  const server = (ws.mcp_servers ?? []).find(x => x.id === pos[4]);
  if (!server) { process.stderr.write('workspace MCP server not found\\n'); process.exit(1); }
  const list = ((ws.agent_mcp ??= {})[pos[3]] ??= []);
  if (!list.some(x => x.id === server.id)) list.push({ id: server.id, name: server.name, transport: server.transport, enabled: true });
  out(list);
} else if (cmd === 'agent mcp' && pos[2] === 'enable') {
  const list = ((ws.agent_mcp ??= {})[pos[3]] ??= []);
  const entry = list.find(x => x.id === pos[4]);
  if (!entry) { process.stderr.write('assignment not found\\n'); process.exit(1); }
  entry.enabled = true;
  out(list);
} else { process.stderr.write('fake multica: unhandled ' + argv.join(' ') + '\\n'); process.exit(3); }
`;

function stateWith(overrides = {}) {
  return {
    workspaces: [
      {
        id: 'ws-a', name: 'alpha', slug: 'alpha-slug',
        mcp_servers: [{ id: 'mcp-a-codegraph', name: 'codegraph', transport: 'stdio' }],
        agents: [{ id: 'ag-a-general', name: 'general' }, { id: 'ag-a-triage', name: 'triage' }],
        agent_mcp: {
          'ag-a-general': [{ id: 'mcp-a-codegraph', name: 'codegraph', transport: 'stdio', enabled: true }],
        },
      },
      {
        id: 'ws-b', name: 'beta', slug: 'beta-slug',
        mcp_servers: [{ id: 'mcp-b-codegraph', name: 'codegraph', transport: 'stdio' }],
        agents: [{ id: 'ag-b-implement', name: 'implement' }],
        agent_mcp: {
          'ag-b-implement': [{ id: 'mcp-b-codegraph', name: 'codegraph', transport: 'stdio', enabled: false }],
        },
      },
      {
        id: 'ws-c', name: 'gamma', slug: 'gamma-slug',
        mcp_servers: [{ id: 'mcp-c-codegraph', name: 'codegraph', transport: 'stdio' }],
        agents: [{ id: 'ag-c-scout', name: 'scout' }],
        agent_mcp: {},
      },
    ],
    calls: [],
    ...overrides,
  };
}

function fixture(t, initialState = stateWith()) {
  const dir = mkdtempSync(join(tmpdir(), 'mcp-assign-'));
  const fake = join(dir, 'multica');
  writeFileSync(fake, FAKE);
  chmodSync(fake, 0o755);
  const statePath = join(dir, 'state.json');
  writeFileSync(statePath, JSON.stringify(initialState, null, 2));
  const run = (args = []) => {
    const text = execFileSync(process.execPath, [ASSIGN, ...args], {
      env: { ...process.env, MULTICA_CLI_PATH: fake, FAKE_MULTICA_STATE: statePath },
      encoding: 'utf8', maxBuffer: 16 * 1024 * 1024,
    });
    const start = text.indexOf('\n{');
    return JSON.parse(start === -1 ? text : text.slice(start + 1));
  };
  const state = () => JSON.parse(readFileSync(statePath, 'utf8'));
  return { run, state, statePath };
}

test('mcp-assign converges every workspace by default and a repeat run is a no-op', t => {
  const f = fixture(t);
  const plan = f.run(['--dry-run']);
  assert.equal(plan.status, 'pending');
  assert.deepEqual(plan.operations.sort(), [
    'alpha/triage: add codegraph',
    'beta/implement: enable codegraph',
    'gamma/scout: add codegraph',
  ]);
  assert.equal(f.state().workspaces[0].agent_mcp['ag-a-triage'], undefined, 'dry run writes nothing');

  const applied = f.run();
  assert.equal(applied.status, 'applied');
  assert.equal(applied.mode, 'apply');
  assert.deepEqual(applied.operations.sort(), [
    'alpha/triage: add codegraph',
    'beta/implement: enable codegraph',
    'gamma/scout: add codegraph',
  ]);
  const s = f.state();
  const alpha = s.workspaces.find(w => w.id === 'ws-a');
  const beta = s.workspaces.find(w => w.id === 'ws-b');
  const gamma = s.workspaces.find(w => w.id === 'ws-c');
  assert.equal(alpha.agent_mcp['ag-a-general'][0].enabled, true, 'already enabled assignment is left alone');
  assert.ok(alpha.agent_mcp['ag-a-triage'].some(x => x.id === 'mcp-a-codegraph' && x.enabled));
  assert.ok(beta.agent_mcp['ag-b-implement'].some(x => x.id === 'mcp-b-codegraph' && x.enabled));
  assert.ok(gamma.agent_mcp['ag-c-scout'].some(x => x.id === 'mcp-c-codegraph' && x.enabled));
  assert.deepEqual(alpha.agent_mcp['ag-a-general'].map(x => x.enabled), [true],
    'no duplicate assignment is created');

  s.calls = [];
  writeFileSync(f.statePath, JSON.stringify(s, null, 2));
  const again = f.run();
  assert.equal(again.status, 'configured');
  assert.deepEqual(again.operations, []);
  const calls = f.state().calls;
  assert.ok(!calls.some(c => c.includes('agent mcp add') || c.includes('agent mcp enable')),
    'a repeat run only reads');
});

test('mcp-assign selects workspaces by name or ID and rejects unknown selectors', t => {
  const f = fixture(t);
  const selected = f.run(['alpha', 'ws-b']);
  assert.equal(selected.status, 'applied');
  assert.deepEqual(selected.workspaces.map(w => w.name).sort(), ['alpha', 'beta']);
  assert.ok(selected.operations.includes('alpha/triage: add codegraph'));
  assert.ok(selected.operations.includes('beta/implement: enable codegraph'));
  assert.ok(!selected.operations.some(op => op.startsWith('gamma/')));
  const gamma = f.state().workspaces.find(w => w.id === 'ws-c');
  assert.equal(gamma.agent_mcp['ag-c-scout'], undefined, 'unselected workspace is untouched');

  const before = JSON.stringify(f.state().workspaces.map(w => ({ id: w.id, agent_mcp: w.agent_mcp })));
  assert.throws(() => f.run(['missing-workspace']),
    err => /workspace not found: missing-workspace/.test(String(err.stderr || err.message)));
  assert.throws(() => f.run(['alpha-slug']),
    err => /workspace not found: alpha-slug/.test(String(err.stderr || err.message)),
    'only workspace names and IDs select, not slugs');
  assert.equal(JSON.stringify(f.state().workspaces.map(w => ({ id: w.id, agent_mcp: w.agent_mcp }))), before);
});

test('mcp-assign fails clearly before any write when a workspace library lacks a declared server', t => {
  const state = stateWith();
  state.workspaces.find(w => w.id === 'ws-b').mcp_servers = [];
  const f = fixture(t, state);
  const before = JSON.stringify(f.state().workspaces.map(w => ({ id: w.id, agent_mcp: w.agent_mcp })));
  assert.throws(() => f.run(),
    err => /workspace beta \(ws-b\) MCP library has no codegraph entry/.test(String(err.stderr || err.message)));
  assert.equal(JSON.stringify(f.state().workspaces.map(w => ({ id: w.id, agent_mcp: w.agent_mcp }))), before,
    'no workspace is written when any selected workspace lacks the declared server');
});
