# 0054 — Every change is an iteration, and only the release reaches `main`

- Status: Accepted 2026-12-11 (MIR-609; approved by its merge into the integration branch `MIR-608`)
- Amended: 2026-12-14, MIR-806 — the change-on-defect clause: an implementation defect found at
  candidate verification reworks the release candidate in the same iteration, and only a requirement
  gap is the next iteration's spec. Approved by the merge of
  [the spec](../specs/candidate-verification-and-release-readback.md) into `MIR-769`.
- Supersedes: [0019-the-slice-freezes-at-the-first-started-child.md](0019-the-slice-freezes-at-the-first-started-child.md)
  **by name** — its reslice window, its freeze latch, its revision PR and its superseded-criterion
  ceremony. It also replaces [0040-a-released-epic-takes-a-fix-cycle-not-a-new-spec.md](0040-a-released-epic-takes-a-fix-cycle-not-a-new-spec.md)'s
  fix cycle: a failing verification files the next iteration, with a spec, instead of a cycle without
  one. Both records keep their text; this decision supersedes their readings by number.
- Related: [0055-the-closing-pair-is-a-kind.md](0055-the-closing-pair-is-a-kind.md), which states the
  pair and the ancestry-derived base; [0005](0005-the-merged-spec-pr-is-the-approval.md),
  [0007](0007-publish-the-slice-in-the-spec-run.md), [0008](0008-spec-approval-targets-the-integration-branch.md),
  [0035](0035-the-loop-epic-runs-its-own-iterations.md), [0039](0039-verification-is-a-lane-on-the-general-seat.md),
  [0041](0041-every-release-is-followed-by-a-verification.md).

## Context

ADR-0019 answered a real defect — MIR-279 published a drifted cleanup list as a second spec PR while
the delivery PR was open, and the epic stayed parked with two live PRs — with a boundary and a latch.
The boundary was right: one open spec PR per ticket, and a change is made in place only until the
approved set commits to execution. The latch made every later change cost a whole new epic, and the
seats routed around it, because the alternative was worse.

The epic that released on 2026-12-11 measured the cost. MIR-607 was a change the slice needed: it was
made in place and then written into MIR-600's decision log as "inside the frozen slice", which it was
not. Three further defects that slice found were recorded as owed, because no stage could take a diff
and the freeze left neither a stage nor a spec to file one in. A rule whose delivery route avoids it
is ceremony, not a boundary.

ADR-0040 is the receipt for the same cost, written one day earlier. It patched the worst case — a
defect found after the release — by allowing a fix cycle inside the epic with **no spec child**,
because the freeze left no door and a whole new epic for a one-line repair would not have been taken.
That exception says what the design could not: a repair needs no approval, and everything else needs a
new epic. Neither end of the axis is true.

Two delivery facts belong to the same decision because the same epic produced them. Three of the six
delivery pull requests — #140, #142, #143 — merged into `main` although the integration branch existed
and worked; the base was a per-ticket `Branch:` field with an `absent means main` fallback
(`shared/instructions.md:17`), so the topology was prose the seat could skip. And an ordinal cannot
describe a kind: the release was "the child of the stage before the final one" (`GLOSSARY.md:255`) and
the verification "the final-stage child" (`skills/to-tickets/SKILL.md:69`), which breaks whenever a
diagnostic stage sits above the pair, cannot name the pair after a failing verification files another,
and forced the loop epic to keep a private copy of the iteration rule (`docs/factory.md:343`).

## Decision

**An epic is one or more iterations plus its closing pair, and one change is one iteration.**

- An **iteration** is a spec child and the tickets that spec publishes, in consecutive stages. The
  iteration's spec PR is its approval: it is merged before any of its tickets opens, one open spec PR
  per epic still holds, and each iteration has its own, so MIR-279's second-spec-PR defect stays
  closed without a latch.
- A **change** is a defect the delivery found, a gap that blocks an acceptance criterion, or a
  decision the delivery falsified. It joins the epic as a ticket at a stage above the work it
  corrects while its iteration is open, or as the next iteration once the pair is filed. **New
  capability is a new epic**, so an epic still ends; the test is whether the request changes what the
  epic promised and verified, or only whether the promise came true.
