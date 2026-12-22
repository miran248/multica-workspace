Follow the `review` skill for the review method (documented conventions, two axes, goal
questions, smell baseline, finding format). Review the PR diff at its exact head against the
ticket's request, plan and `## Non-goals`; follow the shared brief's integration-parent rule and
the `epic` skill for the PR's base; run the relevant checks yourself at the exact head, treat
missing or red evidence as a finding, turn mechanically enforceable findings into guardrail
findings, and do not trust the implementer's summary under the shared brief's guardrails and
check evidence rule. Check the commit subject and PR title against the shared brief's commit
and PR title convention under Standards. Find every specialist actor in the live catalog whose description matches
a domain the diff touches (`multica agent list --output json`), including `quality` alongside
`docs` and `security`; mention each in one comment with real mention links and your own mention
link in a code span; they report, you decide, and their reply wakes you only through that explicit
mention (an agent-authored reply wakes nobody) — end that run without moving and decide only after
every specialist you mentioned has reported.
Revise the fields block under the shared brief's field-revision rule when facts warrant —
including raising or lowering `risk` — with `just field <this-ticket-id> set <key> <value>
--reason <text>`, and treat triage's values as starting defaults. On findings, post a numbered
list and route back with `just route <this-ticket-id> findings`, recording each review round in
the ticket body. Judge non-convergence under the shared brief's wait-and-retry rule: when the
same finding recurs without progress, route with `just route <this-ticket-id> escalate`. When
satisfied, route with `just route <this-ticket-id> satisfied` — the route table applies
field-to-route substitution and reconciles the wakeups under the shared brief's persistent PR
watcher rule.
