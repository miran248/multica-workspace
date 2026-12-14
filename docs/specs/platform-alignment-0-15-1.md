# Platform alignment with Multica 0.15.1

`integration: MIR-766` — the epic's branch, cut from `main` at `357fe1e` (MIR-759's release squash,
`#204`, the head the kickoff read). `issue: MIR-767` — the epic's stage-1 spec child, iteration 1 of
MIR-766. The merge of this page's pull request into that branch approves this record and the set at
the end. The set: this child in stage 1, two drill children in stage 2, one delivery child in stage 3,
two delivery children in stage 4, and the closing pair — the release in stage 5 and its verification
in stage 6 — every later stage published `backlog` with its planned owner.

`deployed-surface: none`. The artefact is the catalogue on `main` at the release's merge sha: the
0.15.1 floor, the platform-owned workarounds deleted or rewritten, the wake, stop and
`no_agent_route` readings, and the alignment record with the trial's evidence.

Accepted 2026-12-14. Approval is the merge of this page's pull request into `MIR-766`, which approves
the spec and the published set together. Nothing here is edited after that merge; a changed decision
is the next iteration's spec.

## Problem Statement

Multica 0.15.1 released on 2026-12-14 and moved several behaviours the Factory had worked around,
left untested, or encoded as its own mechanism:

