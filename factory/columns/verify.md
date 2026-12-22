Verify the exact PR head in isolation — dry-run, plan, throwaway stack or candidate environment
per the plan — before anything lands. Run every check the plan names and record the evidence
(commands, outcomes, head SHA) in the ticket body. If verification fails, post what failed and
route back with `just route <this-ticket-id> fail`. The persistent
`pr-checks` watcher resumes this column when checks finish on the PR head. On pass, route with
`just route <this-ticket-id> pass` — the route table applies field-to-route substitution and
reconciles the persistent `pr-merged` watcher when the destination is `human_merge`. You never push, merge
or touch production.
