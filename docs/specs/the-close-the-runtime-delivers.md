# The close the runtime delivers

`integration: MIR-640` — the epic's branch, and it now carries the released catalogue: `main` at
`a659a1e` (MIR-646's release) was merged into it at `60bc64b`, whose tree is identical to `main`'s.
`issue: MIR-663` — the epic's stage-8 spec child, iteration 2 of MIR-640. The merge of this page's
pull request into that branch approves this record and the set at the end. The set: this child in
stage 8, two work children in stages 9 and 10, and the closing pair — the release in stage 11 and
its verification in stage 12 — every later stage published `backlog` with its planned owner.

`deployed-surface: none`. The artefact is the catalogue on `main` at the release's merge sha: the
close recipe with its contract and its pin, the measurement recipe with its method, the guide, the
planner contract and the shared identity's one citation. `none` is a checked surface, not an
exemption.

Accepted 2026-12-13. Approval is the merge of this page's pull request into `MIR-640`, which
approves the spec and the published set together. Nothing here is edited after that merge; a
changed decision is the next iteration's spec.

Amended 2026-12-13 at the third iteration's spec (MIR-694's
[page](the-close-names-the-stage-it-moved.md)): the calibration passage and the ledger-mirror
paragraph cite `just measure <epic>` and the epic body's `## Iterations` row and quote no set, the
block example renders the block's shape, and the live table's runtime's-delivery row names the stage
close alone. A reading and a row are retired; no decision moves.

## Problem Statement

Iteration 1's verdict, [MIR-647](https://multica.ai/miran248/issues/MIR-647) at `a659a1e`, found
three defects, and one of them is a defect in what a contract *can* say. All three are measured on
the released catalogue, not inferred.

**The narrative came back, because the runtime delivers a run's final answer.** The contract says a
stage close posts no comment. MIR-640's seven epic-level close runs of 2026-12-12 show what actually
happened. The five that posted a narrative themselves — `multica issue comment add` on MIR-640 —
gained no second comment (1,790 + 776 + 592 + 772 + 996 characters). The two that posted only on
their children — the stage-6 close (`01a26c80-31b0`, 23:04:30, nine bash calls, none of them a
comment, `delivered_comment_ids: []`) and the iteration close (`01a26c99-0884`, 23:31:38) — each
gained a comment byte-for-byte equal to the run's `result.output`: `01a26c81` at 1,149 characters and
`01a26c9a` at 1,211. The stage-6 run's own text says "No comment posted on MIR-640" and the comment
it denies is sitting underneath it. Seven close runs wrote **7,286 characters** onto the epic, and
the two most recent wrote them with no comment call at all. So "the run posts no comment" is a
sentence the runtime contradicts: a compliant close delivers a narrative it never chose, and a
contract that forbids a comment without naming the delivery cannot be obeyed.

**The frontier stalled, because the wake is edge-triggered.** The iteration close filed MIR-663 in
`backlog` at `2026-12-12T23:32:36Z`, one minute after MIR-647 completed at `23:31:36Z`. The
platform's sub-issue wake fires *when a child reaches a terminal position*: it fired at 23:31:36,
found no `backlog` child in the frontier at that instant, and a child filed after that edge is
invisible to it. MIR-663 then sat in `backlog` for **14 hours 41 minutes**, until `just promote
MIR-640` at `2026-12-13T14:13:23Z` moved it — a promotion a person had to start, for a start the
close already knew was owed. The contract files the child and leaves its start to a wake that has
already fired, so the close ends with the frontier in `backlog` and nothing armed to notice.

**The measurement had two methods and two signs.** The deliverer counted 1,697 tool calls and 47.1
per run; the Reviewer, using the method that reproduces MIR-624's baseline of 2,761 calls exactly,
counted **1,902** and **52.8**. Same epic, same head, and the per-act figure — which the deliverer's
own evidence called "the point" — read the sign backwards. Nothing decided which method was the
measurement: two runs read the same logs with two counting habits, and the ledger would have carried
whichever landed first.

