Escalation. The automated path stopped and needs a human decision: continue (move to the working
column you choose), re-plan (move to `plan` or `spec`), or cancel (move to `cancelled`). State
the decision in one short comment and move the ticket.

The comment is the decision. Once it is recorded on this ticket, the agent it wakes carries that
decided step out under its own brief and routes the ticket to the column its brief names instead
of waiting here for a second move; an agent never picks the direction, re-plans or cancels on its
own, and a decided step outside its brief still waits for your move. Moving the ticket yourself
stays allowed and is the faster way to choose a specific column.

If the ticket body carries a `## Human request` block, that is a copy-paste step, not a decision:
run its exact command or action under your own credentials and report the commands, output, host
identity and timestamp in one short comment. That comment is the evidence: the woken agent writes
it verbatim under `## Human evidence` in the ticket body and routes the ticket to the block's
`return:` column, so you do not need to edit the body or move the ticket yourself (moving it
directly still works if you prefer). If the command is unclear or fails, say so in a comment and
leave the ticket here.

If the ticket sits in `blocked` and you unblock it — access granted, missing information supplied —
say so in one comment: the woken assignee returns it to the `return:` column recorded in its
`## Blocked` block, or to `triage` when none is recorded.
