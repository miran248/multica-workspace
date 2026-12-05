# The loop charter's four false sites

`integration: MIR-447` — forked from `main` at `a7c882c`. The spec is delivered under this
topology, so the record is what a rework and a later reader check against.

Accepted 2026-12-05. Approval is the merge of this spec's pull request into `MIR-447`, which
completes MIR-448 and approves the published set — MIR-450 in stage 2 and the final-stage release
child MIR-451. MIR-447 is the epic. The slice corrects one premise restated at four live sites,
names the two frozen restatements of it in the accepted spec it corrects, supersedes ADR-0035's
cold-start sentence through a new ADR because an accepted ADR is never edited, and changes no
graph.

## Problem Statement

The charter that merged at `a7c882c` misdescribes the platform it runs on, at four sites and in
one premise — and the accepted spec the charter was written from restates the same premise twice
more, frozen in its record. It credits a column's missing handler with deciding whether a run
starts, and it credits the human's flip out of the park with restarting the loop. Both are wrong
in the same way: the **assignee** is what starts a run, and a column with no handler only means
the column adds no dispatch of its own.

This is one error repeated rather than four — the catalog's four live sites and the two frozen
copies in the accepted spec's record are the same premise each time. A reader who takes the first
sentence seriously concludes that an iteration's filing is silent, that an epic born in
`epic_progress` is woken by nothing, and that a park's release is complete when the status flips.
The drill (MIR-429) took each conclusion to the platform: the filing was not silent (MIR-437 and
MIR-438 each ran at creation), the park's release ran but left the epic on the member seat, and
the next stage close notified the member instead of waking the loop (`15:22:13Z`).

**What the wrong sentence costs, in the order a run meets it.**

- **Filing.** An iteration that creates its child epic in `epic_progress` with the Planner as
  assignee dispatches a Planner run on that child epic at creation, seconds after the parent's
  own run filed it. The charter says nothing about that run, so a fresh Planner context wakes on
  a child epic, finds a spec child already started, and has no stated job — the one state most
  likely to re-file a live batch.
- **The cold start.** A container created in `epic_progress` is not silent at creation; it is
  silent from the moment its creation run ends. The charter's warning is right about the
  heartbeat and wrong about the reason, and a reader who trusts the reason arms the heartbeat for
  a silence that has already begun.
- **The park.** The park moves the epic to the member seat. `epic_progress` has no handler, so
  the flip dispatches nothing; the park-release rule does wake a Planner run, and that run ends
  without putting the epic back on the Planner. The next stage close is then delivered to the
  assignee — the member — and the loop stops with no run and no error.

**The evidence, from the drill's own tickets.** Timestamps are UTC on 2026-12-05.

| Observation | Anchor |
| --- | --- |
| creation dispatches the assignee | MIR-437 created `15:10:44Z` in `epic_progress` assigned the Planner, run completed `15:12:01Z`; MIR-438 created `15:10:46Z`, run completed `15:12:33Z`; MIR-442 created in `todo` at `15:24:14Z`, run failed `15:25:56Z` |
| a park leaves the member seat | MIR-433 `14:47:27Z` `backlog → human_progress`, `handoff_to_type: member`, `handoff_run: false` |
| the flip's rule wakes a run | MIR-433 flip `14:47:54Z` → `wakeup_triggered` `14:49:33Z`, `events: ["condition.met"]`, run `01a246ae…` |
| the failure the charter hides | MIR-433 `15:22:13Z` `child_done`, `each_stage: true`, `total: 2`, `outcome: notified`, `target_type: member`, zero runs |
| the same close, assignee restored | MIR-433 `assignee_changed` member → Planner `15:23:19Z` (a run starts); `15:37:13Z` `child_done`, `each_stage: true`, `total: 3`, `outcome: woke`, `target_type: agent`, run `01a246da…` |

The pair at `15:22:13Z` and `15:37:13Z` is the proof: one stage close, the same rule, the same
platform, two outcomes decided by the assignee alone. The `15:23:19Z` reassignment starting a run
is the same cause seen from the other side.

## Solution

Four sentences, one premise, no graph change.