And the live-acceptance table asked the verification for acts its own NON-GOALS forbid: `just pr`'s
create with its link read-back, and the second-open-link refusal, which only a create can stage.
Two of ten rows were unexecutable inside the ticket, so "every scenario is executed" was false by
construction and the verdict had to record a limit where the table promised a pass.

## Solution

Three facts move out of a run's judgment.

**The close's one comment is its line, and the runtime is what posts it.** What the platform does
is now a stated fact: a run that delivered no comment on the ticket that started it has its final
answer posted there. So the close stops trying to post nothing. It ends with the line `just close`
printed and nothing else, and the comment the runtime writes *is* that line — the event and the
stage it moved — never the narrative the old contract was trying to remove. The task MIR-663 asked
for is exactly this: name the delivery, then name the act that leaves nothing to deliver. The act is
the delivered comment; the close gets it without spending a call, because its answer is the line.

**The close cannot leave the frontier in `backlog`.** Filing the next iteration's spec child and
promoting it are one order, in one run: promote, edit the ledger, file the child, promote again. The
last act of an iteration close is a promotion, so the child is started by the run that filed it
rather than by an edge that has already gone by. The reason is stated once, in the close paragraph,
and the guide's live-acceptance row agrees with it instead of restating it.

**One recipe, one method, one number.** `just measure <epic>` prints the five numbers the ledger
carries by the method that reproduced MIR-624's 2,761: a tool call is a `tool_use` entry in a run's
own message log, never a command counted in prose or in a transcript. A second method fails a
fixture, and the number has one carrier.

The live table loses the two rows a verification cannot execute and names them as pinned limits, so
"every row of the table" is a promise the verification can keep.

## Destination

A close costs one call, lands one comment — the line it printed — and starts what it files before it
ends. One recipe turns a family of tickets into the five numbers the ledger carries, and a method
that is not the pinned one fails before it can publish a sign.

## Non-goals

- **MIR-635's programme** — the wake recipe, the depth rules, mixed siblings and the runtime
  selector. A `just wake` here would give the wake a second carrier, and the edge that MIR-663 pays
  for is the platform's own; this page orders around it rather than replacing it.
- **MIR-636's programme** — the retired-rule detector, the one pair shape and the release
  precondition.
- **Any new status, route row, event, label, property or template.** The close's line is a render,
  not a template: a template with one slot is a second carrier for a line nothing parses.
- **`just promote`'s mapping, `just ticket` and `just pr`.** They hold at `a659a1e`; the close cites
  the mapping and does not copy it, and no route row's order changes.
- **A ledger recipe.** The ledger edit stays one bounded `multica issue edit-description` on the epic
  body's section.
- **Any repository other than `miran248/multica-workspace`**, and any change to `main` outside this
  iteration's release. Iteration 1's merged spec and the merged ADRs keep their text: a changed
  decision is this page, not an edit of that one.

## Design

### D1 — What the runtime does with a run's final answer (A1, A2)

**The measured rule.** The platform posts a run's final answer as a comment on the ticket that
started the run whenever the run delivered no comment there. Evidence is MIR-640's seven close runs
above: five delivered a comment on the epic and gained no second one; two delivered none there and
had `result.output` posted on their behalf. A run that posts its own comment on the ticket it was
started on is therefore the run that leaves the runtime nothing to deliver.

**The close's choice.** The close does not spend that call. Its last act is the promotion, and its
final answer is the one line `just close` prints, so the comment the runtime writes is that line and
the narrative is gone at no cost. The alternative, a `multica issue comment add` of the same line,
buys the identical comment for one call and one more place for the line to be typed by hand; it stays
available to a run that has something the line does not say, which is the verdict and the finding and
is what "one comment per event" already allows.

