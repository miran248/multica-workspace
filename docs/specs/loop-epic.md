# The loop epic

`integration: MIR-425` — forked from `main` at `38abafa`. The spec is delivered under this
topology, so the record is what a rework and a later reader check against.

Accepted 2026-12-05. Approval is the merge of this spec's pull request into `MIR-425`, which
completes MIR-426 and approves the published set — MIR-427, MIR-428 and MIR-429 in stages 2, 3
and 4, and the final-stage release child MIR-430. MIR-425 is the epic. ADR-0035 records the
decision; the five new terms are defined once in the glossary and `drill` is widened in place.
This slice supersedes nothing.

**The one ordering dependency is satisfied, not pending.** The charter cannot enter
`roles/planner.md` while a brevity cap measures that file, and MIR-424 — drop every brevity cap —
landed on `main` at `38abafa` (#95) before this run: `tests/brevity.test.js` and its three cap
tests are deleted, and no word, byte or character cap survives to bound the charter. MIR-428
therefore carries no blocker edge. An edge to a closed issue records a wait nothing acts on —
the platform starts a ticket when its last *open* blocker ends — so the breakdown's `Blocked by`
cell names the dependency and its landing, and the set carries no edge.

## Problem Statement

The Factory turns one spec into merged code and stops. It has no carrier for the question the
next batch depends on: nothing in the catalog decides what to build next, reads what the last
batch delivered, or files the next spec. Every iteration is a human in a chat room grilling an
idea into an epic. What exists is a delivery machine with a hand-crank.

Each missing piece is cheap to state and expensive to lose.

- **No container.** The epic is single-repo by construction — one integration branch, one release
  child, one `main`. A programme that spans a project's repositories has no carrier at all: it
  borrows an epic and immediately breaks the rule that an epic is one key, one branch, one
  release path. Nothing says a container is allowed to be different, so nothing says what it is
  exempt from either.
- **No iteration boundary.** The stage barrier already orders children inside an epic. Nothing
  reuses it as the rhythm of a programme, so every boundary would become a new rule — a timer, a
  children-done condition, a self-armed wake — and each of those is a wake that fires when no
  person is there.
- **No park.** The catalog has one stop for a decision the loop may not take: `blocked`. Its
  handler is the Planner, so parking there starts a triage run that moves the ticket straight
  back out. `human_progress` is the only status that starts no agent run, and its instruction
  says *implement this ticket*.
- **No continuity.** The epic body is rewritten and its comments are append-only, but a loop that
  decides the next batch on the next run reads neither unless a rule makes it. A run that
  assumes it is the only Planner context will re-decide a batch that is already live.
- **No proof.** `GLOSSARY.md` defines a drill as the proof of a graph change, on a copy of the
  workflow. This slice changes no graph, so its risk — a wake that fires twice, a park that
  starts a run, an iteration that never ends — would ship with nothing but prose behind it.
- **No self-limit.** A loop with no cap and no per-iteration gate is a seat that can decide to
  rewrite the rules it runs under, one iteration at a time.

## Solution

One epic flag, one charter section, one guide section, one ADR, one glossary family, one body
template and one drill. No new project, no new workflow, no new status, no new column, no change
to `templates/workflows/factory.json`.

- **`has-loop` is epic flag #8 and it means *container*.** Its children are child epics, one per
  repository of the project, or `wayfinder:*` decision tickets; a delivery ticket child is a
  finding. It carries no acceptance readback, no integration branch, no release child, no spec
  child and no `Branch:` line — and it is not exempt from the workflow: it enters the Factory
  columns, reaches `done` and `cancelled`, and every child epic it files still lands on `main`
  through its own spec PR merge, which stays the only gate.
- **One iteration is one stage, and the platform's own sub-issue wake is its boundary.** Children
  are created started, nothing is filed ahead, and the stage close is the iteration's end. The
  catalog adds no condition, no timer and no self-armed wake for it.
- **The park is `human_progress`.** A member handler starts no agent run, so the loop's stop is a
  status that waits for a person instead of a run that triages itself back out. It is a named
  prose exception, because that column's instruction says *implement this ticket*.
- **The body is the map, the comments are the journal, and the only number is the count.** Destination,
  standing constraints, decisions so far, not yet specified, out of scope, highest stage used —
  rewritten in place. One journal comment per iteration: what it read, what it decided, the
  in-flight count per phase, why. No cap; a written revisit trigger instead.
- **The loop may not file a change to its own mechanism.** `has-loop`, the charter, the wakes and
  the drill entry arrive through an ordinary epic with a human spec merge, exactly as this one is
  arriving. With no cap and no per-iteration gate, that constraint is what stops a loop from
  rewriting the rules it runs under.
- **The proof is a drill on the live workflow.** The glossary entry widens from *a graph change*
  to *a graph change, or a change to how a wake, a park or an iteration behaves*, and the drill
  proves six named behaviours on a throwaway project before the slice releases.

## The named exceptions

Four, and each is named in the carrier that reads it, so a reviewer can find them all here and
check them there.

- **E1 — the container's shape (D1).** `has-loop` exempts an epic from the acceptance readback, the
  integration branch, the release child, the spec child and the `Branch:` line. It exempts nothing
  else: the workflow, `done`, `cancelled` and each child epic's own spec merge all still apply.
- **E2 — creation into started statuses (D3).** Iteration children are created `epic_progress`,
  `spec_progress` and `todo` instead of the spec-time `backlog`, because there is no per-iteration
  gate and the gate is each child's own spec merge.
- **E3 — the park in `human_progress` (D5).** A column whose instruction says *implement this
  ticket* is the loop's stop, as prose in the charter and the guide; `blocked` is not the park.
- **E4 — the drill ticket's lane (D13).** A Planner-owned ticket with no diff completes on evidence
  in the Planner's own lane, by manual move, because the graph has no status for platform proof and
  this slice adds no column.

Everything else in this document is the general rule applied, not an exception: the flag is a flag,
the stage is a stage, the wake is the platform's, and the sweep is the existing sweep one level up.

## User Stories

1. As the operator, I want one container that runs a programme across a project's repositories, so I stop hand-cranking every iteration.
2. As the operator, I want the next batch decided from the last batch's outcome — its terminal statuses, its acceptance comments and its P2 findings — so the loop closes instead of generating.
3. As the operator, I want an iteration to start when the previous one ends, so no timer decides my programme's rhythm and no wake fires when nobody is there.
4. As the operator, I want a stop I can reach, so a decision the loop may not take ends in my hands and not in a triage run.
5. As the operator, I want the loop to park itself when a theme fails twice or a stage stalls, so a stuck programme costs me a read, not a silent day.
6. As the Planner, I want one body whose sections are rewritten in place and one journal comment per iteration, so the next run of me inherits the decisions and the count instead of inferring both.
7. As the Planner, I want the count of in-flight work stated by phase and no cap, so I am not blocked by an invented limit and not blind to one I already have.
8. As the Planner, I want the charter to be the file I actually read at run start, so a rule that lives only in an epic body does not die with the epic.
9. As the Planner, I want the map template in the charter, so a woken run reads the shape it must write before it writes it.
10. As the Planner, I want my single concurrency slot stated as a fact of filing, so an iteration run reads the journal first and never assumes it is the only Planner context.
11. As the Implementer, I want a loop epic child to look like every other epic, so nothing about my lane changes and `backlog` still means what it meant.
12. As the Reviewer, I want the `has-loop` + `wayfinder:map` pairing declared, so I read one container and not two competing vocabularies.
13. As the Reviewer, I want the exemptions written as exemptions, so "no release child" is a rule I can check and not an omission I have to guess at.
14. As the human seat, I want the loop's park to read as *read the map and flip the status*, so my column instruction's "implement this ticket" has a stated exception.
15. As the human seat, I want the loop to run its iterations without me between parks, so my attention goes to the decisions and not to the cadence.
16. As the release seat, I want the drill green before the release opens, so the slice reaches `main` with its behaviour observed and not only pinned.
17. As a future maintainer, I want the loop's mechanism to arrive through a human spec merge, so a loop can never widen its own authority unobserved.
18. As a future maintainer, I want the six behaviours and the one thing the drill cannot prove stated in those words, so nobody reads a green drill as a proven destination.

## Implementation Decisions

### D1 — The container, defined once (E1)

`has-loop` is the eighth epic flag in `templates/default.json`: key `has-loop`, name `has-loop`,
`resource_type: issue`, `triage: false`, colour `#0f766e`, description *Epic flag: a loop epic
that files its own child epics one iteration at a time.* It sits alphabetically between
`has-human-release` and `needs-info`; the flags are then the five `wayfinder:*` labels, the two
human-mode flags and this one, and `triage: false` keeps it out of the triage mapping the sync
generates for every agent.

**It means container.** What it is exempt from, each stated as an exemption because the default
holds everywhere else:

- no acceptance readback — there is no release of its own to read back;
- no integration branch — it heads no branch and carries no `Branch:` line;
- no release child — a container has no path to `main` of its own;
- no spec child — its map is its body, not a spec PR;
- no `Branch:` line in any ticket body it creates for itself.

What it is not exempt from: it still enters the Factory workflow in a project, still moves through
`backlog` → `epic_progress` → `human_progress` → `epic_progress` → `done`, or to `cancelled`, and
each child epic it files still lands through its own spec PR merge. That merge stays the only
gate on code; the container gates nothing.

**Its children.** A child epic — one per repository of the project, filed by one iteration — or a
`wayfinder:*` decision ticket. A delivery ticket child is a finding: the container is not a
delivery slot, and a run that finds one records it in the journal and does not file a sibling of
the same shape. One repository, one child epic; two repositories, two child epics in the same
iteration stage; a project whose loop epic files a child epic naming a repository twice is a
slicing defect fixed by the next iteration, never by a relation.

`done` retires the programme. There is no release child to complete it and no PR to merge, so
retirement is the human's move after the journal states the outcome: the programme's worth is
the one thing the container cannot read. `cancelled` is the Planner's, because the cascade sweep
is a run's work — a human who decides to abandon the programme says so in the park, and the next
run cancels the container and sweeps in the same run.

### D2 — The iteration and the wake it rides

One iteration is one stage on the loop epic. The boundary is the **platform's** sub-issue wake,
not a catalog rule, and the catalog writes it as `via: stage` with no condition, no timer and no
self-armed wake of its own.

The platform's criteria, in its own terms: it wakes the parent's assignee when a stage closes
while the next stage has `backlog` work to promote — every sub-issue up to that stage has reached
a terminal status, `done` or `cancelled` — and once more when every sub-issue, staged or not, is
closed; a completion that closes nothing is silent; a sibling set with no stages wakes the parent
once, when the last sub-issue finishes; a parent in `backlog` is not woken and catches up once it
leaves `backlog`. This is the reference the catalog already cites for the barrier wake: ADR-0026
makes the platform wake the wake, and the guide names `via: stage` as the blocker the platform
materialises on later-stage children.

Two consequences follow, and they are the reason the loop needs a heartbeat at all.

- **The wake that fires is the all-closed one.** A loop files nothing ahead, so there is
  never later-stage `backlog` work to promote; the wake a loop epic can rely on is the
  all-children-closed wake, and it fires exactly once — when the last child of the iteration
  reaches `done` or `cancelled`. Filing the next stage only after that wake is what keeps the
  count at one.
- **A stage that never closes never wakes.** A child epic that stalls in `in_review` keeps its
  stage open, because `in_review` does not end a stage. That is the stall the heartbeat exists
  for, and the reason the stall rule parks instead of deciding.

**The filing discipline that keeps it single.** Nothing is filed ahead: no child of stage N+1
exists while stage N is open, so no promote wake can fire early. Stage numbers are per parent —
each loop epic owns its own 1..n — and never reused, so a cancelled child's stage is not
recycled. The counter lives in the body as `Highest stage used`, and a run reads it before it
files anything: the next iteration is `Highest stage used + 1`, written back before the run
parks.

### D3 — Iteration children are created started (E2)

An iteration run creates its child epic with `--status epic_progress` and that epic's stage-1
spec child with `--status spec_progress`, in the same run, and files no later stage of its own.
This is the one deliberate exception to spec-time publishing into `backlog`, and the reason is
mechanical:

- **There is no per-iteration gate.** The gate the catalog relies on is each child epic's own spec
  PR merge, approved by the human at `awaiting_merge` in every mode. Parking an iteration's
  children in `backlog` would put them behind a promotion the loop epic does not have — its own
  assignee promotes a frontier only inside a slice it spec'd, and a loop epic has no spec PR.
- **Creation in a started status is what starts the work.** A non-`backlog` status on an
  agent-assigned issue enqueues the assignee; `epic_progress` has no handler, so creating the
  child epic there starts nothing, and its spec child's `spec_progress` starts the Planner's
  spec run. That run queues behind the iteration run on the single Planner slot, which is the
  behaviour the charter states.
- **Nothing else about the child epic changes.** Its own children are published in `backlog` in
  its spec run, its stages order them, and its release child is the only path to `main`.

### D4 — The wake inventory, in full

A loop epic carries exactly two wakes, both armed by the creation run that writes the body, and
each has exactly one purpose:

| Rule | Purpose | Armed |
| --- | --- | --- |
| `--until-status epic_progress --mode continuous` | the park release: the human's flip starts a run within the platform's check interval instead of at the heartbeat | creation run; `wakeup update` when `wakeup list` shows it paused or disabled |
| `--kind every --every 24h` | the heartbeat floor: a stall, a paused rule, an iteration that filed nothing | creation run; `wakeup update` when it is paused |

**One rule per purpose, never a second rule.** `wakeup update <loop-epic> <wakeup-id>` replaces
the whole configuration — every intended field must be supplied — so a run that wants to change
one reads `wakeup list` first and updates in place. A second rule for the same purpose is a
defect: two rules start two runs for one event.

**The park-release rule does not need re-arming after every park, and the reason is a firing
rule.** A condition that already holds fires on the next check, so re-arming the park release
inside `epic_progress` would leave a run queued the moment the current one ends. `--mode
continuous` needs the predicate to turn false first — leaving `epic_progress` for the park — and
fires on the next true turn, so the same rule services every park. `--max-fires 1000` keeps a
long programme from pausing itself; when the platform pauses a rule anyway (`max_fires`, `rate`
or `loop` runaway protection), a paused rule stays off until someone turns it back on, and that
someone is the heartbeat's run.

**The cold start is the trap.** `epic_progress` handles nobody. A loop epic created there without
its heartbeat is born silent: it has no children yet, so no sub-issue wake can fire, and no status
move can start a run. The creation run arms both rules before its last action, and its last
action is the park.

**What the heartbeat may and may not do.** It may refill an iteration that filed nothing, notice
a stall and park with the stall comment, re-arm a paused rule, and correct the body counter
against `issue children`. It may never re-decide a live batch: if the next iteration's children
already exist and are open, the heartbeat records what it saw and moves nothing — re-deciding a
live batch is how one iteration's outcome gets overwritten by a later read of the same facts.

### D5 — The park (E3)

The loop's park is `human_progress`. It is a member handler: entering it assigns the human and
starts no agent run, so the loop stops until a person reads it and moves it to `epic_progress`.
That flip is the programme's one human checkpoint, and `--until-status epic_progress` is what
makes it start a run within seconds rather than at the heartbeat.

`blocked` is not the park. Its handler is the Planner, so the move starts a triage run that reads
the timeline and sends the ticket straight back to a lane — a loop epic parked there would bounce
out of the park on its own, and the park would be a triage step with extra words.

The exception must be prose, twice, and it cannot live in the column: `human_progress`'s column
instruction says *implement this ticket as one reviewable pull request*, and this slice may not
change `templates/workflows/factory.json`. So the charter and the guide each name it as a prose
exception for the loop epic — the same family as the triage out of `blocked` being a rule rather
than an edge: a property of the ticket kind, stated where the reader is, not a new column.

Parking triggers, each triggered and never scheduled:

- **a decision the loop may not take** — including any change to its own mechanism (D10), a
  destination the journal cannot justify, and abandonment, which arrives as a park and is
  cancelled by the next run's sweep;
- **the same theme failing twice** — two iterations whose journal records the same failure;
- **a stage open across two heartbeats with no child movement** — no child status or assignee
  change between the two reads;
- **creation** — the first park is the approval: the body is the map, the human reads it and
  flips the status, and the flip is the signature.

There is no per-iteration human checkpoint. The park is the exception, so a well-behaved
programme can run many iterations without a person; the heartbeat and the stage boundary are the
rhythm, and the park is what interrupts it.

### D6 — The map and the journal

The body is the map, rewritten in place every iteration, in six sections:

```md
## Destination          — what the programme is for, in outcome terms, one paragraph
## Standing constraints — the rules the loop may not decide, including D10, and the operator state it cannot set
## Decisions so far     — one line per decision: what, when, why, and the iteration that made it
## Not yet specified    — the open questions the next iteration must resolve before it can decide
## Out of scope         — what this programme will not do, with the reason
## Highest stage used   — the last stage ordinal this loop epic filed, never reused
```

Comments are append-only: the body changes, the journal does not. One journal comment per
iteration, and a run that does not write one has not run:

```md
## What        — the decision: what this iteration files, or why it files nothing
## Evidence    — what it read: each child's terminal status, its acceptance comment, the P2
                 findings filed against it, and the count per phase
## Next        — the stage filed (or the park and its trigger), and what the next iteration
                 will need to know
```

**What it must read before it decides.** Every child of the closed iteration: its terminal
status, its acceptance comment, and every P2 finding filed against it. A child that left without
acceptance — `cancelled`, or `done` without an acceptance comment — records its reason in the
journal before the next decision is made. That entry is the reason the loop is closed rather than
a generator: the next batch is a response, and a response with no recorded input is a guess.

**Placement.** The template lives in `roles/planner.md`, because that file is what the woken
Planner run actually reads; an epic body template would be a declared document, the catalog
declares no document, and a document no sync deploys is not a carrier. The charter carries the
template and the rule; the guide carries the readable form.

### D7 — The dispatch rule and the pairing

A loop epic's children are child epics, one per repository of the project, or `wayfinder:*`
decision tickets — nothing else. Each child sits in its own stage, and iteration children are
created started (D3):

- **a child epic** opens in `epic_progress` and its stage-1 spec child in `spec_progress`;
- **a decision ticket** is created in `todo` with the Planner as its planned owner, because `todo`
  is the one unstaged-parked status that starts an agent-assigned ticket once the stage barrier
  allows, and a decision run needs the Planner's slot and nothing else. It opens no pull request:
  its deliverable is the decision, written into `Decisions so far`.

**A crossroads is a stage holding one decision.** When the next step is genuinely undecided, the
loop epic also carries `wayfinder:map` and that iteration's stage holds exactly one `wayfinder:*`
decision ticket; the next decision is the next stage. That is wayfinder's one-at-a-time discipline
delivered by the stage barrier's own behaviour rather than by a second rule, and it is why no
iteration stage can hold both a child epic and a decision ticket.

**The pairing is intended.** `has-loop` and `wayfinder:map` may sit on the same epic, and a
reviewer must read that as one container with two vocabularies rather than two competing ones:
`has-loop` says what the container may file (child epics, decisions) and `wayfinder:map` says the
next step is a decision to be taken before a child epic is filed. A reviewer who finds both labels
on an epic whose stage mixes a child epic and a decision ticket has found a defect, not a
duplicate container.

### D8 — Count, don't cap

Every journal states the in-flight count by phase — `spec` (`spec_progress`, `spec_review`),
`delivery` (`in_progress`, `in_review`, `human_progress`, `human_review`), `release`
(`release_progress`, `release_review`) and `merge queue` (`awaiting_merge`) — read from
`multica issue children` over the open child epics and their open children.

There is no in-flight cap. Two things already cap the programme, and neither is a rule the loop
can read against itself:

- **The human merge queue is the de facto cap.** Nothing past a spec merge can land, and the
  human's spec approvals and merges are the throughput. A loop that files faster than the queue
  drains is visible in the count before it is a problem.
- **`planner` is `max_concurrent_tasks: 1`.** Filing is serialized, so an iteration run never
  runs beside another Planner run: it reads the journal first and never assumes it is the only
  Planner context. A second loop epic, a queued spec child or a triaged `blocked` ticket all
  compete for that one slot, and the journal is the only thing that survives the gap.

**The revisit trigger is written, not remembered.** The charter states it: more than five open
child epics, or a spec PR unmerged across two iterations, is the point at which the loop parks
with the count and the reason instead of filing another iteration. That is a trigger to park, not
a cap to enforce: the loop may always file, and the trigger is what makes it ask first.

### D9 — The cascade sweep

The existing per-epic sweep, one level up, and in the same place: the run that cancels the
container. No condition's only trigger is a ticket closing, and no sweep is armed.

Cancelling a loop epic runs, once and in order:

1. for each open child epic, the per-epic sweep — close its open delivery and release PRs, delete
   its integration branch, cancel the children still open, and record what merged and what is
   abandoned;
2. cancel the child epic itself, carrying that record in one comment;
3. delete nothing under `main`: a child whose release merged stays `done`, and the container's
   record names it as delivered;
4. post the container's own cascade record — one comment naming every child epic, what merged,
   what is abandoned and why the programme stopped — then move to `cancelled`.

A `done` container is not swept: retirement is not abandonment, and a retired programme's child
epics live or die on their own. If a child's release already merged, the container's record cites
it and the sweep leaves it alone.

### D10 — The standing constraint

The loop's destination may never include `has-loop`, its charter section, its wakes, or the
`drill` entry. Those four arrive through an ordinary epic with a human spec merge — exactly as
this one is arriving: a grilling, a spec child, a spec PR, a human approval.

With no in-flight cap and no per-iteration gate, this is the only thing standing between a loop
and its own authority: every other rule is a rule the loop may decide about, and these four are
the rules it must not. The constraint is therefore load-bearing rather than tidy — a loop that
could file a child epic to widen `has-loop`'s exemptions, or to disarm its own heartbeat, or to
redefine `drill`, could rewrite the terms of its own review.

The rule is checkable at two points: an iteration run may not file a child epic whose destination
names any of the four, and the Reviewer sends back a spec PR whose `## Touch` reaches
`templates/default.json`'s label table, `roles/planner.md`'s loop section, its wake inventory or
the glossary's `drill` entry when its epic sits under a loop epic. The change is not forbidden —
it is forbidden *here*, and it is ordinary work everywhere else.

### D11 — The drill, and what it cannot prove

`GLOSSARY.md` widens `drill` in place, from *a graph change on a copy of a workflow* to *a graph
change, or a change to how a wake, a park or an iteration behaves* — the live Factory workflow for
the second case, a copy for the first, because this slice changes no graph and there is nothing to
copy.

The drill is one throwaway project and two disposable repositories, the live Factory workflow
bound to the project, one loop epic carrying `has-loop` and the heartbeat, and one iteration
filing one child epic per repository. It is driven from this spec's rules at the integration
branch head: the charter is not deployed until the release, so the drill proves the platform's
behaviour from the spec, and the deployed catalog is the release's readback.

**The six behaviours it proves, each by `issue timeline`, per wake and per silence:**

1. `--until-status epic_progress` fires on the human's flip and not before it;
2. the `--every 24h` heartbeat does not re-decide a live batch;
3. a stage close wakes the loop exactly once — the all-closed wake, and no second run;
4. a crossroads' decision ticket closing its stage produces that wake;
5. a park in `human_progress` starts no agent run;
6. the cancellation runs the cascade sweep, in the run that cancels.

**What no drill can prove:** whether the destination was worth choosing. A drill can prove that a
wake fired, a park held, a child epic landed and a sweep finished. It cannot prove that the batch
was the right batch, and no test can — that judgement is the human's flip at each park and the
journal that gives them something to judge.

### D12 — The seed destination

The first live loop epic's destination is not a feature. It is the **operator delta**: the
difference between what the guide says a Factory repository carries and what the project's
repositories actually carry. Four facts, per repository, each cited by the guide section that
states it rather than by a line number — stage 3 edits that file, and a line is not a citation:

- **Allow auto-merge is off** — *Edge cases*, "Auto-merge stays off";
- **Automatically delete head branches is on** — *Edge cases*, "Branch cleanup";
- **the up-to-date requirement is on**, and the Reviewer's `mergeStateStatus` read is what makes it
  observable — *Release order* and the *Live acceptance* row "no serialization";
- **the project binds the repository as a resource** — the *Live acceptance* preamble, so a loop
  epic's iteration has a repository to file a child epic against.

The catalog asserts the requirement — the guide names each as expected operator state — and
verifies nothing: repository settings are not in Git, and no sync can read them. What proves the
delta is a manual read, per repository, recorded in the journal; a gap is an operator delta
reported on the container, never a park and never a fix the catalog cannot make. The first
iteration's per-repository children are then ordinary: one child epic per repository, each fixing
what that repository's read found.

**Why the gaps this slice fixes cannot be the seed.** Every one of them is closed here: the flag
is shipped in MIR-427, the charter and the dispatch rule in MIR-428, the five terms and the ADR in
this spec's own pull request, the behaviour in MIR-429. A loop's first destination cannot be the mechanism that makes the loop
exist — it would file child epics to deliver the container that files child epics, which is a
requirement on the thing being built rather than a use of it. The seed destination is therefore
the one category of work the catalog can only name: the operator state its own projects owe.

The read's scope is the workspace's live projects, each with its repository resources; it is a
read at the spec sha and again in the first iteration, never a claim recorded here. A project
binding two repositories gets two child epics from one iteration — which is the shape the drill
already proves.

### D13 — The charter's home

Three carriers, one each, and no fourth:

- **`roles/planner.md`** carries the loop section: the map template, the dispatch rule, the wake
  inventory and the re-arm, the park and its triggers, the count rule and its revisit trigger, the
  cascade sweep, the standing constraint, and the second exception — the drill ticket that
  completes on evidence rather than a merge (E4). It is the file the woken Planner run reads, so
  it is where the rule lives.
- **`docs/factory.md`** carries the readable rule: a loop section naming the container and its
  exemptions, the iteration as a stage on the platform's wake, children created started, the park
  as a prose exception, the count, the standing constraint and the cascade sweep one level up.
- **`docs/adr/0035-…`** carries the decision (D14).

MIR-424 has landed, so the charter has no length bound to work around. What it must not do is
become a second copy of the shared contract. The charter names the route instead of restating it,
and the suite already enforces the boundary: `tests/contracts.test.js` rejects a role carrying
`Branch:`, `Touch:`, `Repo:`, `Conventional Commits`, `squash`, `auto-merge`, `one PR`,
`delivering ticket` or `head branch`, and the same matrix rejects a role that restates the exit
rule, the creation rule or the base-merge rule. The loop section's own words are only the ones
shared cannot know: the map, the journal, the iteration, the park, the count, the dispatch, the
sweep and the standing constraint — with the shared rule cited by name where a run could otherwise
have to guess it.

**The drill's lane, and the second prose exception (E4).** A drill ticket produces platform evidence
and no diff, and the graph has no status for that. The charter names the route, against the
four-row promotion table, which would send a delivery child to `in_progress` and its Implementer:
the drill child is promoted into the Planner's own lane, `spec_progress`, where a Planner run
executes it, and the Planner completes it on the archived evidence by manual move to `done` — the
one Planner-owned ticket that completes on evidence instead of a merge, and the one delivery child
whose promotion bypasses the table. Both are stated as overrides, so no run invents a column and no
Reviewer waits for a PR that will never exist. The drill is stage 4 and the release stage 5, so the
release child does not open until the drill is green.

### D14 — The ADR

`docs/adr/0035-the-loop-epic-runs-its-own-iterations.md`, in the house format — `Status: Accepted,
2026-12-05 (approved in the MIR-426 spec)`, `Supersedes: nothing`, `## Context`, `## Decision`,
`## Consequences` — one decision long.

**The number is 0035, not 0034.** The ticket named 0034 because 0033 was the last number when it
was written; ADR-0034 (a role may pin its model) shipped in #93 before this run. Taking 0034 would
collide with a live file that `tests/docs.test.js` reads, so this slice takes the next free number
and the delta is recorded here. Nothing else about the ADR placement changes: it supersedes
nothing, and ADR-0026's platform wake stands and is used, not amended.

### D15 — The vocabulary

Five entries, each defined once in the sense this spec uses it, in a new `## The loop` section of
`GLOSSARY.md` after `## Factory`:

- **loop epic** — the `has-loop` container; what it is and what it is exempt from;
- **iteration** — one stage on the loop epic, its boundary the platform's sub-issue wake, nothing
  filed ahead;
- **park** — `human_progress` for this container: a member handler that starts no run, with its
  triggers;
- **crossroads** — a stage holding one `wayfinder:*` decision ticket, the container carrying both
  labels;
- **count, don't cap** — the journaled in-flight count by phase, no cap, the written revisit
  trigger.

`drill` is widened in place (D11) and not duplicated: one entry, one definition, the added clause
inside it.

### D16 — The pins

The expected snapshot is the pins, per file. Each named rule is a presence assertion; each named
absence is a negative; a rule that loses either fails the suite.

**`tests/labels.test.js`** — the catalog's label surface:

- the class title reads seven triage labels and **eight** flags;
- `has-loop` appears in the key-to-name map as `'has-loop': 'has-loop'`, and the declared key set
  still deep-equals that map, so an extra or missing label fails;
- the non-triage set is unchanged (the seven triage labels), so a flag that loses `triage: false`
  fails;
- the flag set is asserted explicitly as the eight names — the five `wayfinder:*` keys, the two
  human-mode keys and `has-loop` — with `triage: false` on each;
- the four live-label counts move from fourteen to fifteen, and the sync tests still assert one
  label per declared key.

**`tests/factory-workflow.test.js`** — the guide, the dispatch rule, the park and the graph:

- a loop test reads `docs/factory.md` and asserts the loop section: the container and its
  exemptions, the iteration as a stage on the platform's wake with nothing filed ahead, children
  created started, the `human_progress` park as a named exception with its triggers, the count and
  its revisit trigger, and the cascade sweep one level up;
- the same test reads the guide's dispatch rule: a loop epic's children are child epics, one per
  repository, or `wayfinder:*` decision tickets; a crossroads is one decision per stage; the
  `has-loop` + `wayfinder:map` pairing is declared intended;
- the park exception is asserted in both prose carriers — `docs/factory.md` and
  `roles/planner.md` — and the guide still says `blocked` is triage, so a park that drifts back to
  `blocked` fails;
- `templates/workflows/factory.json` is asserted **unchanged**: the resolved workflow's status
  keys, each handler's type and role, and each `next`/`back` edge deep-equal the fifteen-column
  snapshot this suite already pins, and a new loop status, column or handler fails that
  comparison. The file is not merely intended to be untouched.

**`tests/contracts.test.js`** — the glossary, where the glossary is already pinned:

- the five new terms are asserted present, each exactly once (`**loop epic**`, `**iteration**`,
  `**park**`, `**crossroads**`, `**count, don't cap**`), so a second definition fails;
- `drill` is asserted widened in place: one `**drill**` entry, carrying *a graph change, or a change
  to how a wake, a park or an iteration behaves* and the live-workflow case, and no second drill
  paragraph beyond its own body;
- the charter is asserted to carry the loop section's vocabulary without repeating shared
  `## Delivery` or `## Handoffs` — the existing "no role repeats a delivery rule" matrix covers the
  shared phrases, and the loop test adds the loop-only phrases the charter must carry: the map, the
  journal, the iteration, the park, the count, the dispatch, the cascade sweep and the standing
  constraint.

No new test file: three existing readers gain the pins, so the suite's shape does not change.

## Testing Decisions

The seam is the existing offline matrix, not a new module. The three readers above already exist
and already read the files this slice edits: `tests/labels.test.js` reads the catalog's label
table and drives the sync fixture, `tests/factory-workflow.test.js` resolves the workflow and reads
the guide and the roles together, and `tests/contracts.test.js` reads the glossary and the shared
contract with a violation-function per rule family. Each addition is a rule function beside its
neighbours, so the negative case is testable the same way the positives are: a mutated input must
produce a violation.

A good test here asserts a rendered, external property: the flag's `triage: false` in the resolved
catalog, the fifteen-by-name sync, the guide's sentences, the workflow's status keys and edges, the
glossary's terms. It does not import a helper, count words, or assert a file's byte length. The
negative assertions carry the weight: no ninth flag, no triage-mapped `has-loop`, no loop status,
no park that reads as `blocked`, no second `drill` entry, no repeated delivery phrase in the
charter.

## Live acceptance

The offline pins cannot prove a wake, a park or an iteration — the platform owns those. The drill
is that proof, and it is stage 4, gating the release.

| Scenario | Shape | Expected evidence |
| --- | --- | --- |
| park release | a loop epic parked in `human_progress`, the human moves it to `epic_progress` | one Planner run starts after the flip and none before it, on `issue timeline` |
| heartbeat silence | a live iteration with children open | the 24h heartbeat's run reads the journal, records what it saw, files nothing and re-decides nothing |
| stage close | an iteration's last child reaches `done` or `cancelled` | exactly one wake starts the next iteration; no second run and no duplicate child |
| crossroads | a stage holding one `wayfinder:*` decision ticket | the decision ticket closes, the stage closes, one wake starts the next decision's stage |
| park starts nothing | a loop epic moved to `human_progress` | the assignee becomes the human's seat; no agent run starts |
| cascade sweep | a loop epic cancelled with two open child epics | the run that cancels closes their PRs, deletes their branches, cancels them, records what merged, then cancels the container |

The drill's own project, repositories, epics and PRs are archived or cancelled when green, and the
evidence is attached to MIR-429 before it completes.

## Out of Scope

- Any new project, workflow, status, column or handler; `templates/workflows/factory.json` is
  untouched by the whole slice, and the flag, the charter, the guide and the ADR carry the change.
- A per-iteration human checkpoint, an in-flight cap, a scheduler, an autopilot, or a second
  container vocabulary.
- Automatic filing of the seed destination's operator deltas: the catalog cannot read repository
  settings, so the delta is reported, never fixed by the loop.
- A loop epic's own acceptance readback or release child. The container has no path to `main`.
- Changing `has-human-release` or `has-human-implementer`, the promotion table, the exit rule or the
  review lanes. A loop epic's children are ordinary epics in every one of those.
- Superseding any earlier ADR. ADR-0026's platform wake is used, not amended.

## Proposed breakdown

The spec run publishes every child but stage 1 in `backlog`, under the epic, in stage order; the
final-stage release child was created last. Stage 3 follows stage 2 because the charter's pins read
the flag's test; stage 4 follows stage 3 because the drill needs the charter's rules to drive, and
the release follows everything. The one cross-ticket dependency this slice had — the caps drop —
landed as MIR-424 at `38abafa` (#95), so no blocker edge is set and the cell records the state.

| Stage | Ticket | Assignee | Blocked by | Delivers |
| --- | --- | --- | --- | --- |
| 1 | MIR-426 — Spec: the loop epic | Planner | — | This document, ADR-0035, the five terms and the widened `drill` entry; its merge approves the published set. |
| 2 | MIR-427 — Catalog: the `has-loop` label | Implementer | — | The eighth flag and its `triage: false`, the fifteen-label sync and the label test's pins. |
| 3 | MIR-428 — Catalog: the loop charter, its map and its dispatch | Implementer | MIR-424 — landed (#95), no wait outstanding | The loop section and map template in the Planner's contract, the guide section, the dispatch rule, the park exception, the count, the cascade sweep, the standing constraint and the offline pins. |
| 4 | MIR-429 — Drill: the loop epic's wakes | Planner | — | The throwaway project, two disposable repositories, the live Factory workflow, the six behaviours with `issue timeline` evidence, archived when green. Gates the release. |
| 5 | MIR-430 — Release the loop epic to `main` | Release | — | The release PR as one squash, `just sync`, the applied-catalog readback and the executed set against this snapshot. |

## Further Notes

**Why the park is not a new column.** A status means nothing without a handler, and no handler can
mean *a human decides*. `human_progress` already means that: it is a member handler, it starts no
run, and its instruction is about the human's implementation. The gap between the instruction and
the loop's use of it is one sentence of prose, in two carriers. A new column would need the
workflow file, a handler, a route pair and a sync, and it would buy the loop nothing the park
does not already have.

**Why the count replaces the cap.** An in-flight cap is a number the catalog cannot know: it
depends on the human's merge capacity, the project's repositories and the pace of the programme. A
wrong cap blocks the loop; a right one becomes wrong as the queue changes. The count gives the
reader the fact the cap was standing in for, and the revisit trigger names the point at which a
person should look — which is exactly what the park is for.

**Why the heartbeat is the floor and not the rhythm.** The stage boundary is the rhythm: the next
iteration starts when the last child of this one ends. The heartbeat exists for the states the
boundary cannot see — a stage that never closes because a child sits in `in_review`, a rule the
platform paused, a run that filed nothing and ended. It is a floor precisely because it is not a
schedule: it may look, and it may refill, and it may never decide over a live batch.

**Why the flag and the map may share an epic.** Two vocabularies, one container. `has-loop` says
what the epic may file and what it is exempt from; `wayfinder:map` says the next step is a
decision, not a batch. A crossroads stage is the overlap, and the stage barrier delivers
wayfinder's one-at-a-time discipline. The alternative — two containers, one mapping and one
deciding — would need a relation between them, and the catalog's answer to a relation is a
blocker, which cannot express "this epic is the map for that epic".

**Why `has-loop` is the eighth flag and not a workflow column.** The mode labels already prove the
pattern: a fact about the ticket's shape belongs on the ticket, where the creator sets it and every
reader reads it, not in a column whose handler would have to infer it. A loop epic's differences
are exactly the kind of fact a label carries — what it is exempt from — and the workflow's
fifteen columns are what every other ticket keeps unchanged.
