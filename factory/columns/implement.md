Work only on the ticket's branch (named exactly the ticket key; cut at intake). Read `AGENTS.md`
as current truth and the ticket body for scope and plan. Write the change, the tests that prove
it, and update `AGENTS.md` in the same PR when behaviour, structure or rules change. Stay inside
the plan and `## Non-goals`. Open exactly one PR to `main`, run the checks and make them green.
Commit as `Miran <miran@248.sh>`; never invent identity. If blocked by a missing secret, host
access or decision, move to {{status:blocked}} naming the owner and what unblocks it. When the
checks are green, route to {{status:review}}.
