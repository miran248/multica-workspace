# 0006 — Comment first, merge last

- Status: Accepted, 2026-11-10
- Amended: 2026-12-12, MIR-625 — the first Decision bullet, the Consequences bullet on stalling,
  the Consequences bullet on the offline matrix, and a new Consequences bullet for the one order;
  they now state the route's position-first order, its residual and its exemption, approved by the
  merge of [the spec](../specs/one-container-one-method-one-gate.md) into `MIR-624`.
- Amended: 2026-12-12, MIR-641 — the first Decision bullet, the Consequences bullet on stalling and
  the Consequences bullet on the offline matrix, which now state the dispatch-conditional order, the
  platform wake a `none` row's position starts and the residual read in both directions, approved by
  the merge of [the spec](../specs/the-deterministic-row.md) into `MIR-640`.
- Amended: 2026-12-12, MIR-642 — the Consequences bullet on stalling, which now names the third
  residual state `just audit` reads, approved by the same spec's merge into `MIR-640`.
- Refines: ADR-0004 (the merge is the transition)

## Context

The round-3 drill (MIR-146–MIR-152) showed the catalog ordering its own race. Every handoff
comment was published **after** the status move that dispatched the next run:

- the spec move to `spec_review` at 23:13:03 created the Reviewer's run at 23:13:03; the spec
  handoff comment landed at 23:13:28;
- the Planner's stage promotions dispatched three Implementer runs at 23:17:02 and the
  promotion note followed at 23:17:22;
- all four delivery PASS verdicts were written 15–25s after the merge had already completed the
  ticket.

The cause was explicit. `shared/instructions.md` said "the status move is the handoff";
`templates/handoff.md` said to make the change *before* posting; and the review columns said
"arm auto-merge … and move it to `done`". A move made first is correct only for dispatch — it
is wrong for the note, because the handler starts against a ticket whose record does not exist
yet.

Enabling `allow_auto_merge` did not produce a single `auto_merge_enabled` event: the Reviewer
waits for the required check before arming, so `gh pr merge --auto` merged directly. Auto-merge
is also status-blind: an armed PR at `awaiting_merge`, or a carried spec PR, merges as soon as
its checks pass, and the platform completes the linked ticket on merge. Arming is therefore a
second merge authority that bypasses the human gate.

## Decision

- The comment is the handoff, and **the row's starter is its last write**, because the row's
  `dispatch` says what starts the next run. A `mention` row writes `status --no-start` →
  `assign --no-start` → `property` → the record, and the record's one mention is its starter
  (ADR-0052). A `none` row writes the record first, then the role and the property, then the
  position, whose bare write is its starter — the platform's own sub-issue wake (ADR-0026), which
  starts the parent's assignee when a child reaches a terminal position, or one run for the seat
  the ticket already holds where the parent is not this row's reader. Every write is suppressed
  where the flag is accepted — a `role: none` row's `--unassign` is bare, because the CLI refuses
  `--unassign --no-start` and an unassign starts nothing on its own — and the starter alone is
  bare; `claimed`, whose run is already live, keeps both its writes suppressed and starts nothing.
  The defect this record's Context measured does not return on either row, because the run a row
  starts always reads a position and a record that already exist. A merge is not a row and keeps
  the opposite order: the verdict at the reviewed head, then the merge.
- A delivery PASS is a direct merge after the verdict at the reviewed head — squash, delete the
  branch. No column enables auto-merge. `in_review` and `human_review` declare no next status:
  the merge completes the ticket, so a hand move to `done` would close work nobody merged.
- Leave `allow_auto_merge` off on every Factory repository. GitHub refusing the arm is the
  mechanical guard behind the Reviewer instruction; the setting is not a substitute for the
  human gate.
- Ticket acceptance criteria are statements, not checkboxes. Completion is a merge or a status
  move, no role edits the description afterwards, and the Reviewer's PASS records the evidence
  per criterion.

## Consequences

- The next handler's run now starts with the handoff already on the ticket; the 25s (Planner)
  and 15–25s (Reviewer) windows are gone.
- A row that stops between its writes never dispatches, and it leaves one of two states: on a
  `mention` row a position with no record, whose reader was never started, and on a `none` row a
  record with no position, whose starter never fired. The row already refuses before its first
  write when it can name no placement or the board moved (`declaredParent`, `assertUnmoved`), so
  what remains is a platform refusal mid-row, and **the repair is the human lane completing the row
  once** — the record re-posted, or the position written: no compensating revert, no
  `--record-only` or position-only mode, and no seat self-starts to fix it. `just audit` reads the
  residual in three states: a `promoted` record whose position never landed, a ticket whose latest
  record states a `to` its live position does not hold, and a ticket carrying a `Kind:` whose latest
  comment-started run ended without writing a record — the run that never applied its row at all.
- Ordering cannot be atomic: there is no single call that writes a position and posts a record.
  One table-driven pin asserts the order `dispatch` derives over every row of `routes/table.json` —
  `[status, assign, (property), comment]` on a `mention` row and `[comment, assign, (property),
  status]` on a `none` one, the starter last, exactly one mention where the row owes one and none
  where it does not, the placement the row declares, and `--no-start` on every write that can take
  it, a `role: none` row's bare `--unassign` being the exemption it names — and a deliberately
  reversed plan, and a `none` row that writes its position before its record, both fail it, so a
  later row cannot take a third order.
- `positionFirst` is deleted: `just route` and `just promote` write one order, and the promotion's
  private reversal is gone.
- A Reviewer PASS now merges immediately instead of arming a deferred merge. The required check
  is already green at the verdict, so the merge is the intended act; a deferred merge is gone by
  design, not accident.
- Existing tickets keep whatever checklists they already carry; the template change applies to
  new tickets, and the PASS evidence is the record either way.
