import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { ROOT } from '../scripts/config.js';

const read = path => readFileSync(join(ROOT, path), 'utf8');

test('the knowledge layer exists and the routing file links to it', () => {
  for (const path of ['GLOSSARY.md', 'docs/README.md', 'docs/adr/README.md', 'docs/specs/README.md', 'docs/apply.md', 'docs/factory.md'])
    assert.equal(existsSync(join(ROOT, path)), true, `${path} is missing`);

  const routing = read('AGENTS.md');
  for (const link of ['docs/README.md', 'GLOSSARY.md', 'docs/adr/', 'docs/specs/'])
    assert.ok(routing.includes(link), `AGENTS.md does not link ${link}`);
});

test('every relative link in the catalog documentation resolves', () => {
  const docs = readdirSync(join(ROOT, 'docs'), { recursive: true })
    .filter(name => name.endsWith('.md')).map(name => `docs/${name}`);
  const sources = ['AGENTS.md', 'README.md', 'GLOSSARY.md', ...docs];
  const dangling = [];
  for (const source of sources) {
    for (const [, target] of read(source).matchAll(/\]\(([^)]+)\)/g)) {
      if (/^(https?:|#|mailto:)/.test(target) || target.startsWith('<')) continue;
      const path = join(ROOT, dirname(source), target.split('#')[0]);
      if (!existsSync(path)) dangling.push(`${source}: ${target}`);
    }
  }
  assert.deepEqual(dangling, []);
});

