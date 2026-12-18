Work only on the ticket's branch (named exactly the ticket key; cut at intake). Read `AGENTS.md`
as current truth and the ticket body's current request, decisions, plan, fields and non-goals.
Write the change, the tests that prove it, and update `AGENTS.md` in the same PR when behaviour,
structure, rules or vocabulary change. Stay inside the plan and `## Non-goals`, applying the
shared brief's active-ticket and field-revision rules when facts change. Open exactly one PR to
`main`, run the checks and make them green.
Commit under the run's preconfigured Git identity; never set, change or invent one.
When routed back from `merge` because the PR conflicts with `main`, merge `origin/main` into the
branch (never rewrite or force-push) and resolve the conflicts so `main`'s landed behaviour
stays intact while this ticket's request and plan are met; re-run the plan's checks, push the
merge commit and route to {{status:review}} (which re-routes to verify when required). If the
two changes cannot both hold — meeting this ticket's request would override what `main` already
landed — post the incompatibility and route to {{status:human_triage}}.
For an out-of-sandbox act or a human-only step, write the `## Host request` / `## Human request`
block the shared contract defines and route to {{status:host}} or {{status:human_triage}}; if
blocked by a decision, route to {{status:blocked}} naming the owner and what unblocks it.
When the checks are green, route to {{status:review}}.
