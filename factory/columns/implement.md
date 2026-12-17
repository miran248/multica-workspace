Work only on the ticket's branch (named exactly the ticket key; cut at intake). Read `AGENTS.md`
as current truth and the ticket body for scope and plan. Write the change, the tests that prove
it, and update `AGENTS.md` in the same PR when behaviour, structure or rules change. Stay inside
the plan and `## Non-goals`. Open exactly one PR to `main`, run the checks and make them green.
Commit under the run's preconfigured Git identity; never set, change or invent one. If you need an out-of-sandbox act (provision or restart an environment, apply a manifest,
inspect a host surface), write a `## Host request` block in the ticket body (`return: implement`,
the exact acts and the evidence needed) and route to {{status:host}}; the host returns the
ticket here. If the work needs a step only the human can take (an owner/admin-reserved workspace
operation, or a secret or account-level action), write a `## Human request` block (`return:
implement`, the exact command or action, the expected output, and what to paste back) and route
to {{status:human_triage}}; the human comments the result; the woken agent writes it under `## Human evidence` and returns the ticket here.
When routed back from `merge` because the PR conflicts with `main`, merge `origin/main` into the
branch (never rewrite or force-push) and resolve the conflicts so `main`'s landed behaviour
stays intact while this ticket's request and plan are met; re-run the plan's checks, push the
merge commit and route to {{status:review}} (which re-routes to verify when required). If the
two changes cannot both hold — meeting this ticket's request would override what `main` already
landed — post the incompatibility and route to {{status:human_triage}}.
If blocked by a decision, move to {{status:blocked}} naming the owner and what unblocks it.
When the
checks are green, route to {{status:review}}.
