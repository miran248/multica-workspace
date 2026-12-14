import { read } from './helpers.js';

// The prose pins. A rule in a Markdown carrier is held by a **bounded phrase** — one clause of at
// most `PIN_WORDS` words, read inside the section that owns the rule — never by the paragraph it
// was written in. A rule may then be reworded without a red suite, while a rule that is *missing*
// still fails: `pinViolations` is proved non-vacuous for every entry by `mutated`, which deletes
// the phrase and requires the pin to report it. `retired` records the exact text the phrase
// replaced, so no rule is dropped by the conversion.
//
// A pin holds a clause, and a rule's clause is its predicate as much as its subject: a phrase that
// stops at the subject keeps the rule half-held, and the half it drops is the operative one. So a
// sentence that states a rule contributes a pin per clause — the subject in one, the condition or
// the consequence in another — and `retired` is what proves the pair covers what the sentence said.
// A clause also carries the position it lands in and the event that moves it: `pass` takes one row
// and `fail` another, so a successor that keeps the seat and drops the row lets a whole route be
// reworded with the matrix green. `unheldTokens` reads the table for exactly that, mechanically.

// One whitespace reader: a rule is pinned by its phrase, never by where the line wrapped.
export const flat = text => text.replace(/\s+/g, ' ');

const escape = text => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** One authored section of a carrier, by its heading, up to the next `## ` heading. */
export function section(text, heading) {
  return new RegExp(`^${escape(heading)}\\n+([\\s\\S]*?)\\n\\n## `, 'm').exec(text)?.[1] ?? '';
}

/** One glossary entry, from its `**term**` to the next one. */
export function entry(text, term) {
  return new RegExp(`^${escape(`**${term}**`)}([\\s\\S]*?)(?=\\n\\n\\*\\*)`, 'm').exec(text)?.[1] ?? '';
}

/** The scope of a pin: a `## ` section, a `**term**` entry, or the whole carrier. */
export const scope = (text, start) => (!start ? text : start.startsWith('**') ? entry(text, start.slice(2, -2)) : section(text, start));