test('the review is the record line and one-line findings, and no cap returns', () => {
  const readme = read('README.md');
  const shared = read('shared/instructions.md');
  // Length is the author's judgement, not a gate: no byte or word cap survives in the README
  // or the shared contract, and nothing measures a contract's length.
  assert.doesNotMatch(readme, /^## Brevity caps$/m);
  for (const cap of ['1 KB', '800 bytes', '340 words', '130 words', '100 characters', 'over-cap'])
    for (const [path, text] of [['README.md', readme], ['shared/instructions.md', shared]])
      assert.ok(!text.includes(cap), `${path} restates the ${cap} cap`);
  // The review opens with the record line and keeps one-line findings, with no line or byte cap.
  assert.match(shared, /one comment whose first line is the record/);
  for (const retired of ['## WHAT', '## EVIDENCE', '## NEXT', '```route'])
    assert.ok(!shared.includes(retired), `shared still names ${retired}`);
  assert.match(shared, /one-line findings/);
  assert.doesNotMatch(shared, /10 rendered lines/);
  assert.doesNotMatch(shared, /findings list|evidence table/i);
  assert.doesNotMatch(readme, /10 rendered lines/);
  assert.doesNotMatch(readme, /findings list|evidence table/i);
});

test('the guide states the up-to-date step, both carriers and the confirming read', () => {
  // The step is a person's, so it is written to be performed: account-level, its own lane,
  // and never a write a run attempts.
  const prose = read('docs/apply.md').replace(/\s+/g, ' ');
  const violations = [];
  for (const [term, pattern] of [
    ['the switch', /Require branches to be up to date before merging/],
    ['the protection carrier', /branch protection rule on `main`/],
    ['the ruleset carrier', /branch ruleset targeting `main`/],
    ['the carrier\'s active enforcement', /enforcement active/],
    ['the required check as the repository\'s own', /`name:` of the workflow or of its job/],
    ['the strict switch inside the check section', /inside \*Require status checks to pass\*/],
    ['the main-only scope', /`main` alone/],
    ['the integration branch left ungated', /Never the integration branch/],
    ['the account-level lane', /account-level operator state: a person applies it, the lane is the human seat/],
    ['the no-run-writes rule', /no run writes it/],
    ['the protection endpoint', /repos\/\{owner\}\/\{repo\}\/branches\/main\/protection/],
    ['the rules endpoint', /repos\/\{owner\}\/\{repo\}\/rules\/branches\/main/],
    ['the ruleset 404', /404 Branch not protected/],
    ['the false-absence rule', /a protection 404 alone is not absence/],
    ['the carrier that answered', /which carrier answered/],
  ]) if (!pattern.test(prose)) violations.push(`docs/apply.md: no ${term}`);
  assert.deepEqual(violations, []);
});

test('the guide states the operator read record, its rules and its delta', () => {
  const prose = read('docs/apply.md').replace(/\s+/g, ' ');
  const violations = [];
  for (const [term, pattern] of [
    ['the record\'s shape', /\| Read at \(UTC\) \| Repository \| Allow auto-merge \| Delete head branches \| Up-to-date on `main` \| Applied by \| Project binding \| Read by \|/],
    ['the append-only rule', /appended and never edited/],
    ['the newest-record baseline', /newest record is the baseline/],
    ['the one-repository home', /recorded on that repository's epic/],
    ['the applier field', /`Applied by` names who set the carrier and the read that confirmed it/],
    ['the applier only when present', /filled only when the requirement is present/],
    ['the delta\'s lane', /operator delta\*\*: the setting is named, the lane is the human seat/],
    ['the delta is never a park', /never a park/],
    ['the delta is no run\'s write', /never a write a run attempts/],
    ['the anonymity of the shape', /no repository, id or date/],
  ]) if (!pattern.test(prose)) violations.push(`docs/apply.md: no ${term}`);
  assert.deepEqual(violations, []);
  // A record with a live value in the guide breaks the anonymity contract; the shape is the
  // rule and the record itself stays on the epic.
  const body = read('docs/apply.md');
  assert.doesNotMatch(body, /repos\/[^\s{]+\/[^\s{]+\/(?:branches|rules)/, 'docs/apply.md pins a live repository path');
});

test('the guide splits the sync by the actor each operation needs', () => {
  // The guide promised one actor for a whole plan, and the plan's first write is owner/admin-only:
  // two release runs halted there. The split is the claim, so the split is pinned — the old
  // paragraph passes only the first assertion below. The read term is pinned as the refusal, because
  // the help page answers nothing: it lists flags and carries no permission note.
  const prose = read('docs/apply.md').replace(/\s+/g, ' ');
  const violations = [];
  for (const [term, pattern] of [
    ['the runtime rule kept as the default', /Run everything from the workspace's own runtime/],
    ['the reserved operations', /reserves to a workspace owner or admin/],
    ['the two property writes', /`property create` and `property update`/],
    ['the platform refusal as the reader sees it', /You do not have permission to access this resource/],
    ['the owner as the split\'s actor', /under the owner's own credentials/],
    ['the help page that does not answer', /`multica property create --help` lists flags and carries no permission note/],
    ['the refusal as the distinguishing read', /the read is the operation's own answer, `You do not have permission to access this resource`, exit 3/],
    ['the owner as the only guaranteed actor', /may carry no admin at all, so the owner is its only guaranteed actor/],
  ]) if (!pattern.test(prose)) violations.push(`docs/apply.md: no ${term}`);
  assert.deepEqual(violations, []);
});

test('the catalog still asserts repository state and reads none of it', () => {
  const prose = read('docs/apply.md').replace(/\s+/g, ' ');
  assert.match(prose, /cannot set repository settings/);
  assert.match(prose, /operator delta to report, not a gap to fill/);
  assert.match(prose, /`just validate` stays offline/);
  // No script reads a repository setting, and no test double simulates branch protection.
  const reads = [...readdirSync(join(ROOT, 'scripts')).map(name => `scripts/${name}`), 'tests/support/platform.js']
    .filter(path => /branches\/main\/protection|rules\/branches\/main|required_status_checks|strict_required_status_checks_policy/.test(read(path)));
  assert.deepEqual(reads, []);
});

test('every ADR is numbered and one decision long', () => {
  const files = readdirSync(join(ROOT, 'docs/adr')).filter(name => name.endsWith('.md') && name !== 'README.md');
  assert.ok(files.length > 0);
  for (const name of files) {
    assert.match(name, /^\d{4}-[a-z0-9-]+\.md$/, `${name} is not numbered`);
    const text = read(`docs/adr/${name}`);
    for (const heading of ['## Context', '## Decision', '## Consequences'])
      assert.ok(text.includes(heading), `${name} is missing ${heading}`);
  }
});

test('no two ADRs share a number', () => {
  // The number is a directory fact (docs/adr/README.md): a duplicate is a defect fixed by
  // renumbering the later file, and this assertion is what makes one visible at review instead
  // of at the next slice's archaeology.
  const numbers = new Map();
  for (const name of readdirSync(join(ROOT, 'docs/adr'))) {
    const match = name.match(/^(\d{4})-[a-z0-9-]+\.md$/);
    if (!match) continue;
    numbers.set(match[1], [...(numbers.get(match[1]) ?? []), name]);
  }
  const duplicates = [...numbers].filter(([, names]) => names.length > 1)
    .map(([number, names]) => `${number}: ${names.sort().join(', ')}`);
  assert.deepEqual(duplicates, []);
});

test('every spec records its acceptance instead of a pending proposal', () => {
  const files = readdirSync(join(ROOT, 'docs/specs')).filter(name => name.endsWith('.md') && name !== 'README.md');
  assert.ok(files.length > 0);
  for (const name of files) {
    const body = read(`docs/specs/${name}`);
    assert.match(body.split('\n')[0], /^# /, `${name} does not open with its title`);
    assert.match(body, /^Accepted \d{4}-\d{2}-\d{2}\./m, `${name} does not record an acceptance date`);
    assert.ok(!/^Proposed\./m.test(body), `${name} still reads as proposed`);
  }
});
