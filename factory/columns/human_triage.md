Escalation. The automated path stopped and needs a human decision: continue (move to the working
column you choose), re-plan (move to `plan` or `spec`), or cancel (move to `cancelled`). State
the decision in one short comment, or move the ticket yourself; moving it directly is the faster
way to choose a specific column.

Under the shared brief's idling-status rule, any activity on this ticket — the decision comment,
a readback of a `## Human request`, or the missing access, input or dependency being supplied —
activates the idling ticket: the actor woken by that activity records the decision in place in
the ticket body and routes the ticket to the next step its brief names, carrying out the decided
step, instead of waiting here for a second move. An agent never picks the direction, re-plans or
cancels on its own, and an answer that leaves the pending decision with you is recorded in the
body and routed back to `human_triage` rather than parking silently.

If the ticket body carries a `## Human request` block, that is a copy-paste step: run its exact
command or action under your own credentials and report the commands, output, host identity and
timestamp in one short comment. Under the same rule that comment is the decision the woken actor
records verbatim under `## Human evidence` in the ticket body and routes to the block's `return:`
column, so you do not need to edit the body or move the ticket yourself. If the command is
unclear or fails, say so in a comment and leave the ticket here.
