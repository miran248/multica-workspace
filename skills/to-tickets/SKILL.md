---
name: to-tickets
description: Break a plan, spec, or the current conversation into a set of tracer-bullet tickets, each declaring its stage, and publish them as backlog child issues in the Factory spec run, before the spec pull request leaves the spec column.
---

# To Tickets

Break a plan, spec, or conversation into a set of **tickets**: tracer-bullet vertical slices, each declaring its **stage** in the slice.

The issue tracker and triage label vocabulary come from the workspace agent contract; work lives in Multica.

## Process

### 1. Gather context

Work from whatever is already in the conversation context. If the user passes a reference (a spec path, an issue number or URL) as an argument, fetch it and read its full body and comments.

### 2. Explore the codebase (optional)

If you have not already explored the codebase, do so to understand the current state of the code. Ticket titles and descriptions should use the project's domain glossary vocabulary, and respect ADRs in the area you're touching.

Look for opportunities to prefactor the code to make the implementation easier. "Make the change easy, then make the easy change."

### 3. Draft vertical slices

Break the work into **tracer bullet** tickets.

<vertical-slice-rules>

- Each slice cuts a narrow but COMPLETE path through every layer (schema, API, UI, tests): vertical, NOT a horizontal slice of one layer
- A completed slice is demoable or verifiable on its own
- Each slice is sized to fit in a single fresh context window
- Any prefactoring should be done first

</vertical-slice-rules>

Give each ticket its **stage**: the platform edge that orders it. A ticket that must follow another sits in a later stage; every ticket in one stage can start together, and a ticket with no predecessor is stage 1. Inside the slice the stage barrier is the wait; across slices it is a **blocker**, `--blocked-by <dependency-epic>`, set at publish on each delivery child that needs it — never a list in its body, never on the spec child, the release child or the epic. A dependency on a slice that is not yet filed is filed first: a key that does not exist cannot be named.

**Wide refactors are the exception to vertical slicing.** A **wide refactor** is one mechanical change (rename a column, retype a shared symbol) whose **blast radius** fans across the whole codebase, so a single edit breaks thousands of call sites at once and no vertical slice can land green. Don't force it into a tracer bullet; sequence it as **expand–contract**. First expand: add the new form beside the old so nothing breaks. Then migrate the call sites over in batches sized by blast radius (per package, per directory), each batch its own ticket in a later stage than the expand, keeping CI green batch to batch because the old form still exists. Finally contract: delete the old form once no caller remains, in a ticket staged after every migrate batch. When even the batches can't stay green alone, keep the sequence but let them share an integration branch that all precede a final integrate-and-verify ticket; green is promised only there.

Read the spec's `## Design` and `## Non-goals` before slicing. The children's scopes partition the
spec's declared budget — no child inherits the whole slice — and a child whose scope crosses a
non-goal, or whose stage order contradicts the design's seam, is a slicing defect fixed in the
breakdown, never a reason to widen one ticket. The ticket body keeps its three sections: the scope
lives in `## NON-GOALS`, and a non-goal a child must respect is read from the spec the ticket names. A
candidate verification child is published like any other and promoted by the same `promoted` row; its
budget is empty, its kind is `verification`, and it opens no pull request, so its surface is its
container's integration branch head — the candidate tree — read before the release merges.

### 4. Read the breakdown to publish

The spec you are writing carries the proposed breakdown, and its PR merge will approve it. Use that list as written: for each ticket, the title, its stage and the behaviour it delivers. For a Factory spec child, publish the set now, in this run and while the spec child is still at `in_progress`; otherwise publish once the plan is agreed. A change to the set before its spec PR merges is a commit on that PR; after the merge it is the next iteration's spec, never a promotion decision and never an edit to an approved set.

### 5. Publish the children to Multica

**Pre-flight the whole set against shared `## Ownership` before publishing.** Every child carries its project and its planned owner, the human lane's being the workspace's approval owner; no child is unassigned. The dependency edge is part of the set too: only a delivery child may carry `--blocked-by`, and it must name the dependency's epic. A child that misses any of these fails the publish: fix the set, never publish part of it.

