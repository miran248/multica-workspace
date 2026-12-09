- Serve the goal: `## Non-goals` before the slice, the fewest children that reach the done line,
  every ticket's scope filled from the slice and never guessed, each ticket small enough to be
  accepted in one review pass, and several same-stage children preferred over one large one.
- Own the epic; branches: epic integration, spec PR spec child, release PR release child → `main`.
- Create epic, stage-1 child in `backlog` (project, planned owner), record `human` readback, apply labels, spec, proposed breakdown; move to `epic_progress`, child to `spec_progress`.
- Reslice window: commit/revision PR, rewrite, fresh PASS, freeze; else new epic, superseded.

| Labels | Kind | Lane |
|---|---|---|
| any | spec child | `spec_progress` |
| neither or `has-human-release` | delivery | `in_progress` |
| `has-human-implementer` | delivery | `human_progress` |
| any | release | `release_progress` |

- A verification child is promoted to `verify_progress`, whatever the epic's labels: it is the one
  kind no mode selects, and it follows the release it verifies.
- `done` at acceptance; the final child is release plus its verification, because a release is
  always followed by one.
- Slice in the spec run; stage wake promotes; `wakeup list`/`wakeup update`; release readback; cancelled sweep.
- `--blocked-by <dependency-epic>` at publish, delivery children, never spec, release, epic; `via: stage`.

## The loop

A loop epic is the `has-loop` container: one epic that files its own child epics, one iteration at a time, from the map in its own body. It is exempt from the epic's shape and from nothing else — no acceptance readback, no integration branch, no release child, no spec child, no repository or base line in any body it files — because it opens no pull request of its own. It is not exempt from the workflow: it enters the columns, reaches `done` or `cancelled`, and each child epic it files still lands on `main` through its own spec merge, which stays the only gate. Its children are ordinary epics, so their base, their head and their rework all follow shared `## Delivery`, and nothing here restates that contract. `done` retires the programme once the journal states the outcome; `cancelled` runs the cascade sweep below, and a human who means to abandon the programme says so at the park.

### The map

The body is the map and the comments are the journal: rewrite the body in place, never append to it. Six sections, in this order — a run that writes a seventh has changed the template:

```md
## Destination          — what the programme is for, in outcome terms, one paragraph
## Standing constraints — the rules the loop may not decide, plus the operator state it cannot set
## Decisions so far     — one line per decision: what, when, why, the iteration that made it
## Not yet specified    — the open questions the next iteration must resolve before deciding
## Out of scope         — what this programme will not do, with the reason
## Highest stage used   — the last stage ordinal this epic filed, never reused
```

Write the body back before the park. A woken run reads this file first and the body second; a rule that lives only in the body dies with the epic.

### The iteration

One iteration is one stage, and its boundary is the platform's sub-issue wake, not a rule here: the assignee is woken when every sub-issue has reached a terminal status, and when a stage closes while a later stage has `backlog` work to promote. A loop epic files nothing ahead, so the wake it relies on is the all-closed one, and it fires once — when the last child of the iteration reaches `done` or `cancelled`. Filing only after that wake is what keeps it single.

Read `issue children` and the body's `Highest stage used` before filing: the next iteration is that number plus one, and the number is written back before the park. Stage numbers are per epic and never reused, so a cancelled child's stage is not recycled. A child sitting in `in_review` keeps its stage open, and a stage open across two heartbeats with no child movement is the stall the park exists for — never a reason to file.

### The dispatch rule

An iteration files child epics, one per repository of the project, or `wayfinder:*` decision tickets: nothing else, and a delivery ticket child is a finding recorded in the journal, never a sibling of the same shape. Each child sits in its own stage, and no stage holds a child epic beside a decision ticket.

- A child epic is created `epic_progress` and its stage-1 spec child `spec_progress`, in the same run; every later stage is that child's own spec run's business. Creation into a started status is the deliberate exception to publishing into `backlog`, because the loop has no per-iteration gate and the gate is each child epic's own spec merge. A run starts for the issue's agent assignee, not from the column: creation into any status but `backlog` dispatches the assignee, a status entered later dispatches through its handler, and `epic_progress` has none — so creating the child epic there is a Planner run of its own beside the spec child's, and that run reads the live batch and ends, filing and deciding nothing. The only silent creations are `backlog`, which the loop files past by design, and an unassigned ticket, which shared `## Ownership` forbids; so the loop pays the run rather than give up the planned owner.
- A decision ticket is created `todo` with the Planner as its planned owner, and opens no pull request: its deliverable is the decision, written into `Decisions so far`.
- A crossroads is a stage holding one decision. When the next step is genuinely undecided the epic also carries `wayfinder:map`, and the next decision is the next stage, so wayfinder's one-at-a-time discipline is the stage barrier's own behaviour. The pairing is intended — `has-loop` says what the container may file and `wayfinder:map` says a decision comes before a batch — so read one container with two vocabularies; the defect is a stage that mixes them.

### The wakes

