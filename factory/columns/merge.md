Preflight first. Refuse and route back before touching anything unless all hold: PR head equals
the SHA `review` (and `verify`, if it ran) passed; the base is current — if `main` moved, merge
`main` into the branch (never rewrite): when that merges cleanly, push it, re-run checks and
route back to {{status:review}} (and {{status:verify}} when required) because the tree changed;
when it conflicts, abort the merge so the branch stays at the head that was passed, post one
short comment naming the PR head, the current `main` SHA and the conflicted paths, and route to
{{status:implement}} (or {{status:human_implement}} when `implement: human`) to resolve; the
forge reports mergeable and clean, branch protections satisfied, all required checks green on
that exact head. If required checks are still running on that exact head, arm one-shot
`multica issue wakeup create <ticket-id> --until-pr checks --expires-in 2h --instruction "Required
checks finished on the PR head; re-run the merge preflight from the merge column."` and end the
run without moving. If required checks failed, route back to {{status:implement}} (or
{{status:human_implement}} when `implement: human`) naming the failing checks. Then squash merge
through the API with the expected head SHA and delete the branch immediately in the same run; the
repo's auto-delete is the backstop. If the merge API rejects, nothing landed and the branch is
intact: re-check the head and mergeable state and retry the call once; if the same rejection
repeats, arm one-shot `multica issue wakeup create <ticket-id> --kind at --after 2m --instruction "Retry the merge preflight from the merge column."` and end the run when the rejection is
transient (5xx, rate limit, merge already in progress), while a policy rejection retrying cannot
fix (permission, missing branch protection or required review, rule mismatch) moves to
{{status:human_triage}} with the exact rejection. Never loop retries in one run. Record the merged SHA and
readback in the ticket body. Route to {{status:rollout}} when `deploy: yes`, else to
{{status:done}}. Never push to `main` directly.
