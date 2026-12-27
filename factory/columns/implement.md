## Before you start

Work only on the ticket's branch, named exactly the ticket key and cut at intake.
Follow the shared brief's checkout modes rule: in a shared in-place checkout work in the current
directory and never run `multica repo checkout`; in a managed task workdir run
`multica repo checkout <project repository url>` and work in the checked-out repository directory.
Switch to the ticket branch under the `triage` column's branch procedure when the checkout is not
on it.
Never add or commit a daemon sidecar.
Add only the ticket's paths to the Git index by naming them; never use `git add -A` or `git add .`.
Never use `git commit -a`, `git commit -am` or `git commit --all`.
Before committing, check that `git diff --cached` contains only the ticket's paths and hunks and no
daemon sidecar.
Do not commit, stash, reset, clean or discard work that is not the ticket's.
Read `AGENTS.md` as current truth and the ticket body's current request, decisions, plan, fields,
non-goals, `## Baseline`, `## Amendments`, `## Acceptance` and `## Review state`.
In the fast lane, write `## Acceptance` with a non-vague proving check or `inspect:` clause for
every criterion, then run `just baseline capture <this-ticket-id> both` before editing.
A later change to an acceptance criterion, scope, non-goals, gating field or check proof needs an
`## Amendments` row under the shared brief's amendment rule; a material change pauses through the
waiting rule to `human_reply` and applies only on human approval.
Do not edit the hashed sections after capture without that amendment.
Run `just baseline check <this-ticket-id>` before handoff.

## Write the change

Use the `rework` skill when code shows illegal state combinations, duplication or reinvention.
Use the `audit-context` skill when the change audits agent-facing text, resolves conflicts between
claims or replaces mechanically enforceable prose with checks.
Search the codebase with CodeGraph and the declared dependencies before writing new code.

Write the change, the tests that prove it, and update `AGENTS.md` in the same PR when behaviour,
structure, rules or vocabulary change.
Prefer a type, deletion or refactor over a comment.
Add the check that fails without the change, and record the exact-head check evidence in the ticket
body under the shared brief's guardrails and check evidence rule.
Record each acceptance criterion's status and evidence in the ticket body outside the hashed
`## Request`, `## Decisions`, `## Plan` and `## Acceptance` sections.
Stay inside the plan and `## Non-goals`.
Apply the shared brief's active-ticket and field-revision rules when facts change; revise fields
with `just field`.
Commit under the run's preconfigured Git identity; never set, change or invent one.

## Open the PR

Open exactly one PR to its base.
Follow the shared brief's integration-parent rule and the `integration-parent` skill for a root ticket, an
integration parent after its children close, or a child ticket.
That rule also covers the frozen base, `## Blocked` wait markers and child conflict handling.
When a child-ticket or blocker wait is pending, follow the shared brief's child and dependency
wakeup rule and leave the ticket in its current column with a `## Blocked` wait marker.
The PR title follows the shared brief's commit and PR title convention.
Run the checks and make them green.

## Conflict recovery

When `merge` or the shared brief's persistent `pr-conflicts` watcher routes the ticket back because
the PR conflicts with its base, merge the base into the branch.
First decide which base to merge.
For a root ticket or the integration parent's PR to `main`, merge `origin/main`.
For a child ticket, merge the integration parent's branch into the branch against the integration
target.
Never rewrite or force-push.

Resolve the conflicts so the base's landed behaviour stays intact while this ticket's request and
plan are met.
Re-run the plan's checks, push the merge commit and route with
`just route <this-ticket-id> green`.
If the changes are semantically incompatible, post the incompatibility.
Semantic incompatibility means meeting this ticket's request would override what the base already
landed.
Then route with `just route <this-ticket-id> escalate`.

## Finish

When the checks are green, route with `just route <this-ticket-id> green`.
