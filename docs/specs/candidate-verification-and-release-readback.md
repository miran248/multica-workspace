# Verify the candidate before the release merges

`integration: MIR-769` — the epic's branch, cut from `main` at `c3931b4` (MIR-766's release squash,
the head the kickoff read). `issue: MIR-770` — the epic's stage-1 spec child, iteration 1 of MIR-769.
The merge of this page's pull request into that branch approves this record and the set at the end.
The set: this child in stage 1, three delivery children in stages 2 to 4 (MIR-804, MIR-805,
MIR-806), and the closing pair — the release MIR-807 in stage 5 and its verification MIR-808 in
stage 6, filed in the released order under the bootstrap exemption (D1) — every later stage
published `backlog` with its planned owner.

`deployed-surface: none`. The artefact is the catalogue on `main` at the release's merge sha: the
closing-pair order, the candidate identity and release gate, the recipes and their refusals, and the
briefs, guide, glossary and pins that state them.

Accepted 2026-12-14. Approval is the merge of this page's pull request into `MIR-769`, which
approves the spec and the published set together. Nothing here is edited after that merge; a
changed decision is the next iteration's spec.

## Problem Statement

The closing pair is release then verification, and the verification reads the released surface. The
Factory pays for that order twice. A verification `defect` means `main` already carries a slice that
fails the spec's acceptance, and because the approved set cannot be amended the repair is a full
extra iteration: a spec child, a new set, a second release. And the released head is the first place
any live platform behaviour is exercised — the last four verification defects (MIR-647, MIR-668,
MIR-725, MIR-748) were all found there, and the harness release at `736f146` hung every sandboxed
run before it was rolled back and fixed by MIR-681.

Three facts make the order change now:

- **The verified identity can be a tree, not a sha.** A squash merge creates a new commit, so a
  post-merge check could never compare shas; it compares trees, and a tree survives the squash.
- **A release candidate can be tested without merging it.** The catalogue is a checkout: a
  throwaway project created with `multica project create --workflow Factory` syncs from any tree,
  and a host candidate image/launcher can be built, tagged apart from the default pin and run in an
  isolated sandbox while the default stays untouched.
- **An implementation defect is not a new requirement.** Repairing the candidate until it meets an
  approved criterion is the same iteration's work; only a requirement the approved spec did not
  state needs the next iteration's spec.

The split was agreed by the human on 2026-12-14 and carried as this epic, woken once MIR-766 ended.
MIR-766 closed `done` at `c3931b4` with its verification (MIR-777) accepted, so this spec reads the
0.15.1 floor, the routes and the wake shapes as released and re-litigates none of them.

## Solution

Two acts replace the single post-release verification.

- **Candidate verification runs before the release merges.** The existing `verification` child is
  published below the `release` child and reads the container's integration branch head — the
  release candidate — once every work child is terminal. It records the candidate head and its
  **tree**, and runs the spec's acceptance against that tree: in a throwaway project for a catalogue
  surface, or on a candidate image/launcher built from that tree and exercised in an isolated
  sandbox for a host surface, with the default pin untouched. A PASS permits the release merge; a
  `defect` reworks the candidate in the same iteration; a requirement gap opens the next iteration's
  spec.
- **The release merges only the verified tree.** The `release` child is the epic's highest stage and
  last publication. Its lane composes the release branch from the verified candidate head, and
  `just release <ticket>` refuses before a head exists unless the candidate passed and the head's
  tree equals the verified tree with its base current. The squash merge yields a new sha; the
  verified identity is the tree.
- **A short release readback proves the merged thing is the verified thing.** The Planner's
  acceptance run, woken when every child is terminal, records one readback block: the merge sha's
  tree equals the verified candidate tree, a host surface's installed pin/digest equals the verified
  candidate digest (with the rollback target), and the catalogue sync/readback agrees. It accepts
  the epic on agreement; on disagreement it records both values and does not accept. No second full
  test pass.

No new kind, status, event, label, property, wake purpose or route row is added. The four kinds
stand, the pair is still recognised by its two kinds — now verification first and release last —
and `routes/table.json` keeps its twelve rows. The contract lives in the briefs, the guide, the
glossary, the skills, the recipes and their fixtures once, and every carrier that still instructs
release-then-verify is amended or retired by name.

## Destination

Three sentences, and no fourth.

A release candidate is verified before it merges: the verification child reads the container's
integration head as a tree, tests it in a throwaway project or on a candidate host image with the
default pin untouched, and its PASS is what permits the release merge. An implementation defect
reworks the candidate inside the same iteration with no new spec, and only an unapproved requirement
opens the next iteration's spec. After the merge, one readback proves the merge sha's tree, the
installed host pin/digest and the catalogue sync equal the verified candidate, and `main` no longer
carries a slice that fails its own acceptance.

## Non-goals

- **Rewriting the Factory's rows, statuses, labels or wake purposes** beyond the closing-pair order
  the split requires: the twelve rows, seven positions, three human-act labels and five declared
  wakes stand; no new kind, event, label, property or status is added.
- **Any repository other than `miran248/multica-workspace`**; host installs, builds and re-pins stay
  the `general` seat's steps, and `miran248/multica-sandbox` is not touched.
- **Changes to MIR-766's alignment scope** — route-by-instructions, the near-twenty-status question,
  the 0.15.1 floor, the platform-owned workarounds and the seven-position decision are read as
  released and not re-decided.
- **A second verification lane, parallel verification or a new status**; the pair and the existing
  verification kind are read, not duplicated.
- **Pushing `main`, auto-merge, or rewriting merged ADRs or specs**; superseded rules are superseded
  by name and amended records gain a dated `Amended:` line.
- **Making the human gate optional**: `has-human-release` still decides who merges the release, and
  the candidate PASS never replaces that gate.

## Design

**The change sits behind the seams the closing pair already has and adds one read-only recipe.** The
pair is data the recipes read — `Kind:` in each body, the stage numbers the platform's barrier uses,
and the route table's rows — so the shape changes in the readers (`promote`, `close`, `release`,
`audit`) and not in a new carrier. The candidate identity is a git fact (a head sha and its tree)
and a line in the verification's evidence; the release gate is `just release`'s precondition set; the
readback is the Planner's one acceptance comment. Prose carriers are the guide, glossary, shared
contract, five briefs, skills and their bounded pins.

**The deletion test.** After stage 2, deleting the verdict read from `promote`'s pair gate must
promote a release behind a failed candidate and fail the candidate-defect fixture; deleting the pair
order from `audit` must hide a work child staged above an open pair. After stage 3, deleting the tree
comparison from `just release` must let a mismatched or unverified head pass, and fail the
tree-mismatch fixture; deleting the `just verify` read must leave the candidate head and tree unread.
After stage 4, deleting any amended carrier's new sentence must fail its bounded pin, and a
`retired` row re-added by a fixture must print one audit line.

