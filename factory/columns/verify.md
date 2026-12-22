Verify the exact PR head in isolation — dry-run, plan, throwaway stack or candidate environment
per the plan — before anything lands. Run every check the plan names on the highest-fidelity
surface available — the real app, CLI, endpoint or UI path, with static, formal or property
checks where appropriate under the shared brief's guardrails and check evidence rule — and record
the exact-head evidence (commands, outcomes, head SHA) in the ticket body. If verification fails,
post what failed and route back with `just route <this-ticket-id> fail`. On pass, route with `just route
<this-ticket-id> pass` — the route table applies field-to-route substitution and reconciles the
human merge gate `pr-merged` wakeup when the destination is `human_merge`. You never push, merge
or touch production.
