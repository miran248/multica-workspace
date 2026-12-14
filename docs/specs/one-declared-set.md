# One declared set

`integration: MIR-636` — forked from `main` at `ab1e4d2`, MIR-640's last release sha. The epic body
names `63ad241` as the cut point because that was main's head when the body was written; MIR-640's
four releases since then are the rows, the close and the recipes this page builds on, so the branch is
cut at the head the kickoff found. `issue: MIR-711` — the epic's stage-1 spec child; the merge of this
page's pull request into that branch approves this record and the set at the end. The set: MIR-711 in
stage 1, MIR-648 carried at stage 2, twelve work children in stages 3 to 14, and the closing pair —
the release in stage 15 and its verification in stage 16 — every later stage published `backlog` with
its planned owner.

`deployed-surface: none`. The artefact is the catalogue on `main` at the release's merge sha: the
declared file and the detector that reads it, the container shape at any depth with its base and its
sweep, the two recipes this page adds, and the pins that hold them.

Accepted 2026-12-14. Approval is the merge of this page's pull request into `MIR-636`, which approves
the spec and the published set together. Nothing here is edited after that merge; a changed decision is
the next iteration's spec.

## Problem Statement

Nine findings were charted as one class and one epic, measured in a fresh checkout of `bc2664d` and on
the live board on 2026-12-12. Re-measured at `ab1e4d2` on 2026-12-14, the class holds and one finding
does not:

**A rule retired, or stated twice.**

1. **A retired half of a merged decision still instructs.** ADR-0054 was superseded **by name** by
   `docs/specs/one-container-one-method-one-gate.md` (D4), and its second half — "new capability is a
   new epic" — still instructs at **six sites in four carriers**: `docs/factory.md:148-149` and
   `:511-512`, `GLOSSARY.md:100-101` and `:112`, `roles/planner.md:14-15`,
   `skills/to-spec/SKILL.md:20`. `skills/grilling/SKILL.md` stopped carrying it at #164. The suite
   requires the phrase in two places (`tests/factory-workflow.test.js:544` and `:565`), so a removal
   without the pins fails the build.
   A supersession that leaves the superseded rule instructing is the drift ADR-0010 names.
2. **The guide states two incompatible shapes for a second iteration, seventeen lines apart.**
   `docs/factory.md:150-154` files the pair "as the epic's two highest stages"; `:157-161` re-stages
   "the pair's two children above" later work; `:171` files "the repeated pair above that iteration's
   tickets". One pair per epic re-staged, or one pair per iteration — the page states both, and
   neither says what happens while the pair is already **in flight**, which is where MIR-624 sat at
   17:39Z: a release under review and a change that could not rescue the head it would ship through.
3. **A release's precondition is discovered after the head is built.** `roles/release.md:4-5` orders
   merge the base, run the check, open the pull request, `delivered`, and never names the read that
   can refuse the whole lane. `docs/apply.md:39-47` holds the refusal table — read after the failure,
   which is what happened: #164 open and green, then the refusal at 17:39Z.
4. **Nothing detects residue, by construction.** ADR-0051 makes the drift list the only detector, and
   `just audit` reads the board, the workflow, labels, properties and wakes — it has no notion of a
   **retired** rule. A rule deleted from the guide but kept in the glossary is invisible to every
   check this repository has.

**A fact declared, and read as a declaration instead of a graph.**

5. **A container is read from a label, not from the graph.** `docs/factory.md:419-421` and
   `GLOSSARY.md:333-341` say a loop epic "carries the `has-loop` epic flag", and
   `scripts/audit.js:49-68` matches the loop's two rules by `labelsOf(issue).includes('has-loop')`.
   MIR-624's D3 derives node size from `parent_issue_id` and deletes the declared kind for it; the
   dispatch rule keeps the declaration D3 retires, so one fact has two carriers and a container that
   files children but carries no label has no rule at all.
6. **The refusals assume two levels.** `scripts/promote.js` classifies every child with `kindOf`, and
   a child that is itself a container carries no `Kind:` line — so a mixed stage throws before it can
   be planned. `scripts/audit.js`'s body allowance is closed because "`just file` is the only
   creator", so an exemption list cannot grow with depth. And the one line MIR-624 promised for a
   gate-less container — `docs/factory.md:221`, pinned at `tests/factory-workflow.test.js:855` — has
   no code behind it at this sha.
7. **The sweep is stated once, for one level up.** `docs/factory.md:467-473`: cancelling runs the
   cancelled-epic sweep "one level up, once, in order". At depth 2 the middle container's sweep is a
   third act with no rule.
8. **The wakes are memory, not operator state, and the declared set is keyed to the label.**
   `roles/planner.md:100-115` arms exactly two rules by hand, and `scripts/audit.js:49-68` declares
   three members and matches "the loop epic's two" by the label. The matcher accepts a continuous
   `issue_field status` condition while the brief arms `--until-assignee agent:<planner-id>`
   (`roles/planner.md:107`, pinned at `tests/contracts.test.js:1418`), so the rule the contract calls
   for prints as drift. `scripts/schedule.js` already shows the shape this page reuses: plan offline,
   one platform call, ensure exactly one trigger, a rerun that writes nothing.
9. **The runtime count is no longer a refusal — this finding is already retired.** ADR-0056, accepted
   2026-12-12 on MIR-633 and released in `63ad241`, makes `scripts/workspace.js`'s selector bind the
   oldest online runtime of a provider and refuse only at zero; a second online registration is a
   duplicate the plan is supposed to name, never an ambiguity (`tests/workspace.test.js`, `docs/apply.md:53-56`,
   `README.md:54-56`). The epic body's finding 9 and its decision (a role keeps its binding, an unbound
   role takes the **newest** online runtime, ADR-0033 amended and ADR-0042 named superseded) describe
   the state `bc2664d` had and contradict the live accepted rule. This page files nothing to re-decide
   it. What the retired finding leaves is one unbuilt half — the plan does not name the duplicate
   `docs/apply.md` promises, because `buildPlan` carries no runtime row — and that is item 8's answer
   (D8).