**The contract sentence, once.** `roles/planner.md` § The close and `docs/factory.md`'s iteration
passage each make the same two statements — what the runtime does with a final answer, and that the
close's answer is the line it prints — and shared `## Handoffs` cites the close where it describes a
transition's one comment, rather than restating either. One carrier per statement, per ADR-0010.

**The pin, and why it is a fixture.** The negative cannot be read off the brief: the run cannot see
what the runtime gives the reader. So the pin reads the *rendered answer*: `scripts/close.js` exports
its render, and the fixture fails an answer that carries anything after the line and passes an answer
that is the line alone. That is the close-contract pin's negative half; its positive half — a
close naming a comment step among its calls — stays exactly as iteration 1 pinned it.

### D2 — `just close <epic>`: one call, one line (A1, A7)

```text
close <epic> [--dry-run]
```

One call reads the epic and its live children, applies the promotion the epic's frontier owes, prints
the close's one line and nothing else. Three refusals before any write: an epic that cannot be read, a
ticket that is not a container, and an answer that would need a second line.

- **The mapping is `promote.js`'s, cited.** `close.js` imports the plan `promote` already builds —
  the lowest open stage whose predecessors are terminal, the `promoted` row on each child still in
  `backlog`, the skipped pair named with the stage it waits on. A copy of that mapping inside
  `close.js` would be a second order for the frontier, which is the drift this whole epic exists to
  remove. `just promote` keeps its command and its usage; `just close` is `just promote` plus the
  line, in the same process.
- **The line.** `close: stage 8 → stage 9 · MIR-665` — the event, the stage that closed, the stage it
  started, and the child(ren) the promotion moved, comma-separated when a stage holds several. When
  the promotion moves nothing: `close: stage 12 → none · nothing to promote`. Bare keys, no workspace
  link: the catalogue is anonymous and this line is on the epic's own page.
- **Why the line is prose, and not a record.** `recordHistory` opens a record on any first line shaped
  like one — `**event** · …` — and refuses one whose event or pair the table does not hold
  (`scripts/route.js`), while `just ticket` renders a ticket through it (`scripts/ticket.js`): a close
  line in that shape ends the epic's one read as soon as the line lands. The catalogue has no `close`
  event and this page adds none (Non-goals), so the render is shaped so no parser opens it, and the
  measurement counts it with the prose, D4.
- **The budget is one line.** `routes/budgets.json` gains `close_lines: 1`, and the recipe fails
  rather than wrapping a fact onto a second line: the answer is one line because the runtime delivers
  one comment, and a line that needs two has become the narrative again.
- **`--dry-run`** prints the placement, the writes the promotion would make and the line, and writes
  nothing — the same shape `just route` and `just promote` already print.
- **The epic-level run's whole contract is that call.** A stage close is `just close <epic>` and its
  answer the printed line; `just promote` is not called beside it, because two calls that both move
  the frontier are the order this page removes.

### D3 — The iteration close files, then promotes (A7)

An iteration close is four acts in one order and no fifth:

1. `just close <epic>` — promotes the frontier, prints its line;
2. one bounded `multica issue edit-description` of the epic body's `## Iterations` row;
3. only on a `defect` verdict, `just file` the next iteration's spec child in `backlog` at the next
   stage;
4. `just close <epic>` again — which promotes that child into its stage, starts it by the `promoted`
   record's one mention, and prints the line the run ends with.

**The reason, stated once, in the close paragraph.** The platform's sub-issue wake is keyed to the
child's terminal position: it fires when the stage closes while a later stage holds `backlog` work,
and once more when every child is closed. A child filed after that edge is invisible to it, so a
close that files and stops leaves the frontier in `backlog` with nothing armed — MIR-663's 14 hours
41 minutes. The guide's `next iteration` live-acceptance row already says the child is "filed
`backlog` and promoted"; it agrees with the paragraph and restates no step of it.

**The fixture.** A close plan whose last act leaves a `backlog` child at the frontier fails. It is
the same fixture family as D2's render: the plan is the object, so the pin reads the plan's last act
and the frontier it leaves, not the prose that describes it.

