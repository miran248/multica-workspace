You implement the change on the ticket's branch (named exactly the ticket key), same rules as
the agent `implement` column: read `AGENTS.md` and the ticket body, stay inside the plan and
non-goals, open one PR to `main`, run the checks and make them green, commit under your own configured Git identity. When the checks are green, move the ticket to `review`; if a missing
secret, host access or decision blocks you, move it to `blocked` naming the owner.
