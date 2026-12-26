---
name: project
description: "Use when a human asks in chat to define or update a project's desired state: work backwards from a destination doc in Multica workspace docs through an optional domain map, initiatives, epics and change tickets, keeping low-fidelity desired state in docs and high-fidelity work in the Change flow."
---

# Project desired state

Use this skill when a human asks in chat to define or update a project's desired state.
This skill is the one home for the destination-doc method.
The hierarchy and vocabulary live once in `factory/agents/_shared.md` `## Vocabulary`.

## Ordered procedure

Do these steps in order:

1. **Locate the project and destination doc.** Run `multica project list --output json` to find the
   project, then read it with `multica project get <project-id>` and inspect its `description`. When
   the description carries the `Destination doc: <doc-id>` line, read the doc with
   `multica doc get <doc-id>`. Otherwise search with
   `multica doc search "Project destination: <project title>"` and `multica doc list --output json`.
2. **Prepare the folder.** Find the `Project destinations` folder with
   `multica doc folder list --output json`. Create it workspace-visible with
   `multica doc folder create --title "Project destinations" --visibility workspace` only when it is
   absent.
3. **Create or file the destination doc.** When no destination doc exists, create it workspace-visible
   in the folder with
   `multica doc create --title "Project destination: <project title>" --folder <folder-id> --visibility workspace --content-file <path>`.
   When one exists at the top level and is workspace-visible, file it with
   `multica doc move <doc-id> --folder <folder-id>`.
   An existing private doc needs a workspace-visibility change: the
   `multica doc move <doc-id> --folder <folder-id> --visibility workspace` scope change is human-only,
   so never run it as the agent. Ask the human to run that exact command and paste back the output.
   Write a `## Human request` block for the human lane and route with
   `just route <ticket> human-request` when invoked from a ticket column. Wait for workspace
   visibility before writing the project pointer. Agree the content with the human, then revise it in
   place with `multica doc edit <doc-id> --old <text> --new <text>`.
4. **Write the project pointer.** Write the `Destination doc: <doc-id>` line into the project
   `description` with `multica project update <project-id> --description "<description with the
   pointer line>"`, reusing the `<project-id>` from step 1 and preserving the rest of the description.
5. **Elaborate one level at a time.** Read the current target condition and gap in the destination
   doc, pick the next checkpoint, and create or refine the matching `Initiative: <title>` or
   `Epic: <title>` doc in the same folder, following the lazy creation rule in Where the docs live.
6. **Capture tickets on commit.** When the human commits to the epic, load the `change` skill and
   capture tickets under its rules. This skill captures tickets only for the epic the human commits
   to, and leaves fields and the branch to `triage`.

Read a living doc's history with `multica doc history <doc-id>`.
Restore an earlier version with `multica doc restore <doc-id> --version <n> --base-revision <revision>`
when the human asks.
History stays in doc history.

## Hierarchy and fidelity boundary

The hierarchy runs from destination through an optional domain map to initiatives, epics and change
tickets.
An optional domain map groups the destination into domains only when the project is large enough to
need one.
The fidelity boundary keeps low-fidelity desired state in Multica workspace docs and high-fidelity
work in the existing Change flow.
Docs hold end state, constraints, non-goals, open decisions and checkpoints, not implementation detail.
Change tickets keep `## Request`, `## Plan`, `## Non-goals`, exact-head check evidence, `review`,
`verify` and `merge`.

## Where the docs live

Destination and planning docs live in one workspace doc folder named `Project destinations`.
Title the destination doc `Project destination: <project title>`.
Title each initiative doc `Initiative: <title>`.
Title a split epic doc `Epic: <title>`.
Write the destination doc reference into the project `description` as one labelled line,
`Destination doc: <doc-id>`, using the doc id from `multica doc create` or `multica doc list` and the
`multica project update` command in the ordered procedure.
Keep the destination folder and doc workspace-visible so every bound actor can read them.
Any actor reads that line from the project `description` to find the destination doc.
Docs are not bound to projects natively.

Use the `multica doc` commands for living docs: `doc search`, `doc list`, `doc create`, `doc edit`,
`doc get`, `doc move`, `doc history`, `doc restore` and `doc folder` (`doc folder list` and
`doc folder create`).
The ordered procedure gives the exact create, folder, move, edit and restore commands.
Revise docs in place with `doc edit`; history stays in `doc history`.

Keep at most one destination doc per project.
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

## Human ownership and changes

The desired state and the destination, initiative and epic docs are human-owned.
Factory runs read and cite the destination, initiative and epic docs; they do not rewrite them.
Revise a doc in place when the human decides a change; history stays in doc history.
When the desired state moves, the human decision is recorded in the doc and applied to affected
active tickets through the existing active-ticket rule.

A shortcut that defers proper work must record the deferred item and its trigger, or it is not
allowed.
Keep the deferral and known-shortcuts list current.

## Work backwards to tickets

Start at the destination, read the current target condition and gap, and pick the next checkpoint.
Create or refine the initiative and epic docs for that checkpoint, then capture change tickets only
when the human commits to the epic.
Ticket capture stays under the `change` skill rules; load the `change` skill for capture and its
guard.
This skill captures tickets only for the epic the human commits to, and leaves fields and the branch
to `triage`.
A multi-repo epic lists one change ticket per repository.
A single-repo epic may use an integration parent under the `integration-parent` skill.
