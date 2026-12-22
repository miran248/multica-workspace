Verify the exact PR head in isolation — dry-run, plan, throwaway stack or candidate environment
per the plan — before anything lands. Verification is the trust gate for autonomous merging and is
decoupled from human approval. Follow the shared brief's integration-parent rule and the `epic`
skill for the PR's base. Run every check the plan names on the highest-fidelity surface available —
the real app, CLI, endpoint or UI path, with static, formal or property checks where appropriate
under the shared brief's guardrails and check evidence rule — and record the exact-head evidence
(commands, outcomes, head SHA) in the ticket body; on `risk: high`, also run the additional
risky-surface or failure-mode checks the plan names and record them in the evidence. If
verification fails, post what failed and route back with `just route <this-ticket-id> fail`. The
shared brief's persistent PR watcher rule applies: `pr-checks` resumes this column when checks
finish, and `pr-conflicts` may route the ticket back to implement for rework. On pass, route with
`just route <this-ticket-id> pass` — the route table applies field-to-route substitution, sending
`merge: human` to `human_merge` and `merge: agent` to `merge`, and reconciles the wakeups under
the shared rule. You never push, merge or touch production.