- **Queued runs follow the issue's state** — a queued run follows the issue's status and assignee, a
  workflow handoff coalesces its run, a handoff racing a claim runs the entered step once, and
  promotion out of `backlog` reuses a waiting run (#12688, #12707, #12649).
- **A comment that triggers no agent is reported** as `no_agent_route` (#12671), where the Factory's
  member-mention gate and its non-dispatch comments deliberately start nothing.
- **An abnormal ACP stop reason fails a run** instead of reporting `completed` (#12603), where the
  Factory's terminal-run guard and audit classify only "a comment-started run ended without a record".
- **Steps can route by their instructions** with `{{status:<key>}}` references and
  `multica workflow handoff set --route-by-instructions` (#12670), and `multica project create
  --workflow` binds a workflow at creation (#12547, issue #12546). Per-thread concurrency (#12537)
  was reverted in the same release (#12708).
- **The CLI floor is still 0.14.3** in `templates/default.json` and the four prose carriers, while
  the host is on 0.15.1 and the sandbox image still pins `multica_version: 0.14.3` in
  `miran248/multica-sandbox` — the live walks can only read 0.15.1 where a 0.15.1 CLI runs.

The Factory's own history says why this cannot be decided on paper: the last four verification
defects were live platform contracts hidden by test doubles (wakeup `--instruction`, the live
`issue_field`/`assignee` condition shape, runtime final-answer delivery, close destination). The
same risk applies here — especially to which queued runs coalesce — so the alignment is decided on a
live walk and the platform's own shapes, and no double or pin is rewritten before a live walk passes.

Two questions were carried in the epic body and have no answer yet: whether platform step routing can
replace any `routes/table.json` row, and whether the pre-MIR-573 near-twenty-status graph (17 status
keys over 19 steps, 14 custom) buys anything under 0.15.1's handler and instruction model. The trial
produces the evidence both answers rest on.

## Solution

Five movements, each with the alternative it rejects:

- **The floor moves to 0.15.1 in one pull request.** `templates/default.json` and the four prose
  carriers that state it move together, while the suite keeps deriving every version from the
  declaration. The release and verification readback name the CLI and every bound runtime against
  the declared floor, and a runtime still below it is recorded as a refusal, not a convergence.
- **One route vocabulary stays, and the trial is its live falsifier.** `routes/table.json` and the
  seven built-in positions remain the Factory's routing; the trial exercises a throwaway handler
  workflow end-to-end and records, per row, whether a step handler can express the Factory's
  event-keyed `(from, event) → (to, role)` transition, its derived roles and the one-record-one-
  mention starter. A row moves only if all three hold; otherwise the per-row refusal and the
  seven-position decision are recorded in a new ADR, and the next iteration's spec, not this one,
  would carry any move.
- **The platform's semantics replace the Factory's workarounds where the drill proves it.** The
  record's one mention remains the starter and one record remains the transition's whole write, but
  a suppression or write-order workaround the drill shows 0.15.1 now coalesces or owns is deleted;
  one it shows is still needed stays. `no_agent_route` is a diagnostic, never a route; an abnormal
  stop reason is named in the `stuck` note the terminal-run guard writes; the wake shapes and the
  new platform reads are adopted only where they replace an existing Factory read.
- **The alignment is recorded once.** A new ADR carries the adopted semantics, each deleted or
  retained workaround with its refused alternative, the trial's per-row reading, the seven-position
  decision and the floor; the guide, glossary, shared contract, role briefs, skills and apply
  instructions cite it and never restate the route table.
- **The set is proved live before the release and accepted on the released head.** Two drills on the
  `general` seat (the host runs 0.15.1) gather the evidence on throwaway objects; the delivery
  children carry the catalogue; the release lands one squash on `main`; the verification reads the
  released head and records the verdict the epic is accepted on.

## Non-goals

- **Any new status, route row, event, label, property, wake purpose, router or second routing
  carrier** — the platform owns the behaviours, `routes/table.json` stays the one vocabulary, and no
  status is added in this iteration; restoring the pre-MIR-573 statuses is refused here with its
  reason and reopening condition recorded, not silently revisited.
- **The harness image bump in `miran248/multica-sandbox`** — [MIR-768](https://multica.ai/miran248/issues/MIR-768),
  the live `general` seat's ticket in the other repository; this epic reads its result and never
  touches that repository.
- **The split verification (verify before release) design, the loop's rules, and per-thread
  concurrency** — the first is agreed but has its own spec, the loop already has its spec and
  sections, and #12708 reverted per-thread concurrency in 0.15.1 so nothing here assumes it.
- **Rewriting merged ADRs or specs** — a superseded rule is amended by dated section or superseded by
  name in this epic's new ADR; accepted records keep their text.
- **Any repository other than `miran248/multica-workspace`, and any change to `main` outside this
  epic's closing release** — one repository, one integration branch, one release squash.
- **A standing drill project, a production deploy or a second read path** — throwaway objects are
  archived and deleted; `deployed-surface: none`; observability is adopted only where a platform read
  replaces an existing Factory read, and `just measure` keeps its one method.

## Design

The change sits behind four existing seams and adds none: the platform boundary (`scripts/platform.js`
and the `multica` CLI), the route table with its two executors (`just route`, `just promote` and
`just close`), the wake declaration (`templates/declared.json` with `just wake` and `just audit`), and
the catalogue's prose and pins. No new module, recipe, status, route row or wake purpose is built.

- **The floor seam.** `templates/default.json`'s `platform.floor` is the one declaration; the four
  prose carriers and the guide state it as documentation; `tests/support/platform.js` already builds
  `declaredFloor`, `belowFloor`, `aboveFloor` and `floorSentence` from it, and the resolver reads the
  syncing CLI and each bound runtime's `metadata.cli_version` against it before any plan or write.
  The delivery is a carrier sweep and a live readback, not a mechanism. The deletion test: revert any
  carrier to 0.14.3 and the suite's floor sentence fails; point the resolver at a 0.14.3 runtime and
  it refuses before the plan.
- **The routing seam.** `routes/table.json` is the only route vocabulary and a row is `(from, event)`,
  its target status and its role; `owner`, `author`, `previous`, `human` and `none` resolve from the
  ticket or its named records, not from a handler. The trial's seam is a throwaway workflow's
  handler step and its rendered brief, read through the platform's own workflow, run and timeline
  surfaces. The pattern it follows is the MIR-574 dispatch drill and MIR-586's shipped seven-position
  graph: measure what starts a run and what a step carries before changing a carrier. Deliberately
  not built: a step handler, route-by-instructions, a status-as-lane or any second router in the
  Factory's own workflow, and no route table or role parser changes until the trial names what a step
  can express.
- **The workaround seam.** `scripts/route.js`, `scripts/promote.js` and `scripts/workspace.js` derive
  the record's one mention as the starter and suppress the position and role writes with
  `--no-start`; `scripts/wake.js` and `scripts/audit.js` read runs and timelines for the guard,
  missing-row check and wake reconciliation. The drill's named cases are the acceptance evidence for
  every deletion or rewrite: a coalesced handoff, a claim race, a backlog promotion reuse, a member
  mention's `no_agent_route`, an abnormal `failed` run and a silent `completed` run. The deletion
  test: every removed suppression or order step has the drill case that proves it redundant, and a
  kept one has the case that shows a second run if it is dropped.
- **The record seam.** The new ADR is additive; any accepted decision whose rule changes gains a
  dated amendment or a named supersession, and `tests/contracts.test.js` / `tests/factory-workflow.test.js`
  / `tests/docs.test.js` follow the moved prose rather than restating it. Deliberately not built: no
  second declaration of the floor, the wake set, the route table or the trace vocabulary; no change
  to the two templates or the seven positions.

## User Stories

1. As the repository owner, I want the catalogue to declare Multica 0.15.1 as its platform floor in
   one pull request, so that an older CLI or bound runtime refuses before writing instead of syncing
   a contract it cannot run.
2. As the repository reviewer, I want every carrier of the floor number to move with the declaration,
   so that no prose still promises 0.14.3 while the constant says 0.15.1.
3. As a test maintainer, I want the suite to keep deriving below- and above-floor versions from the
   declaration, so that the bump costs no literal edit in a second place.
4. As an operator, I want the refusal to name both sides and each failing role, so that a runtime
   skew is visible before any plan or write.
5. As the Planner, I want the sandbox CLI and the host CLI's different versions recorded as they are,
   so that the live walk runs where 0.15.1 actually runs and the catalogue does not claim what it
   did not read.
6. As the release lane, I want the released-head readback to state whether the CLI and every bound
   runtime meet the floor, so that the epic is never accepted on an assumption about the image.
7. As the repository owner, I want the image bump kept in `miran248/multica-sandbox` as its own
   ticket, so that this epic reads its result and touches one repository.
8. As the Planner, I want a throwaway project and workflow with a real agent or squad handler, so
   that `route_by_instructions` is exercised rather than normalized away on a handler-less step.
9. As the Planner, I want a handler step's rendered brief read back with its `{{status:<key>}}`
   references, so that the trial shows what a step's instructions can actually carry in 0.15.1.
10. As the Planner, I want to know whether 0.15.1 persists `instructions` on a real handler step, so
    that the Factory's workflow description is not changed on a 0.14.3 assumption.
11. As the Planner, I want the trial's handoff, queued-run and coalesce behaviour recorded with run
    ids and timeline entries, so that the routing question is decided on the platform's evidence.
12. As the Planner, I want the trial's wake and audit readings recorded, so that the Factory's wake
    declarations can be checked against what a handler workflow stores.
13. As the Planner, I want each `routes/table.json` row tested against the trial, so that the record
    carries a per-row answer instead of an unread feature.
14. As the Planner, I want a row to move only if a step can express its event-keyed transition, its
    derived roles and its one-record starter, so that the refusal has named conditions rather than a
    preference.
15. As the Planner, I want the near-twenty-status option answered from that trial, so that restoring
    the pre-MIR-573 graph is a recorded decision or a recorded refusal, never a drift.
16. As a future maintainer, I want the condition that reopens the routing decision written down, so
    that a later platform feature reopens it by its own evidence and not by taste.
17. As the Planner, I want a live Factory walk on a throwaway project, so that the `promoted`,
    `claimed`, `delivered`, `pass` and `pass-nopr` rows are re-proved under 0.15.1.
18. As the Planner, I want two drills in one stage on the host seat, so that the routing trial and
    the platform-semantics walk run in parallel and neither blocks the other.
19. As the Planner, I want one record's one mention proved to start exactly one intended run, so that
    a queued-run or handoff change never turns a record into a duplicate or a lost starter.
20. As the Planner, I want the drill to name which writes now coalesce and which suppression is still
    needed, so that a workaround is deleted on evidence and a needed one is not deleted by fashion.
21. As the Planner, I want the `claimed` position starter and the `--unassign --no-start` exception
    read live, so that a CLI change is reflected rather than remembered.
22. As the Planner, I want the revision re-read before the first write kept, so that a board that
    already moved still refuses the row with nothing written.
23. As a seat, I want `no_agent_route` treated as a diagnostic only, so that a member mention or a
    non-dispatch comment is not read as a failed route or a missing run.
24. As the terminal-run guard, I want an abnormal ACP stop reason named in the `stuck` note, so that a
    failed run and a silent completed run are distinguishable on the ticket.
25. As the audit reader, I want the abnormal stop and silent completed cases each fixtured, so that
    the classification is pinned rather than inferred from a ticket's position.
26. As the wake recipe, I want the heartbeat, park-release, guard and conflicts shapes checked against
    the live 0.15.1 shapes, so that a create, update or no-op still agrees with `just audit`.
27. As the audit reader, I want `templates/declared.json` to stay the one wake declaration, so that a
    changed field is adopted in the recipe, table and double together.
28. As the drill runner, I want `multica project create --workflow` used where a project is created,
    so that the two-step create-then-set path is retired where it can be.
29. As the Planner, I want the drill to observe whether `pr_automation` still closes a container on a
    branch merge, so that the existing workaround is either confirmed or reported upstream by its
    evidence.
30. As the Planner, I want the new platform reads (run transcripts, full activity history, wakeup
    scans, CLI resolve-skip and batch/claim changes) checked as replacements, so that no second read
    path is invented.
31. As a maintainer, I want an adopted platform read to replace an existing Factory read in the same
    ticket, so that `just audit`, `just ticket` and `just measure` each keep one path.
32. As an Implementer, I want the floor sweep separate from the semantic adoption, so that the floor's
    one-PR carrier rule is respected while the semantics land on the drill's evidence.
33. As an Implementer, I want the code adoption and the records ticket separate, so that scripts and
    fixtures do not collide with prose and its phrase pins.
34. As a reviewer, I want the alignment's new ADR to list each deleted or retained workaround with
    its refused alternative, so that a gap is visible as a missing entry rather than a debate.
35. As a reviewer, I want the guide, glossary, shared contract, roles and skills to cite the record
    and the route table, so that no second routing vocabulary survives.
36. As the release lane, I want one squash carrying the release ticket's key and the full suite green
    at the released head, so that the alignment lands on `main` in one reviewable commit.
37. As the general seat, I want the released catalogue verified live on throwaway objects, so that
    the epic closes on a verdict rather than a claim.
38. As the verification, I want a throwaway project that proves one record's one mention, the guard's
    stop classification, the wake reconciliation and the ADR's trial reading, so that the acceptance
    is evidence at the exact released sha.
39. As the epic, I want a `pass` verdict to accept it or a `defect` verdict to file the next
    iteration, so that the programme advances only on live evidence.
40. As a future maintainer, I want the rejected alternatives and the reopening conditions recorded in
    the ADR, so that the next platform release does not re-argue them from memory.

## Implementation Decisions

### D1 — The platform floor is 0.15.1, moved in one pull request by its carriers

`templates/default.json`'s `platform.floor` becomes `0.15.1` in the same pull request as every prose
carrier that states it: `README.md`, `docs/apply.md`'s floor paragraph and its refusal row,
`GLOSSARY.md`'s `version floor` entry and `docs/factory.md`'s platform-floor section. The suite already
derives every version from the declaration — `tests/support/platform.js`'s `declaredFloor`,
`belowFloor`, `aboveFloor` and `floorSentence` — and the fixtures default to the declared floor, so no
test carries the digits. Accepted records that name 0.14.3 as the floor on their date stay as written.

The resolver keeps refusing before any plan or write, `--dry-run` included, against the syncing CLI
and each bound runtime's `metadata.cli_version`, naming the role, the runtime and its version. The
floor is declared as a configuration constant under
[ADR-0043](../adr/0043-the-platform-floor-is-a-configuration-constant.md): a bump is a carrier sweep
and its review, not a new decision. The released-head readback names whether the CLI and every bound
runtime read 0.15.1 and whether `just sync --dry-run` converges; a runtime still below the floor is
recorded as a refusal with the image dependency, never as a convergence.

*Rejected:* holding the floor at 0.14.3 until the image bump is observed on the board. The host is
already 0.15.1, the contract now depends on 0.15.1's semantics, and the refusal is the honest failure
mode; holding the number would let the catalogue carry a rule its carriers no longer describe.

*Rejected:* moving the floor in a second pull request after the semantic tickets. ADR-0043's rule is
one pull request for the number and its carriers, and a partial release of the alignment would land
rules that assume 0.15.1 under a floor that refuses nothing.

### D2 — `routes/table.json` and the seven positions stay; the trial is the live falsifier

The Factory keeps `routes/table.json` as its one route vocabulary and the seven built-in positions
plus the assignee as its one shape. A `routes/table.json` row is `(from, event) → (to, role)`; its
role resolves from the ticket or its named records (`owner`, `author`, the `delivered` record's
`from`, the `stuck` record's `from`, the `human` seat, or `none`), and one record's one mention is the
starter. A platform step handler is status- and handler-based, and its brief names statuses, not
events.

The trial decides whether any row can move. A row moves only if all three conditions are proved on
the live trial:

1. a step can be keyed on the Factory's event vocabulary rather than a status change alone, and the
   rendered brief can distinguish the two without a second table;
2. the row's resolved role survives without a second carrier, including `owner`, `author`,
   `previous`, `human` and `none`; and
3. the one record stays the transition's whole write and its one mention starts exactly one intended
   run, with no duplicate or lost starter.

If all three hold for a row, the move is the next iteration's spec with its design; no row moves in
this iteration. Otherwise the ADR records the refusal per row with the trial evidence. The trial is
still exercised end-to-end either way, because the epic's A3 and A4 rest on that evidence.

*Rejected:* adding step handlers, `route_by_instructions` or `{{status:<key>}}` references to the
Factory workflow on the strength of the release notes. That would be a second routing carrier before
any measurement — the drift class MIR-636 retired — and the trial already has a throwaway project to
measure it in.

*Rejected:* adopting `route_by_instructions` for one "obvious" row (promotion or the gate) while
keeping the table for the rest. A hybrid has two readers for one transition; the trial's per-row
evidence is the only threshold, and a positive finding files its own spec.

### D3 — The near-twenty-status option is refused for this iteration

The seven positions and the assignee remain the one shape. Before MIR-573 the graph carried 17 status
keys over 19 steps, 14 of them custom, each naming a lane in the status; MIR-573 retired that graph
because a column cannot branch on a label and because the conditional routes (promotion, the human
gate, the gate's send-backs and triage) already had a run that reads the ticket. Under 0.15.1 a step
handler binds a status to an agent or squad handler, and `route_by_instructions` reads `{{status:<key>}}`
references — both are status-keyed; neither branches on the twelve events or derives the table's
roles. Restoring near-twenty statuses would add statuses, handlers and status references without
replacing a row, which is a new mechanism where the platform has one.

The ADR records the refusal with the trial's evidence. The condition that reopens it is named: a trial
showing that a status-keyed step handler can replace at least one row's dispatch without a second
routing carrier. No status is added in this iteration, and no approved set is amended.

*Rejected:* restoring the 17-key graph because it "names a lane in the status". The assignee and the
table's role already say whose turn it is; the extra statuses would duplicate that and add a second
place for a lane's handler to disagree.

### D4 — One record's one mention stays the starter; workarounds are deleted only on drill evidence

0.15.1 changes which queued runs coalesce: a queued run follows the issue's status and assignee
(#12688), a handoff racing a claim runs the entered step once (#12707), and promotion out of
`backlog` reuses a waiting run (#12649). The Factory's order — `status --no-start`, `assign --no-start`,
then the record whose one mention starts the run; or the record first, then role, then the bare
position on a `none` row — was built on a 0.14.3 measurement. This spec does not assume it survives
or assume it is redundant.

The live drill's cases decide each workaround: the coalesced handoff, the claim race, the backlog
promotion reuse, the `claimed` row's position starter and the `--unassign --no-start` exception the
CLI refused on 0.14.3. A suppression or order step the drill shows redundant is deleted; one the
drill shows still purchases single dispatch stays. The revision re-read before the first write in
`route.js` and `promote.js` is a board-race guard, not a platform workaround, and stays. The record's
one mention remains the starter on every `mention` row, and `fixed` invariants are re-proved: one
record's one mention starts exactly one intended run; a member mention notifies and starts no run; a
`none` row starts no run from its record.

*Rejected:* dropping `--no-start` or the write order pre-emptively because "the platform coalesces
now". The release notes name the coalescing paths; only the live walk shows which Factory writes are
inside them.

*Rejected:* keeping every suppression untouched because the drill might fail. A workaround the
platform now owns is the duplication ADR-0010 forbids; the drill exists to say which is which.

### D5 — `no_agent_route` is a diagnostic, never a route

0.15.1 reports an issue comment that triggers no agent as a `no_agent_route` warning on stderr. In the
Factory, a member mention on a `mention` row (the `pass` gate), a `none` row's record and any note
comment deliberately start nothing; that is the measured behaviour (case g2), not a failure. A seat
or script therefore treats the warning as diagnostic output: it writes no row, raises no hold, is not
read as a missing run and changes no position. The terminal-run guard's scope is unchanged: it covers
a comment-started run that ended without writing a record, and `no_agent_route` means no run exists
to have ended. The drill records the exact warning shape for a member mention, a comment with no
mention and a `none` row so the reading is pinned.

*Rejected:* making `no_agent_route` a hold or adding a check that every record mention triggers an
agent. The member gate and the `none` rows are designed to trigger no agent; a warning would become a
false block on the human gate.

### D6 — An abnormal stop reason is classified by the guard and audit, with both cases fixtured

0.15.1 fails a run on an abnormal ACP stop reason instead of reporting `completed` (#12603). The
platform's run record now carries the failure and its reason; the guard and audit read that record,
never a ticket's position. A comment-started run that ended `failed` with an abnormal stop reason and
wrote no record is the same missing-record case as a silent `completed` run, and the guard's `stuck`
row names the run and its stop reason in the note (within the note's budget) so the Planner can tell
the two apart. The hold stays `needs-info`; no event, wake purpose or row is added. Both cases get a
fixture in the same ticket that adopts the reading: a `failed` run with its stop reason, and a
silent `completed` run.

*Rejected:* a new wake event or a separate row for a failed run. One missing-record check already
owns the case; the difference is the note's fact, not a second transition.

### D7 — The wake shapes are re-read live and stay declared once

`templates/declared.json` stays the one wake declaration for the heartbeat floor, the park release,
the terminal-run guard and the reviewer's conflicts watch. The drill creates, re-reads, updates and
no-ops those shapes on the throwaway project and records the live condition and event shapes and
required fields. If 0.15.1 changed a required field or a stored condition, the recipe, the declared
table and the test double move together in one ticket, so `just wake`'s create/update/no-op path and
`just audit`'s declared-set read keep agreeing; if no shape changed, nothing moves and the drill
records the no-op. A second rule for one purpose is still refused before any write, and no seat arms
a rule outside the declared set.

*Rejected:* pre-emptively rewriting the wake flags or the declared matcher to a guessed 0.15.1 shape.
The live shape is measured, as the park-release iteration learned at the cost of a verification
defect.

### D8 — `project create --workflow` is used where a project is created; no recipe is invented

0.15.1's `multica project create --workflow` binds a workflow at creation (#12547). The Factory has no
project-creation recipe: an operator creates the project in the documented bootstrap, and the drills
create throwaway projects. Wherever a project is created by that procedure or by a drill, it is
created with `--workflow factory`, retiring the two-step create-then-`project workflow set` path for
new projects. `just sync` still reconciles an already-existing project, because an existing project
has no create call to carry the binding; the drill records whether `project workflow set` still
works under 0.15.1 from a seat's credentials. If it does not (the 403 path the epic names), sync
reports an unbound or wrongly bound existing project as an operator delta for the human lane instead
of attempting the write, and the guide says so once.

*Rejected:* a new `just project` recipe or a project bootstrap in the loop. No Factory recipe creates
projects, and adding one would be a new mechanism for an operator act.

### D9 — Observability and performance are adopted only as replacements

The new reads — run transcripts (#12411), full activity history (#12623), the CLI resolve-skip
(#12559), and the wakeup scan, batch and claim changes — are adopted only where one of them answers a
fact the Factory already reads, and then as the replacement for that read: `just ticket`'s state
line, `just audit`'s timeline, wakeup and run reads, or `just measure`'s one method. No second read
path, cache or measurement is added; `just measure` keeps its five-number block and its one call. The
drill checks which new read answers which fact and names a non-replacement as not adopted.

*Rejected:* wiring a new read beside the existing one "to compare". Two reads for one fact is the
drift the catalogue exists to remove, and a comparison belongs in the drill's one-off evidence.

### D10 — The container close on a branch merge is observed; the workaround stays either way

MIR-649 recorded a merge into an epic's integration branch moving the epic `todo → done` with
`source: pr_automation` (the MIR-640/MIR-636 incident recorded in
[the closing-keyword spec](the-closing-keyword-names-the-right-ticket.md)). The drill observes whether
0.15.1 still moves a container `done` when a PR merges into its integration branch, both with a
plain body and with a body that names another ticket after a closing keyword. The Factory's
workaround stays regardless: an epic's key never appears in a PR title or head, `just pr`'s body scan
refuses a closing keyword followed by any key that is not the head's, only the release merges into
`main`, and auto-complete remains operator state. If the platform still closes a container on a
branch merge, the finding is reported upstream on the epic and ADR-0018's dated amendment carries the
pinned workaround; no owner/admin setting is changed by a run.

*Rejected:* relying on the platform fix without a walk, or turning auto-complete off workspace-wide.
The first assumes an unmeasured fact; the second is owner state and the closing-keyword decision
already refused it.

### D11 — The epic's mode is `has-human-release` only

The epic carries `enhancement` and `has-human-release`; it carries no `has-human-spec` and no
`has-human-implementer`. The spec pull request is therefore the Reviewer's merge at the reviewed head
(the exit rule's act 1 without `has-human-spec`), delivery PRs into `MIR-766` are Reviewer-merged at
reviewed heads, and the release pull request into `main` takes `pass` to the gate and waits for the
human seat — miran, the workspace's approval owner, recorded on the epic as the `human` readback. The
epic's `done` is the Planner's acceptance on the verification's PASS verdict; no run writes a
position or an assignee by hand.

*Rejected:* adding `has-human-spec` for the alignment. The epic's kickoff answer already set the
mode; changing a label mid-set is a kickoff decision, not this run's.

### D12 — The drills run on the host seat; the dependency on MIR-768 is read, not edged

The planner run's sandbox carries CLI 0.14.3 (`multica 0.14.3`, commit `5258ad93a`), while the host
runs 0.15.1; the sandbox image pin in `miran248/multica-sandbox` is still 0.14.3 and
[MIR-768](https://multica.ai/miran248/issues/MIR-768) — the live `general` seat's ticket in another
repository and project — is its bump. The two stage-2 drills are therefore published to the `general`
seat, the one seat that runs the host's 0.15.1 CLI and the one that may create throwaway projects,
control the host, and execute the host's own checks. Their planned owner is `general`; the
promotion's `promoted` row hands them over like any other child.

No child carries a `--blocked-by` edge. The rule is that a cross-slice edge names the dependency's
epic and MIR-768 is a ticket outside this epic with no epic to name; and the stage barrier is the
only intra-epic wait. The dependency is instead stated where it is read: the floor delivery's
`just sync --dry-run` and the release and verification readbacks read MIR-768's result and name
whether every bound runtime meets the floor. A runtime still below 0.15.1 is a recorded refusal, and
the epic is not accepted on A1 until the CLI and every bound runtime read 0.15.1 at the released head.

*Rejected:* filing a blocker on the release or verification child against MIR-768. The edge is
forbidden on the pair and would misname a ticket as an epic; the released-head readback is the honest
place for the external fact.

### D13 — The set, its stages and its checks

Stage 1 is this spec child; its merge approves the spec and the set. Stage 2 holds the two drills on
`general` (parallel, evidence only, no pull request, completing on archived timeline evidence). Stage
3 holds the floor sweep, whose single pull request carries the declaration, all prose carriers and
their tests. Stage 4 holds the two delivery children — the code and fixture adoption, and the records
and contract prose — parallel because the drills decide both and their paths are largely disjoint;
each merges the base before review, and a conflict resolved by changed meaning stops for the human
lane rather than being guessed. Stage 5 is the release onto `main`; stage 6 is the verification that
closes the epic. No child carries a `Blocked by` edge; the stage barrier materialises the waits.

*Rejected:* folding the floors sweep into the semantic delivery. ADR-0043's floor rule wants every
carrier and its test in one pull request, and the semantic tickets depend on the drill's live
evidence; keeping them separate keeps each ticket accepted in one review pass.

## Testing Decisions

The repository runs no CI (ADR-0047), so the offline suite is the regression home, the drills are the
live evidence for the platform's shapes, and the verification is the released-head read on `main`.

- **Good tests compare the external property a reader can see**: the version the resolver reports and
  the refusal it raises with both sides named, the writes a `just route`/`just promote` plan makes
  and the run it starts, the `stuck` note the guard renders for a failed and a silent run, the drift
  lines `just audit` prints for a wake or a record, the exact stored condition shape the wake double
  produces from the recipe's flags, and the rendered brief a trial workflow gives its handler. Not
  private helpers, not a byte count and never a whole file quoted back.
- **Every change gets a negative**: a carrier left at 0.14.3 fails the floor-sentence pin; a double
  reverted from the live wake or run shape fails the create/rerun/guard fixture; a deletion of a
  suppression must have the drill case that fails without it; an abnormal `failed` run and a silent
  `completed` run are separate fixtures; a member mention or `none` row producing `no_agent_route`
  changes no row.
- **Prior art**: `tests/support/platform.js`'s derived floor helpers; `tests/wake.test.js`'s
  `wakePlatform` double with the rerun/duplicate/audit fixtures; `tests/parity.test.js`'s record,
  promotion and route plans; `tests/contracts.test.js`'s phrase pins and declared-wake fixtures;
  `tests/factory-workflow.test.js`'s graph, guide and brief pins; `tests/sync.test.js` and
  `tests/native-dependencies.test.js` for the floor refusal; `tests/docs.test.js` for live links.
- **Modules tested**: `scripts/config.js`/`scripts/workspace.js`/`scripts/deploy.js` for the floor;
  `scripts/route.js`, `scripts/promote.js`, `scripts/workspace.js`, `scripts/wake.js` and
  `scripts/audit.js` for the adopted semantics, the guard and the audit; `templates/declared.json`
  and `templates/workflows/factory.json` as data; the guide, glossary, briefs, skills and templates
  through the phrase and render pins. No new module is added.
- **Seams used**: `planRoute`/`planPromotion`/`planGuard`/`planWake` for the plans and writes,
  `computeDrift`/`catalogueDrift` (the audit's functions) for the drift lines, `just sync --dry-run`
  and `just validate` for the catalogue, and the test double for the platform's stored shapes. The
  live seams are the drill and verification commands: `multica workflow`, `issue timeline`,
  `issue runs`, `issue wakeup list`, `just route --dry-run`, `just promote --dry-run`, `just wake
  --dry-run`, `just audit`, `just measure`.
- **What the suite cannot prove**: that a platform handoff coalesces, a queued run follows the new
  status and assignee, a comment triggers `no_agent_route`, a run ends `failed` on an abnormal stop
  reason, or that a step handler's brief carries a transition. Those are the drills' archived
  timelines and the verification's released-head reads, as the repository's verification lane
  requires. No double or pin is rewritten before the matching live walk passes.

## Out of Scope

- **Any status, route row, event, label, property, wake purpose or router** — the platform's semantics
  are adopted where they replace a Factory workaround, not extended by a Factory construct.
- **A step handler, `route_by_instructions` or `{{status:<key>}}` references in the Factory's own
  workflow** — the trial runs a throwaway workflow; a positive per-row finding files the next
  iteration's spec rather than editing the Factory graph here.
- **The harness image build, its manifest and its pin** — `miran248/multica-sandbox` and MIR-768 own
  them; this slice only reads `multica --version` and the runtime `metadata.cli_version`.
- **The split verification design, the loop's rules, per-thread concurrency** — named non-goals above,
  each already decided or reverted elsewhere.
- **Editing accepted ADRs or specs** — amendments are dated sections, supersessions are by name, and
  the new ADR is additive.
- **A standing drill project, a production deploy, a package release, a second read path, a second
  declaration surface** — throwaway fixtures are archived and deleted, and the platform's new reads
  replace existing ones only.

## Proposed breakdown

Iteration 1 of [MIR-766](https://multica.ai/miran248/issues/MIR-766). Stage 1 is this spec child; its merge approves the spec and the set. Stage 2
holds the two drills in parallel on the `general` seat; stage 3 is the floor carrier sweep; stage 4
holds the code and the records tickets in parallel; stages 5 and 6 are the closing pair. Every child
is published `backlog` by this run, with its `Repo:`, its `Kind:`, its planned owner, its stage and
its `## NON-GOALS`; no child carries a `Blocked by` edge because there is no cross-slice dependency
epic to name.

| stage | ticket | owner | Blocked by | delivers | check |
| --- | --- | --- | --- | --- | --- |
| 1 | [MIR-767](https://multica.ai/miran248/issues/MIR-767) — Spec: platform alignment — handoff, routing and the 0.15.1 floor | planner | — | this page and the published set | this pull request merged on [MIR-766](https://multica.ai/miran248/issues/MIR-766) |
| 2 | [MIR-771](https://multica.ai/miran248/issues/MIR-771) — Drill: a throwaway handler workflow and route-by-instructions | general | — | the throwaway workflow with a real handler, `route_by_instructions`, `{{status:<key>}}` references, brief, queued-run/coalesce, wake and audit readings, per-row routing answer, step-instructions reading, and the evidence for the near-twenty-status decision | archived timelines and tool output; no diff, no pull request |
| 2 | [MIR-772](https://multica.ai/miran248/issues/MIR-772) — Drill: the 0.15.1 live semantics on the live Factory | general | — | the live Factory walk of the promoted/claimed/delivered/pass/pass-nopr rows, which workarounds coalesce or stay, `no_agent_route` shapes, abnormal-stop vs silent-completed runs, wake shapes, `project create --workflow`, container close on branch merge, and the new reads | archived timelines and tool output; no diff, no pull request |
| 3 | [MIR-773](https://multica.ai/miran248/issues/MIR-773) — Floor: Multica 0.15.1 in every carrier | implementer | — | `platform.floor` at 0.15.1, the four prose carriers and the guide's floor section, and `just sync --dry-run` read against the CLI and every bound runtime | `just validate`, `just test` green at the opened head; the refusal derived from the declaration |
| 4 | [MIR-774](https://multica.ai/miran248/issues/MIR-774) — Routes and stops: delete the workarounds 0.15.1 owns | implementer | — | the workarounds the drills prove redundant deleted or rewritten, the starter and order kept where proved needed, `no_agent_route` as a diagnostic, the abnormal-stop guard and audit classification with fixtures, live wake shapes in the recipe/table/double, and observability adopted only as a replacement | `just validate`, `just test` green at the opened head; drill cases cited per change |
| 4 | [MIR-775](https://multica.ai/miran248/issues/MIR-775) — Records and contract: the 0.15.1 alignment in the ADR, guide, glossary and briefs | implementer | — | the new ADR (adopted semantics, workarounds and refused alternatives, per-row routing answer, seven-position decision and reopening condition, floor); the guide, glossary, shared contract, briefs, skills and apply instructions citing it; `project create --workflow` bootstrap; dated amendments or named supersessions | `just validate`, `just test` green at the opened head, including the moved phrase pins |
| 5 | [MIR-776](https://multica.ai/miran248/issues/MIR-776) — Release: align the Factory with Multica 0.15.1 | release | — | one squash onto `main` carrying the floor, the adopted semantics and the records, with the released-head readback of the suite, the CLI and every bound runtime at 0.15.1 and `just sync --dry-run` | `just validate` and `just test` green at the released head; the readback names [MIR-768](https://multica.ai/miran248/issues/MIR-768)'s pin and any below-floor refusal |
| 6 | [MIR-777](https://multica.ai/miran248/issues/MIR-777) — Verify the alignment with Multica 0.15.1 | general | — | the released-head live check of the floor and sync convergence, one record's one mention on the throwaway rows, the guard's stop classification, the wake reconciliation, `no_agent_route` as diagnostic, the new reads, and the ADR's trial reading and seven-position decision; a verdict at `in_review` on the general seat | verdict `pass` accepts the epic, `defect` files the next; throwaway fixtures archived and deleted |

### Stage 2 — the two drills

Both are `Kind: delivery`, planned to the `general` seat, evidence only: no pull request, no merge, no
diff; they complete on their archived `issue timeline` evidence by the drill's move to `done`, which
the spec states so no reviewer waits for a pull request that will never exist. Their evidence gates
the delivery tickets: a workaround is deleted only on the drill case that proves it, and the routing
decision rests on the trial's per-row reading. **[MIR-771](https://multica.ai/miran248/issues/MIR-771)** builds the throwaway project with
`multica project create --workflow`, a real agent or squad handler with `route_by_instructions` and
`{{status:<key>}}` references, and records the brief, queued-run/coalesce behaviour, wakes, audit and
step-instructions persistence, per-row routing answer and the near-twenty-status answer. **[MIR-772](https://multica.ai/miran248/issues/MIR-772)**
builds a throwaway project on the live Factory workflow and records the row proof, the coalesce and
suppression answers, `no_agent_route` shapes, the two stop cases, the wake shapes,
`project create --workflow`, the container close on branch merge, and the new reads.

### Stage 3 — the floor sweep

[MIR-773](https://multica.ai/miran248/issues/MIR-773) is the one pull request ADR-0043 requires for the floor: `templates/default.json`'s
`platform.floor` at `0.15.1`, the four prose carriers (`README.md`, `docs/apply.md`'s paragraph and
refusal row, `GLOSSARY.md`, `docs/factory.md`), and the suite deriving every version from the
declaration. Its check is `just validate` and `just test` at the opened head plus `just sync --dry-run`
read against a 0.15.1 CLI and every bound runtime; a below-floor runtime is recorded as a refusal, not
a convergence.

### Stage 4 — the two delivery children

**[MIR-774](https://multica.ai/miran248/issues/MIR-774)** owns the code and fixtures whose behaviour the drills decide: `scripts/route.js`,
`scripts/promote.js`, `scripts/workspace.js`, `scripts/wake.js`, `scripts/audit.js`,
`templates/declared.json` and the corresponding fixtures under `tests/`. **[MIR-775](https://multica.ai/miran248/issues/MIR-775)** owns the records
and prose: a new ADR, the dated amendments or named supersessions it makes, `docs/factory.md`,
`GLOSSARY.md`, `shared/instructions.md`, `roles/*.md`, `skills/*/SKILL.md` and `docs/apply.md`, with
the phrase and render pins that read them. Each merges the base and its sibling's merged work before
review; a conflict resolved by changed meaning stops for the human lane.

### Stages 5 and 6 — the closing pair

The release child carries `Kind: release` and its pull request is its own key into `main`; it merges
the base, runs the suite and records its readback, including the CLI and every bound runtime at
0.15.1 and `just sync --dry-run`. The verification child carries `Kind: verification`, opens no pull
request and reads the branch its release landed on; its evidence comment and the verdict at
`in_review` on the general seat are the acceptance. Both are published last, in that order, and carry
no `## GOAL` beyond their instance.

## Further Notes

**Baseline measured at the cut point.** The checkout at `357fe1e` (`origin/main`) runs node `26.12.0`
(the `.tool-versions` pin), `npm ci` installs the locked dependencies, `just validate` is green and
`just test` reports **322 pass, 0 fail, 0 skipped**. The planner run's own sandbox carries
`multica 0.14.3` (commit `5258ad93a`, built 2026-12-09), while the host was upgraded to 0.15.1; the
sandbox image's `multica_version: 0.14.3` is MIR-768's subject. That skew is why the live drills are
planned to the `general` seat rather than run by the Planner.

**What the release notes say, read once.** #12688 (queued runs follow the issue's status and
assignee, a workflow handoff coalesces its run), #12707 (a handoff racing a claim runs the entered step
once), #12649 (promotion out of `backlog` reuses a waiting run), #12671 (`no_agent_route` on a comment
that triggers no agent), #12603 (abnormal ACP stop reasons fail a run), #12670 (steps route by their
instructions with `{{status:<key>}}` references and `multica workflow handoff set
--route-by-instructions`), #12547 / issue #12546 (`multica project create --workflow`). #12537
(per-thread concurrency) was reverted by #12708 in the same release and is out of scope. These are
paper facts until the drills read them live.

**Why the floor is declared before the image is read.** ADR-0043 makes the floor a configuration
constant, and the resolver's refusal is what makes a wrong number safe: a workspace below 0.15.1
refuses before any plan or write and names both sides. The alignment's rules depend on 0.15.1, so
the floor moves with them in one reviewed pull request; the released-head readback then states which
side of the refusal the workspace is on, and the epic's A1 is not met until the CLI and every bound
runtime read 0.15.1.

**Why the seven positions stay this iteration.** The pre-MIR-573 graph's 14 custom statuses encoded
lane and phase in the status while the handler could not branch on a label; MIR-573 replaced that with
one `(from, event)` table, a derived role and seven positions. 0.15.1's step model binds a status to an
agent or squad handler and reads `{{status:<key>}}` references — status-keyed, not event-keyed. The
trial is the live check of that reading; a positive finding reopens it through the next iteration's
spec, and no status is added here.

**Why no blocker edge on MIR-768.** A cross-slice blocker must name the dependency's epic, and
MIR-768 is a ticket in another project and repository with no parent epic. The stage barrier orders
the iteration's own children; the external dependency is stated in the floor, release and
verification readbacks, which read MIR-768's result and record any below-floor runtime as a refusal.

**The trial's answer is filed, not guessed.** If the drill shows a step handler can express a
Factory row under D2's three conditions, the finding is recorded per row in the ADR and the move is
the next iteration's spec; nothing in this set edits the Factory workflow, adds a status or moves a
row. That keeps this approved set closed while still answering the epic's question on evidence.

**Reversibility.** The floor is one constant and its carriers; the route table and seven positions
are untouched; every deleted or rewritten workaround is named in the ADR with the drill case that
justified it; the wake declaration and templates are data; the records are additive or dated
amendments. The one irreversible fact is a workspace synced to 0.15.1: a runtime below the floor
then refuses until it is upgraded, which is why the readback names both sides rather than assuming.
