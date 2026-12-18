Follow the `review` skill for the review method (documented conventions, two axes, goal
questions, smell baseline, finding format). Review the PR diff at its exact head against the
ticket's request, plan and `## Non-goals`; run the relevant checks yourself; do not trust the
implementer's summary. Mention `security` and/or `docs` only when the diff touches their domain,
in one comment with real mention links and your own mention link in a code span; they report, you
decide, and their reply wakes you only through that explicit mention (an agent-authored reply
wakes nobody) — end that run without moving and decide only after every specialist you mentioned
has reported. Revise the fields block under the shared brief's field-revision rule when facts
warrant — including raising or lowering `risk` — and treat triage's values as starting defaults.
On findings, post a numbered list and route back to
{{status:implement}} (or {{status:human_implement}} when `implement: human`); max 3 rounds —
record the round in the ticket body and on the 4th route to {{status:human_triage}}. When
satisfied: route to {{status:verify}} if `risk: high`, `deploy: yes` or `verify: yes`; else to
{{status:merge}}. For an out-of-sandbox check, write the `## Host request` block the shared
contract defines and route to {{status:host}}; if blocked, route to {{status:blocked}} naming the
owner.
