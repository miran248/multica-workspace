# The up-to-date head on `main`

`integration: MIR-458` — forked from `main` at `9b591fa`. The spec is delivered under this
topology, so the record is what a rework and a later reader check against.

Accepted 2026-12-05. Approval is the merge of this spec's pull request into `MIR-458`, which
completes MIR-460 and approves the published set — MIR-462 in stage 2 and the final-stage release
child MIR-463. MIR-458 is the epic. ADR-0037 records the decision; the guide gains the step, the
confirming read and the shape of the read's record, and holds no live value. Nothing in the graph
changes and this slice supersedes nothing.

## Problem Statement

**The guide names the requirement and not the step.** *Repository prerequisites* in
`docs/apply.md` lists four expected facts, one of which is **"Require branches to be up to date"
on `main`**. On this repository the other three hold and that one does not: the parent epic's read
at `2026-12-05T19:16:34Z` holds auto-merge off, automatic head-branch deletion on, the project
binding present, and `main` carrying neither protection nor a ruleset. An operator who wants to
close that gap has the guide's "on" and nothing else: not which carrier to use, not which check to
require, not how the requirement is switched on inside GitHub, and not how to confirm it took.

**The step has a trap the guide does not name.** GitHub carries the requirement inside "Require
status checks to pass", so a check must be selected — and the required check has to have run
against the branch once before GitHub offers it. It also carries the requirement in two forms:
a branch protection rule and a branch ruleset. A ruleset-governed branch answers
`404 Branch not protected` on `branches/main/protection` while the requirement is fully in force,
so the read the guide never states is exactly where an operator can record a false absence — or a
later reader can believe one.

**The read has no home and no shape.** The read above lives in the parent epic's body and journal,
in the tracker. Nothing states the shape of a read or where a read belongs, so the next operator,
and the next iteration that compares, must re-derive both what the repository should carry and
what the last read found. It cannot move into the catalog: this repository is anonymous by
contract and a test enforces it — no consumer workspace name, no live id, no absolute path — and
ADR-0021 keeps live state out of approved documents entirely. So a read has to live where live
state already lives, and the catalog can only state its shape.

**The catalog cannot close the gap, and must not pretend to.** Repository settings are not in Git,
a sync cannot read them without credentials the catalog does not hold, and the guide's own claim
is that the catalog asserts the expected state and verifies nothing. The requirement is therefore a
person's step and a person's read; what the catalog owes is that both are written down, that the
read is comparable, and that an absent requirement is reported rather than parked.

## Solution

Write the step the operator performs, the read that confirms it, and the one shape a read is
recorded in — then leave the graph, the expected state, the anonymity and the catalog's
no-verification claim where they are.

- **The prerequisite gains its carriers.** `docs/apply.md` states that the requirement is a branch
  protection rule on `main` or a branch ruleset targeting `main`, enforcement active, with the
  repository's own check required — the workflow's `name:` or its job's `name:`, which is
  `validate` in this repository — and *Require branches to be up to date before merging* on. The
  carrier is scoped to `main` alone: the integration branch stays unprotected, because a rule that
  also matched it would gate a spec PR and every ticket PR, which run no check and cost no run.
- **The confirming read names both endpoints.** `repos/{owner}/{repo}/branches/main/protection` for
  the protection carrier and `repos/{owner}/{repo}/rules/branches/main` for the ruleset carrier;
  either satisfies the requirement, and a 404 on protection is not evidence of absence. The read
  reports which carrier answered.
- **A read is recorded on the epic that owns the repository, in one shape.** One dated record per
  read — when, which repository, the four facts with their values, the project binding, who read
  it, and, when the requirement is present, who applied it with the read that confirmed it —
  appended as a comment and never edited. The newest record is the baseline the next read compares
  against; the guide states the shape and the rules and carries no value.
- **An absent requirement is an operator delta.** Named setting, lane `host: human`, recorded with
  the read: never a park, never a fix a run attempts, never a reason to hold a green merge. A later
  applied read is a new record, not a correction of the old one.
- **The epic's acceptance is the close-time read.** One read after the release merge either reports
  the requirement on through either carrier with the other three facts unchanged — the epic is
  accepted on it — or reports the operator delta with the setting named and `host: human`, and the
  epic is accepted with that delta. The read is recorded in the same shape, so the next comparison
  has its baseline.
- **What must not change is asserted, and pinned.** The four prerequisite rows, the CI trigger
  rows, both named *Edge cases* entries, *Release order* and the *Live acceptance* row "no
  serialization" keep their wording; the catalog keeps its anonymity and records no live value; no
  script reads a repository setting and no test double simulates branch protection.

