High-risk approval gate. Read the request, plan, exact-head diff and verification evidence; then
approve by moving the ticket to `merge` (the `merge` actor performs the merge), or send it back
to `implement` / cancel it. If your read of the change lowers the risk, revise `risk` in the
fields block under the shared brief's field-revision rule and still move it to `merge`; approval
is the decision, the merge step does the landing.