**One epic, one declaration surface (human, 2026-12-12).** Findings 1-4 and 5-9 were charted as two
epics split by class, and the split does not survive its own seam: the retired rows of 1-4 and the
`DECLARED_WAKES` of 8 land in one block of `scripts/audit.js`, are pinned into the same six carriers,
and are read by the same detector. MIR-635 was folded into this epic the day both were charted; its
body remains on the cancelled ticket as the record. This page keeps the merge and the class.

## Solution

One declared file, one detector, one container shape. `templates/declared.json` declares the retired
rules, the graph predicate that "this container files child epics" names, and the wakes a container
owns; `just audit` reads it and prints a line for every live carrier that still instructs a retired
rule, and the offline suite pins the detector with a fixture that re-adds one. The word "loop"
retires as a *label* and survives as a shape of the graph, at any depth: a container that files child
epics is the one that parks, keeps a journal and carries the heartbeat, and it is found by reading its
children. A child container is work to its parent's frontier and a container of its own: it has its
own stage-1 spec child, its own branch cut from its parent's, its own closing pair, and its release
lands on the branch it descends from — only the root's reaches `main`. Two recipes take the memory out
of a run: `just wake <epic>` reconciles the container's rules and arms one spent terminal-run guard on
every ticket it files, and `just release <ticket>` refuses a target whose preconditions fail before a
head is composed. One line in the drift list names a ticket nothing can start, and the container's
daily heartbeat is the level-triggered starter that heals it.

## Destination

Three sentences, and no fourth.

A retired rule is a row in the catalogue that was retired with, and one command prints a line the day
a live carrier still instructs it — so residue costs one line in a report, not a session's grep six
weeks later. A container is a ticket with children, at any depth, and every rule reads that from the
graph rather than from a label a seat must remember to apply; a container that files children
reconciles its own rules with a recipe instead of carrying them in a run's memory. The retired rows,
the containers that file children and the wakes a container owns are one declared table, read by one
detector and pinned once; mixed siblings are legal wherever the gate predicate holds, the sweep walks
a subtree, and the release lane reads its target's preconditions before it composes a head.

## Non-goals

- **MIR-624's slice and its carriers** — the gate, the kind vocabulary, the skills retirement, the
  route order, the comment budget, `just ticket`, `just pr`: read here, never restated.
- **MIR-640's slice** — the row order, the promotion-on-close shape, and D6's detection. D6 detects
  the run that wrote nothing; this page heals it, and the split is deliberate (human, 2026-12-12).
- **Finding 9's decision.** ADR-0056 already retired the refusal; this page re-decides neither the
  selector nor its two superseded records, and files only the plan line the rule promised (D8).
- **Any new status, route row, event, label or property**, and any label beyond the three human acts:
  `has-loop` is deleted, none is added.
- **A task-event router.** No row is applied on the strength of a run ending for a run that is still
  live; the guard applies a row only for the run it read, and only when that run wrote none.
- **Rewriting a merged ADR or a merged spec.** ADR-0054 is superseded by name already, ADR-0056
  superseded ADR-0033 and ADR-0042 already, and this page amends no record.
- **The loop's park, journal, count and heartbeat rules**, except where reading the graph changes
  what they read.
- **Any repository other than `miran248/multica-workspace`**, and any change to `main` outside this
  epic's closing release.

## Design

**Two seams, both existing.** The catalogue's declarations are data (`templates/`, `routes/`), read by
one loader (`scripts/config.js`) and one reader that prints (`scripts/audit.js`); every rule this page
changes already lives at that seam or at its twin, the prose carriers with their bounded pins in
`tests/contracts.test.js` and `tests/factory-workflow.test.js`. Nothing here adds a second reader: the
wakes move from a JavaScript literal into the declared file, the retired rows join them, and the
detector that compares declarations with the live board grows one offline pass over the catalogue.

**The deletion test.** After stage 3 ships, deleting a retired row from `templates/declared.json` must
make the suite's fixture fail, and deleting the scan must make the audit print nothing for a re-added
sentence. After stage 4, the phrase must be absent from every carrier and the audit silent about it.
After stage 5, deleting `has-loop` from the label set must break nothing but the graph read: no role,
recipe or pin may name the label. After stage 6, promoting a mixed stage must fail if the container
child stops counting as work, and the gate-less line must fail if the label read is removed. After
stage 7, a nested release's base must fail if ancestry stops being read. After stage 9, a `just wake`
rerun must write nothing, and stage 10's guard must not exist twice for one purpose.

**The existing pattern each piece follows.** `just wake` follows `just schedule`: plan offline, read
the live rules once, update in place, create only what is absent, a rerun that writes nothing.
`just release` follows `just promote --dry-run`: a plan that prints what it read and refuses before any
write. The declared file follows `templates/workflows/factory.json`: one schema, one loader, one pin.
The container's graph read follows MIR-624's D3: node size is derived, never declared.

**What is deliberately not built.** No new label, status, property, route row or event; no `Kind:
epic`; no per-container skill; no second detector beside the drift list; no depth cap; no task-event
router; no amendment to any merged record. The pair's shape is stated, not re-implemented: `promote`'s
gate and `audit`'s staging check already read it container by container, and stage 6 only teaches them
that a container is work.

## Traps