/** The budget: a bounded phrase is one clause, not a sentence. */
export const PIN_WORDS = 10;
export const words = phrase => phrase.replace(/`/g, '').trim().split(/\s+/).filter(word => /[A-Za-z0-9]/.test(word)).length;

// Every assertion that pins English in a carrier reads one of these. The order is the carriers'
// page order, so a reader can walk the table beside the catalogue.
export const PINS = [
  /* shared/instructions.md — the goal's one clause per seat */
  { key: 'goal-gate-qualifier', file: 'shared/instructions.md', section: '## Goal',
    phrase: 'no seat saves a step by skipping a gate',
    retired: 'no seat saves a step by skipping a gate, a check or a required section' },
  { key: 'goal-gate-items', file: 'shared/instructions.md', section: '## Goal',
    phrase: 'a check or a required section',
    retired: 'no seat saves a step by skipping a gate, a check or a required section' },
  { key: 'implementer-removal-test', file: 'roles/implementer.md',
    phrase: 'the input that breaks without it, or it is removed',
    retired: 'names the input that breaks without it, or it is removed' },
  { key: 'implementer-removal-name', file: 'roles/implementer.md',
    phrase: 'names the input that breaks without it',
    retired: 'names the input that breaks without it, or it is removed' },
  { key: 'implementer-receipts', file: 'roles/implementer.md',
    phrase: 'the receipts — the commands run and what each returned',
    retired: 'the receipts — the commands run and what each returned — go on the ticket' },
  { key: 'implementer-receipts-owner', file: 'roles/implementer.md',
    phrase: 'go on the ticket',
    retired: 'the receipts — the commands run and what each returned — go on the ticket' },
  { key: 'reviewer-smallest-first', file: 'roles/reviewer.md',
    phrase: 'the smallest change that meets the done line',
    retired: 'Ask first for the smallest change that meets the done line, then for correctness' },
  { key: 'reviewer-ask-first', file: 'roles/reviewer.md',
    phrase: 'Ask first for the smallest change',
    retired: 'Ask first for the smallest change that meets the done line, then for correctness' },
  { key: 'reviewer-correctness-second', file: 'roles/reviewer.md',
    phrase: 'then for correctness',
    retired: 'Ask first for the smallest change that meets the done line, then for correctness' },
  { key: 'general-host-step', file: 'roles/general.md',
    phrase: 'Take the host step the ticket asks for',
    retired: 'Take the host step the ticket asks for and nothing more' },
  { key: 'general-host-step-restraint', file: 'roles/general.md',
    phrase: 'and nothing more',
    retired: 'Take the host step the ticket asks for and nothing more' },

  /* roles/planner.md — the loop's charter and the kickoff */
  { key: 'planner-one-pass', file: 'roles/planner.md',
    phrase: 'small enough to be accepted in one review pass',
    retired: 'each ticket small enough to be accepted in one review pass' },
  { key: 'planner-one-pass-scope', file: 'roles/planner.md',
    phrase: 'each ticket small enough',
    retired: 'each ticket small enough to be accepted in one review pass' },
  { key: 'planner-kickoff-create', file: 'roles/planner.md',
    phrase: 'Create the epic and its stage-1 spec child',
    retired: 'Create the epic and its stage-1 spec child in `backlog` with the project and the planned owner' },
  { key: 'planner-kickoff-backlog', file: 'roles/planner.md',
    phrase: 'its stage-1 spec child in `backlog`',
    retired: 'Create the epic and its stage-1 spec child in `backlog` with the project and the planned owner' },
  { key: 'planner-planned-owner', file: 'roles/planner.md',
    phrase: 'with the project and the planned owner',
    retired: 'Create the epic and its stage-1 spec child in `backlog` with the project and the planned owner' },
  { key: 'planner-human-readback', file: 'roles/planner.md',
    phrase: 'record the `human` readback',
    retired: 'record the `human` readback' },
  { key: 'planner-precedence', file: 'roles/planner.md',
    phrase: 'wins over the planned owner',
    retired: 'wins over the planned owner for the epic\'s whole delivery lane' },
  { key: 'planner-precedence-lane', file: 'roles/planner.md',
    phrase: "for the epic's whole delivery lane",
    retired: 'wins over the planned owner for the epic\'s whole delivery lane' },
  { key: 'promotion-row-any-other', file: 'roles/planner.md',
    phrase: 'by the same `promoted` row as any other',
    retired: 'A verification child is promoted by the same `promoted` row as any other' },
  { key: 'promotion-row-verification', file: 'roles/planner.md',
    phrase: 'A verification child is promoted',
    retired: 'A verification child is promoted by the same `promoted` row as any other' },
  { key: 'drill-widened', file: 'GLOSSARY.md', section: '**drill**',
    phrase: 'how a wake, a park or an iteration behaves',
    retired: 'a graph change, or a change to how a wake, a park or an iteration behaves' },
  { key: 'drill-graph-change', file: 'GLOSSARY.md', section: '**drill**',
    phrase: 'used to prove a graph change',
    retired: 'a graph change, or a change to how a wake, a park or an iteration behaves' },
  { key: 'run-starts-for-assignee', file: 'roles/planner.md',
    phrase: "A run starts for the issue's agent assignee",
    retired: "A run starts for the issue's agent assignee, not from the column" },
  { key: 'run-starts-not-column', file: 'roles/planner.md',
    phrase: 'not from the column',
    retired: "A run starts for the issue's agent assignee, not from the column" },
  { key: 'cold-start-no-move', file: 'roles/planner.md',
    phrase: 'no status move and no sub-issue wake',
    retired: 'no status move and no sub-issue wake … silent from the moment its creation run ends' },
  { key: 'cold-start-silent', file: 'roles/planner.md',
    phrase: 'silent from the moment its creation run ends',
    retired: 'no status move and no sub-issue wake … silent from the moment its creation run ends' },

  /* skills/code-review/SKILL.md — the questions and the completion rule */
  { key: 'checks-beyond-done-line', file: 'skills/code-review/SKILL.md', section: '## The goal questions',
    phrase: 'what it adds beyond the done line',
    retired: 'A diff larger than that names what it adds beyond the done line, and an addition with no reason is a finding.' },
  { key: 'checks-diff-larger', file: 'skills/code-review/SKILL.md', section: '## The goal questions',
    phrase: 'A diff larger than that names',
    retired: 'A diff larger than that names what it adds beyond the done line, and an addition with no reason is a finding.' },
  { key: 'checks-addition-reason', file: 'skills/code-review/SKILL.md', section: '## The goal questions',
    phrase: 'an addition with no reason is a finding',
    retired: 'A diff larger than that names what it adds beyond the done line, and an addition with no reason is a finding.' },
  { key: 'checks-file-outside-scope', file: 'skills/code-review/SKILL.md', section: '## The goal questions',
    phrase: 'A file outside the scope',
    retired: 'A file outside the scope, or a branch no input breaks, is a finding.' },
  { key: 'checks-branch-no-input', file: 'skills/code-review/SKILL.md', section: '## The goal questions',
    phrase: 'a branch no input breaks, is a finding',
    retired: 'A file outside the scope, or a branch no input breaks, is a finding.' },
  { key: 'checks-not-run-written', file: 'skills/code-review/SKILL.md', section: '## The goal questions',
    phrase: 'written as not run, never as passing',
    retired: 'A check you did not run is written as not run, never as passing; a run reported as passing that did not run is a blocking finding.' },
  { key: 'checks-check-not-run', file: 'skills/code-review/SKILL.md', section: '## The goal questions',
    phrase: 'A check you did not run',
    retired: 'A check you did not run is written as not run, never as passing; a run reported as passing that did not run is a blocking finding.' },
  { key: 'checks-claim-is-blocking', file: 'skills/code-review/SKILL.md', section: '## The goal questions',
    phrase: 'a run reported as passing that did not run',
    retired: 'a run reported as passing that did not run is a blocking finding' },
  { key: 'checks-claim-blocking', file: 'skills/code-review/SKILL.md', section: '## The goal questions',
    phrase: 'is a blocking finding',
    retired: 'a run reported as passing that did not run is a blocking finding' },
  { key: 'completion-gate', file: 'skills/code-review/SKILL.md', section: '## The completion rule',
    phrase: '`in_review` on the member seat',
    retired: 'The gate — `in_review` on the member seat — when the human must merge' },
  { key: 'completion-gate-subject', file: 'skills/code-review/SKILL.md', section: '## The completion rule',
    phrase: 'The gate — `in_review` on the member seat',
    retired: 'The gate — `in_review` on the member seat — when the human must merge' },
  { key: 'completion-gate-condition', file: 'skills/code-review/SKILL.md', section: '## The completion rule',
    phrase: 'when the human must merge',
    retired: 'The gate — `in_review` on the member seat — when the human must merge' },
  { key: 'completion-no-pr', file: 'skills/code-review/SKILL.md', section: '## The completion rule',
    phrase: 'completes a ticket with no pull request',
    retired: '`done` when the row completes a ticket with no pull request to merge' },
  { key: 'completion-no-pr-position', file: 'skills/code-review/SKILL.md', section: '## The completion rule',
    phrase: '`done` when the row completes',
    retired: '`done` when the row completes a ticket with no pull request to merge' },
  { key: 'gate-returns-in-progress', file: 'GLOSSARY.md', section: '**in_review**',
    phrase: 'A review that returns the ticket',
    retired: 'A review that returns the ticket writes `in_progress` on the author' },
  { key: 'gate-returns-in-progress-consequence', file: 'GLOSSARY.md', section: '**in_review**',
    phrase: 'writes `in_progress` on the author',
    retired: 'A review that returns the ticket writes `in_progress` on the author' },

  /* skills/to-tickets/SKILL.md and skills/to-spec/SKILL.md — the published set */
  { key: 'host-ticket-promoted', file: 'skills/to-tickets/SKILL.md',
    phrase: 'a host ticket published to the `general` seat',
    retired: 'a host ticket published to the `general` seat is promoted like any other' },
  { key: 'host-ticket-like-any-other', file: 'skills/to-tickets/SKILL.md',
    phrase: 'promoted like any other',
    retired: 'a host ticket published to the `general` seat is promoted like any other' },
  { key: 'never-create-started-child', file: 'skills/to-tickets/SKILL.md',
    phrase: 'Never create a child `todo` or in a started position',
    retired: 'Never create a child `todo` or in a started position in the spec run' },
  { key: 'never-create-started-run', file: 'skills/to-tickets/SKILL.md',
    phrase: 'in the spec run',
    retired: 'Never create a child `todo` or in a started position in the spec run' },
  { key: 'verification-child-empty-budget', file: 'skills/to-tickets/SKILL.md',
    phrase: 'with an empty budget',
    retired: 'created last, in `backlog`, in the epic\'s highest stage, with an empty budget and `Kind: verification`' },
  { key: 'verification-child-last', file: 'skills/to-tickets/SKILL.md',
    phrase: 'created last, in `backlog`',
    retired: 'created last, in `backlog`, in the epic\'s highest stage, with an empty budget and `Kind: verification`' },
  { key: 'verification-child-highest-stage', file: 'skills/to-tickets/SKILL.md',
    phrase: "in the epic's highest stage",
    retired: 'created last, in `backlog`, in the epic\'s highest stage, with an empty budget and `Kind: verification`' },
  { key: 'verification-child-kind', file: 'skills/to-tickets/SKILL.md',
    phrase: 'with an empty budget and `Kind: verification`',
    retired: 'created last, in `backlog`, in the epic\'s highest stage, with an empty budget and `Kind: verification`' },
  { key: 'fork-at-spec-sha', file: 'skills/to-spec/SKILL.md',
    phrase: 'from `main` at the spec sha',
    retired: 'forks that integration branch from `main` at the spec sha' },
  { key: 'fork-at-spec-sha-branch', file: 'skills/to-spec/SKILL.md',
    phrase: 'forks that integration branch',
    retired: 'forks that integration branch from `main` at the spec sha' },

  /* GLOSSARY.md — the entries the kinds and the drill live in */
  { key: 'kind-two-bases', file: 'GLOSSARY.md', section: '**ticket kind**',
    phrase: 'a spec or a delivery child',
    retired: "a spec or a delivery child's pull request targets its parent container's key" },
  { key: 'kind-base', file: 'GLOSSARY.md', section: '**ticket kind**',
    phrase: "targets its parent container's key",
    retired: "a spec or a delivery child's pull request targets its parent container's key" },
  { key: 'kind-pull-request', file: 'GLOSSARY.md', section: '**ticket kind**',
    phrase: "delivery child's pull request",
    retired: "a spec or a delivery child's pull request targets its parent container's key" },
  { key: 'spec-child-kind', file: 'GLOSSARY.md', section: '**spec child**',
    phrase: '`Kind: spec`',
    retired: '**spec child** — the child that carries a spec pull request … `Kind: spec`' },
  { key: 'spec-child-carries', file: 'GLOSSARY.md', section: '**spec child**',
    phrase: 'the child that carries a spec pull request',
    retired: '**spec child** — the child that carries a spec pull request … `Kind: spec`' },
  { key: 'spec-child-base', file: 'GLOSSARY.md', section: '**spec child**',
    phrase: "whose base is its container's key",
    retired: "It carries `Kind: spec`, whose base is its container's key just like a delivery child's" },
  { key: 'spec-child-base-like', file: 'GLOSSARY.md', section: '**spec child**',
    phrase: "just like a delivery child's",
    retired: "It carries `Kind: spec`, whose base is its container's key just like a delivery child's" },
  { key: 'release-child-published-slice', file: 'GLOSSARY.md', section: '**release child**',
    phrase: 'the child of a published slice',
    retired: '**release child** — the child of a published slice whose `Kind:` is `release`' },
  { key: 'release-child-kind', file: 'GLOSSARY.md', section: '**release child**',
    phrase: 'whose `Kind:` is `release`',
    retired: '**release child** — the child of a published slice whose `Kind:` is `release`' },

  /* docs/factory.md — the guide's gate, unit, the spec run, the verification and the host lane */
  { key: 'gate-release-request', file: 'docs/factory.md', section: '## The gate',
    phrase: 'a release pull request',
    retired: 'a release pull request based on the branch its container descends from, `main` only at the root' },
  { key: 'gate-release-derived-base', file: 'docs/factory.md', section: '## The gate',
    phrase: 'based on the branch its container descends from',
    retired: 'a release pull request based on the branch its container descends from, `main` only at the root' },
  { key: 'gate-release-root-main', file: 'docs/factory.md', section: '## The gate',
    phrase: '`main` only at the root',
    retired: 'a release pull request based on the branch its container descends from, `main` only at the root' },
  { key: 'unit-two-sizes', file: 'docs/factory.md', section: '## An iteration is the unit of change',
    phrase: 'one or more iterations plus its closing pair',
    retired: 'An epic is one or more iterations plus its closing pair' },
  { key: 'unit-epic-is', file: 'docs/factory.md', section: '## An iteration is the unit of change',
    phrase: 'An epic is one or more iterations',
    retired: 'An epic is one or more iterations plus its closing pair' },
  { key: 'pair-published-last', file: 'docs/factory.md', section: '## The spec is a stage-1 child',
    phrase: 'the closing pair last',
    retired: 'the closing pair last — the release child and the verification that follows it, in the epic\'s two highest stages' },
  { key: 'pair-release-then-verification', file: 'docs/factory.md',
    phrase: 'the release and the verification that follows it',
    retired: 'the closing pair is the release and the verification that follows it' },
  { key: 'pair-closing-release', file: 'docs/factory.md',
    phrase: 'The closing pair is the release',
    retired: 'the closing pair is the release and the verification that follows it' },
  { key: 'pair-two-highest-stages', file: 'docs/factory.md', section: '## The spec is a stage-1 child',
    phrase: "the epic's two highest stages",
    retired: 'the closing pair last — the release child and the verification that follows it, in the epic\'s two highest stages' },
  { key: 'pair-release-child', file: 'docs/factory.md', section: '## The spec is a stage-1 child',
    phrase: 'the release child and the verification that follows it',
    retired: 'the closing pair last — the release child and the verification that follows it, in the epic\'s two highest stages' },
  { key: 'planner-creates-spec-child', file: 'docs/factory.md', section: '## The spec is a stage-1 child',
    phrase: "The Planner creates the spec as the epic's stage-1 child",
    retired: "The Planner creates the spec as the epic's stage-1 child" },
  { key: 'forks-integration-branch', file: 'docs/factory.md', section: '## The spec is a stage-1 child',
    phrase: 'forks the integration branch',
    retired: "forks the integration branch — the epic's key — from `main` at the spec sha" },
  { key: 'forks-integration-key', file: 'docs/factory.md', section: '## The spec is a stage-1 child',
    phrase: "the epic's key",
    retired: "forks the integration branch — the epic's key — from `main` at the spec sha" },
  { key: 'forks-integration-main', file: 'docs/factory.md', section: '## The spec is a stage-1 child',
    phrase: '`main` only at the root',
    retired: "forks the integration branch — the epic's key — from `main` at the spec sha" },
  { key: 'forks-integration-sha', file: 'docs/factory.md', section: '## The spec is a stage-1 child',
    phrase: 'at the spec sha',
    retired: "forks the integration branch — the epic's key — from `main` at the spec sha" },
  { key: 'spec-pr-integration-base', file: 'docs/factory.md', section: '## The spec is a stage-1 child',
    phrase: 'against the integration branch',
    retired: 'against the integration branch, and links it only to the child, never the epic' },
  { key: 'spec-pr-links-child-only', file: 'docs/factory.md', section: '## The spec is a stage-1 child',
    phrase: 'links it only to the child, never the epic',
    retired: 'against the integration branch, and links it only to the child, never the epic' },
  { key: 'spec-child-no-late-create', file: 'docs/factory.md', section: '## The spec is a stage-1 child',
    phrase: 'after the merge that approves its set',
    retired: 'No child is created after the merge that approves its set' },
  { key: 'spec-child-no-late-create-negation', file: 'docs/factory.md', section: '## The spec is a stage-1 child',
    phrase: 'No child is created',
    retired: 'No child is created after the merge that approves its set' },
  { key: 'kickoff-close-and-start', file: 'docs/factory.md', section: '## The kickoff labels step',
    phrase: 'one close-and-start question',
    retired: 'one close-and-start question: apply the chosen labels and start stage 1' },
  { key: 'kickoff-apply-labels', file: 'docs/factory.md', section: '## The kickoff labels step',
    phrase: 'apply the chosen labels and start stage 1',
    retired: 'one close-and-start question: apply the chosen labels and start stage 1' },
  { key: 'kickoff-acts-question', file: 'docs/factory.md', section: '## The kickoff labels step',
    phrase: 'which acts the human owns',
    retired: 'The answer is which acts the human owns' },
  { key: 'kickoff-answer', file: 'docs/factory.md', section: '## The kickoff labels step',
    phrase: 'answer is which acts the human owns',
    retired: 'The answer is which acts the human owns' },
  { key: 'kickoff-table-role', file: 'docs/factory.md', section: '## The kickoff labels step',
    phrase: "the table's `human` role",
    retired: '`human` seat — the table\'s `human` role, which is the workspace\'s approval owner' },
  { key: 'kickoff-approval-owner', file: 'docs/factory.md', section: '## The kickoff labels step',
    phrase: "the workspace's approval owner",
    retired: '`human` seat — the table\'s `human` role, which is the workspace\'s approval owner' },
  { key: 'kickoff-creates-in-backlog', file: 'docs/factory.md', section: '## The kickoff labels step',
    phrase: 'creates the epic in `backlog`',
    retired: 'creates the epic in `backlog` and the stage-1 spec child with the project and the planned owner' },
  { key: 'kickoff-stage-1-child', file: 'docs/factory.md', section: '## The kickoff labels step',
    phrase: 'and the stage-1 spec child',
    retired: 'creates the epic in `backlog` and the stage-1 spec child with the project and the planned owner' },
  { key: 'kickoff-planned-owner', file: 'docs/factory.md', section: '## The kickoff labels step',
    phrase: 'with the project and the planned owner',
    retired: 'creates the epic in `backlog` and the stage-1 spec child with the project and the planned owner' },
  { key: 'kickoff-seat-readback', file: 'docs/factory.md', section: '## The kickoff labels step',
    phrase: 'the `human` seat on the epic as a readback',
    retired: 'records the `human` seat on the epic as a readback' },
  { key: 'kickoff-seat-readback-verb', file: 'docs/factory.md', section: '## The kickoff labels step',
    phrase: 'records the `human` seat',
    retired: 'records the `human` seat on the epic as a readback' },
  { key: 'handoff-mention-starts', file: 'docs/factory.md', section: '## The handoff is proved',
    phrase: "the mention of the resolved seat starts that seat's run",
    retired: "the mention of the resolved seat starts that seat's run, or — for the member seat — notifies without starting one" },
  { key: 'handoff-member-notifies', file: 'docs/factory.md', section: '## The handoff is proved',
    phrase: 'notifies without starting one',
    retired: "the mention of the resolved seat starts that seat's run, or — for the member seat — notifies without starting one" },
  { key: 'handoff-member-seat', file: 'docs/factory.md', section: '## The handoff is proved',
    phrase: 'for the member seat',
    retired: "the mention of the resolved seat starts that seat's run, or — for the member seat — notifies without starting one" },
  { key: 'handoff-reads-links', file: 'docs/factory.md', section: '## The handoff is proved',
    phrase: "reads the ticket's linked pull requests",
    retired: 'linked pull requests and moves\nonly when the PR is listed' },
  { key: 'handoff-reads-moves', file: 'docs/factory.md', section: '## The handoff is proved',
    phrase: 'linked pull requests and moves',
    retired: 'linked pull requests and moves only when the PR is listed' },
  { key: 'handoff-link-listed', file: 'docs/factory.md', section: '## The handoff is proved',
    phrase: 'only when the PR is listed',
    retired: 'linked pull requests and moves only when the PR is listed' },
  { key: 'verification-published-like-others', file: 'docs/factory.md', section: '## The verification lane',
    phrase: 'published in the spec run like every other child',
    retired: 'verification child is published in the spec run like every other child' },
  { key: 'verification-after-release', file: 'docs/factory.md', section: '## The verification lane',
    phrase: 'after the release it verifies',
    retired: 'last, in `backlog`, as the epic\'s highest stage, after the release it verifies' },
  { key: 'verification-highest-stage', file: 'docs/factory.md', section: '## The verification lane',
    phrase: "the epic's highest stage",
    retired: 'last, in `backlog`, as the epic\'s highest stage, after the release it verifies' },
  { key: 'verification-in-backlog', file: 'docs/factory.md', section: '## The verification lane',
    phrase: 'last, in `backlog`',
    retired: 'last, in `backlog`, as the epic\'s highest stage, after the release it verifies' },
  { key: 'verification-no-pr', file: 'docs/factory.md', section: '## The verification lane',
    phrase: 'A verification opens no pull request',
    retired: '**The no-pull-request exception.** A verification opens no pull request' },
  { key: 'verification-no-pr-name', file: 'docs/factory.md', section: '## The verification lane',
    phrase: 'The no-pull-request exception',
    retired: '**The no-pull-request exception.** A verification opens no pull request' },
  { key: 'fail-row-returns-author', file: 'docs/factory.md', section: '## The verification lane',
    phrase: 'sends the ticket back to the author',
    retired: 'the `fail` row sends the ticket back to the author of its `delivered` record' },
  { key: 'fail-row-returns-author-row', file: 'docs/factory.md', section: '## The verification lane',
    phrase: 'the `fail` row sends the ticket back',
    retired: 'the `fail` row sends the ticket back to the author of its `delivered` record' },
  { key: 'fail-row-returns-author-record', file: 'docs/factory.md', section: '## The verification lane',
    phrase: 'of its `delivered` record',
    retired: 'the `fail` row sends the ticket back to the author of its `delivered` record' },
  { key: 'human-lane-goal-question', file: 'docs/factory.md', section: '## Who moves what',
    phrase: 'a breach of the goal is a question to answer',
    retired: 'Merge what improves the codebase; a breach of the goal is a question to answer, not a veto.' },
  { key: 'human-lane-merge', file: 'docs/factory.md', section: '## Who moves what',
    phrase: 'Merge what improves the codebase',
    retired: 'Merge what improves the codebase; a breach of the goal is a question to answer, not a veto.' },
  { key: 'smallest-epic', file: 'docs/factory.md',
    phrase: 'A single-ticket breakdown is the smallest epic',
    retired: 'A single-ticket breakdown is the smallest epic — one delivery child, the release and its verification' },
  { key: 'smallest-epic-verification', file: 'docs/factory.md',
    phrase: 'the release and its verification',
    retired: 'A single-ticket breakdown is the smallest epic — one delivery child, the release and its verification' },
  { key: 'smallest-epic-children', file: 'docs/factory.md',
    phrase: 'the smallest epic — one delivery child',
    retired: 'A single-ticket breakdown is the smallest epic — one delivery child, the release and its verification' },
  { key: 'mover-seat-readback', file: 'docs/factory.md', section: '## Who moves what',
    phrase: 'on the epic as a readback',
    retired: "record the one `human` seat — the workspace's approval owner — on the epic as a readback" },
  { key: 'mover-seat-record', file: 'docs/factory.md', section: '## Who moves what',
    phrase: 'record the one `human` seat',
    retired: "record the one `human` seat — the workspace's approval owner — on the epic as a readback" },
  { key: 'mover-seat-owner', file: 'docs/factory.md', section: '## Who moves what',
    phrase: "the workspace's approval owner",
    retired: "record the one `human` seat — the workspace's approval owner — on the epic as a readback" },
  { key: 'human-lane-not-veto', file: 'docs/factory.md', section: '## Who moves what',
    phrase: 'not a veto',
    retired: 'Merge what improves the codebase; a breach of the goal is a question to answer, not a veto.' },
  { key: 'host-act-state-evidence', file: 'docs/factory.md', section: '## The host lane',
    phrase: 'an applied host state plus its evidence',
    retired: "A host ticket's deliverable is an applied host state plus its evidence" },
  { key: 'host-act-deliverable', file: 'docs/factory.md', section: '## The host lane',
    phrase: "A host ticket's deliverable",
    retired: "A host ticket's deliverable is an applied host state plus its evidence" },
  { key: 'host-judges-block', file: 'docs/factory.md', section: '## The host lane',
    phrase: 'never re-runs the act',
    retired: 'judges that block where it was recorded and never re-runs the act' },
  { key: 'host-judges-block-subject', file: 'docs/factory.md', section: '## The host lane',
    phrase: 'judges that block where it was recorded',
    retired: 'judges that block where it was recorded and never re-runs the act' },
  { key: 'host-pass-route', file: 'docs/factory.md', section: '## The host lane',
    phrase: 'takes the no-pull-request row and completes the ticket',
    retired: '`pass` takes the no-pull-request row and completes the ticket at `done`' },
  { key: 'host-pass-route-event', file: 'docs/factory.md', section: '## The host lane',
    phrase: '`pass` takes the no-pull-request row',
    retired: '`pass` takes the no-pull-request row and completes the ticket at `done`' },
  { key: 'host-pass-route-done', file: 'docs/factory.md', section: '## The host lane',
    phrase: 'completes the ticket at `done`',
    retired: '`pass` takes the no-pull-request row and completes the ticket at `done`' },
  { key: 'host-fail-route', file: 'docs/factory.md', section: '## The host lane',
    phrase: 'back to the `general` seat',
    retired: '`fail` takes the return row, back to the `general` seat at `in_progress`' },
  { key: 'host-fail-route-event', file: 'docs/factory.md', section: '## The host lane',
    phrase: '`fail` takes the return row',
    retired: '`fail` takes the return row, back to the `general` seat at `in_progress`' },
  { key: 'host-fail-route-position', file: 'docs/factory.md', section: '## The host lane',
    phrase: 'at `in_progress`, because the act was wrong',
    retired: '`fail` takes the return row, back to the `general` seat at `in_progress`' },
  { key: 'loop-one-container', file: 'docs/factory.md', section: '## The loop epic',
    phrase: 'files its own child epics',
    retired: 'one container in this workflow that files its own child epics' },
  { key: 'loop-one-containers', file: 'docs/factory.md', section: '## The loop epic',
    phrase: 'one container in this workflow',
    retired: 'one container in this workflow that files its own child epics' },
  { key: 'loop-graph-predicate', file: 'docs/factory.md', section: '## The loop epic',
    phrase: 'children include a container',
    retired: 'one container in this workflow that files its own child epics' },
  { key: 'loop-dispatch-repository', file: 'docs/factory.md', section: '## The loop epic',
    phrase: 'one per repository of that project',
    retired: 'child epics, one per repository of that project, and a delivery ticket child is a finding' },
  { key: 'loop-dispatch-leaf-finding', file: 'docs/factory.md', section: '## The loop epic',
    phrase: 'a delivery ticket child is a finding',
    retired: 'child epics, one per repository of that project, and a delivery ticket child is a finding' },

  /* One position sequence for a container: the kickoff claims it, `todo` is transit and never rest. */
  { key: 'planner-container-sequence', file: 'roles/planner.md',
    phrase: "A container's positions are one sequence",
    retired: "A container's positions are one sequence" },
  { key: 'planner-container-positions', file: 'roles/planner.md',
    phrase: '`backlog`, `todo`, `in_progress`, `done` or `cancelled`',
    retired: '`backlog`, `todo`, `in_progress`, `done` or `cancelled`' },
  { key: 'planner-todo-not-resting', file: 'roles/planner.md',
    phrase: '`todo` is never a resting place',
    retired: '`todo` is never a resting place' },
  { key: 'planner-accepted-closing', file: 'roles/planner.md',
    phrase: 'applying only the `accepted` row',
    retired: 'applying only the `accepted` row' },
  { key: 'planner-no-claimed-precedes', file: 'roles/planner.md',
    phrase: 'no `claimed` row precedes it',
    retired: 'no `claimed` row precedes it' },
  { key: 'kickoff-container-sequence', file: 'docs/factory.md', section: '## The kickoff labels step',
    phrase: "A container's positions are one sequence",
    retired: "A container's positions are one sequence" },
  { key: 'kickoff-container-positions', file: 'docs/factory.md', section: '## The kickoff labels step',
    phrase: '`backlog`, `todo`, `in_progress`, `done` or `cancelled`',
    retired: '`backlog`, `todo`, `in_progress`, `done` or `cancelled`' },
  { key: 'kickoff-todo-not-resting', file: 'docs/factory.md', section: '## The kickoff labels step',
    phrase: '`todo` is never a resting place',
    retired: '`todo` is never a resting place' },
  { key: 'verification-epic-accepted', file: 'docs/factory.md', section: '## The verification lane',
    phrase: 'applies the `accepted` row',
    retired: 'applies the `accepted` row' },
  { key: 'verification-epic-no-claimed', file: 'docs/factory.md', section: '## The verification lane',
    phrase: 'no `claimed` row precedes it',
    retired: 'no `claimed` row precedes it' },
  { key: 'epic-container-sequence', file: 'skills/epic/SKILL.md',
    phrase: "A container's positions are one sequence",
    retired: "A container's positions are one sequence" },
  { key: 'epic-container-positions', file: 'skills/epic/SKILL.md',
    phrase: '`backlog`, `todo`, `in_progress`, `done` or `cancelled`',
    retired: '`backlog`, `todo`, `in_progress`, `done` or `cancelled`' },
  { key: 'epic-todo-not-resting', file: 'skills/epic/SKILL.md',
    phrase: '`todo` is never a resting place',
    retired: '`todo` is never a resting place' },
];

export const pin = key => {
  const found = PINS.find(entry => entry.key === key);
  if (!found) throw new Error(`no pin named ${key}`);
  return found.phrase;
};

const textOf = (path, carriers) => carriers[path] ?? read(path);

/** Every pin holds: the phrase is stated in its scope. */
export function pinViolations(pins = PINS, carriers = {}) {
  const violations = [];
  for (const entry of pins) {
    const within = flat(scope(textOf(entry.file, carriers), entry.section));
    if (!within.includes(flat(entry.phrase)))
      violations.push(`${entry.key}: ${entry.file}${entry.section ? ` ${entry.section}` : ''} has no ${entry.phrase}`);
  }
  return violations;
}

/** A word as a rule is read: lowercase, no backticks, no possessive, no edge punctuation. */
const wordOf = token => token.toLowerCase().replace(/`/g, '').replace(/[’']s$/, '')
  .replace(/^[^\p{L}\p{N}]+/u, '').replace(/[^\p{L}\p{N}]+$/u, '');

const wordsOf = text => flat(text).split(/\s+/).map(wordOf).filter(word => /[\p{L}\p{N}]/u.test(word));

/**
 * The words that *join* a rule's items rather than state one. A pin need not name them, and an item
 * made only of them holds no rule. The operatives are deliberately absent: `not`, `no`, `only`,
 * `never`, `one`, `all`, `any`, `each` and `every` are rule content, so a dropped one is reported.
 */
export const JOINING = new Set(('a an the and or of to in at on by for with from into than then when if so ' +
  'there here it its is are be was were been am has have had do does did that which this these those as ' +
  'i we you he she they them your our their his her us me my').split(' '));

/**
 * `retired` is an assertion, not a caption: every content word it names is held by a pin on the same
 * section, so the successor table cannot drop an item the base needle held. Where the needle listed
 * items (`a check or a required section`, `one delivery child`), each one is its own pin. The scan is
 * over the table, so the class closes for every pin rather than the sentence that was caught last —
 * a position or an event (`pass` … `done`, `fail` … `in_progress`) is one instance of it.
 */
export function unheldTokens(pins = PINS) {
  const violations = [];
  const groups = new Map();
  for (const entry of pins) {
    const scopeKey = `${entry.file}\u0000${entry.section ?? ''}`;
    if (!groups.has(scopeKey)) groups.set(scopeKey, []);
    groups.get(scopeKey).push(entry);
  }
  for (const [, siblings] of groups) {
    const held = new Set(siblings.flatMap(sibling => wordsOf(sibling.phrase)));
    for (const entry of siblings) {
      const lost = [...new Set(wordsOf(entry.retired))].filter(word => !held.has(word) && !JOINING.has(word));
      if (lost.length)
        violations.push(`${entry.key}: ${entry.file}${entry.section ? ` ${entry.section}` : ''} names ${lost.map(word => `\`${word}\``).join(', ')} with no pin`);
    }
  }
  return violations;
}

/** The carrier with one pinned rule removed, by its phrase: a mutation that survives a rewording. */
const wrapped = key => new RegExp(pin(key).split(/\s+/).map(escape).join('\\s+'), 'g');
export const without = (text, key) => text.replace(wrapped(key), '');

/** The pinned phrase reworded rather than removed — the mutation a bounded pin must still fail. */
export const substitute = (text, key, replacement) => text.replace(wrapped(key), replacement);

/** The phrase removed — the proof that a pin can fail. */
export function mutated(path, entry) {
  const text = read(path);
  const body = scope(text, entry.section);
  const from = text.indexOf(body);
  const pattern = new RegExp(entry.phrase.split(/\s+/).map(escape).join('\\s+'), 'g');
  const edit = body.replace(pattern, '');
  return from < 0 ? edit : `${text.slice(0, from)}${edit}${text.slice(from + body.length)}`;
}

// What stays exact, and why. A quote stays exact when it is not prose a rule is stated in: a
// heading, the record's first line, a body field line, a command, or an identifier that a reader
// or a recipe matches by name. Each is asserted present in its carrier, so the list cannot rot.
export const EXACT = [
  { file: 'docs/factory.md', quote: '## The seven positions', why: 'a section heading: the guide is navigated by it' },
  { file: 'skills/to-spec/SKILL.md', quote: '## Design: none — single ticket, <n> files', why: 'a template line the author writes verbatim' },
  { file: 'shared/instructions.md', quote: '**event**', why: "the record's first-line marker, rendered from `routes/comment.md`" },
  { file: 'routes/comment.md', quote: '{{record}}', why: 'the template itself, the one authored copy of the record' },
  { file: 'skills/to-tickets/SKILL.md', quote: 'Kind: delivery', why: 'a body field line the writer renders and the reader parses' },
  { file: 'skills/to-tickets/SKILL.md', quote: 'Repo: <owner/name>', why: 'a body field line the writer renders and the reader parses' },
  { file: 'GLOSSARY.md', quote: '**ticket kind**', why: "an entry's anchor: the glossary is read by term" },
  { file: 'GLOSSARY.md', quote: '**release child**', why: "an entry's anchor: the glossary is read by term" },
  { file: 'skills/code-review/SKILL.md', quote: 'multica issue wakeup update <ticket> <wakeup-id> --until-pr conflicts', why: 'a command the seat runs verbatim' },
  { file: 'skills/code-review/SKILL.md', quote: 'gh pr view', why: 'a command the seat runs verbatim' },
  { file: 'shared/instructions.md', quote: 'multica issue pull-requests', why: 'a command the seat runs verbatim' },
  { file: 'shared/instructions.md', quote: '--force-with-lease=<remote-ref>:<expected-sha>', why: 'a flag whose form is the rule' },
];
