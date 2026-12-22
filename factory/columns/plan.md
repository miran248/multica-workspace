Read the ticket's `## Request` and `## Decisions`. Write `## Plan` in the ticket body: scope,
non-goals, the ordered steps, the checks to run — naming the repository's existing checks and any
new guardrail under the shared brief's guardrails and check evidence rule — and the fields block
(`lane`, `risk`, `deploy`, `verify`, `implement`, `merge`, `merge_mode`), plus a `rollback` block
with command and trigger when `deploy: yes`; the fields block is live state under the shared
brief's field-revision rule and is revised with `just field <this-ticket-id> set <key> <value>
--reason <text>`. Name the checks explicitly; for `risk: high`, add at least one check aimed at
the risky surface or failure mode beyond the standard suite. Keep the plan small enough for one
review pass; split into a separate linked child change only when the human agrees, following the
shared brief's integration-parent rule and the `epic` skill — if you pause for that answer, use
the shared brief's waiting rule and route with `just route
<this-ticket-id> wait`, and use its child and dependency wakeup rule to create the linked split
and park this ticket with the shared brief's `## Blocked` block with `return: implement` and
`just route <this-ticket-id> blocked`. Do not
code. When the plan is complete, route with `just route <this-ticket-id> complete`.
