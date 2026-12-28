---
name: change
description: "Use when a chat message asks for a change to a repository: build the context with the matching skills, capture it as one ticket and move it to triage."
---

Decide first whether the message asks for a change or only for an answer.
A question gets an answer, and you create nothing.

## Build the context in chat

If the change is still forming, stay in chat and use the matching skill to build the context with
the person before creating the ticket.
A still-informal request uses the `idea` skill for its per-turn formal reply, with its method in
`factory/skills/idea/SKILL.md`.
`grilling` settles pending decisions under the shared brief's asking rule, and `domain-modeling`
settles terms, invariants or boundaries.
`codebase-design` or `prototype` covers a design question, and `research` finds facts the chat
cannot answer.
Carry the settled context into the ticket body under the shared brief's ticket-body templates,
writing the settled decisions in the cleaned decision-entry form defined in the `grilling` skill's
decision ledger straight into the ticket body's `## Decisions` block without rewriting them.
When the project `description` carries a `Destination doc: <doc-id>` line, read that destination doc
and raise which destination condition, initiative or epic the request serves as a `grilling` round
under the shared brief's asking rule.
The `project` skill owns the destination and planning docs.

## Capture the ticket

Create one ticket on the project whose repository is the target.
Use `multica issue create ... --pr-auto-complete off` so a merged linked PR never moves the ticket.
Title it from the intent. Normalize the idea reply or chat context into the shared brief's
ticket-body templates instead of copying its raw sections: `## Request` is one clear paragraph, and
write the settled decisions in the cleaned decision-entry form defined in the `grilling` skill's
decision ledger straight into the ticket body's `## Decisions` block without rewriting them, never
a raw `## Settled decisions` list.
Do not set a fields block, cut a branch or implement.

Before moving it to `triage`, arm the ticket's persistent continuous failure guard with
`just guard <ticket-id>`.
It writes the shared brief's canonical `[factory-guard]` instruction into a continuous
`task.failed,task.cancelled` event wakeup targeting the `triage` actor.
Then a failed initial `triage` run retries instead of sitting failed.
Arming the guard at capture is a workflow-mandated mutation on an active ticket, authorized without
a separate confirmation.
Move the ticket to `triage`.
That column's actor owns the fields, the branch, the lane and the route from there.
It ensures the guard exists and reuses it rather than adding a second one.

A request that belongs to an existing ticket is a linked child, not a standalone root.
That covers a follow-up, a fix found in it, or a piece split out of it.

Follow the shared brief's integration-parent rule and the `integration-parent` skill.
Create it with `--parent <existing-ticket-id>`, not `--blocked-by` for its integration parent.
Link the child in the existing ticket.


Create a child only after the parent's integration branch has been cut and pushed by `triage`.
If the parent has not reached `triage` yet, leave the parent to complete triage first.
While the parent waits on the child, leave it in its current column and assignee.
Name the child in its `## Blocked` wait marker with no `return:` line and no route.
Follow the shared brief's child and dependency wakeup rule for the native sub-issue wakeup,
integration readback, wait-marker cleanup and in-place resume.
`just wake <existing-ticket-id>` and `just route` delete any legacy `children-done` or `issue-done:*`
watcher rows; no factory relation wakeup rule is created.

If the request touches several repositories or is not clearly a single change, raise that choice
as a `grilling` round under the shared brief's asking rule before creating anything.