- A retired row that names a phrase catches only that wording. The row is a list of the exact terms
  measured, never a pattern that guesses; a guessed variant is a word blacklist and a missed variant
  is silence.
- `has-loop` leaves five carriers, one pin per carrier and the live label set. Any one of them left
  behind re-declares the fact the graph now owns, and the audit's label read is what proves it gone.
- A guard armed to fire forever chains on its own completion: its own run ends writing nothing, which
  is the fact that armed it. One spent rule per arming cannot chain, and the heartbeat re-arms it.

## User Stories

1. As a seat editing the catalogue, I want one retired row per retired rule, so that removing the last
   live site and writing the row are the same merge.
2. As the Planner, I want one command that prints every live carrier still instructing a retired rule,
   so that residue is a line in the report rather than a grep six weeks later.
3. As the Planner, I want the declared wakes in the same file as the retired rules, so that one reader
   holds every declaration the catalogue makes about a ticket.
4. As a reader, I want ADRs, merged specs and `CHANGELOG.md` outside the scan by location, so that a
   record keeps its text and no run judges whether history has become instruction.
5. As a reader of the guide, I want `has-loop` gone and the container's graph fact stated once, so
   that no seat applies a label to make a rule true.
6. As a seat filing a nested container, I want its own spec child, branch and closing pair, so that a
   programme at depth is the same shape as a programme at the root.
7. As the Planner, I want a child container to count as work to its parent's frontier, so that a mixed
   stage promotes and its parent's pair waits for it.
8. As the Reviewer, I want a gate-less container named by key, so that the one illegal mixed shape is
   a printed line rather than a release surprise.
9. As the release seat, I want the target's preconditions read before a head is composed, so that a
   refusal costs one call and not a build and a pull request.
10. As the release seat at depth, I want a nested container's release to land on its parent's branch,
    so that only the root's release touches `main`.
11. As the Planner, I want the cancelled sweep to walk the subtree once, deepest first, so that a
    cancelled programme leaves no container behind.
12. As the Planner, I want one pair shape with the in-flight case written, so that a release under
    review cannot be re-staged under me.
13. As the operator, I want `just wake <epic>` to reconcile the container's rules and arm the guard on
    every ticket it files, so that a wake is operator state and not a run's memory.
14. As the Planner, I want a ticket whose run ended writing nothing to reach `blocked` with its
    reason, so that a silent run is a printed row and not an epic stall.
15. As the Planner, I want the idle line to name a ticket nothing can start, so that a filed-but-not-
    started child is visible the run after it was filed.
16. As the operator, I want the daily heartbeat to be the floor, so that no silent ticket outlives a
    day even though the guard cannot chain.
17. As the operator, I want `just sync --dry-run` to name the runtime it bound and the duplicate it
    ignored, so that a second registration is a fact I can read.
18. As the operator, I want the closing pair to release the catalogue onto `main` and the verification
    to accept this epic on that evidence, so that the class is read on the released workspace.

## Implementation Decisions

### D1 — A container is the graph, and "files child epics" is a shape of the graph (item 1)

`has-loop` retires: the label definition, its pins, and every carrier that names it. The fact the
loop's rules ride on is **a container whose children include a container** — a container that files
child epics — read from the parent map `just audit` already builds and from one `issue children` read
at any other reader. The park, journal, count, charter and dispatch rules read that fact and nothing
reads a label, so a nested container that files its own child epics carries the loop rules with no
label applied, cannot forget it and cannot fake it. The live `has-loop` labels are cleared and the
definition retired at zero usage by the release lane, which is also what makes `just audit` print no
undeclared label.

### D2 — Depth is unbounded, and the count is the only limit (item 2)

A container may hold a container at any depth, and the workflow states no cap. The cost is one read
per container — the promotion's `issue children` and the audit's per-open-ticket reads — and the batch
a programme carries is already reported by the count rule, which applies to every container that
files child epics: in-flight by phase, and more than five open child epics or a spec pull request
unmerged across two iterations parks the container with the count and the reason. No depth number is
added anywhere; a second limit beside the count would be a cap the rule refused.

### D3 — The cascade sweep walks the subtree once, deepest first (item 3)

Cancelling a container runs one sweep, in the cancelling run: every descendant container, deepest
first, takes its per-epic sweep — close its open pull requests, delete its integration branch, cancel
its open children with the record naming what merged and what is abandoned — then its own record and
`abandoned`; the cancelled container's own record names every child epic, what merged, what is
abandoned and why the programme stopped. Nothing under `main` is touched, and a child whose release
merged stays `done` and is cited as delivered. "One level up, once" is gone; the walk is the subtree,
once.

### D4 — A stage may hold a ticket and a container, and a container child is work (item 4)

Mixed siblings are legal wherever MIR-624's gate predicate holds. To the parent's frontier a child
container is **work**: the parent promotes it in its frontier stage, and the parent's pair waits while
any of its own work children — a `delivery` ticket or a container — is open. A nested container's pair
waits on its own container's work and is promoted by its own frontier, never by its parent's. The one
refusal is a container child that names no gate: `just audit` names it by key, which is the line
`docs/factory.md:221` already promises and no code carried at this sha — an owed half of MIR-624's D11,
built here because this page's acceptance reads it.

### D5 — The repository rule stays the dispatch rule's (item 5)

"One child epic per repository of the project" is what a container that files child epics does; an
ordinary container files tickets, and several tickets in one repository are stages, not container
children. Nothing at the frontier reads a repository count: the frontier reads stages and work
children, the pair reads its own container's work, and a second child epic for one repository is a
finding recorded in the journal, not a detector line — a line for it would be a second declaration of
the dispatch rule.

### D6 — Every container is the same shape at any depth (item 6)

