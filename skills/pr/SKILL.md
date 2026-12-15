---
name: pr
description: "Write a PR body, or a revision-specific review, parent or production handoff, from evidence and a next action."
metadata:
  credits:
    skill: show-me
    author: Dex Horthy
    organisation: Humanlayer
    url: "https://github.com/humanlayer/skills/blob/main/plugins/show-me/skills/show-me/SKILL.md"
---

# Pull request

The pull request surface is declared once in `routes/surfaces.json`: `pull-request-body` is the
`routes/pr.md` template — the run's `--body-file` prose first, the ticket's workspace link last —
and `just pr <key> --title "type(scope): summary" --body-file <path>` renders it and reads the link
back. The prose itself is free: the guide's `## Agent message surfaces` section states the
free-prose boundary, and `pr_body_words` in `routes/budgets.json` is its budget. This skill teaches
no template and no field list for it.

Write the body for a reader who cannot open the ticket, in the run's own words; GitHub already
renders the commits and the diff, so the body restates neither.

## Multica handoff

Link the originating ticket or spec and the exact PR head. Every issue reference in the body,
a review comment and the handoff is a link — `[MIR-123](<issue-url>)`, never the bare
identifier; the shared contract renders the workspace base, so this skill defines none. Map
each approved acceptance criterion to the evidence that satisfies it, and hand the next owner the
request, decisions, evidence and next action; state checks run and not run, unresolved risks,
blockers and the next owner or action. Keep implementation's own checks distinct from Reviewer
acceptance. A review fix changes the head: name the new revision and request fresh independent
acceptance rather than inheriting the old verdict. Deliver the requested handoff — including the
parent epic — to its required destination. The handoff prose precedes the position write: open the
pull request with `just pr`, then apply the row from `routes/table.json` with
`just route <ticket> <event> --prose-file <path>`. For a production decision give the exact
revision and the approval packet; notification is not approval or deployment evidence. Routine
short handoffs may be written directly without this skill.
