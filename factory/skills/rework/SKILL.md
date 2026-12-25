---
name: rework
description: "Use for an illegal state combination from an implicit state machine, a duplicated or patched-over design, or a reinvention of code in the codebase or a dependency. Prove the problem first, then replace the old design instead of patching it."
---

Use this skill for three triggers: implicit state machines, duplicated or patched-over design, and
reinvention.
Every trigger establishes evidence before editing.
Replace the old design instead of patching it.

## One shared loop

Use one loop for every trigger:

1. Establish the evidence first.
2. Make the trigger's change: collapse the flags, replace the old design, or delete the custom copy
   or record why it stays in the ticket body or PR body.
3. Run the checks before and after the change, and keep the proof as a guardrail.

## Triggers

### Implicit state machines

A group of flags or fields encodes states implicitly, so some combinations are illegal.
Identify the machine and enumerate its legal and forbidden states.
For each claimed bad state, prove it is reachable with an executable check before editing.
Collapse the flags into one explicit state type so illegal combinations do not type-check.
Keep the proof as a guardrail test.

### Duplication or patched-over design

Search the codebase with CodeGraph and the declared dependencies before writing new code.
Treat the first working implementation as a prototype.
Replace it with the elegant solution using what the prototype taught you.
Run the checks green before and after the simplification.

### Reinvention

Locate the existing implementation and its call sites in the codebase or a declared dependency.
Delete the custom copy, or record why it stays in the ticket body or PR body.

## Evidence first

Every trigger establishes its evidence before editing:

- A reachable forbidden state gets a failing executable check.
- A simplification shows checks green before and after.
- A reinvention locates the existing implementation and its call sites.