- The **Planner's contract** stops crediting the column. Its dispatch bullet states the premise
  once: a run starts for the issue's agent assignee, creation into any status but `backlog`
  dispatches it, and a later status entry dispatches through that status's handler. The two other
  sites restate only their own consequence: the cold start is measured from the end of the
  creation run, and the park's release includes the reassignment.
- The **park's release** becomes two actions, not one: the flip's rule wakes the run, and that
  run puts the epic back on the Planner before it ends.
- **ADR-0035** is corrected by supersession. It is accepted and immutable, so
  `docs/adr/0036-a-run-starts-with-its-assignee.md` supersedes its cold-start sentence and records
  the container's consequence and the park's reassignment, routing the premise to the charter.
- The **suite pins** the corrected sentences and the old sentence's absence, so the error cannot
  return in a later edit without a red test.

No new status, column, handler, wake, flag or workflow file; `has-loop` and its exemptions are
untouched, and so are the dispatch table, the promotion rules, the guide, the glossary and the
shared contract.

## User Stories

1. As a Planner run filing an iteration, I want the charter to say that creating a child epic
   starts a run, so that I know the filing is not silent before I make it.
2. As a Planner run woken on a freshly created child epic, I want a stated job, so that I read
   the live batch and end instead of re-deciding work my parent run has just filed.
3. As the human at a park, I want the flip's run to be the thing that restores the loop, so that
   my approval is not silently absorbed at the next boundary.
4. As the member seat, I want the container to stop notifying me because a run forgot to
   reassign, so that a notification is a real stop rather than an unhandled wake.
5. As a Planner run reading the wake inventory, I want the cold start stated as silence from the
   end of the creation run, so that I arm the heartbeat for the silence that actually follows.
6. As a Reviewer reading a spec or a charter diff, I want the premise stated once with the other
   sites routing to it, so that a later edit cannot leave two half-copies disagreeing.
7. As an Implementer, I want the exact replacement sentence for each site, so that the change is
   a transcription rather than a redesign.
8. As an Implementer, I want the assertion that fails when the old sentence returns, so that a
   revert is a red suite and not a review finding.
9. As a future reader of an accepted ADR, I want the correction to supersede rather than edit, so
   that the decision record still shows what was believed when it was accepted.
10. As the release lane, I want a correction that changes no graph, so that the release is one
    squash and a readback rather than a workflow change.
11. As the human merging the release, I want the corrected sentences in the diff, so that the
    platform description I approve is the one the platform performs.
12. As the epic, I want the corrected acceptance of the drill's behaviour 3 cited rather than
    rewritten, so that the frozen slice's record and this correction do not disagree.

## Implementation Decisions

### D1 — The premise: the assignee dispatches, the column does not

**Stated once, in the charter's dispatch rule.** A run starts for the issue's agent assignee.
Two paths dispatch it: creation into any status but `backlog`, and a later entry into a status
whose handler is an agent. `epic_progress` has no handler, so a *move* into it dispatches
nothing — and creation there is not a move, so the create call dispatches the assignee itself.
`backlog` is the one creation that starts nothing. A member handler assigns the member and runs
nothing.

This is the whole correction. Every other site is a consequence of it, and none of them restates
it: the three remaining sites say what the premise means for the cold start, for the park's
release and for the ADR's record.

**Why the premise is not moved to the glossary or the shared contract.** The glossary defines the
loop's vocabulary and the shared contract owns ownership and delivery; neither carries a
platform-dispatch rule today, and adding one would be a second carrier for a rule this slice is
trying to state once. The glossary's `epic_progress` entry — "It has no handler, so neither move
dispatches a run" — stays exactly as it is: it is true of moves, and the charter's new sentence is
what stops a reader extending it to creation.

### D2 — The creation run, and why the loop pays it

Creating the child epic in `epic_progress` with the Planner as assignee dispatches a Planner run
on that child epic. The cost is one Planner run per child epic, beside its spec child's run: two
Planner runs per child, serialized by the Planner's single concurrency slot, so the creation run
queues behind the iteration that filed it and lands with the spec child's run near it.

