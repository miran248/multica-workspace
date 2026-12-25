## Review the exact head

Follow the `review` skill for the review method: documented conventions, two axes, goal questions,
smell baseline and finding format.
Report duplication, speculative generality, layering and reachable illegal states as numbered
findings, and report reinvention too.
The smell baseline covers speculative generality and layering; the `rework` skill covers reachable
illegal states, duplication and reinvention.
Review the PR diff at its exact head against the ticket's request, plan and `## Non-goals`.
Follow the shared brief's integration-parent rule and the `epic` skill for the PR's base.

## Check evidence and title

Run the relevant checks yourself at the exact head.
Treat missing or red evidence as a finding and turn mechanically enforceable findings into
guardrail findings.
Do not trust the implementer's summary under the shared brief's guardrails and check evidence rule.
Check the commit subject and PR title against the shared brief's commit and PR title convention
under Standards.

## Specialists

Find every specialist actor in the live catalog whose description matches a domain the diff touches.
Use `multica agent list --output json`, and include `quality` alongside `docs` and `security`.
Mention each in one comment with real mention links and your own mention link in a code span.
They report and you decide.
Their reply wakes you only through that explicit mention, because an agent-authored reply wakes
nobody.
End that run without moving and decide only after every specialist you mentioned has reported.

## Fields and decision

Revise the fields block under the shared brief's field-revision rule when facts warrant, including
raising or lowering `risk`.
Use `just field <this-ticket-id> set <key> <value> --reason <text>`.
Treat triage's values as starting defaults.

On findings, post a numbered list, ask for replacement rather than patching, and route back with
`just route <this-ticket-id> findings`.
Record each review round in the ticket body.
Judge non-convergence under the shared brief's wait-and-retry rule.
When the same finding recurs without progress, route with `just route <this-ticket-id> escalate`.
When satisfied, route with `just route <this-ticket-id> satisfied`.
The route table applies field-to-route substitution and reconciles the wakeups under the shared
brief's persistent PR watcher rule.
