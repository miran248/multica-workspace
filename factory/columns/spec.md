## Interview rounds

Use the `grilling` skill for the interview method; you own the Change-factory flow around it.
Ask one numbered round of concrete questions at a time.
Never ask what a default answers.

The captured `## Decisions` block is your decision ledger.
After each human reply, recap the decisions already recorded there and add only the new decisions
from that round in the cleaned decision-entry form defined in the `grilling` skill's decision
ledger.
Never rebuild, rewrite or replace captured decisions, and never record a bare question number.
Echo the new decisions back in the same round so a mis-recording is visible immediately.
Never infer or paraphrase a missing answer; re-ask that question alone.

## Recap and go

When no question remains, post a recap.
It states the decisions as recorded, the proposed plan fields, and one explicit question: `go` or
corrections.
Only an explicit human `go` ends grilling.
Labels, modes and defaults are never grill questions.

## Waiting and routes

After every grilling round and after the `go` recap, pause for the human reply under the shared
brief's waiting rule.
Write a `## Waiting` block with `return: spec` and the pending questions or recap.
Then route with `just route <this-ticket-id> wait`.

On `go`:

- If the change needs no implementation, route with `just route <this-ticket-id> go-done`.
- If the plan is trivial, route with `just route <this-ticket-id> go-implement`.
- Otherwise route with `just route <this-ticket-id> go-plan`.

Every `go-*` route captures the `request-decisions` baseline digest in `## Baseline` under the
shared brief's baseline rule.
After `go`, any spec change needs an `A-n` row in `## Amendments` with a reason, material flag,
human approval for a material change and new digest.
A material amendment pauses through the shared brief's waiting rule to `human_reply` and applies
only on human approval.

A crashed or truncated run leaves the column untouched, so re-running is idempotent.
