# 0044 — The host lane is act-only

- Status: Accepted, 2026-12-10 (approved in this epic's spec merge)
- Amends: [0011-the-mode-selects-the-lane-at-promotion.md](0011-the-mode-selects-the-lane-at-promotion.md)
  — the mode still selects the lane where it speaks, and the planned owner selects among the lanes
  the mode leaves open.
- Supersedes: the `host: general | human | none` lane line in shared `## Delivery`, and the
  `host: human` label of ADR-0037's account-level lane phrase — the phrase, never that record's
  decision.
- Related: [0010-a-rule-has-one-carrier-or-one-reader.md](0010-a-rule-has-one-carrier-or-one-reader.md),
  [0017-creation-names-the-planned-owner.md](0017-creation-names-the-planned-owner.md),
  [0039-verification-is-a-lane-on-the-general-seat.md](0039-verification-is-a-lane-on-the-general-seat.md),
  [0041-every-release-is-followed-by-a-verification.md](0041-every-release-is-followed-by-a-verification.md)

## Context

The Factory has four named delivery lanes and two anonymous ones. `spec_*`, `human_*`, `release_*`
and `verify_*` each carry a name, a handler, an icon and instructions. `in_progress` and `in_review`
carry a handler and the built-in names, no presentation, and — on `in_review` — a description that
is false in this workflow: the platform says the work is waiting on *human* review and that the
move finalizes an autopilot run, while the Reviewer merges and nothing finalizes. The platform
refuses to modify a built-in status, so the anomaly cannot be repaired in place.

The same graph has no lane for the one class of work a sandboxed seat cannot do. `general` is the
only unsandboxed seat and already runs `verify_progress`; a ticket whose deliverable is a *host
act* — apply a manifest, install or restart a service, provision an environment — has no column of
its own. Shared `## Delivery` asked every delivery ticket to declare `host: general | human | none`
and promised the work would be planned to `general`, while `roles/general.md` and `roles/release.md`
describe the same host step as an in-place handover from another lane. The declaration was prose on
top of a graph that could not honour it, and a second carrier of a fact the planned owner already
states: shared `## Ownership` says a ticket whose acceptance needs the host is planned to the live
`general` seat.

Two constraints bound the answer. A lane is a column with a handler — that is how this catalogue
dispatches, and it is why ADR-0039 chose a lane over prose for verification. And a verdict produced
by the seat that produced the evidence is a claim, not a verdict, which is why every other lane here
splits acting from judging.

## Decision

**The host act gets a lane of two columns on the seats that already exist.**

- **`host_progress`, handled by `general`** — the only unsandboxed seat. It applies the host state
  the ticket names, records the commands run and what each returned, the host identity the act
  applied to, the state read before and after, and the timestamp, as one comment on the ticket.
- **`host_review`, handled by `reviewer`** — an independent verdict on that block. It never re-runs
  the act and never re-reads the host; it judges what was recorded.
- **The lane is act-only.** A host ticket's deliverable is an applied host state plus its evidence,
  and it opens no pull request. A code change stays in a sandboxed lane; *applying* one stays the
  in-place handover `roles/general.md` and `roles/release.md` already describe.
- **The selector is the planned owner.** A delivery child published with `--assignee general` is
  promoted to `host_progress`, exactly as the human seat's child is promoted to `human_progress`.
  `has-human-implementer` wins over the planned owner for the epic's whole delivery lane, and a
  later status move reassigns natively, so the human hands a ticket over by moving it.
- **The prose carrier goes.** Shared `## Delivery`'s `host:` line is deleted; its one sentence that
  is a different rule — approval, secrets and account-level steps stay with the human lane — moves
  to shared `## Ownership`, where the human lane already lives. `docs/apply.md`'s operator lane is
  re-worded to the human seat rather than to a deleted vocabulary.
- **One evidence shape, shared with `verify_progress`.** The five fields above are the block the
  verification lane later reads for a host act that changes a deployed surface, so the two lanes
  never invent a second format. ADR-0039's split is cited, not restated.
- **Three verdicts, three routes.** `pass` completes the ticket to `done`; `fail` returns it to
  `host_progress`; `unreachable` moves it to `blocked` for the Planner, because the host could not
  be read and nothing is claimed. The verification's `defect | deployment | unverifiable` is not
  reused: a verdict vocabulary is a route table, and `defect` there opens a fix cycle this lane does
  not have.
- **The verification's `deployment` class is rebound** from `blocked` to `host_progress`, carrying
  the class and the missing surface on the ticket. That is the only integration point between the
  two lanes.
- **The pair is presented.** Slate `#64748b`, `half` for `host_progress` and `three_quarters` for
  `host_review`, declared as `new_status`. White was rejected on legibility: the chip's colour is
  its dot and its border.

**Rejected alternatives, by name.**

- *A host lane that authors diffs.* It would need `pr` and `tdd` on a seat pinned to one task at a
  time, and it duplicates the code lane for a case the in-place handover already covers. Consequence,
  stated so nobody re-litigates it: `general` gains no `pr` skill, and the lane's procedure lives in
  the columns' instructions rather than in `roles/general.md` (ADR-0010).
- *Reusing `verify_progress` / `verify_review` as a general host lane.* Verification's verdict
  classes and its "follows a release" placement are verification rules (ADR-0039, ADR-0041); a host
  act that precedes a release is not a verification of one, and a `defect` class would open a fix
  cycle the act does not need.
- *Keeping the prose line and planning host tickets by hand.* The planned owner is already the
  carrier ADR-0017 states, and a promotion rule the graph cannot express is a promise a run has to
  remember.

## Consequences

- A host act is planned, promoted, evidenced, judged and completed with no operator CLI call, and
  the graph hands the ticket to the only seat that can perform it.
- The graph is nineteen columns. The first sync after this decision declares two statuses and needs
  no migration; nothing is dropped.
- Shared `## Delivery` no longer names a host lane, and ADR-0037's `host: human` phrase survives only
  as the record it is. `tests/contracts.test.js` asserts the line's absence and that no file
  reintroduces it, and keeps both seat sentences — `roles/release.md` never claiming the install,
  `roles/general.md` reporting the evidence.
- A ticket parked by a host lane and a ticket parked by a verification both resume through the lane
  the ticket's timeline records, so `blocked` needs no seventh route (see this slice's dedup).
- Revisit if a host act ever needs to author a diff: that is a new ADR and a new spec, not a
  widening of this column pair.
