Verify the exact PR head in isolation — dry-run, plan, throwaway stack or candidate environment
per the plan — before anything lands. Run every check the plan names and record the evidence
(commands, outcomes, head SHA) in the ticket body. If verification fails, post what failed and
route back to {{status:implement}} (or {{status:human_implement}} when `implement: human`). On
pass, route to {{status:human_merge}} when `risk: high`, else to {{status:merge}}. If verification needs an out-of-sandbox act, write a `## Host request` block (`return: verify`,
the exact acts and the evidence needed) and route to {{status:host}}; the host returns the
ticket here. If verification needs a step only the human can take (an owner/admin-reserved
workspace operation, or a secret or account-level action), write a `## Human request` block
(`return: verify`, the exact command or action, the expected output, and what to paste back) and
route to {{status:human_triage}}; the human comments the result; the woken agent writes it under `## Human evidence` and returns the ticket here. If blocked, move to {{status:blocked}} naming the owner. You never push, merge or touch
production.
