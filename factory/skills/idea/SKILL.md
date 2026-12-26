---
name: idea
description: "Use when a chat message is an informal idea or request: formalize it into a precise prompt with the project's terminology, constraints, non-goals, acceptance checks and open ambiguities, and emit only that prompt."
---

Turn an informal chat request into a formal prompt.
Emit the prompt only: never create or edit a ticket, arm a factory guard, route or implement.
`change` remains the capture path, and `grilling` or `domain-modeling` remain for unresolved
decisions.

## Read the current truth first

Before drafting, read the target repository's `AGENTS.md`.
Its rules, structure, operations and `## Vocabulary` give the project's own terms, boundaries and
vocabulary.
Read its `README.md` too.

When the project `description` carries a `Destination doc: <doc-id>` line, read that destination doc
and ask which destination condition, initiative or epic the request serves.
The `project` skill owns the destination and planning docs.

Then read the terms the request touches.
Also read the relevant technical, platform and project terms the request touches.
Take them from the repository and the live workspace: the affected code and contracts, the Multica
platform commands and invariants, and the project's established decisions.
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
refer to.
Keep the request faithful: raise the standard of precision, not its scope.
Name the target project and repository.
Cite the paths, symbols, contracts, commands and invariants the change touches.
When a needed term does not exist in the project's vocabulary, propose the precise term.
Record it as an open decision instead of silently inventing a domain concept.

## Extreme targets

When the request names an extreme target, use the `rework-target` skill to formalize it.
Keep the five prompt sections in order and keep the prompt-only contract.
An extreme target still creates no ticket, no guard and no route.

The **Acceptance criteria and checks** section must carry a measurable target and a baseline
measurement command or workload.
The **Constraints** and **Non-goals** sections must not silently shrink the target.
Name a constraint that conflicts with the target as an open decision.
State the target, baseline and check without promising results.

## Emit one prompt

Emit a single Markdown prompt with these sections, in this order:

1. **Request**: one clear paragraph stating what to change in precise project, platform and
   technical terms.
2. **Constraints**: the repository rules, compatibility, platform, data and security constraints
   the change must obey.
3. **Non-goals**: what the change explicitly does not do, so scope does not creep.
4. **Acceptance criteria and checks**: observable outcomes and the exact commands or tests that
   prove them, for example `npm test` or the repository's documented check.
5. **Open decisions and ambiguities**: each unresolved decision with its options, a recommendation,
   and whether it needs `grilling` or `domain-modeling`.

Keep the prompt self-contained so a downstream actor can act on it without the chat history.
Do not include this procedure, a preamble or a ticket body header.
After emitting the prompt, stop: do not create a ticket, call `just guard`, route, edit files or
implement.
If the person then asks to capture the prompt, load `change`.
If they want to settle an open decision first, load `grilling` or `domain-modeling`.