## User Stories

1. As an operator, I want the guide to name both carriers of the up-to-date requirement, so that I apply the one my repository already uses.
2. As an operator, I want the required check named, so that I do not turn the requirement on with no check selected and believe it enforces something.
3. As an operator, I want the carrier scoped to `main` alone, so that I do not gate the spec PR and every ticket PR by accident.
4. As an operator, I want the confirming read spelled out for both carriers, so that a protection 404 does not read as absence.
5. As an operator, I want the step stated as a step a person performs with its lane, so that no run is expected to write account-level settings.
6. As the next operator, I want the last read recorded on the epic that owns the repository, in a shape I can read, so that I compare against it instead of re-deriving it.
7. As the next iteration, I want the newest read to be the baseline, so that a comparison is a read of two records and not a fresh derivation of the expected state.
8. As the epic's owner, I want a close-time read that accepts either outcome, so that an unapplied setting is reported as a delta instead of parking the programme.
9. As a reviewer, I want the guide's expected state, the catalog's anonymity and its no-verification claim pinned, so that this slice cannot quietly turn the catalog into a settings checker or a live register.

## Implementation Decisions

**D1 — The step is written to be performed, once, by a person.** *Repository prerequisites* gains a
subsection for the up-to-date requirement: the carriers, the check, the switch, the scope, and the
sentence that it is account-level, lane `host: human`, never written by a run. It sits under the
guide's existing "The catalog cannot set repository settings, so an operator owns these" preamble,
so it adds a procedure to a rule the guide already states rather than a new rule.

The check is named as the repository's own — the workflow's or job's `name:` in its `main`-filtered
workflow; here that is `validate` (`push: branches: [main]` and `pull_request: branches: [main]`),
which is what puts the check in GitHub's picker. An adopting repository substitutes its own; the
guide says so once and enumerates nothing.

**D2 — The carrier is either one, and the read knows the difference.** A branch protection rule and
a branch ruleset are equivalent for the one thing release order reads — a stale or dirty release
base fails — and a repository may already use either. So the step accepts both and the read checks
both. This is what keeps the guide honest: a ruleset-governed branch returns 404 on the protection
endpoint, and a guide that named only that endpoint would teach every reader a false negative.

**D3 — The record lives on the epic that owns the repository, in one shape.** A read is recorded as
a dated comment on that epic, in this shape:

| Read at (UTC) | Repository | Allow auto-merge | Delete head branches | Up-to-date on `main` | Applied by | Project binding | Read by |
| --- | --- | --- | --- | --- | --- | --- | --- |

`Applied by` is filled only when the requirement is present: it names who set the carrier and the
read that confirmed it, with the date of that read. It is the field the epic's acceptance reads —
the step is recorded "with the setting named, `host: human` as its lane, and who applied it with
the read that confirmed it" — and a shape that carried only *absent* or *present* would have no
carrier for the clause once the slice freezes. When the requirement is absent the field reads
`—`, and the read is the operator delta rather than an application.

Three rules go with it. Records are **appended and never edited** — a later read is a new record,
so the earlier one stays as evidence of what was true on its date and a delta an acceptance cites
is never erased. The **newest record is the baseline**: the expected state comes from the guide's
tables, the last observed state from the newest record, and nothing is re-derived from a live query
before the comparison. A read of **one repository** is recorded on that repository's epic, so two
slices about two repositories never edit one register.

The home is the ticket rather than the guide for three reasons. The catalog is anonymous by
contract — a test fails on any consumer workspace name, live id or absolute path — and ADR-0021
keeps live state out of approved documents, so a row with a repository and a date cannot live in
`docs/apply.md` at all. The epic that owns the repository is already where the operator step, the
read that found the gap and the acceptance that closes it are recorded, so the record sits with its
own evidence. And comments are append-only by construction, which is the rule a register needs.

The shape lives in the guide instead, because the shape is a rule: an operator choosing the step
should see what a read looks like and where it goes before deciding what to apply. The guide
carries no live value — no repository name, no id, no date — so the anonymity contract and
ADR-0021 both hold.

