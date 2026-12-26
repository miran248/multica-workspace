---
name: project
description: "Use when a human asks in chat to define or update a project's desired state: work backwards from a destination doc in Multica workspace docs through an optional domain map, initiatives, epics and change tickets, keeping low-fidelity aims in docs and high-fidelity work in the Change flow."
---

# Project desired state

Use this skill when a human asks in chat to define or update a project's desired state.
This skill is the one home for the destination-doc method.
The hierarchy and vocabulary live once in `factory/agents/_shared.md` `## Vocabulary`.

## Hierarchy and fidelity boundary

The hierarchy runs from destination through an optional domain map to initiatives, epics and change
tickets.
An optional domain map groups the destination into domains only when the project is large enough to
need one.
The fidelity boundary keeps low-fidelity aims in Multica workspace docs and high-fidelity work in the
existing Change flow.
Docs hold end state, constraints, non-goals, open decisions and checkpoints, not implementation detail.
Change tickets keep `## Request`, `## Plan`, `## Non-goals`, exact-head check evidence, `review`,
`verify` and `merge`.

## Where the docs live

Destination and planning docs live in one workspace doc folder named `Project destinations`.
Title the destination doc `Project destination: <project title>`.
Title each initiative doc `Initiative: <title>`.
Title a split epic doc `Epic: <title>`.
Write the destination doc reference into the project `description` with `multica project update`, so
any actor can find it from the project record.
Docs are not bound to projects natively.

Use the `multica doc` commands for the living docs: `doc search`, `doc list`, `doc create`,
`doc edit`, `doc get` and `doc folder`.
Revise a doc in place with `doc edit`; history stays in doc history.

Keep one destination doc per project.
The initiative doc holds the outcome, constraints and epic list.
Epic detail grows in place inside that initiative doc and splits into a separate `Epic: <title>` doc
only when it outgrows one section.
Create initiative or epic docs lazily when a human commits to that initiative or epic.
Do not write the whole decomposition upfront.

## Destination doc contents

Write these sections in the destination doc:

- End state as observable conditions.
- Anti-goals that name what the destination refuses.
- Invariants and measurable bars.
- Optional domains when a domain map helps.
- Checkpoints, each with an observable condition and verification.
- The current target condition and the gap to it.
- A deferral and known-shortcuts list.

A checkpoint states the observable condition that marks it reached and how verification proves it.
Closing an epic's tickets does not prove the checkpoint is reached.
Verify the checkpoint with evidence at epic or initiative close.
Ticket closure is not checkpoint completion.

## Initiative and epic doc contents

Write these sections for an initiative or an epic:

- Problem.
- Outcome and checkpoint link.
- Scope.
- Non-goals.
- Constraints.
- Open decisions.
- Domains and repositories.
- Intended epics or tickets.

## Aims and changes

Aims are human-owned.
Factory runs read and cite the destination, initiative and epic docs; they do not rewrite aims.
Revise a doc in place when the human decides a change; history stays in doc history.
When aims move, the human decision is recorded in the doc and applied to affected active tickets
through the existing active-ticket rule.

A shortcut that defers proper work must record the deferred item and its trigger, or it is not
allowed.
Keep the deferral and known-shortcuts list current.
`review` checks any destination invariant cited by a ticket and reports an unrecorded deferral as a
finding, pointing at the destination doc.

## Work backwards to tickets

Start at the destination, read the current target condition and gap, and pick the next checkpoint.
Create or refine the initiative and epic docs for that checkpoint, then capture change tickets only
when the human commits to the epic.
Ticket capture stays under the `change` skill rules: `multica issue create ... --pr-auto-complete off`,
a body starting with `## Request`, `just guard <ticket-id>` before the first `triage` run, then move
to `triage`.
This skill captures tickets only for the epic the human commits to, and leaves fields and the branch
to `triage`.
A multi-repo epic lists one change ticket per repository.
A single-repo epic may use an integration parent under the `integration-parent` skill.
