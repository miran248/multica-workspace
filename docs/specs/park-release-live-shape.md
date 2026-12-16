# The park release at the live condition shape

`integration: MIR-636` — the epic's branch, whose tree is `main`'s at `b698c7f` (MIR-747's release
squash of #201; the branch's own last commit is `a2d24ff`). `issue: MIR-757` — the epic's stage-22
spec child, iteration 3 of MIR-636. The merge of this page's pull request into that branch approves
this record and the set at the end. The set: this child in stage 22, one work child in stage 23, and
the closing pair — the release in stage 24 and its verification in stage 25 — every later stage
published `backlog` with its planned owner.

`deployed-surface: none`. The artefact is the catalogue on `main` at the release's merge sha: the
wake recipe, the declared wake table and the wake test double read one park release at the condition
shape the platform actually stores.

Accepted 2026-12-14. Approval is the merge of this page's pull request into `MIR-636`, which approves
the spec and the published set together. Nothing here is edited after that merge; a changed decision
is the next iteration's spec.

## Problem Statement

Iteration 2's verification, [MIR-748](https://multica.ai/miran248/issues/MIR-748), read the released
catalogue at `b698c7f` live and found one defect. The Reviewer's verdict classed it `defect` at that
head: A1 of the iteration's acceptance was not met on a container that files child epics, because
the first write is right and the rerun writes a second park release.

**The recipe does not recognise the park release the platform stored.** On the throwaway container
`MIR-749`, the first `just wake MIR-749` created the heartbeat, the park release and one spent guard
on each non-container child, all carrying the declared instructions. The rerun immediately after
printed `heartbeat: unchanged`, both guards `unchanged`, and `park-release: create` again, leaving
**two** park-release rules on the container — **three** after the later guard re-arm — and `just
audit` printed:

```text
MIR-749: declared wake set ≠ continuous issue_field assignee
```

The platform stores `--until-assignee agent:<planner>` not as `condition: { type: "assignee", … }`
but as `condition: { "type": "issue_field", "field": "assignee", "assignee_type": "agent",
"assignee_id": "…" }` with `event_types: ["issue.assignee_changed"]`. Three readers still expect the
synthetic shape:

- `scripts/wake.js`'s `purposeOf` and `assigneeMatches` accept `condition.type` `assignee` or
  `issue_assignee`, and `issue_field` only for the retired `status` field. The live park rule is
  therefore not the park-release purpose: `healthy` never runs, the plan chooses a **create**
  instead of a noop, and the two-rules-for-one-purpose refusal never sees a duplicate.
- `templates/declared.json`'s park-release member matches only `condition.type` `assignee` or
  `issue_assignee`, so the audit prints the rule the recipe itself wrote as outside the declared set.
- `tests/wake.test.js`'s platform double builds `condition: { type: "assignee", … }` from
  `--until-assignee`, so `just test` is green at this head and the regression is invisible offline.

## Solution

The three readers learn the shape the platform actually stores, and the test double starts storing
that same shape so the regression cannot return. The declared park-release member matches the live
`issue_field`/`assignee` condition with the `issue.assignee_changed` event type and an agent
assignee, and `scripts/wake.js` recognises that condition as the park-release purpose and as the
`--until-assignee` shape its health read compares. A rerun against a live park release writes
nothing and keeps the same rule id; a second park release for that purpose is refused before any
write; a hand-armed rule in another shape is updated in place rather than duplicated; and `just
audit` prints no undeclared-wake line for the rule the recipe writes. The retired status-field
condition stays outside the declared set.

## Non-goals

- **Re-deciding MIR-636's answered open items, or rewriting a merged ADR or merged spec** — the
  declared wake members, their instructions, the guard's text and event set, and the missing-record
  check stay as approved; this page repairs only the condition shape and the readers that missed it.
- **Any repository other than `miran248/multica-workspace`, and any change to `main` outside this
  iteration's closing release** — one repository, one integration branch, one release squash.
- **Any new status, route row, event, label or property, and any task-event router** — no write
  beyond the wake rules this recipe already owns, and no hand-typed position or mention.
- **Any live wake rule written by a delivery ticket's run** — the live proof belongs to the
  verification child, on throwaway fixtures, the way MIR-748 measured the duplicate.
- **A second declaration surface, a second copy of the park-release predicate, or a change to the
  wake recipe's flags, budget, interval or instructions** — only the condition shape, its matching
  reads, the declared table's alternative and the test double move.
- **The heartbeat, the terminal-run guard, the idle line, the container predicate and the rest of
  the wake set** — they were accepted in iteration 2 and are read here, never restated.

## Design

The change sits behind one seam and adds none: the condition shape at the platform boundary.

- **The wake plan seam.** `scripts/wake.js`'s `purposeOf`, `assigneeMatches` and the shape the plan
  validates against the declared table (`parkShape`, and `healthy`'s comparison) are the one place
  the recipe reads a park release. They learn the platform's stored condition — `issue_field` with
  `field: "assignee"`, an agent `assignee_type` and the Planner's `assignee_id`, plus the
  `issue.assignee_changed` event type — while `purposeOf` keeps its reads for the legacy assignee
  and retired status conditions so an old rule is updated in place instead of duplicated. The plan's
  declared-set check then validates the shape the platform will actually store, so a declaration gap
  refuses before the first write as it already does.
- **The declared table seam.** `templates/declared.json`'s park-release member carries the match
  alternative for the live shape: an event rule in continuous mode carrying
  `issue.assignee_changed`, whose condition is `issue_field`, `field: "assignee"`, an agent
  assignee. The audit reads the table as data with no code change; the alternative names the field
  explicitly, so `issue_field` alone — the retired status-field condition — stays outside the set
  and `tests/contracts.test.js`'s status fixture keeps printing drift.
- **The pattern each piece follows.** This is iteration 1's declared table read by one detector and
  iteration 2's "one declared member, exact instruction" precedent extended to the condition shape:
  the recipe validates its planned shape with the same matcher the audit uses, the test double
  models the platform that the read is written against, and the failure is pinned as a fixture
  rather than remembered. The deletion test: revert the double to the old synthetic `assignee`
  condition and the suite fails on the rerun, the duplicate refusal and the audit line, because the
  declared matcher accepts only the shape the platform stores.
- **Deliberately not built.** No new matcher language in `scripts/audit.js`, no compatibility
  translation layer for a shape the platform never stores, no new wake member, no changed flag set
  and no second copy of the park-release predicate.

## User Stories

1. As the Planner, I want `just wake <epic>` to recognise the live park-release rule as its own
   purpose, so that a second run sees the rule it wrote instead of creating another one.
2. As the Planner, I want a rerun against a live park release to write nothing and keep the same
   rule id, so that the recipe stays idempotent on the shape the platform stores.
3. As the Planner, I want a live rule whose shape or instruction differs to be updated in place, so
   that a hand-armed park release is reconciled without accumulating rules.
4. As the Planner, I want a second park release for that purpose refused before any write, naming
   the duplicate purpose, so that the drift the declared set exists to print cannot be created by
   the recipe.
5. As the Planner, I want `assigneeMatches` to read the platform's `issue_field`/`assignee` agent
   condition as the `--until-assignee` shape, so that the health read and the declared-set check
   agree about what the recipe wrote.
6. As the operator, I want the declared park-release member to match the live condition and event
   type, so that `just audit` prints no undeclared-wake line for the rule the recipe itself writes.
7. As the operator, I want the declared matcher to name `field: "assignee"` explicitly, so that
   accepting `issue_field` for assignee never revives the retired status-field condition.
8. As the audit reader, I want the retired `issue_field` status condition to keep printing as
   drift, so that the compatibility read in `purposeOf` does not widen the declared set.
9. As the operator, I want a legacy agent-assignee rule to stay recognised by the recipe's purpose
   read, so that an old hand-armed rule is updated in place rather than duplicated.
10. As the Planner, I want the plan's declared-set check to validate the live shape the platform
    will store, so that dropping the park-release member from the table refuses before a write.
11. As the test reader, I want the wake test double to store `condition: { type: "issue_field",
    field: "assignee", … }` with `event_types: ["issue.assignee_changed"]`, so that it models what
    the live platform stores rather than a shape it never returns.
12. As a reviewer, I want a fixture that changes the double back to the synthetic `assignee`
    condition to fail, so that the MIR-748 regression cannot return silently.
13. As a reviewer, I want a rerun-noop fixture on the live shape asserting the same rule id and zero
    writes, so that the observed duplicate is pinned offline.
14. As a reviewer, I want a duplicate-purpose fixture with two live park releases refused before any
    write, so that the refusal is exercised on the real shape.
15. As the Planner, I want a live-shaped house rule on a container accepted by the audit with its
    declared instruction, so that the recipe's write and the detector's read share one shape.
16. As the Planner, I want an ordinary container's park release still to print as drift, so that
    widening the condition shape does not widen the container scope.
17. As the Reviewer, I want the change confined to the recipe's shape reads, the declared table and
    the test double, so that the accepted instructions and members are not re-litigated.
18. As the release lane, I want one squash carrying the ticket's key and the suite green at the
    released head, so that the fix lands on `main` in one reviewable commit.
19. As the general seat, I want a throwaway container on the released workspace showing the first
    run creates and the rerun writes nothing, so that MIR-748's A1 reads met live.
20. As the epic, I want the verification to accept the iteration on a `pass` verdict or file the
    next on a `defect`, so that the programme advances on evidence.

## Implementation Decisions

- **D1 — The declared park-release member is the shape the platform stores.**
  `templates/declared.json`'s park-release member matches an event rule in continuous mode whose
  `condition.type` is `issue_field`, whose `condition.field` is `assignee`, whose
  `condition.assignee_type` is `agent`, and whose `event_types` is `issue.assignee_changed`. No
  alternative matches `issue_field` without `field: "assignee"`, so the retired status-field
  condition remains outside the declared set and keeps printing drift. The member's scope, name,
  instruction and budget do not move. `scripts/audit.js` reads the table as data and needs no code
  change.
- **D2 — The recipe recognises the live shape by purpose and by condition.**
  `scripts/wake.js`'s `purposeOf` returns the park-release purpose for the live `issue_field` /
  `assignee` condition and keeps its legacy reads for an agent-assignee condition and the retired
  status condition, so an old rule is found and updated in place instead of duplicated.
  `assigneeMatches` reads the live condition as the `--until-assignee` shape (agent assignee whose
  `assignee_id` is the Planner) and still recognises the legacy agent-assignee form.
- **D3 — The plan validates and compares the live shape.**
  The shape `planWake` checks against the declared table and the shape `healthy` compares are the
  platform's stored shape: continuous event rule, the park-release budget, the
  `issue.assignee_changed` event type, the live condition and the declared instruction. A rule
  whose condition, event type or instruction differs is updated in place under its existing id; a
  rule carrying the live shape is a noop; two rules for the park-release purpose refuse before any
  write. The flag set (`--until-assignee agent:<planner>`, continuous, max-fires, agent, instruction)
  does not change.
- **D4 — The wake test double stores the live shape.** `tests/wake.test.js`'s platform double
  derives `condition: { type: "issue_field", field: "assignee", assignee_type, assignee_id }` and
  `event_types: ["issue.assignee_changed"]` from a park-release create or update, mirroring the
  platform's storage, and its assertions compare that shape. Fixtures are added for the rerun noop
  on the live shape keeping the rule id, the duplicate-purpose refusal, the audit accepting the
  live rule (and the status shape still drifting), and a shape change in the double failing the
  suite. `tests/contracts.test.js`'s declared-wake fixtures move their park-release rule to the live
  shape beside the status-field negative.
- **D5 — No catalogue prose moves.** The instructions, member names, shared wake bullet and role
  briefs already describe the park release by behaviour, not by condition shape; none of them names
  `issue_field` or `type: assignee`, so none moves and the pins hold as written. `scripts/audit.js`,
  `routes/`, `roles/`, `shared/` and `docs/factory.md` are unchanged.

## Testing Decisions

The repository runs no CI (ADR-0047), so the offline matrix is where the regression is held and the
verification child is where the live shape is read on the released workspace.

- **Good tests compare behaviour a reader can see**: the writes a plan would make, the rule id a
  rerun keeps, the refusal text of a duplicate purpose, the drift lines an audit prints, and the
  stored shape the test double produces from the recipe's flags. Not private helpers, and never a
  whole file quoted back.
- **Every fix gets a negative.** A double changed back to `{ type: "assignee" }` fails the rerun and
  audit fixtures; a rule with no or a different `event_types` is updated in place; two live park
  releases refuse before any write; the retired `issue_field` status condition still prints drift;
  an ordinary container's park release still prints drift.
- **Prior art**: `tests/wake.test.js`'s `wakePlatform` double and its create/update/rerun/duplicate
  assertions; `tests/contracts.test.js`'s declared-wake fixtures with the status-field negative and
  the ordinary-container park-release case.
- **Which modules are tested:** `scripts/wake.js` (`purposeOf`, `assigneeMatches`, `healthy`,
  `planWake`/`executeWake`), `templates/declared.json` and its matcher via `matchesWake` with
  `drift`/`catalogueDrift`, `tests/wake.test.js`'s double, and `tests/contracts.test.js`'s declared
  set fixtures. No new module is added and `scripts/audit.js` is not edited.
- **Seams used:** `planWake`/`executeWake` for the plan and the rerun, the test double for the
  platform's stored shape, and `matchesWake` with `drift`/`catalogueDrift` for the audit
  acceptance, with `tests/contracts.test.js`'s local `graphRules` helper qualifying the
  declared-set fixtures.

## Live acceptance

Run on the released workspace and recorded on the verification child. The catalogue is stateless, so
the evidence belongs on the ticket, never in this repository.

| Scenario | Shape | Expected evidence |
| --- | --- | --- |
| the first write | `just wake <fixture epic>` on a throwaway container that files child epics | heartbeat and park release created with the declared instructions, one spent guard per non-container child, no rule on a child container |
| the rerun | the same call again, then `issue wakeup list` | writes nothing, prints the reconciled members, the park release keeps its rule id, exactly one park release on the container |
| the audit | `just audit` for the fixture container and its children | no undeclared-wake line for the live park release |
| the duplicate | a second park-release rule armed on the fixture, then `just wake` | refused before any write, naming two park-release rules for one purpose |
| the suite | `just validate` and `just test` at the released head | green, with the double's live shape and the fixture that fails when it changes |
| the verdict | the released head on `main` | a verdict at `in_review` on the general seat: `pass` accepts the iteration, `defect` files the next |

## Out of Scope

- **Iteration 2's slice and MIR-748's other criteria.** They stay as delivered and accepted; this
  page repairs only the park release's condition shape and the readers that missed it.
- **The merged specs and ADRs it cites.** They keep their text; no amendment is filed.
- **Any host step, deployment or package release.** The deliverable is the catalogue on `main`.
- **Any live state this page's own run does not claim.** It publishes a set, promotes nothing and
  moves no ticket but its own spec child.
- **A second detector, a second predicate or a second declaration surface.** One table, one wake
  recipe, one audit read.

## Proposed breakdown

Iteration 3 — the park release at the live condition shape. One work child in stage 23, then the
epic's closing pair at stages 24 and 25. Every child is published `backlog` by this run, with
`Repo:`, its `Kind:`, its planned owner and its `## NON-GOALS`; this spec child is stage 22, so the
frontier reaches stage 23 only after this page's pull request merges.

| stage | ticket | owner | Blocked by | delivers | check |
| --- | --- | --- | --- | --- | --- |
| 22 | [MIR-757](https://multica.ai/miran248/issues/MIR-757) — Spec: one declared set, iteration 3 | planner | — | this page and the published set | this pull request merged on `MIR-636` |
| 23 | [MIR-758](https://multica.ai/miran248/issues/MIR-758) — Park: the park release is the platform's live assignee condition | implementer | — | the live condition in the recipe's purpose, health and plan shape reads, the declared park-release matcher, the test double's live shape and the rerun/duplicate/audit fixtures | `just test`; a rerun keeps the rule id, a duplicate refuses, the audit accepts the live rule, a reverted double fails |
| 24 | [MIR-759](https://multica.ai/miran248/issues/MIR-759) — Release: the park release at the live condition shape | release | — | the fix squashed onto `main` as one commit carrying its key | `just validate` and `just test` green at the released head |
| 25 | [MIR-760](https://multica.ai/miran248/issues/MIR-760) — Verify the park release at the live condition shape | general | — | the first write, the rerun noop, the audit acceptance and the duplicate refusal on the released workspace | a verdict at `in_review` on the general seat |

`Blocked by` is empty for every child: one repository, one integration branch, no cross-slice edge,
so the stage barrier is the only wait.

### Stage 23 — Park: the park release is the platform's live assignee condition

Carriers: `scripts/wake.js` (`purposeOf`, `assigneeMatches`, `parkShape`, `healthy`);
`templates/declared.json`'s park-release matcher (the live `issue_field`/`assignee` condition with
`event_types: ["issue.assignee_changed"]` and an agent assignee, the status field excluded);
`tests/wake.test.js` (the double's live shape, the rerun noop keeping the rule id, the duplicate
refusal, the in-place update of a differing rule, the reverted-double negative); and
`tests/contracts.test.js` (the declared-wake park rule moved to the live shape, the status-field and
ordinary-container negatives kept). `scripts/audit.js`, `routes/`, `shared/`, `roles/`,
`docs/factory.md` and the instructions do not move.

### Stage 24 — Release, and stage 25 — Verify

The release child carries `Kind: release` and its pull request is its own key into `main`; it merges
the base, runs the suite and records its readback. The verification child carries `Kind: verification`,
opens no pull request and is the acceptance's evidence on the released workspace, then records its
verdict at `in_review` on the general seat. Both are published last, in that order, and neither
carries a `## GOAL` beyond its instance.

## Further Notes

Facts measured while writing this page, recorded so the next run reads them rather than re-deriving
them.

**Baseline at the cut point.** The checkout's `.tool-versions` pins node `26.12.0`; at `b698c7f`
(`origin/MIR-636` at `a2d24ff`), `npm ci && just validate` is green and `just test` is 321 pass,
0 fail, 0 skipped. The page adds nothing under `scripts/`, `tests/` or `templates/`, so the suite is
unchanged by this commit; the release lane's check is the first place the whole matrix is read with
the fix.

**The live shape is measured, not inferred.** MIR-748's verification read the rule back from
`issue wakeup list`: `condition: { "type": "issue_field", "field": "assignee", "assignee_type":
"agent", "assignee_id": "00000000-0000-4000-8000-000000000010" }` with `event_types`:
`["issue.assignee_changed"]`. `scripts/audit.js`'s `wakeShape` prints `${mode} ${condition.type}
${condition.field}`, which is why the live line reads `continuous issue_field assignee`.

**The three readers and the double agree at the old shape by construction.** `healthy` never ran on
the live rule because `purposeOf` returned null for it, so the plan saw no existing park release;
the declared matcher rejected the same condition, so the audit printed the rule the recipe wrote;
and the double stored what `purposeOf` expected, so `just test` stayed green. Fixing only one of the
three leaves the other two disagreeing, which is why they move in one ticket with the double.

**MIR-748's fixtures are the live shape the verification repeats.** The verification used a
throwaway project with throwaway tickets and deleted every fixture afterwards so `main` stayed
`b698c7f`. Stage 25 repeats that shape on the released head and deletes what it creates.
