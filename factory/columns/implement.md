Work only on the ticket's branch (named exactly the ticket key; cut at intake). Read `AGENTS.md`
as current truth and the ticket body's current request, decisions, plan, fields and non-goals.
Write the change, the tests that prove it, and update `AGENTS.md` in the same PR when behaviour,
structure, rules or vocabulary change. Stay inside the plan and `## Non-goals`, applying the
shared brief's active-ticket and field-revision rules when facts change (revise fields with
`just field`). Open exactly one PR to its base — `main` for a root ticket or the integration
parent's single integration PR after its children close, or the integration parent's branch for a
child ticket — with a PR title that follows the shared brief's commit and PR title convention,
run the checks and make them green. For an integration parent follow the shared brief's
integration-parent rule and the `epic` skill: push the integration branch and treat it as the
frozen base before creating linked children, stop moving the integration branch while children
are active, and park with `## Blocked` and the `children-done` wakeup instead of advancing.
Commit under the run's preconfigured Git identity; never set, change or invent one.
When routed back from `merge` because the PR conflicts with its base, merge `origin/main` into the
branch for a root ticket or the integration parent's PR to `main`, and merge the integration
parent's branch into the branch for a child ticket against the integration target (never rewrite
or force-push), resolving the conflicts so the base's landed behaviour stays intact while this
ticket's request and plan are met; re-run the plan's checks, push the merge commit and route with
`just route <this-ticket-id> green`. Conflicts inside a child branch are resolved here against
the integration target; if two changes are semantically incompatible — meeting this ticket's
request would override what the base already landed — post the incompatibility and route with
`just route <this-ticket-id> escalate`.
When the checks are green, route with `just route <this-ticket-id> green`.
