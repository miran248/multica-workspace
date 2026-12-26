## Review the exact head

Follow the `review` skill for the review method: documented conventions, two axes, done-line questions,
smell baseline and finding format.
Report duplication, speculative generality, layering, reachable illegal states and reinvention as
numbered findings.
The smell baseline covers speculative generality and layering; the `rework` skill covers reachable
illegal states, duplication and reinvention.
Review the PR diff at its exact head against the ticket's request, plan, `## Acceptance`,
`## Amendments` and `## Non-goals`.
Read `## Baseline` and `## Review state` before reviewing.
Follow the `review` skill for round 1, later delta rounds, prior-finding verification, recurrence,
finding citation and specialist scoping.
Follow the shared brief's integration-parent rule and the `integration-parent` skill for the PR's base.
Run `just baseline check <this-ticket-id>` and fail closed on an unrecorded, unreasoned or
unapproved spec change or an invalid acceptance criterion.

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
Record each specialist's last reported head and covered surfaces in `## Review state` under the
`review` skill's specialist scoping rule; invoke a specialist with no recorded report.
Post one collector comment under the shared brief's collector protocol with the reviewed head and
every named specialist.
Follow that protocol for thread replies with no mention, the single final review mention, marker
dedupe, live-status and current-head check, stale-collector no-op and guard retry of a failed
specialist run.
End that run without moving and decide only after every specialist you mentioned has reported.

## Fields and decision

Revise the fields block under the shared brief's field-revision rule when facts warrant, including
raising or lowering `risk`.
Use `just field <this-ticket-id> set <key> <value> --reason <text>`.
Treat triage's values as starting defaults.

On findings, post a numbered list, ask for replacement rather than patching, and route back with
`just route <this-ticket-id> findings`.
Record each review round in the ticket body by updating `## Review state` in place with the reviewed
head, acceptance criterion status and evidence, finding rows `F-n` and specialist coverage rows.
Verify every prior finding stayed closed at the new head under the `review` skill's cross-round
method.
Apply the `review` skill's finding citation rule to separate blocking findings from observations.
Judge non-convergence under the shared brief's wait-and-retry rule.
When the same finding recurs without progress, route with `just route <this-ticket-id> escalate`.
When satisfied, route with `just route <this-ticket-id> satisfied`.
The route table applies field-to-route substitution and reconciles the wakeups under the shared
brief's persistent PR watcher rule.
