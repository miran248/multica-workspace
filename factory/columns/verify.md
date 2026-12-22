Verify the exact PR head in isolation — dry-run, plan, throwaway stack or candidate environment
per the plan — before anything lands. Run every check the plan names and record the evidence
(commands, outcomes, head SHA) in the ticket body. If verification fails, post what failed and
route back with `just route <this-ticket-id> fail`. The shared brief's
persistent PR watcher rule applies: `pr-checks` resumes this column when checks finish, and
`pr-conflicts` may route the ticket back to implement for rework. On pass, route with `just route
<this-ticket-id> pass` — the route table applies field-to-route substitution and reconciles the
wakeups under the shared rule. You never push, merge or touch production.