Every container has its own integration branch — its key, cut from its parent container's branch, and
from `main` at the root — its own stage-1 spec child, its own delivery stages, and its own closing
pair: the release, whose pull request merges into the parent container's branch, and the verification,
which opens no pull request and reads the branch its release landed on. Only the root's release
reaches `main`. A nested container's spec and delivery children target its own key, so no body names a
base and no seat infers one; the base is read from the kind and the parent's ancestry.

### D7 — The drill is a container and nothing more (item 7)

A drill is a throwaway project and disposable repositories: it is placed like a container — root or
child — and carries the same pair at whatever depth it sits, with the platform's evidence as its
deliverable and no diff. The one sentence that changes is which branch a drill's release lands on: its
parent's branch when it is nested, `main` when it is a root. The drill lane's acts are the guide's
already and are not restated.

### D8 — The selector adopts nothing, and the plan names what it resolved (item 8)

ADR-0056 binds the oldest online runtime of a provider and refuses only at zero, so a second online
registration is a fact and no role is moved by it — there is no adoption to print before a write.
What the plan owes is the fact it resolved: `just sync --dry-run` prints, per bound role, the
provider and the runtime id it bound, plus the registration it ignored when the provider has another
online runtime. That line is unbuilt today — `buildPlan` carries no runtime row, though
`docs/apply.md:53-56` and `README.md:54-56` say the plan names it — and this iteration builds it.
Nothing else in the selector moves.

### D9 — The guard is one spent rule per ticket, with one instruction (item 9)

Every ticket a container files carries one terminal-run guard, armed by `just wake <epic>`: a single
event rule on `task.completed`, `task.failed` and `task.cancelled`, `mode once`, so it fires at most
once per arming and cannot chain on its own completion — the run that wrote nothing is exactly the run
whose completion armed it. Its whole instruction is the audit's own missing-record check: read the
ticket; if it is open and its latest comment-started run is terminal and wrote no record inside its
window, apply `stuck` with the reason the run left and the run it read named in the note; otherwise
write nothing and post nothing. It writes no other row, it is never a router, and it carries no
judgement the guarded run did not already earn. A container's own terminal runs are its heartbeat's,
not a guard's — one purpose, one rule. The daily heartbeat re-arms a spent guard on every child, so no
silent run outlives a day although the guard itself cannot chain.

### D10 — The retired rule, the container and the wake are one declared file (items 10-14)

`templates/declared.json` declares the three facts this programme keeps in one place: `retired` (one
row per retired rule), `containers` (the graph predicate "this container files child epics" names),
and `wakes` (the three declared members, moved out of `scripts/audit.js`). **The row's form** is an id,
the exact terms the retirement measured — normalised, case-insensitive, one string per phrasing, never
a guessed pattern — and `replaced_by` as a path and section. **Who writes it:** the pull request that
removes the last live site writes the row in the same merge, so the row can neither lag the retirement
nor arrive before it. **Which detector:** `just audit`, the drift list ADR-0051 makes the only
detector — it runs from the checkout, so the catalogue scan is offline inside it; `just test` pins the
detector with a fixture that re-adds a retired sentence and one that removes the row; `just validate`
refuses a malformed table at load. **What counts as an instructing carrier (item 14):** the tracked
tree, minus the records that keep their text by design — `docs/adr/**`, `docs/specs/**`,
`CHANGELOG.md` — and minus the declaring file itself. The set is structural rather than a list a run
maintains, so a carrier added next month is inside it by construction. **The bounded negative (item
13):** the one form that may name a retired term in a live carrier is a line beginning `Retired:` that
names the replacement; the scan strips exactly those lines and nothing else, so an imperative sentence
is never a notice and a notice never an instruction. A notice becomes history by moving into a record,
which the scan already excludes by location.

### D11 — A phrase detector cannot see two sentences that contradict (item 15)

Finding 2 is an ordering contradiction, and no vocabulary check reaches it: two sentences can each be
true alone. The repair is that the page states one pair shape (D13) and that the pin holding it is a
bounded assertion on the pair section — the "repeated pair" remnant absent, the in-flight case present
— not a retired row. The table's class is "a retired rule still instructing"; a contradiction between
two live statements of one rule is caught by the review gate and pinned one phrase at a time, and a
detector that pretended to see it would be a third copy of the rule it was judging.

### D12 — One pair shape, and the in-flight case written (item 17)

The pair is filed last and is the epic's two highest stages. New work filed above a published pair
re-stages the pair's two children above it — `issue update --stage` on those two tickets, no position,
no record, no mention — and only while the pair is unstarted, because the stage order is the barrier's
bookkeeping and a started release's head is already composed. While a pair is in flight no second
iteration opens: a change the delivery finds is filed below the pair while it is unstarted, and once
the release has started the change is the next iteration's, opened after the pair's verdict. The
"repeated pair above that iteration's tickets" sentence is the remnant and goes. `promote`'s pair gate
and `audit`'s staging check already read the page this way, container by container, so no code changes
to make them agree.

### D13 — The release lane reads its target's preconditions before it composes a head (item 16)

`roles/release.md` orders the lane: read the target's preconditions, compose the head, open the pull
request, take `delivered`. The precondition set, in one place: the ticket is a release; the base
branch — the parent container's branch, `main` at the root — is on origin and is an ancestor of the
head; the head branch is pushed; the workspace resolves, with one online runtime per bound provider
and none below the platform floor; and the ticket holds no open pull request. `just release <ticket>`
runs that set and only that set, printing one line per unmet precondition, a refusal, or `ready`. It
composes nothing, pushes nothing and merges nothing: the lane's acts stay the lane's, and a recipe
that composed a resolution it cannot make would own a conflict it cannot settle.

### D14 — The idle state, its line and its starter (item 18)