**D4 — A gap is a delta, never a park.** The guide already says it for release order ("a repository
without the requirement is an operator delta to report, not a gap to fill") and this slice states
it beside the record's shape. Three consequences are explicit: no run writes the setting; a green
merge is never held for it; and an unapplied requirement does not keep the epic open — the epic's
acceptance names the delta and cites the read that found it.

**D5 — The close-time readback accepts either outcome.** At acceptance the Planner reads the
repository once more, after the release merge. Requirement on through either carrier, required
check present, the other three facts unchanged: the epic is accepted on the read, and the record's
`Applied by` names who set the carrier with the read that confirmed it, so the acceptance's "who
applied it" clause has a carrier. Requirement still absent: the epic records the operator delta —
the setting, the carriers read, `host: human` — and is accepted with it. Either read is recorded
in the shape from D3, so the next comparison has a baseline. Neither outcome is a park, a new epic
or a cancelled ticket, and neither needs a post-release commit: the record is a comment, so the
freeze (ADR-0019) leaves it untouched.

**D6 — What must not change, and the pins that hold it.** The four prerequisite rows including
"Require branches to be up to date on `main` | on", the two CI trigger rows, *Edge cases* "Auto-
merge stays off" and "Branch cleanup", *Release order* and the *Live acceptance* row "no
serialization" keep their text: this slice adds a procedure, a read and a shape, and rewrites no
expectation. `tests/factory-workflow.test.js` already pins the prerequisite row and both trigger
shapes against `docs/apply.md`; that pin is the assertion, and the delivery keeps it green
unchanged. The anonymity test keeps standing: the guide gains no consumer name, no live id and no
dated value. `tests/docs.test.js` gains the new pins: the step names both carriers and the required
check and scopes the carrier to `main`; the record's shape, its applier field and its three rules
are stated; and the delta rule carries `host: human`. Nothing else is added — no settings check in
`scripts/`, no sync-time read, no protection route in `tests/support/platform.js`, no new schema
field.

**D7 — The human's step is not a ticket.** A ticket for it would need `has-human-implementer` to
route to `human_progress`, and that label is not on the epic; its column's delivery is a reviewable
pull request, and a settings write has none. The graph has no lane for a diff-less human step, and
inventing one is a graph change this slice must not make. The guide's own rule is what is left: the
step is recorded with its lane and reported, never filed as work no run can start or verify.

**Not built.** No settings write, no catalog read of repository settings, no sync-time check, no
simulated branch protection in the test double, no new document beyond this spec and its ADR, no
new label, no graph or status change, and no live value anywhere in the catalog.

## Testing Decisions

The suite is offline and stays offline: the platform is a stateful test double and no workspace or
credential is needed. What is pinned is text and absence.

- `tests/docs.test.js` asserts the step: `docs/apply.md` names both `branches/main/protection` and
  `rules/branches/main`, states that a protection 404 alone is not absence, names *Require branches
  to be up to date before merging*, names the required check as the repository's own, and scopes
  the carrier to `main` so the integration branch stays unprotected.
- The same file asserts the record: the shape's columns, the append-only rule, the newest-record
  baseline, and the operator delta with `host: human`.
- The same file carries the negatives: `docs/apply.md` states the catalog cannot read repository
  settings and reports a gap rather than filling it, and no script gains a settings read — the only
  validate entry stays `node scripts/config.js`.
- `tests/factory-workflow.test.js` keeps its existing assertions on the prerequisite table and the
  two trigger shapes, unchanged. The delivery's diff does not touch it; a red pin there is a
  rewording of an expectation, which is the defect this slice exists to avoid.
- `tests/anonymity.test.js` is untouched and must stay green: the delivery's sentences are about
  shape, never a repository, an id or a date.
- The live acceptance below is not in the suite: the platform cannot read repository settings, so
  the only honest evidence is a read a person performs and records.

## Live acceptance

Run after the release merge, by the Planner, as the epic's acceptance readback.

| Scenario | Shape | Expected evidence |
| --- | --- | --- |
| applied | the operator sets a protection rule or a ruleset on `main` requiring the repository's own check, strict | the close-time record shows `strict_required_status_checks_policy` or `required_status_checks.strict` true with the check required, the other three facts unchanged, and `Applied by` naming who set it with the confirming read and its date; the epic is accepted on that record |
| not applied | the operator has not set it by the close | the close-time record shows the requirement absent on both endpoints; the epic is accepted with an operator delta naming the setting, both endpoints read, and `host: human`; no park, no new epic, no ticket |
| the register answers | a second read after the first | the first record is unchanged, the second is dated later, and the newest is the baseline the next read compares against |
| asserts, verifies nothing | the release head | `just validate && just test` green, anonymity included; no script reads a repository setting; the guide's expected tables and the *Live acceptance* row "no serialization" unchanged |
| the carrier's scope | a read of the integration branch | the integration branch carries no protection or ruleset: the carrier is `main`-scoped, and the spec PR and ticket PRs into the branch stay ungated |

## Out of Scope

- **Writing the setting.** It is account-level operator state; no run writes it, and no ticket is
  filed to make a run try. A gap is reported, never filled by the catalog.
- **The sibling repository.** The second repository is `MIR-459`, a sibling epic filed by the same
  loop iteration; its read, its step and its record are that epic's own spec run's business. The
  record's home is per repository, so neither slice edits the other's register.
- **The loop container's mechanism** — `has-loop`, its charter, its wakes, the `drill` entry, and
  its journal's own wording — which arrives only through an ordinary epic with a human spec merge.
  This spec adds no rule to the loop and reads its journal as it stands.
- **A catalog settings check, a sync-time read, a protection simulation in the test double, a live
  register in `docs/`, or a schema field for either.** The catalog asserts the requirement and
  verifies nothing, and it holds no live identity; this slice keeps both claims true rather than
  testing around them.
- **Rewriting the expected state.** The prerequisite row, the trigger rows, *Release order*, both
  named *Edge cases* entries and the *Live acceptance* row "no serialization" stand as written.
- **Protecting the integration branch**, or any rule that could gate a PR into it.
- **A graph change**: no status, column, handler, label or wake is added or amended.

## Proposed breakdown

The spec run publishes every child but stage 1 in `backlog`, under the epic, in stage order; the
final-stage release child was created last and is the only path to `main`. Stage 1 is this ticket,
whose spec PR carries this breakdown. Stage 2 is serial before stage 3 because the release verifies
what stage 2 landed. Stage 1 owns the spec and the ADR; stage 2 owns the guide change and its pins;
the release's `Touch:` is their union.

| Stage | Ticket | Assignee | Delivers |
| --- | --- | --- | --- |
| 1 | MIR-460 — Spec: the operator state on this repository | Planner | This document, ADR-0037, the published set and the spec PR into `MIR-458`; its merge approves the spec and the set. |
| 2 | MIR-462 — Record the up-to-date requirement and the operator read in the guide | Implementer | The *Repository prerequisites* step with its two carriers and its confirming read, the record's shape and its three rules beside it, the delta rule, and the documentation pins. `host: none`: the human's application is recorded, not delivered by this ticket. |
| 3 | MIR-463 — Release MIR-458 to main | Release | The release PR as one squash, the repository's checks at the release head, and the merged children it contains. |

## Further Notes

**Why the record is on the epic and not in the guide.** The guide is anonymous on purpose: it
ships as a catalog any workspace can adopt, a test refuses a consumer name, a live id or an
absolute path, and ADR-0021 forbids live state in an approved document. A dated row naming a
repository, a project binding and a reader is live state of the most perishable kind, so it cannot
go there — and putting it in a new document would be the same violation with an index entry. The
epic that owns the repository is where the step, the gap and the acceptance already live, and the
tracker's comments are append-only, which is the register's one structural requirement.

**Why the shape is still in the guide.** A rule an operator cannot see is a rule an operator
re-derives. The guide is what someone opens to decide what to apply, so it states what a read
looks like, where it goes, and how a later read uses it — and states it without a single live
value, which keeps the anonymity contract intact.

**Why records are appended rather than reconciled.** The alternative is a register that states the
current state and is rewritten as it changes. That erases the delta the epic's acceptance cites,
and it makes every read a write against a live-value line. Appending keeps each record true for its
date and makes the comparison the only operation — which is exactly what the next operator and the
next iteration do.

**Why the two carriers are one rule.** Release order needs a stale base to fail; it does not care
which GitHub feature fails it. Writing the requirement as "branch protection, strict" would
declare a repository that uses a ruleset non-compliant while it enforces the same thing, and
writing it as "a ruleset" would break every repository already using protection. Naming both and
reading both is the smallest honest statement, and it is the statement that makes a record
unambiguous about which one answered.

**Why the check must be named.** "Require branches to be up to date before merging" without a
required check is a switch that enforces nothing, and GitHub's UI lets it be reached with no check
selected. Naming the repository's own check closes the gap between the guide's "on" and an
operator's half-applied rule.

**Why nothing verifies it.** A verifier would need GitHub credentials in the catalog, a network
call in `just validate`, and a repository setting in the test double — three things the catalog
does not have and should not gain for one prerequisite. The guide's contract is that the expected
state is asserted and a deviation is reported; this slice makes the report comparable instead of
inventing a checker.

**Reversibility.** Every judgement here is prose plus documentation pins: the step and the read can
be reworded, the shape's columns changed, or the shape moved, by an ordinary spec. Nothing in the
graph, the schemas or the sync moves, and the one live fact — the absent requirement — is already
recorded on the epic, so a later reader can tell what this slice found and when.
