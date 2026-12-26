---
name: audit-context
description: "Use to audit a repository's agent-facing text and replace mechanically enforceable rules with executable checks: inventory every artifact, classify each normative claim, convert with red/green evidence, then run a removal probe for every retained rule."
---

# Audit context

Use this skill when the request audits a repository's agent-facing text.
The method removes prose that repeats what code, types or checks already enforce.
It runs in four ordered phases: inventory, classify, convert with red/green evidence, then run a removal probe for every retained normative rule.
A read-only actor stops after inventory and classification and reports the gaps.

It builds on the shared brief's guardrails and check evidence rule, the one-home rule enforced by `tests/consistency.test.js`, and the shared brief's current-state and repository-knowledge rules.
Point at those rules instead of restating them.

## Inventory

List every agent-facing artifact the repository actually reads.
Cover `AGENTS.md`, `README.md`, briefs, columns, skills and companion files, the sweep and sync prompts, human-facing script prose, and migration and release notes.
Exclude tools the repository does not use, such as `CLAUDE.md`, cursor rules and editor rules, unless the request includes them.
Record each artifact path and purpose in the ticket body, or the chat reply when no ticket exists.

## Classify

Classify each normative claim into one of three classes:

- **mechanically enforceable**: a type, compiler check, lint rule, test, schema, codemod or deleted legacy path can enforce the claim.
- **navigational current truth**: the claim tells a reader where current state, structure or operations live, so navigational current-truth claims stay single-homed with pointers.
- **duplicated, stale or redundant**: another home already carries the claim, it no longer matches current truth or no reader needs it, so delete duplicated, stale or redundant claims or collapse them to a pointer.

## Convert with red/green evidence

Convert each mechanically enforceable claim into the enforcing artifact the Classify section names.
Show red/green evidence under the shared brief's guardrails and check evidence rule.
Delete the prose claim and point at the enforcing check where a pointer helps navigation.
Use the target repository's existing check harness; name any new linter or dependency in the plan with its justification.
Handle the other two classes as the Classify section states.

## Removal probe

Run a removal probe for every retained normative rule.

On a temporary branch or worktree, remove or disable the rule, then run the existing checks and the agent run the rule serves.
Record the command and outcome for each rule.
Use the repository's check command, such as `npm test` where the repository uses it.

If an existing check or agent run fails without the rule, the failure is mechanical: convert the rule to a guardrail under the shared brief's guardrails and check evidence rule.
If nothing fails without the rule, delete it.
Keep unenforceable safety, human-lane and host-boundary boundaries as retained exceptions with the reason recorded.
Put the per-rule evidence table in the ticket body, or the chat reply when no ticket exists.

Record a limitation for a rule only a full agent run can test, and make no claims of measured agent-behaviour savings.
Do not commit a probe harness or a permanent audit report.
