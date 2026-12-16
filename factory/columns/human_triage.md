Escalation. The automated path stopped and needs a human decision: continue (move to the working
column you choose), re-plan (move to `plan` or `spec`), or cancel (move to `cancelled`). State
the decision in one short comment and move the ticket.

If the ticket body carries a `## Human request` block, that is a copy-paste step, not a decision:
run its exact command or action under your own credentials, record the commands, output, host
identity and timestamp under `## Human evidence` in the ticket body, and move the ticket to the
block's `return:` column. If the command is unclear or fails, say so in a comment and leave the
ticket here.
