This column is the autonomous merge path for the default `merge: agent`; `merge: human` routes a
merge outcome through `human_merge` first.

Preflight first. The step accepts either an open or draft PR at the approved head or an
already-merged linked PR at that approved head.

For an already-merged linked PR (for example one a human merged directly through `human_merge`,
or one that woke the `merge` actor through the shared brief's persistent `pr-merged` watcher):
perform the shared brief's ticket-closure and PR-automation rule's already-merged check and
readback on the PR's base, then route with `just route <this-ticket-id> already-merged` (or `just
route <this-ticket-id> head-mismatch` on a mismatch); the route table reaches `rollout` when
`deploy: yes`, otherwise `done`, for a root or integration parent, and closes a child at `done`
there.

For an open or draft PR, refuse and route back with `just route <this-ticket-id> invalid` before touching
anything unless all hold: the PR title or commit subject satisfies the shared brief's commit and
PR title convention; PR head equals the SHA `review` passed (or `verify` last passed when it ran);
the ticket body carries exact-head check evidence at that PR head and, when `verify` ran, verify
evidence at that head under the shared brief's guardrails and check evidence rule;
the base is current — the PR's base is `main` for a root or the integration parent's single
integration PR, and the integration parent's branch for a child (the shared brief's
integration-parent rule and the `epic` skill). If that base moved, merge the base into the branch
(never rewrite): when that merges cleanly, push it, re-run checks and route back with `just route
<this-ticket-id> base-merged` because the tree changed; when it conflicts, abort the merge so the
branch stays at the head that was passed, post one short comment naming the PR head, the current
base SHA and the conflicted paths, and route with `just route <this-ticket-id> conflict` to
resolve; the forge reports mergeable and clean, branch protections satisfied, all required checks
green on that exact head. If required checks are still running on that exact head, run `just wake
<this-ticket-id>` to reconcile the persistent `pr-checks` watcher for this merge column and end
the run without moving. The shared brief's persistent PR watcher rule and non-GitHub fallback
apply before preflight. If required checks failed, route back with `just route <this-ticket-id>
checks-failed` naming the failing checks. Then squash merge through the API into the PR's base
with the expected head SHA and delete the branch immediately in the same run; a child PR lands in
the integration parent's branch and closes the child at `done` there, while the integration
parent carries deploy and rollout for its single integration PR. The repo's auto-delete is the
backstop. If the merge API rejects, nothing landed and the branch is intact: re-check the head
and mergeable state and judge non-convergence under the shared wait-and-retry rule; retry the
call only while the rejection is new or progressing, and never retry an identical failure in a
loop. When the same rejection recurs without progress, route with `just route <this-ticket-id>
escalate` to `human_triage` with the exact rejection. Record the squash commit SHA and readback
in the ticket body on the PR's base. Route with `just route <this-ticket-id> merged` under the
shared brief's field-to-route substitution and ticket-closure rule.
Never push to `main` directly.