**The creation run's job is stated, because a fresh context with no stated job is the hazard.**
It reads `issue children` and the parent's journal, confirms the batch is live, and ends. It files
nothing, promotes nothing and decides nothing: the stage barrier and its own children's wakes are
what move the epic after that.

**The alternative considered, and not taken.** The child epic can be filed unassigned and assigned
when the spec child's wake lands, which keeps creation silent. It is not taken: shared
`## Ownership` requires every ticket to carry its planned owner and forbids an unassigned one, so
the silent path would need an exemption to the one rule the publisher's pre-flight and the spec
PASS both read. The alternative would also leave the epic ownerless for the window in which its
spec child is being written.

A second alternative — create in `backlog` and move to `epic_progress` in the same run — was
considered and rejected: it splits one create into two calls, so a filing run that dies between
them leaves a child epic in `backlog` with an already-started spec child, and it removes the run
that reads the batch. The loop's one-call create is worth the run it costs.

### D3 — The park's release is a reassignment

The park moves the epic to `human_progress`, and the member handler assigns the member. The
human's flip moves it back to `epic_progress`, which dispatches nothing, so the park-release rule
is what wakes the run — it fires on the condition, not on a handler, and the drill saw it fire
`14:49:33Z` after the flip at `14:47:54Z`.

That run does not reassign anything, so the epic stays on the member seat, and the stage-close
wake is delivered to the assignee: `15:22:13Z` `outcome: notified`, `target_type: member`, zero
runs. Once the Planner is back as assignee the same wake at `15:37:13Z` is `outcome: woke`,
`target_type: agent`, one run. **The reassignment is therefore part of the release, not a
courtesy:** the run that reads the flip puts the epic back on the Planner before it ends. A run
that ends without it has absorbed the human's approval and stopped the programme.

### D4 — The four sites and their replacement sentences

The four live sites are the three sentences in the Planner's contract and the one in ADR-0035's
wakes bullet. The charter's dispatch bullet carries the premise; the other three carry only their
own consequence. Two further copies of the same premise sit frozen in the accepted `loop-epic`
spec's record; D5 names them as superseded, and neither is edited.

**Site 1 — `roles/planner.md:45`, the dispatch bullet.** Replaces

> `epic_progress` handles nobody, so creating the child epic there starts nothing, and the spec
> child's `spec_progress` starts the spec run.

with

> A run starts for the issue's agent assignee, not from the column: creation into any status but
> `backlog` dispatches the assignee, a status entered later dispatches through its handler, and
> `epic_progress` has none — so creating the child epic there is a Planner run of its own beside
> the spec child's, and that run reads the live batch and ends, filing and deciding nothing.
> The only silent creations are `backlog`, which the loop files past by design, and an unassigned
> ticket, which shared `## Ownership` forbids; so the loop pays the run rather than give up the
> planned owner.

**Site 2 — `roles/planner.md:56`, the cold start.** Replaces

> `epic_progress` handles nobody, so an epic created there without its heartbeat is born silent:
> arm both rules, and park last.

with

> `epic_progress` handles nobody, so no status move and no sub-issue wake dispatches an epic
> created there until its own children close a stage; without its heartbeat it is silent from the
> moment its creation run ends: arm both rules, and park last.

**Site 3 — `roles/planner.md:62`, the park.** Keeps the sentence it has and appends, so the park's
exception and its release read as one paragraph:

> The flip's rule wakes the run that reads it — the member seat holds the assignment, so the
> column dispatches nothing — and that run reassigns the epic to the Planner before it ends,
> because the park left the assignee on the member seat and the next stage close is delivered to
> the assignee: left there it notifies the member and starts nothing, and with the Planner back on
> it wakes the run that files the next iteration.

**Site 4 — ADR-0035's wakes bullet**, whose cold-start sentence reads

> `epic_progress` handles nobody, so a loop epic born without its heartbeat is born silent.

The sentence is superseded by ADR-0036, whose replacement reads

> ADR-0035's cold-start sentence is superseded: the container is silent from the end of its
> creation run, not from its creation. The park's release is the reassignment: the run the flip
> wakes puts the epic back on the Planner before it ends, because the park left the assignee on
> the member seat.

