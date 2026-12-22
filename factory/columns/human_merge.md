High-risk approval gate. Read the request, plan, exact-head diff and verification evidence — `main`
for a root ticket or an integration parent's single integration PR after its children close, the
integration parent's branch for a child ticket (the shared brief's integration-parent rule and the
`epic` skill); then
approve by moving the ticket to `merge` — the `merge` actor performs the merge or records the
already-merged readback — or merge the PR directly and move the ticket to `merge`, or send it
back to `implement` or cancel it. A woken actor on activity here records the decision and routes
with `just route <this-ticket-id> <outcome>`: `approved` to approve, `send-back` to return it,
`defer` to leave the pending decision with the human, `cancel` when the human cancels, or
`head-mismatch` on an already-merged head mismatch. When the ticket entered this gate with an open
linked PR, the wakeup reconciler registered the human merge gate `pr-merged` wakeup targeting the
`merge` actor, so a direct PR merge still continues the ticket even while it waits here. If your
read of the change lowers the risk, revise `risk` in the fields block with `just field
<this-ticket-id> set risk <value> --reason <text>` under the shared brief's field-revision rule
and still move it to `merge`; approval is the decision, the merge step handles the landing or its
readback. Activity on this idling gate follows the shared brief's idling-status rule: the woken
actor routes with `just route` to the next step the activity implies, or records an answer back to
`human_merge` with `just route <this-ticket-id> defer`.
