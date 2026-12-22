Verify the exact PR head in isolation — dry-run, plan, throwaway stack or candidate environment
per the plan — before anything lands. Verification is the trust gate for autonomous merging and is
decoupled from human approval. Run every check the plan names and record the evidence (commands,
outcomes, head SHA) in the ticket body; on `risk: high`, deepen verification beyond the standard
suite by running the additional risky-surface or failure-mode checks the plan names in an isolated
candidate environment and recording both in the evidence. If verification fails, post what
failed and route back with `just route <this-ticket-id> fail`. On pass, route with `just route
<this-ticket-id> pass` — the route table applies field-to-route substitution, sending `merge: human`
to `human_merge` and `merge: agent` to `merge`, and reconciles the human merge gate `pr-merged`
wakeup when the destination is `human_merge`. You never push, merge or touch production.
