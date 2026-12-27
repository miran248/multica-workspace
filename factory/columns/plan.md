## Write the plan

Read the ticket's `## Request` and `## Decisions`.
Write `## Plan` in the ticket body.
It covers the scope, non-goals, the ordered steps, the checks to run and the fields block.
Write `## Acceptance` with one `AC-n` row per criterion and the exact command that proves it, or
`inspect: <what and where>` when no automated check exists.
`AC-n` ids are immutable and never renumbered; every criterion names a non-vague check under the
shared brief's acceptance rule.
Run the `rework` skill's simplification pass and existing-implementation search when shaping a
change.
Use the `audit-context` skill when the change audits agent-facing text, resolves conflicts between
claims or replaces mechanically enforceable prose with checks.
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
That split follows the shared brief's integration-parent rule and the `integration-parent` skill.
If you pause for that answer, use the shared brief's waiting rule and route with
`just route <this-ticket-id> wait`.
Use the shared brief's child and dependency wakeup rule to create the linked split.
Then record a `## Blocked` wait marker naming the child in this ticket's body and leave it in
`plan` for its assignee; the shared brief's child and dependency wakeup rule resumes this column
in place when the child clears.

Do not code.
When the plan is complete, route with `just route <this-ticket-id> complete`.
That route captures the `plan-acceptance` baseline digest over `## Plan` and `## Acceptance` in
`## Baseline`.
A later plan, scope, non-goals, gating-field, acceptance-criterion or check change needs an
`## Amendments` row under the shared brief's amendment rule; a material change pauses through the
waiting rule to `human_reply` and applies only on human approval.
