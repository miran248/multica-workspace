Preflight first. The step accepts either an open PR at the approved head or an already-merged
linked PR at that approved head.

For an already-merged linked PR (for example one a human merged directly through `human_merge`,
or one that woke the `merge` actor through the human merge gate's `--until-pr merged` wakeup):
verify the PR's merged head (`headRefOid` at merge) equals the approved head — the squash commit
SHA on `main` is not the approved head, so comparing the squash commit to the approved head would
wrongly escalate — and when it is not, route to {{status:human_triage}} with the evidence; record
the squash commit SHA on `main`, the merged head and readback in the ticket body, and route as
the shared brief's field-to-route substitution directs: `rollout` when `deploy: yes`, otherwise
`done`.

For an open PR, refuse and route back to {{status:implement}} before touching anything unless all
hold: the PR title or commit subject satisfies the shared brief's commit and PR title convention;
PR head equals the SHA `review` passed (or `verify` last passed when it ran); the base is current
— if `main` moved, merge `main` into the branch (never rewrite): when that merges cleanly, push
it, re-run checks and route back to {{status:review}} because the tree changed; when it conflicts,
abort the merge so the branch stays at the head that was passed, post one short comment naming the
PR head, the current `main` SHA and the conflicted paths, and route to {{status:implement}} to
resolve; the forge reports mergeable and clean, branch protections satisfied, all required checks
green on that exact head. If required checks are still running on that exact head, arm one-shot
`multica issue wakeup create <ticket-id> --until-pr checks --expires-in 2h --instruction "Required
checks finished on the PR head; re-run the merge preflight from the merge column."` and end the
run without moving. If required checks failed, route back to {{status:implement}} naming the
failing checks. Then squash merge through the API with the expected head SHA and delete the branch
immediately in the same run; the repo's auto-delete is the backstop. If the merge API rejects,
nothing landed and the branch is intact: re-check the head and mergeable state and retry the call
once (this step's retry budget under the shared wait-and-retry rule); if the same rejection
repeats, arm one-shot
`multica issue wakeup create <ticket-id> --kind at --after 2m --instruction "Retry the merge preflight from the merge column."`
for a transient recoverable rejection or route to {{status:human_triage}} with the exact rejection
when a retry cannot fix it. Record the squash commit SHA and readback in the ticket body. Route to
{{status:done}} under the shared brief's field-to-route substitution and ticket-closure rule.
Never push to `main` directly.
