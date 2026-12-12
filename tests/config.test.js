import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT, ROLES, readJSON, resolve, syntheticBinding } from '../scripts/config.js';
import { render } from '../scripts/deploy.js';
import { resolveWorkspace } from '../scripts/workspace.js';
import { fixture, PI_RUNTIME, DSH_RUNTIME } from './support/helpers.js';
import { id } from './support/platform.js';

test('the shared contract reaches every role and the linked PR owns the handoff', t => {
  const f = fixture(t), resolved = resolve(f.binding, f.root);
  for (const role of ROLES) {
    const text = render(role, f.binding, f.root);
    assert.match(text, /^## Delivery$/m, role);
    assert.match(text, /^## Handoffs$/m, role);
    assert.match(text, /Conventional Commits `type\(scope\): summary, TICKET`/, role);
    assert.match(text, /summary, TICKET/, role);
    assert.match(text, /Linked PR is the handoff/, role);
    assert.match(text, /The body is rendered, never written/, role);
    assert.match(text, /move or merge last/, role);
    assert.doesNotMatch(text, /[Aa]rm auto-merge/, role);
  }
  assert.match(render('reviewer', f.binding, f.root), /a moved head or a moved base invalidates the verdict/);
  assert.match(render('reviewer', f.binding, f.root), /exit rule/);
  assert.doesNotMatch(render('reviewer', f.binding, f.root), /awaiting_merge/);
  assert.match(render('planner', f.binding, f.root), /Own the epic/);
  assert.match(render('planner', f.binding, f.root), /routes\/table\.json/);
  assert.match(render('planner', f.binding, f.root), /just promote/);
  assert.match(render('implementer', f.binding, f.root), /reviewable PR/);
  for (const role of ROLES) assert.doesNotMatch(readFileSync(join(ROOT, `roles/${role}.md`), 'utf8'), /Coordinator|squad/, role);
  assert.deepEqual(Object.keys(resolved.shared.workflows), ['factory']);
  assert.equal(resolved.shared.catalog.timezone, 'UTC');
  assert.equal(resolved.sync.timezone, 'UTC');
});

// A bare path in a brief is a path in the configuration repository. The seat's checkout is usually
// another repository — `miner`, `lbb-kubernetes-manifests` — so a brief that names `routes/table.json`
// and no way to read it leaves the citation dead. One carrier in the shared contract, naming the
// rendered repository by its owner/name rather than a placeholder, and the command that reads it.
const CITATION_PINS = [
  'A bare path in this brief is a path in `{{repository_slug}}`',
  '`gh api -H \'Accept: application/vnd.github.raw\' repos/{{repository_slug}}/contents/<path>`',
];
const citationViolations = briefs => Object.entries(briefs).flatMap(([role, text]) =>
  CITATION_PINS.filter(pin => !text.includes(pin)).map(pin => `${role}: no ${pin}`));

test('every brief resolves a bare path to the named configuration repository, and reads it', t => {
  const f = fixture(t), slug = new URL(f.binding.repository).pathname.slice(1);
  const briefs = Object.fromEntries(ROLES.map(role => [role, render(role, f.binding, f.root)]));
  // The rendered brief names this catalog's own owner/name: no `<owner>/<repo>` placeholder survives.
  for (const [role, text] of Object.entries(briefs)) {
    assert.ok(text.includes(`A bare path in this brief is a path in \`${slug}\``), role);
    assert.ok(text.includes(`repos/${slug}/contents/<path>`), role);
    assert.doesNotMatch(text, /repos\/<owner>\/<repo>/, role);
  }
  // The rule lives once, in the shared contract, and it is a template: the source names no repo.
  const shared = readFileSync(join(ROOT, 'shared/instructions.md'), 'utf8');
  for (const pin of CITATION_PINS) assert.ok(shared.includes(pin), pin);
  assert.ok(!shared.includes(slug), 'the shared contract bakes one workspace\'s repository');
  // A brief that lost the line is a citation nobody can resolve.
  assert.notDeepEqual(citationViolations({ ...briefs,
    general: briefs.general.replace(`A bare path in this brief is a path in \`${slug}\``, 'A path in this brief is a path') }), []);
  // The command carries the raw accept header: the contents API's default body is base64 JSON.
  assert.notDeepEqual(citationViolations({ ...briefs,
    planner: briefs.planner.replace(`repos/${slug}/contents/<path>`, 'repos/<owner>/<repo>/contents/<path>') }), []);
  // The slug is derived, so a clone URL and a trailing slash name the same repository.
  for (const repository of [`${f.binding.repository}.git`, `${f.binding.repository}/`])
    assert.match(render('general', { ...f.binding, repository }, f.root), new RegExp(`repos/${slug}/contents/<path>`));
});

test('the catalog declares no document and no contract stores a link', t => {
  const f = fixture(t);
  assert.deepEqual(readJSON(join(f.root, 'templates/default.json')).documents, {});
  assert.equal(existsSync(join(f.root, 'templates/handoff.md')), false);
  for (const role of ROLES) {
    const text = render(role, f.binding, f.root);
    assert.doesNotMatch(text, /templates\/handoff\.md/, role);
  }
  assert.doesNotMatch(readFileSync(join(ROOT, 'shared/instructions.md'), 'utf8'), /https?:\/\//);
});

test('the rendered shared contract links issue references to the workspace base', () => {
  const binding = syntheticBinding();
  for (const role of ROLES) {
    const text = render(role, binding);
    assert.match(text, /https:\/\/multica\.ai\/validation\/issues\/MIR-123/, role);
    assert.match(text, /bare keys only in a commit subject, PR title or branch/, role);
    assert.doesNotMatch(text, /workspace get|workspace member/, role);
  }
  const selfHosted = render('general', { ...binding, app_url: 'https://app.example.test' });
  assert.match(selfHosted, /https:\/\/app\.example\.test\/validation\/issues\/MIR-123/);
  assert.doesNotMatch(selfHosted, /multica\.ai/);
});

test('the live binding takes the app origin from the flag, then the environment, then the default', t => {
  const f = fixture(t);
  const runner = (...args) => f.runner(...args);
  const appUrlOf = options => resolveWorkspace({ root: f.root, runner, repository: 'https://github.com/acme/catalog', ...options }).binding.app_url;
  assert.equal(appUrlOf({ appUrl: 'https://app.example.test' }), 'https://app.example.test');
  process.env.MULTICA_APP_URL = 'https://env.example.test';
  t.after(() => { delete process.env.MULTICA_APP_URL; });
  assert.equal(appUrlOf({}), 'https://env.example.test');
  assert.equal(appUrlOf({ appUrl: 'https://app.example.test' }), 'https://app.example.test');
  delete process.env.MULTICA_APP_URL;
  assert.equal(appUrlOf({}), 'https://multica.ai');
});

test('no role launches foreground or focus-stealing work', t => {
  const f = fixture(t);
  for (const role of ROLES) {
    const text = render(role, f.binding, f.root);
    assert.match(text, /^## Launching$/m, role);
    assert.match(text, /never foreground/, role);
    assert.match(text, /detached/, role);
    assert.match(text, /windows non-activating and unfocused/, role);
  }
});

test('the rendered approval line uses the owner user IDs and the origin, never a stored identity', t => {
  const f = fixture(t), general = render('general', f.binding, f.root);
  assert.match(general, new RegExp(`Workspace approval owner \\(user ID\\): ${id(3)}`));
  assert.match(general, /Configuration source: https:\/\/github\.com\/example\/multica-workspace\./);
  const multi = { ...f.binding, owner_ids: [id(3), id(4)] };
  assert.match(render('general', multi, f.root), /Workspace approval owners \(user IDs\): .*; the first receives autopilot reports/);
});

test('shared autopilot templates carry no catalog identity and no stale repository URL', () => {
  const catalog = readJSON(join(ROOT, 'templates/default.json'));
  const uuid = /[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}/i;
  for (const [key, path] of Object.entries(catalog.autopilots)) {
    const definition = readJSON(join(ROOT, path));
    const prompt = readFileSync(join(ROOT, definition.prompt), 'utf8');
    assert.doesNotMatch(prompt, uuid, `${key} embeds a workspace ID`);
    assert.doesNotMatch(prompt, /https?:\/\/github\.com\//, `${key} hardcodes a repository URL`);
    // The sync control reconciles this catalog, so it needs the live origin; a sweep is
    // workspace-local and must not acquire one.
    if (definition.parameters.includes('repository')) {
      assert.match(prompt, /\{\{repository\}\}/, `${key} asks the run for its own origin`);
      assert.match(prompt, /just sync/);
    } else {
      assert.deepEqual(definition.parameters, [], `${key} carries no parameters`);
      assert.doesNotMatch(prompt, /\{\{/, `${key} leaves an unapproved parameter`);
    }
  }
});

for (const [name, mutate] of Object.entries({
  unknown: binding => { binding.typo = true; },
  'manifest override': binding => { binding.agent_overrides = { general: { model: 'fallback' } }; },
  'legacy runtime key': binding => { binding.runtime_id = id(2); },
  'non-uuid workspace': binding => { binding.workspace_id = 7; },
  'catalog selector': binding => { binding.catalog = 'other'; },
  'workspace timezone override': binding => { binding.timezone = { name: 'UTC' }; },
  'unknown role': binding => { binding.agent_runtimes.typo = id(2); },
  'observed state': binding => { binding.observed = { agents: {} }; },
  'missing owner': binding => { binding.owner_ids = []; },
  'null runtime': binding => { binding.agent_runtimes.general = null; },
  'missing repository': binding => { binding.repository = null; },
  'missing role': binding => { delete binding.agent_runtimes.release; },
  'missing bound runtime version': binding => { delete binding.versions.runtimes.release; },
  'unreadable bound runtime': binding => { binding.versions.runtimes.general = null; },
  'non-https app url': binding => { binding.app_url = 'http://multica.ai'; },
  'path-bearing app url': binding => { binding.app_url = 'https://multica.ai/validation'; },
  'whitespace-bearing app url': binding => { binding.app_url = 'https://multica.ai /x'; },
  'brace-bearing app url': binding => { binding.app_url = 'https://{slug}.multica.ai'; },
})) test(`binding schema rejects ${name}`, t => {
  const f = fixture(t);
  mutate(f.binding);
  assert.throws(() => resolve(f.binding, f.root), /Invalid binding/);
});

test('a pending runtime blocks deployment before discovery or writes', t => {
  const f = fixture(t);
  f.binding.agent_runtimes.general = id(2);
  const blocked = { ...f.binding, owner_ids: [] };
  assert.throws(() => resolve(blocked, f.root), /Invalid binding|no approval owner/);
});

test('offline validation resolves the catalog with a placeholder binding and exits zero', () => {
  const result = spawnSync(process.execPath, ['scripts/config.js'], { cwd: ROOT, encoding: 'utf8' });
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /Valid catalog: default; configured/);
  assert.equal(syntheticBinding().identity.workspace_slug, 'validation');
});

test('the ticket template writes acceptance criteria, not an unticked checklist', () => {
  const template = readFileSync(join(ROOT, 'skills/to-tickets/SKILL.md'), 'utf8');
  // Nothing ticks a box after creation: the ticket closes on a merge or a status move, and the
  // Reviewer's PASS is the evidence record.
  assert.doesNotMatch(template, /- \[[ xX]\]/);
  assert.match(template, /Acceptance criteria are statements, not a checklist/);
});

test('duplicate label names and duplicate workflow names refuse offline', t => {
  const f = fixture(t);
  const path = join(f.root, 'templates/default.json'), catalog = readJSON(path);
  catalog.labels['has-loop'].name = 'bug';
  writeFileSync(path, JSON.stringify(catalog));
  assert.throws(() => resolve(f.binding, f.root), /Duplicate label name/);
});

test('the catalog defaults name the Pi flash id and the second family pins its own spelling', () => {
  const catalog = readJSON(join(ROOT, 'templates/default.json'));
  assert.equal(catalog.defaults.required_provider, 'pi');
  assert.equal(catalog.defaults.model, 'deepseek/deepseek-flash');
  assert.equal(catalog.defaults.thinking_level, 'high');
  // A model id is the runtime's own spelling: the host seat on the second family names the id
  // its runtime lists, and every role inheriting the default carries none.
  assert.equal(catalog.agents.general.model, 'deepseek-official/deepseek-flash');
  for (const [role, agent] of Object.entries(catalog.agents)) if (role !== 'general') assert.equal(agent.model, undefined, `${role} pins a model id`);
});

test('every shipped role resolves to a flash id, on either harness', t => {
  const f = fixture(t);
  // `flash-first-v1` is a policy, not a default: a sibling id passes the family guard, so the
  // literals are the only thing keeping the roster on flash. This test is that guard.
  for (const [role, agent] of Object.entries(resolve(f.binding, f.root).agents)) {
    assert.match(agent.model, /^deepseek(-official)?\/deepseek-flash$/, `${role} is not on flash: ${agent.model}`);
  }
});

test('a role may pin its own model id, and the family guard covers every role', t => {
  const f = fixture(t);
  const path = join(f.root, 'templates/default.json');
  const edit = mutate => { const catalog = readJSON(path); mutate(catalog); writeFileSync(path, JSON.stringify(catalog)); };
  // Shipped: the host seat names the id its own runtime lists, the rest inherit the default.
  assert.equal(resolve(f.binding, f.root).agents.general.model, 'deepseek-official/deepseek-flash');
  assert.equal(resolve(f.binding, f.root).agents.planner.model, 'deepseek/deepseek-flash');
  edit(catalog => { delete catalog.agents.general.model; });
  assert.equal(resolve(f.binding, f.root).agents.general.model, 'deepseek/deepseek-flash');
  // A pin is another spelling of the family, never an exit from it.
  edit(catalog => { catalog.agents.general.model = 'openai/gpt-5'; });
  assert.throws(() => resolve(f.binding, f.root), /DeepSeek-family/);
  edit(catalog => { catalog.agents.general.model = ''; });
  assert.throws(() => resolve(f.binding, f.root), /Invalid catalog/);
});

test('the catalog schema carries one provider enum that both the default and a role reference', () => {
  const schema = readJSON(join(ROOT, 'schemas/catalog.schema.json'));
  assert.deepEqual(schema.$defs.provider.enum, ['pi', 'dsh', 'codex']);
  // One carrier: neither the default nor the role repeats the list, and no script does.
  assert.deepEqual(schema.properties.defaults.properties.required_provider, { $ref: '#/$defs/provider' });
  assert.deepEqual(schema.properties.agents.additionalProperties.properties.provider, { $ref: '#/$defs/provider' });
  assert.equal(schema.properties.agents.additionalProperties.required.includes('provider'), false);
  const scripts = readdirSync(join(ROOT, 'scripts')).map(name => readFileSync(join(ROOT, 'scripts', name), 'utf8'));
  for (const text of scripts) assert.doesNotMatch(text, /['"]codex['"]/, 'a script repeats the provider enum');
});

test('a role may pin its own provider from the catalog enum only', t => {
  const f = fixture(t);
  const path = join(f.root, 'templates/default.json');
  const edit = mutate => { const catalog = readJSON(path); mutate(catalog); writeFileSync(path, JSON.stringify(catalog)); };
  const bound = () => resolveWorkspace({ root: f.root, runner: (...args) => f.runner(...args), repository: 'https://github.com/acme/catalog' }).binding.agent_runtimes;
  assert.equal(bound().general, DSH_RUNTIME);
  edit(catalog => { catalog.agents.general.provider = 'pi'; });
  assert.equal(bound().general, PI_RUNTIME);
  edit(catalog => { catalog.agents.implementer.provider = 'ollama'; });
  assert.throws(bound, /Invalid catalog/);
});

test('the flash-first guard asserts the configured provider and the model family, not a literal', t => {
  const f = fixture(t);
  const path = join(f.root, 'templates/default.json');
  const edit = mutate => { const catalog = readJSON(path); mutate(catalog.defaults); writeFileSync(path, JSON.stringify(catalog)); };
  edit(defaults => { defaults.required_provider = 'dsh'; defaults.model = 'deepseek-official/deepseek-flash'; });
  assert.doesNotThrow(() => resolve(f.binding, f.root));
  // A sibling spelling of the family passes; the literal is not what the guard checks.
  edit(defaults => { defaults.model = 'deepseek/deepseek-v4-pro'; });
  assert.doesNotThrow(() => resolve(f.binding, f.root));
  edit(defaults => { defaults.model = 'openai/gpt-5'; });
  assert.throws(() => resolve(f.binding, f.root), /DeepSeek-family/);
  edit(defaults => { defaults.model = 'deepseek/deepseek-flash'; defaults.thinking_level = 'low'; });
  assert.throws(() => resolve(f.binding, f.root), /high thinking/);
  edit(defaults => { defaults.thinking_level = 'high'; defaults.required_provider = 'ollama'; });
  assert.throws(() => resolve(f.binding, f.root), /Invalid catalog/);
});
