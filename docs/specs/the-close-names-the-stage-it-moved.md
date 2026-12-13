# The close names the stage it moved

`integration: MIR-640` — the epic's branch; its tree is identical to `main` at `15e6a00` (MIR-667's
release), the head iteration 2 released and its verification read. `issue: MIR-694` — the epic's
stage-15 spec child, iteration 3 of MIR-640. The merge of this page's pull request into that branch
approves this record and the set at the end. The set: this child in stage 15, two work children in
stage 16 — MIR-695 and MIR-696 — and the closing pair, MIR-697 the release in stage 17 and MIR-698
its verification in stage 18, every later stage published `backlog` with its planned owner.

`deployed-surface: none`. The artefact is the catalogue on `main` at the release's merge sha: the
close recipe's render with its pins, the amended page's citation, and the planner contract's one
citation. `none` is a checked surface, not an exemption.

Accepted 2026-12-13. Approval is the merge of this page's pull request into `MIR-640`, which
approves the spec and the published set together. Nothing here is edited after that merge; a
changed decision is the next iteration's spec.

## Problem Statement

Three findings from iteration 2's verification, each one fact with two carriers.

**The close's line names a stage the close did not move to.** A spent frontier — every child of the
frontier stage already started — prints the frontier stage as the line's destination beside
`nothing to promote`: the reader is told a stage began when nothing began, and the destination is
read off the epic's frontier instead of off the plan the close just applied. The page's D2 example
already states the other shape, and the pin asserts the render's, so the page and the pin disagree
about the line they both claim to hold.

**A measurement is quoted in three places and is right in none of them.** A reading is taken at a
head; the epic body's per-act line, the iteration's page, and the measurement recipe's docstring each
carried their own copy of the same set, and the copies had drifted: the ledger's baseline columns
were a remembered split rather than the counter's reading, and the page's two passages repeated it.
When the counter was calibrated, the recorded baseline and the reading disagreed, so the delta the
epic's acceptance would publish was a number no run had produced.

**A live-acceptance row asks a verification for the run its own verdict wakes.** The runtime's
delivery row asks the verification to read "this epic's own iteration close" live, but that close
happens after the verification completes the ticket it verifies. The same shape as iteration 1's two
unexecutable rows: the table promises a pass where the kind's own order forbids one.

## Solution

A close's line says what the close did: the stage it started, or `none` when it started none. A
measurement is a reading and lives once — on the epic body's per-act line, written from one call on
both epics in the run that writes it and labelled with the head it was read at; a page and a
docstring cite that call and quote no figure. And the live table asks only what a verification can
observe: the stage close, read on a live epic's own close, with the iteration close left to the
epic's acceptance.

## Non-goals

- **The close's order, its budget and the frontier's mapping.** `close_lines: 1`, the four acts of an
  iteration close and `promote.js`'s plan are unchanged; this slice changes what the line says about
  the plan, not how the plan is built or applied.
- **Any new event, status, label, property, route row or template.** The line stays prose and opens
  no record; nothing parses it.
- **A second measurement method, a new recipe, or a ledger recipe.** The method is `just measure`'s
  and the ledger edit stays one bounded `edit-description` made by the closing run.
- **Re-deciding iteration 2's approved decisions.** The page's amendment retires a reading and a row,
  never a decision: the runtime's delivery, the block's method and the order all stand.
- **MIR-635's wake work and MIR-636's detector.** A throwaway project's missing wake is their
  programme's subject; this page names the limit rather than building a wake.
- **Any repository other than `miran248/multica-workspace`, and any change to `main` outside this
  iteration's release.**

## Design

The slice sits behind two existing seams and adds none: the close's one exported render, which the
pin already reads, and the prose pin that reads a page against a rendered fact. Both are the
catalogue's pattern for a contract whose only reader is a fresh-context agent — the render is the
shape's one home, and a page that restates it is held to the render by the pin rather than trusted.

- **The render's seam.** The destination is a fact about the plan the close already holds: a plan
  with at least one write started that plan's stage, and an empty plan started nothing. The render
  reads its own argument, so no new input, field or call is added; `closedStage` and the dry run's
  acts line are untouched, because what the close *ended* and what it *planned* were never wrong.