The old text stays in ADR-0035 as what was accepted; ADR-0036 is what a reader is sent to.

### D5 — Site 4 is a superseding ADR, not an edit

`docs/adr/README.md` is one line of rule: decisions are *immutable once accepted*, and "a later
decision that changes an earlier one is a new file that supersedes it by number; the old file is
not edited". ADR-0024 supersedes the human-lane exception of ADR-0017, and ADR-0019 supersedes
ADR-0001 in part, so a partial supersession is established practice.

ADR-0035 is therefore untouched, and `docs/adr/0036-a-run-starts-with-its-assignee.md` is the
fourth site's correction: one decision, in the four-section format, with a `Supersedes:` line that
names ADR-0035's cold-start sentence and nothing else. Its `## Context` cites the drill's
observations, its `## Decision` states the container's consequence and the park's reassignment,
and it routes the premise to the charter rather than restating it. 0035 is the last number in the
directory, so 0036 is the next one.

**The same reasoning, applied to the accepted spec the charter came from.** The premise is
restated twice in `docs/specs/loop-epic.md`: at `:204-206`, where "a non-`backlog` status on
an agent-assigned issue enqueues the assignee" — the true half — is followed by "`epic_progress`
has no handler, so creating the child epic there starts nothing", and at `:236-238`, "a loop epic
created there without its heartbeat is born silent … no status move can start a run". They are the
fifth and sixth copies of the premise, and they are frozen: `docs/specs/README.md` holds a spec's
body as the decision record, "not edited after acceptance — a changed decision is a new spec".
This spec names both as superseded by it and by ADR-0036, and edits neither: the accepted file
stays the record of what was approved, which is the same argument that leaves ADR-0035 untouched.
ADR-0036's `## Context` cites them by line and points at this spec, so a reader who lands on the
old record is routed forward instead of left with the error.

### D6 — The boundary

- `templates/workflows/factory.json` is byte-identical: no status, column, handler, route or flag
  changes, and the suite's fifteen-column snapshot stays as it is.
- `has-loop`, its exemptions, the label table, the four-row promotion table, the two wakes, the
  dispatch rule's filing rules and the `drill` entry are untouched. This correction is not a
  change to the loop's mechanism; it is the mechanism's description of the platform becoming
  true.
- The guide's loop section is untouched. Its creation paragraph never claims silence — it says
  creation into a started status is the deliberate exception to `backlog` — and its park paragraph
  says the flip is the approval, which stays true. The mechanism is the charter's; a guide
  paragraph here would be the fifth copy this slice forbids.
- The glossary is untouched, for the same reason, and its `epic_progress` entry stays true of
  moves.
- `shared/instructions.md` is untouched: the corrected premise is a loop premise, and the shared
  contract's ownership rule is what makes the creation run the price of the planned owner.

### D7 — The pins

Two files, and each pin is an assertion that a run must still be able to act on.

**`tests/factory-workflow.test.js`** — the charter matrix. The entry `['the cold start', /born
silent/]` is the pin that today asserts the false sentence; it is replaced by a creation pin on
the premise and a park pin on the reassignment, and `loopViolations` gains a negative assertion
over `roles/planner.md`: a charter that contains the old sentence — `creating the child epic there
starts nothing`, or `born silent` — is a violation. That negative is the assertion that fails if
the old sentence returns.