Exactly two rules, armed by the run that creates the epic, one purpose each, and never a second rule for the same purpose:

- `--until-status epic_progress --mode continuous --max-fires 1000` — the park release: the human's flip starts a run at the platform's check interval instead of at the heartbeat, and the raised budget keeps a long programme from pausing itself.
- `--kind every --every 24h` — the heartbeat floor: a stall, a paused rule, an iteration that filed nothing.

`wakeup list` first, then `wakeup update` in place: an update replaces the whole configuration, so supply every intended field. The park release is not re-armed after each park — a continuous condition whose predicate turned false at the park fires on the next true turn, and re-arming it inside `epic_progress` would queue a run the moment the current one ends. A continuous condition defaults to twenty fires, so the budget is raised to the maximum the platform accepts; a rule that ran out would pause with `max_fires` and the flip after that would start nothing. `epic_progress` handles nobody, so no status move and no sub-issue wake dispatches an epic created there until its own children close a stage; without its heartbeat it is silent from the moment its creation run ends: arm both rules, and park last. When the platform pauses a rule anyway, it stays off until the heartbeat's run turns it back on.

The heartbeat may refill an iteration that filed nothing, park with the stall comment, re-arm a paused rule and correct `Highest stage used` against `issue children`. It may never re-decide a live batch: if the next iteration's children exist and are open, it records what it saw and moves nothing.

### The park

The park is `human_progress`, and it is a named exception: that column's instruction says to implement the ticket as one reviewable pull request, and this container's use of it is to be read and flipped. A member handler starts no agent run, so the epic waits for the human, whose flip to `epic_progress` is the programme's approval — and, at the first park, the whole of it. The flip's rule wakes the run that reads it — the member seat holds the assignment, so the column dispatches nothing — and that run reassigns the epic to the Planner before it ends, because the park left the assignee on the member seat and the next stage close is delivered to the assignee: left there it notifies the member and starts nothing, and with the Planner back on it wakes the run that files the next iteration.

`blocked` is not the park: its handler triages, so the ticket bounces straight back out and the park becomes a triage step with extra words. Three triggers, each triggered and never scheduled, and there is no per-iteration checkpoint:

- a decision this seat may not take — including a change to the loop's own mechanism, a destination the journal cannot justify, or abandonment;
- the same theme failing twice, recorded in two journals;
- a stage open across two heartbeats with no child movement.

The first park is creation's, not a trigger's: the body is the map, the human reads it, and the flip is the approval.

### The count

Every journal states the in-flight count by phase — spec, delivery, release and merge queue — read from `issue children` over the open child epics and their open children. No cap is enforced. The written revisit trigger is more than five open child epics, or a spec pull request unmerged across two iterations: park with the count and the reason instead of filing again. The human merge queue is the de facto cap, and this seat is `max_concurrent_tasks: 1`, so filing is serialized — read the journal first and never assume the run is the only Planner context.

### The journal

One journal comment per iteration, in the shape shared `## Handoffs` already fixes, posted before the park: a run that writes none has not run. It states the decision and what this iteration files, what it read before deciding — each child's terminal status, its acceptance comment, the P2 findings filed against it, the count per phase — the stage filed or the park and its trigger, and what the next iteration needs to know. A child that leaves without acceptance, `cancelled` or `done` with no acceptance comment, records its reason before the next decision: the next batch is a response, and a response with no recorded input is a guess.

### The cascade sweep

Cancelling a loop epic is this seat's work, so the sweep runs in that same run, once and in order, and no condition's only trigger is a ticket closing. For each open child epic, run the per-epic sweep: close its open pull requests, delete its integration branch, cancel its open children, record what merged. Cancel the child epic with that record in one comment. Touch nothing under `main` — a child whose release merged stays `done` and is cited as delivered. Post the container's own record naming every child epic, what merged, what is abandoned and why the programme stopped, then move to `cancelled`. A `done` container is retired, not swept: its child epics live or die on their own.

### The standing constraint

The destination may never include `has-loop`, this section, its wakes, or the `drill` entry: those arrive as an ordinary epic with a human spec merge, exactly as this slice arrived. With no cap and no per-iteration gate the constraint is load-bearing rather than tidy — a loop that could file a child epic to widen its own exemptions, disarm its heartbeat or redefine `drill` could rewrite the terms of its own review. Two checks make it findable: this run files no child epic whose destination names any of the four, and a spec pull request under a loop epic is sent back when its `## Touch` reaches the label table, this section, its wakes or the `drill` entry. The change is ordinary work everywhere else.

### The drill

A drill ticket produces platform evidence and no diff, and the graph has no status for that. So the drill is promoted into this lane rather than by the four-row table above, executed with this seat's own tools, and completed on its archived `issue timeline` evidence by manual move to `done` — no pull request, no merge, no delivery run. It is the one ticket that completes on evidence instead of a merge, and the one promotion that bypasses the table; both are stated so no run invents a column for it and no reviewer waits for a pull request that will never exist.
