import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, isAbsolute, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DAEMON_SIDECAR_PATHS, isDaemonSidecarPath, isRunRoot, markdownSurfaces, stripRuntimeBlock } from './prose.js';
import { outcomesFor } from '../factory/flow.js';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const cfg = JSON.parse(readFileSync(join(ROOT, 'factory/config.json'), 'utf8'));
const relOf = file => relative(ROOT, file).replaceAll('\\', '/');
const readAbs = file => stripRuntimeBlock(readFileSync(file, 'utf8'), { root: ROOT, rel: relOf(file) });
const read = rel => stripRuntimeBlock(readFileSync(join(ROOT, rel), 'utf8'), { root: ROOT, rel });
const norm = s => s.replace(/\s+/g, ' ').trim();
function sectionOf(markdown, heading) {
  const lines = markdown.split('\n');
  let inFence = false;
  let start = -1;
  const out = [];
  for (const line of lines) {
    if (/^```/.test(line.trim())) inFence = !inFence;
    if (start < 0) {
      if (!inFence && line === `## ${heading}`) start = out.length;
      continue;
    }
    if (!inFence && /^## /.test(line)) break;
    out.push(line);
  }
  return start < 0 ? '' : out.join('\n');
}

test('the shared brief does not reference config.json', () => {
  assert.doesNotMatch(read('factory/agents/_shared.md'), /config\.json/);
});

test('actor descriptions match the ownership their briefs declare', () => {
  const actorNames = new Set(cfg.agents.map(a => a.name));
  const columnActors = new Map(cfg.columns.filter(c => c.actor).map(c => [c.key, c.actor]));
  for (const a of cfg.agents) {
    const brief = norm(read(`factory/${a.instructions}`));
    const opening = brief.split(/(?<=\.)\s/)[0] ?? brief;
    for (const m of opening.matchAll(/`([a-z][a-z0-9_]*)`/g)) {
      if (!columnActors.has(m[1])) continue;
      assert.equal(columnActors.get(m[1]), a.name,
        `${a.name}: brief claims column ${m[1]} owned by ${columnActors.get(m[1])}`);
    }
    for (const m of brief.matchAll(/([A-Z][A-Za-z' -]+?) belongs to `([a-z][a-z0-9_-]*)`/g)) {
      const [, subject, owner] = m;
      if (owner === a.name) continue;
      assert.ok(actorNames.has(owner), `${a.name}: brief names unknown owner ${owner}`);
      for (const word of subject.toLowerCase().match(/[a-z]{4,}/g) ?? []) {
        assert.doesNotMatch(a.description, new RegExp(`\\b${word}\\b`, 'i'),
          `${a.name}: description claims "${subject.trim()}" which its brief assigns to ${owner}`);
      }
    }
  }
});

test('skill bindings claimed in docs match factory/config.json', () => {
  const actorNames = new Set(cfg.agents.map(a => a.name));
  const bySkill = new Map(cfg.skills.map(s => [s.name, new Set(s.agents ?? [])]));
  const docs = ['README.md', 'AGENTS.md', 'factory/README.md', 'factory/agents/_shared.md'];
  const claims = [];
  for (const file of docs) {
    const text = norm(read(file));
    const patterns = [
      /`skills\/([a-z][a-z0-9-]*)\/SKILL\.md`[^.]*?\b(?:is )?bound (?:only )?to ([^.,;]+)/g,
      /`([a-z][a-z0-9-]*)` skill (?:is )?bound (?:only )?to ([^.,;]+)/g,
    ];
    for (const re of patterns) {
      for (const m of text.matchAll(re)) {
        const bound = new Set([...m[2].matchAll(/`([a-z][a-z0-9_-]*)`/g)]
          .map(x => x[1]).filter(name => actorNames.has(name)));
        claims.push({ file, skill: m[1], bound });
      }
    }
  }
  assert.ok(claims.length > 0, 'docs must state at least one skill binding');
  for (const claim of claims) {
    const expected = bySkill.get(claim.skill);
    assert.ok(expected, `${claim.file}: claims unknown skill ${claim.skill}`);
    assert.deepEqual([...claim.bound].sort(), [...expected].sort(),
      `${claim.file}: ${claim.skill} binding claim disagrees with factory/config.json`);
  }
  for (const skill of cfg.skills.filter(s => s.content.startsWith('skills/'))) {
    assert.ok(claims.some(c => c.skill === skill.name),
      `factory-local skill ${skill.name} has no documented binding claim`);
  }
});

test('every "Follow the `<skill>` skill" pointer in an actor or agent-handled column brief names a skill bound to that actor', () => {
  const bySkill = new Map(cfg.skills.map(s => [s.name, new Set(s.agents ?? [])]));
  const briefs = [
    ...cfg.agents.map(a => ({ file: `factory/${a.instructions}`, actor: a.name })),
    ...cfg.columns
      .filter(c => c.actor && c.instructions)
      .map(c => ({ file: `factory/${c.instructions}`, actor: c.actor })),
  ];
  let pointers = 0;
  for (const { file, actor } of briefs) {
    const text = norm(read(file));
    for (const m of text.matchAll(/Follow the `([a-z][a-z0-9-]*)` skill/gi)) {
      pointers++;
      const skillName = m[1];
      const bound = bySkill.get(skillName);
      assert.ok(bound, `${file}: points at unknown skill ${skillName}`);
      assert.ok(bound.has(actor),
        `${file}: ${actor} follows the \`${skillName}\` skill but is not bound to it in factory/config.json`);
    }
  }
  assert.ok(pointers > 0, 'at least one "Follow the `<skill>` skill" pointer is checked');
});

test('the idea skill formalizes a change across turns in a per-turn formal reply and nothing else', () => {
  const raw = read('factory/skills/idea/SKILL.md');
  assert.match(raw,
    /^---\nname: idea\ndescription: "[^"]*formalize[^"]*reply[^"]*grilling[^"]*"\n---/,
    'idea description names the per-turn formal reply and the attached grilling round');
  assert.doesNotMatch(raw, /\bprompt\b/i, 'idea drops prompt wording');
  const text = norm(raw);
  assert.match(text, /target repository's `AGENTS\.md`[\s\S]*`README\.md`[\s\S]*`## Vocabulary`/,
    'idea reads the target repository AGENTS.md, README and Vocabulary');
  assert.match(text, /technical, platform and project[\s\S]*factory vocabulary/,
    'idea reads technical, platform and project terms plus the factory vocabulary');
  assert.match(text, /informal phrasing into precise technical, platform and project-specific terms/i,
    'idea translates informal phrasing into precise terminology');
  assert.match(text, /across turns in the same chat[\s\S]*Each `idea` turn emits[\s\S]*formal reply/i,
    'idea formalizes the change across turns with a formal reply each turn');
  assert.match(text,
    /Emit one Markdown formal reply[\s\S]*\*\*Request\*\*[\s\S]*\*\*Constraints\*\*[\s\S]*\*\*Non-goals\*\*[\s\S]*\*\*Acceptance criteria and checks\*\*[\s\S]*\*\*Settled decisions\*\*/,
    'idea emits the formal reply with request, constraints, non-goals, checks and settled decisions');
  assert.match(text, /`grilling` round[\s\S]*end of the reply/i,
    'idea attaches a grilling round at the end of the reply');
  assert.doesNotMatch(text, /Open decisions and ambiguities|Open decisions/i,
    'idea has no Open decisions section');
  assert.match(text, /never create or edit a ticket, arm a (?:factory )?guard, route or implement/i,
    'idea never acts on the factory');
  assert.match(text, /`change` remains the capture path/,
    'change remains the ticket capture path');
  assert.match(text, /`grilling`[\s\S]*shared brief's asking rule/,
    'idea follows the shared brief asking rule through the grilling skill');
  assert.match(text, /`domain-modeling`[\s\S]*terms, invariants or boundaries/,
    'domain-modeling remains for terms, invariants or boundaries');

  const idea = cfg.skills.find(s => s.name === 'idea');
  assert.match(idea.description, /formal reply/i, 'config idea description names the formal reply');
  assert.doesNotMatch(idea.description, /\bprompt\b/i, 'config idea description drops prompt wording');

  for (const file of ['AGENTS.md', 'factory/README.md', 'README.md', 'factory/agents/general.md',
    'factory/skills/change/SKILL.md']) {
    const doc = norm(read(file));
    assert.ok(doc.includes('factory/skills/idea/SKILL.md'), `${file}: points at the idea skill`);
    assert.doesNotMatch(doc,
      /Acceptance criteria and checks|Open decisions and ambiguities/,
      `${file}: points at the idea skill instead of restating its output sections`);
    assert.doesNotMatch(doc, /prompt-only|formalize it into a prompt|precise prompt|when a prompt is wanted/i,
      `${file}: uses the current idea wording`);
    if (file === 'factory/skills/change/SKILL.md') {
      assert.match(doc, /never a raw `## Settled decisions` list/,
        'change forbids copying a raw Settled decisions list into the ticket body');
    } else {
      assert.doesNotMatch(doc, /Settled decisions/,
        `${file}: points at the idea skill instead of restating its output sections`);
    }
  }
  const general = norm(read('factory/agents/general.md'));
  assert.match(general, /load `idea` first[\s\S]*load `change` only once the person asks to capture it/,
    'general brief states idea-before-change precedence');
});

test('the cleaned decision-entry form is defined once in the grilling decision ledger and pointed at by the shared template and briefs', () => {
  const grillingRaw = read('skills/grilling/SKILL.md');
  const ledger = norm(sectionOf(grillingRaw, 'Decision ledger'));
  assert.match(ledger,
    /In a ticket, that ledger is the ticket body's `## Decisions` block/,
    'the ticket-body ## Decisions block is the decision ledger');
  assert.match(ledger,
    /Every actor bound to the `grilling` skill adds each settled decision to that same ledger in the cleaned decision-entry form below[\s\S]*expanding it rather than rebuilding it[\s\S]*never keeps a separate record or uses another format/,
    'every actor bound to grilling adds decisions to the same ticket-body ## Decisions ledger in the cleaned form');
  assert.match(ledger,
    /names the decision or restates the question, then gives the cleaned-up answer as a complete sentence that reads without the chat history/,
    'the cleaned entry names the decision or restates the question and gives a complete-sentence answer');
  assert.match(ledger,
    /keeps an exact answer quote only when the wording itself is the decision, such as a name, a condition or a correction/,
    'an exact quote stays only when the wording itself is the decision');
  assert.match(ledger,
    /never records a bare question-number answer such as `"q1 yes"`/,
    'the cleaned entry rejects a bare question-number answer');

  const sharedRaw = read('factory/agents/_shared.md');
  const decisionsTemplate = sharedRaw.match(/### `## Decisions`[\s\S]*?```text\n([\s\S]*?)```/)?.[1] ?? '';
  assert.match(norm(decisionsTemplate),
    /each settled decision in the cleaned decision-entry form from the `grilling` skill's decision ledger/,
    'the ## Decisions template points at the cleaned decision-entry form');
  assert.doesNotMatch(decisionsTemplate, /answer quoted|quoting the answer/,
    'the ## Decisions template no longer asks for a quoted answer');
  assert.match(norm(sharedRaw),
    /Record each settled decision in the cleaned decision-entry form defined once in the `grilling` skill's decision ledger \(`skills\/grilling\/SKILL\.md`\)/,
    'the shared brief points at the one cleaned decision-entry rule');
  assert.match(norm(sharedRaw),
    /Every actor bound to `grilling` records its settled decisions in the ticket body's `## Decisions` ledger in the cleaned decision-entry form defined in the `grilling` skill's decision ledger, adding to that same ledger and never keeping a separate record or format/,
    'the asking rule binds every grilling actor to the same ticket-body ## Decisions ledger in the cleaned form');
  const vocab = sectionOf(sharedRaw, 'Vocabulary');
  assert.match(vocab, /^\| cleaned decision-entry form \|[^\n]*self-contained entry[^\n]*cleaned-up answer[^\n]*$/m,
    'the vocabulary defines the cleaned decision-entry form');
  assert.match(vocab, /^\| decision ledger \|[^\n]*ticket body's `## Decisions` block[^\n]*same ledger in the cleaned decision-entry form[^\n]*$/m,
    'the vocabulary defines the decision ledger');

  const pointers = [
    'factory/skills/idea/SKILL.md',
    'factory/skills/change/SKILL.md',
    'factory/columns/spec.md',
    'factory/agents/spec.md',
  ];
  for (const file of pointers) {
    const text = norm(read(file));
    assert.match(text, /cleaned decision-entry form defined[\s\S]*`grilling` skill's decision ledger/,
      `${file}: points at the cleaned decision-entry form in the grilling decision ledger`);
  }
});

test('the idea skill records settled decisions in the cleaned decision-entry form and rejects bare question-number answers', () => {
  const ideaRaw = read('factory/skills/idea/SKILL.md');
  const idea = norm(ideaRaw);
  assert.match(idea,
    /record each answer as a settled decision in the cleaned decision-entry form defined in the `grilling` skill's decision ledger \(`skills\/grilling\/SKILL\.md`\)/,
    'idea records settled decisions in the cleaned decision-entry form');
  assert.match(idea,
    /\*\*Settled decisions\*\*: each decision settled so far in the cleaned decision-entry form defined in the `grilling` skill's decision ledger, or `None yet`/,
    'the formal reply settled-decisions section uses the cleaned form');
  assert.match(idea, /Never record a bare question-number answer such as `"q1 yes"`/,
    'idea rejects a bare question-number answer');
  assert.doesNotMatch(idea, /quoting the answer|answer quoted/i,
    'idea drops the quoted-answer wording');
});

test('capture writes cleaned decisions straight into ## Decisions and triage leaves captured decisions unchanged', () => {
  const change = norm(read('factory/skills/change/SKILL.md'));
  assert.match(change,
    /write the settled decisions in the cleaned decision-entry form defined in the `grilling` skill's decision ledger straight into the ticket body's `## Decisions` block without rewriting them/,
    'capture writes the cleaned entries straight into the ticket body ## Decisions block without rewriting them');
  assert.match(change, /never a raw `## Settled decisions` list/,
    'capture never copies a raw Settled decisions list into the ticket body');
  assert.equal((change.match(/straight into the ticket body's `## Decisions` block without rewriting them/gi) ?? []).length, 1,
    'the capture rule states once and Build the context in chat points at Capture the ticket');

  const triage = norm(read('factory/columns/triage.md'));
  assert.match(triage,
    /Write `## Request` as one clear paragraph, leave the captured `## Decisions` block unchanged, and add a fields block with deterministic defaults/,
    'triage writes ## Request and fields while leaving ## Decisions unchanged');
});

test('spec treats captured ## Decisions as its decision ledger and never rebuilds it', () => {
  const specColumn = norm(read('factory/columns/spec.md'));
  assert.match(specColumn, /The captured `## Decisions` block is your decision ledger/,
    'spec treats the captured ## Decisions block as its decision ledger');
  assert.match(specColumn,
    /After each human reply, recap the decisions already recorded there and add only the new decisions from that round in the cleaned decision-entry form defined in the `grilling` skill's decision ledger/,
    'spec adds only new decisions from later rounds in the cleaned form');
  assert.match(specColumn, /Never rebuild, rewrite or replace captured decisions/,
    'spec never rebuilds captured decisions');
  assert.doesNotMatch(specColumn, /quoting the answer|answer quoted/i,
    'spec drops the quoted-answer wording');

  const specActor = norm(read('factory/agents/spec.md'));
  assert.match(specActor,
    /treat the captured `## Decisions` block as your decision ledger: recap the recorded decisions and add only new decisions from later rounds in the cleaned decision-entry form defined in the `grilling` skill's decision ledger, never rebuilding captured decisions/,
    'the spec actor brief treats captured decisions as the ledger and never rebuilds them');
  assert.doesNotMatch(specActor, /quoting the answer|answer quoted/i,
    'the spec actor brief drops the quoted-answer wording');
});

test('a bare question-number answer such as q1 yes fails in a brief template or a captured decision entry', () => {
  const bareQnAnswer = /(?:^|[-*]\s+|:\s+|\bwas\s+)["'`“”‘’*_]*(?:r\d+\s+)?q\d+["'`“”‘’*_]*\s*(?:[:=—–.)(-]\s*)?["'`“”‘’*_]*\s*[^\s"'`“”‘’*_.,;:!?()]+["'`“”‘’*_]*(?:\s+["'`“”‘’*_]*[^\s"'`“”‘’*_.,;:!?()]+["'`“”‘’*_]*)?(?=[ \t.,;:!?)"']*(?:\r?\n|$))/im;
  const bareQnFixtures = [
    ['\n- "q1 yes"\n', 'a bare qN answer in a captured decision entry'],
    ['\n- q2: no\n', 'a bare numbered answer in a brief template'],
    ['- Branch rule: q1 yes', 'a bare qN answer embedded after a label'],
    ['Answer: "q1 yes"', 'a quoted bare qN answer after Answer:'],
    ['- The decision was q1 yes', 'a bare qN answer embedded in a decision sentence'],
    ['- q1 amend', 'a bare qN answer with a short word value'],
    ['- q1: design', 'a bare qN answer with a colon and a short word value'],
    ['Answer: q1 3', 'a bare qN answer with a numeric value'],
    ['- q1 fast', 'a bare qN answer with a short choice value'],
    ['- **Q1**: yes', 'a bold question label with a bare answer'],
    ['- **Q1:** yes', 'a bold question label with the colon inside the emphasis'],
    ['- r1 Q1: yes', 'a round-labelled question with a bare answer'],
    ['r1 Q1: yes', 'a line-leading round-labelled question with a bare answer'],
    ['- q1: **yes**', 'a bold bare answer'],
    ['- q1: `amend`', 'a backticked bare answer'],
    ['- *q1*: yes', 'an italic question label with a bare answer'],
    ['- _q1_: no.', 'an underscored question label with a bare answer'],
    ['- q1. yes', 'a period separator before a bare answer'],
    ['- q1) no', 'a closing-parenthesis separator before a bare answer'],
    ['- q1 (yes)', 'a parenthesized bare answer'],
    ['- q1 fast lane', 'a two-word bare answer'],
    ['- q1 branch naming', 'a two-word bare answer without a separator'],
  ];
  for (const [text, description] of bareQnFixtures) {
    assert.match(text, bareQnAnswer, `the guard catches ${description}`);
  }
  const nonBareProse = [
    ['\n- The branch stays named by the ticket key. Answer: "yes"\n', 'a self-contained decision entry'],
    ['Q1 was the question about branch names', 'prose that references a question number'],
    ['- Q1: branch naming stays by the ticket key', 'a question heading that states its decision'],
    ['- The branch is q1 in the list.', 'prose with q1 embedded mid-sentence'],
    ['- See Q1 above.', 'prose that ends after a question-number reference'],
    ['- Refer to Q1 below', 'prose that ends on a question-number reference'],
    ['- The rationale is in Q1 notes.', 'prose with a question-number reference before a noun'],
    ['- Discussed in Q1 section', 'prose with a question-number reference mid-line'],
  ];
  for (const [text, description] of nonBareProse) {
    assert.doesNotMatch(text, bareQnAnswer, `the guard accepts ${description}`);
  }

  const sharedRaw = read('factory/agents/_shared.md');
  const templatesRaw = sectionOf(sharedRaw, 'Ticket-body templates');
  assert.doesNotMatch(templatesRaw, bareQnAnswer,
    'no ticket-body brief template carries a bare qN answer');

  const bareCapturedBody = ['## Decisions', '',
    '- Branch rule: q1 yes', '- The decision was q1 yes', 'Answer: "q1 yes"',
    '- **Q1**: amend', '- **Q1:** yes', '- r1 Q1: yes', 'r1 Q1: yes',
    '- q1: **design**', '- q1) fast', '- q1: `amend`',
    '- q1 (yes)', '- q1 fast lane', '- q1 branch naming'].join('\n');
  assert.match(bareCapturedBody, bareQnAnswer,
    'the guard fails on a bare qN answer in a captured decision entry');
});

test('grilling labels each question with its round number so labels stay unique across rounds', () => {
  const grillingRaw = read('skills/grilling/SKILL.md');
  const rounds = norm(sectionOf(grillingRaw, 'Design tree and rounds'));
  assert.match(rounds,
    /label each question with its round number \(`rN`\) and question number \(`QN`\)[\s\S]*`r1 Q1`[\s\S]*unique across rounds/,
    'grilling tracks the round number alongside the question number');
  assert.match(rounds, /`r2 Q1`/,
    'grilling restarts question numbers each round while the round number keeps labels unique');
  assert.match(grillingRaw, /❓ \*\*r1 Q1\*\* - \*\*<question title>\*\*/,
    'the round format labels the first question with r1 Q1');
  assert.match(grillingRaw, /❓ \*\*r1 Q2\*\* - \*\*<question title>\*\*/,
    'the round format labels the second question with r1 Q2');
});

test('the shared brief states one asking rule and every actor that can ask is bound to grilling', () => {
  const sharedRaw = read('factory/agents/_shared.md');
  const shared = norm(sharedRaw);
  assert.match(shared,
    /Whenever an actor needs a conversational decision or answer from another agent or a human, it must invoke the `grilling` skill[\s\S]*Never inline that method or write a second question format/,
    'the shared brief states the one asking rule and bans an inline method or second question format');
  assert.match(shared,
    /`grilling` method has one home in `skills\/grilling\/SKILL\.md`[\s\S]*Callers attach a `grilling` round[\s\S]*instead of restating the format/,
    'grilling keeps one home and callers attach a round from it');
  assert.match(shared,
    /ticket ask blocks \(`## Host request`, `## Human request`\)[\s\S]*`## Blocked` wait marker[\s\S]*waiting rule[\s\S]*specialist mention invocation remain separate sanctioned ask paths/,
    'the rule names the sanctioned ask paths it does not replace');
  assert.doesNotMatch(shared, /Numbered, addressable questions/,
    'the rule points at the grilling format instead of restating its numbering');
  assert.match(sharedRaw, /^\| asking rule \|/m, 'the vocabulary defines the asking rule');
  assert.match(sharedRaw, /^\| grilling round \|[^\n]*one round of grilling questions[^\n]*\| question batch \|/m,
    'the vocabulary defines the grilling round without a banned synonym the docs use');

  const grilling = cfg.skills.find(s => s.name === 'grilling');
  assert.ok(grilling, 'the grilling skill is declared');
  assert.equal(grilling.content, '../skills/grilling/SKILL.md');
  assert.deepEqual([...(grilling.agents ?? [])].sort(),
    ['general', 'implement', 'merge', 'plan', 'review', 'rollout', 'spec', 'verify'],
    'grilling binds every normal-flow actor that can ask');
  for (const actor of ['triage', 'host', 'research', 'scout', 'security', 'docs', 'quality', 'debug']) {
    assert.ok(!(grilling.agents ?? []).includes(actor), `grilling excludes ${actor}`);
  }

  for (const file of ['README.md', 'AGENTS.md', 'factory/README.md']) {
    assert.match(norm(read(file)), /`grilling` skill is bound to /,
      `${file}: documents the grilling binding`);
  }
  assert.match(norm(read('factory/agents/general.md')), /shared brief's asking rule/,
    'general points at the shared brief asking rule');
  const idea = norm(read('factory/skills/idea/SKILL.md'));
  assert.equal((idea.match(/`grilling` round at the end of the reply/gi) ?? []).length, 1,
    'the idea skill states the grilling round attachment once');
  assert.doesNotMatch(idea, /`grilling` question/i,
    'idea uses the canonical grilling round term everywhere');
  assert.match(idea,
    /Destination doc: <doc-id>[\s\S]*which destination condition, initiative or epic the request serves[\s\S]*`grilling` round[\s\S]*shared brief's asking rule/,
    'idea routes the destination question through a grilling round');
  const change = norm(read('factory/skills/change/SKILL.md'));
  assert.match(change, /shared brief's asking rule/,
    'change points at the shared brief asking rule');
  assert.match(change,
    /Destination doc: <doc-id>[\s\S]*which destination condition, initiative or epic the request serves[\s\S]*`grilling` round[\s\S]*shared brief's asking rule/,
    'change routes the destination question through a grilling round');
  assert.match(change,
    /touches several repositories[\s\S]*`grilling` round[\s\S]*shared brief's asking rule before creating anything/,
    'change routes the multi-repo choice through a grilling round');
  assert.match(norm(read('factory/skills/rework-target/SKILL.md')),
    /In chat with no ticket[\s\S]*decision needed as a `grilling` round[\s\S]*shared brief's asking rule/,
    'rework-target routes its chat decision through a grilling round');
});

test('the rework skill is declared for its four actors and its method has one home', () => {
  const rework = cfg.skills.find(s => s.name === 'rework');
  assert.ok(rework, 'the factory-local rework skill is declared');
  assert.equal(rework.content, 'skills/rework/SKILL.md');
  assert.deepEqual([...(rework.agents ?? [])].sort(),
    ['general', 'implement', 'plan', 'review'], 'rework binds general, plan, implement and review');
  assert.match(rework.description, /implicit state machine/i);
  assert.match(rework.description, /duplicated or patched-over design/i);
  assert.match(rework.description, /reinvention/i);
  assert.match(rework.description, /replace the old design instead of patching/i);

  const raw = read('factory/skills/rework/SKILL.md');
  assert.match(raw, /^---\nname: rework\ndescription: "[^"]+"\n---/);
  const skill = norm(raw);
  assert.match(skill, /one shared loop/i);
  assert.match(skill,
    /establish the evidence first[\s\S]*make the trigger's change[\s\S]*run the checks before and after the change/i,
    'the shared loop scopes the action to the trigger and runs checks before and after');
  assert.match(skill,
    /implicit state machines[\s\S]*legal and forbidden states[\s\S]*prove it is reachable with an executable check[\s\S]*one explicit state type[\s\S]*do not type-check[\s\S]*guardrail test/i);
  assert.match(skill,
    /duplication or patched-over design[\s\S]*CodeGraph[\s\S]*declared dependencies before writing new code[\s\S]*first working implementation as a prototype[\s\S]*elegant solution/i,
    'the search constraint precedes the replacement step it restricts');
  assert.match(skill,
    /run the checks before and after the change, and keep the proof as a guardrail where the trigger names one/i,
    'the shared loop scopes the guardrail proof to triggers that name one');
  const duplication = skill.slice(skill.indexOf('### duplication or patched-over design'),
    skill.indexOf('### reinvention'));
  assert.doesNotMatch(duplication, /before and after/,
    'the duplication trigger does not restate the shared loop check rule');
  assert.match(skill,
    /reinvention[\s\S]*existing implementation and its call sites[\s\S]*delete the custom copy, or record why it stays in the ticket body or PR body/i,
    'a kept custom copy names where its reason is recorded');
  assert.match(skill, /every trigger establishes (?:its )?evidence/i);
  assert.match(skill,
    /failing executable check[\s\S]*checks green before and after[\s\S]*existing implementation and its call sites/i);

  for (const file of ['README.md', 'AGENTS.md', 'factory/README.md']) {
    assert.match(norm(read(file)),
      /`rework` skill is bound to `general` `plan` `implement` and `review`/,
      `${file}: states the rework bindings`);
  }

  const general = norm(read('factory/agents/general.md'));
  assert.match(general, /`rework` skill[\s\S]*before capture/i,
    'general points at rework in chat before capture');
  for (const file of ['factory/agents/plan.md', 'factory/columns/plan.md']) {
    const text = norm(read(file));
    assert.match(text, /`rework` skill[\s\S]*simplification pass and existing-implementation search when shaping a change/i,
      `${file}: requires the rework simplification pass and existing-implementation search`);
    assert.match(text, /`scout`[\s\S]*codebase recon[\s\S]*`research`[\s\S]*dependency and upstream evidence/i,
      `${file}: names scout and research for the plan evidence`);
  }
  for (const file of ['factory/agents/implement.md', 'factory/columns/implement.md']) {
    const text = norm(read(file));
    assert.match(text, /`rework` skill[\s\S]*illegal state[\s\S]*duplication[\s\S]*reinvention/i,
      `${file}: points implement at the rework skill`);
    assert.match(text, /search the codebase with CodeGraph and the declared dependencies before writing new code/i,
      `${file}: requires a search before new code`);
  }
  for (const file of ['factory/agents/review.md', 'factory/columns/review.md', 'factory/skills/review/SKILL.md']) {
    const text = norm(read(file));
    assert.match(text,
      /duplication, speculative generality, layering, reachable illegal states and reinvention as numbered findings/i,
      `${file}: reports rework findings as numbered findings`);
    assert.match(text, /reinvention as numbered findings/i, `${file}: reports reinvention as a numbered finding`);
    assert.match(text,
      /the smell baseline covers speculative generality and layering; the `rework` skill covers reachable illegal states, duplication and reinvention/i,
      `${file}: attributes each category to its owning skill`);
    assert.doesNotMatch(text, /under the `rework` skill/i,
      `${file}: does not attribute the smell baseline to the rework skill`);
    assert.match(text, /replacement rather than patching/i,
      `${file}: asks for replacement rather than patching`);
    assert.match(text, /`rework` skill/i, `${file}: points at the rework skill`);
  }
  assert.match(norm(read('factory/agents/review.md')),
    /column brief routes findings with `just route <this-ticket-id> findings`/);
  assert.doesNotMatch(norm(read('factory/agents/review.md')), /The column brief owns the route/,
    'the actor brief attributes the findings route to the column brief without contradiction');
  assert.match(norm(read('factory/columns/review.md')), /just route <this-ticket-id> findings/);
  assert.match(norm(read('factory/skills/review/SKILL.md')), /just route <ticket> findings/);
  const reviewSkill = norm(read('factory/skills/review/SKILL.md'));
  assert.doesNotMatch(reviewSkill, /\*\*Duplicated Code\*\*/,
    'duplication has one owner, the rework skill');
  assert.match(reviewSkill,
    /point at the `rework` skill for a rework trigger, or the smell-baseline entry for speculative generality or layering/i,
    'names the exact pointer for each review category');

  for (const file of ['factory/agents/general.md', 'factory/agents/plan.md', 'factory/columns/plan.md',
    'factory/agents/implement.md', 'factory/columns/implement.md', 'factory/agents/review.md',
    'factory/columns/review.md']) {
    assert.doesNotMatch(norm(read(file)), /collapse the flags|one explicit state type|first working implementation as a prototype/i,
      `${file}: points at the rework skill instead of restating its method`);
  }
});

test('the conflict route term is renamed and reworded without changing machine strings', () => {
  for (const file of ['factory/agents/_shared.md', 'AGENTS.md', 'README.md',
    'factory/flow.js', 'factory/columns/verify.md', 'factory/columns/human_merge.md']) {
    const text = norm(read(file));
    assert.doesNotMatch(text, /conflict\/rework|conflict rework|\brework route\b|for rework/i,
      `${file}: uses the conflict route term`);
  }
  const shared = norm(read('factory/agents/_shared.md'));
  assert.match(shared, /That status-agnostic conflict route is valid from any active column/);
  assert.match(norm(read('factory/flow.js')),
    /to send the ticket back to implement against its base/);
});

test('the shared brief looks up mention IDs with a compact field projection', () => {
  const shared = norm(read('factory/agents/_shared.md'));
  assert.match(shared, /`multica issue get <key> --compact --fields id,identifier --output json`/);
  assert.doesNotMatch(shared, /`multica issue get <key> --output json`/);
  for (const file of ['README.md', 'AGENTS.md', 'factory/README.md']) {
    assert.doesNotMatch(norm(read(file)), /`multica issue get <key> --output json`/,
      `${file}: names the compact field-projected issue read`);
  }
});

test('the shared brief uses the Multica mention for tickets in direct chat replies', () => {
  const runConduct = norm(sectionOf(read('factory/agents/_shared.md'), 'Run conduct'));
  assert.match(runConduct,
    /Name a ticket with a real link, never a bare key or inline code/);
  assert.match(runConduct,
    /In ticket comments, ticket bodies and direct chat replies use the Multica mention `\[MIR-123\]\(mention:\/\/issue\/<issue-id>\)`/);
  assert.match(runConduct,
    /A direct chat reply never uses a bare key, inline code or workspace URL for a ticket/);
  assert.match(runConduct,
    /In pull request bodies and any text read on GitHub use the workspace URL `\[MIR-123\]\(<app-url>\/<workspace-slug>\/issues\/MIR-123\)`/);
  assert.match(runConduct,
    /A commit subject, PR title or branch carries the bare key/);
  const shared = norm(read('factory/agents/_shared.md'));
  assert.match(shared,
    /\| mention link \/ real link \| in Multica ticket comments, ticket bodies and direct chat replies `\[MIR-1\]\(mention:\/\/issue\/<id>\)`; in pull request bodies and text read on GitHub `<app-url>\/<slug>\/issues\/MIR-1`\. A commit subject, PR title and branch carry the bare key/);
});

test('the shared brief carries the CodeGraph, hygiene and current-state rules', () => {
  const shared = norm(read('factory/agents/_shared.md'));
  assert.match(shared, /`codegraph` MCP server when it is bound[\s\S]*`codegraph` CLI only where MCP is unavailable/);
  assert.match(shared, /`grep`\/`read` only for non-code files[\s\S]*read the exact file before editing/);
  assert.match(shared, /graph cannot answer or a codebase map is missing[\s\S]*read-only `scout` specialist/);
  assert.match(shared, /`codegraph init -y`[\s\S]*commit the generated `\.codegraph\/\.gitignore`[\s\S]*never add `\.codegraph\/` to the root `\.gitignore`/i);
  assert.match(shared, /states only what is true now[\s\S]*history stays in git and the issue thread/i);
});

test('the shared brief applies the Change factory knowledge contract and keeps docs contracts opt-in', () => {
  const shared = norm(read('factory/agents/_shared.md'));
  assert.match(shared, /Change factory contract for repository knowledge applies in any change touching the target repository, not only the first interaction[\s\S]*Fold live knowledge into `AGENTS\.md` \(rules, structure, operations, `## Vocabulary`\) and `README\.md`[\s\S]*That knowledge includes `GLOSSARY\.md`, stale `docs\/` trees, indexes and duplicated docs/);
  assert.match(shared, /Inline the latest point-in-time record conclusions into `AGENTS\.md` as current rules[\s\S]*Delete the record files and other obsolete constructs rather than keeping linked archives[\s\S]*Git history preserves them[\s\S]*Re-derive or test any uncertain conclusion/);
  assert.match(shared, /cleanup bounded to the repository's knowledge surface and its links[\s\S]*The only linked knowledge exceptions for a target repository are a migration runbook and release notes/);
  assert.match(shared, /Do not create per-repository tickets to retrofit this hygiene/);
  assert.match(shared, /Respect the target repository's own documentation contract by default[\s\S]*Applying the Change factory contract is opt-in[\s\S]*ticket's Request or Decisions[\s\S]*human decision at any time while the ticket is active[\s\S]*in chat, on the ticket or by a direct body edit[\s\S]*no separate permission step[\s\S]*explicit escape hatch/);
  assert.doesNotMatch(shared, /before or at ticket start|active ticket is the authorization|without a separate human comment or approval/);
});

test('the repository docs state the Change factory knowledge contract and opt-in rule', () => {
  for (const file of ['README.md', 'factory/README.md']) {
    const text = norm(read(file));
    assert.match(text, /Change factory contract for repository knowledge:? applies in any change touching the (?:target )?repository, not only the first interaction/,
      `${file} scopes the knowledge contract to any change, not only the first interaction`);
    assert.match(text, /`GLOSSARY\.md`, stale `docs\/` trees, indexes and duplicated docs/,
      `${file} names the stale knowledge constructs`);
    assert.match(text, /`AGENTS\.md` \(rules, structure, operations, `## Vocabulary`\) and `README\.md`/,
      `${file} documents folding live knowledge into AGENTS.md and README.md`);
    assert.match(text, /The only linked knowledge exceptions for a target repository are a migration runbook and release notes/,
      `${file} names the explicit linked knowledge exceptions`);
    assert.match(text, /Respect the target repository's own documentation contract by default; applying the Change factory contract is opt-in[\s\S]*ticket's Request or Decisions[\s\S]*human decision at any time while the ticket is active[\s\S]*no separate permission step[\s\S]*explicit escape hatch/,
      `${file} documents the flipped default and opt-in Change factory contract`);
    assert.doesNotMatch(text, /before or at ticket start|active ticket is the authorization|without a separate human comment or approval/,
      `${file} drops the ticket-local authorization cutoff`);
  }
  const agents = norm(read('AGENTS.md'));
  assert.match(agents, /Repository hygiene follows the shared brief[\s\S]*Change factory contract for repository knowledge applies in any change touching a target repository[\s\S]*a target repository's live knowledge lives in its `AGENTS\.md` and `README\.md`[\s\S]*The only linked knowledge exceptions are a migration runbook and release notes[\s\S]*`GLOSSARY\.md`[\s\S]*`docs\/`[\s\S]*record conclusions in `AGENTS\.md` as current rules[\s\S]*Respect a target repository's own documentation contract by default[\s\S]*Applying the Change factory contract is opt-in[\s\S]*ticket's Request or Decisions[\s\S]*human decision at any time while the ticket is active[\s\S]*no separate permission step/);
  assert.doesNotMatch(agents, /before or at ticket start|active ticket authorizes it without a separate human comment or approval/);
});

test('the AGENTS.md knowledge claim is reconciled with its Knowledge links', () => {
  const agents = read('AGENTS.md');
  const knowledge = agents.match(/^## Knowledge\n([\s\S]*?)^## /m)?.[1] ?? '';
  const linkedDocs = [...knowledge.matchAll(/\[[^\]]+\]\(([^)#]+\.md)\)/g)].map(m => m[1]);
  for (const expected of ['factory/README.md', 'factory/agents/_shared.md', 'MIGRATION.md', 'CHANGELOG.md']) {
    assert.ok(linkedDocs.includes(expected), `AGENTS.md Knowledge links ${expected}`);
  }
  const rawHygiene = agents.match(/^- Repository hygiene follows the shared brief\.[\s\S]*?(?=^- |^## )/m)?.[0] ?? '';
  const hygiene = norm(rawHygiene);
  assert.ok(hygiene, 'AGENTS.md carries the repository hygiene rule');
  assert.doesNotMatch(hygiene, /live knowledge lives in this file and `README\.md`/,
    'the knowledge claim is scoped to target repositories, not asserted of this repository alone');
  assert.match(hygiene, /This repository is the factory itself[\s\S]*factory sources linked under `## Knowledge`/);
  for (const doc of linkedDocs) {
    const base = doc.split('/').pop();
    assert.ok(hygiene.includes(`\`${doc}\``) || hygiene.includes(`\`${base}\``),
      `AGENTS.md hygiene claim reconciles linked knowledge ${doc}`);
  }
});

test('the repository commits CodeGraph hygiene and the generic discovery line', () => {
  const codegraphIgnore = read('.codegraph/.gitignore');
  assert.match(codegraphIgnore, /^# CodeGraph data files/);
  assert.match(codegraphIgnore, /^\*$/m);
  assert.match(codegraphIgnore, /^!\.gitignore$/m);
  assert.doesNotMatch(read('.gitignore'), /^\s*\.codegraph\/?\s*$/m,
    'the root .gitignore must never ignore .codegraph/');

  const discoveryLine = 'Use CodeGraph for code discovery before `grep` or reading files: the `codegraph` MCP server when bound, otherwise the `codegraph` CLI; `grep`/`read` only for non-code files, and always read the exact file before editing.';
  assert.ok(norm(read('factory/agents/_shared.md')).includes(discoveryLine),
    'shared brief carries the generic discovery line');
  assert.ok(norm(read('AGENTS.md')).includes(discoveryLine),
    'AGENTS.md carries the generic discovery line');
});

test('the shared brief holds the active-ticket, derived idling, field-to-route, stopping and waiting rules', () => {
  const shared = norm(read('factory/agents/_shared.md'));
  assert.match(shared,
    /While a ticket exists and is still active, its actors may change whatever the change needs[\s\S]*`## Request`, `## Decisions`, `## Plan`, non-goals, the fields block, the repository and the PR[\s\S]*without asking a human first/);
  assert.match(shared,
    /Human permission is reserved for the human lane: owner\/admin-reserved operations, secrets and account-level actions/);
  assert.match(shared,
    /An \*\*idling status\*\* is any non-terminal column with no agent `actor`[\s\S]*system positions and the member-handled human columns[\s\S]*derived from the workflow declaration[\s\S]*A \*\*terminal column\*\* is declared `terminal: true`/);
  assert.match(shared,
    /Any activity of any kind on the ticket makes a ticket idling in any column an active ticket[\s\S]*ticket comment, a human decision in chat, a PR discussion or update, a direct body edit, or a wakeup event[\s\S]*child closing, a dependency finishing, access being granted or missing input being supplied[\s\S]*actor woken by that activity records the decision in place in the ticket body[\s\S]*routes the ticket with `just route <ticket> <outcome>` using the outcome token for the next step its brief names[\s\S]*It is not left parked for a second move/);
  assert.match(shared,
    /human gates remain approval gates for `merge`[\s\S]*Activity that implies another step, such as back to `implement`, routes there[\s\S]*answer that leaves the pending decision with the human is recorded in the body[\s\S]*routes back to that human column with its `defer` outcome token rather than parking silently/i);
  assert.match(shared,
    /fields block is live state, not a lock[\s\S]*Any column may revise it in place[\s\S]*raise or lower `risk`, or change `lane`, `verify`, `deploy`, `implement`, `merge` or `merge_mode`[\s\S]*one-line reason/);
  assert.match(shared,
    /Triage's values are starting defaults[\s\S]*Apply a human override in place instead of leaving it for a human edit/);
  assert.match(shared,
    /human gates are the default routes for those field values, not locks[\s\S]*`human_implement` is the gate when `implement: human`[\s\S]*`human_merge` is the gate when `merge: human`[\s\S]*On a human gate the human's move is still the approval itself/);
  assert.match(shared,
    /`merge` defaults to `agent`: the `merge` actor lands a verified change autonomously[\s\S]*`merge: human` with `just field <ticket> set merge human --reason <text>`[\s\S]*`risk: high` deepens verification rather than routing to `human_merge`[\s\S]*`verify` defaults to `yes` for any ticket with executable behaviour[\s\S]*Docs\/config-only tickets may opt out with a stated reason[\s\S]*Verification is the trust gate for autonomous merging/);
  assert.match(shared,
    /Field-to-route substitution lives in the route table in `factory\/flow\.js` and `just route <ticket> <outcome>`[\s\S]*Column briefs name outcome tokens, never destinations or status keys/);
  assert.match(shared,
    /fields block is live state, not a lock[\s\S]*`just field <ticket> set <key> <value> --reason <text>`[\s\S]*records the one-line reason in the ticket body/);
  assert.match(shared, /Column ownership governs routing and moving only/);
  assert.match(shared,
    /A human decision can enter the ticket from capture onward[\s\S]*At creation it is carried into `## Request`, and settled decisions go straight into `## Decisions` in the cleaned decision-entry form[\s\S]*Any later activity while the ticket is active alters it/);
  assert.match(shared,
    /In chat, `general` may edit or comment on any active ticket directly[\s\S]*without going through the ticket's column actor[\s\S]*records a human's chat decision on any active ticket directly[\s\S]*routes an idling ticket to the next step the decision implies, while leaving a human gate's approval move to the human[\s\S]*It never implements in chat[\s\S]*Capturing a new ticket still leaves its fields to triage/);

  assert.match(shared, /## Stopping and waiting[\s\S]*Stop-and-recovery rule:/);
  assert.match(shared,
    /An out-of-sandbox act: write a `## Host request` block[\s\S]*`return: <your column key>`, the exact act and the evidence needed[\s\S]*route with `just route <ticket> host-request`[\s\S]*runs `just route <ticket> host-returned`[\s\S]*resumes the column key named in the request block/);
  assert.match(shared,
    /A step only a human can take: never attempt it[\s\S]*owner\/admin-reserved workspace operation[\s\S]*write a `## Human request` block[\s\S]*route with `just route <ticket> human-request`/i);
  assert.match(shared,
    /A human comment that carries the result of a `## Human request` block is the decision[\s\S]*`## Human evidence` in the ticket body[\s\S]*runs `just route <ticket> human-request-returned` to resume the block's `return:` column/);
  assert.match(shared,
    /A blocker or pending relation: write a `## Blocked` wait marker in the ticket body[\s\S]*names the action, the blocker or relation, and what stays settled, with no `return:` line and no route[\s\S]*linked child-ticket wait or a `--blocked-by` blocker wait, follow the child and dependency wakeup rule below[\s\S]*unlinked blocker or missing-information wait, stay in the current column with the same `## Blocked` marker and end the run; later human activity wakes the column actor/);
  assert.doesNotMatch(shared, /If a relation is still open, it ends the run without doing work[\s\S]*unlinked blocker or missing-information wait/,
    'the stopping rule points at the child-and-dependency home instead of repeating the resume procedure');
  assert.match(shared,
    /Waiting rule:[\s\S]*`## Waiting` block[\s\S]*`return: <waiting column key>`[\s\S]*routes with `just route <ticket> wait` to `human_reply`[\s\S]*human's reply is activity that activates the idling ticket[\s\S]*records the decision in place in the ticket body and runs `just route <ticket> reply-returned`/i);
  assert.match(shared,
    /While `human_reply` is the factory's human-decision flow[\s\S]*`## Waiting` block[\s\S]*route with `just route <ticket> wait`[\s\S]*No factory run posts a platform question card with `multica issue question ask`[\s\S]*ends its turn in place instead of routing the ticket to `human_reply`/);
  assert.match(shared,
    /One wait-and-retry rule: a step that cannot proceed now runs `just wake <ticket>` or writes `## Blocked` and ends the run[\s\S]*escalates to `human_triage` with the exact error[\s\S]*Never retry an identical failure in a loop[\s\S]*Non-convergence is actor-judged: escalate to `human_triage` when the same failure or finding recurs without progress[\s\S]*There are no numeric step budgets[\s\S]*The `\[factory-guard\]`, `merge` and `review` all judge non-convergence under this rule/);
  assert.match(shared,
    /Child and dependency wakeup rule:[\s\S]*--parent <current-ticket-id>[\s\S]*--blocked-by <current-ticket-id>[\s\S]*A linked child-ticket wait or a `--blocked-by` blocker wait leaves the ticket in its current column\s+and assignee[\s\S]*Name the child or blocker in its `## Blocked` wait marker with no `return:` line and no route[\s\S]*native sub-issue wakeup starts the current column actor\s+when every child closes[\s\S]*--blocked-by <blocking-ticket-id>[\s\S]*native blocker-cleared enqueue starts the current column actor when every blocker is\s+terminal[\s\S]*checks that every child and blocker is terminal before resuming[\s\S]*relation is still open, it ends the run without doing work[\s\S]*records the readback, clears the wait marker and resumes the\s+column's work in place, with no status route[\s\S]*Never create a child or blocker wakeup rule in `factory\/flow\.js`[\s\S]*deletes? legacy `children-done` and `issue-done:\*` watcher rows/i);
  assert.equal((shared.match(/checks that every child and blocker is terminal before resuming/g) ?? []).length, 1,
    'the resume procedure has one home in the child and dependency wakeup rule');
  assert.match(shared,
    /Canonical `\[factory-guard\]` instruction[\s\S]*`\[factory-wakeup:guard authority=wakeup\] \[factory-guard\] A run on this ticket failed or was cancelled[\s\S]*If another run is already active on the ticket, there is nothing to report: when this run's \[WAKEUP\] block offers the exact multica issue wakeup checkin <ticket-id> <rule-id> command, run it with --note "another run is active" instead of commenting; when it does not offer that command, post one short comment naming the active run\. Then re-arm this rule in place with multica issue wakeup update <ticket-id> <rule-id> and the same flags[\s\S]*the just retry recipe posts this comment with its default marker[\s\S]*move it to human_triage naming the failing run and do not re-arm/);
  assert.match(shared,
    /## Host boundary[\s\S]*Never read, mint, write or rotate secrets, credentials or account-level settings[\s\S]*The `host` and `rollout` seats never push or commit code and never widen scope[\s\S]*They never touch production without a plan entry and, for `risk: high`, recorded human approval/);
  assert.match(shared,
    /They never touch production without a plan entry and, for `risk: high`, recorded human approval[\s\S]*human approval comment on the ticket[\s\S]*decision recorded in the ticket body[\s\S]*approval recorded at the `human_merge` gate when `merge: human`/);
  assert.doesNotMatch(shared, /mechanical resume|mechanical move/i);
  assert.doesNotMatch(shared, /wakes an agent to answer|wakes you to answer|not to move the ticket/i);
  assert.doesNotMatch(shared, /ticket sits in `human_triage` and a human comment/);
});

test('column and actor briefs point at the shared rules and keep one home', () => {
  const general = norm(read('factory/agents/general.md'));
  assert.match(general, /use the `change` skill rather than editing in chat/);
  assert.match(general, /it owns capture[\s\S]*create the ticket[\s\S]*arm its persistent continuous failure guard with `just guard <ticket-id>`[\s\S]*canonical `\[factory-guard\]` instruction[\s\S]*before the first `triage` run[\s\S]*move the new ticket to `triage`[\s\S]*`triage` actor owns the fields, the branch, the lane and the route from there/i);
  assert.match(general, /shared brief's active-ticket and idling-status rules[\s\S]*edit or comment directly[\s\S]*without going through its column actor/i);
  assert.match(general, /Record a human's chat decision on any active ticket directly[\s\S]*Apply the workflow move it implies directly instead of asking for another confirmation[\s\S]*Leave a human gate's approval move to the human/);
  assert.match(general, /active-ticket rule authorizes workflow-mandated mutations[\s\S]*arming the factory guard, recording a decision and retrying a failed column[\s\S]*no separate confirmation/);
  assert.match(general, /never choose routing or decide a direction on your own/);
  assert.match(general, /never write an assignee/);
  assert.match(general, /never implement in chat/);
  assert.doesNotMatch(general, /create one ticket on the project/);
  assert.doesNotMatch(general, /human_merge` or `human_implement`/);

  const triageActor = norm(read('factory/agents/triage.md'));
  assert.match(triageActor, /run-authority table[\s\S]*An `authority=wakeup` instruction is the whole brief[\s\S]*canonical `\[factory-guard\]` guard run[\s\S]*An `authority=column` instruction re-runs the current column/);

  const triage = norm(read('factory/columns/triage.md'));
  assert.match(triage, /starting defaults[\s\S]*shared brief's field-revision rule governs later revisions and human overrides/);
  assert.match(triage, /`verify: yes` for any ticket with executable behaviour[\s\S]*`verify: no` only for docs\/config-only tickets[\s\S]*state the reason in the ticket body[\s\S]*`risk: high` still deepens verification/);
  assert.match(triage, /`implement: agent` unless the human said they will implement it[\s\S]*`merge: agent` unless the human said they will merge it themselves/);
  assert.match(triage, /unlinked blocker or missing-information wait, write the shared brief's `## Blocked` wait marker[\s\S]*end the run without a route; later human activity wakes this column/);
  assert.match(triage, /linked child or `--blocked-by` blocker wait, follow the shared brief's child and dependency[\s\S]*wakeup rule and leave the ticket in its current column/);
  assert.match(triage, /Before you route to an agent column, ensure the ticket's persistent continuous failure guard exists[\s\S]*`just guard <this-ticket-id>`/);
  assert.match(triage, /reuses the guard armed at capture[\s\S]*converges it in place to the shared brief's canonical `\[factory-guard\]` instruction[\s\S]*keeps exactly one guard on the ticket so it stays effective for later columns/i);
  assert.match(triage, /never create a second guard/i);
  assert.doesNotMatch(triage, /\[factory-guard\] A run on this ticket/);
  assert.doesNotMatch(triage, /--instruction-file|multica issue wakeup create/);
  assert.match(triage, /child ticket[\s\S]*integration parent's frozen, pushed branch[\s\S]*instead of `main`/);
  assert.match(triage, /integration-parent rule and the `integration-parent` skill/);
  assert.match(triage, /write no `## Blocked` wait marker for its\s+`--parent` relation[\s\S]*`just route <this-ticket-id> uncertain` to `human_triage`/i);
  assert.doesNotMatch(triage, /\{\{status:human_implement\}\}/);

  const spec = norm(read('factory/columns/spec.md'));
  assert.match(spec, /shared brief's waiting rule[\s\S]*`## Waiting` block with `return: spec`[\s\S]*route with `just route <this-ticket-id> wait`/);
  assert.doesNotMatch(spec, /## Host request|## Human request/);
  assert.doesNotMatch(spec, /\{\{status:human_implement\}\}/);

  const plan = norm(read('factory/columns/plan.md'));
  assert.match(plan, /fields block is live state under the shared brief's field-revision rule/);
  assert.match(plan, /`lane`, `risk`, `deploy`, `verify`, `implement`, `merge`[\s\S]*`merge_mode`/);
  assert.match(plan, /for `risk: high`, add at least one check aimed at the risky surface or failure mode beyond the standard suite/i);
  assert.match(plan, /shared brief's waiting rule[\s\S]*child and dependency wakeup rule/);
  assert.match(plan, /`## Blocked` wait marker naming the child[\s\S]*leave the ticket\s+in its current column for its assignee/);
  assert.doesNotMatch(plan, /`plan`/);
  assert.match(plan, /When the plan is complete, route with `just route <this-ticket-id> complete`/);
  assert.doesNotMatch(plan, /--until-children-done|--until-issue/);
  assert.doesNotMatch(plan, /## Host request/);
  assert.doesNotMatch(plan, /\{\{status:human_implement\}\}/);

  const implement = norm(read('factory/columns/implement.md'));
  assert.match(implement, /shared brief's active-ticket and field-revision rules/);
  assert.match(implement, /child-ticket or blocker wait is pending[\s\S]*child and dependency[\s\S]*wakeup rule and leave the ticket in its current column with a `## Blocked` wait marker/);
  assert.doesNotMatch(implement, /leave the ticket in `implement`/);
  assert.match(implement, /merge `origin\/main`[\s\S]*route with `just route <this-ticket-id> green`/);
  assert.doesNotMatch(implement, /which re-routes to verify when required/);
  assert.doesNotMatch(implement, /## Host request|## Human request/);

  const humanImplement = norm(read('factory/columns/human_implement.md'));
  assert.match(humanImplement, /following the `implement` column procedure/);
  assert.match(humanImplement, /shared brief's idling-status rule/);
  assert.doesNotMatch(humanImplement, /origin\/main/);
  assert.doesNotMatch(humanImplement, /any comment, chat decision, PR discussion/);

  const review = norm(read('factory/columns/review.md'));
  assert.match(review, /every specialist actor in the live catalog whose description matches a domain the diff touches[\s\S]*`multica agent list --output json`/);
  assert.match(review, /shared brief's field-revision rule[\s\S]*raising or lowering `risk`/);
  assert.match(review, /same finding recurs without progress/);
  assert.match(review, /route with `just route <this-ticket-id> escalate`/);
  assert.doesNotMatch(review, /max 3 rounds|at most 3|on the 4th/);
  assert.match(review, /When satisfied, route with `just route <this-ticket-id> satisfied`/);
  assert.match(review, /reconciles the wakeups under the shared brief's persistent PR watcher rule/);
  assert.doesNotMatch(review, /`security` and\/or `docs`/);
  assert.doesNotMatch(review, /\{\{status:human_implement\}\}|when `risk: high`/);
  assert.doesNotMatch(review, /## Host request/);

  const verify = norm(read('factory/columns/verify.md'));
  assert.match(verify, /Verification is the trust gate for autonomous merging and is decoupled from human approval/);
  assert.match(verify, /On `risk: high`, also run the additional risky-surface or failure-mode checks the plan names[\s\S]*Record them in the evidence/i);
  assert.match(verify, /On pass, route with `just route <this-ticket-id> pass`/);
  assert.match(verify, /shared brief's persistent PR watcher rule applies[\s\S]*`pr-checks` resumes this column when checks finish[\s\S]*`pr-conflicts` may route the ticket back to implement with the conflict route/);
  assert.match(verify, /sending `merge: human` to `human_merge` and `merge: agent` to `merge`/);
  assert.doesNotMatch(verify, /human_implement|## Host request|mergeable_state/);

  const verifyActor = norm(read('factory/agents/verify.md'));
  assert.match(verifyActor, /trust gate for autonomous merging, decoupled from human approval[\s\S]*Follow the `verify` column brief for the `risk: high` deepening checks/i);
  assert.doesNotMatch(verifyActor, /risky-surface|isolated candidate environment/,
    'verify actor brief points at the column brief instead of restating the deepening rule');

  const merge = norm(read('factory/columns/merge.md'));
  assert.match(merge, /autonomous merge path for the default `merge: agent`[\s\S]*`merge: human` routes a merge outcome through `human_merge` first/);
  assert.match(merge, /same rejection recurs without progress/);
  assert.match(merge, /never retry an identical failure in a loop/);
  assert.match(merge, /run `just wake <this-ticket-id>`[\s\S]*reconciles the persistent `pr-checks` watcher/);
  assert.match(merge, /shared brief's persistent PR watcher rule applies before preflight/);
  assert.doesNotMatch(merge, /non-GitHub|conflict fallback/i,
    'merge points at the shared watcher rule and carries no fallback reference');
  assert.doesNotMatch(merge, /mergeable_state|multica issue pull-requests <this-ticket-id>|human merge gate's `pr-merged`/);
  assert.match(merge, /Route with `just route <this-ticket-id> merged`/);
  assert.doesNotMatch(merge, /retry the call once|retry budget|loop retries in one run/i);
  assert.doesNotMatch(merge, /\{\{status:human_implement\}\}|\{\{status:rollout\}\}/);
  assert.match(merge, /route table reaches `rollout` when `deploy: yes`, otherwise `done`/);
  assert.match(merge, /shared brief's field-to-route substitution and ticket-closure rule/);

  const mergeActor = norm(read('factory/agents/merge.md'));
  assert.match(mergeActor, /With `merge: agent` \(the default\), you land a change the trust gate has verified autonomously[\s\S]*`merge: human` routes to the human merge gate before you/);
  assert.doesNotMatch(mergeActor, /human_implement/);

  const rollout = norm(read('factory/columns/rollout.md'));
  assert.match(rollout, /Follow the shared brief's host boundary/);
  assert.match(rollout, /release tag, image or deploy[\s\S]*merged commit[\s\S]*exists[\s\S]*production serves it/);
  assert.doesNotMatch(rollout, /If missing access/);

  const host = norm(read('factory/columns/host.md'));
  assert.match(host, /route with `just route <this-ticket-id> host-returned`[\s\S]*resumes the `return:` column key named by the request block/);
  assert.match(host, /Follow the shared brief's host boundary/);
  assert.doesNotMatch(host, /one of \{\{status:/);
  assert.doesNotMatch(host, /touches production without recorded human approval/);
  assert.doesNotMatch(host, /If access is missing/);

  const hostActor = norm(read('factory/agents/host.md'));
  assert.match(hostActor, /Follow the shared brief's `## Host boundary`/);
  assert.doesNotMatch(hostActor, /never widen scope|never push or commit code|never touch production/);

  const rolloutActor = norm(read('factory/agents/rollout.md'));
  assert.match(rolloutActor, /Follow the shared brief's `## Host boundary`/);
  assert.doesNotMatch(rolloutActor, /never widen scope|never push or commit code|never touch production/);

  const humanMerge = norm(read('factory/columns/human_merge.md'));
  assert.match(humanMerge, /Human merge gate, entered from a merge outcome only when the live fields block carries `merge: human`/);
  assert.match(humanMerge, /approve by moving the ticket to `merge`/);
  assert.match(humanMerge, /merge the PR directly and move the ticket to `merge`/);
  assert.match(humanMerge, /`risk` controls verification depth, not entry to this gate, and revising `merge` to `agent` and moving the ticket to `merge` lets the `merge` actor land the change instead/);
  assert.doesNotMatch(humanMerge, /lowers the risk|still move it to `merge`; approval is the decision/);
  assert.match(humanMerge, /shared brief's idling-status rule/);
  assert.match(humanMerge, /`approved` to approve, `send-back` to return it, `defer` to leave the pending decision with the human, `cancel` when the human cancels/);
  assert.match(humanMerge, /shared brief's persistent PR watcher rule and native relation wakeups apply while the ticket waits here[\s\S]*`pr-conflicts` can route the ticket back to implement with the conflict route[\s\S]*`pr-merged` continues the ticket on a direct PR merge/);
  assert.doesNotMatch(humanMerge, /any comment, chat decision, PR discussion/);
  assert.doesNotMatch(humanMerge, /not to move/i);

  const humanTriage = norm(read('factory/columns/human_triage.md'));
  assert.match(humanTriage, /continue[\s\S]*re-plan[\s\S]*cancel/);
  assert.match(humanTriage, /activates the idling ticket under the shared brief's idling-status rule[\s\S]*records the decision in place in the ticket body and routes with[\s\S]*`just route <this-ticket-id> <outcome>`[\s\S]*`continue-<column key>`[\s\S]*`cancel`[\s\S]*`defer`/);
  assert.match(humanTriage, /human-request-returned/);
  assert.match(humanTriage, /## Human request[\s\S]*copy-paste step[\s\S]*## Human evidence/);
  assert.doesNotMatch(humanTriage, /ticket sits in `blocked`/);
  assert.doesNotMatch(humanTriage, /The comment is the decision\. Once it is recorded/);

  const humanReply = norm(read('factory/columns/human_reply.md'));
  assert.match(humanReply, /`## Waiting` block[\s\S]*`return:` key and pending item/);
  assert.match(humanReply, /factory's human-decision flow under the shared brief's idling-status rule and waiting rule/);
  assert.doesNotMatch(humanReply, /woken actor records|routes the ticket back|human may also move|An agent never picks the direction/,
    'human_reply points at the shared waiting rule instead of restating it');
});

test('the shared brief owns the checkout modes and daemon sidecar rules', () => {
  const shared = norm(read('factory/agents/_shared.md'));
  assert.match(shared, /## Checkout modes/);
  assert.match(shared,
    /one of two checkout modes[\s\S]*starts inside the project repository checkout[\s\S]*shared in-place checkout[\s\S]*Work in the current directory[\s\S]*never run `multica repo checkout`[\s\S]*nested checkout inside the shared in-place checkout/);
  assert.match(shared,
    /starts in a managed task workdir[\s\S]*no repository[\s\S]*Run `multica repo checkout <project repository url>` first[\s\S]*Use the `resources\[\]\.resource_ref\.url` field where `resources\[\]\.resource_type` is `github_repo` for the project repository, found in `\.multica\/project\/resources\.json`[\s\S]*repository-named subdirectory[\s\S]*agent\/<seat>\/<taskhash>[\s\S]*Work in the checked-out repository directory/);
  assert.match(shared, /platform runtime brief's repository checkout instruction/);
  for (const path of DAEMON_SIDECAR_PATHS) {
    assert.ok(shared.includes(`\`${path}\``), `shared brief names daemon sidecar path ${path}`);
  }
  assert.match(shared,
    /Daemon sidecars stay out of every commit and PR diff in both checkout modes[\s\S]*daemon injects them into the run root and later removes them/);
  assert.match(shared,
    /`\.multica\/`[\s\S]*provider skill paths `\.pi\/skills\/`[\s\S]*`\.claude\/skills\/`[\s\S]*auto-managed `MULTICA-RUNTIME` block appended to `AGENTS\.md`/);
  assert.match(shared,
    /Never add, commit, edit, delete or revert a daemon sidecar[\s\S]*Add only the ticket's paths to the Git index by naming them; never use `git add -A` or `git add \.`[\s\S]*Never use `git commit -a`, `git commit -am` or `git commit --all`/);
  assert.match(shared,
    /`git commit -a`, `git commit -am` or `git commit --all`[\s\S]*commit every tracked modification[\s\S]*modified `AGENTS\.md`[\s\S]*daemon sidecar[\s\S]*`git diff --cached` check/);
  assert.match(shared,
    /daemon sidecar modifies a tracked file such as `AGENTS\.md`[\s\S]*`git diff --cached` contains no daemon sidecar/);
  assert.match(shared,
    /A project repository checkout can hold work that is not the ticket's[\s\S]*Never commit, stash, reset, clean, switch over or discard that work[\s\S]*Take or switch the ticket branch under the `triage` column's branch procedure in the checked-out repository directory/);
  const rawShared = read('factory/agents/_shared.md');
  const vocab = rawShared.slice(rawShared.indexOf('## Vocabulary'));
  assert.match(vocab,
    /^\| shared in-place checkout \|[^\n]*current directory[^\n]*never runs `multica repo checkout`[^\n]*\| shared tree, shared workdir \|$/m);
  assert.match(vocab,
    /^\| managed task workdir \|[^\n]*no repository[^\n]*`multica repo checkout <project repository url>`[^\n]*checked-out repository directory[^\n]*\| task directory, sandbox workdir \|$/m);
  assert.match(vocab,
    /^\| daemon sidecar \|[^\n]*run root[^\n]*shared in-place checkout[^\n]*managed task workdir[^\n]*`\.multica\/`[^\n]*`\.pi\/skills\/`[^\n]*`\.claude\/skills\/`[^\n]*`MULTICA-RUNTIME`[^\n]*never adds, commits, edits, deletes or reverts it/m);
  const daemonRow = vocab.split('\n').find(line => line.startsWith('| daemon sidecar |')) ?? '';
  for (const path of DAEMON_SIDECAR_PATHS) {
    assert.ok(daemonRow.includes(`\`${path}\``), `daemon sidecar row names ${path}`);
  }
  for (const file of ['README.md', 'AGENTS.md', 'factory/README.md']) {
    const text = norm(read(file));
    assert.match(text, /checkout modes/i, `${file}: names both checkout modes`);
    assert.match(text, /shared in-place checkout/i, `${file}: names the shared in-place checkout`);
    assert.match(text, /managed task workdir/i, `${file}: names the managed task workdir`);
    assert.match(text, /shared brief's `## Checkout modes` rule/,
      `${file}: points at the shared brief's checkout modes rule instead of restating it`);
    assert.match(text, /run-root working-`AGENTS\.md` `MULTICA-RUNTIME` block stripper `stripRuntimeBlock`/,
      `${file}: describes stripRuntimeBlock with run-root wording`);
    assert.doesNotMatch(text, /\.multica\/|\.pi\/skills\/|origin\/main/,
      `${file}: does not copy the checkout modes rule's details`);
    assert.doesNotMatch(text, /multica repo checkout|shared-checkout|\bshared checkout\b/i,
      `${file}: does not copy conditional checkout commands or use a non-canonical term`);
  }
  assert.match(norm(read('AGENTS.md')),
    /canonical factory rules live once[\s\S]*checkout modes/,
    'AGENTS.md lists checkout modes in the universal-rule inventory');
  assert.match(norm(read('README.md')),
    /canonical rules live once[\s\S]*checkout modes/,
    'README.md lists checkout modes in the universal-rule inventory');
  assert.match(norm(read('factory/README.md')),
    /## Where a rule lives[\s\S]*checkout modes/,
    'factory/README.md lists checkout modes in the universal-rule inventory');
});

test('daemon sidecar paths are one documented root-level set and undocumented or tracked sidecar content is caught', t => {
  const expected = ['.multica/', '.pi/skills/', '.claude/skills/', '.codex/skills/', '.cursor/skills/', '.gemini/skills/', '.opencode/skills/'];
  assert.deepEqual([...DAEMON_SIDECAR_PATHS], expected, 'sidecar paths are one exact documented set');
  for (const path of expected) assert.ok(isDaemonSidecarPath(`${path}demo/file.md`), `skips ${path}`);
  assert.ok(isDaemonSidecarPath('.multica/project/resources.json'));
  assert.ok(!isDaemonSidecarPath('.agents/skills/demo/SKILL.md'), 'undocumented .agents is scanned');
  assert.ok(!isDaemonSidecarPath('.claude/settings.json'), 'only provider skill paths are sidecars');
  assert.ok(!isDaemonSidecarPath('.pi/notes.md'), 'files outside provider skill paths are scanned');
  assert.ok(!isDaemonSidecarPath('nested/.pi/skills/demo/SKILL.md'), 'the skip applies only at the checkout root');

  const dir = mkdtempSync(join(tmpdir(), 'factory-sidecar-paths-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  mkdirSync(join(dir, '.multica', 'project'), { recursive: true });
  writeFileSync(join(dir, '.multica', 'notes.md'), '# sidecar\n');
  mkdirSync(join(dir, '.pi', 'skills', 'demo'), { recursive: true });
  writeFileSync(join(dir, '.pi', 'skills', 'demo', 'SKILL.md'), '# skill\n');
  mkdirSync(join(dir, '.pi', 'notes'), { recursive: true });
  writeFileSync(join(dir, '.pi', 'notes', 'README.md'), '# scanned\n');
  mkdirSync(join(dir, '.agents', 'skills'), { recursive: true });
  writeFileSync(join(dir, '.agents', 'skills', 'SKILL.md'), '# scanned\n');
  mkdirSync(join(dir, 'nested', '.multica'), { recursive: true });
  writeFileSync(join(dir, 'nested', '.multica', 'README.md'), '# scanned\n');
  assert.deepEqual(markdownSurfaces(dir).map(file => relative(dir, file).replaceAll('\\', '/')), [
    '.agents/skills/SKILL.md',
    '.pi/notes/README.md',
    'nested/.multica/README.md',
  ], 'the walker skips only documented root sidecar paths');

  assert.ok(existsSync(join(ROOT, '.git')),
    'the tracked sidecar and runtime-block check requires a Git checkout');
  const tracked = execFileSync('git', ['-C', ROOT, 'ls-files', '-z'], { encoding: 'utf8' })
    .split('\0').filter(Boolean);
  const offenders = tracked.filter(isDaemonSidecarPath);
  assert.deepEqual(offenders, [], 'no tracked file may live under a daemon sidecar path');
  for (const [label, args] of [
    ['HEAD', ['show', 'HEAD:AGENTS.md']],
    ['staged index', ['show', ':AGENTS.md']],
  ]) {
    const committed = execFileSync('git', ['-C', ROOT, ...args], { encoding: 'utf8' });
    assert.doesNotMatch(committed, /<!-- BEGIN MULTICA-RUNTIME/,
      `committed AGENTS.md (${label}) carries no MULTICA-RUNTIME block marker`);
  }
});

test('the runtime block stripper applies only to the working AGENTS.md at a daemon run root', t => {
  const dir = mkdtempSync(join(tmpdir(), 'factory-runtime-block-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const runtime = '<!-- BEGIN MULTICA-RUNTIME (auto-managed; do not edit) -->\n## Runtime\n\nprivate task prose\n<!-- END MULTICA-RUNTIME -->\n';
  const content = `# repo\n\nTracked content.\n\n${runtime}`;
  assert.equal(isRunRoot(dir), false);
  assert.equal(stripRuntimeBlock(content, { root: dir, rel: 'AGENTS.md' }), content,
    'a checkout without the daemon run-root sidecar keeps the runtime block so a committed block fails checks');
  mkdirSync(join(dir, '.multica'));
  assert.equal(isRunRoot(dir), true);
  assert.equal(stripRuntimeBlock(content, { root: dir, rel: 'AGENTS.md' }).trim(),
    '# repo\n\nTracked content.', 'the run-root AGENTS.md working copy drops the injected block');
  assert.equal(stripRuntimeBlock(content, { root: dir, rel: 'README.md' }), content,
    'the strip does not apply to other files');
  assert.equal(stripRuntimeBlock(content), content,
    'the strip requires an explicit daemon run root and AGENTS.md path');
});

test('repository docs describe test helpers and plain-language coverage accurately', () => {
  for (const file of ['AGENTS.md', 'README.md', 'factory/README.md']) {
    const text = norm(read(file));
    assert.match(text,
      /plain-language\.test\.js[\s\S]*daemon-sidecar skip[\s\S]*runtime-block stripping/,
      `${file}: plain-language summary names the sidecar skip and runtime-block stripping`);
    assert.match(text, /isDaemonSidecarPath/,
      `${file}: names the sidecar path matcher consumed by the config check`);
    assert.match(text, /config check uses only `isDaemonSidecarPath`/,
      `${file}: says the config check uses only the sidecar path matcher`);
    assert.doesNotMatch(text, /shared-checkout|\bshared checkout\b/i,
      `${file}: uses the canonical shared in-place checkout term`);
  }
});

test('triage fetches origin and cuts or switches the ticket branch in the checked-out repository without touching unrelated work', () => {
  const triage = norm(read('factory/columns/triage.md'));
  assert.match(triage,
    /Follow the shared brief's `## Checkout modes` rule[\s\S]*checked-out repository directory/);
  assert.doesNotMatch(triage, /multica repo checkout|managed task workdir|shared in-place checkout/,
    'triage points at the shared checkout modes rule instead of restating the conditional');
  assert.match(triage, /Run `git fetch --prune origin` in the checked-out repository directory/);
  assert.doesNotMatch(triage, /Run `git fetch origin`/, 'triage prunes stale remote-tracking refs');
  assert.match(triage,
    /Set the expected base ref to `origin\/main` for a root or integration parent ticket[\s\S]*`origin\/<parent-key>` for a child ticket/,
    'triage names the expected base ref for root and child tickets');
  assert.match(triage,
    /Before switching to an existing local branch named exactly the ticket key[\s\S]*verify that it carries no unrelated commits[\s\S]*git rev-parse --abbrev-ref <ticket-key>@\{upstream\}[\s\S]*When `origin\/<ticket-key>` exists, the upstream must be `origin\/<ticket-key>`[\s\S]*git rev-parse <ticket-key>[\s\S]*git rev-parse <expected-ref>/,
    'triage names the commands that verify an existing local branch against its remote or expected base');
  assert.match(triage,
    /local branch diverges from that ref, lacks the required upstream or carries any other commit[\s\S]*leave it in place[\s\S]*branch name and `git log --oneline` evidence[\s\S]*`just route <this-ticket-id> uncertain` to `human_triage`/,
    'triage leaves a diverged or upstream-less local branch in place and routes uncertain');
  assert.match(triage, /When the branch already exists locally and passes that check, run `git switch <ticket-key>`/);
  assert.match(triage, /git switch --track origin\/<ticket-key>/);
  assert.match(triage, /git switch --create <ticket-key> --track origin\/main/);
  assert.match(triage, /git switch --create <ticket-key> --track origin\/<parent-key>/);
  assert.match(triage, /integration parent's frozen, pushed\s+branch named its ticket key instead of `main`/);
  assert.doesNotMatch(triage, /Verify an existing local child branch by the same rule/,
    'triage folds the child existing-branch check into the single verification block');
  assert.match(triage, /git push --set-upstream origin <ticket-key>/);
  assert.match(triage, /Never commit, stash, reset, clean or discard work that is not the ticket's/);
  assert.match(triage,
    /Never commit, stash, reset, clean or discard work that is not the ticket's[\s\S]*switching would overwrite or remove that work[\s\S]*Run `git fetch --prune origin`[\s\S]*Before switching to an existing local branch/,
    'triage states the unrelated-work constraints before the branch steps');
  assert.match(triage,
    /Before switching to an existing local branch[\s\S]*git switch <ticket-key>[\s\S]*git push --set-upstream origin <ticket-key>/,
    'triage verifies an existing local branch before switching and pushes only after it');
  assert.match(triage,
    /switching would overwrite or remove that work, leave it in place[\s\S]*`just route <this-ticket-id> uncertain` to `human_triage`/);
  assert.match(norm(read('factory/agents/triage.md')), /shared brief's `## Checkout modes` rule/);
});

test('implement points at the checkout modes rule and adds only ticket paths and never daemon sidecars to the Git index', () => {
  const shared = norm(read('factory/agents/_shared.md'));
  const column = norm(read('factory/columns/implement.md'));
  const actor = norm(read('factory/agents/implement.md'));
  for (const [file, text] of [
    ['factory/agents/_shared.md', shared],
    ['factory/columns/implement.md', column],
    ['factory/agents/implement.md', actor],
  ]) {
    assert.match(text, /`git commit -a`, `git commit -am` or `git commit --all`/,
      `${file}: bans git commit -a, -am and --all`);
  }
  for (const [file, text] of [['factory/columns/implement.md', column], ['factory/agents/implement.md', actor]]) {
    assert.match(text, /shared brief's `## Checkout modes` rule/i, `${file}: points at the checkout modes rule`);
    assert.match(text, /ticket branch[\s\S]*`triage` column's branch procedure/i,
      `${file}: switches to the ticket branch under the triage procedure`);
    assert.doesNotMatch(text, /multica repo checkout|managed task workdir|shared in-place checkout/i,
      `${file}: points at the shared checkout modes rule instead of restating the conditional`);
    assert.match(text, /never add or commit (?:a )?daemon sidecars?/i, `${file}: bans daemon sidecars in commits`);
    assert.match(text, /Add only the ticket's paths to the Git index/i, `${file}: adds explicit ticket paths`);
  }
  assert.match(column, /never use `git add -A` or `git add \.`/);
  assert.match(column,
    /`git diff --cached` contains only the ticket's paths and hunks and no\s+daemon sidecar/);
  assert.match(column, /Do not commit, stash, reset, clean or discard work that is not the ticket's/);
});

test('the factory sync prompt points at the checkout modes rule and handles both tag bootstraps without moving a shared in-place checkout', () => {
  const sync = norm(read('factory/sync.md'));
  assert.match(sync, /shared brief's `## Checkout modes` rule/);
  assert.match(sync,
    /shared brief's `## Checkout modes` rule for the project repository `https:\/\/github\.com\/[^`]+\/multica-workspace`/);
  assert.doesNotMatch(sync, /multica repo checkout|starts inside the project repository checkout|starts in a managed task workdir/,
    'sync points at the shared checkout modes rule instead of restating the conditional');
  assert.match(sync, /Run `git fetch --tags` in the checked-out repository directory/);
  assert.match(sync, /Select the highest `vMAJOR\.MINOR\.PATCH` tag into `tag`/);
  assert.match(sync, /Reject a tag that does not match `\^v\[0-9\]\+\\\.\[0-9\]\+\\\.\[0-9\]\+\$`/);
  assert.match(sync, /\[\[ "\$tag" =~ \^v\[0-9\]\+\\\.\[0-9\]\+\\\.\[0-9\]\+\$ \]\]/);
  assert.doesNotMatch(sync, /v\[0-9\]\*\.\[0-9\]\*\.\[0-9\]\*/,
    'the sync prompt rejects the previous weak unanchored tag pattern');
  assert.match(sync, /git show-ref --verify --quiet "refs\/tags\/\$tag"/);
  assert.match(sync, /Resolve the commit SHA into `sha`[\s\S]*git rev-parse --verify --quiet "refs\/tags\/\$tag\^\{commit\}"/);
  assert.match(sync,
    /In a shared in-place checkout[\s\S]*sync_root=\$\(mktemp -d "\$PWD\/\.factory-sync\.XXXXXX"\)[\s\S]*trap 'rm -rf -- "\$sync_root"' EXIT/,
    'the sync prompt guards temporary-directory cleanup with an EXIT trap in the same shell');
  assert.match(sync, /git archive "\$sha" \| tar -x -C "\$sync_root"/);
  assert.doesNotMatch(sync, /git archive "\$tag"/, 'the sync prompt archives the recorded commit SHA');
  assert.match(sync, /EXIT trap removes the temporary directory when the shell session ends/);
  assert.match(sync, /The `\.gitignore` entry `\.factory-sync\.\*` keeps an interrupted run's temporary directory out of Git/);
  assert.doesNotMatch(sync, /leaves no file from it in Git/, 'the trap and ignore entry are separate facts');
  assert.match(sync, /Do not pull, check out or detach `main` or the shared in-place checkout/);
  assert.match(sync,
    /In a managed task workdir,[\s\S]*check out that exact tag detached[\s\S]*git checkout --detach "\$sha"[\s\S]*sync_root=\$PWD/,
    'the managed task workdir restores the pre-#293 checkout-and-tag bootstrap');
  assert.match(sync, /node "\$sync_root\/factory\/sync\.js"/);
  assert.match(sync, /one shell session so `\$sync_root` stays set/,
    'the sync prompt keeps the temp path valid across its steps');
  assert.doesNotMatch(sync, /from (?:that|the same) tagged tree/,
    'the sync prompt does not say to run an absolute path from its own tree');
  assert.match(read('.gitignore'), /^\.factory-sync\.\*$/m,
    'an interrupted sync temp directory is ignored by Git');
  assert.match(norm(read('factory/README.md')),
    /`factory\/sync\.md` owns the sync prompt for both modes[\s\S]*exports the release tag tree to a temporary directory in a shared in-place checkout[\s\S]*checks out the release tag detached in a managed task workdir/,
    'factory/README.md states the sync flow for both checkout modes');
});

test('the integration-parent rule has one canonical home, the integration-parent skill is the method and docs point at them', () => {
  const shared = norm(read('factory/agents/_shared.md'));
  assert.match(shared,
    /Integration-parent rule: any active change ticket may spawn linked child change tickets when necessary[\s\S]*remains their integration parent under the normal Change flow, with no new column or actor[\s\S]*factory-local `integration-parent` skill owns the method/);
  assert.match(shared,
    /parent's branch is the integration target \(the integration branch\)/);
  assert.match(shared,
    /`triage` cuts and pushes the ticket branch from its base[\s\S]*A child at triage is cut from the parent's frozen, pushed base, not from `main`/);
  assert.match(shared,
    /A child is created only after the parent's integration branch exists and is pushed[\s\S]*parent's `implement` pushes any frozen base before children are cut from it/);
  assert.match(shared,
    /Child PRs target the parent branch, and child `merge` lands into the parent branch and closes the child there[\s\S]*parent's PR to `main` is the single integration PR that `review`, `verify` and `merge` gate once after its children close/);
  assert.match(shared,
    /parent stops moving the integration branch while children are active/);
  assert.match(shared,
    /While children are active, the parent stays in its current column and assignee with a\s+`## Blocked` wait marker naming the children and no `return:` line or route[\s\S]*`flow\.js` refuses the parent advancing to review, verify, merge or closure while any child is open/);
  assert.match(shared,
    /A child whose parent branch is not pushed writes no `## Blocked` wait marker for its `--parent`\s+relation[\s\S]*`triage` routes it with the `uncertain` outcome to `human_triage`/);
  assert.match(shared,
    /Conflicts inside a child branch are resolved by that child's `implement` against the integration target, with semantic incompatibility escalating/);
  assert.match(shared,
    /After the last child closes, the child and dependency wakeup rule owns the native sub-issue wakeup,\s+the integration readback and the in-place resume with no status route/);
  assert.match(shared,
    /A child ticket's `merge` closes the child at `done` when its PR lands into the integration parent's branch[\s\S]*integration parent carries deploy and rollout/);
  const rawShared = read('factory/agents/_shared.md');
  const section = rawShared.slice(rawShared.indexOf('## Vocabulary'));
  assert.match(section, /^\| integration parent \|[^\n]*no new column or actor[^\n]*frozen, pushed base[^\n]*single PR to `main`[^\n]*once after its children close/m);
  assert.match(section, /^\| integration branch \|[^\n]*frozen, pushed ticket branch[^\n]*stops moving it while children are active/m);
  assert.match(section, /^\| child ticket \|[^\n]*linked with `--parent`[^\n]*integration branch/m);
  assert.match(section, /^\| field-to-route substitution \|[^\n]*child ticket's merge closes the child at `done` rather than `rollout`/m);
  assert.match(section, /^\| ticket closure \|[^\n]*child ticket closes at `done` when its `merge` lands in the integration branch/m);

  const skill = norm(read('factory/skills/integration-parent/SKILL.md'));
  assert.match(skill, /^---\s+name: integration-parent\s+description:/);
  assert.match(skill, /shared brief's integration-parent rule/);
  assert.match(skill, /contract lives only in `factory\/agents\/_shared\.md`/);
  assert.match(skill, /Confirm the shared rule's pushed-parent-branch precondition before creating any child/);
  assert.match(skill, /mention form for visibility only[\s\S]*`--parent` relation drives the platform's native sub-issue wakeup/);
  assert.match(skill, /never assume `main` for a child/);
  assert.match(skill, /leave it in its current column and assignee with a `## Blocked` wait[\s\S]*marker naming the children; do not route[\s\S]*Follow the shared brief's child and dependency wakeup rule for the native sub-issue wakeup,\s+integration readback, wait-marker cleanup and in-place resume/);
  assert.match(skill, /write no `## Blocked` wait marker for the child's\s+`--parent` relation[\s\S]*`just route <this-ticket-id> uncertain`/);
  assert.doesNotMatch(skill, /checks that every child is terminal|resumes the current column's work in place/,
    'the integration-parent skill points at the resume procedure instead of repeating it');
  const changeSkill = norm(read('factory/skills/change/SKILL.md'));
  assert.match(changeSkill, /Follow the shared brief's child and dependency wakeup rule/,
    'the change skill points at the shared child and dependency wakeup rule');
  assert.doesNotMatch(changeSkill,
    /checks that every child(?: and blocker)? is terminal|resumes the current column's work in place|native sub-issue wakeup starts the current column actor/,
    'the change skill points at the resume procedure instead of repeating it');
  assert.match(skill, /`just route <this-ticket-id> uncertain`/);
  assert.match(skill, /semantically override another[\s\S]*`just route <this-ticket-id> escalate`/);
  assert.doesNotMatch(skill,
    /Child PRs target the parent branch|single integration PR|frozen, pushed base|closes the child there at `done`/,
    'the integration-parent skill points at the contract instead of restating its topology clauses');

  const implement = norm(read('factory/columns/implement.md'));
  assert.match(implement, /integration-parent rule and the `integration-parent` skill[\s\S]*root ticket, an integration parent after its children close, or a child ticket/);
  assert.match(implement, /integration target[\s\S]*semantically incompatible[\s\S]*escalate/);
  const merge = norm(read('factory/columns/merge.md'));
  assert.match(merge, /integration parent's branch for a child[\s\S]*child PR lands in the integration parent's branch and closes the child at `done` there/);
  for (const file of ['README.md', 'AGENTS.md', 'factory/README.md']) {
    const text = norm(read(file));
    assert.match(text, /integration parent[\s\S]*(?:under|inside|by) the normal Change flow[\s\S]*no new column or actor/,
      `${file} names integration parents and the no-new-column/actor rule`);
    assert.match(text, /factory\/agents\/_shared\.md|`agents\/_shared\.md`/,
      `${file} points at the canonical shared brief`);
    assert.match(text, /`integration-parent` skill/, `${file} points at the integration-parent skill`);
    assert.doesNotMatch(text, /children are cut at triage from the parent's frozen, pushed base/,
      `${file} does not restate the canonical integration-parent rule`);
  }
});

test('the read-only quality specialist checks named quality bars and review invokes it with docs and security', () => {
  const quality = cfg.agents.find(a => a.name === 'quality');
  assert.ok(quality, 'quality actor is declared');
  assert.equal(quality.instructions, 'agents/quality.md');
  const brief = norm(read('factory/agents/quality.md'));
  assert.match(brief, /Read-only specialist/);
  assert.match(brief, /named comparable reference or measurable threshold[\s\S]*UI or website, docs or writing, CLI UX, or performance with a benchmark/);
  assert.match(brief, /Require or check that bar and report concrete gaps/i);
  assert.match(brief, /no meaningful quality bar exists[\s\S]*say so explicitly/);
  assert.match(brief, /Do not edit files and do not move the ticket/);

  const review = norm(read('factory/columns/review.md'));
  assert.match(review, /every specialist actor in the live catalog whose description matches a domain the diff touches/);
  assert.match(review, /include `quality` alongside `docs` and `security`/);
  assert.match(review, /decide only after every specialist you mentioned has reported/);
  assert.doesNotMatch(review, /when a touched surface has a named quality bar/);
  assert.doesNotMatch(review, /`security` and\/or `docs`/);

  for (const file of ['README.md', 'AGENTS.md', 'factory/README.md']) {
    const text = norm(read(file));
    assert.match(text, /`quality`/, `${file} names the quality specialist`);
    assert.match(text, /quality bar/, `${file} names the quality bar`);
    assert.match(text, /Read-only specialists \([^)]*\)/, `${file} names the read-only specialists`);
    assert.doesNotMatch(text, /Read-only specialists \([^)]*`debug`/, `${file} does not classify debug as always read-only`);
    assert.match(text, /`debug` specialist[\s\S]*works read-only unless the invoking brief explicitly asks for a fix in the working tree/, `${file} preserves debug's fix exception`);
    assert.match(text, /waits for their reports before deciding/, `${file} waits for every specialist report`);
  }
});

test('declared skill descriptions match their skill frontmatter', () => {
  for (const s of cfg.skills) {
    const text = read(`factory/${s.content}`);
    const m = /^---\n[\s\S]*?^description:\s*(.+)$/m.exec(text);
    assert.ok(m, `${s.name}: skill frontmatter carries a description`);
    const front = m[1].trim().replace(/^["']|["']$/g, '');
    if (s.description !== undefined) {
      assert.equal(s.description, front, `${s.name}: config description matches skill frontmatter`);
    }
  }
  const integrationParent = cfg.skills.find(s => s.name === 'integration-parent');
  assert.ok(integrationParent.description, 'integration-parent config description is explicit');
  assert.match(integrationParent.description, /follow the shared integration-parent rule/);
  assert.doesNotMatch(integrationParent.description,
    /freeze and push its integration branch|cut children from that base|single integration PR|gate it once after the children close/,
    'the integration-parent description does not restate the removed topology contract');
});

test('the shared brief scopes platform question cards out of the human-decision flow', () => {
  const shared = norm(read('factory/agents/_shared.md'));
  assert.match(shared,
    /No factory run posts a platform question card with `multica issue question ask`[\s\S]*ends its turn in place instead of routing the ticket to `human_reply`/);
  assert.match(shared,
    /This scopes the platform daemon's `### Asking for a decision` guidance out of the factory briefs for now/);
  assert.match(shared,
    /The comparison of the two flows and what a later switch to platform-native question cards would require live in `factory\/README\.md`/);
  const briefs = [
    ...cfg.agents.map(a => `factory/${a.instructions}`),
    ...cfg.columns.filter(c => c.instructions).map(c => `factory/${c.instructions}`),
  ];
  for (const file of briefs) {
    const text = norm(read(file));
    assert.doesNotMatch(text, /multica issue question ask|### Asking for a decision|question card/i,
      `${file}: restates the platform question-card rule instead of pointing at the shared waiting rule`);
  }
  for (const file of ['factory/columns/spec.md', 'factory/columns/plan.md', 'factory/columns/human_reply.md']) {
    assert.match(norm(read(file)), /shared brief's (?:idling-status rule and )?waiting rule/,
      `${file}: points at the shared waiting rule`);
  }
});

test('the factory guard has one home and is armed at capture without a separate confirmation', () => {
  const shared = norm(read('factory/agents/_shared.md'));
  assert.match(shared, /Workflow-mandated mutations on an active ticket need no separate confirmation[\s\S]*Those mutations are arming the factory guard, recording a decision and retrying a failed column/);
  assert.match(shared, /Factory guard: every active ticket carries exactly one persistent continuous factory guard[\s\S]*(?:kept|stays) alive and re-armed after firing until the ticket reaches a terminal column[\s\S]*Arm it at ticket capture before the first `triage` run[\s\S]*`general` does so through the `change` skill, and a human arms a ticket they cut with `just guard <ticket-id>`[\s\S]*`triage` ensures and reuses the existing guard with the same recipe[\s\S]*stays effective for later columns/);
  assert.match(shared, /The guard run's retry comment is the canonical `\[factory-guard:<column>\]` comment[\s\S]*`just retry <ticket-id>` posts it by default with marker `\[factory-guard:<ticket status key>\]` and message `Retry this column's step after the failed run\.`[\s\S]*`--marker`, `--message` and `--parent <comment-id>`/);
  assert.match(shared, /Canonical `\[factory-guard\]` instruction[\s\S]*`\[factory-wakeup:guard authority=wakeup\] \[factory-guard\] A run on this ticket failed or was cancelled[\s\S]*If another run is already active on the ticket, there is nothing to report: when this run's \[WAKEUP\] block offers the exact multica issue wakeup checkin <ticket-id> <rule-id> command, run it with --note "another run is active" instead of commenting; when it does not offer that command, post one short comment naming the active run\. Then re-arm this rule in place with multica issue wakeup update <ticket-id> <rule-id> and the same flags[\s\S]*the just retry recipe posts this comment with its default marker/);
  assert.match(shared, /Only when another run is already active on the ticket, the guard has nothing to report and the run's `\[WAKEUP\]` block offers the exact check-in command, it runs `multica issue wakeup checkin <ticket-id> <rule-id> --note <short note>` instead of commenting[\s\S]*When that block does not offer the exact command, it re-arms in place and posts one short comment naming the active run, without calling check-in[\s\S]*No other guard branch uses check-in[\s\S]*Condition rules such as `pr-conflicts`, `pr-merged` and `pr-checks` never call check-in, and no branch a person must act on does/);
  assert.match(shared, /If the same failure recurs without progress, or the ticket is not in an agent-handled column, move it to human_triage[\s\S]*never retry an identical failure in a loop/);
  assert.doesNotMatch(shared, /If a retry comment already exists|a guard run retries the column once|retries once/);

  const triageConfig = cfg.agents.find(a => a.name === 'triage');
  assert.match(triageConfig.description, /ensure the failure guard/);
  assert.doesNotMatch(triageConfig.description, /\barm(?:s|ing)? the failure guard\b/);

  const change = norm(read('factory/skills/change/SKILL.md'));
  assert.match(change, /Before moving it to `triage`, arm the ticket's persistent continuous failure guard with `just guard <ticket-id>`/);
  assert.match(change, /shared brief's canonical `\[factory-guard\]` instruction into a continuous `task\.failed,task\.cancelled` event wakeup targeting the `triage` actor/);
  assert.match(change, /workflow-mandated mutation on an active ticket, authorized without a separate confirmation/);
  assert.doesNotMatch(change, /\[factory-guard\] A run on this ticket/);
  assert.doesNotMatch(change, /--instruction-file/);

  for (const file of ['README.md', 'AGENTS.md', 'factory/README.md']) {
    const text = norm(read(file));
    assert.match(text, /just guard/, `${file} documents just guard`);
    assert.match(text, /just retry/, `${file} documents just retry`);
    assert.match(text, /multica issue wakeup checkin/, `${file} documents the guard check-in branch`);
    assert.match(text, /the run's `\[WAKEUP\]` block offers the exact/, `${file} documents the check-in gate`);
    assert.match(text, /re-arms (?:in place )?and posts one short comment/, `${file} documents the comment fallback without check-in`);
    assert.match(text, /\[factory-guard:<status key>\]/, `${file} documents the canonical retry marker`);
    assert.doesNotMatch(text, /\[factory-guard\] A run on this ticket failed or was cancelled/,
      `${file} does not restate the canonical guard instruction`);
  }
  const factoryReadme = norm(read('factory/README.md'));
  assert.match(factoryReadme, /--marker[\s\S]*--message[\s\S]*--parent <comment-id>/);
  const agentsDoc = norm(read('AGENTS.md'));
  assert.match(agentsDoc, /defaults to marker `\[factory-guard:<status key>\]`[\s\S]*--marker`, `--message` and `--parent <comment-id>`/);
  assert.match(agentsDoc, /tests\/config\.test\.js/);
  for (const file of ['README.md', 'AGENTS.md', 'factory/README.md']) {
    assert.match(norm(read(file)),
      /active tickets, idling statuses derived by declaration, live plan fields, human gates, field-to-route substitution, checkout modes, guardrails and exact-head check evidence, the factory guard, persistent PR watchers and native relation wakeups, and stopping and waiting/,
      `${file}: carries the canonical-rules list with guardrails and exact-head check evidence`);
  }

  const mdFiles = markdownSurfaces(ROOT).map(file => file.slice(ROOT.length + 1));
  const hits = mdFiles.filter(f => read(f).includes('[factory-guard] A run on this ticket failed or was cancelled'));
  assert.deepEqual(hits, ['factory/agents/_shared.md'], 'the canonical guard instruction has one home');
});

test('the vocabulary table carries the derived-status, human-column and waiting terms', () => {
  const shared = read('factory/agents/_shared.md');
  const section = shared.slice(shared.indexOf('## Vocabulary'));
  assert.match(section, /^\| active ticket \|[^\n]*any activity on a ticket idling in any column activates it[^\n]*actor woken records the decision in place[^\n]*without asking a human first/m);
  assert.match(section, /^\| idling status \|[^\n]*non-terminal column with no agent `actor`[^\n]*derived from the workflow declaration[^\n]*any activity on the ticket activates it/m);
  assert.doesNotMatch(section, /^\| idling status \|[^\n]*`backlog`/m);
  assert.match(section, /^\| terminal column \|[^\n]*`terminal: true`[^\n]*not activated as idling/m);
  assert.match(section, /^\| human column \|[^\n]*member-handled column[^\n]*escalation column, a human gate or the waiting column/m);
  assert.match(section, /^\| waiting block \|[^\n]*`## Waiting`[^\n]*`return:` waiting column key[^\n]*`human_reply`/m);
  assert.match(section, /^\| question card \|[^\n]*`multica issue question ask`[^\n]*scoped out[^\n]*`human_reply`[^\n]*0\.17\.4/m);
  assert.match(section, /^\| ticket body \|[^\n]*any wait marker and any waiting block/m);
  assert.match(section, /^\| ticket body \|[^\n]*any wait marker and any waiting block/m);
  assert.match(section, /^\| wait marker \|[^\n]*`## Blocked`[^\n]*no `return:` line and no route/m);
  assert.match(section, /^\| relation wakeup \|[^\n]*platform-native sub-issue wakeup and blocker-cleared enqueue[^\n]*no factory wakeup rule[^\n]*no status route/m);
  assert.match(section, /^\| wakeup reconciler \|[^\n]*legacy `children-done` and `issue-done:\*`/m);
  assert.match(section, /^\| field-to-route substitution \|[^\n]*`factory\/flow\.js`[^\n]*`human_implement` for `implement: human`[^\n]*`human_merge` for `merge: human` \(never from `risk: high`\)[^\n]*`verify` when it runs/m);
  assert.match(section, /^\| outcome token \|[^\n]*`satisfied`, `findings`, `pass`, `fail`, `merged`, `already-merged`, `triaged-fast`[^\n]*`just route <ticket> <outcome>`/m);
  assert.match(section, /^\| run authority \|[^\n]*`authority=wakeup`[^\n]*`authority=column`/m);
  assert.match(section, /^\| wakeup reconciler \|[^\n]*`just wake <ticket>`[^\n]*second run/m);
  assert.match(section, /^\| field revision \|[^\n]*one-line reason/m);
  assert.match(section, /^\| human gate \|[^\n]*default routes for `implement: human` and `merge: human`[^\n]*overridable by a field revision[^\n]*activity on an idling gate ticket/m);
  assert.match(section, /^\| specialist \|[^\n]*`security`, `docs`, `quality`[^\n]*`research`, `debug`, `scout`/m);
  assert.match(section, /^\| quality bar \|[^\n]*named comparable reference or measurable threshold[^\n]*`quality` specialist[^\n]*no meaningful bar exists/m);
  assert.doesNotMatch(section, /not to move the ticket/i);
  assert.match(section, /^\| risk \|[^\n]*`high` deepens verification[^\n]*revisable in place/m);
  assert.match(section, /^\| plan fields \|[^\n]*live fields block[^\n]*`implement`, `merge`, `merge_mode`[^\n]*any column may revise it in place[^\n]*rollback` block stays separate/m);
  assert.match(section, /^\| merge \|[^\n]*plan field `agent` or `human` \(default `agent`\)[^\n]*`human` is the only value that routes a merge outcome to the human merge gate `human_merge`[^\n]*`agent` lets the `merge` actor land a verified change autonomously/m);
  assert.match(section, /^\| verify \|[^\n]*plan field `yes` or `no`[^\n]*default for any ticket with executable behaviour[^\n]*trust gate for autonomous merging[^\n]*`risk: high` deepening it/m);
  assert.match(section, /^\| non-convergence \|[^\n]*actor-judged stop condition[^\n]*same failure or finding recurs without progress[^\n]*never retry an identical failure in a loop/m);
  assert.match(section, /^\| wait-and-retry rule \|[^\n]*never retry an identical failure in a loop[^\n]*same failure or finding recurs without progress/m);
  assert.match(section, /^\| review round \|[^\n]*same finding recurs without progress/m);
  assert.match(section, /^\| factory guard \|[^\n]*same failure recurs without progress/m);
  assert.doesNotMatch(section, /retries at most once|retries once|at most 3|4th/);
});

test('briefs and docs replace numeric step budgets with actor-judged non-convergence', () => {
  const files = ['README.md', 'AGENTS.md', 'factory/README.md', 'factory/agents/_shared.md',
    'factory/columns/review.md', 'factory/columns/merge.md'];
  for (const file of files) {
    const text = norm(read(file));
    assert.doesNotMatch(text,
      /max 3 rounds|at most 3 rounds|on the 4th|retry the call once|this step's retry budget|step budgets are parameters|retries at most once|a guard run retries the column once|If a retry comment already exists/,
      `${file}: carries no numeric step budget`);
    assert.match(text, /non-convergence|same (?:failure|finding|rejection) recurs without progress/i,
      `${file}: states actor-judged non-convergence`);
  }
  const shared = norm(read('factory/agents/_shared.md'));
  assert.match(shared, /never retry an identical failure in a loop/);
  assert.match(norm(read('README.md')), /non-convergence/);
  assert.doesNotMatch(read('README.md'), /max 3 rounds/);
});

test('docs record the current human_reply flow and compare platform question cards', () => {
  const factoryReadme = norm(read('factory/README.md'));
  const agents = norm(read('AGENTS.md'));
  const readme = norm(read('README.md'));
  assert.match(factoryReadme,
    /The factory's human-decision flow is the shared brief's waiting rule[\s\S]*## Waiting[\s\S]*human_reply[\s\S]*Platform agent question cards posted with `multica issue question ask`[\s\S]*scoped out of the factory briefs for now/);
  assert.match(factoryReadme, /Switching the factory to platform-native question cards is a human decision for later/);
  assert.match(factoryReadme,
    /\| Waiting state and status handling \|[\s\S]*\| Notification \|[\s\S]*\| Answer delivery and wakeup \|[\s\S]*\| Routing \|[\s\S]*\| Sandbox CLI prerequisite \|/);
  assert.match(factoryReadme,
    /status change reassigns it to that column's member handler[\s\S]*status, column and assignee stay unchanged/);
  assert.match(factoryReadme,
    /status-change and reassignment inbox notifications[\s\S]*question card is the run's thread reply[\s\S]*no status or assignment change to notify/);
  const readmeRaw = read('README.md');
  assert.match(readmeRaw, /spec -\.->\|"pause: ## Waiting \(return: spec\)"\| human_reply/,
    'README diagram shows the spec waiting route with its return key');
  assert.match(readmeRaw, /plan -\.->\|"pause: ## Waiting \(return: plan\)"\| human_reply/,
    'README diagram shows the plan waiting route with its return key');
  assert.match(readmeRaw, /human_reply -->\|"human reply recorded"\| spec/);
  assert.match(readmeRaw, /human_reply -->\|"human reply recorded"\| plan/);
  assert.match(factoryReadme,
    /activity activates the idling ticket[\s\S]*first answer wins[\s\S]*starts the next run automatically/);
  assert.match(factoryReadme,
    /`return: <column key>` in the `## Waiting` block[\s\S]*No status change or route is written while waiting/);
  assert.match(factoryReadme,
    /Multica CLI 0\.17\.4[\s\S]*`multica issue question ask` ships in the pinned Multica CLI 0\.17\.4[\s\S]*daemon injects `### Asking for a decision` guidance/);
  assert.match(factoryReadme,
    /What a later switch to platform-native question cards would require:[\s\S]*A human decision to switch[\s\S]*Confirming `multica issue question ask` in every runtime factory actors use[\s\S]*pinned Multica CLI 0\.17\.4 already ships it[\s\S]*Replacing the shared brief's waiting rule[\s\S]*Deciding the fate of the `human_reply` column/);
  assert.doesNotMatch(factoryReadme, /0\.16\.0|`multica issue` has no `question` subcommand/,
    'the question-card comparison carries the current 0.17.4 CLI pin, not the stale 0.16.0 claim');
  for (const [file, text] of [['AGENTS.md', agents], ['README.md', readme]]) {
    assert.match(text, /human-decision flow is the shared brief's waiting rule[\s\S]*## Waiting[\s\S]*human_reply/,
      `${file}: states the current human-decision flow`);
    assert.match(text, /platform agent question cards[\s\S]*scoped out of the factory briefs for now/i,
      `${file}: scopes platform question cards out`);
    assert.match(text, /comparison[\s\S]*factory\/README\.md/, `${file}: points at the flow comparison`);
    assert.match(text, /0\.17\.4/, `${file}: states the current 0.17.4 CLI pin`);
    assert.doesNotMatch(text, /0\.16\.0/, `${file}: drops the stale 0.16.0 CLI pin`);
  }
});

test('README, factory README and AGENTS.md point at the shared brief and drop duplicated rule prose', () => {
  for (const file of ['README.md', 'factory/README.md', 'AGENTS.md']) {
    const raw = read(file);
    const text = norm(raw);
    assert.match(raw, /\]\([^)]*agents\/_shared\.md\)/, `${file}: links the shared brief`);
    assert.ok(text.includes('factory/agents/_shared.md'), `${file}: names factory/agents/_shared.md`);
    assert.match(text, /active tickets/i, `${file}: pointer names active tickets`);
    assert.match(text, /idling status/i, `${file}: pointer names idling status by declaration`);
    assert.match(text, /live plan fields/i, `${file}: pointer names live plan fields`);
    assert.match(text, /human gates/i, `${file}: pointer names human gates`);
    assert.match(text, /field-to-route substitution/i, `${file}: pointer names field-to-route substitution`);
    assert.match(text, /stopping and waiting/i, `${file}: pointer names stopping and waiting`);
    assert.doesNotMatch(text, /any activity of any kind on the ticket/i,
      `${file}: drops the duplicated activity rule`);
    assert.doesNotMatch(text, /fields block is live state/i,
      `${file}: drops the duplicated live-fields prose`);
    assert.doesNotMatch(text, /human override/i, `${file}: drops the duplicated override prose`);
    assert.doesNotMatch(text, /activity on an idling gate ticket/i,
      `${file}: drops the duplicated gate-activity prose`);
    assert.doesNotMatch(text, /`backlog`, `todo`, `blocked`/,
      `${file}: drops the hardcoded idling key list`);
    assert.doesNotMatch(text, /`human_triage`, `human_implement` and `human_merge`/,
      `${file}: drops the old hardcoded human idling list`);
    assert.doesNotMatch(text, /mechanical move|mechanical resume/i,
      `${file}: drops the removed mechanical-move carve-out`);
    assert.doesNotMatch(text, /not to move the ticket/i,
      `${file}: drops the removed human-gate carve-out`);
  }
});

test('briefs name outcome tokens and just route or just wake instead of status tokens or raw wakeup creates', () => {
  const briefs = [
    'factory/agents/_shared.md',
    ...cfg.agents.map(a => `factory/${a.instructions}`),
    ...cfg.columns.filter(c => c.instructions).map(c => `factory/${c.instructions}`),
    'factory/skills/change/SKILL.md',
    'factory/skills/idea/SKILL.md',
    'factory/skills/review/SKILL.md',
  ];
  for (const file of briefs) {
    const text = read(file);
    assert.doesNotMatch(text, /\{\{status:/, `${file}: names a status token instead of an outcome token`);
    assert.doesNotMatch(text, /multica issue wakeup create/, `${file}: tells an actor to type a raw wakeup create command`);
  }
  for (const col of cfg.columns.filter(c => c.actor)) {
    const text = norm(read(`factory/${col.instructions}`));
    assert.match(text, /just route <this-ticket-id>/, `${col.key}: routes through just route`);
  }
  const shared = norm(read('factory/agents/_shared.md'));
  assert.match(shared, /## Run authority[\s\S]*\| `\[factory-wakeup:<name> authority=wakeup\]` \|[\s\S]*\| `\[factory-wakeup:<name> authority=column\]` \|/);
  assert.match(shared, /Never type a raw wakeup create command|Never type a raw `multica issue wakeup create` command/);
});

test('the shared brief carries the commit, PR title and ticket-closure rules', () => {
  const shared = norm(read('factory/agents/_shared.md'));
  assert.match(shared,
    /commit subject and PR title must satisfy the target repository's release\/commit convention and carry the bare ticket key/);
  assert.match(shared, /`type\(scope\): description, KEY-123`/);
  assert.match(shared, /one PR is one squash commit with the PR title as its subject/i);
  assert.match(shared,
    /only `merge` \(`deploy: no`\) or `rollout` \(`deploy: yes` after verified deployment\) moves a ticket to `done`/i);
  assert.match(shared,
    /a PR merge has no other default side effect[\s\S]*factory's persistent `pr-merged` watcher starts the `merge` actor run while an open or draft linked PR exists/);
  assert.match(shared, /Every factory ticket carries PR auto-complete off/);
  assert.match(shared,
    /A human may merge the PR directly[\s\S]*`human_merge` may either move the ticket to `merge` or merge the PR and move it there/);
  assert.match(shared,
    /`merge` accepts either an open or draft PR at the approved head or an already-merged linked PR at[\s\S]*PR's merged head \(`headRefOid` at merge\) equals the approved head[\s\S]*squash commit SHA on the PR's base[\s\S]*`main` for a root or integration parent's integration PR[\s\S]*integration parent's branch for a child[\s\S]*records the squash commit SHA on that base branch, the merged head and readback[\s\S]*runs `just route <ticket> already-merged`, the status-agnostic stale-safe closure route[\s\S]*It reaches `done` \(or `rollout` when `deploy: yes`\) only from `merge` or `human_merge`[\s\S]*routes to `human_triage` for a human decision[\s\S]*A child ticket closes at `done` there even when `deploy: yes`/);
  assert.match(shared,
    /never merge a pull request as a factory actor outside the `merge` step[\s\S]*human may merge the PR directly through `human_merge`/);
  assert.match(shared,
    /commit subject, PR title or branch carries the bare key[\s\S]*follow the commit and PR title convention above/);
});

test('the persistent pr-merged watcher and the status-agnostic closure route are squash-aware', () => {
  const shared = norm(read('factory/agents/_shared.md'));
  assert.doesNotMatch(shared, /routing with an open linked PR/,
    'the field-to-route bullet points at the wakeup rule instead of restating its trigger');
  assert.match(shared,
    /While any open or draft linked PR exists, the persistent `pr-merged` watcher \(`--until-pr merged`\) targets the `merge` actor[\s\S]*`\[factory-wakeup:pr-merged authority=wakeup\]` instruction continues the ticket from any active column after a direct human merge/);
  assert.match(shared, /the status-agnostic stale-safe closure route[\s\S]*It reaches `done` \(or `rollout` when `deploy: yes`\) only from `merge` or `human_merge`[\s\S]*routes to `human_triage` for a human decision[\s\S]*A child ticket closes at `done` there even when `deploy: yes`/);
  assert.doesNotMatch(shared, /merged SHA is the approved head/,
    'the already-merged check compares the PR merged head, not the squash commit SHA');
  assert.doesNotMatch(shared, /integration handoff/,
    'no undefined integration handoff is claimed');

  const merge = norm(read('factory/columns/merge.md'));
  assert.match(merge,
    /perform the shared brief's ticket-closure and PR-automation rule's already-merged check and readback/);
  const alreadyMerged = merge.slice(merge.indexOf('For an already-merged'), merge.indexOf('For an open or draft PR'));
  assert.doesNotMatch(alreadyMerged, /headRefOid|human_triage|approved head|squash commit SHA/,
    'the merge column points at the shared already-merged check instead of restating it');
  assert.match(merge, /Record the squash commit SHA and readback in the ticket body/);
  assert.doesNotMatch(merge, /merged SHA is the approved head/);
  assert.match(merge, /shared brief's persistent `pr-merged` watcher/);

  const mergeActor = norm(read('factory/agents/merge.md'));
  assert.doesNotMatch(mergeActor, /verify the merged SHA/,
    'the merge actor brief points at the squash-aware merged-head check');
  assert.match(mergeActor, /shared brief's ticket-closure and PR-automation rule/);
  assert.doesNotMatch(mergeActor, /integration target/);

  const humanMerge = norm(read('factory/columns/human_merge.md'));
  assert.match(humanMerge,
    /shared brief's persistent PR watcher rule and native relation wakeups apply while the ticket waits here[\s\S]*`pr-conflicts` can route the ticket back to implement with the conflict route[\s\S]*`pr-merged` continues the ticket on a direct PR merge/);

  const factoryReadme = norm(read('factory/README.md'));
  assert.match(factoryReadme,
    /the shared brief's ticket-closure and PR-automation rule continues the ticket on a direct human merge/i);

  const agents = norm(read('AGENTS.md'));
  assert.match(agents,
    /shared brief's ticket-closure and PR-automation rule[\s\S]*also covers the persistent `pr-merged` watcher and the squash-aware already-merged check and readback/);

  const files = [
    'AGENTS.md',
    'factory/README.md',
    'factory/agents/_shared.md',
    ...cfg.agents.map(a => `factory/${a.instructions}`),
    ...cfg.columns.filter(c => c.instructions).map(c => `factory/${c.instructions}`),
    'factory/skills/change/SKILL.md',
    'factory/skills/idea/SKILL.md',
    'factory/skills/review/SKILL.md',
  ];
  const rawCreateHomes = files.filter(file => read(file).includes('multica issue wakeup create'));
  assert.deepEqual(rawCreateHomes, [],
    'no brief tells an actor to type a raw wakeup create command');
  const prMergedHomes = files.filter(file => read(file).includes('[factory-wakeup:pr-merged authority=wakeup]'));
  assert.ok(prMergedHomes.includes('factory/agents/_shared.md'),
    'the shared brief names the pr-merged wakeup row');
});

test('implement, review, merge and human_merge use the commit and PR title convention', () => {
  const implementColumn = norm(read('factory/columns/implement.md'));
  assert.match(implementColumn,
    /PR title follows the shared brief's commit and PR title convention/);
  const implementActor = norm(read('factory/agents/implement.md'));
  assert.match(implementActor,
    /PR title under the shared brief's commit and PR title convention/);

  const review = norm(read('factory/columns/review.md'));
  assert.match(review,
    /Check the commit subject and PR title against the shared brief's commit and PR title convention under Standards/);
  const reviewSkill = norm(read('factory/skills/review/SKILL.md'));
  assert.match(reviewSkill,
    /Standards[\s\S]*commit subject and PR title against the shared brief's commit and PR title convention/);

  const merge = norm(read('factory/columns/merge.md'));
  assert.match(merge,
    /For an open or draft PR, refuse and route back with `just route <this-ticket-id> invalid` before[\s\S]*unless all hold[\s\S]*PR title or commit subject satisfies the shared brief's commit and PR title convention/);
  const alreadyMerged = merge.slice(merge.indexOf('For an already-merged'), merge.indexOf('For an open or draft PR'));
  assert.doesNotMatch(alreadyMerged, /PR title|commit subject|route back/,
    'the title refusal is scoped to the open PR path');
  assert.match(merge,
    /The step accepts either an open or draft PR at the approved head or an already-merged linked PR at that approved head/);
  assert.match(merge,
    /perform the shared brief's ticket-closure and PR-automation rule's already-merged check and readback/);
  assert.match(merge,
    /route table reaches `rollout` when `deploy: yes`, otherwise `done`/);
  assert.match(merge,
    /Route with `just route <this-ticket-id> merged` under the shared brief's field-to-route substitution and ticket-closure rule/);
  const mergeActor = norm(read('factory/agents/merge.md'));
  assert.match(mergeActor,
    /only factory actor[\s\S]*shared brief's commit and PR title convention/);

  const humanMerge = norm(read('factory/columns/human_merge.md'));
  assert.match(humanMerge, /merge the PR directly and move the ticket to `merge`/);
  assert.doesNotMatch(humanMerge, /never merge|must not merge/i,
    'human_merge may merge the PR directly');
});

test('the shared brief holds the guardrails and check evidence rule and the briefs point at it', () => {
  const shared = norm(read('factory/agents/_shared.md'));
  assert.match(shared, /## Guardrails and check evidence/);
  assert.match(shared,
    /Determinism before prompting; spend tokens on checking[\s\S]*A \*\*guardrail\*\* is mechanical enforcement in the target repository: types, compiler or lint rules, tests, property checks, schemas, codemods or deleting a legacy path[\s\S]*It makes a bad pattern fail loudly or become inexpressible/);
  assert.match(shared,
    /When a review finding could be tooling-enforced, or the same finding or mistake recurs, the PR adds the guardrail[\s\S]*instead of repeating the instruction[\s\S]*A linked change carries the guardrail when the refactor is too large/);
  assert.match(shared, /`plan` names the repository's existing checks and any new guardrail/);
  assert.match(shared,
    /`implement` prefers a type, deletion or refactor over a comment[\s\S]*adds the check that fails without the change and records the exact-head check evidence in the ticket body[\s\S]*commands, outcomes and head SHA/);
  assert.match(shared,
    /`review` runs the checks at the exact head, treats missing or red evidence as a finding, and turns mechanically enforceable findings into guardrail findings/);
  assert.match(shared,
    /`verify` runs the highest-fidelity surface available: the real app, CLI, endpoint or UI path, with static, formal or property checks where appropriate/);
  assert.match(shared,
    /`merge` preflight refuses an open PR without exact-head check evidence[\s\S]*It also refuses one without exact-head verify evidence when `verify` ran/);
  assert.match(shared,
    /Apply the same ratchet to the factory's own briefs through tests or checks when a factory mistake recurs/);
  assert.match(shared,
    /\| guardrail \|[\s\S]*?mechanical enforcement in the target repository[\s\S]*?instead of repeating the instruction \| — \|/);

  const plan = norm(read('factory/columns/plan.md'));
  assert.match(plan,
    /existing checks and any new guardrail under the shared brief's guardrails and check evidence rule/);
  const implement = norm(read('factory/columns/implement.md'));
  assert.match(implement,
    /Prefer a type, deletion or refactor over a comment[\s\S]*Add the check that fails without the change, and record the exact-head check evidence in the ticket body under the shared brief's guardrails and check evidence rule/);
  const review = norm(read('factory/columns/review.md'));
  assert.match(review,
    /Run the relevant checks yourself at the exact head[\s\S]*Treat missing or red evidence as a finding and turn mechanically enforceable findings into guardrail findings[\s\S]*shared brief's guardrails and check evidence rule/i);
  const verify = norm(read('factory/columns/verify.md'));
  assert.match(verify,
    /highest-fidelity surface available[\s\S]*real app, CLI, endpoint or UI path[\s\S]*static, formal or property-based tests where appropriate[\s\S]*shared brief's guardrails and check evidence rule/);
  const merge = norm(read('factory/columns/merge.md'));
  assert.match(merge,
    /the ticket body carries exact-head check evidence at that PR head and, when `verify` ran, verify evidence at that head under the shared brief's guardrails and check evidence rule/i);
  const reviewSkill = norm(read('factory/skills/review/SKILL.md'));
  assert.match(reviewSkill,
    /Skip anything already enforced by tooling[\s\S]*A finding that could be tooling-enforced but is not yet enforced becomes a guardrail finding/);
  assert.match(reviewSkill,
    /Missing or red exact-head check evidence is a finding, and a finding that could be tooling-enforced is a guardrail finding under the shared brief's guardrails and check evidence rule/);

  for (const file of [
    'factory/agents/plan.md',
    'factory/agents/implement.md',
    'factory/agents/review.md',
    'factory/agents/verify.md',
    'factory/agents/merge.md',
  ]) {
    assert.match(norm(read(file)), /shared brief's guardrails and check evidence rule/,
      `${file}: points at the shared guardrails and check evidence rule`);
  }

  const definitionFiles = [
    'factory/agents/_shared.md',
    'README.md',
    'AGENTS.md',
    'factory/README.md',
    'factory/sync.md',
    ...cfg.agents.map(a => `factory/${a.instructions}`),
    ...cfg.columns.filter(c => c.instructions).map(c => `factory/${c.instructions}`),
    'factory/skills/change/SKILL.md',
    'factory/skills/review/SKILL.md',
  ];
  const definitionHomes = definitionFiles.filter(file =>
    /mechanical enforcement in the target repository|fail loudly or become inexpressible|types, compiler or lint rules|instead of repeating the instruction|earns a guardrail/.test(norm(read(file))));
  assert.deepEqual(definitionHomes, ['factory/agents/_shared.md'],
    'the guardrail definition lives once in the shared brief and docs point at it instead of paraphrasing');

  for (const file of definitionFiles.slice(1)) {
    const text = norm(read(file));
    assert.doesNotMatch(text, /exact-head check and verify evidence/,
      `${file}: scopes verify evidence to when verify ran`);
  }

  for (const file of ['README.md', 'AGENTS.md', 'factory/README.md']) {
    const text = norm(read(file));
    assert.match(text, /guardrail/i, `${file}: names guardrails`);
    assert.match(text, /exact-head check evidence/,
      `${file}: names exact-head check evidence`);
  }
});

test('capture and triage keep PR auto-complete off and rollout verifies the release', () => {
  const change = norm(read('factory/skills/change/SKILL.md'));
  assert.match(change, /`multica issue create \.\.\. --pr-auto-complete off`/);

  const triage = norm(read('factory/columns/triage.md'));
  assert.match(triage, /multica issue update <this-ticket-id> --pr-auto-complete off/);
  assert.match(triage, /includes tickets created without `--pr-auto-complete off`/);

  const rollout = norm(read('factory/columns/rollout.md'));
  assert.match(rollout,
    /release tag, image or deploy artifact for the merged commit actually exists[\s\S]*production serves it/);
  assert.match(rollout,
    /A merged PR with no release, tag or deploy for its merged commit is a rollout failure[\s\S]*because release-please skipped it[\s\S]*Route with `just route <this-ticket-id> escalate` to `human_triage` for fix-forward, never `deployed`/i);
  assert.match(rollout, /do not attempt a rollback because nothing was deployed/);
  assert.match(rollout, /On any failure after the switch or deploy, execute the rollback command first/);
  assert.match(rollout, /shared brief's ticket-closure rule/);
});

test('the blocked round trip is removed and no brief or doc claims a factory relation watcher', () => {
  const files = [
    'README.md', 'AGENTS.md', 'factory/README.md', 'factory/sync.md',
    ...cfg.agents.map(a => `factory/${a.instructions}`),
    ...cfg.columns.filter(c => c.instructions).map(c => `factory/${c.instructions}`),
    'factory/skills/change/SKILL.md', 'factory/skills/integration-parent/SKILL.md',
  ];
  for (const file of [...new Set(files)]) {
    const raw = read(file);
    const text = norm(raw);
    assert.doesNotMatch(raw, /just route\s+\S+\s+(?:blocked|unblocked)\b/,
      `${file}: instructs no blocked or unblocked route`);
    assert.doesNotMatch(text, /\[factory-wakeup:(?:children-done|issue-done)/,
      `${file}: carries no generated relation watcher instruction`);
    assert.doesNotMatch(text,
      /(?:derives?|creates?|keeps?)\s+(?:the\s+)?(?:persistent\s+)?(?:continuous\s+)?`(?:children-done|issue-done)`|`(?:children-done|issue-done)`\s+watcher\b/,
      `${file}: claims the factory creates a children-done or issue-done watcher`);
  }
  const flow = read('factory/flow.js');
  assert.doesNotMatch(flow, /\bunblocked\b/, 'flow.js has no unblocked outcome or fallback');
  assert.doesNotMatch(flow, /--until-children-done|--until-issue/, 'flow.js generates no relation rule flags');
  assert.match(flow, /LEGACY_RULE_NAMES = new Set\(\['children-done'\]\)/,
    'flow.js still recognizes legacy children-done rows');
  assert.ok(flow.includes('/^issue-done:.+$/.test(name)'),
    'flow.js still recognizes legacy issue-done rows');
  const readmeRaw = read('README.md');
  assert.doesNotMatch(readmeRaw, /^\s*blocked\b/m, 'README diagram has no blocked column node');
  assert.doesNotMatch(readmeRaw, /parked: ## Blocked"\| blocked/,
    'README diagram has no blocked parking edge');
  assert.match(norm(readmeRaw), /A pending wait keeps the ticket in its current column and assignee with a `## Blocked` wait marker/);
  assert.match(norm(readmeRaw), /refuses an integration parent advancing to review, verify, merge or closure while any child is open/);
  assert.match(norm(read('factory/README.md')), /refuses an integration parent advancing to review, verify, merge or closure while any child is open/);
  for (const file of ['AGENTS.md', 'factory/README.md']) {
    const text = norm(read(file));
    assert.match(text,
      /The Change workflow has no `blocked` step and the route table has no `blocked` outcome or `unblocked` return/,
      `${file} states where blocked and unblocked were removed accurately`);
    assert.doesNotMatch(text, /The route table has no `blocked` step or `unblocked` outcome/,
      `${file} does not misstate the route table as carrying steps`);
  }
  assert.match(read('factory/sync.md'), /The `Change` workflow drops its `blocked` step; sync leaves the built-in `blocked`\s+status in the\s+workspace catalog and the `Default` workflow untouched/);
  assert.doesNotMatch(read('factory/sync.md'), /drops the built-in `blocked` status/);
  const sharedRaw = read('factory/agents/_shared.md');
  const shared = norm(sharedRaw);
  assert.match(shared, /The reconciler keeps no child or blocker wakeup rows/);
  assert.match(shared, /Legacy `children-done` and `issue-done:\*` watcher rows are recognized as factory-owned and deleted on the next `just wake` or `just route`/);
  assert.match(shared, /No other guard branch uses check-in:[\s\S]*Condition rules such as `pr-conflicts`, `pr-merged` and `pr-checks` never call check-in, and no branch a person must act on does/);
  const guard = norm(sharedRaw.match(/Canonical `\[factory-guard\]` instruction[\s\S]*?:\n`([^`]+)`/)?.[1] ?? '');
  assert.equal((guard.match(/multica issue wakeup checkin/g) ?? []).length, 1,
    'the canonical guard instruction uses check-in in one branch only');
  const active = guard.slice(guard.indexOf('If another run'), guard.indexOf('If the ticket sits'));
  assert.match(active, /\[WAKEUP\] block offers the exact multica issue wakeup checkin/,
    'the check-in call is gated on the run\'s [WAKEUP] block offering the exact command');
  assert.match(active, /when it does not offer that command, post one short comment naming the active run/,
    'without the offer the guard falls back to ordinary comment delivery');
  assert.match(active, /multica issue wakeup update/);
  const escalation = guard.slice(guard.indexOf('If the same failure'));
  assert.doesNotMatch(escalation, /checkin/);
  assert.match(escalation, /move it to human_triage/);
});

test('persistent PR watchers and native relation wakeups have one home and docs point at them', () => {
  const shared = norm(read('factory/agents/_shared.md'));
  assert.match(shared,
    /Every factory-owned rule is persistent and continuous[\s\S]*`just wake` keeps it alive and re-armed after firing until the ticket reaches a terminal column[\s\S]*It removes the rule only then, or for a PR watcher when its PR is gone[\s\S]*Platform circuit-breaker pauses are respected[\s\S]*A `loop` or `rate` pause and a guard paused at `max_fires` are left paused rather than re-armed[\s\S]*Other paused watcher drift is re-armed/);
  assert.match(shared,
    /`pr-conflicts` and `pr-merged` watch every open or draft linked PR for the whole active life of its ticket[\s\S]*`pr-checks` is derived only in `merge` or `verify`/);
  assert.match(shared,
    /Persistent PR watchers and native relation wakeups: every open or draft linked pull request is watched for the whole active life of its ticket, not only in `merge` or `human_merge`/);
  assert.match(shared,
    /`pr-conflicts` \(`--until-pr conflicts`, continuous; conflict detection is GitHub-only\) wakes `implement`[\s\S]*still in the column the watcher was derived for[\s\S]*conflicts on its current head, run `just route <ticket> conflict`[\s\S]*status-agnostic conflict route is valid from any active column[\s\S]*resolved conflict or a stale wakeup on a terminal or advanced ticket no-ops/);
  assert.match(shared,
    /`pr-merged` \(`--until-pr merged`, continuous\) wakes `merge`[\s\S]*performs the ticket-closure already-merged check and readback and runs `just route <ticket> already-merged`[\s\S]*Only `merge` and `human_merge` close to `done` \(or `rollout` for `deploy: yes`\)[\s\S]*Any other active column routes to `human_triage` for a human decision, and `head-mismatch` reaches `human_triage`[\s\S]*The closure route closes a child ticket at `done` there under the ticket-closure rule/);
  assert.match(shared,
    /`pr-checks` \(`--until-pr checks`, continuous, `authority=column`\) is derived only while the ticket sits in `merge` or `verify` with an open or draft PR[\s\S]*It targets that column's actor to resume the merge preflight or verify verification/);
  assert.match(shared,
    /A relation wait uses the platform's native sub-issue wakeup or blocker-cleared enqueue, never a factory watcher row/);
  assert.match(shared,
    /Relation waits are platform-native: the sub-issue wakeup and blocker-cleared enqueue start the current column actor with no factory wakeup rule/);
  assert.match(shared,
    /The reconciler keeps no child or blocker wakeup rows[\s\S]*Legacy `children-done` and `issue-done:\*` watcher rows are recognized as factory-owned and deleted on the next `just wake` or `just route`/);
  assert.doesNotMatch(shared, /one-shot[^ ]* factory guard|one-shot `pr-merged`|one-shot `pr-checks`/,
    'factory-owned wakeups are no longer one-shot');
  assert.doesNotMatch(shared, /integration handoff/,
    'no undefined integration handoff is claimed');

  for (const file of ['README.md', 'AGENTS.md', 'factory/README.md']) {
    const text = norm(read(file));
    assert.match(text, /shared brief's `Persistent PR watchers and native relation wakeups` rule/,
      `${file} points at the shared PR watcher and relation wakeup rule heading`);
    assert.doesNotMatch(text, /shared brief's persistent PR and relation wakeup rule/,
      `${file} uses the shared rule heading instead of the old rule phrase`);
    assert.doesNotMatch(text, /`pr-(?:conflicts|checks)`|--until-pr conflicts|mergeable_state/,
      `${file} points at the shared rule instead of restating watcher names or forge conflict detail`);
    assert.equal((text.match(/multica issue wakeup checkin/g) ?? []).length, 1,
      `${file} states the guard check-in branch once`);
  }
  const agentsDoc = norm(read('AGENTS.md'));
  assert.doesNotMatch(agentsDoc, /A linked child or blocker wait keeps the ticket in its current column/,
    'AGENTS.md points at the child and dependency wakeup rule instead of restating the linked wait');
  assert.doesNotMatch(agentsDoc, /deletes legacy `children-done` and `issue-done:\*`/,
    'AGENTS.md points at the shared rule instead of restating legacy watcher cleanup');
  const factoryReadme = norm(read('factory/README.md'));
  assert.match(factoryReadme, /Child, blocker and relation waits follow the shared brief's child and dependency wakeup rule/,
    'factory/README.md points at the child and dependency wakeup rule');
  assert.doesNotMatch(factoryReadme, /A linked child or blocker wait keeps the ticket in its current column/,
    'factory/README.md points at the child and dependency wakeup rule instead of restating the linked wait');
  assert.doesNotMatch(factoryReadme, /native sub-issue wakeup and blocker-cleared enqueue resume/,
    'factory/README.md does not restate the relation wakeup procedure');
  assert.match(factoryReadme, /The failure guard's check-in branch follows its canonical instruction and the guard paragraph above/,
    'factory/README.md points at its existing guard paragraph instead of repeating the check-in rule');

  const implementActor = norm(read('factory/agents/implement.md'));
  assert.match(implementActor, /shared brief's persistent `pr-conflicts` watcher/);
  const implement = norm(read('factory/columns/implement.md'));
  assert.match(implement, /shared brief's persistent `pr-conflicts` watcher routes the ticket back[\s\S]*merge `origin\/main`/);
  assert.doesNotMatch(implement, /status-agnostic|mergeable_state|--until-pr conflicts/);
  const merge = norm(read('factory/columns/merge.md'));
  assert.doesNotMatch(merge, /mergeable_state|--until-pr conflicts/);

  const docs = [
    'README.md', 'AGENTS.md', 'factory/README.md',
    ...cfg.agents.map(a => `factory/${a.instructions}`),
    ...cfg.columns.filter(c => c.instructions).map(c => `factory/${c.instructions}`),
    'factory/skills/change/SKILL.md', 'factory/skills/review/SKILL.md',
  ];
  const conflictDetailHomes = docs.filter(file => /mergeable_state|merge_state_status/.test(read(file)));
  assert.deepEqual(conflictDetailHomes, [], 'the shared brief owns the conflict rule without forge detail');

  const vocab = read('factory/agents/_shared.md').slice(read('factory/agents/_shared.md').indexOf('## Vocabulary'));
  assert.match(vocab, /^\| PR watcher \|/m);
  assert.match(vocab, /^\| PR watcher \|[^\n]*`pr-conflicts` and `pr-merged` cover the whole active life[^\n]*`pr-checks` is derived only in `merge` or `verify`/m);
  assert.match(vocab, /^\| conflict route \|[^\n]*a no-op when the live PR no longer conflicts, or on a stale wakeup after a terminal or advanced ticket/m);
  assert.doesNotMatch(vocab, /conflict\/rework route/);
  assert.match(vocab, /^\| PR watcher \|[^\n]*`pr-conflicts` wakes `implement` for the confirmed-conflict `conflict` route/m);
  assert.match(vocab, /^\| closure route \|[^\n]*only from `merge` or `human_merge`[^\n]*child ticket closes at `done` there even when `deploy: yes`[^\n]*reaches `human_triage` from any other active column/m);
  assert.match(vocab, /^\| field-to-route substitution \|[^\n]*`rollout` after `merge` or `already-merged` for `deploy: yes`[^\n]*`already-merged` closes only from `merge` or `human_merge`/m);
  assert.match(vocab, /^\| factory guard \|[^\n]*persistent continuous[^\n]*terminal column/m);
});

test('the commit convention has one brief home and factory docs stay anonymous and current', () => {
  const files = [
    'AGENTS.md',
    'factory/README.md',
    'factory/agents/_shared.md',
    ...cfg.agents.map(a => `factory/${a.instructions}`),
    ...cfg.columns.filter(c => c.instructions).map(c => `factory/${c.instructions}`),
    'factory/skills/change/SKILL.md',
    'factory/skills/idea/SKILL.md',
    'factory/skills/review/SKILL.md',
  ];
  const shapeHomes = files.filter(file => /`type\(scope\): description, [A-Z]+-\d+`/.test(norm(read(file))));
  assert.deepEqual(shapeHomes, ['factory/agents/_shared.md'],
    'the commit shape lives in the shared brief and other briefs point at it');
  const closureHomes = files.filter(file =>
    /only `merge` \(`deploy: no`\) or `rollout` \(`deploy: yes` after verified deployment\) moves a ticket to `done`/.test(norm(read(file))));
  assert.deepEqual(closureHomes, ['factory/agents/_shared.md'],
    'the ticket-closure sentence lives in the shared brief and other briefs point at it');

  const factoryReadme = norm(read('factory/README.md'));
  assert.match(factoryReadme,
    /commit and PR title convention and the ticket-closure and PR-automation rules live once in \[`agents\/_shared\.md`\]/);
  assert.match(factoryReadme, /keep PR auto-complete off/);
  assert.match(factoryReadme, /already-merged linked PR/);
  assert.match(factoryReadme, /release tag, image or deploy artifact[\s\S]*production serves it/);
  assert.match(factoryReadme, /`Factory sync` applies only the new release tag to workspaces/);

  const agents = norm(read('AGENTS.md'));
  assert.match(agents, /shared brief's commit and PR title convention[\s\S]*factory\/agents\/_shared\.md/);
  assert.match(agents, /shared brief's ticket-closure and PR-automation rule/);
  assert.doesNotMatch(agents, /`type\(scope\): description, [A-Z]+-\d+`/);
});

test('docs, config and the review skill record merge autonomy and verification as the trust gate', () => {
  for (const file of ['README.md', 'AGENTS.md', 'factory/README.md']) {
    const text = norm(read(file));
    assert.match(text, /merge: agent/, `${file}: names the default merge: agent field`);
    assert.match(text, /merge: human/, `${file}: names the merge: human override field`);
    assert.match(text, /risk: high` deepens verification/, `${file}: states risk: high deepens verification`);
    assert.match(text, /verify` defaults to `yes` for any ticket with executable behaviour/, `${file}: states the verify default`);
    assert.match(text, /docs\/config-only tickets may opt out with a stated reason/i, `${file}: allows the docs/config-only opt-out`);
    assert.match(text, /verification is the trust gate for autonomous merging/i, `${file}: names verification as the trust gate`);
    assert.match(text, /only `merge: human`[^.]*routes a merge outcome to `human_merge`/i,
      `${file}: states the human gate trigger`);
  }
  const factoryReadme = norm(read('factory/README.md'));
  assert.match(factoryReadme, /`merge: human` → `human_merge`/);
  assert.match(factoryReadme, /`verify` when `risk: high`, `deploy: yes` or `verify: yes`/);
  assert.match(factoryReadme, /an absent `merge` defaults to `agent`/);

  const reviewSkill = norm(read('factory/skills/review/SKILL.md'));
  assert.match(reviewSkill, /`lane`, `risk`, `deploy`, `verify`, `implement`, `merge`[\s\S]*`merge_mode`/);

  const cfgVerify = cfg.agents.find(a => a.name === 'verify');
  const cfgMerge = cfg.agents.find(a => a.name === 'merge');
  assert.match(cfgVerify.description, /trust gate for autonomous merging/);
  assert.match(cfgMerge.description, /merge: agent/);
});

test('the idea skill has an extreme-target branch that keeps the formal-reply contract', () => {
  const raw = read('factory/skills/idea/SKILL.md');
  assert.match(raw, /^## Extreme targets$/m, 'idea has an extreme-target heading');
  const text = norm(raw);
  assert.match(text, /extreme target[\s\S]*`rework-target` skill/,
    'idea points an extreme target at rework-target');
  assert.match(text,
    /Acceptance criteria and checks[\s\S]*measurable target and a baseline measurement command or workload/,
    'the extreme-target branch carries a measurable target and baseline in acceptance criteria');
  assert.match(text,
    /Constraints[\s\S]*Non-goals[\s\S]*must not silently shrink the target/,
    'constraints and non-goals do not silently shrink the target');
  assert.match(text, /An extreme target still creates no ticket, no guard and no route/,
    'the extreme-target branch keeps the non-acting contract');
  assert.match(text, /raise the standard of precision, not its scope/,
    'idea keeps its precision principle');
  assert.match(text, /State the target, baseline and check without promising results/,
    'idea states the target, baseline and check without promising results');
  assert.doesNotMatch(text, /stretch ask|stretch request/i,
    'idea uses the canonical extreme-target term');
});

test('the rework-target skill is declared for its six actors and its method has one home', () => {
  const skill = cfg.skills.find(s => s.name === 'rework-target');
  assert.ok(skill, 'the factory-local rework-target skill is declared');
  assert.equal(skill.content, 'skills/rework-target/SKILL.md');
  assert.deepEqual([...(skill.agents ?? [])].sort(),
    ['general', 'implement', 'plan', 'quality', 'spec', 'verify'],
    'rework-target binds general, spec, plan, implement, verify and quality');
  assert.match(skill.description, /make this 100x faster/i);
  assert.match(skill.description, /delete half the codebase/i);
  assert.match(skill.description, /turn every fixed bug into a property test/i);
  assert.match(skill.description,
    /rework skill tidies code already being touched from evidence; rework-target starts from an imposed extreme target/i);

  const raw = read('factory/skills/rework-target/SKILL.md');
  assert.match(raw, /^---\nname: rework-target\ndescription: "[^"]+"\n---/);
  const text = norm(raw);
  assert.match(text,
    /measure the baseline first with a reproducible workload, command and conditions[\s\S]*constraints and assumptions[\s\S]*which ones can be dropped[\s\S]*algorithm, architecture, data model, dependency change or deletion-first rework, not incremental optimization[\s\S]*benchmark threshold under a named `quality bar`, all repository checks green after deletion, or property-based tests for an invariant class[\s\S]*report the gap, the evidence and the human decision needed instead of lowering the target/i,
    'the method runs baseline first and designs and proves at the target level');
  assert.match(text, /target decides the scope[\s\S]*prefer deletion-first or architecture-level design/i);
  assert.match(text,
    /shared brief's waiting rule[\s\S]*just route <ticket> wait[\s\S]*human_reply[\s\S]*human_triage/,
    'unreachable targets use the waiting rule or escalate');
  assert.match(text,
    /In chat with no ticket, state the gap without routing[\s\S]*decision needed as a `grilling` round[\s\S]*shared brief's asking rule[\s\S]*`idea` skill when a formal change reply is wanted/,
    'unreachable targets route their chat decision through a grilling round for general');
  assert.match(text, /Never lower the target/i);
  assert.match(text, /### Speed multiple[\s\S]*100x/);
  assert.match(text, /### Speed multiple[\s\S]*4-core Linux CI runner with Node 22[\s\S]*under 2 ms against the 200 ms baseline/,
    'the speed example names the machine, conditions and measurable threshold');
  assert.match(text, /### Removal percentage[\s\S]*50 percent[\s\S]*checks are green after deletion/);
  assert.match(text, /### Removal percentage[\s\S]*tracked line count with `git ls-files -z \| xargs -0 wc -l`/,
    'the removal example uses a working tracked line count command');
  assert.doesNotMatch(text, /wc -l \./, 'the removal example does not run wc on a directory');
  assert.match(text, /### Fixed-bug class[\s\S]*property test[\s\S]*property-based tests for the invariant class/);
  assert.match(text, /### Fixed-bug class[\s\S]*map every listed bug to a property test that fails on the pre-fix code or name the bug in the gap report/,
    'the fixed-bug example proves every listed bug maps to a property test or the gap report');
  assert.match(text, /## Method[\s\S]*The method moves from baseline measurement to proof in five ordered steps\./,
    'the method opens with its topic');
  const vocab = norm(read('factory/agents/_shared.md'));
  assert.match(vocab, /\| extreme target \|[^\n]*measurable target[^\n]*\| stretch ask, stretch request \|/,
    'the extreme-target term has one vocabulary row with stretch ask as a banned synonym');
  for (const file of ['factory/skills/rework-target/SKILL.md', 'factory/skills/idea/SKILL.md',
    'factory/agents/general.md', 'factory/agents/spec.md', 'factory/agents/plan.md',
    'factory/agents/implement.md', 'factory/agents/verify.md', 'factory/agents/quality.md']) {
    assert.doesNotMatch(norm(read(file)), /stretch ask|stretch request/i,
      `${file}: uses the canonical extreme-target term`);
  }
  const method = text.slice(text.indexOf('## Method'), text.indexOf('## Unreachable targets'));
  assert.ok(method.indexOf('property-testing library') < method.indexOf('4. Prove the target'),
    'the library constraint sits before the step it restricts');

  for (const file of ['factory/agents/general.md', 'factory/agents/spec.md', 'factory/agents/plan.md',
    'factory/agents/implement.md', 'factory/agents/verify.md']) {
    assert.match(norm(read(file)), /`rework-target` skill/,
      `${file}: points at rework-target where the actor sets, plans, implements or verifies a target`);
  }
  const rawQuality = read('factory/agents/quality.md');
  assert.doesNotMatch(rawQuality, /\n\s*\n/,
    'the quality brief stays one contiguous paragraph with no blank line before the rework-target pointer');
  const quality = norm(rawQuality);
  assert.match(quality, /Check the quality bar for every surface the diff touches\./,
    'the quality brief keeps the base check sentence and names the diff');
  assert.match(quality, /When no meaningful quality bar exists for a surface, say so explicitly instead of inventing one\./,
    'the quality brief keeps the base sentence for a missing bar and the no-invention requirement');
  assert.match(quality, /A surface has a named comparable reference or measurable threshold when it is UI or website, docs or writing, CLI UX, or performance with a benchmark\./,
    'the quality brief keeps the base surface condition and requirement that such a surface must have a named bar in the same sentence');
  assert.match(quality, /Require or check that bar and report concrete gaps with file and line references and the bar they miss\./,
    'the quality brief requires reporting the missed bar alongside each gap with unhyphenated file and line references');
  assert.doesNotMatch(quality, /file-and-line/,
    'the quality brief keeps the shared file and line reporting label unhyphenated');
  assert.match(quality, /`rework-target` skill[^.]*the shared brief's guardrails and check evidence rule\./,
    'the quality brief keeps the shared rule home pointer in the same sentence');
  assert.match(quality, /Do not edit files and do not move the ticket/);

  for (const file of ['README.md', 'AGENTS.md', 'factory/README.md']) {
    assert.match(norm(read(file)),
      /`rework-target` skill is bound to `general` `spec` `plan` `implement` `verify` and `quality`/,
      `${file}: states the rework-target bindings`);
  }
});

test('the audit-context skill is declared for its five actors and its method has one home', () => {
  const skill = cfg.skills.find(s => s.name === 'audit-context');
  assert.ok(skill, 'the factory-local audit-context skill is declared');
  assert.equal(skill.content, 'skills/audit-context/SKILL.md');
  assert.deepEqual([...(skill.agents ?? [])].sort(),
    ['docs', 'general', 'implement', 'plan', 'review'],
    'audit-context binds general, plan, implement, review and docs');
  assert.match(skill.description, /agent-facing text/i);
  assert.match(skill.description,
    /inventory[\s\S]*conflict pass[\s\S]*classify[\s\S]*convert with red\/green evidence[\s\S]*removal probe/i,
    'the description names the trigger, the conflict pass and the inventory-to-proof method');

  const raw = read('factory/skills/audit-context/SKILL.md');
  assert.match(raw, /^---\nname: audit-context\ndescription: "[^"]+"\n---/);
  const text = norm(raw);
  assert.match(text,
    /inventory, conflict pass, classify, convert with red\/green evidence, then run a removal probe for every retained normative rule/i,
    'the method states inventory, the conflict pass, classify, red/green conversion and removals in order');

  const conflict = text.slice(text.indexOf('## Conflict pass'), text.indexOf('## Classify'));
  assert.ok(conflict.length > 0, 'the skill defines a Conflict pass before Classify');
  assert.match(conflict,
    /After inventory, compare claims that cover the same rule, behavio(?:u)?r or case across artifacts/i,
    'the conflict pass compares overlapping claims after inventory');
  assert.match(conflict,
    /A conflict is two normative claims that cannot both be obeyed or give opposite instructions for the same case/i,
    'the conflict pass defines a conflict');
  assert.match(conflict, /Resolve each conflict by the shared brief's `## Rule precedence` order/i,
    'the conflict pass resolves conflicts through rule precedence');
  assert.match(conflict, /human decision/i,
    'the conflict pass falls back to a human decision');
  assert.match(conflict, /ask the human under the shared brief's asking rule or waiting rule/i,
    'the human decision uses the shared asking or waiting rule');
  assert.match(conflict, /Retire the losing claim/i,
    'the conflict pass retires one side');
  assert.match(conflict,
    /consistency check[\s\S]*fails if the retired claim returns/i,
    'the retired claim has a consistency check that fails if it returns');

  const classify = text.slice(text.indexOf('## Classify'),
    text.indexOf('## Convert with red/green evidence'));
  for (const className of [
    'mechanically enforceable', 'navigational current truth', 'duplicated or redundant', 'stale',
    'conflicting', 'ambiguous or underspecified', 'judgment-only runtime-bound',
    'dangling or orphaned reference', 'misplaced home', 'retained machine contract',
  ]) {
    assert.match(classify, new RegExp(`\\*\\*${className}\\*\\*`),
      `the Classify section defines the ${className} class`);
  }
  assert.doesNotMatch(text, /three classes/i, 'the skill no longer claims only three classes');
  assert.doesNotMatch(classify, /duplicated, stale or redundant/i,
    'stale is split out of the duplicated class');
  assert.match(classify,
    /mechanically enforceable\*\*: a type, compiler check, lint rule, test, schema, codemod or deleted legacy path/,
    'the mechanical class names the executable enforcement');
  const classText = name => {
    const marker = `**${name}**:`;
    const start = classify.indexOf(marker);
    if (start < 0) return '';
    const rest = classify.slice(start + marker.length);
    const end = rest.indexOf(' - **');
    return end < 0 ? rest : rest.slice(0, end);
  };
  const conflicting = classText('conflicting');
  assert.match(conflicting, /conflict definition in the Conflict pass/i,
    'the conflicting class points at the Conflict pass definition');
  assert.match(conflicting, /routes back to the Conflict pass/i,
    'a claim found conflicting during Classify routes back to the Conflict pass');
  assert.doesNotMatch(conflicting,
    /two normative claims cannot both be obeyed or give opposite instructions for the same case/i,
    'the conflicting class points at the conflict definition instead of copying it');
  assert.match(classify,
    /ambiguous or underspecified\*\*:[^\n]*(?:more than one reasonable reading|lacks)/i,
    'the ambiguous or underspecified class names its defect');
  assert.match(classify,
    /judgment-only runtime-bound\*\*:[\s\S]*recorded exception with the reason/i,
    'judgment-only runtime-bound claims stay as recorded exceptions with the reason');
  assert.match(classify,
    /dangling or orphaned reference\*\*:[\s\S]*missing, renamed or unreachable/i,
    'dangling or orphaned references are repaired or deleted');
  assert.match(classify,
    /misplaced home\*\*:[\s\S]*single home and point/i,
    'misplaced homes move to their single home and point there');
  const retainedMachine = classText('retained machine contract');
  assert.match(retainedMachine, /`AGENTS\.md`.*`## Plain language`/i,
    'the retained machine contract class points at the AGENTS.md Plain language section');
  assert.match(retainedMachine, /machine-string rule/i,
    'the retained machine contract class points at the machine-string rule');
  assert.match(retainedMachine, /byte-identical/i,
    'retained machine contracts stay byte-identical');
  assert.doesNotMatch(retainedMachine,
    /headers|markers|status keys|outcome tokens|field keys|commands|flags|paths|mention forms/i,
    'the retained machine contract class points at its home instead of repeating the machine-string list');
  assert.match(classify,
    /stale\*\*:[\s\S]*no longer matches current truth[\s\S]*update it to current truth or delete it/i,
    'the stale class updates or deletes claims that no longer match current truth');
  assert.match(text, /Delete the prose claim and point at the enforcing check/i,
    'converted prose is deleted and points at the check');
  assert.match(text, /Navigational current-truth claims stay single-homed with pointers/i,
    'navigational claims stay single-homed with pointers');
  assert.match(classify, /Delete duplicated or redundant claims or collapse them to a pointer/i,
    'duplicated or redundant claims are deleted or collapsed');
  const convert = text.slice(text.indexOf('## Convert with red/green evidence'),
    text.indexOf('## Removal probe'));
  assert.match(convert,
    /Convert each mechanically enforceable claim into the enforcing artifact the Classify section names/,
    'the Convert section points to the classification instead of repeating the enforcement list');
  assert.doesNotMatch(convert, /compiler check, lint rule/,
    'the Convert section does not repeat the enforcement list');
  assert.doesNotMatch(convert, /single-homed with pointers|collapse them to a pointer/i,
    'the Convert section points back to Classify instead of repeating class handling');
  assert.match(convert, /Handle every other class as the Classify section and Conflict pass state/i,
    'the Convert section points back to Classify and the Conflict pass for other classes');
  assert.match(convert,
    /Show red\/green evidence under the shared brief's guardrails and check evidence rule/,
    'red/green evidence points at the shared guardrails and check evidence rule');
  assert.doesNotMatch(text, /`tdd` skill/i,
    'the skill does not point at tdd, which plan, review and docs do not receive');
  assert.match(text,
    /A read-only actor stops after inventory, conflict pass and classification and reports the gaps/i,
    'a read-only actor stops after the conflict pass and classification and reports gaps');
  assert.match(text,
    /Record each artifact path and purpose in the ticket body, or the chat reply when no ticket exists/i,
    'inventory evidence lands in the ticket body or chat reply');
  const inventory = text.slice(text.indexOf('## Inventory'), text.indexOf('## Conflict pass'));
  assert.ok(inventory.length > 0, 'the skill defines Inventory before the Conflict pass');
  assert.match(inventory,
    /When the audit targets another repository, inventory that repository's own agent-facing artifacts, such as its `AGENTS\.md`, `README\.md`, docs, prompts, skills and scripts, not the factory's briefs, columns and sync prompt/i,
    'Inventory covers the target repository\'s own artifacts when auditing another repository');
  assert.match(text,
    /removal probe for every retained normative rule[\s\S]*temporary branch or worktree[\s\S]*remove or disable the rule[\s\S]*existing checks and the agent run the rule serves/i,
    'every retained rule has a removal probe on a temporary branch or worktree');
  assert.match(text,
    /If an existing check or agent run fails without the rule, the failure is mechanical: convert the rule to a guardrail under the shared brief's guardrails and check evidence rule/i,
    'a mechanical failure converts the rule to a guardrail');
  assert.match(text, /If nothing fails without the rule, delete it/i);
  assert.match(text,
    /judgment-only runtime-bound claims, unenforceable safety, human-lane and host-boundary boundaries, and retained machine contracts as recorded exceptions with the reason/i,
    'judgment-only runtime-bound claims, safety, human-lane, host-boundary and machine-contract exceptions stay recorded with the reason');
  assert.match(text,
    /shared brief's guardrails and check evidence rule[\s\S]*shared brief's `## Rule precedence` order[\s\S]*one-home rule enforced by `tests\/consistency\.test\.js`[\s\S]*current-state and repository-knowledge rules/i,
    'the skill builds on the canonical rules by pointer');
  assert.match(text,
    /audit evidence table[\s\S]*every retained normative rule[\s\S]*not a representative subset/i,
    'the audit evidence table classifies every retained normative rule, not a representative subset');
  assert.match(text,
    /per-rule evidence table[\s\S]*rule id[\s\S]*class[\s\S]*probe command and outcome or the recorded exception reason/i,
    'each evidence row carries an id, a class and a probe or exception reason');
  assert.match(text,
    /per-rule evidence table in the ticket body, or the chat reply when no ticket exists[\s\S]*Do not commit a probe harness or a permanent audit report/i,
    'evidence stays in the ticket body or chat reply with no committed probe harness or report');

  const pointerFiles = ['factory/agents/general.md', 'factory/columns/plan.md',
    'factory/columns/implement.md', 'factory/skills/review/SKILL.md', 'factory/agents/docs.md'];
  for (const file of pointerFiles) {
    assert.match(norm(read(file)), /`audit-context` skill/,
      `${file}: points at the audit-context skill`);
    assert.doesNotMatch(norm(read(file)),
      /conflict pass|three classes|claim classes|removal probe|navigational current truth|convert with red\/green evidence|judgment-only runtime-bound|dangling or orphaned|misplaced home|retained machine contract|ambiguous or underspecified/i,
      `${file}: points at the audit-context skill instead of restating its method or classes`);
  }
  for (const file of ['README.md', 'AGENTS.md', 'factory/README.md']) {
    assert.match(norm(read(file)),
      /`audit-context` skill is bound to `general` `plan` `implement` `review` and `docs`/,
      `${file}: states the audit-context bindings`);
    assert.doesNotMatch(norm(read(file)),
      /conflict pass|judgment-only runtime-bound|dangling or orphaned|misplaced home|retained machine contract|ambiguous or underspecified/i,
      `${file}: points at the audit-context skill instead of restating its classes or conflict pass`);
  }
});

test('property-based tests have one canonical sentence and tdd and verify point at it', () => {
  const sentence = 'Property-based tests are the guardrail for a recurring invariant or fixed-bug class.';
  const shared = norm(read('factory/agents/_shared.md'));
  const guardrails = shared.slice(shared.indexOf('## Guardrails and check evidence'),
    shared.indexOf('## Commit, PR and ticket-closure rules'));
  assert.ok(guardrails.includes(sentence),
    'the shared brief guardrails rule carries the canonical property-test sentence');
  const files = [
    'factory/agents/_shared.md', 'README.md', 'AGENTS.md', 'factory/README.md',
    'factory/sync.md', ...cfg.agents.map(a => `factory/${a.instructions}`),
    ...cfg.columns.filter(c => c.instructions).map(c => `factory/${c.instructions}`),
    'factory/skills/change/SKILL.md', 'factory/skills/idea/SKILL.md', 'factory/skills/review/SKILL.md',
    'factory/skills/rework/SKILL.md', 'factory/skills/rework-target/SKILL.md',
    'skills/tdd/SKILL.md',
  ];
  const homes = [...new Set(files)].filter(file => read(file).includes(sentence));
  assert.deepEqual(homes, ['factory/agents/_shared.md'],
    'the property-test sentence has one home in the shared brief');

  const tdd = norm(read('skills/tdd/SKILL.md'));
  assert.match(tdd, /property-based tests[\s\S]*shared brief's guardrails and check evidence rule/i,
    'tdd points at the shared property-test rule');
  assert.ok(!tdd.includes(sentence), 'tdd does not restate the canonical sentence');
  const verify = norm(read('factory/columns/verify.md'));
  assert.match(verify, /property-based tests[\s\S]*shared brief's guardrails and check evidence rule/i,
    'verify points at the shared property-test rule');
  assert.ok(!verify.includes(sentence), 'verify does not restate the canonical sentence');
  assert.equal((verify.match(/shared brief's guardrails and check evidence rule/g) ?? []).length, 1,
    'verify names the shared rule home once');
  const triggerHomes = [...new Set(files)].filter(file => file !== 'factory/agents/_shared.md'
    && read(file).includes('recurring invariant or fixed-bug class'));
  assert.deepEqual(triggerHomes, [],
    'only the shared brief names the property-test trigger condition');
  for (const file of ['README.md', 'AGENTS.md', 'factory/README.md']) {
    assert.doesNotMatch(norm(read(file)), /Property-based tests are the guardrail/,
      `${file}: points at the shared property-test sentence instead of restating it`);
  }
});

test('the shared brief holds one ordered rule precedence and AGENTS.md points at it', () => {
  const shared = norm(read('factory/agents/_shared.md'));
  const section = norm(sectionOf(read('factory/agents/_shared.md'), 'Rule precedence'));
  assert.ok(section, 'the shared brief carries ## Rule precedence');
  const order = [
    'Host boundary and safety.',
    'Byte-identical machine strings.',
    'Canonical vocabulary.',
    'Explicit repository standards and check evidence.',
    'Plain-language style.',
    'Base wording.',
  ];
  let previous = -1;
  for (const item of order) {
    const at = section.indexOf(item);
    assert.ok(at > previous, `rule precedence lists ${item} in order`);
    previous = at;
  }
  assert.doesNotMatch(section, /word cap|90-word|35-word|at most \d+ words/i,
    'the precedence order carries no cap example');
  assert.match(norm(read('AGENTS.md')),
    /shared brief's `## Rule precedence` order in \[factory\/agents\/_shared\.md\]|shared brief's `## Rule precedence` order/);
  assert.match(shared, /canonical vocabulary[\s\S]*explicit repository standards and check evidence[\s\S]*plain-language style[\s\S]*base wording/i);
});

test('baseline, amendments, acceptance and review state rules have one home and templates', () => {
  const shared = norm(read('factory/agents/_shared.md'));
  assert.match(shared, /The frozen agreed spec is the pair of digests in `## Baseline`/);
  assert.match(shared,
    /`spec` captures the `request-decisions` digest over the normalized `## Request` and `## Decisions` sections on every `go-\*` route/);
  assert.match(shared,
    /`plan` captures the `plan-acceptance` digest over the normalized `## Plan` and `## Acceptance` sections on `complete`/);
  assert.match(shared, /The fast lane writes `## Acceptance`, then captures both digests before editing/);
  assert.match(shared, /`just baseline check <ticket>` verifies the digest chain and fails closed on a missing baseline, an unrecorded change, a malformed digest, an invalid amendment or an invalid acceptance row/);
  assert.match(shared,
    /An amendment is one `A-n` row in `## Amendments` with the change, its reason, the pair, the material flag, the human approval reference or `none`, and the new digest[\s\S]*`A-n` ids are unique and increasing[\s\S]*Material means a change to an acceptance criterion, scope, non-goals, a gating field or a check's proof[\s\S]*A material amendment pauses through the waiting rule to `human_reply` and applies only on human approval[\s\S]*A non-material amendment is recorded by the current actor/);
  assert.match(shared,
    /An acceptance criterion is one `AC-n` row in `## Acceptance` naming the criterion and its proving check[\s\S]*`AC-n` ids are immutable and never renumbered[\s\S]*exact command that proves it, or `inspect: <what and where>`[\s\S]*A prose constraint points at the test command that enforces it[\s\S]*vague check such as "looks good" fails validation/);
  assert.match(shared,
    /`## Review state` is one block updated in place[\s\S]*reviewed head, each acceptance criterion status and evidence, each finding row `F-n` and each specialist row with the last reported head and covered surfaces/);
  assert.match(shared, /`review`, `verify` and `merge` preflight run it/);
  const baselineSection = norm(sectionOf(read('factory/agents/_shared.md'), 'Baseline, acceptance and review state'));
  const opening = baselineSection.split(/\.\s/)[0];
  for (const topic of ['baseline', 'amendments', 'acceptance criteria', 'review state']) {
    assert.match(opening, new RegExp(topic, 'i'), `the shared section opening covers ${topic}`);
  }
  assert.match(norm(read('factory/README.md')),
    /This section covers the baseline, amendments, acceptance criteria and review state rules/);
  assert.match(norm(read('AGENTS.md')),
    /Bullet-list blocks such as `## Fields`, `## Baseline`, `## Amendments`, `## Acceptance` and `## Review state` keep their list shape/);
  assert.match(norm(read('AGENTS.md')),
    /`just baseline capture <ticket> \[request-decisions\|plan-acceptance\|both\]` records a missing baseline digest \(default `both`\)/);
  assert.match(norm(read('AGENTS.md')),
    /The `spec` `go-\*` route captures `request-decisions`, the `plan` `complete` route captures `plan-acceptance`, and the fast lane's `implement` route captures both on the `green` handoff/);
  assert.match(norm(read('factory/README.md')),
    /`spec` `go-\*` captures `request-decisions` and `plan` `complete` captures `plan-acceptance`/);
  assert.match(norm(read('factory/README.md')),
    /just baseline capture <ticket> \[request-decisions\|plan-acceptance\|both\]` \(default `both`\)/);
  assert.match(norm(read('README.md')),
    /`just baseline capture <ticket> \[request-decisions\|plan-acceptance\|both\]` writes a missing baseline digest \(default `both`\) and refuses an unrecorded edit\. `just baseline check <ticket>` verifies/);
  assert.match(norm(read('factory/agents/spec.md')),
    /`implement` writes it before editing in the fast lane/);
  for (const file of ['AGENTS.md', 'README.md', 'factory/README.md']) {
    const text = norm(read(file));
    assert.match(text, /baseline/i, `${file}: names the baseline`);
    assert.match(text, /amendments/i, `${file}: names amendments`);
    assert.match(text, /acceptance criteria|`## Acceptance`/, `${file}: names acceptance criteria`);
    assert.match(text, /review state/i, `${file}: names review state`);
    assert.match(text, /collector/i, `${file}: names the collector`);
    assert.match(text, /just baseline check/, `${file}: points at just baseline check`);
    assert.match(text, /npm test/, `${file}: points at npm test`);
  }
});

test('the review skill owns the finding citation rule and cross-round recurrence', () => {
  const skill = norm(read('factory/skills/review/SKILL.md'));
  assert.match(skill,
    /A blocking finding cites an AC id, a documented convention with its location, or a concrete breaking input/);
  assert.match(skill, /Any other observation is unnumbered, untracked and non-blocking/);
  assert.match(skill,
    /Round 1 reviews the full diff on both axes[\s\S]*Later rounds verify every prior finding at the new head with fix evidence, review the delta for Standards and check Spec against the acceptance criteria and amendments/);
  assert.match(skill,
    /A finding recurs when a closed finding reappears, or an open finding gains no fix evidence in the next round[\s\S]*Recurrence routes with `just route <ticket> escalate` to `human_triage`, with no numeric round count/);
  assert.match(skill, /just baseline check <ticket>/);
  assert.match(skill, /Update the single `## Review state` block in place/);
  const description = /^description:\s*"(.*)"$/m.exec(read('factory/skills/review/SKILL.md'))?.[1] ?? '';
  assert.match(description, /baseline, amendments and acceptance criteria/);
  assert.match(description, /observations unnumbered and non-blocking/);
  const column = norm(read('factory/columns/review.md'));
  const agent = norm(read('factory/agents/review.md'));
  assert.match(column, /`review` skill's finding citation rule/);
  assert.match(agent, /finding citation rule/);
  const files = [
    'AGENTS.md', 'README.md', 'factory/README.md',
    ...cfg.agents.map(a => `factory/${a.instructions}`),
    ...cfg.columns.filter(c => c.instructions).map(c => `factory/${c.instructions}`),
    'factory/skills/change/SKILL.md', 'factory/skills/idea/SKILL.md',
  ];
  for (const file of files) {
    assert.doesNotMatch(norm(read(file)),
      /A blocking finding cites an AC id, a documented convention with its location, or a concrete breaking input/,
      `${file}: points at the review skill's citation rule instead of restating it`);
  }
});

test('specialist scoping and the collector protocol have one home and point from the briefs', () => {
  const skill = norm(read('factory/skills/review/SKILL.md'));
  assert.match(skill,
    /Record each specialist's last reported head and covered surfaces in `## Review state`[\s\S]*Re-invoke a specialist only when paths changed since its recorded head overlap its recorded surface or newly match its catalog description[\s\S]*A specialist with no recorded report is invoked[\s\S]*A "nothing found" or "no meaningful bar" report counts as coverage and is recorded/);
  const shared = norm(read('factory/agents/_shared.md'));
  const collector = sectionOf(read('factory/agents/_shared.md'), 'Collector protocol');
  assert.ok(collector, 'the shared brief carries ## Collector protocol');
  assert.match(norm(collector), /one collector comment with marker `\[collector:<head>\]`, the reviewed head and every named specialist/);
  assert.match(norm(collector), /Each named specialist replies in that collector comment thread with no mention/);
  assert.match(norm(collector), /The specialist that finishes when every named report is present posts the single mention of `review` with marker `\[collector-ready:<head>\]`/);
  assert.match(norm(collector), /dedupes a collector wake by marker, checks the live ticket status and current head, and no-ops on a stale collector/);
  assert.match(norm(collector), /The factory guard retries a failed specialist run/);
  assert.match(norm(collector), /removed Factory sweep autopilot plays no part/);
  for (const file of ['factory/columns/review.md', 'factory/agents/review.md']) {
    assert.match(norm(read(file)), /shared brief's collector protocol/,
      `${file}: points at the shared collector protocol`);
  }
  for (const file of ['docs', 'security', 'quality', 'research', 'scout', 'debug']) {
    const text = norm(read(`factory/agents/${file}.md`));
    assert.match(text, /shared brief's collector protocol/,
      `${file}: points at the shared collector protocol`);
    assert.match(text, /`review` skill's finding citation rule/,
      `${file}: points at the review skill's finding citation rule`);
  }
  const files = [
    'AGENTS.md', 'README.md', 'factory/README.md',
    ...cfg.agents.map(a => `factory/${a.instructions}`),
    ...cfg.columns.filter(c => c.instructions).map(c => `factory/${c.instructions}`),
    'factory/skills/change/SKILL.md', 'factory/skills/idea/SKILL.md',
  ];
  for (const file of files) {
    assert.doesNotMatch(read(file), /\[collector-ready:<head>\]/,
      `${file}: points at the collector protocol instead of restating its markers`);
  }
});

test('specialist reports point only at the collector protocol and reject prose that tells a specialist to mention its invoker', () => {
  const proseOffense = 'prose that tells a specialist to mention its invoker';
  const legacyMentionPerReport = [
    /Include your own mention link in a code span/i,
    /so the specialist can copy it into its report/i,
    /If mentioned as a specialist, open your report with that explicit mention link/i,
    /An agent-authored reply without a mention wakes nobody/i,
    /Open with the mention link of the actor that invoked you/i,
    /The specialist'?s reply wakes you with an explicit mention/i,
  ];
  for (const file of markdownSurfaces(ROOT)) {
    const text = norm(readAbs(file));
    for (const pattern of legacyMentionPerReport) {
      assert.doesNotMatch(text, pattern, `${relative(ROOT, file)}: ${proseOffense}`);
    }
  }
  const runConduct = sectionOf(read('factory/agents/_shared.md'), 'Run conduct');
  const reportParagraphs = runConduct.split(/\n\s*\n/).map(norm)
    .filter(paragraph => /\bspecialist\b/i.test(paragraph) && /\breports?\b|\bfindings?\b/i.test(paragraph));
  assert.ok(reportParagraphs.length > 0, 'the shared brief carries a specialist report instruction');
  for (const paragraph of reportParagraphs) {
    assert.match(paragraph, /## Collector protocol/,
      'a specialist report instruction points at ## Collector protocol');
    assert.doesNotMatch(paragraph,
      /\bmention(?:s|ed|ing)?\b|\btags?\b|\bpings?\b|@you|open (?:your|its) report/i,
      `the shared brief: ${proseOffense}`);
  }
  const invokerInstruction = /To invoke a specialist, post one comment with the real mention link \(`\[@name\]\(mention:\/\/agent\/<id>\)`, id from `multica agent list --output json`\)\./;
  const specialistParagraphs = runConduct.split(/\n\s*\n/).map(norm)
    .filter(paragraph => /\bspecialist\b/i.test(paragraph));
  const invocation = specialistParagraphs.filter(paragraph => /\bTo invoke a specialist\b/.test(paragraph));
  assert.equal(invocation.length, 1, 'the shared brief carries one specialist invocation instruction');
  assert.match(invocation[0], invokerInstruction,
    'the shared brief keeps the legitimate invoker mention instruction');
  const allowedSpecialistSentences = [
    /^A specialist reports its findings and does not move the ticket\.$/,
    /^When `review` invokes a specialist, the specialist follows `## Collector protocol` for the report\.$/,
  ];
  for (const paragraph of specialistParagraphs) {
    const remainder = paragraph.replace(invokerInstruction, '').trim();
    for (const sentence of remainder.split(/(?<=\.)\s+/).filter(Boolean)) {
      assert.ok(allowedSpecialistSentences.some(pattern => pattern.test(sentence)),
        `the shared brief: ${proseOffense}`);
    }
  }
  assert.doesNotMatch(runConduct, /shared brief's `## Collector protocol`/,
    'the shared brief points directly at ## Collector protocol from its own specialist report instruction');
  for (const name of ['docs', 'security', 'quality', 'research', 'scout', 'debug']) {
    const text = norm(read(`factory/agents/${name}.md`));
    assert.match(text,
      /When invoked by review, reply in the collector thread under the shared brief's collector protocol with no mention/,
      `${name}: points only at the collector protocol`);
    assert.doesNotMatch(text, /mention link|open (?:your|its) report|mention:\/\/|@you/i,
      `${name}: ${proseOffense}`);
  }
  const reviewSkill = norm(read('factory/skills/review/SKILL.md'));
  assert.match(reviewSkill, /shared brief's collector protocol/);
  assert.match(reviewSkill,
    /Follow the shared brief's collector protocol for the single collector comment, thread replies with no mention, one final review mention, marker dedupe, live-status and current-head check, stale no-op and guard retry of a failed specialist run/);
  const reviewColumn = norm(read('factory/columns/review.md'));
  assert.match(reviewColumn, /shared brief's collector protocol/);
  assert.match(reviewColumn,
    /Post one collector comment under the shared brief's collector protocol with the reviewed head and every named specialist/);
  assert.match(reviewColumn,
    /Follow that protocol for thread replies with no mention, the single final review mention, marker dedupe, live-status and current-head check, stale-collector no-op and guard retry of a failed specialist run/);
  for (const file of ['factory/skills/review/SKILL.md', 'factory/columns/review.md', 'factory/agents/review.md']) {
    assert.doesNotMatch(read(file), /\[collector:<head>\]|\[collector-ready:<head>\]/,
      `${file}: points at the collector protocol instead of restating its markers`);
  }
});

test('review, verify and merge preflight run the baseline check and block missing AC evidence', () => {
  assert.match(norm(read('factory/columns/review.md')), /Run `just baseline check <this-ticket-id>`/);
  assert.match(norm(read('factory/skills/review/SKILL.md')), /Run `just baseline check <ticket>`/);
  assert.match(norm(read('factory/columns/verify.md')), /Run `just baseline check <this-ticket-id>`/);
  assert.match(norm(read('factory/columns/verify.md')),
    /Run every check the plan names and every `## Acceptance` check/);
  assert.match(norm(read('factory/columns/verify.md')),
    /Block an acceptance criterion with no check or no exact-head evidence/);
  assert.match(norm(read('factory/columns/verify.md')),
    /record each acceptance criterion's status and evidence in `## Review state`/);
  assert.match(norm(read('factory/columns/merge.md')),
    /`just baseline check <this-ticket-id>` passes, every acceptance criterion names a non-vague check and has exact-head evidence/);
  assert.match(norm(read('factory/agents/merge.md')), /`just baseline check <this-ticket-id>`/);
  assert.match(norm(read('factory/agents/verify.md')), /`just baseline check <this-ticket-id>`/);
  assert.match(norm(read('factory/agents/implement.md')), /`just baseline check <this-ticket-id>`/);
  assert.match(norm(read('factory/columns/implement.md')), /`just baseline check <this-ticket-id>`/);
  assert.match(norm(read('factory/agents/_shared.md')),
    /`review`, `verify` and `merge` preflight block an acceptance criterion without a check and exact-head evidence/);
});

test('merge compares the stable patch-id and routes base-merged-clean when the diff is unaffected', () => {
  const merge = norm(read('factory/columns/merge.md'));
  assert.match(merge,
    /Compare the stable patch-id of the ticket diff before and after the merge with `git diff <base>\.\.\.<head> \| git patch-id --stable`/);
  assert.match(merge,
    /If the patch-id is equal and checks are green at the new head, review is skipped: route with `just route <this-ticket-id> base-merged-clean`/);
  assert.match(merge,
    /The route table sends `base-merged-clean` to `verify` when verify runs; otherwise this column continues preflight in the same run and records the new-head evidence/);
  assert.match(merge,
    /If the patch-id differs, route back with `just route <this-ticket-id> base-merged` for a full `review` round/);
  const agent = norm(read('factory/agents/merge.md'));
  assert.match(merge, /same rejection recurs without progress/);
  assert.match(agent, /equal patch-id with green checks skips review with `base-merged-clean`/);
  assert.match(agent, /different patch-id routes back to `review` with `base-merged`/);
  assert.match(norm(read('factory/README.md')), /base-merged-clean/);
  assert.match(norm(read('README.md')), /base-merged-clean/);
  const readmeRaw = read('README.md');
  assert.doesNotMatch(readmeRaw, /merge -->\|"base moved or conflict"\| implement/);
  assert.match(readmeRaw, /merge -->\|"base moved: base-merged"\| review/);
  assert.match(readmeRaw, /merge -->\|"base moved: base-merged-clean, verify runs"\| verify/);
});

test('the project skill is declared for its four actors and its method has one home', () => {
  const project = cfg.skills.find(s => s.name === 'project');
  assert.ok(project, 'the factory-local project skill is declared');
  assert.equal(project.content, 'skills/project/SKILL.md');
  assert.deepEqual([...(project.agents ?? [])].sort(),
    ['general', 'plan', 'review', 'spec'], 'project binds general, spec, plan and review');
  assert.match(project.description, /human asks in chat/i);
  assert.match(project.description,
    /destination doc[\s\S]*domain map[\s\S]*initiatives[\s\S]*epics[\s\S]*change tickets/i);

  assert.ok(existsSync(join(ROOT, 'factory/skills/project/SKILL.md')), 'the project skill file exists');
  const raw = read('factory/skills/project/SKILL.md');
  assert.match(raw, /^---\nname: project\ndescription: "[^"]+"\n---/);

  const procedure = norm(sectionOf(raw, 'Ordered procedure'));
  assert.match(procedure,
    /1\. \*\*Locate the project and destination doc\.\*\*[\s\S]*multica project list --output json[\s\S]*multica project get <project-id>[\s\S]*destination doc: <doc-id>[\s\S]*multica doc get <doc-id>/i,
    'the ordered procedure locates the project and reads the pointer line');
  assert.match(procedure,
    /multica doc search "Project destination: <project title>"[\s\S]*multica doc list --output json/,
    'the ordered procedure searches for an existing destination doc');
  assert.match(procedure,
    /multica doc folder list --output json[\s\S]*multica doc folder create --title "Project destinations" --visibility workspace/,
    'the ordered procedure finds or creates the workspace-visible folder');
  assert.match(procedure,
    /multica doc create --title "Project destination: <project title>" --folder <folder-id> --visibility workspace --content-file <path>[\s\S]*multica doc move <doc-id> --folder <folder-id>/,
    'the ordered procedure creates or files the workspace-visible destination doc');
  assert.match(procedure,
    /`multica doc move <doc-id> --folder <folder-id> --visibility workspace` scope change is human-only[\s\S]*never run it as the agent/i,
    'the ordered procedure marks the doc move visibility change human-only');
  assert.match(procedure,
    /ask the human to run that exact command and paste back the output[\s\S]*`## Human request` block[\s\S]*`just route <ticket> human-request`[\s\S]*when invoked from a ticket column/i,
    'the ordered procedure routes an existing private doc straight to the human lane');
  assert.doesNotMatch(procedure,
    /make it workspace-visible with `multica doc move|when the platform refuses that scope change/i,
    'the ordered procedure never tells the agent to attempt the human-only visibility change');
  assert.match(procedure,
    /multica doc edit <doc-id> --old <text> --new <text>[\s\S]*multica project update <project-id> --description/,
    'the ordered procedure revises the doc and writes the project pointer');
  assert.match(procedure,
    /multica doc history <doc-id>[\s\S]*multica doc restore <doc-id> --version <n> --base-revision <revision>/,
    'the ordered procedure names the history and restore commands');
  assert.match(procedure,
    /5\. \*\*Elaborate one level at a time\.\*\*[\s\S]*lazy creation rule in Where the docs live/,
    'the ordered procedure elaborates lazily');
  assert.match(procedure,
    /load the `change` skill[\s\S]*leaves fields and the branch to `triage`/,
    'the ordered procedure hands capture to the change skill');
  const steps = [
    '1. **Locate the project and destination doc.',
    '2. **Prepare the folder.',
    '3. **Create or file the destination doc.',
    '4. **Write the project pointer.',
    '5. **Elaborate one level at a time.',
    '6. **Capture tickets on commit.',
  ];
  let previous = -1;
  for (const step of steps) {
    const at = procedure.indexOf(step);
    assert.ok(at > previous, `the ordered procedure lists ${step}`);
    previous = at;
  }

  const hierarchy = norm(sectionOf(raw, 'Hierarchy and fidelity boundary'));
  assert.match(hierarchy,
    /destination[\s\S]*optional domain map[\s\S]*initiatives[\s\S]*epics[\s\S]*change tickets/i,
    'the skill states the full hierarchy');
  assert.match(hierarchy,
    /low-fidelity desired state in Multica workspace docs[\s\S]*high-fidelity work in the existing Change flow/i,
    'the skill states the fidelity boundary');

  const where = norm(sectionOf(raw, 'Where the docs live'));
  assert.match(where,
    /`Project destinations`[\s\S]*`Project destination: <project title>`[\s\S]*`Initiative: <title>`[\s\S]*`Epic: <title>`/,
    'the skill names the folder and title patterns');
  assert.match(where,
    /project `description`[\s\S]*`Destination doc: <doc-id>`[\s\S]*`multica project update`/,
    'the skill defines the destination-doc pointer form');
  assert.match(where,
    /`doc search`, `doc list`, `doc create`, `doc edit`, `doc get`, `doc move`, `doc history`, `doc restore` and `doc folder`/,
    'the skill lists the multica doc commands');
  assert.match(where, /`doc folder list` and `doc folder create`/,
    'the skill names the folder subcommands');
  assert.match(where,
    /revise docs in place with `doc edit`; history stays in `doc history`/i,
    'living docs revise in place and keep history in doc history');
  assert.match(where, /workspace-visible[\s\S]*any actor reads/i,
    'the skill states the destination folder and doc are workspace-visible');
  assert.match(where,
    /at most one destination doc per project[\s\S]*initiative doc holds the outcome, constraints and epic list[\s\S]*epic detail grows in place[\s\S]*splits into a separate `Epic: <title>` doc[\s\S]*outgrows one section/i,
    'the skill states the initiative and epic doc layout');
  assert.match(where,
    /create initiative or epic docs lazily when a human commits[\s\S]*do not write the whole decomposition upfront/i,
    'the skill states progressive elaboration');

  const destination = norm(sectionOf(raw, 'Destination doc contents'));
  assert.match(destination,
    /end state as observable conditions[\s\S]*anti-goals[\s\S]*invariants and measurable bars[\s\S]*optional domains[\s\S]*checkpoints, each with an observable condition and verification[\s\S]*current target condition and the gap[\s\S]*deferral and known-shortcuts list/i,
    'the skill defines the destination doc contents');
  assert.match(destination,
    /verify the checkpoint with evidence at epic or initiative close[\s\S]*ticket closure is not checkpoint completion/i,
    'checkpoints verify with evidence at close');

  const epicDocs = norm(sectionOf(raw, 'Initiative and epic doc contents'));
  assert.match(epicDocs,
    /problem[\s\S]*outcome and checkpoint link[\s\S]*scope[\s\S]*non-goals[\s\S]*constraints[\s\S]*open decisions[\s\S]*domains and repositories[\s\S]*intended epics or tickets/i,
    'the skill defines initiative and epic doc contents');

  const ownership = norm(sectionOf(raw, 'Human ownership and changes'));
  assert.match(ownership,
    /desired state and the destination, initiative and epic docs are human-owned[\s\S]*factory runs read and cite the destination, initiative and epic docs; they do not rewrite them[\s\S]*active-ticket rule/i,
    'desired state stays human-owned and flows to active tickets');
  assert.match(ownership,
    /shortcut that defers proper work must record the deferred item and its trigger[\s\S]*not allowed/i,
    'a deferring shortcut records its deferred item and trigger');
  assert.doesNotMatch(ownership, /\baims?\b/i, 'the skill uses canonical vocabulary instead of aims');

  const work = norm(sectionOf(raw, 'Work backwards to tickets'));
  assert.match(work,
    /ticket capture stays under the `change` skill rules[\s\S]*one change ticket per repository[\s\S]*single-repo epic may use an integration parent/i,
    'ticket capture follows the change rules and the repository rule');

  const skillText = norm(raw);
  for (const owned of ['--pr-auto-complete off', 'just guard', 'multica issue create',
    'unrecorded deferral', 'destination invariant']) {
    assert.ok(!skillText.includes(owned),
      `project skill points at its owners instead of restating ${owned}`);
  }
  assert.doesNotMatch(skillText, /\baims?\b/i,
    'the project skill uses canonical vocabulary instead of aims everywhere');
  assert.doesNotMatch(project.description, /\baims?\b/i,
    'the project config description uses canonical vocabulary instead of aims');

  for (const file of ['AGENTS.md', 'README.md', 'factory/README.md']) {
    const doc = norm(read(file));
    assert.match(doc,
      /`Project destinations`[\s\S]*`Project destination: <project title>`[\s\S]*`Initiative: <title>`[\s\S]*`Epic: <title>`/,
      `${file}: states the destination-doc folder and title patterns`);
    assert.match(doc, /`Destination doc: <doc-id>`[\s\S]*`multica project update`/,
      `${file}: states the destination-doc pointer form`);
    assert.match(doc, /at most one[\s\S]*`project` skill/,
      `${file}: states that a project has at most one destination doc and creates it on invocation`);
    assert.match(doc, /`project` skill is bound to `general` `spec` `plan` and `review`/,
      `${file}: states the project skill bindings`);
    assert.match(doc, /workspace-visible/,
      `${file}: states the destination folder and doc are workspace-visible`);
  }

  const general = norm(read('factory/agents/general.md'));
  assert.match(general, /`project` skill[\s\S]*define or update a project's desired state/i,
    'general points at the project skill for chat invocation');
  for (const file of ['factory/skills/idea/SKILL.md', 'factory/skills/change/SKILL.md']) {
    const t = norm(read(file));
    assert.match(t,
      /project `description` carries a `Destination doc: <doc-id>` line[\s\S]*destination doc[\s\S]*which destination condition, initiative or epic the request serves[\s\S]*`grilling` round[\s\S]*shared brief's asking rule/i,
      `${file}: asks which destination condition, initiative or epic a request serves in a grilling round`);
    assert.match(t, /`project` skill owns the destination and planning docs/,
      `${file}: points at the project skill instead of restating its method`);
  }
  for (const file of ['factory/agents/spec.md', 'factory/agents/plan.md']) {
    const t = norm(read(file));
    assert.match(t,
      /when the project `description` carries a `Destination doc: <doc-id>` line, read that destination doc and any initiative or epic doc the ticket cites/i,
      `${file}: conditionally reads the destination and epic docs`);
    assert.match(t, /`project` skill owns the destination and planning docs/,
      `${file}: points at the project skill instead of restating its method`);
  }
  for (const file of ['factory/agents/review.md', 'factory/skills/review/SKILL.md']) {
    const t = norm(read(file));
    assert.match(t,
      /when the ticket cites a destination invariant, read the destination doc named by the `Destination doc: <doc-id>` line in the project `description`[\s\S]*unrecorded deferral as a numbered finding/i,
      `${file}: checks cited destination invariants and reports unrecorded deferrals`);
  }
  for (const file of ['factory/agents/general.md', 'factory/skills/idea/SKILL.md',
    'factory/skills/change/SKILL.md', 'factory/agents/spec.md', 'factory/agents/plan.md',
    'factory/agents/review.md', 'factory/skills/review/SKILL.md']) {
    const t = norm(read(file));
    for (const method of ['deferral and known-shortcuts list',
      'observable condition and verification', 'outgrows one section']) {
      assert.ok(!t.includes(method), `${file}: points at the project skill instead of restating ${method}`);
    }
  }
});

test('the integration-parent rename is complete across briefs, columns, skills, docs, config and sync notes', () => {
  const skill = cfg.skills.find(s => s.name === 'integration-parent');
  assert.ok(skill, 'the integration-parent skill is declared');
  assert.equal(skill.content, 'skills/integration-parent/SKILL.md');
  assert.ok(existsSync(join(ROOT, 'factory/skills/integration-parent/SKILL.md')),
    'the renamed skill file exists');
  assert.ok(!existsSync(join(ROOT, 'factory/skills/epic/SKILL.md')),
    'the old epic skill path is gone');
  assert.ok(!cfg.skills.some(s => s.name === 'epic'), 'no epic skill is declared');
  assert.ok(cfg.retire.skills.includes('epic'), 'legacy epic stays in the retired skill list');
  assert.deepEqual([...(skill.agents ?? [])].sort(),
    ['general', 'implement', 'merge', 'plan', 'review', 'rollout', 'spec', 'triage', 'verify'],
    'the renamed skill keeps its nine actor bindings');
  const raw = read('factory/skills/integration-parent/SKILL.md');
  assert.match(raw, /^---\nname: integration-parent\ndescription: "[^"]+"\n---/);
  assert.match(norm(raw), /shared brief's integration-parent rule/);

  const files = [
    'factory/agents/_shared.md', ...cfg.agents.map(a => `factory/${a.instructions}`),
    ...cfg.columns.filter(c => c.instructions).map(c => `factory/${c.instructions}`),
    'factory/skills/change/SKILL.md', 'README.md', 'factory/README.md', 'AGENTS.md',
  ];
  for (const file of [...new Set(files)]) {
    assert.doesNotMatch(read(file), /`epic` skill|skills\/epic/,
      `${file}: points at integration-parent, not the renamed epic skill`);
  }
  for (const file of [
    'factory/agents/_shared.md', 'factory/agents/triage.md', 'factory/agents/spec.md',
    'factory/agents/plan.md', 'factory/agents/implement.md', 'factory/agents/review.md',
    'factory/agents/verify.md', 'factory/agents/merge.md', 'factory/agents/rollout.md',
    'factory/agents/general.md', 'factory/columns/triage.md', 'factory/columns/plan.md',
    'factory/columns/implement.md', 'factory/columns/review.md', 'factory/columns/verify.md',
    'factory/columns/merge.md', 'factory/columns/human_implement.md',
    'factory/columns/human_merge.md', 'factory/skills/change/SKILL.md',
    'README.md', 'factory/README.md', 'AGENTS.md',
  ]) {
    assert.match(norm(read(file)), /`integration-parent` skill/,
      `${file}: points at the integration-parent skill`);
  }
  const sync = read('factory/sync.js');
  assert.match(sync,
    /legacy `epic`[\s\S]*undeclared[\s\S]*deleted[\s\S]*`integration-parent` is the declared factory-local skill/i,
    'the sync note states legacy epic is undeclared and deleted while integration-parent is declared');
  assert.match(norm(read('factory/README.md')),
    /legacy `epic`[\s\S]*undeclared[\s\S]*deletes it[\s\S]*`integration-parent` is the declared factory-local skill/i,
    'factory README matches the sync note');
});

test('the planning vocabulary and the colliding prose renames are in place', () => {
  const shared = read('factory/agents/_shared.md');
  const section = shared.slice(shared.indexOf('## Vocabulary'));
  for (const [term, avoid] of [
    ['destination', 'goal, vision, north star'],
    ['domain', 'pillar, vertical'],
    ['initiative', 'program, theme, workstream'],
    ['epic', 'story, user story'],
    ['checkpoint', 'phase, milestone'],
  ]) {
    const re = new RegExp(`^\\| ${term} \\|[^\\n]*\\| ${avoid} \\|$`, 'm');
    assert.match(section, re, `${term}: vocabulary row and banned synonyms`);
  }
  assert.match(section, /^\| integration parent \|[^\n]*\| parent flow \|$/m,
    'integration parent only bans parent flow');
  assert.match(section,
    /^\| integration parent \|[^\n]*epic is a planning unit[^\n]*not an integration parent[^\n]*$/m,
    'integration parent distinguishes an epic planning unit from an integration parent');
  for (const file of ['factory/skills/review/SKILL.md', 'factory/agents/review.md', 'factory/columns/review.md']) {
    const text = norm(read(file));
    assert.match(text, /Done-line questions|done-line questions/, `${file}: uses Done-line questions`);
    assert.doesNotMatch(text, /goal questions/i, `${file}: no longer uses the colliding goal-questions heading`);
  }
  for (const file of ['factory/agents/_shared.md', 'factory/columns/plan.md', 'factory/columns/implement.md']) {
    assert.doesNotMatch(norm(read(file)), /\bnon-goal\b/i, `${file}: uses plural non-goals`);
  }
  assert.match(norm(read('MIGRATION.md')), /the earlier drill/);
  assert.doesNotMatch(norm(read('MIGRATION.md')), /Phase B drill/);
});

test('repository working-tree files stay anonymous and carry no secrets', () => {
  const files = [];
  const skip = new Set(['.git', '.codegraph', '.local', '.venv', 'node_modules', '__pycache__']);
  const walk = dir => {
    for (const entry of readdirSync(dir)) {
      if (skip.has(entry) || entry.startsWith('.skill-import-') || entry.startsWith('.skill-update-')) continue;
      const full = join(dir, entry);
      if (isDaemonSidecarPath(relOf(full))) continue;
      if (statSync(full).isDirectory()) walk(full);
      else files.push(full);
    }
  };
  walk(ROOT);
  const personalName = ['mi', 'ran'].join('');
  const ownerHandle = [personalName, '248'].join('');
  const slug = [ownerHandle, 'multica-workspace'].join('/');
  const checks = [
    ['UUID', /\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/i],
    ['email', /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/],
    ['home path', /\/Users\/[A-Za-z0-9._-]+\/|\/home\/[A-Za-z0-9._-]+\/|[A-Za-z]:\\Users\\[A-Za-z0-9._-]+/],
    ['owner handle', new RegExp(ownerHandle, 'i')],
    ['personal name', new RegExp(personalName, 'i')],
    ['GitHub token', /\b(?:gh[pousr]_|github[_]pat_)/],
    ['API key', /\bsk-[A-Za-z0-9_-]{20,}\b/],
    ['AWS access key', /\bAKIA[0-9A-Z]{16}\b/],
    ['private key', /-----BEGIN [A-Z0-9 ]*PRIVATE KEY-----/],
  ];
  for (const file of files) {
    const raw = readAbs(file);
    const text = raw.replaceAll(slug, '');
    for (const [label, re] of checks) {
      if (re.test(text)) {
        const article = /^[aeiou]/i.test(label) ? 'an' : 'a';
        assert.fail(`${file.slice(ROOT.length + 1)}: contains ${article} ${label}`);
      }
    }
  }
  // Git commit metadata keeps the author identity; history and the configured identity are preserved.
  const agents = read('AGENTS.md');
  assert.match(agents, /working-tree files contain no workspace identity, owner, runtime ID, personal email or private project name/i);
  assert.match(agents, /Keep the repository anonymous in code, tests and docs/);
});

test('local markdown links stay inside the repository and resolve to existing files', () => {
  const check = (file, rawHref) => {
    const href = rawHref.startsWith('<') && rawHref.endsWith('>')
      ? rawHref.slice(1, -1)
      : rawHref;
    if (/^(?:https?:|mailto:|mention:|#)/.test(href)) return;
    const target = resolve(dirname(file), href.split('#')[0]);
    const inside = relative(ROOT, target);
    assert.ok(inside === '' || (!inside.startsWith('..') && !isAbsolute(inside)),
      `${file.slice(ROOT.length + 1)}: local link escapes the repository ${href}`);
    assert.ok(existsSync(target), `${file.slice(ROOT.length + 1)}: broken local link ${href}`);
  };
  for (const file of markdownSurfaces(ROOT)) {
    const raw = readAbs(file)
      .replace(/```[\s\S]*?```/g, '')
      .replace(/`[^`\n]*`/g, '');
    for (const m of raw.matchAll(/\[[^\]]*\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g)) check(file, m[1]);
    for (const m of raw.matchAll(/^\s*\[[^\]]+\]:\s*(\S+)/gm)) check(file, m[1]);
  }
});

test('documented factory commands stay inside the machine contract tables', () => {
  const flow = read('factory/flow.js');
  const known = new Set();
  for (const column of cfg.columns) {
    for (const outcome of outcomesFor(column.key) ?? []) known.add(outcome);
  }
  assert.ok(known.size > 0, 'the route table exposes outcome tokens');
  const recipes = new Set([...read('justfile').matchAll(/^([a-z][a-z0-9-]*)(?:\s+\*args)?:$/gm)].map(m => m[1]));
  assert.ok(recipes.size > 0, 'the justfile declares recipes');
  const fieldBlock = flow.match(/const FIELD_VALUES = \{([\s\S]*?)\n\};/)?.[1] ?? '';
  const fieldKeys = new Set([...fieldBlock.matchAll(/^\s{2}([a-z_]+):/gm)].map(m => m[1]));
  assert.ok(fieldKeys.size > 0, 'the field table declares keys');
  const markdown = markdownSurfaces(ROOT).map(file => file.slice(ROOT.length + 1));
  const scripts = [];
  const walk = dir => {
    for (const entry of readdirSync(dir)) {
      const full = join(dir, entry);
      if (statSync(full).isDirectory()) walk(full);
      else if (/\.[cm]?js$/.test(entry)) scripts.push(relative(ROOT, full).replaceAll('\\', '/'));
    }
  };
  walk(join(ROOT, 'factory'));
  assert.ok(scripts.length > 0, 'the factory has scripts to check');
  for (const file of [...markdown, ...scripts]) {
    const text = read(file);
    for (const m of text.matchAll(/just route\s+\S+\s+([a-z][a-z0-9-]*)\b/g)) {
      assert.ok(known.has(m[1]), `${file}: just route names unknown outcome token ${m[1]}`);
    }
    for (const m of text.matchAll(/just field\s+\S+\s+set\s+([a-z][a-z0-9_]*)\b/g)) {
      assert.ok(fieldKeys.has(m[1]), `${file}: just field names unknown key ${m[1]}`);
    }
  }
  const commandDocs = markdown.filter(file => file === 'AGENTS.md' || file === 'README.md'
    || (file.startsWith('factory/') && file !== 'MIGRATION.md'));
  for (const file of commandDocs) {
    const text = read(file);
    const code = [...text.matchAll(/```[\s\S]*?```|`[^`\n]*`/g)].map(m => m[0]).join('\n');
    for (const m of code.matchAll(/\bjust ([a-z][a-z0-9-]*)\b/g)) {
      assert.ok(recipes.has(m[1]), `${file}: names missing just recipe ${m[1]}`);
    }
  }
  const docs = ['README.md', 'AGENTS.md', 'factory/README.md'].map(read).join('\n');
  for (const recipe of recipes) {
    assert.match(docs, new RegExp(`\\bjust ${recipe}\\b`), `justfile recipe ${recipe} is documented`);
  }
});
