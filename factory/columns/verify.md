Verify the exact PR head in isolation — dry-run, plan, throwaway stack or candidate environment
per the plan — before anything lands. Run every check the plan names and record the evidence
(commands, outcomes, head SHA) in the ticket body. If verification fails, post what failed and
route back to {{status:implement}}. On pass, route to {{status:merge}} — which registers the
human merge gate wakeup under the shared brief's ticket-closure and PR-automation rule when it
substitutes to `human_merge`. You never push, merge or touch production.
