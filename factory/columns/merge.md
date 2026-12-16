Preflight first. Refuse and route back before touching anything unless all hold: PR head equals
the SHA `review` (and `verify`, if it ran) passed; the base is current — if `main` moved, merge
`main` into the branch (never rewrite): when that merges cleanly, push it, re-run checks and
route back to {{status:review}} (and {{status:verify}} when required) because the tree changed;
when it conflicts, abort the merge so the branch stays at the head that was passed, post one
short comment naming the PR head, the current `main` SHA and the conflicted paths, and route to
{{status:implement}} (or {{status:human_implement}} when `implement: human`) to resolve; the
forge reports mergeable and clean, branch protections satisfied, all required checks green on
that exact head. Then squash merge through the API with the expected head SHA and delete the
branch immediately in the same run; the repo's auto-delete is the backstop. If the merge API
rejects, nothing landed and the branch is intact — re-check; when the rejection is not a stale
base or conflict, move to {{status:human_triage}}. Record the merged SHA and
readback in the ticket body. Route to {{status:rollout}} when `deploy: yes`, else to
{{status:done}}. Never push to `main` directly.
