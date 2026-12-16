# 0049 — Creation is the only door

- Status: Accepted, 2026-12-11 (approved in the MIR-601 spec merge)
- Supersedes: nothing. It closes the entrance ADR-0008's one-branch topology and ADR-0048's
  promotion read from, and it leaves both decisions standing.

## Context

The Factory can describe a ticket completely and still never reach it. A ticket's position says
where it sits, its assignee says whose turn it is, and `routes/table.json` says what may happen next
(ADR-0048). Every one of those facts is about a ticket already inside the graph. The graph has one
entrance — promotion — and promotion is a read of an epic's children (`scripts/promote.js:15-27`).

Nothing else watches a ticket. `backlog` dispatches nothing, and no recipe, run or schedule reads a
ticket that has no parent and no position change. So a ticket created without a parent is inert from
the moment it exists: on 2026-12-11, MIR-592, MIR-593 and MIR-598 were filed with a planned owner,
zero comments and no pull request, and no run was ever scheduled for any of them; MIR-248 and
MIR-490 had sat parentless in `todo` since 12-08. The only door left open to those tickets was a
human who already knew they existed.

The opposite door was open too, for bodies. The issue template has a renderer, and the renderer's
only live call carries `enforce: false` (`scripts/route.js:410`), so every real body was freehand
prose against budgets that never bound. A ticket could be created by any editor with any shape and
any base.

Two rules collide in the platform and only one of them is a route. A ticket's parent is a native
fact: it is what a sub-issue read returns and what a stage barrier is materialised from. A ticket's
body and its base are prose in that same record. Making the entrance a recipe is making both
readable at creation instead of discoverable later.

## Decision

**`just file` is the only creator of a ticket.** It renders `routes/issue.md` with `enforce: true`
and it refuses before any write when `--parent` or `--stage` is absent. It requires a title, a
planned owner, a repository and a base, writes `Repo:` and `Branch:` always, and completes with the
platform's own create — project, parent, stage and assignee in one call. There is no second creator,
no `just ticket` alias, and no wrapper that skips the parent check.

**A ticket is a child of the ticket that created it.** The parent is not a preference, a label or a
convention; it is the edge that makes the ticket reachable, and the stage is the position in the
epic's order. A ticket created with an absent parent is therefore not a ticket this catalogue can
reach, and the creator cannot emit one.

**Adoption is not a creation path.** A ticket that predates this rule is adopted by a parent and a
stage written on it, once, by the Planner. It does not re-enter the creator, does not acquire a
rendered body, and does not become evidence that a second door exists. The three tickets this epic
adopted keep their freestyle bodies, and the audit's body lint names them as the declared
allowance.

**The same parser lints a live body.** The creator's renderer is exported, and `just audit` puts
every live body through it. The writer and the detector cannot disagree about what a valid body is,
and a ticket created before the door closed is visible as drift rather than assumed to be fine.

**A parentless ticket is drift unless the human seat owns it.** The human is the pull-based lane:
their tickets are driven by them and are not reached by a promotion. Without the exemption two
human-owned epics and the one re-triage ticket this slice files would be permanent audit lines; with it, a
parentless ticket owned by an agent seat is a line the next run reads.

## Consequences

- `just promote` is total over the tickets it can see, because a ticket it cannot see cannot exist
  after this lands. The promotion read does not change; the creation rule does.
- The ticket body becomes a rendered artefact with four sections and four budgets, and a body that
  fails them is refused at creation instead of reviewed later.
- The three adopted tickets and this epic's own filed children carry freestyle bodies that the new
  lint names. The allowance is keyed and closed: nothing can be created without `just file`, so no
  new member can join it.
- A creation outside the recipe is drift with a name. The audit prints it, and a finding becomes a
  child of the ticket that found it — never a repair inside the report.
- The platform's own creation UI and the CLI's `issue create` still exist and still work; the rule
  is the catalogue's, enforced by review and by the audit, not by a platform restriction.
- Reversibility: the recipe and the enforcement can be removed by an ordinary spec, and the audit's
  check with them. What does not reverse is the boundary in time: a body written after this lands
  was written against a rule, and a body written before it is the allowance.

## Alternatives rejected

- **A native issue template.** The platform has none. Its creation builder carries fields, not a
  rendered body with budgets, so the writer has to be a recipe over the repository's template.
- **A parent check in the audit instead of the creator.** A detector that reports an unreachable
  ticket is a detector that let it be created. The audit still names a parentless ticket, because
  the rule must be visible from outside the writer — but the door is what closes.
- **Re-rendering the existing bodies to the new template.** A body is the scope a seat was handed
  and the acceptance a reviewer reads; rewriting one after publication changes the contract it
  carries. The allowance is smaller than the rewrite and is closed by the door.
- **A per-ticket `parent:` field in the body.** The parent is a native relation the platform
  already stores, reads and materialises a stage barrier from. A prose copy would be a second
  carrier with no resolver.
