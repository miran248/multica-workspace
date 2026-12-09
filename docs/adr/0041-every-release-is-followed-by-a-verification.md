# 0041 — Every release is followed by a verification

- Status: Accepted, 2026-12-09 (approved in this epic's spec merge)
- Supersedes: the "the epic's final child is release" reading in `roles/planner.md`, and the
  final-stage release topology in
  [0009-release-the-spec-as-one-squash.md](0009-release-the-spec-as-one-squash.md) and
  [0016-every-grilled-slice-takes-the-integration-topology.md](0016-every-grilled-slice-takes-the-integration-topology.md)
  — the release is the child of the stage before the verification, never the final publication.
  Both ADRs keep their text; this decision supersedes their topology reading by number.
- Related: [0039-verification-is-a-lane-on-the-general-seat.md](0039-verification-is-a-lane-on-the-general-seat.md),
  [0040-a-released-epic-takes-a-fix-cycle-not-a-new-spec.md](0040-a-released-epic-takes-a-fix-cycle-not-a-new-spec.md)

## Context

The Factory's slice ends on a release child, and the Planner's contract says the final child is the
release. That reading was correct while the release merge was the last thing anyone did: the
release was the whole acceptance, so making it last made the epic's end coincide with the last act.

With a verification lane (ADR-0039) the last act is the verdict, and a release that is last leaves
the epic accepted on the release merge by tradition rather than by evidence — the very gap the
lane exists to close. A pair whose second half is optional is not a pair: a workspace that skips
the verification "this time" is back to accepting a merge.

The promotion mapping composes labels into lanes; a verification is selected by no label and
follows the release it verifies, so it is stated beside the table rather than as a fifth row.

## Decision

**A release is always followed by a verification.** Release and verification are a pair that
repeats, and the epic's last child is always a verification child:

- every stage 3 release is followed by a stage 4 verification in the same epic;
- after a fix cycle (ADR-0040) the pair repeats: fix → release → verify;
- the promotion mapping keeps its four label-selected rows, and the verification kind is promoted
  to `verify_progress` whatever the epic's labels — it is the one kind no mode selects;
- `roles/planner.md`'s "the final child is release" becomes "the final child is release plus its
  verification", and the epic is accepted on the verdict the verification carries;
- the guide states the pair, so a reader of the workflow sees the epic end on a verdict.

The release keeps its own contract: one squash onto `main`, the up-to-date requirement, the
Reviewer's `mergeStateStatus` read, and the human merge under `has-human-release`. Nothing about
the release changes except that it is no longer the last child.

## Consequences

- An epic cannot be accepted on a merge alone, so "done" means the released surface was checked.
- The published set always has one more stage than the release, and the release child is no longer
  the final publication — the verification child is. `to-tickets` publishes it last, in the final
  stage, in `backlog`, like every other child.
- A verification child's budget is empty: it produces evidence, not a diff, and it names `main` as
  the surface it verifies rather than a branch it targets.
- The promotion of the last stage is prose beside the four rows, so the table keeps answering one
  question — which label selects which lane — and a reader still finds every lane it names.
- Dropping the verification from a future slice has to argue against this record; it cannot be
  skipped as an optional extra, because the epic's acceptance now reads it.
