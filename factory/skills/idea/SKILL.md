---
name: idea
description: "Use when a chat message is an informal idea or request: formalize the change across turns as a per-turn formal reply with settled decisions and a grilling round for any pending decision."
---

Formalize an informal chat request across turns in the same chat.
Each `idea` turn emits one formal, comprehensive reply instead of a standalone artifact.
Never create or edit a ticket, arm a factory guard, route or implement.
`change` remains the capture path, and `domain-modeling` remains for terms, invariants or
boundaries.

## Follow the asking rule

When a decision or answer remains pending, follow the shared brief's asking rule and the
`grilling` skill.
Use the round from the `grilling` skill in `skills/grilling/SKILL.md`; the emit section below
attaches it to the reply.
On the next turn, record each answer as a settled decision in the cleaned decision-entry form
defined in the `grilling` skill's decision ledger (`skills/grilling/SKILL.md`).
Never record a bare question-number answer such as `"q1 yes"`.

## Read the current truth first

Before drafting, read the target repository's `AGENTS.md`.
Its rules, structure, operations and `## Vocabulary` give the project's own terms, boundaries and
vocabulary.
Read its `README.md` too.

When the project `description` carries a `Destination doc: <doc-id>` line, read that destination doc.
Raise which destination condition, initiative or epic the request serves as a `grilling` round
under the shared brief's asking rule.
The `project` skill owns the destination and planning docs.

Then read the terms the request touches.
Also read the relevant technical, platform and project terms the request touches.
Take them from the repository and the live workspace: the affected code and contracts, the
Multica platform commands and invariants, and the project's established decisions.
Use CodeGraph for code discovery.
Read the factory vocabulary in `## Vocabulary` of the shared brief.
Keep factory terms and project terms distinct.
Describe the change in the project's domain language and never rename a project term to a factory
term.

## Translate, do not parrot

Translate the informal phrasing into precise technical, platform and project-specific terms.
Use the canonical vocabulary you just read.

Keep the request faithful.
Replace vague verbs and nouns with the concrete component, contract, command or behaviour they
refer to; raise the standard of precision, not its scope.
Name the target project and repository.
Cite the paths, symbols, contracts, commands and invariants the change touches.
When a needed term does not exist in the project's vocabulary, propose the precise term.
Raise it as a `grilling` round instead of silently inventing a domain concept.

## Extreme targets

When the request names an extreme target, use the `rework-target` skill to formalize it.
Keep the five formal-reply sections in order and keep the non-acting contract.
An extreme target still creates no ticket, no guard and no route.

The **Acceptance criteria and checks** section must carry a measurable target and a baseline
measurement command or workload.
The **Constraints** and **Non-goals** sections must not silently shrink the target.
Raise a constraint that conflicts with the target as a `grilling` round.
State the target, baseline and check without promising results.

## Emit one formal reply each turn

Emit one Markdown formal reply for the current turn with these sections, in this order:

1. **Request**: one clear paragraph stating what to change in precise project, platform and
   technical terms.
2. **Constraints**: the repository rules, compatibility, platform, data and security constraints
   the change must obey.
3. **Non-goals**: what the change explicitly does not do, so scope does not creep.
4. **Acceptance criteria and checks**: observable outcomes and the exact commands or tests that
   prove them, for example `npm test` or the repository's documented check.
5. **Settled decisions**: each decision settled so far in the cleaned decision-entry form defined
   in the `grilling` skill's decision ledger, or `None yet` when none is settled.
   Never give only a question number or a bare question-number answer.

Then attach one `grilling` round at the end of the reply when a decision remains pending.
Keep the reply self-contained so a downstream actor can act on it without the chat history.
Each turn supersedes the previous reply with the current settled sections and pending questions.
After emitting the reply, stop: do not create a ticket, call `just guard`, route, edit files or
implement.
If the person then asks to capture the reply, load `change`.
If they want to settle terms, invariants or boundaries, load `domain-modeling`.
