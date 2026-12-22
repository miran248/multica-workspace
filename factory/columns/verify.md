Verify the exact PR head in isolation — dry-run, plan, throwaway stack or candidate environment
per the plan — before anything lands; follow the shared brief's integration-parent rule and the
`epic` skill for the PR's base. Run every check the plan names and record the evidence
(commands, outcomes, head SHA) in the ticket body. If verification fails, post what failed and
route back with `just route <this-ticket-id> fail`. On pass, route with `just route
<this-ticket-id> pass` — the route table applies field-to-route substitution and reconciles the
human merge gate `pr-merged` wakeup when the destination is `human_merge`. You never push, merge
or touch production.
