---
name: change
description: "Use when a chat message asks for a change to a repository: capture it as one ticket and move it to triage."
---

Decide first whether the message asks for a change or only for an answer. A question: answer
it and create nothing.

A change: create one ticket on the project whose repository is the target. Title it from the
intent; start the body with `## Request` as one clear paragraph. Do not set a fields block, do
not cut a branch and do not implement. Move the ticket to `triage` — that column's actor owns
the fields, the branch and the lane decision.

If the request touches several repositories or is not clearly a single change, ask the person
in chat before creating anything.