"Nothing can start this" is one predicate: a ticket that is open, blocker-free, carries no in-flight
run, carries no armed rule — an enabled rule that has not spent its fire — and holds a position no
lane rests in. `backlog` awaiting its promotion run, `in_review` on a reviewer or the member gate,
`blocked`'s hold, and a cancelled sweep's remainder are positions a lane reads as at rest and never
produce a line. `just audit` prints the line for every ticket the predicate matches, with a fixture
for each shape this programme met: MIR-641's comment-started run that ended writing nothing, and
MIR-663's child filed in `backlog` whose promotion edge had already fired. The starter is the
container's heartbeat: it re-reads the container and its children, promotes a frontier child still in
`backlog`, re-arms a spent guard, and heals by starting the act the position was waiting for. The
guard is not that starter, because a ticket whose run wrote its record never reaches it.

## The open items, answered

| # | Question | Answer |
| --- | --- | --- |
| 1 | `has-loop` | Retires; the fact is the graph (D1) |
| 2 | Depth | Unbounded; the count is the only limit (D2) |
| 3 | The cascade sweep at depth | Walks the subtree once, deepest first (D3) |
| 4 | Mixed siblings and the frontier | Legal; a container child is work; the gate-less container is the one line (D4) |
| 5 | The dispatch's repository rule | The container's, never the frontier's (D5) |
| 6 | A nested container's pair | Every container has one; the parent's waits on it as work (D6) |
| 7 | Drill and verification at depth | Same shape; a nested release lands on the parent's branch (D6, D7) |
| 8 | The plan with several runtimes online | Nothing is adopted; the plan names the binding and the duplicate (D8) |
| 9 | The guard's shape | One spent rule per ticket, one instruction, never a router (D9) |
| 10 | Who writes the retired row | The pull request that removes its last live site, same merge (D10) |
| 11 | The row's form | Exact measured terms plus `replaced_by`; never a pattern (D10) |
| 12 | Which detector | `just audit`, with the suite pinning it (D10) |
| 13 | The bounded negative | A `Retired:` line, stripped exactly, and history is location (D10) |
| 14 | What counts as an instructing carrier | The tracked tree minus the record trees and the declaring file (D10) |
| 15 | An ordering contradiction | Not the table's class; one shape plus a bounded pin (D11) |
| 16 | The release lane's precondition set | The five reads above; the recipe gates, never composes (D13) |
| 17 | A second iteration with the pair in flight | It does not open; the change is the next iteration's (D12) |
| 18 | The idle state | The predicate, the line, and the heartbeat as its starter (D14) |

## What this retires, and where

| Retired | Carrier today | Replaced by | Stage |
| --- | --- | --- | --- |
| "new capability is a new epic" | `docs/factory.md:148-149`, `:511-512`; `GLOSSARY.md:100-101`, `:112`; `roles/planner.md:14-15`; `skills/to-spec/SKILL.md:20` | the iteration unit’s one statement, `docs/specs/one-container-one-method-one-gate.md` § D4, cited where the operational half is needed | 4 |
| its two required pins | `tests/factory-workflow.test.js:544`, `:565` | the retired row in `templates/declared.json`; the fixture that re-adds it fails the scan | 4 |
| the `has-loop` label | `templates/default.json`; `tests/labels.test.js:29,60,82-86`; `tests/parity.test.js` | the graph read: a container whose children include a container (D1) | 5 |
| `has-loop` in the guide, the glossary and the Planner's contract | `docs/factory.md:419,460`; `GLOSSARY.md:333-341`; `roles/planner.md:68` | the same fact, stated once as a shape of the graph | 5, 13 |
| `kindOf` on a container child | `scripts/promote.js`'s `workOf` and frontier; `scripts/audit.js`'s kind read | a container child is work, read from its children (D4) | 6 |
| the gate-less container's missing line | `docs/factory.md:221`, `tests/factory-workflow.test.js:855` (prose and pin, no code) | `just audit` names the container by key (D4) | 6 |
| `baseOf`'s release into `main` at every depth | `scripts/route.js` `baseOf`; `shared/instructions.md`'s base bullet; `docs/factory.md` | the parent container's branch, `main` only at the root (D6) | 7, 13 |
| the release lane's order | `roles/release.md:4-5` | preconditions, head, pull request, `delivered`, with `just release` gating (D13) | 8 |
| the two hand-armed wake rules | `roles/planner.md:100-115`; `scripts/audit.js:49-68`; `tests/contracts.test.js:1418` | `templates/declared.json`'s `wakes` and `just wake <epic>` (D1, D10) | 3, 9 |
| the "repeated pair" shape | `docs/factory.md:171` | one pair shape and the in-flight case (D12) | 13 |
| the two-level sweep | `docs/factory.md:467-473` | the subtree walk (D3) | 13 |
| the plan's silence on the runtime it bound | `scripts/deployment.js` `buildPlan` | one line per bound role and the duplicate ignored (D8) | 12 |

## No ADR amendment

No merged record is amended and no successor is filed. ADR-0054 was superseded **by name** by the
merged `one-container-one-method-one-gate` (its D4), so the four carriers were left instructing a rule
the record no longer holds — that is the residue, not a decision to re-open. ADR-0056 already
superseded ADR-0033's several-runtime clause and ADR-0042's refusal, so the epic body's finding 9 has
no decision left to take. ADR-0010 and ADR-0051 are cited because this page follows them: one
statement per rule, and the drift list as the only detector. The catalogue's record trees are excluded
from the scan by location, which is what keeps a merged decision readable as the history of what it
decided.

## Testing Decisions

The repository runs no CI (ADR-0047), so the offline matrix is the only place a rule is held and the
verification child is the only place it is read live.

