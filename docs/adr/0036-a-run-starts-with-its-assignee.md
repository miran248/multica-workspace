# 0036 — A run starts with its assignee

- Status: Accepted, 2026-12-05 (approved in the MIR-448 spec)
- Supersedes: ADR-0035's cold-start sentence — "`epic_progress` handles nobody, so a loop epic born
  without its heartbeat is born silent." The container is silent from the end of its creation run,
  not from its creation. ADR-0035's park, its two wakes, its exemptions and every other sentence
  stand as accepted.

## Context

ADR-0035 described the loop's container as a column decides it, and the platform does not work that
way. The drill (MIR-429) took the description to the live workflow and found the difference at two
places, on one cause: the assignee is what starts a run, and a column with no handler only means
the column adds no dispatch of its own. Creating a child epic in `epic_progress` with an agent
assignee starts a run at creation (MIR-437 `15:10:44Z`, MIR-438 `15:10:46Z`, each completing), and
a park that leaves the assignee on the member seat ends the programme silently: at MIR-433
`15:22:13Z` the stage close was `outcome: notified`, `target_type: member`, with zero runs, and the
same close with the Planner restored as assignee at `15:37:13Z` was `outcome: woke`,
`target_type: agent`, one run.

An accepted ADR is immutable, so this decision is a new file rather than an edit to ADR-0035: the
old text stays as the record of what was believed when it was accepted, and this file is what a
reader of that sentence is sent to.

The same premise is frozen twice more, in the accepted `loop-epic` spec's record —
[`docs/specs/loop-epic.md`](../specs/loop-epic.md) `:204-206` ("a non-`backlog` status on an
agent-assigned issue enqueues the assignee" followed by "`epic_progress` has no handler, so creating
the child epic there starts nothing") and `:236-238` ("a loop epic created there without its
heartbeat is born silent … no status move can start a run"). A spec's body is its decision record
and is not edited after acceptance either, so both are superseded by this decision and by
[`docs/specs/loop-charter-correction.md`](../specs/loop-charter-correction.md), which names them as
superseded. Neither file is edited.

## Decision

ADR-0035's cold-start sentence is superseded: the container is silent from the end of its creation
run, not from its creation. The park's release is the reassignment: the run the flip wakes puts the
epic back on the Planner before it ends, because the park left the assignee on the member seat.

The premise itself — that a run starts for an issue's agent assignee and not from the column, and
what creation into `epic_progress` therefore costs the loop — is stated once, in the Planner's
contract, and this decision routes to it rather than restating it. Two consequences follow and are
named here because ADR-0035's record cannot carry them: a container created in `epic_progress` is
dispatched at creation into a run whose only job is to read the live batch and end, and a park is
complete only when the run that reads the flip has moved the epic back to the Planner.

No graph changes: no status, column, handler, wake or flag. ADR-0035's park column, its two rules,
its exemptions, its body-and-journal split and its standing constraint are untouched.

## Consequences

- A container's silence is dated from the end of its creation run, so the heartbeat is armed for a
  silence that has actually begun rather than one the creator was told to expect at creation.
- A park's release is observed rather than assumed: the flip's rule wakes the run, and the epic's
  assignee afterwards is the evidence that the release finished.
- A stage close delivered to the member seat is a defect with a name (`outcome: notified`,
  `target_type: member`, zero runs), not a notification the programme was designed to produce.
- An accepted ADR stays what it says it was; a correction is a new number, and a reader of the old
  sentence is routed to this one and to the spec that answers it.
