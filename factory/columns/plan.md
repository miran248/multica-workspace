Read the ticket's `## Request` and `## Decisions`. Write `## Plan` in the ticket body: scope,
non-goals, the ordered steps, the checks to run, and the fields block (`lane`, `risk`, `deploy`,
`verify`, `implement`, `merge`, `merge_mode`) plus a `rollback` block with command and trigger when
`deploy: yes`; the fields block is live state under the shared brief's field-revision rule and is
revised with `just field <this-ticket-id> set <key> <value> --reason <text>`. Name the checks
explicitly; for `risk: high`, deepen verification beyond the standard suite by adding at least one
check aimed at the risky surface or failure mode and requiring an isolated candidate environment
(throwaway stack, dry-run or sandbox). Keep the plan small
enough for one review pass; split into a separate linked change only when the human agrees — if
you pause for that answer, use the shared brief's waiting rule and route with `just route
<this-ticket-id> wait`, and use its child and dependency wakeup rule to create the linked split
and park this ticket with a `## Blocked` block and `just route <this-ticket-id> blocked`. Do not
code. When the plan is complete, route with `just route <this-ticket-id> complete`.