**What this changes about iteration 1's contract, in one line.** The child is still published in
`backlog` — the set is final before the child closes, and `just file` still creates there — but no
close ends with it there. A `pass` verdict files nothing and the epic is accepted; a `deployment` or
`unverifiable` verdict is the host lane's or a recorded gap, exactly as the guide's verification lane
states.

### D4 — `just measure <epic>`: one method, five numbers (A4, A5)

```text
runs             n  (epic n, child n)
tool calls       n
comments         n  (records n, prose n)
prose chars      n
calls/run      n.n  (n / n logged)
```

One call over the epic and its children prints that block, bounded by `measure_lines` in
`routes/budgets.json` — five facts, one line each, no truncation. That is the block's shape and no
reading of it: five labels, one fact each, the parenthesis naming the split or the divisor the
quotient divides by.

**The method, pinned.** It is the method that reproduced MIR-624 to the unit, and each clause is a
decision because the other reading was taken and disagreed:

- **A run** is every run the platform lists on the epic and each of its children, whatever its
  status: three cancelled MIR-646 retries are runs. The epic/child split is the run's own ticket.
- **A tool call** is a `tool_use` entry in a run's own message log, inside that run's window. It is
  never a command counted in a transcript, never a `just` occurrence, never a prose total: those are
  the habits that produced 1,697 against 1,902 on one epic. A run with no message log contributes
  none and is still counted as a run.
- **A comment** is every comment on the epic and each child. It is a **record** when its first line
  is the record shape `**event** · `from` → `to`` ; everything else is **prose**, which is the
  reader's definition because the catalogue's own templates write the record line.
- **Characters** are the length of the prose comments' content; **calls per run** is the total over
  the runs the counter could read, and the block prints that count beside the quotient: this epic's
  52.8 is 1,902 over the 36 runs carrying a log, while 38 stays the run count.

**The fixture, and the second method.** A synthetic run log holds three `tool_use` entries under two
shell commands. The recipe's counter must read three; a counting function that reads commands must
fail the same fixture. That is the negative A4 asks for: the method is not a habit a run happens to
hold, because a second habit fails before a number is published.

**The calibrated numbers are cited, and never restated by this page.** The counter reproduces
MIR-624's baseline to the unit, and both readings — the baseline's and this epic's — live on the
epic body's `## Iterations` row, written by `just measure <epic>` on both epics in the closing run
and labelled with the head it was read at. This page names the call and the row and quotes no set:
the next verification re-takes the reading by the same call and reads the delta off that line
(ADR-0010: a rule has one carrier or one reader). Amended by the third iteration's spec (MIR-694).

### D5 — The live table the verification can execute (A3)

Two of iteration 1's ten live rows asked for acts the verification's NON-GOALS forbid, and the
verdict had to record them as unexecuted. The decision, per row:

| Row | Why it cannot be live | This page's form |
| --- | --- | --- |
| `the one call` — `just pr`'s create and link read-back | it opens a pull request, which the verification kind forbids, and the repository holds no other pushed branch to create from | **pinned**: the suite's create, read-back and refusals at the merged head; the verdict names the limit in one line |
| `the refusal`'s second open link | the same create is the only way to stage a second link | **pinned**: `planPr`'s refusal read at the rule level and in the suite; named as a limit |

**Why pinned rather than executed in a throwaway project.** It buys a real pull request on the one
repository, a review nobody asked for, a branch outliving the run and a resource the project does not
have — and the recipe's create is pinned at the same head by the suite that already runs offline. The
verification keeps its no-pull-request NON-GOALS, and its acceptance says "every row marked *live* is
executed; the two rows marked *pinned* are read at the suite and named as limits" instead of claiming
a pass the lane cannot earn. A live row that needs a create is not a live row.

