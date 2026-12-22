Verify the exact PR head in isolation — dry-run, plan, throwaway stack or candidate environment
per the plan — before anything lands; a child PR targets the integration parent's branch and the
integration parent's single PR to `main` gates once after its children close (the shared brief's
integration-parent rule and the `epic` skill). Run every check the plan names and record the evidence
(commands, outcomes, head SHA) in the ticket body. If verification fails, post what failed and
route back with `just route <this-ticket-id> fail`. On pass, route with `just route
<this-ticket-id> pass` — the route table applies field-to-route substitution and reconciles the
human merge gate `pr-merged` wakeup when the destination is `human_merge`. You never push, merge
or touch production.