- **Good tests here compare behaviour a reader can see**: the lines an audit prints, the stage a
  promotion picks, the base a body derives, the writes a rerun does not make, the predicate an idle
  ticket matches. Not private helpers, and never a whole page quoted back.
- **Prose pins are bounded.** The two pins that require the retired phrase are deleted, not rewritten;
  the pair section's pin asserts one shape and the in-flight case by phrase, so a reword does not go
  red and a missing rule still fails.
- **Every guard gets a negative.** The re-added retired sentence (the scan), the missing row (the
  fixture copies the table without it), the mixed stage (a container child that stops being work), the
  gate-less container (the line absent when the labels read is removed), the nested release (a base
  that falls back to `main`), the release recipe (a behind base and a two-online workspace, which
  under ADR-0056 must not refuse), `just wake`'s second run (no write), the guard's spent rule (no
  chain), and the idle line (each resting position silent).
- **Which modules are tested:** `config` (`just validate`), `audit`, `promote`, `route` (`baseOf`,
  `file`, `pr`), the new `wake` and `release`, and `deployment`'s plan; plus the pins over
  `docs/factory.md`, `GLOSSARY.md`, `shared/instructions.md`, the five briefs, `README.md`, the two
  skills this page touches and `templates/default.json`.
- **Prior art:** `tests/parity.test.js`'s plan and write assertions and its fixture-epic pair test;
  `tests/workspace.test.js`'s selector tests; `tests/contracts.test.js`'s declared-wake fixture and
  bounded prose checks; `tests/factory-workflow.test.js`'s loop contract and iteration unit.

## Live acceptance

Run on the released workspace and recorded on the verification child. The catalogue is stateless, so
the evidence belongs on the ticket, never in this repository.

| Scenario | Shape | Expected evidence |
| --- | --- | --- |
| one declared set | a fixture carrier carrying a retired term | `just audit` prints one line naming the carrier and the rule; the suite's fixture fails the same way; a `Retired:` line is silent |
| one container | a container and a child container on the live board | the child container is promoted by its parent's frontier in its stage; its own pair is promoted by its own frontier; `has-loop` appears on no ticket and in no label set |
| mixed siblings | a stage holding a delivery ticket and a container | the stage promotes both; the gate-less container is named by key |
| the base at depth | a nested container's delivery and release pull requests | the delivery targets the nested key, the release targets the parent's branch, and only the root's release targets `main` |
| the release gate | `just release <ticket>` against a behind base and against a two-online workspace | the behind base refuses with one line; the two-online workspace prints `ready` (ADR-0056) |
| the wakes | `just wake <epic>` twice on a container that files child epics, and once on an ordinary container | one rule per purpose, a rerun writes nothing, the ordinary container gets the heartbeat only |
| the guard | a ticket whose latest comment-started run ended writing nothing | one spent rule on the ticket; the woken run applies `stuck` with its reason; a run that wrote its record produces no run at all |
| the idle line | MIR-641's silent run and MIR-663's filed-and-unpromoted child, reproduced on the live board | one line per shape; the container's heartbeat heals each within a day |
| the sweep | a cancelled container with a child container | the subtree is swept deepest first, the records name what merged and what is abandoned, and `main` is untouched |

## Out of Scope

- **Re-deciding finding 9.** ADR-0056 stands; this page reads it and builds only the plan line it
  promised.
- **The merged specs and ADRs it cites.** They keep their text; the residue is the live carriers'.
- **The wayfinder-era retirements and MIR-640's rows.** Read, never restated.
- **Any live state this page's own run does not claim.** It publishes a set, promotes nothing and
  moves no ticket but its own spec child.
- **A second detector or a second declaration surface.** One file, one reader, one detector.

## Proposed breakdown

Iteration 1 — one declared set. Twelve work children in stages 3 to 14, then the epic's closing pair
at 15 and 16. Every child is published `backlog` by this run, with `Repo:`, its `Kind:`, its planned
owner and its `## NON-GOALS`; MIR-711 is stage 1 and MIR-648 is carried at stage 2, so the frontier
reaches MIR-648 only after this page's pull request merges.