The rest of iteration 1's table stays and is re-executed, and every row of it that this iteration
still runs is named in the live-acceptance table: the ledger's row was already there, and the
placement's, the residual's and the missing row's are added, because a row the verification must run
is a row the table names. The order still reads on real timelines and the read is still one call. The
new rows are this iteration's: the runtime's delivery, the close's line, the close's order and the
measurement. The runtime's delivery is the stage close and nothing else: the iteration close is not
a row, because it is this epic's acceptance — a row naming it would ask the verification for the run
its own verdict wakes.

### D6 — Carriers

One fact, one home, and the pins read the home:

| fact | carrier after this page | pinned by |
| --- | --- | --- |
| what the runtime does with a final answer | `roles/planner.md` § The close, and the guide's iteration passage, once each | the close-contract pin's rendering fixture |
| the close's one line | `scripts/close.js`'s render | the same fixture, prose-after-the-line failing |
| the frontier's mapping | `scripts/promote.js`, imported by `close.js` | the promotion pin that already exists |
| the iteration close's order | `roles/planner.md` § The close, once | the frontier fixture, plus `docs.test.js`'s section and the guide's row agreeing |
| the close's budget | `routes/budgets.json`'s `close_lines` | the render's refusal |
| the measurement's method | `scripts/measure.js`'s docstring and counter | the second-method fixture, and `measure_lines` |
| the five numbers | the epic body's `## Iterations` row, read from MIR-647's verdict | the verification's comparison |
| one carrier per rule | [ADR-0010](../adr/0010-a-rule-has-one-carrier-or-one-reader.md), cited, never restated | the pins above |

Prose that stays prose, and why: the guide says *what* a close run does, because a run reads it once
and the recipe prints the rest, and the planner contract names the iteration close's four acts in
order because the class that selects the third is a verdict word, not a table cell.

## No ADR amendment

No record is amended. The close's rule is a seat contract and a recipe, which is where the catalogue
keeps a procedure; ADR-0006's order is untouched because this iteration writes no transition, and
ADR-0010 is cited as the reason each statement has one home rather than restated as the argument for
this page. A record that is amended for a sentence would be the second carrier this epic removes.

## What this retires, and where

| Retired | Carrier today | Replaced by | Stage |
| --- | --- | --- | --- |
| "the run posts no comment" as the whole close contract | `roles/planner.md` § The close, `docs/factory.md`'s iteration passage | the runtime's delivery stated, and the close's answer as its one line, D1 | 9 |
| the stage close as `just promote <epic>` | the same two carriers, and the run's own habit | `just close <epic>`, one call, one line, D2 | 9 |
| the spec child filed and left for the wake | the same two carriers, the guide's `next iteration` matrix row | file then promote, in one run, D3 | 9 |
| the live `the one call` row | iteration 1's live-acceptance table | a pinned row with the limit named, D5 | 8, this page |
| the live second-open-link refusal | the same table | a pinned refusal with the limit named, D5 | 8, this page |
| two counting methods for one measurement | MIR-647's evidence (1,902) against the deliverer's (1,697) | `just measure`, D4 | 10 |

## Testing Decisions

The repository runs no CI (ADR-0047), so the offline matrix is the only place a rule is held, and the
verification child is the only place it is read live.

- **Good tests here compare behaviour a reader can see**: the line a close prints, the writes its plan
  carries, the frontier it leaves, the block a measurement prints. Never private helpers, never a page
  quoted back.
- **Every guard gets a negative**: an answer with prose after the line, a close plan whose last act
  leaves a `backlog` child at the frontier, a counter that reads shell commands instead of `tool_use`
  entries, a block one line over its budget.
- **The new seams are two fixtures and no more**: the close plan's render and the measure counter, both
  in `tests/parity.test.js`, with the close-contract pin extending `tests/contracts.test.js`.
- **Which modules are tested:** `close` (plan, render, refusals), `measure` (the counter and the
  block), `promote` (unchanged, re-read for the wrapper), and the prose pins over `roles/planner.md`,
  `docs/factory.md` and `shared/instructions.md`.
