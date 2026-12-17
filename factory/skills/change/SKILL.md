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

A change: create one ticket on the project whose repository is the target. Title it from the
intent; start the body with `## Request` as one clear paragraph. Do not set a fields block, do
not cut a branch and do not implement. Move the ticket to `triage` — that column's actor owns
the fields, the branch and the lane decision.

A request that belongs to an existing ticket — a follow-up, a fix found in it, or a piece split
out of it — is a linked child, not a standalone root: create it with `--parent <existing-ticket-id>`
(add `--blocked-by <existing-ticket-id>` when it must wait for that ticket) and arm the wakeup on
the existing ticket with `multica issue wakeup create <existing-ticket-id> --until-children-done
--instruction "<what to do with the result>"` so its assignee reacts when the child finishes.

If the request touches several repositories or is not clearly a single change, ask the person
in chat before creating anything.