| stage | ticket | owner | delivers | check |
| --- | --- | --- | --- | --- |
| 1 | MIR-711 — Spec: one declared set | planner | this page, the published set, the answers to items 1-18 | this pull request merged on `MIR-636` |
| 2 | MIR-648 — Pins: the toolchain is a check | implementer | `.tool-versions` read by a preflight, the version literal in one carrier, the briefs' one line | `just test`; a wrong toolchain refuses naming the file, the pinned and the running value |
| 3 | MIR-712 — Declared: one file for the retired rule, the container and the wake | implementer | `templates/declared.json` (retired, containers, wakes), the audit's catalogue scan and the wakes read from the table, `just validate`'s schema, the two fixtures | `just test`; a re-added retired sentence prints one line; a malformed table is refused at load |
| 4 | MIR-713 — Retire: ADR-0054's superseded half leaves the catalogue | implementer | the six sites deleted, the two required pins deleted, the row written in the same merge, the operational sentences citing the merged spec's D4 | `just test`; `just audit` prints nothing for the phrase; the fixture that re-adds it fails |
| 5 | MIR-714 — Container: `has-loop` retires and the graph reads | implementer | `has-loop` out of the catalogue and its pins, the graph predicate in the audit and its line, the loop's carriers reading the shape | `just test`; `just audit` prints no undeclared label and no undeclared wake on a container that files children |
| 6 | MIR-715 — Frontier: a container child is work, and a gate-less one is named | implementer | the promotion's work predicate and the pair gate read per container, the audit's kind read and its gate-less line, the mixed-stage fixtures | `just test`; a mixed stage promotes; a gate-less container is named by key; a nested pair waits on its own work |
| 7 | MIR-716 — Base: a nested container releases into its parent's branch | implementer | `baseOf` reading ancestry, `just file`/`just pr` and the verification's surface at depth, the shared base bullet's one shape | `just test`; a nested release targets the parent's key and a root's targets `main` |
| 8 | MIR-717 — Release: the preconditions before the head | implementer | `scripts/release.js` and its recipe, `roles/release.md`'s act order, the refusal fixtures including the two-online workspace | `just test`; a behind base refuses before a head exists; two online runtimes print `ready` |
| 9 | MIR-718 — Wake: the container's rules are operator state | implementer | `scripts/wake.js` and its recipe, the heartbeat on every container and the park release on one that files child epics, the declared table's shapes | `just test`; two runs write once; an ordinary container gets the heartbeat only |
| 10 | MIR-719 — Guard: one spent rule per ticket, and its one instruction | implementer | the guard's arming in `wake.js`, its one instruction pinned in the catalogue, the audit's missing-record check as its whole body | `just test`; a spent rule cannot chain; a silent run reaches `blocked` with its reason |
| 11 | MIR-720 — Idle: the line and the starter that re-reads | implementer | the audit's idle predicate and line, the two fixtures, the heartbeat's heal path named once | `just test`; each resting position silent; MIR-641's and MIR-663's shapes each print one line |
| 12 | MIR-721 — Sync: the plan names the runtime it bound | implementer | `buildPlan`'s one line per bound role, the duplicate it ignored, `docs/apply.md`'s claim made true | `just test`; a two-online and a zero-online inventory each print their line |
| 13 | MIR-722 — Guide and glossary: one container shape | implementer | `docs/factory.md` and `GLOSSARY.md`: the container at any depth, the pair's one shape and the in-flight case, the subtree sweep, the dispatch repository rule, the recipes cited | `just test`; the pair pin asserts one shape; the retired phrases are absent |
| 14 | MIR-723 — Briefs, skills and the shared contract: the graph, the base and the wake | implementer | `roles/planner.md`, `roles/release.md`'s citations, `shared/instructions.md`'s wake bullet and base bullet, `skills/epic`, `skills/to-tickets`, `skills/code-review`, `README.md`, `templates/default.json`'s descriptions | `just test`; the five briefs and the shared contract render the declared set once |
| 15 | MIR-724 — Release: one declared set | release | the catalogue squashed onto `main`, the live `has-loop` labels cleared and the definition retired, the workspace reconciled | `just sync --dry-run` empty at the released head |
| 16 | MIR-725 — Verify one declared set | general | the detector on a re-added sentence, the container at depth, the base, the release gate, the wakes, the guard, the idle line and the sweep read on the released workspace | a verdict at `in_review` on the general seat |

`Blocked by` is empty for every child: one repository, one integration branch, no cross-slice edge, so
the stage barrier is the only wait.

### Stage 3 — The declared file and the detector

Carriers: a new `templates/declared.json` and its schema; `scripts/config.js`'s loader and refusal;
`scripts/audit.js`'s `DECLARED_WAKES` literal removed for the table's read, the third member's matcher
corrected to the shape the contract arms, and the catalogue scan added (structural scope, `Retired:`
lines stripped, one line per hit); both fixtures in `tests/contracts.test.js`. `docs/factory.md`'s
detector paragraph names the new line class; `shared/instructions.md`'s wake bullet keeps its three
names and cites the table.

### Stage 4 — Retire ADR-0054's superseded half

Carriers: `docs/factory.md:148-149` and `:511-512`; `GLOSSARY.md:100-101` and `:112`;
`roles/planner.md:14-15`; `skills/to-spec/SKILL.md:20`; `tests/factory-workflow.test.js:544` and
`:565`; the new row in `templates/declared.json`. `skills/grilling/SKILL.md` carries no site, so the
stage leaves it untouched. The guide's iteration section keeps the unit at two
sizes and cites the merged spec's D4 for the approval; the operational half says a later requirement
joins the epic as the next iteration's spec.

### Stage 5 — Container: the label retires, the graph reads

Carriers: `templates/default.json`'s `has-loop` block; `tests/labels.test.js:29,60,82-86` and
`tests/parity.test.js`'s label fixtures; `scripts/audit.js`'s `LOOP` and its graph predicate;
`docs/factory.md:419-421,460`; `GLOSSARY.md:333-341`; `roles/planner.md:68`; `skills/epic`'s placement
ladder's loop-child entry. The live labels are the release stage's act, not this one's.

### Stage 6 — Frontier: a container child is work

Carriers: `scripts/promote.js`'s `workOf`, `frontier`, `planPromotion` and its docstring;
`scripts/audit.js`'s `slicingDrift` and its per-child kind read, plus the gate-less line;
`tests/parity.test.js`'s fixture-epic pair test and its mixed-stage cases. `docs/factory.md:221` and
`skills/epic`'s gate sentence already state the predicate and do not change; only the line behind them
is built.

### Stage 7 — Base: a nested container releases into its parent's branch

Carriers: `scripts/route.js`'s `baseOf` and its KINDS docstring; `scripts/file.js`'s plan/execute
bounds; `scripts/pr.js`'s `prBase`; `shared/instructions.md`'s base bullet; `docs/factory.md`'s
iteration section's base sentence; `tests/parity.test.js`'s base fixtures; `tests/contracts.test.js`'s
pin over the shared bullet.

### Stage 8 — Release: the preconditions before the head

