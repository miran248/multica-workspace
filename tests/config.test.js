import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { isDaemonSidecarPath } from './prose.js';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const cfg = JSON.parse(readFileSync(join(ROOT, 'factory/config.json'), 'utf8'));

test('every agent-handled column has its own actor and every declared file exists', () => {
  const agentColumns = cfg.columns.filter(c => c.actor);
  const actors = agentColumns.map(c => c.actor);
  assert.equal(new Set(actors).size, actors.length, 'each agent-handled column has its own actor');
  const agentNames = new Set(cfg.agents.map(a => a.name));
  for (const actor of actors) assert.ok(agentNames.has(actor), `unknown column actor: ${actor}`);
  for (const col of cfg.columns) {
    if (!col.system && !col.actor && !/^human_/.test(col.key)) {
      assert.fail(`${col.key}: non-system column needs an actor or a human_ prefix`);
    }
  }
  for (const a of cfg.agents) {
    assert.ok(existsSync(join(ROOT, 'factory', a.instructions)), `${a.name}: missing brief ${a.instructions}`);
  }
  for (const s of cfg.skills) {
    assert.ok(s.name && s.content, 'skill needs a name and content path');
    assert.ok(existsSync(join(ROOT, 'factory', s.content)), `skill ${s.name}: missing ${s.content}`);
    for (const a of s.agents ?? []) assert.ok(agentNames.has(a), `skill ${s.name}: unknown agent ${a}`);
  }
});

test('the declaration derives the terminal and idling column sets', () => {
  const terminal = cfg.columns.filter(c => c.terminal).map(c => c.key).sort();
  assert.deepEqual(terminal, ['cancelled', 'done'], 'terminal columns are declared terminal');
  for (const key of terminal) {
    const col = cfg.columns.find(c => c.key === key);
    assert.equal(col.system, true, `${key}: terminal column keeps the system declaration`);
  }
  const idling = cfg.columns.filter(c => !c.terminal && !c.actor).map(c => c.key).sort();
  assert.deepEqual(idling, ['backlog', 'human_implement', 'human_merge',
    'human_reply', 'human_triage', 'todo'], 'idling is derived as non-terminal columns without an actor');
  assert.ok(!cfg.columns.some(c => c.key === 'blocked'),
    'the Change workflow drops the built-in blocked column');
  const reply = cfg.columns.find(c => c.key === 'human_reply');
  assert.equal(reply.member, true, 'human_reply is member-handled');
  assert.equal(reply.actor, undefined, 'human_reply has no agent actor');
  assert.equal(reply.next, undefined, 'human_reply has no fixed next column');
  assert.equal(reply.instructions, 'columns/human_reply.md');
  assert.ok(existsSync(join(ROOT, 'factory', reply.instructions)), 'human_reply brief exists');
});

test('the integration-parent skill is factory-local and bound to the normal-flow actors that can own a parent', () => {
  const skill = cfg.skills.find(s => s.name === 'integration-parent');
  assert.ok(skill, 'the factory-local integration-parent skill is declared');
  assert.equal(skill.content, 'skills/integration-parent/SKILL.md');
  const bound = new Set(skill.agents ?? []);
  for (const name of ['general', 'triage', 'spec', 'plan', 'implement', 'review', 'verify', 'merge', 'rollout']) {
    assert.ok(bound.has(name), `integration-parent skill is bound to ${name}`);
  }
  for (const name of ['host', 'research', 'scout', 'security', 'docs', 'debug']) {
    assert.ok(!bound.has(name), `integration-parent skill is not bound to ${name}`);
  }
  assert.ok(!cfg.skills.some(s => s.name === 'epic'), 'the renamed epic skill is not declared');
  assert.ok(!cfg.columns.some(c => c.key === 'epic' || c.actor === 'epic'), 'no epic column is declared');
  assert.ok(!cfg.agents.some(a => a.name === 'epic'), 'no epic actor is declared');
});

test('the project skill is factory-local and bound to general, spec, plan and review', () => {
  const project = cfg.skills.find(s => s.name === 'project');
  assert.ok(project, 'the factory-local project skill is declared');
  assert.equal(project.content, 'skills/project/SKILL.md');
  assert.deepEqual([...(project.agents ?? [])].sort(),
    ['general', 'plan', 'review', 'spec'], 'project binds general, spec, plan and review');
  assert.match(project.description, /human asks in chat/i);
  assert.match(project.description,
    /destination doc[\s\S]*domain map[\s\S]*initiatives[\s\S]*epics[\s\S]*change tickets/i);
  assert.ok(!cfg.columns.some(c => c.key === 'project' || c.actor === 'project'), 'no project column is declared');
  assert.ok(!cfg.agents.some(a => a.name === 'project'), 'no project actor is declared');
});