The mutation block's existing cold-start case at `:973-974` — `planner.replace(/born silent/,
'silent only until it files')` — is **retargeted, not merely joined by two new cases**. Once the
pin and the sentence are gone that `replace` is a no-op, so the mutated charter equals the real
one and its `assert.notDeepEqual(…, [])` would fail on a correct charter: the case becomes a
re-insertion of the old sentence, which the new negative must catch. A second case removes the
reassignment clause.

**`tests/contracts.test.js`** — `loopContractViolations`. It gains the contract-level pair: the
charter must state that a run starts for the issue's agent assignee, and must name the park's
reassignment to the Planner. Both are added to that function's mutation test, one mutation each,
so neither assertion can be satisfied by an unrelated sentence.

No pin is added for the ADR's own wording: `tests/docs.test.js` already holds every ADR to the
four-section format, and the sentence that must not return is the charter's.

## Testing Decisions

**One seam, and it is the existing one.** The correction is prose in the catalog, so the only
place to test it is the offline suite's regex matrices over the role files — no new module, no new
seam, and no runtime test. Platform behaviour is not re-proved here: the drill already proved it,
and a unit test cannot observe a wake.

A good test here asserts the sentence a run has to act on and the sentence that must be gone, and
nothing about paragraph order or surrounding wording. Prior art is the same two files: the
`LOOP_CHARTER` and `LOOP_GUIDE` matrices with their mutation cases in
`tests/factory-workflow.test.js`, and `loopContractViolations`' vocabulary checks and their
mutations in `tests/contracts.test.js`. The mutation case is what turns a regex into an assertion:
a pin that cannot fail on the revert is a comment.

The suite cannot prove that a creation run is harmless — only that the charter says what it is for
— and it cannot prove the reassignment happens. Both are the drill's evidence, cited at D3; what
the suite adds is that the corrected sentences cannot be lost again.

## Out of Scope

- Any change to `templates/workflows/factory.json`, the workflow's columns, handlers, routes, or
  the eighth epic flag. The correction is text.
- Changing how an iteration files: the create stays one call into `epic_progress`, and neither the
  unassigned create nor the `backlog`-then-move variant is adopted.
- A guide correction, a glossary correction or a shared-contract correction. Each was read and
  each either stays true or would be a fifth copy of the premise.
- Re-opening the drill or the frozen slice: MIR-429's behaviour-3 acceptance is recorded as
  superseded and cited, not relitigated.
- Editing the accepted `loop-epic` spec, whose two restatements of the premise D5 names as
  superseded. The record stays as approved; no delivery ticket changes that file.
- Any platform change, any new wake, and any second park-release rule.

## Proposed breakdown

The spec run published every child but stage 1 in `backlog`, under the epic, in stage order, with
the release child created last. Stage 3 follows stage 2 because a release needs the corrected
branch head; the sequencing is the stage barrier's, so no `Blocked by` cell carries an edge and
there is no cross-slice dependency to name.

| Stage | Ticket | Assignee | Blocked by | Delivers |
| --- | --- | --- | --- | --- |
| 1 | MIR-448 — Spec: the charter's four sites | Planner | — | This document: the four sites, each replacement sentence, the pins and ADR-0036's decision; its merge approves the published set. |
| 2 | MIR-450 — Catalog: the corrected charter sentences | Implementer | — | The three charter sentences, the superseding ADR-0036, and the guard assertions in both test files. |
| 3 | MIR-451 — Release the correction to `main` | Release | — | The release PR as one squash, `just sync`, and the applied-catalog readback. |

## Further Notes

**Why this is a new epic and not a reslice.** MIR-425's slice merged with its spec and its children
started, so the reslice window closed at the first started child and the freeze latched. The rule
for a frozen slice is a new epic with the old one run to its release, and the old one has run:
`a7c882c`, PR #100, reviewed PASS. The one acceptance the correction touches — MIR-429's behaviour
3, a stage close waking the loop exactly once — is recorded as superseded by the corrected shape
and cited to the `15:22:13Z` / `15:37:13Z` pair, as the release and review comments on MIR-430
already record. Nothing was missed at a gate: the false sentences were released under the freeze
on purpose, with the correction owed as follow-up work.

**What the drill changed about the design, and what it did not.** It did not change the park, the
iteration, the dispatch rule's filing discipline or the wake inventory: each of those proved green
on the corrected fixture. It changed what the catalog says about them, which is why this slice is
four sentences and a pin rather than a redesign.

**The one platform fact the drill found that this slice does not fix.** `wakeup update` replaces a
rule in place and kills a run it had already queued. It is recorded on the drill's evidence; it is
not a statement in the charter, and correcting it is not this slice's scope. A future reader who
needs it has the drill's comment.

**The cost, stated plainly.** Two Planner runs per child epic instead of one, and one named
reassignment in the park's release. In exchange, a fresh Planner context on a new child epic has a
stated job, the cold start's silence is measured from the right moment, and a programme cannot
stop silently at the first park's next boundary.