- **The prose seam.** A reading cannot live in the repository: a page is a decision record and a
  docstring describes a method, and both outlive the head they describe. So the correction is a
  deletion — the page cites `just measure` and the ledger row, the docstring cites the ledger row and
  keeps the calibration claim — held by a pin that fails a figure in either. This is the pattern the
  catalogue already applies to a rule: one carrier, and a pin over the copy that would return.
- **The deletion test.** Delete the destination's derivation and the line loses the only fact it was
  added for — the reader can no longer place the close in the epic's order, which is the whole reason
  the line exists; delete the pin over the page and the two shapes diverge again within one
  iteration, which is exactly what happened between `a659a1e` and `15e6a00`.
- **Deliberately not built.** No `close` event, no parse of the line, no second render, no field on
  the promotion, no new page, no ledger recipe and no measurement mode. The line's grammar stays what
  D2 of the close's page states.

## User Stories

1. As the planner closing a stage, I want the line to name the stage this close started, so that the
   epic's own page places the close in its order without a second read.
2. As the planner closing a spent frontier, I want `none` where the destination would be, so that the
   line never claims a start that did not happen.
3. As the reviewer of a close, I want the page's example and the render to be the same string, so
   that I read one shape and not two.
4. As the next iteration's spec author, I want the close's line defined by the recipe alone, so that
   I inherit a decision rather than a sentence to keep in step with code.
5. As a seat reading the planner contract, I want it to cite the close's contract instead of naming
   the line's four fields, so that the fields cannot drift from the render.
6. As the run that restates the epic's per-act line, I want one call on both epics and a label with
   the head it was read at, so that the delta is arithmetic over two readings and not a memory.
7. As a reader of the epic body, I want the baseline's columns to be what the counter reads, so that
   the epic's delta means what it says.
8. As a reader of iteration 2's page, I want it to cite the call and the ledger rather than quote a
   set, so that nothing on it goes stale as the epic runs.
9. As the author of a recipe docstring, I want to state the calibration as a claim and cite the
   reading's home, so that a docstring never becomes a second carrier.
10. As the reviewer of a documentation change, I want a pin that fails a measurement figure in a page
    or a docstring, so that the drift is caught before a verification reads it.
11. As the verification seat, I want the live table to ask only for acts I can perform before my own
    verdict, so that "every live row executed" can be true.
12. As the verification seat, I want the stage close's evidence named on a live epic's own close, so
    that I read the runtime's delivery rather than a fixture that cannot be woken.
13. As the planner closing this iteration, I want the iteration close left to the epic's acceptance,
    so that the closing run's own evidence is the acceptance's and not a row's.
14. As the human at the gate, I want the three findings retired as three small decisions, so that the
    catalogue's next verification has nothing open to re-find.
15. As an agent reading the catalogue, I want each correction stated once, so that I obey the copy
    that exists rather than reconciling two.

## Implementation Decisions

- **The destination is the plan's.** The close's render derives the line's destination from whether
  its plan carries a write: the stage the plan started when it does, `none` when it does not. The
  closed stage keeps its meaning — the stage the close ended — so the spent-frontier line reads the
  stage that closed and `none`, and the dry run's acts line is unchanged.
- **The pin family grows two members**: a spent frontier reads `none` and a starting close names its
  stage, and a render whose destination names a stage its plan does not start fails. The pin also
  reads the close page's D2 example and compares it to the render's spent-frontier output, so the
  page and the render are one string rather than two claims.
- **The recipe's help and docstring** name the destination as the stage it started, or `none` when it
  moved nothing. They are the render's own carrier, not a second shape.
- **The planner contract cites the line.** `roles/planner.md` § The close names the call and the
  contract and stops describing the line's four fields; the guide, the shared identity and the
  glossary keep their citations and gain none.
- **The reading's one home is the epic body's per-act line.** It is written from one `just measure`
  call on the baseline epic and on this epic in the same run, labelled with the tree and the time it
  was read at, and the delta is computed from those two readings only. A baseline column the counter
  does not read is a defect; a snapshot names its head, and the epic's acceptance re-takes it.
- **Iteration 2's page is amended in place**, under the catalogue's amendment pattern: its
  calibration passage and its ledger-mirror paragraph carry the call and the ledger row and quote no
  set, and the block example renders the block's shape. Each amendment names this iteration.