**The existing pattern each piece follows.** `just verify` follows `just release`: a plan that reads
and prints, writes nothing, composes nothing, refuses by name. The pair's gate follows `promote.js`'s
existing pair gate, which already holds a pair child until every work child of its container is
terminal; it gains one read — the verification's verdict. The evidence block follows the
verification lane's five-field block and the release readback row the guide already names. The
retired order follows `templates/declared.json`'s existing `retired` rows: the pull request that
removes the last live site writes the row in the same merge.

**What is deliberately not built.** No candidate kind; no candidate branch or ref convention beyond
the container's existing integration branch; no new route event or row; no new wake; no second
verification child beside the pair; no recipe that composes, pushes or merges; no second read path in
`just ticket`, `just audit` or `just measure`.

## Traps

- The verified identity is the **tree**, never the candidate head sha and never the merge sha: a
  squash merge always makes a new commit, and a head sha comparison across a merge is vacuous.
- A candidate test that installs on the default host pin is the old post-merge test wearing a new
  name; the default pin changes only after the merge, and the readback names both digests.
- Completing the verification ticket is not passing the candidate: a `defect` or `unverifiable` row
  moves the ticket and never promotes the release; only a PASS opens the release's stage.
- A requirement gap is not a defect: an implementation defect reworks in the same iteration with no
  new spec, and only an unapproved requirement files the next iteration's spec child.

## User Stories

1. As the operator, I want the release candidate verified before the release merges, so that `main`
   never carries a slice that fails its own acceptance.
2. As the operator, I want the verification to name the candidate head and its tree, so that the
   thing I verified is the tree the merge and the readback compare.
3. As the Reviewer, I want a candidate PASS to be the one fact that permits the release merge, so
   that no release merges on an unverified or stale tree.
4. As the release seat, I want `just release` to refuse an unverified candidate, a tree mismatch, a
   behind base and changed merge content before a head exists, so that a refusal costs one call.
5. As the release seat, I want the release branch forked from the verified candidate head, so that
   the release PR carries exactly the verified tree onto its base.
6. As the human, I want `has-human-release` to still gate the release merge, so that the candidate
   PASS never replaces my merge decision.
7. As the Reviewer, I want the release PASS to mean the release PR is the verified thing and its
   base is current, so that it is not a second full verification.
8. As the release seat, I want a behind base that changes the tree to refuse rather than silently
   merge, so that a changed candidate is verified again instead of landing unverified.
9. As the implementer, I want an implementation defect in the candidate to rework in the same
   iteration, so that a failed criterion costs a fix and not a whole new spec and release.
10. As the implementer, I want a rework ticket and a fresh candidate verification filed inside the
    same iteration, so that the approved criteria and the approved set's meaning stay untouched.
11. As the Planner, I want a requirement gap to open the next iteration's spec, so that changing
    what the slice promises still goes through a spec approval.
12. As the Planner, I want the epic's `## Iterations` ledger to record a candidate rework in its
    iteration's row, so that one record holds the verdict and the remedy.
13. As the Planner, I want the acceptance run to record one release readback block, so that the
    epic's `done` cites the merged tree, the installed pin and the catalogue sync.
14. As the operator, I want the readback to compare the merge sha's tree with the verified tree, so
    that a squash that changed content is caught instead of assumed identical.
15. As the operator, I want a host candidate image/launcher built and tested apart from the default
    pin in an isolated sandbox, so that the host is never changed before the merge.
16. As the general seat, I want the default pin installed or re-pinned only after the merge and the
    installed digest read back, so that the pin I report is the one installed.
17. As the operator, I want the readback to name both the candidate and installed digests and the
    rollback target, so that a mismatch is rolled back to a named value.
18. As a catalogue maintainer, I want a catalogue candidate verified in a throwaway project synced
    from the candidate tree, so that the check reads the candidate and not `main`.
19. As the Planner, I want the release child held in `backlog` until the candidate PASSes, so that
    no release head exists before the candidate is verified.
20. As the Planner, I want `just promote` and `just close` to promote the verification first and
    withhold the release on a non-PASS verdict, so that the order is the recipe's and not a run's.
21. As the Planner, I want `just close` to name a withheld release with the verdict class, so that
    a run reads why nothing was promoted.
22. As the implementer, I want a read-only `just verify` that prints the candidate head, its tree
    and the recorded verdict, so that the evidence's candidate line is one read.
23. As the Reviewer, I want the candidate verification to keep `defect`, `deployment` and
    `unverifiable`, so that the lane's vocabulary and the no-pull-request completion stand.
24. As the Reviewer, I want `deployment` to keep the return row to the general seat and `unverifiable`
    to complete with the gap recorded, so that no code cycle is invented for a host failure.
25. As the operator, I want no new route row, event, status or wake, so that the closing-pair order
    rides on kind, stage and one verdict read.
26. As the operator, I want `just audit` to read the swapped pair order, so that a work child above
    the open pair is named and a pair beside open work is still drift.
27. As a reader, I want the guide, glossary, briefs and skills to state candidate-then-release once,
    so that no page still tells a seat to verify after the release.
28. As a maintainer, I want the retired order recorded as retired rows with the exact measured terms,
    so that `just audit` names any carrier that re-adds it.
29. As a maintainer, I want the old pair pins replaced by bounded pins on the new shape, so that a
    reword does not fail the suite and a missing rule does.
30. As a maintainer, I want ADR-0039, 0054 and 0055 amended in place and ADR-0040 and 0041
    superseded by name, so that history stays readable and the live clause is the one in force.
31. As a test maintainer, I want fixtures for candidate PASS, candidate `defect` rework, tree-mismatch
    refusal, post-merge readback and host candidate pin separation, so that each guard has a
    negative.
32. As the general seat, I want the released catalogue verified live on throwaway objects, so that
    the new contract is read on the platform and the epic closes on a verdict.
33. As the epic, I want a PASS verdict to accept it and a `defect` to file the next iteration, so
    that the programme advances only on live evidence.
34. As a future reader, I want the candidate rework and the requirement gap distinguished in the
    verdict, so that only a changed promise pays for a new spec.
35. As a reader of MIR-766's evidence, I want this spec to read the released 0.15.1 shapes rather
    than re-decide them, so that the alignment stands.

## Implementation Decisions

### D1 — The closing pair is candidate verification then the release (item 1)