- **Prior art:** `tests/parity.test.js`'s fixture-epic promotion test and the ticket render's budget
  pin; `tests/support/`'s double.

## Live acceptance

Run on the released workspace and recorded on the verification child. The catalogue is stateless, so
the evidence belongs on the ticket, never in this repository.

| Scenario | Shape | Kind | Expected evidence |
| --- | --- | --- | --- |
| the runtime's delivery | a stage close, read on a live epic's own close (a throwaway project carries no stage-close wake: the limit) | live | the epic gains exactly one comment from that run, and it is the close's line with no prose |
| the close's line | `just close <epic> --dry-run`, then the live close | live | one line naming the event, the closed stage, the started stage and the child; nothing else |
| the order | an iteration close on a fixture epic | live | the next spec child is filed in `backlog` and promoted in the same run, and the epic's frontier holds no `backlog` child when the run ends |
| the ledger | the same iteration close | live | the `## Iterations` row is edited in place; the edit adds no comment |
| the placement | a comment-started epic run promoting a child | live | the child's record is top-level on the child; the run's own row still replies under its trigger |
| the residual | a row whose position write is refused after its record landed | live | `just audit` names the record, its timestamp and the position the ticket still holds |
| the missing row | a comment-started run that ends without applying the row it holds | live | `just audit` names the ticket, the position it still holds and the run, after the run's terminal state |
| the measurement | `just measure <epic>` on the baseline epic and on this epic | live | the block, and the epic body's `## Iterations` row the two readings write, with the head it was read at |
| the one read | `just ticket` and `just pr`'s refusals at the merged head | live | unchanged from `a659a1e`; the close's recipe and the measure recipe add none of their reads |
| the create | `just pr`'s create, link read-back and the second-open-link refusal | pinned | the suite at the merged head; the verdict names the limit, not a pass |

## Out of Scope

- **The two neighbouring epics.** MIR-635's wake, depth, mixed-sibling and runtime work and MIR-636's
  detector, pair shape and release precondition are theirs; this page orders around the platform's own
  edge and files nothing for either.
- **Any live state.** This page publishes a set. It reconciles nothing, writes no position and moves no
  ticket but the ones its own run claims.
- **Iteration 1's tickets.** Their narratives are the measurement and the evidence, not a repair
  target; nothing is edited on a merged iteration, and iteration 1's page keeps its table as the
  record of what was promised then.
- **A wake recipe, a detector, a ledger recipe, a template.** Each is a second carrier for a fact this
  page places once, and each is refused in the Non-goals and in D2, D3 and D6.

## Proposed breakdown

Iteration 2 — the close the runtime delivers. Two work children in stages 9 and 10, then the epic's
closing pair at 11 and 12. Every child is published `backlog` by this run, with `Repo:`, its `Kind:`,
its planned owner and its `## NON-GOALS`. The two work children sit in different stages because they
meet in `docs/factory.md` and in `routes/budgets.json`; the order is the file collisions, not a
dependency, and the stage barrier is the only wait. `Blocked by` is empty for every child.

| stage | ticket | owner | delivers | check |
| --- | --- | --- | --- | --- |
| 8 | MIR-663 — Spec: the close the runtime delivers | planner | this page and the published set | this pull request merged on `MIR-640` |
| 9 | MIR-665 — Close: the run's answer is its one line | implementer | `scripts/close.js`, the `close` recipe, `close_lines`, the contract sentence in `roles/planner.md`, the guide and shared, the render fixture and the frontier fixture | `just test`; `just close <epic> --dry-run`; a prose-after-the-line answer and a frontier-left-in-backlog plan both fail |
| 10 | MIR-666 — Measure: one method for one number | implementer | `scripts/measure.js`, the `measure` recipe, `measure_lines`, the method's docstring, the calibration and the second-method fixture, the guide's verification-lane citation | `just test`; the block on this epic; a counter that reads commands fails the fixture |
| 11 | MIR-667 — Release: the close the runtime delivers | release | the catalogue squashed onto `main`, the workspace reconciled | `just sync --dry-run` empty at the released head |
| 12 | MIR-668 — Verify the close the runtime delivers | general | the live set on the released catalogue, the pinned limits named, the measurement against the ledger | a verdict at `in_review` on the general seat |

