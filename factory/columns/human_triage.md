Escalation. The automated path stopped and needs a human decision: continue (move to the working
column you choose), re-plan (move to `plan` or `spec`), or cancel (move to `cancelled`). State
the decision in one short comment and move the ticket.

The comment is the decision. Once it is recorded on this ticket, the agent it wakes carries that
decided step out under its own brief and routes the ticket to the column its brief names instead
of waiting here for a second move; an agent never picks the direction, re-plans or cancels on its
own, and a decided step outside its brief still waits for your move. Moving the ticket yourself
stays allowed and is the faster way to choose a specific column.

If the ticket body carries a `## Human request` block, that is a copy-paste step, not a decision:
run its exact command or action under your own credentials, record the commands, output, host
identity and timestamp under `## Human evidence` in the ticket body, and move the ticket to the
block's `return:` column. If the command is unclear or fails, say so in a comment and leave the
ticket here.
