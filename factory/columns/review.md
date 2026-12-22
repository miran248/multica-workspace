Follow the `review` skill for the review method (documented conventions, two axes, goal
questions, smell baseline, finding format). Review the PR diff at its exact head against the
ticket's request, plan and `## Non-goals` — against `main` for a root ticket or an integration
parent's single integration PR after its children close, and against the integration parent's
branch for a child ticket (the shared brief's integration-parent rule and the `epic` skill); run
the relevant checks yourself; do not trust the implementer's summary. Check the commit subject and PR title against the shared brief's commit
and PR title convention under Standards. Find every specialist actor in the live catalog whose description matches
a domain the diff touches (`multica agent list --output json`) and mention each in one comment
with real mention links and your own mention link in a code span; they report, you decide, and
their reply wakes you only through that explicit mention (an agent-authored reply wakes nobody) —
end that run without moving and decide only after every specialist you mentioned has reported.
Revise the fields block under the shared brief's field-revision rule when facts warrant —
including raising or lowering `risk` — with `just field <this-ticket-id> set <key> <value>
--reason <text>`, and treat triage's values as starting defaults. On findings, post a numbered
list and route back with `just route <this-ticket-id> findings`, recording each review round in
the ticket body. Judge non-convergence under the shared brief's wait-and-retry rule: when the
same finding recurs without progress, route with `just route <this-ticket-id> escalate`. When
satisfied, route with `just route <this-ticket-id> satisfied` — the route table applies
field-to-route substitution and reconciles the human merge gate `pr-merged` wakeup when the
destination is `human_merge`.
