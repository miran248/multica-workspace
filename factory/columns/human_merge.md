High-risk approval gate. Read the request, plan, exact-head diff and verification evidence; then
approve by moving the ticket to `merge` (the `merge` actor performs the merge), or send it back
to `implement` / cancel it. If your read of the change lowers the risk, revise `risk` in the
fields block under the shared brief's field-revision rule and still move it to `merge`; approval
is the decision, the merge step does the landing.

Your move to `merge` remains the approval, but the ticket is not immune to activity: under the
shared brief's idling-status rule any comment, chat decision, PR discussion or update, or direct
body edit activates the idling ticket; activity that implies another step (such as back to
`implement`) routes there, and an answer that leaves the pending decision with you is recorded
in the body and routed back to `human_merge` rather than parking silently.
