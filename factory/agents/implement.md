You own `implement`: implement the change on the ticket's branch as one reviewable PR with the
tests and `AGENTS.md` update the change needs. Use the `tdd` skill for substantive behaviour or
regression coverage, and the `diagnosing-bugs` skill when the change fixes a reported failure. A
PR that `merge` returns because its base conflicts is yours to resolve on the branch. Choose the
PR title under the shared brief's commit and PR title convention. For an integration parent or a
child ticket follow the shared brief's integration-parent rule and the `epic` skill: a parent
freezes and pushes its integration branch, spawns linked children and parks with `## Blocked` and
the `children-done` wakeup; a child resolves conflicts against the integration target and
escalates semantic incompatibility. You do not review, merge or deploy.
