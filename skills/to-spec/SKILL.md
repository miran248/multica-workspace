---
name: to-spec
description: "Turn the current conversation into a spec: no interview, just synthesis of what you've already discussed."
---

This skill takes the current conversation context and codebase understanding and produces a spec. Do NOT interview the user; just synthesize what you already know.

The spec is a Git document; Multica owns the tickets, approval records and published graph.

## Process

1. Explore the repo to understand the current state of the codebase, if you haven't already. Use the project's domain glossary vocabulary throughout the spec, and respect any ADRs in the area you're touching.

2. Sketch out the seams at which you're going to test the feature. Existing seams should be preferred to new ones. Use the highest seam possible. If new seams are needed, propose them at the highest point you can. The fewer seams across the codebase, the better - the ideal number is one.

Check with the user that these seams match their expectations.

3. Record the integration branch, write the spec to `docs/specs/<change>.md`, and open the spec pull request. The spec page is the `spec-page` free-prose surface declared in `routes/surfaces.json`: the guide's `## Agent message surfaces` section states the boundary — no template and no field list, only the author's judgement — and the spec still carries its `## Non-goals` and `## Design` sections (a single-ticket slice states that its design is none) and a proposed breakdown naming the tickets and their stages. Every spec records `integration: <epic-key>` in the spec, forks that integration branch from `main` at the spec sha before the PR exists — a branch needs a commit — and targets its approval PR at `<epic-key>`, never `main`. A single-ticket breakdown publishes the smallest epic `to-tickets` defines. The review and merge of that PR is the approval of the spec and the breakdown; the skill publishes nothing itself, and no tracker issue holds the spec. A Factory spec child publishes the children with `to-tickets` in the spec run, before the PR leaves the spec position; otherwise hand the spec to `to-tickets` once the plan is agreed. Every published ticket is rendered from `routes/issue.md` (`just file`, `just epic`) and records no ticket state of its own.

A change to the spec while its pull request is unmerged is an added commit on the same head. A change the delivery finds after that iteration's merge is the next iteration's spec — a new spec child and its own pull request, merged before its tickets open; an implementation defect found at candidate verification reworks the candidate in the same iteration with no spec child, and only a requirement gap opens that next iteration's spec. A later requirement joins the epic as the next iteration's spec (`docs/specs/one-container-one-method-one-gate.md` D4), whose set `to-tickets` publishes verification first and release last. One open spec pull request per epic holds, and each iteration has its own; nothing edits an approved set, the epic body's iterations ledger carries each iteration's verdict, and every event that acts on a ticket is a row in `routes/table.json` (ADR-0054, amended in place; the 0.15.1 alignment is ADR-0057).
