---
name: change
description: "Use when a chat message asks for a change to a repository: build the context with the matching skills, capture it as one ticket and move it to triage."
---

Decide first whether the message asks for a change or only for an answer. A question: answer
it and create nothing.

If the change is still forming, stay in chat and use the matching skill to build the context with
the person before creating the ticket: `grilling` to settle open decisions, `domain-modeling` for
terms, invariants or boundaries, `codebase-design` or `prototype` for a design question,
`research` for facts the chat cannot answer. Carry the settled context into `## Request`.

A change: create one ticket on the project whose repository is the target with
`multica issue create ... --pr-auto-complete off` so a merged linked PR never moves the ticket.
Title it from the intent; start the body with `## Request` as one clear paragraph. Do not set a fields block, do
not cut a branch and do not implement. Before moving it to `triage`, arm the ticket's persistent
continuous failure guard with `just guard <ticket-id>` — it writes the shared brief's canonical
`[factory-guard]` instruction into a continuous `task.failed,task.cancelled` event wakeup
targeting the `triage` actor — so a failed initial `triage` run retries instead of sitting
failed. Then
move the ticket to `triage` — that column's actor owns the fields, the branch, the lane and the
route from there, and ensures the guard exists and reuses it rather than adding a second one.
Arming the guard at capture is a workflow-mandated mutation on an active ticket, authorized
without a separate confirmation.

A request that belongs to an existing ticket — a follow-up, a fix found in it, or a piece split
out of it — is a linked child, not a standalone root: follow the shared brief's
integration-parent rule and the `epic` skill, create it with `--parent <existing-ticket-id>` (not
`--blocked-by` for its integration parent) and link the child in the existing ticket. Create a
child only after the parent's integration branch has been cut and pushed by `triage`; if the
parent has not reached `triage` yet, leave the parent to complete triage first. While the parent
waits on the child, move it with `just route <existing-ticket-id> blocked` and name the child in
its `## Blocked` block with `return: implement`; then run `just wake <existing-ticket-id>` so the
wakeup reconciler derives the persistent `children-done` watcher from the live `--parent` child link and its
assignee reacts when the child finishes.

If the request touches several repositories or is not clearly a single change, ask the person
in chat before creating anything.
