---
name: audit-context
description: "Use to audit a repository's agent-facing text and replace mechanically enforceable rules with executable checks: inventory every artifact, run a conflict pass over overlapping claims, classify each normative claim, convert with red/green evidence, then run a removal probe for every retained rule."
---

# Audit context

Use this skill when the request audits a repository's agent-facing text.
The method removes prose that code, types or checks already enforce.
It runs in five ordered phases: inventory, conflict pass, classify, convert with red/green evidence, then run a removal probe for every retained normative rule.
A read-only actor stops after inventory, conflict pass and classification and reports the gaps.

It builds on the shared brief's guardrails and check evidence rule, the shared brief's `## Rule precedence` order, the one-home rule enforced by `tests/consistency.test.js`, and the shared brief's current-state and repository-knowledge rules.
Point at those rules instead of restating them.

## Inventory

List every agent-facing artifact the repository actually reads.
Cover `AGENTS.md`, `README.md`, briefs, columns, skills and companion files, the sync prompt, human-facing script prose, and migration and release notes.
When the audit targets another repository, inventory that repository's own agent-facing artifacts, such as its `AGENTS.md`, `README.md`, docs, prompts, skills and scripts, not the factory's briefs, columns and sync prompt.
Exclude tools the repository does not use, such as `CLAUDE.md`, cursor rules and editor rules, unless the request includes them.
Record each artifact path and purpose in the ticket body, or the chat reply when no ticket exists.

## Conflict pass

After inventory, compare claims that cover the same rule, behaviour or case across artifacts.
A conflict is two normative claims that cannot both be obeyed or give opposite instructions for the same case.
Resolve each conflict by the shared brief's `## Rule precedence` order.
When precedence does not settle the conflict, or the choice needs a human decision, ask the human under the shared brief's asking rule or waiting rule, and record the decision in the ticket body or chat reply.
Retire the losing claim by deleting or rewriting it.
Add a consistency check in the repository's existing check harness that fails if the retired claim returns.

## Classify

Classify each normative claim into one of the classes below:

- **mechanically enforceable**: a type, compiler check, lint rule, test, schema, codemod or deleted legacy path can enforce the claim.
- **navigational current truth**: the claim tells a reader where current state, structure or operations live, so navigational current-truth claims stay single-homed with pointers.
- **duplicated or redundant**: another home already carries the claim, so delete duplicated or redundant claims or collapse them to a pointer.
- **stale**: the claim no longer matches current truth, so update it to current truth or delete it.
- **conflicting**: the claim matches the conflict definition in the Conflict pass; a claim found conflicting during Classify routes back to the Conflict pass.
- **ambiguous or underspecified**: the claim has more than one reasonable reading or lacks the condition, subject or scope a reader needs to obey it; rewrite it into one clear claim or record the missing decision.
- **judgment-only runtime-bound**: the claim depends on runtime judgment or live context that no check can prove, so keep it as a recorded exception with the reason recorded.
- **dangling or orphaned reference**: the claim points at a missing, renamed or unreachable artifact, rule or path; repair the pointer or delete the claim.
- **misplaced home**: the claim lives where a reader of that rule does not look or belongs to another artifact; move it to its single home and point at that home.
- **retained machine contract**: a machine-consumed string covered by the machine-string rule in `AGENTS.md`'s `## Plain language` section; keep it byte-identical.

## Convert with red/green evidence

Convert each mechanically enforceable claim into the enforcing artifact the Classify section names.
Show red/green evidence under the shared brief's guardrails and check evidence rule.
Delete the prose claim and point at the enforcing check where a pointer helps navigation.
Use the target repository's existing check harness; name any new linter or dependency in the plan with its justification.
Handle every other class as the Classify section and Conflict pass state.

## Removal probe

Run a removal probe for every retained normative rule.

On a temporary branch or worktree, remove or disable the rule, then run the existing checks and the agent run the rule serves.
Record the command and outcome for each rule.
Use the repository's check command, such as `npm test` where the repository uses it.

If an existing check or agent run fails without the rule, the failure is mechanical: convert the rule to a guardrail under the shared brief's guardrails and check evidence rule.
If nothing fails without the rule, delete it.
Keep judgment-only runtime-bound claims, unenforceable safety, human-lane and host-boundary boundaries, and retained machine contracts as recorded exceptions with the reason recorded.

Put the per-rule evidence table in the ticket body, or the chat reply when no ticket exists.
The audit evidence table classifies every retained normative rule, not a representative subset.
Each row carries a rule id, its class, and either the probe command and outcome or the recorded exception reason.

Record a limitation for a rule only a full agent run can test, and make no claims of measured agent-behaviour savings.
Do not commit a probe harness or a permanent audit report.