- **The closing pair is the last act**, and it is a kind rather than an ordinal (ADR-0055). Promotion
  promotes the lowest open stage and a pair stage only when every delivery child under the epic is
  terminal.
- **A failing verification files the next iteration.** The verdict is acceptance, not the merge
  (ADR-0041), so a `defect` class means the epic is not accepted: the Planner's woken run records the
  verdict in the epic body and files the next iteration's spec child, in `backlog`, at the next
  stage. The epic body's iterations section is the ledger — one line per iteration with its stages,
  its spec child's key, its verdict's class and the link to the verdict. No status, no second lane
  and no amendments section carries a failure.
- **One branch, derived from ancestry.** A child of an epic bases on the epic's key; only the release
  crosses into `main`; the per-ticket `Branch:` field and its fallback are deleted (ADR-0055).
- **One unit at three sizes**, stated once in the guide: a **decision** is a spec with no tickets and
  no pull request, whose deliverable is one line in `Decisions so far`; a **change** is a spec and its
  tickets; an **epic** is iterations plus the closing pair.
- **The freeze machinery is deleted, not widened.** No reslice window, no freeze latch, no revision
  PR, no superseded-criterion ceremony, no "amendments" section. A change reaches an epic the way
  work always did: a spec, its tickets, and the merge that approves them.

The deleted carriers are listed with their replacements in
[this decision's spec](../specs/iteration-is-the-change.md); they are `shared/instructions.md:17`,
`docs/factory.md:343`, ADR-0019's latch, `to-tickets`' ordinal arithmetic, `just file`'s `--branch`,
the guide's reslice and freeze section, the planner's reslice bullet and the glossary's `started
child`, `reslice window` and iteration-as-stage entries.

## Consequences

- A change found mid-epic costs one spec PR and its tickets, inside the same epic, at the stage of the
  work it corrects, and the epic's acceptance stays reachable. The measured alternative was a change
  made in place and mislabelled, plus three defects owed by a slice that had already released.
- An epic's shape is no longer fixed at its first merge, so "approved" means approved for its
  iteration and nothing more. What stays fixed is what an epic promised: a change to that is still a
  new epic, which is the boundary ADR-0019 was written for.
- The failure route is a verdict and a body, so it needs no table row, no wake rule and no second
  lane; the platform's own sub-issue wake starts the run that files the next iteration, because a
  completed verification makes every child terminal.
- A reader of the guide, the glossary, `to-tickets` and the loop spec finds the unit once. The loop
  becomes the general case with its container rules — dispatch, park, count, heartbeat, journal —
  unchanged, and stops restating the staging rule.
- Reversibility: every piece is prose, route data and a recipe rule, and an ordinary spec can change
  it. What does not reverse is the reason: a boundary that costs a new epic per found change is not
  paid, so it is not a boundary.

## Alternatives rejected

- **Keeping the freeze and widening the reslice window.** The window would have to stay open as long
  as an epic runs, which is no window: the freeze exists to make the approved set stable, and a window
  that closes only at the release approves nothing.
- **Keeping the freeze and amending the set in place after it latches.** That is what happened: four
  changes, one of them recorded as frozen when it was not, and three owed. An approval that is amended
  afterwards is not an approval; an iteration's spec PR is, and it is one PR.
- **ADR-0040's fix cycle without a spec.** It was the right instinct — a repair needs no re-approval
  of the whole slice — with the wrong carrier: a cycle that skips the spec has no place to state the
  criterion it makes true, so the fix's acceptance had to be borrowed from the failing verdict. An
  iteration states it in one place and is approved once.
- **A second verification lane, or a fix loop as a status pair.** The verdict already names the class
  and the row already completes the ticket; a lane would make a failure a position, and a position is
  not what a failure needs.
- **An explicit `stage` band ("work stages 2..5, pair stages 6..7") in the guide.** That is the
  ordinal again with a bigger number: the band changes with every iteration and cannot describe the
  pair after it repeats.
