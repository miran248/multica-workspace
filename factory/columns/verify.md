## Verify the exact head

Verify the exact PR head in isolation before anything lands.
Use a dry-run, plan, throwaway stack or candidate environment per the plan.
Verification is the trust gate for autonomous merging and is decoupled from human approval.
Follow the shared brief's integration-parent rule and the `integration-parent` skill for the PR's base.
Run `just baseline check <this-ticket-id>`; a failing baseline chain or an invalid acceptance
criterion blocks verification.

Run every check the plan names and every `## Acceptance` check on the highest-fidelity surface
available.
That is the real app, CLI, endpoint or UI path, with static, formal or property-based tests where
appropriate under the shared brief's guardrails and check evidence rule.
Record the exact-head evidence in the ticket body: commands, outcomes and head SHA, and record
each acceptance criterion's status and evidence in `## Review state`.
Block an acceptance criterion with no check or no exact-head evidence; a vague check or
`looks good` does not count.
On `risk: high`, also run the additional risky-surface or failure-mode checks the plan names.
Record them in the evidence.

If verification fails, post what failed and route back with `just route <this-ticket-id> fail`.
The shared brief's persistent PR watcher rule applies.
`pr-checks` resumes this column when checks finish.
`pr-conflicts` may route the ticket back to implement with the conflict route.

On pass, route with `just route <this-ticket-id> pass`.
The route table applies field-to-route substitution, sending `merge: human` to `human_merge` and
`merge: agent` to `merge`.
It also reconciles the wakeups under the shared rule.
You never push, merge or touch production.
