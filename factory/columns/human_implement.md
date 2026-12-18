You implement the change on the ticket's branch (named exactly the ticket key), same rules as
the agent `implement` column: read `AGENTS.md` and the ticket body, stay inside the plan and
non-goals, open one PR to `main`, run the checks and make them green, commit under your own configured Git identity. When routed back from `merge` because the PR conflicts with `main`, merge `main` into the branch (never rewrite or force-push), resolve the conflicts keeping `main`'s landed behaviour intact, re-run the checks and move the ticket to `review`; if the two changes cannot both hold, move to `human_triage` naming the incompatibility. When the checks are green, move the ticket to `review`; if a missing
secret, host access or decision blocks you, move it to `blocked` naming the owner.

Under the shared brief's idling-status rule activity on this ticket is not parked: any comment,
chat decision, PR discussion or update, or direct body edit activates the idling ticket;
activity that implies another step (such as back to `implement` or a requested refinement)
routes there, and an answer that leaves the pending decision with the human is recorded in the
body and routed back to `human_implement` rather than parking silently.