Four kinds stand — `spec`, `delivery`, `release`, `verification` — with no new kind. The closing
pair is the same two kinds in the new order: **candidate verification** is the `verification` child
at the lower of the epic's two highest stages, and the **release** is the `release` child at the
epic's highest stage. The release is the set's last publication; the pair is recognised by kind, and
the open pair in play is the open `verification` or `release` child of a container.

- `just file` and `to-tickets` publish the pair in that order — verification first, release last —
  both in `backlog`, the verification with an empty budget and `Kind: verification`.
- `just pr` still refuses a `verification` outright (it opens no pull request) and keeps the
  `release`'s base derived from its container's ancestry — the parent container's branch when
  nested, `main` only at the root.
- `just promote <epic>` promotes the lowest open stage whose work children are terminal: the
  verification stage before the release stage; a pair child still waits on every work child of its
  own container (a `delivery` ticket or a container child). The release promotes only when the
  verification child is `done` with a **PASS** naming a verified candidate tree; any other verdict
  leaves the release in `backlog` and is named with its class.
- `just close <epic>` imports the same plan and prints its one line; on a non-PASS verification it
  promotes nothing for the release and the close's skipped line names the class.
- `just audit` reads the open pair in play in the new order: a work child staged above the open pair
  is `staged below the pair`, and an open pair child sharing a stage with open work is still named.
- **Released-order bootstrap exemption.** A container whose closing pair was published in the
  released order — its `verification` child's stage is higher than its `release` child's stage — is
  read in that order by `just promote`, `just close`, `just release` and `just audit`: the release
  promotes as the ordinary frontier child once every work child is terminal and the verification
  promotes once the release is `done`; `just release` keeps its five existing preconditions and
  skips the four candidate preconditions; `just audit` reads the pair's order from the two
  children's stages and names no `staged below the pair` line for it. The exemption is read from the
  container's own staged children alone, applies only to its closing pair, and never covers a set
  published in the new order: `just file` and `to-tickets` publish verification below release, so
  every later iteration and every other container takes the new gate. A released-order container's
  verification child reads `main` at the release's merge sha and accepts the epic on that merge
  evidence (A6). This epic is the bootstrap container: its pair was published under the released
  contract as the stage-5 release MIR-807 and the stage-6 verification MIR-808, while stages 2–3
  install the new gate into the same integration branch.

### D2 — The verified identity is the tree; the candidate is the container's integration head (item 2)

The release candidate is the container's **integration branch head** once every work child is
terminal — the tree the release will land. Candidate verification reads that head and its tree and
records both on its evidence as one fixed line, `candidate: <head-sha> tree <tree-sha>`; the
verified identity for the release gate and the readback is the **tree**.

- The verification does not read `main`; for a catalogue surface it reads the candidate tree in a
  throwaway project, and for a host surface it builds the candidate from that tree (D6).
- The squash merge creates a new sha, so the readback compares `merge sha^{tree}` with the verified
  candidate tree rather than assuming the sha survives; an equality is the proof, a difference is a
  finding (D4).
- Any change to the tree — a candidate rework or a base merge that changes content — is a new
  candidate and is verified again before the release merges (D5). A base already contained in the
  candidate, or a base merge that leaves the tree identical, leaves the verified tree valid.
- `just release <ticket>` refuses, with one named line each, when the candidate is **unverified**
  (no `verification` child `done` with a PASS naming a tree), when the head's **tree** differs from
  the verified tree, when the **base** is not on origin or is not an ancestor of the head (behind
  base), and when the **merge content** would change the verified tree. The four candidate
  preconditions apply to a container whose verification child sits below its release child; a
  released-order container (D1) keeps the five existing preconditions and skips them.

### D3 — The stage and dependency order (item 3)

Work stages come first, then candidate verification at the epic's second-highest stage, then the
release at its highest. Candidate verification does not depend on the release child being open or
ready: its candidate is the integration branch head (D2), so it is promoted by the ordinary stage
frontier once every work child is terminal.

The release child is published `backlog` with the pair and **held in `backlog`** until the
verification child is `done` with a PASS; then it is promoted to `todo` on the release seat by the
`promoted` row. It is never held in `todo` or `in_progress` before PASS — neither is a resting place
— and the release lane's first act is `just release <ticket>`, which refuses an unverified candidate
before a head exists. A non-PASS verdict promotes nothing; the Planner's woken close files the
remedy (D5) instead.

The released-order bootstrap is the one exception to the held-release rule: a container whose
verification child sits above its release child (D1) is promoted in that order — the release as
the ordinary frontier child once the work children are terminal, then the verification once the
release is `done` — and its verification reads the released head and accepts on the merge evidence
(A6). No new set may be published in that order; the exemption is read from the pair's stages and
nothing else.

### D4 — The release readback: the Planner's acceptance run records it (item 4)

The **Planner's acceptance run**, woken when every child of the epic is terminal (the release child
is `done` on its merge), records the release readback and applies `accepted` only on agreement. It
is not the release child (complete at the merge) and not the verification child (complete before
it). The readback belongs to a new-order container whose release is the last child; a released-order
container (D1) keeps the released acceptance — its verification child at the higher stage reads the
released head and accepts the epic on the release's merge evidence (A6), with no candidate PASS
before the release. The readback is one comment on the epic, in the same evidence-block shape the
lanes already use, naming:

- the release merge sha, its tree, and the verified candidate tree with the verification ticket's
  PASS it came from, and whether the two trees are equal;
- for a host surface, the candidate digest/image identity and the installed pin/digest read back
  from the host, and the rollback target (the previously installed pin/digest);
- the catalogue sync/readback at the merged head (`just sync --dry-run` converged, or the delta);
- the command or read each value came from and the timestamp.

On agreement the run records the block and applies the `accepted` row to the container already
`in_progress`. On disagreement (tree, pin or sync) the epic is **not** accepted: the same block
records both values, no `accepted` row is applied, the run files the next iteration's spec child in
`backlog` at the next stage with the finding recorded in the ledger, and for a host mismatch the
host lane rolls back to the named rollback target. No second full test pass runs; the readback reads
the merge, the pin and the sync.

### D5 — Candidate rework in the same iteration; a requirement gap opens the next iteration (item 5)

The verdict class and the remedy decide what happens; the approved criteria are never edited:

- **Implementation `defect` — rework in place, same iteration, no new spec.** The verification
  completes with `pass-nopr` and the Reviewer's verdict names `defect`, the failing criterion and
  the remedy `rework`. The Planner's woken close run reads the verdict: it applies no release
  promotion, files a **rework `Kind: delivery` child** at a stage above the work it corrects and
  below the pair, files a **fresh candidate verification `Kind: verification` child** above the
  rework, re-stages the release child above the fresh verification (`issue update --stage` on the
  release only, no position, no record, no mention) because the release is unstarted, and records
  the rework — verdict, failing criterion, rework and fresh-verification keys, old and new candidate
  trees — in the epic body's `## Iterations` row for the same iteration. No spec child is filed, no
  approved ticket is edited, and the rework merges to the integration branch through the ordinary
  delivery lane; the fresh verification verifies the new candidate tree and its PASS permits the
  release.
- **Base drift after PASS.** If the base moves and merging it would change the verified tree, `just
  release` refuses (`behind base` / `tree`); the Planner's woken close treats it as a candidate
  rework (a delivery child that merges the base into the integration branch and resolves inside
  `## NON-GOALS`, then a fresh verification) and the release stays `backlog`.
- **Requirement gap — the next iteration's spec.** A criterion that cannot be met because the
  approved spec omitted or mis-stated a requirement is recorded as a `defect` verdict whose remedy
  is `requirement`. The Planner's woken close edits the ledger, files the next iteration's spec
  child in `backlog` at the next stage by `just file`, and cancels the old iteration's unmerged
  release child (`abandoned`): the next iteration's release carries the container's integration
  branch after its own candidate verification. The approved set's meaning is unchanged; only what
  the slice promises is being re-specced, which is the next iteration's gate.
- **`deployment`** keeps the `fail` return row to the author of the verification's `delivered`
  record (`general`): the host act is redone, no code cycle opens, and the candidate tree is
  verified again once the act succeeds.
- **`unverifiable`** completes the verification with the `inconclusive` verdict; the release is not
  promoted, the ledger and the epic's acceptance record the gap, and no next iteration is filed
  automatically.

### D6 — The host-surface candidate protocol (item 6)

The default host pin is never changed before the merge.

- **Before the merge (candidate lane, `general`):** build the candidate image/launcher from the
  candidate tree and tag/identify it apart from the default pin (by the candidate tree sha or an
  equivalent candidate tag), run it in an isolated sandbox/throwaway host with the default pin
  untouched, and record the candidate identity/digest and the isolated run's result on the
  verification ticket. The host's default pin, installed binary and config are not switched.
- **After the merge (host lane, `general`):** install/re-pin the default to the verified candidate,
  read the installed digest/pin back from the host, and report it against the candidate digest and
  the rollback target (the previously installed digest/pin). The default pin changes only here, and
  the Planner's acceptance run reads that report as the readback's host evidence.
- **On disagreement:** the host lane rolls back to the named rollback target, the readback records
  both digests, and the epic is not accepted (D4).
- **Catalogue surfaces:** the candidate is verified in a throwaway project created with
  `multica project create --workflow Factory`, synced from the candidate tree rather than `main`;
  the throwaway project is archived and deleted after the verdict.

### D7 — The human gate still wraps only the release merge (item 7)

`has-human-release` still decides who merges the release and nothing else: the release PR's PASS
takes the `pass` row to the member seat at `in_review`, where the human merges into the branch the
container descends from — `main` at the root. Candidate verification has no human gate; its PASS is
the Reviewer's verdict on the evidence the `general` seat gathered. The Reviewer's release PASS
means the release PR is the verified thing — its head carries the verified candidate tree, its base
is current (`mergeStateStatus` / up-to-date read), the included children's evidence matches — and
it is not a second full verification and adds no criteria. Without the label the Reviewer merges the
release at the reviewed head; the candidate PASS is still required because `just release` refuses
otherwise.

### D8 — The two act names and the verdict vocabulary (item 8)

The two acts keep their names: **candidate verification** (the `verification` child before the merge)
and the **release readback** (the Planner's acceptance evidence after it). Neither is a new kind or
event.

Candidate verification keeps the verification lane's vocabulary — a PASS plus `defect`,
`deployment` and `unverifiable` — not the review's `pass`/`fail`/`changes`. A requirement gap is a
`defect` verdict whose remedy is `requirement` (D5), so the three classes stand with no fourth word.
Because the candidate has no pull request of its own, its completion row stays the no-pull-request
row `pass-nopr` → `done` for PASS, `defect` and `unverifiable`; `deployment` keeps `fail` → the
author of the `delivered` record. What changes is what completion means: `pass-nopr` completes the
verification ticket, never the epic, and only a PASS permits the release merge. The Planner's close
reads the verdict and files the remedy; a non-PASS verdict promotes no release.

### D9 — The routes and rows stand; one recipe read is added (item 9)

No row in `routes/table.json` is added, changed or removed: the seven positions and twelve events
stand, and the pair's handoff uses the existing rows — `promoted` for both pair children,
`pass-nopr`/`fail` for the verification verdicts, `pass`/`merged` for the release, `accepted` for
the epic, and ordinary `delivery`/`verification` children promoted by `promoted` for a rework. The
only new read is `promote`'s pair gate reading the verification child's verdict (a recipe read, not
a row): a release child is promoted only on a verification PASS. No new event, role or dispatch is
invented, and no row's role is re-read differently.

### D10 — The recipes and refusals (item 10)

- **`just verify <ticket>` (new, read-only):** reads the verification child's container, prints the
  candidate head sha, its tree sha and the recorded verdict (PASS or class); writes nothing,
  composes nothing, and refuses a ticket that is not `Kind: verification` or a container with open
  work. It is the one read behind the evidence's `candidate:` line.
- **`just release <ticket>`:** runs its existing five preconditions — release kind, base on origin
  and ancestor of the head, head pushed, workspace resolves above the floor, no open pull request —
  and the new closing-pair preconditions before a head exists: `verified candidate`, `candidate
  tree`, `behind base`, `merge content`, one named line each; `ready` only when all hold. It
  composes nothing, pushes nothing and merges nothing. A released-order container (D1) keeps the
  five existing preconditions and skips these four candidate preconditions.
- **`just close <epic>` / `just promote <epic>`:** apply the frontier plan, promote the verification
  before the release, withhold the release unless the verification's verdict is PASS, name a
  withheld release with the verdict class, and keep the close's one line. `just close` also reads
  the verdict class so the woken Planner knows whether to file a rework (D5) or the next iteration's
  spec. A released-order container (D1) promotes its release without a verification PASS and its
  verification once the release is `done`.
- **Unchanged surface reads:** `just file` writes the kind and derives no base; `just pr` refuses
  `verification`; `route.js`'s verification surface read becomes the candidate tree (the container's
  integration branch) rather than the branch its release landed on; `ticket.js`, `pr.js`, `file.js`
  and `audit.js` docstrings follow; `just audit` reads the new pair order for a new-order pair and
  reads a released-order pair (verification above release) as the bootstrap exemption (D1), not
  drift.
