# 0052 — A seat applies the row it computes, and its record replies to the trigger

- Status: Accepted, 2026-12-11 (MIR-607; approved by its merge into the integration branch)
- Supersedes: nothing. It states the write rights ADR-0048's record and MIR-598's placement left in
  prose, and it leaves both decisions standing.

## Context

The graph made a transition data: a position, a role and a record that carries the row's one
mention (ADR-0048). It never said who may write them, so seats decided for themselves, and three
hand-offs paid for it in one day.

MIR-601's reviewer posted a FAIL that found one false sentence and then could not apply the row it
had just computed: `multica issue status … in_progress --no-start` was refused — `MIR-601 is no longer
at "in_progress": planner moved it to "in_review" while this run was working` — because the review's
run was started off the `delivered` record and the platform still held the ticket's pre-delivery
position. The reviewer wrote the row into a comment instead ("Whoever holds the next write should
apply it"), and a second seat applied it.

MIR-593's verdict is the same wall from the other side. The implementer posted its `delivered` record
at 19:48Z, the position and the role writes behind it were refused on the same stale snapshot, and
the reviewer's PASS at 19:49 landed on a ticket that `issue get` read as `in_progress` on the
implementer. The gate had no `in_review` to fire from, and the reviewer reported a P2 whose fix was
"re-take the `delivered` row and check why the write was suppressed" — a run spent on a write the
graph had already computed.

MIR-602 measured the third shape: eleven runs in twenty-one minutes and three duplicate records. The
run that posted `claimed` had its status write refused (the snapshot predated the promotion that had
started it), so the record landed, its mention started a run, and the row was re-applied by a second
sea — `claimed` at 21:19:21 and again at 21:21:47, `delivered` at 21:22:40 and 21:34:13, `fail` at
21:28:01 and 21:31:20. The planner also applied `claimed` and `delivered` on a ticket the implementer
held, which is the fourth fact: a mention starts a run for a seat that is not the assignee, so a
mention is not an ownership transfer.

The one real wall is the platform's, and it is a placement, not a permission. A run that a comment
started cannot open a top-level thread on its own issue: upstream issue #5383 is open on exactly that
gap, the fix pull request #5627 (`multica issue comment add --new-thread`) was closed unmerged on
2026-10-19, and on CLI 0.14.3 the command's own help states it — *"A comment-triggered agent run must
reply under its trigger comment; omitting --parent to post a top-level comment is rejected"*. The
refusal the platform does give names the placement: on MIR-602 it read `parent_id … is not a comment
this task may reply under; set parent_id … to <the trigger comment> or a coalesced comment id`. So a
comment-started run does not lack the right to write a position, a role or a record; it lacks one
address for a comment, and every comment it posts on that ticket is nested.

## Decision

**A seat applies the row it computes.** The position, the role and the record are writable by any
agent seat from any run, through `just route`: the run that resolves the row is the run that writes
it. A seat that computes a transition and then declines to apply it — asking a second seat, writing
the row into prose, or re-applying a row after a refusal — is a defect, not a safeguard, because the
row it computes is the row the ticket needs.

**The one wall is the record's placement.** A comment-started run's record replies under the comment
that started it, and every comment that run posts on that ticket is nested. `just route` reads the
run it is executing (`multica issue runs`, the daemon's `MULTICA_TASK_ID`), takes that run's
`trigger_comment_id` as the placement when none is declared, refuses a comment-started run whose
trigger cannot be named before the first write, and names the placement in the refusal. An explicit
`--parent` is never overridden — a coalesced comment id is a legitimate placement the recipe cannot
derive — and a blank value is still refused, because a blank one is the top-level comment the
declaration exists to replace. The record is written first, so a placement the platform refuses
leaves the position and the role exactly where the row found them.

**No run is status-locked.** The catalogue adds no lock of its own, and no rule may say a seat "may
not change the status again in this run": a row a run computed is a row it applies. The platform's
stale-snapshot guard is a different fact, and it has two shapes. A board that moved since the row's
own read is refused before the record is posted, because the row re-reads the ticket's revision
(MIR-603) — the refusal costs nothing. A run whose **dispatch** snapshot predates the position write
is the other shape, and the recipe cannot read it: `just promote` posts a child's `promoted` record
first, the record's mention dispatches the child's run, and a run claimed before the status write
lands carries the pre-promotion position. Measured on MIR-607 itself at 22:00Z: the ticket read
`todo`, the `claimed` record posted under its trigger, and the position write was refused —
`MIR-607 is no longer at "backlog": planner moved it to "todo" while this run was working`. That row
is re-routed from a fresh run of the **same** seat, whose snapshot is the live position; it is never
carried by another seat, and never written by hand.

**A row that sends the ticket back to its author carries the finding.** `fail` and `changes` are the
table's two `author` rows, and the row refuses without at least one evidence bullet, which is posted
below the record line: the record's mention is what wakes the author's run, so a verdict whose
finding is written later — or into another run — wakes a seat with nothing to rework. On MIR-602 the
`fail` record landed at 21:28:01 and the FAIL verdict at 21:30:15; the implementer's next run said so:
*"The `fail` record above carries no finding, so there is nothing yet to rework against."*

**A seat routes only the row the ticket assigns to it.** A row computed by a seat the ticket does not
hold is a second runner, and the mention it posts starts a run for a seat that is not the assignee.
The seat that finds another assignee reports and stops; it does not apply the row on that seat's
behalf. The rule is the contract's, not the recipe's: `just promote` applies the epic's rows to its
children by design, and the human lane routes nothing itself.

## Consequences

- A hand-off is one call from any run. The seat that computes the row writes it, so no row waits for
  a second seat, and no seat spends a run discovering that another one has to write it.
- The placement is read from the run, so a seat cannot forget it: a comment-started run's record
  replies under its trigger without a flag, and an explicit placement is still the caller's.
- The stale-snapshot refusal becomes an ordinary re-plan. The revision read catches a board that
  moved since the row's own read and refuses it before the record, so that refusal costs nothing. The
  dispatch snapshot is the platform's and is not readable from the recipe: a row refused there leaves
  one record whose transition did not land and no mention fired (`claimed` carries none), and the
  same seat applies the row again from a fresh run. That duplicate record is the measured cost, and
  it is smaller than a hand-off owed to another seat.
- A review's finding arrives with the run it wakes. The evidence bullet is the row's own prose below
  the record line, in the same one-line form a finding already takes.
- The platform gap is recorded, not requested. #5383 is open and #5627 is closed unmerged; the
  catalogue neither waits for a new-thread flag nor grants a seat a workspace capability to work
  around it.
- Reversibility: the placement default, the evidence requirement and the run read are recipe rules
  and can be changed by an ordinary spec. What does not reverse is the reason: a seat that computes a
  row and does not apply it stalls the ticket it holds.

## Alternatives rejected

- **A seat that declines a row because the platform might refuse it.** That is the stall, measured
  three times: MIR-601's `changes` written into a comment, MIR-593's `delivered` re-taken by another
  seat, MIR-602's three duplicate rows and eleven runs. The platform's refusal arrives before any
  write now, so the seat learns it from its own row.
- **A top-level record with a reply posted by hand afterwards.** Two artifacts for one transition,
  and the second is the one a run reads; ADR-0048 made the record the dispatch so there would not be
  two.
- **A `--new-thread` capability, a permission for an agent seat, or a second runtime.** Owner/admin
  operations are the human lane's (ADR-0053), #5627 is closed, and this slice's non-goals name the
  request explicitly. The catalogue records the wall; it does not negotiate it.
- **A status lock, or a "one write per run" rule.** It is what the seats invented to explain the
  refusals, and it turned a stale read into a hand-off owed to another seat. The revision read makes
  the same guard honest without forbidding the write; a dispatch snapshot the recipe cannot read is
  answered by the same seat's next run, not by a prohibition.
- **Writing the position or the assignee by hand when the recipe is refused.** A manual write is not
  a route: it has no record, no `from`, and no row that a later event can read.
