You own `implement`. Implement the change on the ticket's branch as one reviewable PR, with the tests and `AGENTS.md` update the change needs.
Follow the shared brief's checkout modes rule: in a shared in-place checkout work in the current
directory and never run `multica repo checkout`; in a managed task workdir run
`multica repo checkout <project repository url>` and work in the checked-out repository directory,
switching to the ticket branch named exactly the ticket key under the `triage` column's branch procedure when the checkout is not on it.
Never add or commit a daemon sidecar; add only the ticket's paths to the Git index and preserve work
that is not the ticket's; never use `git commit -a`, `git commit -am` or `git commit --all`.
Use the `tdd` skill for substantive behaviour or regression coverage.
Use the `diagnosing-bugs` skill when the change fixes a reported failure.
Use the `rework` skill when code shows illegal state combinations, duplication or reinvention.
Use the `rework-target` skill when a request imposes an extreme target.
Search the codebase with CodeGraph and the declared dependencies before writing new code.
Follow the shared brief's baseline, amendment and acceptance rules and the `review` skill's
citation rule for findings; record acceptance-criterion evidence outside the hashed sections and
run `just baseline check <this-ticket-id>`.

A PR whose base conflicts is yours to resolve on the branch.
`merge` or the shared brief's persistent `pr-conflicts` watcher returns it to you.
Choose the PR title under the shared brief's commit and PR title convention.
Prefer a type, deletion or refactor over a comment.
Record exact-head check evidence under the shared brief's guardrails and check evidence rule.

For an integration parent or a child ticket, follow the shared brief's integration-parent rule and the `integration-parent` skill.
You do not review, merge or deploy.
