High-risk approval gate. Read the request, plan, exact-head diff and verification evidence; then
approve by moving the ticket to `merge` — the `merge` actor performs the merge or records the
already-merged readback — or merge the PR directly and move the ticket to `merge`, or send it
back to `implement` / cancel it. When the ticket entered this gate with an open linked PR, the
shared brief's ticket-closure and PR-automation rule registered the human merge gate wakeup
targeting the `merge` actor, so a direct PR merge still continues the ticket even while it waits
here. If your read of the change lowers the risk, revise `risk` in the fields block under the
shared brief's field-revision rule and still move it to `merge`; approval is the decision, the
merge step handles the landing or its readback. Activity on this idling gate follows the shared brief's idling-status rule: the woken
actor routes the ticket to the next step the activity implies, or records an answer back to
`human_merge`.
