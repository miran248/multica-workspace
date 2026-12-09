# 0040 — A released epic takes a fix cycle, not a new spec

- Status: Accepted, 2026-12-09 (approved in this epic's spec merge)
- Amends: [0019-the-slice-freezes-at-the-first-started-child.md](0019-the-slice-freezes-at-the-first-started-child.md)
  — the freeze keeps the approved slice; a fix cycle reuses it.
- Supersedes: nothing else.

## Context

ADR-0019 made the approved set stable: after the spec merges and any child starts, the slice is
frozen, and a real change is a new epic. That rule exists so an approved set cannot drift while it
runs, and so an epic's acceptance stays honest. It has no case for a defect found *after* the
release.

Two cases are now live. With a verification lane (ADR-0039), a verification can fail after the
epic's last child has merged. And the freeze is a latch: by then the slice is frozen for the rest of
its life, so an ordinary reading of ADR-0019 makes a one-line defect cost a whole new epic — spec,
slice, release — to fix something the human already approved. The live temptation is worse than the
cost: a direct PR into `main` "just this once" repairs the code and leaves the epic's acceptance
false, because the criterion the human approved was never made true in a verified artefact.

The distinction ADR-0019 does not draw is between *what the slice promises* and *whether the
promise came true*. The freeze protects the first; a fix cycle is only about the second.

## Decision

A released epic **may gain a fix cycle** inside itself, with **no spec child**:

- the fix → release → verify cycle files inside the same epic, as its next stage;
- the approved slice is unchanged, so nothing is re-approved: no spec child, no revision PR, no
  new epic;
- the fix's acceptance is the **failing verification's evidence** — the criterion that failed, the
  verdict's class and the verification that recorded them — so the fix cannot redefine the promise
  to make itself pass;
- the fix is **released** before it is verified, because the integration branch is not the verified
  surface and a fix merged there is unverified;
- **cycles are uncapped**, because a second defect after a second release is ordinary work;
- the **same class on two consecutive cycles** parks the epic in `human_progress` with both
  verdicts side by side, because a class that repeats is a decision about the remedy — the criterion
  is unverifiable as written, or the deploy step is not the deploy step — and no seat may take it.

The freeze stands for everything else. A change to what the slice *promises* is still a new epic;
the old epic runs to its release, and the affected acceptance criterion is recorded as
**superseded** and cited in the old epic's acceptance. A fix cycle that finds the promise itself
wrong stops and becomes that case.

Only the `defect` class opens this cycle. `deployment` opens no code cycle (ADR-0039), and an
`unverifiable` verdict completes the verification with the gap recorded.

## Consequences

- The freeze keeps its meaning — an approved promise is stable — while a released epic can still
  be repaired without asking the human to approve the same list twice.
- The fix is verified like any release, so the cycle closes on evidence rather than on the fix's
  own merge.
- A repeated class becomes a human decision instead of an unbounded loop, and the two verdicts sit
  together so the decision reads its own history.
- An epic's set of children is not fixed at the release: a fix and its release join the same epic,
  and the epic's `done` waits for a verification that passes or for a recorded gap.
- ADR-0019's superseded-criterion rule is untouched, which is what keeps "repair" and "redefine"
  distinguishable: repairing reuses the criterion, redefining needs a new epic.
