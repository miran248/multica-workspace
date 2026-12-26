Manual implementation.
Implement the change on the ticket's branch by following the `implement` column procedure.
That uses the same rules, branch naming, one PR to its base per the shared brief's integration-parent
rule and the `integration-parent` skill, checks and merge-conflict recovery.
Use your own configured Git identity.
When the checks are green, route with `just route <this-ticket-id> green`.
For a blocker, human-only step or decision, follow the shared brief's stopping and waiting rules.

Activity on this idling gate follows the shared brief's idling-status rule.
The woken actor records the decision.
Then it routes with `just route <this-ticket-id> <outcome>`.
Use `green` for a green PR, `defer` for an answer that leaves the pending decision with the human,
or `cancel` when the human cancels.
Then it carries out the decided step.
