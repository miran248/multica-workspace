import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { ROOT } from '../scripts/config.js';
import { PINS, mutated, pinViolations, flat } from './support/pins.js';
import { boundaryViolations, FREE_PROSE_IDS } from './support/surfaces.js';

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

test('the review cites the verdict and finding surfaces and no cap returns', () => {
  const readme = read('README.md');
  const shared = read('shared/instructions.md');
  // Length is the author's judgement, not a gate: no byte or word cap survives in the README
  // or the shared contract, and nothing measures a contract's length.
  assert.doesNotMatch(readme, /^## Brevity caps$/m);
  for (const cap of ['1 KB', '800 bytes', '340 words', '130 words', '100 characters', 'over-cap'])
    for (const [path, text] of [['README.md', readme], ['shared/instructions.md', shared]])
      assert.ok(!text.includes(cap), `${path} restates the ${cap} cap`);
  // The review cites the verdict and finding surfaces by recipe and template, and restates neither
  // layout, with no line or byte cap.
  assert.match(shared, /`just verdict <ticket>`/);
  assert.match(shared, /`routes\/verdict\.md`/);
  assert.match(shared, /`just finding`/);
  assert.match(shared, /`routes\/finding\.md`/);
  assert.doesNotMatch(flat(shared), /\*\*event\*\*/);
  assert.doesNotMatch(flat(shared), /P2 — file:line/);
  for (const retired of ['## WHAT', '## EVIDENCE', '## NEXT', '```route'])
    assert.ok(!shared.includes(retired), `shared still names ${retired}`);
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

test('the guide carries the property bootstrap runbook in place and with its terms', () => {
  // The section is the procedure ADR-0053's Decision points at: placed between project creation
  // and repository prerequisites, stating the refusal, the human's command, the drift repair, the
  // readback and the convergence, and restating no declared option list or fixed argv.
  const body = read('docs/apply.md');
  const violations = [];
  const [created, bootstrap, prerequisites] = [
    '## Create a project',
    '## Bootstrap the workspace properties',
    '## Repository prerequisites',
  ].map(heading => body.indexOf(`\n${heading}\n`));
  if ([created, bootstrap, prerequisites].includes(-1))
    violations.push('docs/apply.md: a bootstrap heading is missing');
  else if (!(created < bootstrap && bootstrap < prerequisites))
    violations.push('docs/apply.md: Bootstrap the workspace properties is not between the two headings');
  const section = bootstrap !== -1 && prerequisites > bootstrap
    ? body.slice(bootstrap, prerequisites).replace(/\s+/g, ' ') : '';
  if (!section) violations.push('docs/apply.md: no Bootstrap the workspace properties section');
  else {
    for (const [term, pattern] of [
      ['the sync plan\'s property create', /`just sync` plans an owner\/admin-only `property create`/],
      ['the exit-3 refusal on every agent runtime', /Every agent runtime is refused it: the platform answers `You do not have permission to access this resource`, exit 3/],
      ['the seat stopping to record the plan', /a seat stops at that operation, recording the plan instead of retrying it/],
      ['the human as the actor', /The human is the actor/],
      ['the human\'s own credentials', /under their own credentials/],
      ['the one create run', /`just property create`/],
      ['the declaration as the one carrier', /`templates\/default\.json`, the declaration\'s one carrier/],
      ['the drift case', /shows on `multica property list`, or as a `property` line `just audit` prints/],
      ['the update repair', /Repair it with `just property update`/],
      ['no --type on update', /update takes no `--type`/],
      ['--option replaces the list keeping ids', /`--option` replaces the whole option list while keeping option ids/],
      ['the declared-order readback', /`multica property list`, which shows the declared definition with the options in declared order/],
      ['the dry-run convergence', /`just sync --dry-run` plans no property operation/],
      ['the daily sync convergence', /next `just sync` and daily sync converge/],
      ['the ADR-0053 link', /\[ADR-0053\]\(\.\.\/docs\/adr\/0053-owner-admin-operations-are-the-human-lane\.md\)/],
    ]) if (!pattern.test(section)) violations.push(`docs/apply.md bootstrap: no ${term}`);
    // The declaration stays the one carrier: an option list or fixed hold-reason argv here drifts.
    for (const option of ['needs-info', 'needs-decision', 'external', 'host-unreachable'])
      if (section.includes(option)) violations.push(`docs/apply.md bootstrap: restates the declared option ${option}`);
    if (/hold-reason/.test(section)) violations.push('docs/apply.md bootstrap: carries the hold-reason literal');
    if (/--name|--description/.test(section)) violations.push('docs/apply.md bootstrap: carries a fixed argv');
  }
  const readme = read('README.md');
  if (readme.includes('Bootstrap the workspace properties') || readme.includes('just property'))
    violations.push('README.md carries a second copy of the property bootstrap');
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

/** One paragraph, from its opening line to the blank line that ends it. An amendment is written in
 *  paragraphs, so a paragraph is the unit a pin reads. */
const paragraph = (body, start) => {
  const at = body.indexOf(start);
  assert.notEqual(at, -1, `the page no longer holds the passage beginning "${start}"`);
  const end = body.indexOf('\n\n', at);
  return body.slice(at, end === -1 ? body.length : end);
};

/** A figure is a digit that is not a ticket key or an ADR number. The amended passages name the
 *  call and the row that hold a reading, so any other digit in one is the second carrier
 *  iteration 3 retired — a fresh number is the same defect as a stale one. */
const quotesFigure = passage => /\d/.test(passage.replace(/MIR-\d+|ADR-\d+/g, ''));

/** The rows of a page's live-acceptance table, as the cells a verification reads: the header and
 *  the separator are not rows. */
const liveRows = body => body.slice(body.indexOf('## Live acceptance')).split('\n')
  .filter(line => /^\|/.test(line) && !/^\|\s*(?:Scenario|-)/.test(line))
  .map(line => line.split('|').slice(1, -1).map(cell => cell.trim()));

test('the page and the recipe cite the reading, and quote no set', () => {
  // A reading is taken at a head, so it lives once: on the epic body's per-act line, written by one
  // `just measure` call. The page's two amended passages and the recipe's docstring cite the call
  // and the row; a figure in any of them would be the drift this iteration removes.
  const page = read('docs/specs/the-close-the-runtime-delivers.md');
  const docstring = read('scripts/measure.js').match(/\/\*\*[\s\S]*?\*\//)[0];
  const violations = [];
  const passages = [
    ["the page's calibration passage", paragraph(page, '**The calibrated numbers'), ['`just measure', '`## Iterations`']],
    ["the page's ledger-mirror paragraph", paragraph(page, '**The numbers are one call'), ['`just measure', '`## Iterations`']],
    ["the measurement recipe's docstring", docstring, ['`## Iterations`']],
  ];
  for (const [name, passage, citations] of passages) {
    if (quotesFigure(passage)) violations.push(`${name} quotes a figure`);
    for (const citation of citations)
      if (!passage.includes(citation)) violations.push(`${name} no longer cites ${citation}`);
  }
  // The block example renders the block's shape: five labels and the note each fact carries, no
  // reading in it.
  const block = page.match(/### D4[\s\S]*?```text\n([\s\S]*?)```/)?.[1];
  if (block == null) violations.push("the page's D4 block example is missing");
  else if (/\d/.test(block)) violations.push("the page's D4 block example quotes a figure");
  assert.deepEqual(violations, []);
});

test('the live table asks for the stage close, not the close the verdict wakes', () => {
  // A live row is a promise the verification can keep: an act downstream of its own verdict is
  // unexecutable by construction, and a row quoting the ledger's set is a second carrier of it.
  const rows = liveRows(read('docs/specs/the-close-the-runtime-delivers.md'));
  const violations = [];
  for (const [scenario, shape] of rows)
    if (/iteration close/i.test(shape) && /this epic/i.test(shape))
      violations.push(`the live row "${scenario}" names this epic's own iteration close`);
  const at = scenario => rows.find(row => row[0] === scenario);
  const delivery = at("the runtime's delivery");
  if (!delivery) violations.push("the live table holds no runtime's-delivery row");
  else {
    if (!/stage close/.test(delivery[1])) violations.push("the runtime's delivery row does not name the stage close");
    if (!/live epic/.test(delivery[1])) violations.push("the runtime's delivery row is not read on a live epic's own close");
  }
  const measurement = at('the measurement');
  if (!measurement) violations.push('the live table holds no measurement row');
  else {
    if (!/`just measure/.test(measurement[1])) violations.push('the measurement row does not cite just measure');
    if (!/baseline epic/.test(measurement[1]) || !/this epic/.test(measurement[1]))
      violations.push('the measurement row does not name both epics the call reads');
    if (quotesFigure(measurement.join(' '))) violations.push('the measurement row quotes a figure');
  }
  assert.deepEqual(violations, []);
});

test('the guide, glossary and shared contract cite the table and recipes with bounded pins and mutations', () => {
  const files = ['docs/factory.md', 'GLOSSARY.md', 'shared/instructions.md'];
  const pins = PINS.filter(entry => files.includes(entry.file));
  // The amended routing rules are pinned where the page owns them; a page that loses its
  // citation or its order fails the pin and its mutation proof below.
  for (const key of ['guide-dispatch-kind', 'guide-route-prose-first', 'guide-todo-claimed',
    'guide-kickoff-recipe', 'guide-guard-recipe', 'guide-reviewer-merge-comment',
    'glossary-todo-recovery-only', 'glossary-kickoff-recipe', 'glossary-guard-recipe',
    'shared-route-table-row', 'shared-one-row-per-run', 'shared-prose-before-position',
    'shared-guard-instruction', 'shared-kickoff-recipe'])
    assert.ok(pins.some(entry => entry.key === key), `no pin named ${key} in the docs carriers`);
  assert.deepEqual(pinViolations(pins), []);
  // Every amended pin fails when its carrier loses its bounded phrase: a reworded page keeps the
  // rule, a page missing it is red.
  for (const entry of pins) {
    const carriers = { [entry.file]: mutated(entry.file, entry) };
    assert.equal(pinViolations([entry], carriers).length, 1, `${entry.key}: the pin holds without its phrase`);
  }
  // The carrier cites every recipe the guide's route, kickoff and guard paragraphs name.
  const guide = read('docs/factory.md');
  for (const call of ['`just route', '`just promote', '`just close', '`just guard', '`just kickoff'])
    assert.ok(guide.includes(call), `docs/factory.md does not cite ${call}`);
});

const liveCarriers = () => {
  const carriers = {
    'docs/factory.md': read('docs/factory.md'),
    'GLOSSARY.md': read('GLOSSARY.md'),
    'shared/instructions.md': read('shared/instructions.md'),
    'docs/apply.md': read('docs/apply.md'),
    ...Object.fromEntries(readdirSync(join(ROOT, 'roles')).filter(name => name.endsWith('.md'))
      .map(name => [`roles/${name}`, read(`roles/${name}`)])),
    ...Object.fromEntries(readdirSync(join(ROOT, 'skills'), { withFileTypes: true })
      .filter(entry => entry.isDirectory())
      .map(entry => [`skills/${entry.name}/SKILL.md`, read(`skills/${entry.name}/SKILL.md`)])),
  };
  return carriers;
};

test('the guide states the free-prose boundary once and a carrier teaching one a template fails', () => {
  const carriers = liveCarriers();
  const guide = carriers['docs/factory.md'];
  assert.deepEqual(boundaryViolations({ guide, carriers }), []);
  for (const id of FREE_PROSE_IDS)
    assert.ok(boundaryViolations({ guide: guide.replaceAll(id, 'a free surface'), carriers }).length, `${id} is not pinned`);
  // A carrier that teaches a free-prose surface a template fails the boundary.
  assert.ok(boundaryViolations({ guide, carriers: { ...carriers,
    'skills/to-spec/SKILL.md': `${carriers['skills/to-spec/SKILL.md']}\n<spec-template>## Solution</spec-template>\n` } }).length);
  // A second carrier stating the boundary section is the copy the one home forbids.
  assert.ok(boundaryViolations({ guide, carriers: { ...carriers,
    'shared/instructions.md': `${carriers['shared/instructions.md']}\n## Agent message surfaces\n\nFree prose.\n` } }).length);
  // The guide section itself is the boundary; losing it leaves no carrier stating the classes.
  assert.ok(boundaryViolations({ guide: guide.replace(/^## Agent message surfaces\n+[\s\S]*?\n\n## /m, '## '), carriers }).length);
});

test('just measure is the one reading and no live carrier quotes a reading', () => {
  const carriers = liveCarriers();
  const lane = /^## The verification lane\n\n([\s\S]*?)\n\n## /m.exec(carriers['docs/factory.md'])?.[1] ?? '';
  assert.match(flat(lane), /`just measure <epic>` is the one reading the verification/);
  assert.match(flat(lane), /no reading is quoted in a carrier/);
  for (const [path, text] of Object.entries(carriers)) {
    assert.doesNotMatch(text, /\b\d+\s+tools?\b|\b\d+\s+calls\b|\b\d+\s+tool calls\b/, `${path} quotes a call reading`);
    assert.doesNotMatch(text, /calls per run\b[^.]*\b\d+/, `${path} quotes a calls-per-run reading`);
  }
});