- **Named refusals:** `unverified candidate`, `candidate tree mismatch`, `behind base`, `merge
  content changed`.

### D11 — The live acceptance and fixtures (item 11)

Offline fixtures, each with its negative:

| Fixture | What it pins |
| --- | --- |
| candidate PASS | work terminal promotes the verification first; its PASS promotes the release; the candidate line names head and tree |
| candidate `defect` rework | a `defect` verdict promotes no release; the close files the rework delivery child and a fresh verification, re-stages the release, files no spec child; a `requirement` remedy files the next iteration's spec and cancels the unmerged release |
| tree-mismatch refusal | `just release` refuses an unverified candidate, a head tree unequal to the verified tree, a behind base and changed merge content, one named line each |
| post-merge readback | an equal merge tree accepts; a mismatched tree records both values and applies no `accepted`; a host pin mismatch records both digests and the rollback target |
| host candidate pin separation | the candidate is built/tagged and tested in isolation with the default pin unchanged; the default changes only after the merge and the installed digest is read back |
| released-order bootstrap | a container whose verification child sits above its release promotes and releases the release without a verification PASS, then promotes the verification once the release is `done`; `just release` skips the four candidate preconditions for it; a new-order container still withholds its release without a PASS and is refused `unverified candidate` |

Live acceptance rows are added to the guide's table and to the verification's expected list, one per
new-contract fixture shape, and are read on the released workspace by the verification child on the
`general` seat; the released-order bootstrap fixture is offline and is exercised live by this
epic's own closing pair. The tests touched are `tests/parity.test.js` (plan, pair and refusal fixtures),
`tests/contracts.test.js` and `tests/factory-workflow.test.js` (bounded prose pins and the guide's
live rows), and `tests/docs.test.js` if the page row moves.

### D12 — Cleanup of the old rule (item 12)

Every carrier that says release-then-verify, or that the verification reads the released surface, is
amended or retired by name; no sentence is left instructing the retired order. The "What this
retires, and where" table below names each. The delivery ticket that removes the last live site
writes the retired order into `templates/declared.json`'s existing `retired` rows in the same merge,
with the exact measured terms (`the release and the verification that follows it`, `a release is
always followed by a verification`, `verification child that follows it`, `after the release it
verifies`, `reads the branch its release landed on`), `replaced_by` this page's D1/D2;
`just audit` then prints one line for any live carrier that re-adds the order. `tests/support/pins.js`
moves with its pins so no tracked carrier outside the record trees holds the retired phrases.

### D13 — MIR-766's released alignment is read, not re-decided (item 13)

