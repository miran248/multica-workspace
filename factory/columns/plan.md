## Write the plan

Read the ticket's `## Request` and `## Decisions`.
Write `## Plan` in the ticket body.
It covers the scope, non-goals, the ordered steps, the checks to run and the fields block.
Run the `rework` skill's simplification pass and existing-implementation search when shaping a
change.
Use the `audit-context` skill when the change audits agent-facing text or replaces mechanically
enforceable prose with checks.
Name `scout` for codebase recon and `research` for dependency and upstream evidence.

## Checks and fields

Name the repository's existing checks and any new guardrail under the shared brief's guardrails and
check evidence rule.
Name the checks explicitly.
For `risk: high`, add at least one check aimed at the risky surface or failure mode beyond the
standard suite.

The fields block lists `lane`, `risk`, `deploy`, `verify`, `implement`, `merge` and `merge_mode`.
The fields block is live state under the shared brief's field-revision rule.
Revise it with `just field <this-ticket-id> set <key> <value> --reason <text>`.
Add a `rollback` block with a command and trigger when `deploy: yes`.

## Splits and completion

Keep the plan small enough for one review round.
Split into a separate linked child change only when the human agrees.
That split follows the shared brief's integration-parent rule and the `epic` skill.
If you pause for that answer, use the shared brief's waiting rule and route with
`just route <this-ticket-id> wait`.
Use the shared brief's child and dependency wakeup rule to create the linked split.
Then park this ticket with the shared brief's `## Blocked` block with `return: implement` and
`just route <this-ticket-id> blocked`.

Do not code.
When the plan is complete, route with `just route <this-ticket-id> complete`.
