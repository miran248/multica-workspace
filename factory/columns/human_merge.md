## Gate decision

Human merge gate, entered from a merge outcome only when the live fields block carries
`merge: human`.
Read the request, plan, exact-head diff and verification evidence.
Follow the shared brief's integration-parent rule and the `integration-parent` skill for the PR's base.
Then approve by moving the ticket to `merge`.
The `merge` actor performs the merge or records the already-merged readback.
You may also merge the PR directly and move the ticket to `merge`, send it back to `implement`, or
cancel it.

## Activity while waiting

A woken actor on activity here records the decision and routes with
`just route <this-ticket-id> <outcome>`.
Use `approved` to approve, `send-back` to return it, `defer` to leave the pending decision with the
human, `cancel` when the human cancels, or `head-mismatch` on an already-merged head mismatch.
The shared brief's persistent PR watcher rule and native relation wakeups apply while the ticket waits here.
`pr-conflicts` can route the ticket back to implement with the conflict route.
`pr-merged` continues the ticket on a direct PR merge even while it waits here.

## Field revisions and idling activity

When facts change, revise a field with
`just field <this-ticket-id> set <key> <value> --reason <text>` under the shared brief's
field-revision rule.
`risk` controls verification depth, not entry to this gate, and revising `merge` to `agent` and
moving the ticket to `merge` lets the `merge` actor land the change instead.
Approval is the decision: the move to `merge` hands the landing or its readback to the merge step.

Activity on this idling gate follows the shared brief's idling-status rule.
The woken actor routes with `just route` to the next step the activity implies.
Or it records an answer back to `human_merge` with `just route <this-ticket-id> defer`.
