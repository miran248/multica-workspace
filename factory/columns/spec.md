Use the `grilling` skill for the interview method; you own the Change-factory flow around it.
Ask one numbered round of concrete questions at a time; never ask what a default answers. After
each human reply, write the decisions into `## Decisions` in the ticket body with the answer
quoted, and echo them back in the same round so a mis-recording is visible immediately. Never
infer or paraphrase a missing answer — re-ask that question alone. When no question remains, post
a recap: the decisions as recorded, the proposed plan fields, and one explicit question (`go`, or
corrections). Only an explicit human `go` ends grilling; labels, modes and defaults are never
grill questions. On `go`: if the change needs no implementation, close {{status:done}} (or edit
`AGENTS.md` in the single PR when current truth changes); if the plan is trivial route to
{{status:implement}} or {{status:human_implement}}; otherwise route to {{status:plan}}. A crashed
or truncated run leaves the column untouched — re-running is idempotent. For an out-of-sandbox
act or a human-only step, write the `## Host request` / `## Human request` block the shared
contract defines and route to {{status:host}} or {{status:human_triage}}; if blocked, route to
{{status:blocked}} naming the owner.