Carriers: a new `scripts/release.js` and its `justfile` recipe; `roles/release.md`'s act order; the
refusal fixtures in `tests/parity.test.js`; `docs/factory.md`'s release section citing the recipe.
MIR-633's state — a clean head, an open pull request and two online runtimes — is the fixture: the
open pull request and the behind base refuse, and the two runtimes do not.

### Stage 9 — Wake: the container's rules are operator state

Carriers: a new `scripts/wake.js` and its recipe; `roles/planner.md`'s `### The wakes` section citing
the recipe instead of the hand sequence; `GLOSSARY.md`'s `park` and `charter` entries' rule reads;
`docs/factory.md`'s loop section's two rules; `templates/declared.json`'s `wakes` shapes;
`tests/contracts.test.js`'s wake-fixture and the loop pins at `tests/factory-workflow.test.js:987-991`.

### Stage 10 — Guard: one spent rule per ticket

Carriers: `scripts/wake.js`'s guard arming and the instruction constant; `templates/declared.json`'s
`wakes` member for the guard; `scripts/audit.js`'s `missingRow` reused as the instruction's check;
`roles/planner.md`'s guard paragraph; `shared/instructions.md`'s wake bullet's fourth name and the pin
that counts the declared members; the chain-pause fixture.

### Stage 11 — Idle: the line and its starter

Carriers: `scripts/audit.js`'s idle predicate, line and fixtures; `docs/factory.md`'s drift-list
paragraph's new class; `roles/planner.md`'s heartbeat paragraph's heal sentence.

### Stage 12 — Sync: the plan names the runtime it bound

Carriers: `scripts/deployment.js`'s `buildPlan`; `scripts/workspace.js`'s contract comments if the
selection's shape needs naming; `docs/apply.md:53-56` and `README.md:54-56` (already true once the
line exists); `tests/workspace.test.js`'s selector tests.

### Stage 13 — Guide and glossary: one container shape

Carriers: `docs/factory.md`'s `## The loop epic` (the graph predicate, the recipe, the sweep), `##
An iteration is the unit of change` (one pair shape, the in-flight case, the repeated-pair sentence
removed), the container and depth paragraphs, the release section; `GLOSSARY.md`'s `epic`,
`iteration`, `change`, `decision`, `loop epic`, `iteration on a loop epic`, `park`, `charter`, `count`
and `drill` entries; the pins at `tests/factory-workflow.test.js:855,987-991` and the iteration-unit
pin's planner clause.

### Stage 14 — Briefs, skills and the shared contract

Carriers: `roles/planner.md` (one container shape, the sweep, the pair, the recipes); `roles/release.md`
(citing the recipe's set, not restating it); `shared/instructions.md` (the base bullet, the wake bullet
and its pin); `skills/epic` (the placement ladder at depth); `skills/to-tickets` (the base at depth);
`skills/code-review` (the exit rule's base read at depth); `README.md` (the wake names); `NOTICE` if a
name moves.

### Stage 15 — Release, and stage 16 — Verify

The release child carries `Kind: release` and its pull request is its own key into `main`; it also
clears every live `has-loop` label and lets `just sync` retire the definition at zero usage. The
verification child carries `Kind: verification`, opens no pull request and is the acceptance's
evidence. Both are published last, in that order, and neither carries a `## GOAL` beyond the instance.

## Further notes

Facts measured while writing this page, recorded so the next run reads them rather than re-deriving
them.

**The baseline is `ab1e4d2`: `npm ci && just validate` is green on node 26.12.0**, the checkout's
`.tool-versions`. The suite was not run to a count here; the release lane's check is the first place
the whole matrix is read at this head.

**Finding 9 is retired, and the epic body's decision for it is stale.** `scripts/workspace.js`'s
selector binds the oldest online runtime of a provider and refuses only at zero (ADR-0056,
`63ad241`); `docs/apply.md:53-56` and `README.md:54-56` state it, `tests/workspace.test.js` pins it,
and the epic body's "newest online runtime" and its ADR-0033/0042 amendments contradict a live
accepted rule. The page files nothing to re-decide it and keeps only the unbuilt half (D8).

**The declared wake set cannot accept the rule the contract arms.** `scripts/audit.js:49-68` matches a
continuous `issue_field status` condition, `roles/planner.md:107` arms `--until-assignee
agent:<planner-id>`, and `tests/contracts.test.js:1418` pins the matcher's shape. A park-release rule
armed exactly as the contract says prints as drift. Stage 3 corrects the matcher against the table's
declared shapes, which is why the table's `wakes` section is data rather than a literal.

**The gate-less container's line is promised and unbuilt.** `docs/factory.md:221` says "the audit names
it by its key", `skills/epic` states the predicate, `tests/factory-workflow.test.js:855` pins the
sentence — and `scripts/audit.js` carries no such check. It is an owed half of MIR-624's D11, built at
stage 6 because this page's acceptance reads it, and recorded here as a finding against that slice
rather than as a second copy of its fix.

**`buildPlan` carries no runtime row.** `docs/apply.md:53-56` and `README.md:54-56` say the plan names
the duplicate registration; `scripts/deployment.js` builds plans for labels, properties, skills,
agents, squads, autopilots, workflows and documents, and never for the runtime selection. Stage 12
builds the line, and the two carriers are already true once it exists.

**The epic body's item list ends at 18 and its acceptance numbers A12 before A11.** This page answers
items 1-18 and treats A11 and A12 as the two it names; no criterion is dropped.

**Platform facts this page's recipes depend on, measured on the CLI at this sha.** A condition
(`--until-*`) and an event cannot be combined on one rule, so the guard is an event rule and its
condition is the instruction's own read. `--max-fires` takes 1-1000 and a continuous event rule
defaults to twenty; `mode once` is the default for an event rule and is what makes the guard
non-chaining. `--until-assignee` is the condition the park release arms.
