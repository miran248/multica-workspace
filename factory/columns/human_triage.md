## What the human decides

Escalation.
The automated path stopped and needs a human decision: continue, re-plan or cancel.
Continue moves to the working column you choose.
Re-plan moves to `plan` or `spec`.
Cancel moves to `cancelled`.
State the decision in one short comment, or move the ticket yourself.
Moving it directly is the faster way to choose a specific column.

## How the decision returns

The human's comment activates the idling ticket under the shared brief's idling-status rule.
The woken actor records the decision in place in the ticket body and routes with
`just route <this-ticket-id> <outcome>`.
Use `continue-<column key>` for the working column the human chose.
Examples are `continue-spec`, `continue-plan`, `continue-implement` and `continue-review`.
Use `cancel` to cancel, or `defer` when the answer leaves the pending decision with the human.
An agent never picks the direction, re-plans or cancels on its own.
An answer that leaves the pending decision with the human is recorded in the body.
Then route back to `human_triage` with `just route <this-ticket-id> defer`.

## Human request blocks

If the ticket body carries a `## Human request` block, that is a copy-paste step.
Run its exact command or action under your own credentials.
Report the commands, output, host identity and timestamp in one short comment.
That comment activates the idling ticket.
The woken actor records it verbatim under `## Human evidence` in the ticket body.
Then it runs `just route <this-ticket-id> human-request-returned` to resume the block's `return:`
column.
You do not need to edit the body or move the ticket yourself.
If the command is unclear or fails, say so in a comment and leave the ticket here.
