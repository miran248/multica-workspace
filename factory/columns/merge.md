Preflight first. The step accepts either an open PR at the approved head or an already-merged
linked PR at that approved head.

For an already-merged linked PR (for example one a human merged directly through `human_merge`,
or one that woke the `merge` actor through the human merge gate's `pr-merged` wakeup): perform
the shared brief's ticket-closure and PR-automation rule's already-merged check and readback,
then route with `just route <this-ticket-id> already-merged` (or `just route <this-ticket-id>
head-mismatch` on a mismatch); the route table reaches `rollout` when `deploy: yes`, otherwise
`done`.

For an open PR, refuse and route back with `just route <this-ticket-id> invalid` before touching
anything unless all hold: the PR title or commit subject satisfies the shared brief's commit and
PR title convention; PR head equals the SHA `review` passed (or `verify` last passed when it ran);
the base is current — if `main` moved, merge `main` into the branch (never rewrite): when that
merges cleanly, push it, re-run checks and route back with `just route <this-ticket-id>
main-merged` because the tree changed; when it conflicts, abort the merge so the branch stays at
the head that was passed, post one short comment naming the PR head, the current `main` SHA and
the conflicted paths, and route with `just route <this-ticket-id> conflict` to resolve; the forge
reports mergeable and clean, branch protections satisfied, all required checks green on that
exact head. If required checks are still running on that exact head, run `just wake
<this-ticket-id>` to reconcile the one-shot `pr-checks` wakeup for this merge column and end the
run without moving. If required checks failed, route back with `just route <this-ticket-id>
checks-failed` naming the failing checks. A child ticket's PR base is its integration parent's branch: squash merge it into that integration
branch with the expected head SHA, which advances the integration target, and close the child
there at `done` (the shared brief's integration-parent rule and ticket-closure rule; the
integration parent carries deploy and rollout). A root ticket or the integration parent's single
integration PR targets `main` and gates once after its children close; `flow.js` refuses the
integration parent advancing to review/merge while any child is open. Then squash merge through
the API with the expected
head SHA and delete the branch immediately in the same run; the repo's auto-delete is the
backstop. If the merge API rejects, nothing landed and the branch is intact: re-check the head
and mergeable state and judge non-convergence under the shared wait-and-retry rule; retry the
call only while the rejection is new or progressing, and never retry an identical failure in a
loop. When the same rejection recurs without progress, route with `just route <this-ticket-id>
escalate` to `human_triage` with the exact rejection. Record the
squash commit SHA and readback in the ticket body. Route with `just route <this-ticket-id>
merged` under the shared brief's field-to-route substitution and ticket-closure rule.
Never push to `main` directly.