This spec is written after MIR-766 released at `c3931b4` and reads the then-current `main`: the
platform floor is 0.15.1 in every carrier; `routes/table.json`'s twelve rows and seven positions
stand; the five declared wakes and their live shapes stand; the 0.15.1 workarounds the drill kept
(all `--no-start` suppressions, the write order, the revision re-read, the promotion's writes) and
the one it deleted (the same-seat assign suppression) stand. No route-by-instructions question, no
near-twenty-status question and no floor number is reopened.

### D14 — What MIR-766's closing evidence leaves open, carried as input (item 14)

The handler trial and live walk recorded on MIR-766's children leave no platform question open that
changes the candidate/readback shape, and these facts are inputs rather than decisions:

- No `routes/table.json` row can move to a platform step handler or `route_by_instructions`; the
  closing pair's order and gate therefore stay in `routes/table.json`'s readers, not a workflow step
  or status reference.
- The platform still closes a container `done` on a pull request merging into its integration branch
  (`pr_automation`), so the existing workaround stays and no candidate verification may merge a pull
  request into a container branch to create a candidate.
- Queued runs follow status and assignee, promotion out of `backlog` reuses no waiting comment run,
  and a comment mention does not coalesce: the closing pair's promotion stays the `promoted` row's
  one mention, and the release's gate stays the `pass` row's member mention.
- `multica project create --workflow Factory` binds a throwaway project at creation (the catalogue
  candidate's surface), and a `failed` run on an abnormal stop reason is the same missing-record case
  the terminal-run guard classifies — neither changes the closing pair.
- Wake shapes are unchanged, so no new wake purpose is armed for the readback: the stage-close wake
  starts the Planner when the verification completes and the all-children-terminal wake starts the
  acceptance run after the release merges.
- The sandbox CLI and every bound runtime read 0.15.1, so the `general` seat's candidate and host
  lanes run on the released floor.

## The open items, answered

| # | Question | Answer |
| --- | --- | --- |
| 1 | The closing-pair shape | Same two kinds in the new order: `verification` below `release`; release is the epic's highest stage and last publication; the pair is read by kind (D1) |
| 2 | Which branch or sha candidate verification reads | The container's integration branch head once work is terminal; the verified identity is its tree; `just release` refuses unverified, mismatched tree, behind base and changed merge content (D2) |
| 3 | Stage and dependency order | Verification at the second-highest stage, no dependency on the release child; release held in `backlog` until PASS, never `todo`/`in_progress` before it (D3) |
| 4 | The release readback's actor and evidence | The Planner's acceptance run records one block after the release merges; tree equality, host candidate/installed digests and rollback, catalogue sync; disagreement records the finding, does not accept, files the next iteration (D4) |
| 5 | `defect` versus next-iteration semantics | Implementation `defect` reworks in the same iteration (rework delivery + fresh verification, release re-staged, no new spec); a requirement gap opens the next iteration's spec and cancels the unmerged release; the ledger's row records the rework (D5) |
| 6 | The host-surface candidate protocol | Candidate built/tagged and tested in an isolated sandbox with the default pin untouched; default re-pinned only after merge; installed digest read back against the candidate digest and rollback target (D6) |
| 7 | The human gate | `has-human-release` wraps only the release merge; no human gate on candidate verification; the Reviewer's release PASS reads the verified tree and current base, not a second verification (D7) |
| 8 | The two act names and the verdict vocabulary | Candidate verification and release readback; keep `defect`/`deployment`/`unverifiable` plus PASS; `pass-nopr` completes the verification ticket (no PR) and never the epic; only a PASS permits the release (D8) |
| 9 | The routes and rows | No row added or changed; the pair's handoff uses existing rows; one recipe read (the verification verdict) gates the release promotion (D9) |
| 10 | The recipes and refusals | Read-only `just verify`; `just release` gains four prefix refusals before a head exists; `just close`/`just promote` withhold the release on non-PASS and name the class; named refusals listed (D10) |
| 11 | The live acceptance and fixtures | Five new-contract fixtures and the released-order bootstrap fixture, each with its negative, plus one live row per new-contract shape added to the guide's live table and the verification's expected list (D11) |
| 12 | Cleanup of the old rule | Every named carrier in the retirement table is amended or retired by name; the retired order is a `templates/declared.json` retired row; no old sentence instructs (D12) |
| 13 | Interaction with MIR-766's released alignment | Written after MIR-766's release at `c3931b4`; floor, rows, wakes and workaround decisions read as released and not re-litigated (D13) |
| 14 | What MIR-766's closing evidence leaves open | Nothing that changes the candidate/readback shape; the trial facts are carried as inputs, including the container-close workaround and no platform step routing (D14) |

## What this retires, and where

| Retired | Carrier today | Replaced by | Stage |
| --- | --- | --- | --- |
| "the closing pair is the release and the verification that follows it" | `docs/factory.md` (`## An iteration is the unit of change`, `## The spec is a stage-1 child`, `## The kickoff labels step`), `roles/planner.md`, `skills/to-tickets`, `skills/to-spec`, `skills/epic`, `GLOSSARY.md` (`epic`, `iteration`, `verification`, `verdict class`) | candidate verification then the release, read by kind (D1) | 4 |
| "A release is always followed by a verification" / the verification's post-release surface | `docs/factory.md` (`## The verification lane`, `## The release child`, `## One integration branch per epic`, `## Edge cases`, `## Live acceptance`), `GLOSSARY.md` (`verification`, `deployed-surface`, `release child`, `slice release`), `roles/reviewer.md`, `roles/general.md`, `shared/instructions.md`, `skills/code-review` | candidate verification on the integration head before the merge, release readback after it (D1, D2, D4) — ADR-0041 superseded by name, ADR-0039 amended in place | 4 |
| "the verification child ... last, in `backlog`, as the epic's highest stage, after the release it verifies" | `docs/factory.md` (`## The verification lane`), `skills/to-tickets`, `GLOSSARY.md` (`ticket kind`) | verification at the second-highest stage, release highest and last publication (D1, D3) | 4 |
| "a `defect` verdict ... the next iteration is filed" / the post-release fix cycle | `docs/factory.md` (`## The verification lane`), `roles/planner.md`, `GLOSSARY.md` (`verdict class`, `iterations ledger`), `tests/support/pins.js` | implementation defect reworks the candidate in the same iteration; only a requirement gap opens the next iteration's spec (D5) — ADR-0040 superseded by name, ADR-0054 amended in place | 4 |
| the verification's base read ("reads the branch its release landed on") | `scripts/route.js` (`KINDS`, `ancestryOf`, `baseOf`), `scripts/ticket.js`, `scripts/pr.js`, `scripts/release.js`, `scripts/audit.js`, `skills/code-review`, `shared/instructions.md`, `GLOSSARY.md` (`ticket kind`) | the container's integration branch (candidate tree) before the merge, and the release's base ancestry for the release itself (D2) | 2, 3 |
| the pair order and gate in the recipes | `scripts/promote.js`, `scripts/close.js`, `scripts/audit.js` | verification first; release promoted only on a verification PASS; audit reads the swapped pair in play (D1, D3) | 2 |
| the release gate with no candidate check | `scripts/release.js`, `roles/release.md` | `verified candidate`, `candidate tree`, `behind base`, `merge content` refusals before a head exists; read-only `just verify` (D2, D10) | 3 |
| the pairs' old phrase pins | `tests/contracts.test.js`, `tests/factory-workflow.test.js`, `tests/support/pins.js` | bounded pins on the new shape and the fixture set (D11) | 2, 3, 4 |
| the old pair order in the recorded decisions | ADR-0041 (order), ADR-0040 (fix cycle), ADR-0039 (timing), ADR-0054 (change/defect), ADR-0055 (pair kinds and base) | superseded by name or amended in place as the records table below lists (D12) | 4 |

## The records this page amends or supersedes

A merged record is immutable outside the clauses this page names. Two records are superseded **by
name** and three are **amended in place** with a dated `Amended:` line; no other record changes.

| Record | Change | Clause | Stated by |
| --- | --- | --- | --- |
| [0039](../adr/0039-verification-is-a-lane-on-the-general-seat.md) | amended in place | the timing — verification now runs before the release merge on the candidate tree, with the release readback after; the lane's seats, classes and no-pull-request completion stand | D1, D4, D8 |
| [0040](../adr/0040-a-released-epic-takes-a-fix-cycle-not-a-new-spec.md) | superseded by name | the post-release fix cycle — an implementation defect now reworks the candidate before the merge in the same iteration, and only a requirement gap opens the next iteration | D5 |
| [0041](../adr/0041-every-release-is-followed-by-a-verification.md) | superseded by name | the pair order — the verification precedes the release; the release is followed by the release readback, not a second verification | D1, D4 |
| [0054](../adr/0054-every-change-is-an-iteration.md) | amended in place | the change-on-defect clause — an implementation defect found at candidate verification reworks in the same iteration; a requirement gap is the next iteration's spec | D5 |
| [0055](../adr/0055-the-closing-pair-is-a-kind.md) | amended in place | the pair's location, promotion, base and publication clauses — the verification is the lower pair kind, the release the highest, promoted only on a PASS, and the verification reads the candidate tree | D1, D2, D3 |

ADR-0057 and ADR-0014 are cited and not amended: the alignment is read as released (D13), and the
exit rule's three acts stand, with `just release` holding the candidate precondition before a
release head exists.

## Testing Decisions

The repository runs no CI (ADR-0047), so the offline suite is the regression home and the
verification child is the released-head read on `main`.

- **Good tests compare the behaviour a reader can see**: the stage a promotion picks, the release a
  non-PASS verdict withholds, the named lines `just release` prints for each unmet precondition, the
  candidate head and tree `just verify` prints, the audit line for a work child above the open pair,
  the rework and fresh verification a close's verdict files, and the retired-row line for a re-added
  order phrase. Not private helpers and never a whole page quoted back.
- **Prose pins are bounded.** The old pair pins are replaced by bounded assertions on the new
  sentences — the verification's candidate surface, the release's gate, the readback fields and the
  rework rule — so a reword does not go red and a missing rule still fails.
- **Every guard gets a negative.** Each of the six fixtures pairs a positive with the input that
  must fail it: a release with no verification PASS, a head whose tree differs, a behind base, a
  merge that changes content, a `defect` verdict that must not promote, a merge tree that differs
  from the verified tree, a host pin that differs from the candidate digest, a new-order release
  promoted without a PASS, and a re-added retired phrase.
- **Which modules are tested:** `promote`, `close`, `release`, `route` (`baseOf`, `ancestryOf`,
  `kindOf`, `planRoute`), the new `verify`, `audit`'s pair-in-play check and `catalogueDrift`,
  `file`, `pr`, `ticket`, and the pins over `docs/factory.md`, `GLOSSARY.md`,
  `shared/instructions.md`, the five briefs and the changed skills; `tests/parity.test.js`,
  `tests/contracts.test.js`, `tests/factory-workflow.test.js` and `tests/docs.test.js`.
- **Prior art:** `tests/parity.test.js`'s pair and promotion fixtures and `just release` refusal
  rows; `tests/contracts.test.js`'s bounded prose and retired-row fixtures;
  `tests/factory-workflow.test.js`'s verification-lane and live-row pins.
- **What the suite cannot prove:** that a platform squash-merge on the base yields the release head
  tree, that a host candidate image runs in isolation, or that the released workspace accepts the
  new order at the gate. Those are the verification child's live rows on the released head.

## Live acceptance

Run on the released workspace and recorded on the verification child. The catalogue is stateless, so
the evidence belongs on the ticket, never in this repository.

| Scenario | Shape | Expected evidence |
| --- | --- | --- |
| candidate PASS | a throwaway epic whose work is terminal on an integration branch | verification promoted first and its PASS promotes the release; `just verify` prints the candidate head and tree; `just release` prints `ready`; the release merges the verified tree |
| candidate defect | a candidate that fails an approved criterion | the Reviewer records `defect` with the failing criterion; the close (`just close <epic>`) promotes no release, names the class, and the Planner files a rework delivery child and a fresh verification in the same iteration with no spec child; the ledger's row records it |
| tree-mismatch refusal | `just release` with no PASS, with a head whose tree differs, with a behind base, and with changed merge content | one named line per unmet precondition and no head composed |
| post-merge readback | the released head after the release merge | the acceptance run's one block names the merge sha's tree equal to the verified tree; a mismatch fixture records both values and applies no `accepted`; `just sync --dry-run` converges on the catalogue |
| host candidate pin separation | a host-surface dry walk with the candidate image/launcher | the candidate is built/tagged and tested in an isolated sandbox with the default pin read unchanged before the merge; after the merge the installed digest/pin is read back equal to the candidate and the rollback target named |

## Out of Scope

- **Re-deciding MIR-766's alignment** — the floor, route table, seven positions, wake shapes and
  workarounds are read as released.
- **A new kind, status, row, event, label, property or wake** — the closing-pair order rides on kinds,
  stages, one verdict read and the existing rows.
- **Any repository other than `miran248/multica-workspace`** — host builds, installs and re-pins are
  the `general` seat's steps and `miran248/multica-sandbox` is not edited.
- **Any live state this page's own run does not claim** — it publishes a set, promotes nothing and
  moves no ticket but its own spec child.
- **Editing accepted ADRs or specs** — the three amendments are dated in place and the two
  supersessions are by name; merged records keep their text.
- **Rewriting the merged specs this page reads** — the closing-pair precedent pages stay as approved.

## Proposed breakdown

Iteration 1 of [MIR-769](https://multica.ai/miran248/issues/MIR-769). Stage 1 is this spec child; its merge approves the spec and the set. Stages
2 to 4 are the three delivery children; stages 5 and 6 are the closing pair, release then
verification in the released order the catalogue still runs — this iteration builds the new order
and is itself released and accepted through the released-order bootstrap exemption (D1): the stage-5
release [MIR-807](https://multica.ai/miran248/issues/MIR-807) has no verification below it to gate
it, and the stage-6 verification [MIR-808](https://multica.ai/miran248/issues/MIR-808) reads the
released head at the release's merge sha and accepts the epic on that merge evidence (A6). Every
child is published `backlog` by this run, with its `Repo:`, its `Kind:`, its planned owner, its
stage and its `## NON-GOALS`; no child carries a `Blocked by` edge because there is no cross-slice
dependency epic to name.

| stage | ticket | owner | Blocked by | delivers | check |
| --- | --- | --- | --- | --- | --- |
| 1 | [MIR-770](https://multica.ai/miran248/issues/MIR-770) — Spec: candidate verification before release and the release readback | planner | — | this page and the published set | this pull request merged on [MIR-769](https://multica.ai/miran248/issues/MIR-769) |
| 2 | [MIR-804](https://multica.ai/miran248/issues/MIR-804) — Pair: candidate verification first and the release last | implementer | — | the closing pair read by kind with verification below release; `just promote`/`just close` promote the verification once work is terminal and the release only on a verification PASS, naming a withheld release's class; the released-order bootstrap exemption read from the pair's stages (D1); `just audit`'s pair-in-play and staging reads; the verification's candidate surface read in `route.js`/`ticket.js`/`pr.js`/`file.js`; fixtures for candidate PASS, candidate `defect` rework and the released-order bootstrap | `just validate`, `just test` green at the opened head; a fixture epic's verification promotes first and a `defect` verdict promotes no release; a released-order pair promotes its release without a PASS and its verification once the release is `done` |
| 3 | [MIR-805](https://multica.ai/miran248/issues/MIR-805) — Candidate: the verified tree and the release gate | implementer | — | the read-only `just verify` recipe and `justfile` entry; `just release`'s `verified candidate`, `candidate tree`, `behind base` and `merge content` refusals before a head exists, skipped for a released-order container (D1); the candidate evidence line and readback fields; fixtures for tree-mismatch refusal, post-merge readback, host candidate pin separation and the released-order release exemption | `just validate`, `just test` green at the opened head; each refusal prints one named line; a released-order release keeps the five existing preconditions |
| 4 | [MIR-806](https://multica.ai/miran248/issues/MIR-806) — Contract: the guide, glossary, briefs, skills and amended records | implementer | — | `docs/factory.md`, `GLOSSARY.md`, `shared/instructions.md`, the five briefs and the changed skills state the new closing shape, the candidate protocol and the readback once; ADR-0039/0054/0055 amended in place and ADR-0040/0041 superseded by name; the retired-order row in `templates/declared.json`; the moved bounded pins and guide live rows | `just validate`, `just test` green at the opened head; `just audit` prints no residue for the retired order; no old release-then-verify sentence instructs |
| 5 | [MIR-807](https://multica.ai/miran248/issues/MIR-807) — Release: verify the candidate before the release merges | release | — | one squash onto `main` carrying the new closing-pair contract, with the released-head readback of the suite, `just sync --dry-run` and the workspace reconciled | `just validate`, `just test` green at the released head; `just sync --dry-run` empty at the released head |
| 6 | [MIR-808](https://multica.ai/miran248/issues/MIR-808) — Verify the candidate-before-release contract | general | — | the released-head live walk: candidate PASS permits the release, a candidate `defect` reworks in the same iteration with no spec, the four release refusals, the post-merge readback and the host candidate pin separation, each on throwaway objects; a verdict at `in_review` on the general seat | verdict `pass` accepts the epic on the release's merge evidence, `defect` files the next iteration; throwaway fixtures archived and deleted |

### Stage 2 — [MIR-804](https://multica.ai/miran248/issues/MIR-804): pair: candidate verification first and the release last

Carriers: `scripts/promote.js` (the pair gate reads the verification's verdict and the released-order
bootstrap exemption; the frontier names a withheld release), `scripts/close.js` (the same plan and
the one line), `scripts/audit.js` (the pair in play, the released-order read and the staging reads),
`scripts/route.js` (`KINDS`, `ancestryOf`, `baseOf` docstrings and the verification's candidate
surface), `scripts/ticket.js`, `scripts/pr.js`, `scripts/file.js` usage, `tests/parity.test.js`
(pair/promotion, released-order bootstrap and `defect` rework fixtures) and the bounded prose pins
that name the pair. The twelve rows of `routes/table.json` do not change.

### Stage 3 — [MIR-805](https://multica.ai/miran248/issues/MIR-805): candidate: the verified tree and the release gate

Carriers: `scripts/release.js` and its four prefix preconditions and named refusals, with the
released-order bootstrap exemption (D1) read from the container's staged pair and its fixture; a new
`scripts/verify.js` and the `verify` recipe in the `justfile`; `tests/parity.test.js`'s refusal,
readback, host-pin and released-order release fixtures; the readback fields pinned where the lanes
already pin their evidence block. `just release` stays a gate and composes nothing.

### Stage 4 — [MIR-806](https://multica.ai/miran248/issues/MIR-806): contract: the guide, glossary, briefs, skills and amended records

Carriers: `docs/factory.md` (`## An iteration is the unit of change`, `## The spec is a stage-1
child`, `## One integration branch per epic`, `### The release child`, `### done has two scopes`,
`## The verification lane`, `## The host lane`, `## Who moves what`, `## Edge cases`, `## Live
acceptance`), `GLOSSARY.md` (`epic`, `iteration`, `iterations ledger`, `ticket kind`, `release
child`, `slice release`, `verification`, `verdict class`, `deployed-surface`, `done`, `blocker`),
`shared/instructions.md` (Delivery), `roles/planner.md`, `roles/release.md`, `roles/reviewer.md`,
`roles/general.md`, `skills/code-review`, `skills/to-tickets`, `skills/to-spec`, `skills/epic`,
`templates/declared.json`'s retired row, the five ADR files named in the records table,
`tests/contracts.test.js`, `tests/factory-workflow.test.js`, `tests/support/pins.js` and
`tests/docs.test.js` if the live rows check moves. No other page or skill names the closing pair.

### Stages 5 and 6 — [MIR-807](https://multica.ai/miran248/issues/MIR-807) and [MIR-808](https://multica.ai/miran248/issues/MIR-808), the closing pair

The release child carries `Kind: release` and its pull request is its own key into `main`; it merges
the base, runs the suite and records the released-head readback. The verification child carries
`Kind: verification`, opens no pull request and reads `main` at the release merge sha; its live rows
are this page's `## Live acceptance` table, its evidence is the comment and the Reviewer's verdict
at `in_review` on the general seat. Both are published last in the released order under the
bootstrap exemption (D1) — the gate this iteration installs does not withhold its own release — and
carry no `## GOAL` beyond their instance.

## Further Notes

**Baseline measured at the cut point.** The checkout at `c3931b4` (`origin/main`) runs node
`26.12.0` (the `.tool-versions` pin), `npm ci` installs the locked dependencies, and the planner's
sandbox CLI reads `multica 0.15.1` matching the host; `just validate` and `just test` are the
offline check the delivery children open at.

**What MIR-766 released, read once as input.** MIR-766 closed `done` with its verification accepted
at `c3931b4`: the floor is 0.15.1 in `templates/default.json` and its prose carriers; the handler
trial refused every route-by-instructions move and the seven positions stand; the live walk kept
all `--no-start` suppressions, the write order, the revision re-read and the promotion's writes,
and deleted the same-seat assign suppression; the wake shapes were re-measured unchanged; the
platform still closes a container on a branch merge, so that workaround stays. This spec depends on
none of those facts being revisited, and re-decides none of them.

**Why the tree is the identity.** A squash merge always makes a new commit, so `merge sha ==
candidate sha` is never true and comparing shas across the merge proves nothing. The tree hash is
the content: it survives the squash unchanged when the commit is the only thing that changed, and it
changes when a conflict resolution or a base merge altered content. The readback's one comparison is
therefore `merge sha^{tree}` against the verified tree, and a difference is a finding rather than an
inference.

**Why the release child is published above the verification.** The platform materialises the stage
barrier as a blocker on every later-stage child against earlier-stage siblings, so the only order
that lets candidate verification run before the release's merge is verification at the lower stage
and release at the higher, with the release child held in `backlog` until the verification's PASS.
The release's own lane then starts a release head only after `just release` reads the PASS and the
verified tree, so no release branch or pull request exists for an unverified candidate.

**Why the readback is the Planner's and not a new child.** The release child completes on its merge
and the verification child completed before it, so neither has a run after the merge; the platform's
own sub-issue wake starts the Planner when every child is terminal, which is the existing run that
already accepts an epic. The readback adds one block to that run's acceptance evidence and no
ticket, row, wake or recipe of its own.

**Why the retired order is a `templates/declared.json` row.** The catalogue already declares retired
rules and scans the tracked tree for them; the closing-pair order is the same class of rule MIR-624
retired ("new capability is a new epic"), so the ticket that removes the last live sentence writes
the row in the same merge and `just audit` names any re-added sentence. The record trees
(`docs/adr/**`, `docs/specs/**`) and `CHANGELOG.md` stay excluded, so the superseded records keep
their text without becoming instructions.

**Reversibility.** The order is two kind reads, a stage swap and one verdict read in the recipes; the
candidate identity is a git tree; the readback is an evidence block; the host protocol is prose and
the general seat's steps. Reverting the order would re-edit the same carriers and re-supersede the
same two records by name; nothing under `main` outside this epic's closing release is touched, and no
new carrier is left behind to rot.
