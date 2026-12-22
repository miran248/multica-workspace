Manual implementation. Implement the change on the ticket's branch by following the `implement`
column procedure — same rules, branch naming, one PR to its base (`main` for a root or the
integration parent's single integration PR, the integration parent's branch for a child ticket),
checks and merge-conflict recovery — using your own configured Git identity. When the checks are green, route with `just
route <this-ticket-id> green`. For a blocker, human-only step or decision, follow the shared
brief's stopping and waiting rules. Activity on this idling gate follows the shared brief's
idling-status rule: the woken actor records the decision and routes with `just route
<this-ticket-id> <outcome>` using `green` for a green PR, `defer` for an answer that leaves the
pending decision with the human, or `cancel` when the human cancels, carrying out the decided
step.
