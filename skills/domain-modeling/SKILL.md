---
name: domain-modeling
description: "Resolve domain terminology or conceptual interface boundaries when terms, invariants or relationships need a decision."
metadata:
  version: 0.1.0-pilot.1
---

## Gather context

Read the target repository's `AGENTS.md`, including its `## Vocabulary` section and its rules.
Read any context map or notes the project keeps.
The change factory's own vocabulary is not the target project's domain model.
It is the `## Vocabulary` table in the shared brief, the base of every actor's instructions.
Do not treat factory terms as project terms and do not rename them from a ticket.
Compare proposed terms and relationships with actual behavior and accepted decisions.
Use concrete edge cases to reveal ambiguous ownership, identity, lifecycle or invariants.

## Record the model

Propose precise canonical terms and interface responsibilities.
Explain meaningful alternatives with evidence, and ask only unresolved consequential choices.

Then record the settled terms.
Record settled domain meanings in the target repository's `AGENTS.md` `## Vocabulary` section.
Create the section, and `AGENTS.md` if the repo has none, when a term is settled.

Update it in the same change when a term changes.
Keep implementation detail in design notes.
When a durable architectural choice would otherwise be surprising or costly to reverse, record it in
the target repository's established decisions record.
That record is the `AGENTS.md` rules or its docs.
Use the project's vocabulary rather than imposing a new universal naming scheme.
Finish with a coherent model, tested examples and explicit unresolved decisions.