Publish one Multica child issue per ticket in stage order. Create every child `--status backlog` with `--project`, `--parent` the **epic** (the spec child's parent, never the spec child), `--stage` and `--assignee` the planned owner. The stage is the internal dependency edge and the body carries no blocker list. A cross-slice dependency is part of the set the pre-flight checks: the edge waits on the dependency's epic, because that is the group whose `done` lands after its release merge, never on its release child. List the parent's children first and reconcile by title: a rerun creates only what is missing and updates the rest, never duplicates.

**The stage wait is the platform's blocker.** The platform materialises the stage barrier as a blocker with `via: stage` on every later-stage child, against every earlier-stage sibling, so add no manual intra-epic edge — a manual edge on an earlier-stage sibling duplicates the wait and collapses the two relations into one. A same-stage dependency is a slicing defect: the fix is distinct stages, never a relation.

**The merge is the approval, not the publish.** The whole set is visible in `backlog` before the human merges the spec PR. Nothing starts until the merge completes the spec child and the Planner's wake promotes the frontier. Promotion applies no label: the `promoted` row in `routes/table.json`, applied by `just promote`, lands the ticket in `in_progress` and never `todo`, dispatching by the ticket's kind — a leaf starts by the record's one mention, a container stays quiet. The root kickoff's mechanical acts are `just kickoff <epic>`; the promotion that starts a stage is `just promote <epic>`.

**A stage is a parallel barrier group, not a position label.** The platform wakes the parent assignee when a stage closes while a later stage waits; that wake is the promotion trigger, so do not arm a per-ticket "X is done" wake for it. Three rules follow:

- **Serial tickets get distinct stages.** A ticket that must follow another must never share its predecessor's stage: the stage cannot close until both are terminal, the follower is never promoted, and the parent is never woken. A stage may hold several tickets only when they are genuinely parallel.
- **Every child is created `--status backlog`; the promotion wake starts the frontier by the `promoted` row in `routes/table.json`, applied by `just promote`.** The planned owner you publish is the seat that row hands the ticket to, so a host ticket published to the `general` seat is promoted like any other; a mode's labels select the planned owner at publish, never a lane at promotion. A non-backlog status on an agent-assigned issue enqueues its assignee at create time, so a started child would begin work before the merge approved it. Never create a child `todo` or in a started position in the spec run; promotion lands `in_progress` and never `todo`.
- **Publish the whole set before the spec child closes.** The platform re-evaluates the stage barrier when the child set changes; a set that is final before stage 1 closes wakes the Planner once. Creating delivery children after the merge is what produces the duplicate wake.

**Record the repository and the kind in every ticket body.** Write `Repo: <owner/name>` above `Kind: <spec|delivery|release|verification>` at the top of every published child's body: the repository its pull request opens in, then the kind that carries the base. The repository is written at publish from the container's: a container is single-repo by construction — its own integration branch cut from its parent container's branch, `main` only at the root, and only a root container's release lands on `main` — so the spec child's `Repo:` is the container's and every later child inherits it, and a child naming a different repository in the same project is a slicing defect, fixed by a second epic, never by a relation. Absent `Repo:`, the project's only resource repository; a project that binds more than one and a child without the line is a finding, not an inference. The kind is the base's only carrier: a spec or delivery child's pull request targets its parent container's key; the release child writes `Kind: release` and targets the branch its container descends from — its parent container's key, `main` only at the root; the verification child writes `Kind: verification`, opens no pull request and reads its container's integration branch head as the candidate tree. No body names a base, and no seat infers one or falls back to `main`. A slice is one iteration, and each iteration publishes its own set: the delivery children, then the closing pair last — candidate verification first, the release last. Every published iteration takes the one topology: the verification child is published in `backlog` at the lower of the epic's two highest stages, with an empty budget and `Kind: verification`; the release child is published in `backlog`, never in a started status, highest and last, held in `backlog` until the verification's PASS. A single-ticket breakdown is the smallest epic — one delivery child, the verification and the release. The release body carries only its instance — the same `Repo:` and `Kind: release`, the release branch `<release-key>` into the branch its container descends from — its parent container's key, `main` only at the root — the included children with their keys and merged PRs, and the `## NON-GOALS` union; the release procedure lives once in `roles/release.md`, and every event in `routes/table.json` (ADR-0048; the 0.15.1 alignment is ADR-0057). Create no child after the merge that approves its set.

Check the staged layout with `multica issue children <parent-id>` before opening the spec PR: every child must be `backlog`, every later stage must be higher than the stage that precedes it, and a `--blocked-by` edge sits only on a delivery child and only names the dependency's epic.

Do NOT close or modify any parent issue.

<issue-template>

Repo: <owner/name> — the repository the pull request opens in, written at publish from the epic's repository and always above `Kind:`; every later child inherits it, and the release child carries the same `Repo:`.

Kind: delivery — the child's kind, one of `spec`, `delivery`, `release` or `verification`, and always present on a published child: a body with no line is refused, never read as a delivery. A spec or delivery child's pull request targets its parent container's key; the release child writes `Kind: release` and targets the branch its container descends from — its parent container's key, `main` only at the root; the verification writes `Kind: verification` and opens no pull request, reading its container's integration branch head as the candidate tree.

Link every issue this body names as its workspace URL, never a bare key; the review reads the PR body, the proposed breakdown and the comments.

## GOAL

The end-to-end behaviour this ticket makes work, from the user's perspective, not layer-by-layer implementation.

## ACCEPTANCE

- Criterion 1
- Criterion 2

## NON-GOALS

- What this ticket will not do, when that is not already stated by its acceptance; the paths it may change stay in its acceptance and the spec's budget.

</issue-template>

Acceptance criteria are statements, not a checklist: the ticket closes on a merge or the row that
completes it, so nobody ticks boxes afterwards. The Reviewer records the evidence per criterion in
the PASS verdict; a criterion that cannot be observed there is not acceptance.

In the issue body, avoid specific file paths or code snippets: they go stale fast. `to-spec` states the one exception — a prototype's snippet that encodes a decision — and it holds here too.
