This column is the autonomous merge path for the default `merge: agent`.
`merge: human` routes a merge outcome through `human_merge` first.

## Entry state

The shared brief's persistent PR watcher rule applies before preflight.
Under that rule, `pr-merged` may wake this column for an already-merged linked PR.
Decide which entry state applies: an already-merged linked PR or an open or draft PR.
The approved head is the SHA `review` passed, or `verify` last passed when it ran.
The step accepts either an open or draft PR at the approved head or an already-merged linked PR at
that approved head.

## Already-merged PR

For an already-merged linked PR, perform the shared brief's ticket-closure and PR-automation
rule's already-merged check and readback on the PR's base.
Examples are one a human merged directly through `human_merge`, or one woken through the shared
brief's persistent `pr-merged` watcher.
The shared ticket-closure rule's merged-head check decides the match.
Then route with `just route <this-ticket-id> already-merged`, or
`just route <this-ticket-id> head-mismatch` when that check reports a mismatch.
The route table reaches `rollout` when `deploy: yes`, otherwise `done`, for a root or integration
parent.
It closes a child at `done` there.

## Open or draft PR: preflight

For an open or draft PR, refuse and route back with `just route <this-ticket-id> invalid` before
touching anything unless all hold:

- The PR title or commit subject satisfies the shared brief's commit and PR title convention.
- The PR head equals the approved head.
- The ticket body carries exact-head check evidence at that PR head and, when `verify` ran, verify
  evidence at that head under the shared brief's guardrails and check evidence rule.
- `just baseline check <this-ticket-id>` passes, every acceptance criterion names a non-vague check
  and has exact-head evidence, and no spec change is unrecorded, unreasoned or unapproved.
- The base is current.
  The PR's base is `main` for a root or the integration parent's single integration PR.
  It is the integration parent's branch for a child, under the shared brief's integration-parent
  rule and the `integration-parent` skill.
- The forge reports mergeable and clean, with branch protections satisfied and all required checks
  green on that exact head.

## Base drift

If the base moved, merge the base into the branch; never rewrite history.
When that merges cleanly, push it and re-run checks.
Compare the stable patch-id of the ticket diff before and after the merge with
`git diff <base>...<head> | git patch-id --stable`.
If the patch-id is equal and checks are green at the new head, review is skipped: route with
`just route <this-ticket-id> base-merged-clean`.
The route table sends `base-merged-clean` to `verify` when verify runs; otherwise this column
continues preflight in the same run and records the new-head evidence.
If the patch-id differs, route back with `just route <this-ticket-id> base-merged` for a full
`review` round.
When it conflicts, abort the merge so the branch stays at the head that was passed.
Post one short comment naming the PR head, the current base SHA and the conflicted paths.
Then route with `just route <this-ticket-id> conflict` to resolve.

## Required checks

If required checks are still running on that exact head, run `just wake <this-ticket-id>`.
It reconciles the persistent `pr-checks` watcher for this merge column.
End the run without moving.
If required checks failed, route back with `just route <this-ticket-id> checks-failed` naming the
failing checks.

## Merge

When the checks are green, squash merge through the API into the PR's base with the expected head
SHA.
Delete the branch immediately in the same run.
A child PR lands in the integration parent's branch and closes the child at `done` there.
The integration parent carries deploy and rollout for its single integration PR.
The repo's auto-delete is the backstop.

## Merge rejection

If the merge API rejects, nothing landed and the branch is intact.
Re-check the head and mergeable state.
Judge non-convergence under the shared wait-and-retry rule.
Retry the call only while the rejection is new or progressing, and never retry an identical failure
in a loop.
When the same rejection recurs without progress, route with `just route <this-ticket-id> escalate`
to `human_triage` with the exact rejection.

## Record the result

Record the squash commit SHA and readback in the ticket body on the PR's base.
Route with `just route <this-ticket-id> merged` under the shared brief's field-to-route
substitution and ticket-closure rule.
Never push to `main` directly.