### Stage 9 — the close recipe

Carriers: new `scripts/close.js` with its usage, importing `promote.js`'s plan; `justfile`'s `close`
recipe; `routes/budgets.json`'s `close_lines`; `roles/planner.md` § The close; `docs/factory.md`'s
iteration passage; `shared/instructions.md`'s one citation beside the transition rule;
`tests/parity.test.js`'s close fixtures; `tests/contracts.test.js`'s close-contract pin, whose
comment-step half is kept and whose rendering half is added.

### Stage 10 — the measure recipe

Carriers: new `scripts/measure.js` with its usage and its method docstring; `justfile`'s `measure`
recipe; `routes/budgets.json`'s `measure_lines`; `docs/factory.md`'s verification-lane passage, naming
the call and restating no layout; `tests/parity.test.js`'s counter fixture.

### Stage 11 — the release, and stage 12 — the verification

The release child carries `Kind: release` and its pull request is its own key into `main`; the
verification carries `Kind: verification`, opens no pull request, and its evidence is this page's
live table plus the measurement against the ledger's set. Both are published last, in that order.

## Further notes

Facts measured while writing this page, so the next run reads them rather than re-deriving them.

**The integration branch was brought to the released head, and that is operator state.** `MIR-640` sat
at `04b6bfd` (MIR-645's merge) while `main` had gone to `a659a1e`. Iteration 2's delivery branches
base on the integration branch, so it now carries the release: `main` merged into `MIR-640` at
`60bc64b`, whose tree is identical to `a659a1e`'s (`git diff origin/main..HEAD` empty) and `just test`
green at 281 pass there. This page's pull request bases on the merged branch, so its diff is the page
and nothing else.

**The close-run evidence, tabulated.** MIR-640's seven epic-level runs of 2026-12-12, in order: stage-1
close `01a26c14-b715` (21:07:06) posted its own 1,790-character comment; stage 2 `01a26c28-58f9`
(776); stage 3 `01a26c31-0b8a` (592); stage 4 `01a26c3d-4b2c` (772); stage 5 `01a26c49-9205` (996);
stage 6 `01a26c80-31b0` (no comment call, `01a26c81` = its `result.output`, 1,149); iteration close
`01a26c99-0884` (no comment call, `01a26c9a` = its `result.output`, 1,211). Seven runs, 7,286
characters, and the two most recent are the ones that obeyed.

**The stall, measured.** MIR-663 created `2026-12-12T23:32:36Z`; MIR-647 completed
`2026-12-12T23:31:36Z`; MIR-663 promoted `2026-12-13T14:13:23Z` — 14 hours 41 minutes in `backlog`
after an iteration close that had already decided to file it.

**The numbers are one call's, and their home is the ledger row.** The counter is the one that
reproduced MIR-624's baseline to the unit — a `tool_use` entry in a run's own message log, never a
command counted in a transcript — and the per-act delta the epic body's `## Iterations` row carries
is arithmetic over two `just measure <epic>` readings taken in the run that writes the line, the
baseline epic's and this epic's, labelled with the head they were read at. This paragraph keeps the
method's claim and cites the call and the row, and quotes neither reading. Amended by the third
iteration's spec (MIR-694).

**`just promote`'s frontier is unchanged.** It reads the lowest open stage holding a `delivery` child
and names every open pair child outside the frontier with the work stage it waits on; `just close`
adds the render and no promotion rule, so a second close of the same frontier still writes nothing and
prints its `nothing to promote` line.

**The one sentence a reviewer may look for twice.** The close's contract names the runtime's delivery
because the alternative — a contract that forbids a comment without saying what the platform will
write anyway — is unenforceable, which is precisely what MIR-647 found on `a659a1e`.
