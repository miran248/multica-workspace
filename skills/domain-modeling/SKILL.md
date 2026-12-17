---
name: domain-modeling
description: "Resolve domain terminology or conceptual interface boundaries when terms, invariants or relationships need a decision."
metadata:
  version: 0.1.0-pilot.1
---

Read the target repository's `AGENTS.md` — its `## Vocabulary` section and its rules — plus any
context map or notes the project keeps. The change factory's own vocabulary (the `## Vocabulary`
table in the shared brief, the base of every actor's instructions) is not the target project's
domain model: do not treat factory terms as project terms and do not rename them from a ticket.
Compare proposed terms and relationships with actual behavior and accepted decisions. Use concrete
edge cases to reveal ambiguous ownership, identity, lifecycle, or invariants.

Propose precise canonical terms and interface responsibilities; explain meaningful alternatives with
evidence. Ask only unresolved consequential choices. Record settled domain meanings in the target
repository's `AGENTS.md` `## Vocabulary` section — create the section (and `AGENTS.md` if the repo
has none yet) when a term is settled — and update it in the same change when a term changes,
keeping implementation detail in design notes. When a durable architectural choice would otherwise
be surprising or costly to reverse, record it in the target repository's established decisions
record (the `AGENTS.md` rules or its docs). Use the project's vocabulary rather than imposing a new
universal naming scheme. Finish with a coherent model, tested examples, and explicit unresolved
decisions.
