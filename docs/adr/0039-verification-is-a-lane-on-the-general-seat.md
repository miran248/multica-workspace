# 0039 — Verification is a lane on the `general` seat

- Status: Accepted, 2026-12-09 (approved in this epic's spec merge)
- Amended: 2026-12-14, MIR-806 — the timing clause: candidate verification runs before the release
  merge on the candidate tree, with the release readback after; the lane's seats, classes and
  no-pull-request completion stand. Approved by the merge of
  [the spec](../specs/candidate-verification-and-release-readback.md) into `MIR-769`.
- Supersedes: nothing — it adds the lane the epic's acceptance was missing.

## Context

The Factory's acceptance is a merge. The release child squashes the integration branch onto
`main`, the Reviewer merges it, and the epic is accepted on that merge. Nothing reads the released
surface, so a release that lands a tree the catalogue cannot load, a sync that never runs, or a
prompt that never renders the new clause is accepted exactly like one that works. The integration
branch is scratch and the release is one squash, so the merge sha is the first moment the real
artefact exists — and the last moment anyone looks.

A failed check today has no kind of ticket to sit in. The choices are a new epic, which pays a
spec, a slice and a release to fix one line; a direct PR into `main`, which leaves the epic's
acceptance false; or nothing. A failure that is not a code defect — the host step did not run, the
deployment did not land, the artefact is missing — has no route at all, so it is treated as a
defect and pays for a code cycle it does not need.

Two facts constrain the lane. The check that closes this catalogue's epics is a host step, and only
`general` runs on the host — a sandboxed seat cannot read a deployed surface or run a sync. And a
verdict produced by the seat that produced the evidence is a claim, not a verdict, which is why
every other lane in this catalogue splits acting from judging.

## Decision

Add a **verification lane** after the release, on the seats that already exist, and give it three
verdict classes with three routings. No new agent, role, label, autopilot or wake.

- **`verify_progress`, handled by `general`** — the only unsandboxed seat, so the only seat that
  can read a deployed surface or run a host step. It executes each acceptance check against the
  surface the spec declares, records the command, what it returned and the sha it ran against, and
  reports what it could not reach.
- **`verify_review`, handled by the Reviewer** — an independent verdict on the recorded evidence.
  The Reviewer never re-runs the deployment: re-running it would make the verdict the acting
  seat's own claim, and the evidence is what a later reader has anyway.
- **`deployed-surface: <url | package | none>` is declared by the spec.** `none` is a valid and
  *checked* surface: the artefact is consumable on `main` at the release merge sha, and the checks
  are the suite, the workflow resolution and the rendered prompts. `none` never means "no check",
  so no epic silently loses its last gate.
- **Every verdict names its class**, and the class decides the route: `defect` opens the fix cycle
  (ADR-0040); `deployment` opens no code cycle — the verification ticket moves to `blocked` for
  triage and the deploy is redone by `general` or the human lane; `unverifiable` completes with an
  `inconclusive` verdict and the epic's acceptance records the gap.
- **A verification opens no pull request.** There is no diff, so there is nothing to link and
  nothing to merge: the comment is the deliverable, the verdict is the completion, and the
  verification ticket's `done` is the one completion a status move performs instead of a merge.

## Consequences

- "Accepted" means the released surface was checked, and the epic's acceptance reads a verdict
  rather than a merge.
- A host check has a lane instead of a claim: `general` is the seat that runs it, and the Reviewer
  judges what it reported.
- A deployment that did not land is not a defect, so it does not cost a code cycle; and a check
  that could not be gathered is not a PASS, so an unverifiable surface is recorded as a gap instead
  of being absorbed.
- The lane is two columns and prose, so a workspace that syncs it pays one workflow update and two
  statuses; deleting it later is an ordinary spec, except for the promotion route, which is why
  that route ships with the table.
- The verification ticket is a third ticket kind, and it is the only one promoted by no label. The
  promotion mapping is prose beside the four label-selected rows rather than a fifth row, because
  the table answers "which label selects which lane" and no label selects this one.
