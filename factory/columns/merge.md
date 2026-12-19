Preflight first. Refuse and route back to {{status:implement}} before touching anything when the
PR title or commit subject does not satisfy the shared brief's commit and PR title convention.
The step accepts either an open PR at the approved head or an already-merged linked PR at that
approved head.

For an already-merged linked PR (for example one a human merged directly through `human_merge`):
verify the merged SHA is the approved head — when it is not, route to {{status:human_triage}}
with the evidence — record the merged SHA and readback in the ticket body, and route as the
shared brief's field-to-route substitution directs: `rollout` when `deploy: yes`, otherwise
`done`.

For an open PR, refuse and route back to {{status:implement}} before touching anything unless all
hold: PR head equals
the SHA `review` passed (or `verify` last passed when it ran); the base is current — if `main`
moved, merge `main` into the branch (never rewrite): when that merges cleanly, push it, re-run
checks and route back to {{status:review}} because the tree changed; when it conflicts, abort the
merge so the branch stays at the head that was passed, post one short comment naming the PR head,
the current `main` SHA and the conflicted paths, and route to {{status:implement}} to resolve; the
forge reports mergeable and clean, branch protections satisfied, all required checks green on
that exact head. If required checks are still running on that exact head, arm one-shot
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
when a retry cannot fix it. Record the merged SHA and readback in the ticket body. Route to
{{status:done}}; the shared brief's field-to-route substitution sends `deploy: yes` to `rollout`
first, otherwise to `done`, and only `merge` (`deploy: no`) or `rollout` (`deploy: yes` after
verified deployment) moves a ticket to `done`. Never push to `main` directly.
