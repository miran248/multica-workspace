High-risk approval gate. Read the request, plan, exact-head diff and verification evidence; then
approve by moving the ticket to `merge` — the `merge` actor performs the merge or records the
already-merged readback — or merge the PR directly and move the ticket to `merge`, or send it
back to `implement` / cancel it. When the ticket entered this gate with an open linked PR, the
routing actor registered a one-shot `--until-pr merged` wakeup targeting the `merge` actor under
the shared brief's ticket-closure and PR-automation rule, so a direct PR merge wakes it to record
the already-merged readback and route even while the ticket still waits here; if you moved it to
`merge` first, that wakeup no-ops once the ticket has advanced. If your read of the change lowers
the risk, revise `risk` in the fields block under the shared brief's field-revision rule and
still move it to `merge`; approval is the decision, the merge step handles the landing or its
readback. Activity on this idling gate follows the shared brief's idling-status rule: the woken
actor routes the ticket to the next step the activity implies, or records an answer back to
`human_merge`.
