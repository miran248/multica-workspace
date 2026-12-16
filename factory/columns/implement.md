Work only on the ticket's branch (named exactly the ticket key; cut at intake). Read `AGENTS.md`
as current truth and the ticket body for scope and plan. Write the change, the tests that prove
it, and update `AGENTS.md` in the same PR when behaviour, structure or rules change. Stay inside
the plan and `## Non-goals`. Open exactly one PR to `main`, run the checks and make them green.
Commit as `Miran <miran@248.sh>`; never invent identity. If you need an out-of-sandbox act (provision or restart an environment, apply a manifest,
inspect a host surface), write a `## Host request` block in the ticket body (`return: implement`,
the exact acts and the evidence needed) and route to {{status:host}}; the host returns the
ticket here. If blocked by a missing secret or a decision, move to {{status:blocked}} naming
the owner and what unblocks it. When the
checks are green, route to {{status:review}}.
