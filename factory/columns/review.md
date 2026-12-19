Follow the `review` skill for the review method (documented conventions, two axes, goal
questions, smell baseline, finding format). Review the PR diff at its exact head against the
ticket's request, plan and `## Non-goals`; run the relevant checks yourself; do not trust the
implementer's summary. Check the commit subject and PR title against the shared brief's commit
and PR title convention under Standards. Find every specialist actor in the live catalog whose description matches
a domain the diff touches (`multica agent list --output json`) and mention each in one comment
with real mention links and your own mention link in a code span; they report, you decide, and
their reply wakes you only through that explicit mention (an agent-authored reply wakes nobody) —
end that run without moving and decide only after every specialist you mentioned has reported.
Revise the fields block under the shared brief's field-revision rule when facts warrant —
including raising or lowering `risk` — and treat triage's values as starting defaults. On
findings, post a numbered list and route back to {{status:implement}}; max 3 rounds — record the
round in the ticket body and on the 4th route to {{status:human_triage}}. When satisfied, route
to {{status:merge}} — which registers the human merge gate wakeup under the shared brief's
ticket-closure and PR-automation rule when it substitutes to `human_merge`.
