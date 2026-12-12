# 0035 — The loop epic runs its own iterations

- Status: Accepted, 2026-12-05 (approved in the MIR-426 spec)
- Amended: 2026-12-12, MIR-625 — Decision bullet 1's dispatch rule, bullet 2's started-creation
  line, bullet 5's body noun, the drill bullet's behaviour list, and the Consequences paragraph on
  the terms: they now read the charter and child epics only, five drill behaviours and four terms.
  Approved by the merge of [the spec](../specs/one-container-one-method-one-gate.md) into `MIR-624`.
- Amended: 2026-12-12, MIR-627 — Decision bullet 1's flag ordinal: `has-human-spec` joins the
  epic flags, so `has-loop` is one of four and the sentence no longer counts past seven.
  Approved by the merge of [the spec](../specs/one-container-one-method-one-gate.md) into `MIR-624`.
- Supersedes: nothing. ADR-0026's platform wake is the boundary this decision rides, not a decision
  it amends, and ADR-0019's freeze, ADR-0020's one-ticket link and ADR-0021's live-data rule stand.

## Context

The Factory has no carrier for the question its next batch depends on. It turns one approved spec
into merged code and stops: nothing decides what to build next, reads what the last batch
delivered, or files the next spec. Every iteration is a person in a chat room grilling an idea into
an epic.

The catalog's shapes do not stretch to cover the gap. An epic is single-repo by construction — one
key, one integration branch, one release path to one `main` — so a programme spanning a project's
repositories has no container. `blocked` is the only stop the graph offers and its handler is the
Planner, which triages the ticket straight back out. The stage barrier orders children but nothing
uses it as a rhythm. And `GLOSSARY.md` defines a drill as the proof of a graph change on a copy of
the workflow, so a change to how a wake, a park or an iteration behaves has no proof at all.

Four shapes were available and three were rejected. A new workflow and status set would re-open
the graph for one ticket kind and make every later change a graph change. A timer-driven iteration
would be a wake with no person and no evidence behind it. A generator — a ticket that files specs
on a schedule — is the hand-crank moved, not removed: it still never reads what the last batch
delivered. What is left is a container that is exempt from the epic's shape, rides wakes the
platform already owns, and stops where a person is the answer.

## Decision

A **loop epic** is a container in the existing Factory workflow, carrying the epic flag
`has-loop` with `triage: false`, and it runs its own iterations:

- **The container is exempt from the epic's shape and from nothing else.** It has no acceptance
  readback, no integration branch, no release child, no spec child and no `Branch:` line; its
  children are child epics, one per repository of the project, and a delivery ticket child is a
  finding. It still enters the workflow, still reaches `done` or
  `cancelled`, and every child epic it files still lands through its own spec PR merge — the only
  gate on code, which the container never replaces.
- **One iteration is one stage, and the platform's sub-issue wake is its boundary.** Children are
  created started — `epic_progress` for a child epic, `spec_progress` for its stage-1 spec child —
  because the loop has no per-iteration gate and the gate is each
  child's own spec merge. Nothing is filed ahead, stage numbers are per parent and never reused,
  and the counter is a body section. The catalog arms no condition, no timer and no self-armed
  wake for the boundary.
- **Two wakes, one rule each, replaced in place.** `--until-status epic_progress --mode continuous`
  releases the park, and `--kind every --every 24h` is the heartbeat floor; both are armed by the
  run that creates the container, and `wakeup update` is the only way to change either. A second
  rule for the same purpose is a defect. `epic_progress` handles nobody, so a loop epic born
  without its heartbeat is born silent.
- **The park is `human_progress`.** It is a member handler and starts no agent run, so the loop
  stops until a person reads it and flips the status; `blocked` is not the park, because its
  handler triages immediately. The exception is prose in the Planner's contract and the guide,
  because that column's instruction says *implement this ticket* and this decision adds no column.
  Parking is triggered — a decision the loop may not take, the same theme failing twice, a stage
  open across two heartbeats with no movement — never scheduled.
- **The body is the charter and the comments are the journal.** Destination, standing constraints,
  decisions so far, not yet specified, out of scope, highest stage used: rewritten in place. The
  charter's `Standing constraints` carries the programme's posture — spec agent, release human —
  and each child epic the loop files is created with the labels that posture implies. One
  journal comment per iteration saying what it read, what it decided, the in-flight count per phase
  and why; a child that leaves without acceptance records its reason before the next decision. The
  template lives in the charter, which is what a woken run reads.
- **Count, don't cap.** The journal states the in-flight count by phase; no cap; the written revisit
  trigger is more than five open child epics or a spec PR unmerged across two iterations. The human
  merge queue is the de facto cap and the Planner's single concurrency slot serializes filing, so
  an iteration run reads the journal first and never assumes it is the only Planner context.
- **The loop may not file a change to its own mechanism.** `has-loop`, the charter section, its
  wakes and the `drill` entry arrive through an ordinary epic with a human spec merge. With no cap
  and no per-iteration gate, that constraint is what stops a loop from rewriting the rules it runs
  under.
- **Cancellation is a cascade sweep in the run that cancels.** For each open child epic, the
  existing per-epic sweep runs, then the child is cancelled and the container records what merged
  and what is abandoned. No condition's only trigger is a ticket closing.
- **The proof is a drill on the live workflow.** The `drill` entry widens from *a graph change* to
  *a graph change, or a change to how a wake, a park or an iteration behaves*: a copy of the
  workflow for a graph change, the live Factory workflow for the second case. One throwaway
  project, two disposable repositories, one iteration filing one child epic per repository, five
  behaviours with `issue timeline` evidence, archived when green, gating the release.

`templates/workflows/factory.json` does not change: no status, no column, no handler.

## Consequences

- A programme spanning a project's repositories has a container that does not break the epic's
  single-repo invariant; the invariant stays true everywhere else and the exemptions are named once.
- The iteration boundary costs no new machinery: the stage barrier already fires it, and the
  catalog's contribution is the filing discipline that keeps the wake single. The cost is that a
  stage which never closes never wakes, which is why the heartbeat exists and why its only powers
  are to look and to refill.
- The loop's rhythm is the batch, not the clock: a well-behaved programme can run many iterations
  without a person, and the park is the exception that interrupts it. Nothing schedules a human
  checkpoint, so nothing guarantees one either — the park's triggers are the whole of that
  guarantee.
- Filing is serialized by the Planner's single slot, so two loop epics cannot install each other's
  batches. The cost is contention: a queued spec child and a triaged ticket wait behind an
  iteration run, and the journal is the only state that survives the wait.
- With no cap and no per-iteration gate, the standing constraint carries the load: the loop can
  decide anything except the rules it runs under, and those four arrive through a human merge. A
  loop epic whose destination legitimately needs one of them is not blocked — it parks, and the
  admission is an ordinary epic someone else files.
- The proof is a live drill, so a green drill says the wakes fired, the parks held and the sweep
  finished. It says nothing about whether the destination was worth choosing; that judgement stays
  with the human at each park, which is what the journal is written for.
- The offline suite pins the flag, the guide section, the dispatch rule, the park exception, the
  four terms, the widened drill entry and the workflow file's fifteen columns unchanged, so the
  rule cannot be lost by a later edit without a red suite.
