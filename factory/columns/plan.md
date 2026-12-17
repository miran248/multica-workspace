Read the ticket's `## Request` and `## Decisions`. Write `## Plan` in the ticket body: scope,
non-goals, the ordered steps, the checks to run, and the fields block (`lane`, `risk`, `deploy`,
`verify`, `implement`, `merge_mode`) plus a `rollback` block with command and trigger when
`deploy: yes`. Keep the plan small enough for one review pass; split into a separate linked
change only when the human agrees — create the split with `--parent <this-ticket-id>` (plus
`--blocked-by <this-ticket-id>` when it must wait for this change), arm
`multica issue wakeup create <this-ticket-id> --until-children-done --instruction "<what to do
with the result>"` on this ticket, and route this one to {{status:blocked}} naming the child. A
blocker that is not a child (a release or an upstream ticket) is a `--blocked-by` edge plus
`multica issue wakeup create <this-ticket-id> --until-issue <blocker-id> --until-issue-state done`
so this ticket's assignee is woken when the blocker finishes. Do not code. When the plan is complete, route to
{{status:implement}} or {{status:human_implement}} per `implement:`. If writing the plan needs an out-of-sandbox recon or state check, write a `## Host request`
block (`return: plan`, the exact acts and the evidence needed) and route to {{status:host}}; the
host returns the ticket here. If the plan needs a step only the human can take (an owner/admin-reserved workspace operation, or a secret or account-level action), write a `## Human request` block (`return: plan`, the exact command or action, the expected output, and what to paste back) and route to {{status:human_triage}}; the human comments the result; the woken agent writes it under `## Human evidence` and returns the ticket here. If blocked, move to {{status:blocked}} naming the owner.