- **The measurement recipe's docstring** keeps the calibration as the claim it can defend — the
  counter reproduces the baseline to the unit — and cites the ledger row as the set's home.
- **The live table's runtime's-delivery row** names the stage close alone, read on a live epic's own
  close. The iteration close is not a row: it is this epic's acceptance, and a throwaway project
  carries no stage-close wake, which the row names as a limit.
- **The measurement row** cites `just measure` on both epics and quotes no figure, so the rule and
  the table agree.
- **Unchanged:** `routes/table.json`, `routes/budgets.json`, `routes/issue.md`, `promote.js`,
  `route.js`, and the measurement's method, block and budget.

## Testing Decisions

- **A good test here reads what a reader sees**: the string a close prints, the example a page
  carries, the block a measurement renders. Nothing asserts a private helper or a page quoted back
  as authority.
- **Every guard gets its negative.** A render whose destination names a stage its plan did not start
  fails; a page whose D2 example differs from the render fails; a measurement figure in the page's
  calibration passage or in the recipe's docstring fails; a live row that names the iteration close
  fails.
- **No new seam.** The close's fixtures extend `tests/parity.test.js`, where the close's plan and
  render already live, and the prose pins extend `tests/docs.test.js`, which already reads the pages.
- **Which modules are tested:** the close's render and its refusals, the page's two amendments and
  its two live rows, and the measurement recipe's docstring. `promote` is re-read, never retested.
- **Prior art:** the close-contract pin's fixture family over the rendered answer, the second-method
  fixture over the counter, and the prose pins that read a contract's citation rather than its
  accuracy.

## Out of Scope

- The close's acts, its order, its budget and the frontier's mapping: unchanged, and re-read only.
- Iteration 2's decisions: its verdict stands, and its page loses two quoted sets and one live row
  and gains citations — no decision moves.
- A wake for a throwaway project: MIR-635's programme, named here as a limit.
- The epic's own closing run, its ledger edit and its acceptance: the closing run's business, held by
  the planner contract and the epic body.
- Any deployment: the catalogue deploys nothing, so `none` is a checked surface.

## Proposed breakdown

| stage | ticket | blocked by | behaviour it delivers |
| --- | --- | --- | --- |
| 16 | [MIR-695](https://multica.ai/miran248/issues/MIR-695) Close: the destination is the stage it moved | — | A close's line names the stage its plan started, or `none` when it started none; the render, the pin, the recipe's help and the page's D2 example carry one shape, and the planner contract cites it. |
| 16 | [MIR-696](https://multica.ai/miran248/issues/MIR-696) Docs: the page cites the reading and the row reads the stage close | — | Iteration 2's page and the measurement recipe's docstring cite `just measure` and the ledger row instead of quoting a set; the live table's runtime's-delivery row names the stage close alone. |
| 17 | [MIR-697](https://multica.ai/miran248/issues/MIR-697) Release: the close names the stage it moved | — | The catalogue this iteration changed reaches `main` as one squash from this ticket's branch, and the workspace is reconciled to the released head. |
| 18 | [MIR-698](https://multica.ai/miran248/issues/MIR-698) Verify the close names the stage it moved | — | The released catalogue's close, its reading and its live table are read live at the release's merge sha, and the verdict carries the class the epic's acceptance reads. |

## Further Notes

**Why an amendment and not a new page for iteration 2's corrections.** The close's page is a merged
decision record, and its decisions hold. What fails is a reading it quotes and a row that asks for an
act downstream of the verifying kind — neither is a decision. The catalogue's amendment pattern
already carries exactly this: an in-place correction that names the iteration that made it, as
`docs/specs/the-deterministic-row.md` did at MIR-646's gate for the pull-request body. A successor
page would leave the quoted set standing on the page the next verification reads.

**Why the reading leaves the repository entirely.** The two earlier corrections tried to keep the
numbers beside the rule, and each produced a fresh drift: a set copied into a page, then into a
docstring, then corrected in one place. A reading is true at a head and false later, and the one
place a head is named is the epic body's own line. The page keeps what a page can hold — the method,
the calibration claim, the call — and the ledger keeps the number.

**What the closing run owes.** This iteration's per-act line is already restated from one call on
both epics, at this spec run's tree (see the epic body). The epic's acceptance re-takes it and that
reading is the final line; the closing run edits the `## Iterations` row in place and adds no
comment.