test('agent columns keep route_by_instructions beside the flow route table', () => {
  for (const col of cfg.columns.filter(c => c.actor)) {
    assert.equal(col.route_by_instructions, true, `${col.key}: agent columns stay route_by_instructions`);
  }
  const flow = readFileSync(join(ROOT, 'factory/flow.js'), 'utf8');
  assert.match(flow, /export function computeDestination\(status, outcome, fields/);
  assert.match(flow, /export function desiredWakeups\(ticketState\)/);
});

test('autopilot specs do not declare workspace-owned status', () => {
  for (const ap of cfg.autopilots) {
    assert.equal(Object.hasOwn(ap, 'status'), false, `${ap.title} must not declare status`);
  }
});

test('the declaration declares only live autopilot prompts and no removed sweep autopilot', () => {
  assert.deepEqual(cfg.autopilots.map(ap => ap.title), ['Factory sync'],
    'the removed sweep autopilot is not declared');
  for (const ap of cfg.autopilots) {
    assert.ok(ap.prompt, `${ap.title}: declares a prompt`);
    assert.ok(existsSync(join(ROOT, 'factory', ap.prompt)), `${ap.title}: missing prompt ${ap.prompt}`);
  }
});

test('the declaration hardcodes no project binding', () => {
  assert.equal(Object.hasOwn(cfg, 'projects'), false, 'projects must come only from --project');
});

test('the retirement declaration covers the complete legacy skill and label set', () => {
  for (const name of ['code-review', 'epic', 'pr', 'retro', 'setup-multica-project', 'to-spec', 'to-tickets', 'wayfinder']) {
    assert.ok(cfg.retire.skills.includes(name), `retire.skills is missing ${name}`);
  }
  for (const name of ['has-loop', 'wayfinder:map', 'wayfinder:research', 'wayfinder:prototype', 'wayfinder:grilling', 'wayfinder:task']) {
    assert.ok(cfg.retire.labels.includes(name), `retire.labels is missing ${name}`);
  }
});

test('the factory-local idea skill is declared only for general', () => {
  const idea = cfg.skills.find(s => s.name === 'idea');
  assert.ok(idea, 'the idea skill is declared');
  assert.equal(idea.content, 'skills/idea/SKILL.md');
  assert.deepEqual(idea.agents, ['general'], 'the idea skill binds only to general');
});

test('the repository keeps its zero-dependency posture and Node stdlib imports', () => {
  const pkg = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8'));
  for (const key of ['dependencies', 'devDependencies', 'optionalDependencies', 'peerDependencies',
    'bundleDependencies', 'bundledDependencies']) {
    assert.equal(pkg[key], undefined, `package.json declares no ${key}`);
  }
  const sources = [];
  const skip = new Set(['node_modules', '.git', '.codegraph', '.local', '.venv', '__pycache__']);
  const walk = dir => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const full = join(dir, entry.name);
      const rel = relative(ROOT, full).replaceAll('\\', '/');
      if (skip.has(entry.name) || isDaemonSidecarPath(rel)) continue;
      if (entry.isDirectory()) walk(full);
      else if (/\.[cm]?js$/.test(entry.name)) sources.push(full);
    }
  };
  walk(ROOT);
  assert.ok(sources.length > 0, 'the repository has scripts and tests to check');
  const patterns = [
    ['static import', /\bimport\s+(?:[^'"`]*?\s+from\s+)?['"`]([^'"`]+)['"`]/g],
    ['re-export', /\bexport\s+[^'"`]*?\s+from\s+['"`]([^'"`]+)['"`]/g],
    ['dynamic import', /\bimport\s*\(\s*['"`]([^'"`]+)['"`]/g],
    ['require', /\brequire\s*\(\s*['"`]([^'"`]+)['"`]/g],
  ];
  const dynamicLoader = ['create', 'Require'].join('');
  for (const full of sources) {
    const rel = relative(ROOT, full).replaceAll('\\', '/');
    const source = readFileSync(full, 'utf8');
    assert.ok(!source.includes(dynamicLoader), `${rel}: uses a dynamic require loader`);
    for (const [label, re] of patterns) {
      for (const m of source.matchAll(re)) {
        const spec = m[1];
        assert.ok(spec.startsWith('node:') || spec.startsWith('.'),
          `${rel}: ${label} loads only node: builtins or relative modules, found ${spec}`);
      }
    }
  }
});

test('factory skill directories, agent briefs and column briefs match the declaration', () => {
  const localSkills = cfg.skills.filter(s => s.content.startsWith('skills/'));
  const skillDirs = readdirSync(join(ROOT, 'factory/skills'), { withFileTypes: true })
    .filter(e => e.isDirectory()).map(e => e.name).sort();
  assert.deepEqual(skillDirs, localSkills.map(s => s.name).sort(),
    'factory/skills directories match the declared factory-local skills');
  for (const skill of localSkills) {
    assert.equal(skill.content, `skills/${skill.name}/SKILL.md`, `${skill.name}: content path matches its directory`);
    const raw = readFileSync(join(ROOT, 'factory', skill.content), 'utf8');
    const name = /^---\n[\s\S]*?^name:\s*(.+)$/m.exec(raw)?.[1]?.trim().replace(/^["']|["']$/g, '');
    assert.equal(name, skill.name, `${skill.name}: frontmatter name matches the declaration`);
  }
  const agentFiles = readdirSync(join(ROOT, 'factory/agents')).filter(f => f.endsWith('.md')).sort();
  const declaredAgents = [...new Set(['_shared.md', ...cfg.agents.map(a => a.instructions)])]
    .map(p => p.replace(/^agents\//, '')).sort();
  assert.deepEqual(agentFiles, declaredAgents, 'factory/agents files match the declared briefs and shared brief');
  const columnFiles = readdirSync(join(ROOT, 'factory/columns')).filter(f => f.endsWith('.md')).sort();
  const declaredColumns = cfg.columns.filter(c => c.instructions)
    .map(c => c.instructions.replace(/^columns\//, '')).sort();
  assert.deepEqual(columnFiles, declaredColumns, 'factory/columns files match the declared column briefs');
});

test('catalogue skills match the manifest, notice and bindings', () => {
  const manifest = JSON.parse(readFileSync(join(ROOT, 'skills/manifest.json'), 'utf8'));
  const ids = manifest.skills.map(s => s.logical_id).sort();
  const dirs = readdirSync(join(ROOT, 'skills'), { withFileTypes: true })
    .filter(e => e.isDirectory()).map(e => e.name).sort();
  assert.deepEqual(dirs, ids, 'skills directories match the manifest logical ids');
  const notice = readFileSync(join(ROOT, 'NOTICE'), 'utf8');
  assert.ok(notice.includes(manifest.provenance.commit), 'NOTICE records the manifest provenance commit');
  assert.ok(notice.includes(manifest.provenance.license), 'NOTICE records the manifest provenance license');
  for (const id of ids) {
    assert.ok(notice.includes(id), `NOTICE lists ${id}`);
    const raw = readFileSync(join(ROOT, 'skills', id, 'SKILL.md'), 'utf8');
    const name = /^---\n[\s\S]*?^name:\s*(.+)$/m.exec(raw)?.[1]?.trim().replace(/^["']|["']$/g, '');
    assert.equal(name, id, `${id}: catalogue frontmatter name matches its directory`);
    assert.ok(cfg.skills.some(s => s.content === `../skills/${id}/SKILL.md`),
      `${id}: the declaration binds the catalogue skill`);
  }
  const boundCatalogue = cfg.skills.filter(s => s.content.startsWith('../skills/'))
    .map(s => s.content.replace(/^\.\.\/skills\//, '').replace(/\/SKILL\.md$/, '')).sort();
  assert.deepEqual(boundCatalogue, ids, 'the declaration binds every catalogue skill and no other');
});

test('release metadata records one current version', () => {
  const version = readFileSync(join(ROOT, '.github/version.txt'), 'utf8').trim();
  const manifest = JSON.parse(readFileSync(join(ROOT, '.github/release-please-manifest.json'), 'utf8'));
  assert.equal(manifest['.'], version, 'release-please manifest matches version.txt');
  const changelog = readFileSync(join(ROOT, 'CHANGELOG.md'), 'utf8');
  const headings = [...changelog.matchAll(/^## \[([^\]]+)\]/gm)].map(m => m[1]);
  assert.ok(headings.length > 0, 'CHANGELOG.md has version headings');
  assert.equal(headings[0], version, 'CHANGELOG.md leads with the current version');
});
