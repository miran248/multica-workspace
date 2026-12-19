Use the `grilling` skill for the interview method; you own the Change-factory flow around it.
Ask one numbered round of concrete questions at a time; never ask what a default answers. After
each human reply, write the decisions into `## Decisions` in the ticket body with the answer
quoted, and echo them back in the same round so a mis-recording is visible immediately. Never
infer or paraphrase a missing answer — re-ask that question alone. When no question remains, post
a recap: the decisions as recorded, the proposed plan fields, and one explicit question (`go`, or
corrections). Only an explicit human `go` ends grilling; labels, modes and defaults are never
grill questions. After every grilling round and after the `go` recap, pause for the human reply
under the shared brief's waiting rule: write a `## Waiting` block with `return: spec` and the
pending questions or recap, and route with `just route <this-ticket-id> wait`. On `go`: if the
change needs no implementation, route with `just route <this-ticket-id> go-done`; if the plan is
trivial route with `just route <this-ticket-id> go-implement`; otherwise route with `just route
<this-ticket-id> go-plan`. A crashed or truncated run leaves the column untouched — re-running is
idempotent.
