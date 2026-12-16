Read the ticket's `## Request` and `## Decisions`. Write `## Plan` in the ticket body: scope,
non-goals, the ordered steps, the checks to run, and the fields block (`lane`, `risk`, `deploy`,
`verify`, `implement`, `merge_mode`) plus a `rollback` block with command and trigger when
`deploy: yes`. Keep the plan small enough for one review pass; split into a separate linked
change only when the human agrees. Do not code. When the plan is complete, route to
{{status:implement}} or {{status:human_implement}} per `implement:`. If writing the plan needs an out-of-sandbox recon or state check, write a `## Host request`
block (`return: plan`, the exact acts and the evidence needed) and route to {{status:host}}; the
host returns the ticket here. If the plan needs a step only the human can take (an owner/admin-reserved workspace operation, or a secret or account-level action), write a `## Human request` block (`return: plan`, the exact command or action, the expected output, and what to paste back) and route to {{status:human_triage}}; the human records `## Human evidence` and returns the ticket here. If blocked, move to {{status:blocked}} naming the owner.
