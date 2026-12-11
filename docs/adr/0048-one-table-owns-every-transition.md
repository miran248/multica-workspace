# 0048 — One table owns every transition, and a status carries only position

- Status: Accepted, 2026-12-10 (approved in the MIR-573 spec merge)
- Supersedes: [0004-columns-carry-agent-decided-routes.md](0004-columns-carry-agent-decided-routes.md)
  in full — its review columns that declare their own back target, its route table pinned in a
  test file, and its acceptance that a route a column cannot express lives in instructions.
- Amends: [0011-the-mode-selects-the-lane-at-promotion.md](0011-the-mode-selects-the-lane-at-promotion.md)
  — the mode selects the planned owner, and the assignee is the role, so there are no gate twins to
  select; [0039-verification-is-a-lane-on-the-general-seat.md](0039-verification-is-a-lane-on-the-general-seat.md)
  — verification is an assignee and a table row, not two columns; and
  [0045-the-work-columns-carry-their-own-name.md](0045-the-work-columns-carry-their-own-name.md)
  — the work columns are retired, not renamed.

## Context

The Factory routes by column. Every status declares one handler, one `next` and one `back`, so the
graph is the route table as long as a route is unconditional. Nineteen steps carry fourteen custom
keys, and the routes that are not unconditional — promotion, the human gate, the two send-backs
from the gate, triage — are prose in instructions that nothing can fail. ADR-0004 accepted that
price deliberately and pinned the prose targets in `tests/factory-workflow.test.js`, because a
column cannot express a condition.

The price compounds as the graph grows. A new seat costs a column, a guide row and a route-table
row in two files, and its edges have to be right in each. A new lane costs five: the host lane
bought two columns for one seat. The labels exist so a column can branch on a mode (ADR-0011), and
the gate twins exist so that branch stays out of an instruction. Verification needed a lane of its
own because a column cannot complete without a merge (ADR-0039). The work columns were replaced by
declared twins because a built-in carries a description the catalogue cannot correct (ADR-0045).
Each repair was correct inside the model; the model is what charges for them.

Two platform facts bound the model. The handoff record is a handler plus two edges, and entering a
status assigns that handler — so the role a run needs is already carried by the assignee, and the
graph never had to carry it. And a **suppressed** status write into a `handler: none` step enqueues nothing; the
drill measured that on 0.14.3 (MIR-574, `host_review` verdict `pass`) together with the dispatch
facts below. What the graph cannot express is the *decision*, and the decision is made by a run that
already reads the ticket, not by the server.

## Decision

**Seven built-in statuses carry position and nothing else.** `backlog`, `todo`, `in_progress`,
`in_review`, `blocked`, `done`, `cancelled`: zero custom keys, zero presentation of the catalogue's
own, and no name the platform refuses to let the catalogue correct. A status says where a ticket
sits; it never says whose turn it is.

**Every step declares `handler: none`.** A workflow's steps are the seven statuses with no handler,
no `next` and no `back`. A *suppressed* status write dispatches nothing and routes nothing, and a
*bare* one can start a run for the seat already holding the ticket (drill case g4) — which is why
every write a route makes carries `--no-start`, and why the record's one mention, not a write, is
what starts a run. So the graph cannot be the router and cannot disagree with the table.

**The assignee is the only role carrier.** `in_review` plus the reviewer is a verdict pending;
`in_review` plus the member seat is a human merge owed; `in_progress` is a run live. No label, no
column and no prose names a second carrier of whose turn it is.

**One table owns every transition.** `(status, event) → (status, role)` is a repository file, its
key space is the declared statuses crossed with the declared events, and a pair with no row is
refused. Twelve events: `promoted`, `claimed`, `delivered`, `pass`, `pass-nopr`, `merged`, `fail`,
`changes`, `stuck`, `cleared`, `accepted`, `abandoned`. Nothing else may decide a transition — not a
skill, not a role file, not the guide, not a workflow instruction.

**The record is the starter: one mention, on the rows that owe a mention.** `just route <ticket>
<event>` writes the `to` status and the row's `role`, both with `--no-start`, then posts the record
comment — and on a `mention` row that comment carries exactly one mention of the resolved seat. For
an agent seat the mention starts the run and the record is the run's evidence, so the record is in
the issue state at the instant the run exists, and there is no second artifact to keep in step. For
the member seat — `pass`, the human gate — the same mention notifies and starts nothing, which is what
makes the gate clickable without launching a seat.

The drill measured it on 0.14.3 (case g, MIR-575). One agent mention on a `handler: none` step, on a
ticket that already held that agent, started exactly one run with the comment as its evidence; the
same write naming a different seat started one run for *that* seat, so the mention dispatches and the
assignee does not; and a member mention started none while still resolving to the member, which is
the platform's rule — a member is not an agent — and is why `pass` carries one. The drill's earlier case f, a status write into a `handler: none` step starting nothing, did
not reproduce on re-measurement: that write started one run with `issue_assignment` evidence. A status
write is therefore a working starter as well, and it is rejected for a different reason — the position
write would have to come after the record, while the record names the position it belongs to. The
mention closes that circle, because the trigger and the record are one artifact.

