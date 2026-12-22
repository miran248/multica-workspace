Work only on the ticket's branch (named exactly the ticket key; cut at intake). Read `AGENTS.md`
as current truth and the ticket body's current request, decisions, plan, fields and non-goals.
Write the change, the tests that prove it, and update `AGENTS.md` in the same PR when behaviour,
structure, rules or vocabulary change. Prefer a type, deletion or refactor over a comment, add the
check that fails without the change, and record the exact-head check evidence in the ticket body
under the shared brief's guardrails and check evidence rule. Stay inside the plan and
`## Non-goals`, applying the shared brief's active-ticket and field-revision rules when facts
change (revise fields with `just field`). Open exactly one PR to its base — following the shared
brief's integration-parent rule and the `epic` skill for a root ticket, an integration parent
after its children close, or a child ticket — with a PR title that follows the shared brief's
commit and PR title convention, run the checks and make them green. An integration parent and a
child ticket follow the shared brief's integration-parent rule and the `epic` skill for the frozen
base, `## Blocked` parking and child conflict handling.
Commit under the run's preconfigured Git identity; never set, change or invent one.
When `merge` or the shared brief's persistent `pr-conflicts` watcher routes the ticket back
because the PR conflicts with its base, merge `origin/main` into the branch for a root ticket or
the integration parent's PR to `main`, or merge the integration parent's branch into the branch
for a child ticket against the integration target (never rewrite or force-push), resolving the
conflicts so the base's landed behaviour stays intact while this ticket's request and plan are
met; re-run the plan's checks, push the merge commit and route with `just route <this-ticket-id>
green`. If the changes are semantically incompatible — meeting this ticket's request would
override what the base already landed — post the incompatibility and route with `just route
<this-ticket-id> escalate`.
When the checks are green, route with `just route <this-ticket-id> green`.