`dispatch` therefore has two values. `mention` for the seven rows that owe a mention — `promoted`,
`delivered`, `fail`, `changes`, `stuck`, `cleared`, `pass` — and the mention's effect follows the seat
it resolves to: an agent mention starts a run, the member mention notifies and starts nothing.
`delivered` and `stuck` always name an agent, `pass` always names the member, and `promoted`, `fail`,
`changes` and `cleared` name whichever seat their record carries — so `cleared` back to a gate-held
ticket, or `fail` after the member's own delivery, notifies rather than starting a run. `none` for
`claimed`, where the run is already live and a mention would start a second, and for the four
terminals, which resolve to no seat. Every write carries
`--no-start`, so nothing but the mention can start a run, and the renderer emits the mention only in
the `## NEXT` slot and only from the row's resolved seat: a record with a second mention, a misplaced
mention, a mention of a seat the row did not resolve to, or any mention on a `none` row is refused
before anything is written — a stray agent mention is a run nobody asked for. The two mechanisms this record
carried on the way here — an unsuppressed assignment, and a wakeup with an instruction file — are
dropped rather than kept as fallbacks: the first needed the seat to change, and the second handed the
record across twice.

**Two templates are the only writers of a ticket and a route record.** The issue body
(`repo:`/`branch:` first, then `## GOAL` / `## ACCEPTANCE` / `## NON-GOALS`) and the comment
(`## WHAT` / `## EVIDENCE` / `## NEXT`, carrying the unpadded
`status:`/`role:`/`reason:`/`from:` fence, plus `## INSTRUCTION` when the step needs one) are
repository files rendered by `just route`. **Section titles are UPPERCASE — all caps — and keys stay
lowercase**: a title is a heading a reader scans, a key is a field name the writer emits, and the two
carry different case on purpose. Prose only under `GOAL` and `WHAT`, bullets for enumerable claims,
and word budgets pinned as numbers by the parity test.

**A blocked reason is a property, not a label.** `hold-reason` is a single-select workspace property
— `needs-info`, `needs-decision`, `external`, `host-unreachable` — carried by a `blocked` ticket.
The `stuck` row's declared operation sets it, the `cleared` row's clears it, and those two routes
are its only writers. A property is exclusive and filterable where a label is additive and
enumerable by anyone, and the label family it replaces was a fix for status-as-router that this
record removes.

**The parity test is the table's guard.** It asserts the table against the resolved workflow (seven
statuses, `handler: none`, no edges), against the role bindings (the five agent keys resolve through
the catalogue's bindings, `human` through the approval owner, `owner` is the ticket's live assignee,
`none` is no assignee, and `author` and `previous` take the `from:` of the one record each names),
against the briefs (no route prose survives uncited), against the label
catalogue and the property set, against the rendered templates byte for byte, and against the word
budgets. `just audit` runs the live half read-only: the workspace is read back and drift is
reported, never assumed.

**Two hard orders survive the model.** Nothing may drop a live status before the step-level `--map`
capability ships, and a drop without a map is refused with a plan (ADR-0045's prerequisite, released
before this epic's graph stage). The epic is executed by the graph it replaces: its children run on
the current Factory, the workspace is written exactly once at the release, and the rollback is the
previous `steps-file` plus the reverse map.

## Consequences

- The board is seven columns and a seat is a row in one file. A new lane costs a row, a role
  binding and a template fixture — never a column, an edge, a guide row and a second route table.
- A status write cannot dispatch, so a wrong move is a wrong record on a ticket rather than a wrong
  run in a lane. The mistake is visible where it was made, and `just audit` names it.
- The routing rule has one home and one shape, so it can be tested as data. A brief that restates a
  transition is a red pin instead of an undetected second copy.
- The five `state:*` labels and the triage map's state half retire, because nothing branches on a
  label any more; the category half stays. The catalogue's label set is smaller than the schema it
  ships today.
- The fourteen custom keys are retired through one step-level map, and their tickets land on the
  position each key meant. The map is deleted once every workspace has passed it; the live read-back
  is the verification's.
- The human gate is still a human gate: a spec approval and a `main`-based pull request under
  `has-human-release` land on the member seat at `in_review`, and that route declares `dispatch:
  mention` — its member mention notifies and starts nothing, because a member is not an agent, so the
  gate is a person told about the ticket rather than a seat the platform launches.
- The table is a rule, not a snapshot: `just audit` reports what the live workspace holds and the
  report is evidence, not a spec defect (ADR-0021).
- Reversibility: the seven statuses are the platform's own, so the graph can be re-declared by an
  ordinary spec; the map is a ledger event, deleted once passed; the labels and the property are
  declared in the catalogue and come back by the same sync that removed them.

## Alternatives rejected

- **Generate the table from the columns.** It cannot be total. The gate, the send-back lane and
  triage are conditional, and a generator would emit the unconditional rows and leave the rest in
  prose — the defect this record removes, with a new artefact to keep in step.
- **Keep the columns and add a classifier or an orchestrator that reads the prose and routes.** It
  moves the decision to the least-enforced layer and needs a new agent to make it; the routed
  decisions are lookups over a table the catalogue already owns.
- **One `in_review` with the mode in a label.** That is the label-as-router ADR-0011 replaced, read
  back in the other direction; the assignee already says whose turn it is, and a label would be the
  second carrier.
- **A per-ticket `role:` field instead of the assignee.** It duplicates the one field the platform
  already dispatches on, and a ticket whose field and assignee disagree has no resolver.
