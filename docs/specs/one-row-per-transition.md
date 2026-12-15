# One row per transition, and `todo` kept as a route out

`integration: MIR-836` — the epic's branch, cut from `main` at `161acbb` (MIR-807's release
squash, the head the kickoff read). `issue: MIR-837` — the epic's stage-1 spec child, iteration 1 of
MIR-836. The merge of this page's pull request into that branch approves this record and the set at
the end. The set: this child in stage 1, four delivery children in stages 2 to 4 (MIR-838 in stage 2,
MIR-839 and MIR-840 in stage 3, MIR-841 in stage 4), and the closing pair — candidate verification in
stage 5 (MIR-842) and the release highest and last in stage 6 (MIR-843) — every later stage
published `backlog` with its planned owner.

`deployed-surface: none`. The artefact is the catalogue on `main` at the release's merge sha: the
route table, its recipes and their refusals, the kickoff and guard recipes, and the briefs, guide,
glossary and pins that state them.

Accepted 2026-12-15. Approval is the merge of this page's pull request into `MIR-836`, which approves
the spec and the published set together. Nothing here is edited after that merge; a changed decision is
the next iteration's spec.

## Problem Statement

One transition is up to four writes across two rows, and nothing pins that a ticket is written once
per run. The route table's `promoted` row lands a ticket in `todo` and leaves the owner to `claimed`;
the kickoff applied both rows to MIR-830 in one run. `promoted`'s record mention queued the spec run
while the ticket was still `todo`, `claimed` moved it to `in_progress` before that queued run
started, and the platform pinned the run to the stale `todo` position and forbade status writes in
it. The ticket sat in `in_progress` with no handoff record and the Planner applied `delivered` by
hand.

The same shape misfired three more ways in one day. A container's `promoted` record mention
dispatched a Planner run at a container that only reads state, so the kickoff produced a duplicate
run beside the spec child's. The terminal-run guard was a prose instruction; its `mode once` rule
spent its one firing posting a prose comment that the condition was not met instead of writing
nothing. And a status change could land before its own comment: MIR-831's `merged` record moved the
ticket to `done` at 13:33:08Z, waking the stage close, and the Reviewer's merge comment landed
twenty seconds later — so the woken work read a ticket whose comment did not exist yet.

The causes are all one kind: a rule that lived in a run's memory instead of in data or a recipe.
`todo` is a stop that exists for seconds and nothing consumes; `promoted` and `claimed` are one
meaning split over two rows; the guard's condition is a paragraph a seat interprets; the kickoff is
still ~10 hand-called steps; and the comment-before-status order is a convention a run can forget.

## Solution

Six moves, each a data change or a recipe the table already implies.

- **`promoted` lands `in_progress` in one mention-started row, and no row lands `todo`.** A frontier
  promotion moves a leaf from `backlog` to `in_progress` on its planned owner and the record's one
  mention starts the run; the board already holds the new position before the run is queued. `todo`
  stays declared with a `todo → in_progress` route out (`claimed`, mention-started, role `owner`), so
  a ticket a person sets to `todo` is recovered by one call and is never stranded. `claimed` is no
  longer part of any normal flow; the kickoff applies only `promoted`, once per ticket.
- **A container starts quietly.** `promoted`'s dispatch is read by the ticket's kind: a leaf (a body
  with a `Kind:` line) carries one mention of its planned owner; a container (no `Kind:` line)
  carries no mention and is dispatched by nothing. The container holds `in_progress` on the Planner
  from the kickoff's own run; later runs are the platform's sub-issue wake, the heartbeat and the
  park release, never a promotion mention.
- **One row per ticket per run, and one order that never races the binding.** A plan applies one row
  to one ticket; `just route`, `just promote`, `just close` and the parity fixture refuse a plan
  that applies two rows to one ticket or writes a status after a mention has queued a run. The
  starter is always the row's last write.
- **Every transition's comments land before the position write that starts the work it describes.**
  The run's handoff prose is part of the row's plan: `just route` takes the prose and writes it
  first, then the record and its note, then the position on a position-started row (`pass-nopr`,
  `merged`, `accepted`, `abandoned`). On a mention row the record is the starter and the platform
  binds the queued run to the position it was created at (MIR-830), so the record is the one last
  write and the prose precedes the position; that is the named exception, not a second convention.
- **The guard is a recipe, not a paragraph.** `just guard <ticket>` reads the platform's run record
  for the ticket's latest comment-started run and, only when that run ended without a record, emits
  the table's `stuck` row naming the run and its stop reason. When the condition is unmet it writes
  nothing and posts nothing. The declared wake instruction is the recipe call.
- **The kickoff's mechanical acts are one recipe.** `just kickoff <epic>` applies the answered
  labels, records the one `human` seat readback, opens the iteration ledger, applies one `promoted`
  row per ticket (container quiet, spec child mentioned) and reconciles the wakes — idempotently.
  What stays the Planner's judgement is the placement, the human's one answer, the epic prose and
  the spec.

No new status, event, label, property or wake purpose is added; the seven positions, twelve events
and five declared wakes stand. Every carrier that restates a row, an order or a ceremony step cites
`routes/table.json`, `just route`, `just promote`, `just close`, `just guard` or `just kickoff`
instead.

## Non-goals

- **No platform workflow-handler routing.** ADR-0057's refusal stands: no step carries a handler, a
  `next`, a `back` or `route_by_instructions`, and no row moves to the platform step vocabulary.
- **No new status and no deletion of `todo` or its route out.** The seven positions, the workflow's
  seven steps and the `claimed` row survive; deleting `todo` would strand a ticket someone sets
  there.
- **No message-surface rewrite.** MIR-829 owns the templates, record shape, readback and evidence
  templates; this spec cites them and changes no template bytes.
- **No repository other than `miran248/multica-workspace`** and no change to the human gate, the
  labels' meaning or `main`'s protection.
- **No migration and no second edit to live positions.** No workspace object is renamed, mapped or
  retired; tickets in flight (MIR-829's set) keep their positions and take the new rows forward.
- **No change to the closing pair's contract.** Candidate verification on the integration head before
  the release merges, the tree identity and the Planner's release readback are read as released by
  `candidate-verification-and-release-readback.md`, not re-decided.

## Design

**The seam is the row plan, and it already exists.** Every fact this page changes is read at one of
two places: the plan `planRoute` computes from `routes/table.json` — the data both `just route` and
`just promote` consume, and `just close` imports — and the recipes at `scripts/` a run calls, each
with its pin in the test suite. The table gains one closed predicate (a row's dispatch keyed by
ticket kind: `container` or `ticket`), the plan gains two refusals and one buffered comment write,
and two recipes — `just guard` and `just kickoff` — wrap plans the repository already computes
instead of adding a layer. `just guard` reuses `audit`'s missing-record read and `route`'s plan;
`just kickoff` reuses `route`'s plan and `wake`'s plan. No new runtime, no new store, no second
mapping of a row and no second condition reader.

**The deletion test.** Delete the kind-keyed dispatch and a container's promotion starts a Planner
run again, failing the per-kind parity fixture. Delete the one-row guard and a two-row plan for one
ticket passes, and the kickoff race can be written again. Delete the buffered prose write and a
position-started row moves the status before the Reviewer's merge comment, which the order fixture
fails. Delete `just guard`'s recipe and the wake instruction is a paragraph again, which the wake
pin fails. Delete `just kickoff` and the ~10 hand calls return, which the call measurement reads.

**The existing pattern each piece follows.** The repair follows the deterministic row's own:
the starter is the last write, a plan is offline and `--dry-run` prints it, a refusal names the input
that breaks without it. `just guard` follows `just audit`'s read-only missing-record classification
turned into the one write it authorizes, the way `just wake` already wraps `planRoute`. `just
kickoff` follows `just epic`'s idempotent door and `just wake`'s plan/apply/no-op rerun. The
kind-keyed dispatch follows the table's existing closed-set schema and `childKind`'s one reader.

**What is deliberately not built.** No third dispatch vocabulary and no new event; no handler or
instruction on any workflow step; no template rewrite; no ledger recipe; no migration ledger entry;
no re-verification of the closing pair; no new wake purpose and no second rule for one purpose.

## Traps

- "`just route` needs a status last; it needs the starter last" — a mention row's record stamps the
  queued run's board, so the comment does not precede the board but the record is the last write.
- "It's clean: run `promote`, then `claimed`" — a second row in the same run is the MIR-830 freeze;
  the table's `promoted` lands `in_progress` and one ticket takes one row per run.
- "Only the guard fires when unmet" — a spent `mode once` rule that posts prose is a wasted run and
  a fake comment; the unmet path is silent, and the recipe is the whole condition.

## User Stories

1. As the Planner, I want `promoted` to move a ticket straight from `backlog` to `in_progress`, so
   that a frontier promotion is one row and never a `todo` stop.
2. As the Planner, I want the promotion's record mention to start the run after the position is
   written, so that the run's board snapshot is never stale.
3. As a Planner, I want a ticket a person sets to `todo` recovered by one declared row, so that
   the status stays declared and nothing is stranded.
4. As a Planner, I want no route to land a ticket in `todo`, so that the only tickets there are the
   ones a person put there.
5. As the Reviewer of the table, I want the fixture to assert no row's target is `todo`, so that a
   later row cannot reintroduce the stop.
6. As the operator, I want `todo` to keep its built-in workflow step with no handler, so that a
   ticket placed there is still a valid position and no step routes it.
7. As the operator, I want `just audit` to name any open ticket sitting in `todo` with the row out,
   so that the recovery is visible rather than silent.
8. As the operator, I want a container's `promoted` row to carry no mention, so that the kickoff
   stops dispatching a duplicate Planner run at a container.
9. As the Planner, I want the row to tell a container from a leaf by the body's `Kind:` line, so
   that the distinction has one reader and no second label.
10. As the Planner, I want the container to hold `in_progress` from the kickoff's own run, so that
    it starts quietly and is woken only by the sub-issue wake, the heartbeat or the park release.
11. As the Planner, I want `just promote` and `just close` to apply the same kind-keyed dispatch, so
    that promotion and stage close cannot disagree about a container.
12. As the operator, I want a plan that applies two rows to one ticket refused, so that a kickoff
    cannot repeat the MIR-830 freeze.
13. As the operator, I want a plan that writes a status after a mention has queued a run refused, so
    that the platform's binding is never raced.
14. As the operator, I want a run that already wrote a record on a ticket refused a second row, so
    that one row per ticket per run is enforced from the platform's own record.
15. As a run, I want `just route` to accept my handoff prose and write it before the record and the
    position, so that work woken by the position reads my comment.
16. As the Reviewer, I want my merge comment to land before the `merged` row moves the ticket to
    `done`, so that the stage close wakes to a ticket that already says what merged.
17. As the implementer, I want the same order for `pass-nopr`, `accepted` and `abandoned`, so that
    every position-started wake reads a ticket with its record and prose already on it.
18. As a reader, I want the mention row's record to remain the last write, so that the queued run is
    bound to the position the row already wrote.
19. As a run, I want proposed prose carrying a mention refused, so that a handoff comment cannot
    queue a run nobody routed.
20. As the Planner, I want the fixture to fail a plan that moves a position before its prose
    comment, so that the comment-before-status order is a test and not a habit.
21. As the Planner, I want `just guard <ticket>` to be the guard's whole condition, so that its one
    instruction is a recipe call and not a paragraph.
22. As the Planner, I want the guard to write nothing and post nothing when the condition is unmet,
    so that a spent firing costs no run and no comment.
23. As the Planner, I want the guard to emit the table's `stuck` row when a comment-started run
    ended without a record, so that the Planner is handed a hold with the run named.
24. As the Planner, I want the guard's note to name the run id and its abnormal stop reason within
    the note budget, so that a `failed` run and a silent `completed` run are distinguishable.
25. As the Planner, I want the guard to heal on a `stuck` record naming the run, so that a re-armed
    guard writes nothing.
26. As the operator, I want the declared guard instruction to cite `just guard <ticket>`, so that
    the wake shape and the condition have one carrier each.
27. As the Planner, I want `just kickoff <epic>` to apply the answered labels, record the one human
    readback, open the ledger, apply one `promoted` row per ticket and reconcile the wakes, so that
    the kickoff is one call instead of ten.
28. As the human, I want the kickoff recipe to take the labels I chose as input and never choose
    them, so that the one answer stays a human act.
29. As the Planner, I want a kickoff rerun to write nothing, so that the recipe is idempotent like
    `just epic` and `just wake`.
30. As the Planner, I want the kickoff recipe to apply `promoted` through the route plan, so that
    the container is quiet and the spec child is started by the same row the table states.
31. As the Planner, I want the epic prose, the placement and the slicing to stay mine, so that the
    recipe owns mechanical acts and not judgement.
32. As a reader, I want the guide, glossary, briefs and skills to cite the table and the recipes, so
    that no page restates a row, an order or a ceremony step.
33. As the operator, I want the retired prose recorded as retired terms, so that `just audit` names
    any live carrier that re-adds it.
34. As a test maintainer, I want bounded prose pins with mutations, so that each rule fails when its
    carrier loses it and a reword does not.
35. As the verification seat, I want fixtures for the table, the per-kind dispatch, the one-row
    refusal, the order, the guard and the kickoff, so that each guard has a negative.
36. As the verification seat, I want to exercise `just kickoff` and `just guard` on throwaway
    platform objects, so that the recipes are read on the platform and not only offline.
37. As the operator, I want `just measure` to show fewer calls on a comparable kickoff and close, so
    that the automation's claim is a number.
38. As the release seat, I want the closing pair to carry this iteration as released — candidate
    verification on the integration head before the release merges, acceptance on the release
    readback — so that the change lands by the existing rule.
39. As an operator of a live ticket in flight, I want no second edit to its position, so that MIR-829's
    set keeps running and takes the new rows forward.
40. As a future reader, I want the ten open questions of MIR-836 answered in one table, so that the
    next iteration reads the decisions and not the thread.

## Implementation Decisions

### D1 — The table: `promoted` lands `in_progress` in one row; `todo` keeps a row out; no row lands `todo` (items 1, 8)

`routes/table.json` keeps its seven positions, twelve events and ten role keys. Two rows change and one
gains a selector:

- `(backlog, promoted) → (in_progress, owner)`, dispatch keyed by ticket kind (D3). For a leaf the row
  is one mention-started transition: position `in_progress --no-start`, role (same seat omitted — the
  planned owner already holds the ticket), property absent, then the record whose one mention of the
  planned owner starts the run. For a container the row writes the same position and role with no
  mention and starts nothing.
- `(todo, claimed) → (in_progress, owner)` survives with dispatch `mention` (was `none`): the recovery
  row out of `todo`. Its record mentions the live owner, which starts that owner's run from a ticket
  no promotion started; the position write precedes the record so the run reads `in_progress`. It is
  the only route out of `todo` besides triage `stuck` and `abandoned`.
- Every other row is unchanged, including `delivered`, `pass`, `pass-nopr`, `merged`, `fail`,
  `changes`, `stuck`, `cleared`, `accepted` and `abandoned`. No row carries `todo` as its `to`: the
  schema and the parity fixture assert `to: todo` is absent and that `todo` appears only as a `from`.

The kickoff applies `promoted` once per ticket — the container and its stage-1 spec child — and never
`claimed`. `claimed`'s name stays because the event vocabulary is closed at twelve.

### D2 — The workflow's `todo` step (item 2)

`templates/workflows/factory.json` is unchanged: seven built-in positions, every step `handler: none`,
no `next`, no `back`, no `instructions`. The built-in `todo` step stands for a declared,
recovery-only position:

- A ticket a person (or the platform's default) sets to `todo` stays valid at that position; no step
  handler, `route_by_instructions` reference or `{{status:<key>}}` reference is added (ADR-0057's
  per-row refusal stands).
- Nothing in the Factory routes a ticket into `todo`: a promotion lands `in_progress`, and the table
  has no `todo` target. The exits from `todo` are the table's rows — `claimed` (the recovery, one
  call), and triage's `stuck`/`abandoned` — and the guide names `claimed` as the one recovery call.
- `just audit` prints one line for any open ticket whose live position is `todo`, naming the row out
  (`claimed`), whether or not the ticket carries rules; it writes nothing and starts nothing. A
  container found in `todo` gets the same line, and its recovery is the same row.
- The parity fixture pins both halves: the workflow's `todo` step is `handler: none` with no
  routing fields, and the table has no row whose `to` is `todo`.

### D3 — Containers start quietly (item 3)

The `promoted` row's `dispatch` is a closed, kind-keyed value: `{ "container": "none", "ticket":
"mention" }` (the schema accepts a string or the two-key map whose keys are exactly `container` and
`ticket`). The kind is the existing reader: a body with a `Kind:` line is a leaf of that kind; a body
with no `Kind:` line is a container. No new label, property or field carries the distinction.

`planRoute` resolves the dispatch from the row and the ticket's kind before it plans any write:

- A leaf `promoted` row carries exactly one mention of the resolved seat (`owner`, the planned owner)
  and the record is the starter and last write.
- A container `promoted` row carries no mention anywhere; its starter is null (the resolved `owner` is
  the seat already holding the container), so no write is bare and nothing dispatches. The record is
  top-level on the container (or under an explicit `--parent`), with its one line and optional note.

`just promote` and `just close` reuse the same plan, so a container child promoted in its parent's
frontier is quiet in both. What starts a container after its kickoff: the kickoff run itself (the
container is already `in_progress` on the Planner when that run ends), then the platform's sub-issue
wake when a child stage closes or all children close, the container's daily heartbeat floor, and the
park release on a container that files child epics. The duplicate Planner run MIR-836 observed on its
kickoff is the mention this row no longer carries.

### D4 — One row per ticket per run, and a status write is never behind a mention (item 4)

One plan applies one row to one ticket, and the starter is always the plan's last write.

- **Within a plan.** `planRoute` refuses a plan whose writes contain a status write after a comment
  carrying a mention (a comment mention has already queued a run, and a status write behind it is the
  race MIR-830 measured). The only plan that would do that is one that applies a second row to the
  same ticket; planning a row cannot produce it, and the refusal makes the property checkable.
- **Within a plan set.** `planPromotion` (and `just close`, which imports it) refuses a plan set that
  holds two plans for one ticket id before any write, and refuses a child whose ticket this run has
  already routed.
- **Within a run.** The executing run is named by the daemon's task id and its platform run record
  (`issue runs`: started_at, completed_at). A ticket whose timeline already carries a record created
  inside that run's window is a ticket this run already routed; a second row from the same run is
  refused before its first write, naming the record it read. This is the kickoff defect closed at
  the recipe: the kickoff now applies one `promoted` row per ticket, and a run that tries a second
  row is refused. With `promoted` landing `in_progress`, a second `claimed` is not a row from
  `in_progress` either, so the table refuses the pair first.
- **The fixture** (`tests/parity.test.js`) builds a two-row plan for one ticket and a plan with a
  status write after a mention comment and asserts both are refused; it feeds a run whose window
  already holds a record and asserts the second row is refused before the write; and it runs
  `just promote`/`just close` on a fixture whose one child appears twice and asserts no call leaves
  the machine.

### D5 — The guard is a recipe: `just guard <ticket>` (item 5)

A new recipe `just guard <ticket> [--dry-run]` carries the terminal-run guard's whole condition,
reusing `audit`'s missing-record classification (`missingRow`) and the wake plan's `planGuard`/`planRoute`
machinery — one condition reader, never a second.

- **Reads.** The ticket (`issue get`), its timeline, its run list (`issue runs`) and the platform's
  record of the ticket's latest comment-started run (`status`, `error`, `failure_reason`), plus the
  workspace roster for the resolved Planner seat and the ticket's live position for the row.
- **Unmet condition.** Closed ticket, no comment-started run, a run still in flight, a record inside
  the run's window, or a healed `stuck` record whose note names that run: the recipe prints nothing,
  writes nothing and posts nothing; it exits 0. There is no fallback prose path.
- **Met condition.** The latest comment-started run is terminal and wrote no record inside its
  window: the recipe plans the table's `stuck` row from the ticket's live position, `--hold
  needs-info`, with the note `run <id> ended <status> (<stop reason>) with no record` — the reason
  read from the run record, sanitized against the line's own tokens and bounded to the note budget,
  keeping the run id whole so the healed-record check can match it, and no reason text when the run
  is a silent `completed`. Placement is top-level on the ticket unless the recipe runs in a
  comment-started run on that ticket (then under its trigger). `--dry-run` prints the plan and
  writes nothing; without it the recipe applies the plan exactly as `just route` does (record, role,
  property, position suppressed). It writes no other row and is never a router.
- **The wake instruction.** `templates/declared.json`'s terminal-run guard instruction becomes the
  recipe call: run `just guard <ticket>`; it writes nothing and posts nothing when the condition is
  unmet, writes no row but `stuck` and is never a router. The condition lives in the recipe once;
  the instruction names the recipe. `just wake` still arms one spent guard per non-container child
  and re-enables a spent one in place; `just audit`'s missing-record read and the recipe share the
  one classifier. `tests/wake.test.js` pins the instruction to the recipe name and the recipe's
  unmet/met behavior, with the abnormal-stop and silent-completed fixtures.

### D6 — The kickoff ceremony's automation boundary: `just kickoff <epic>` (item 6)

The kickoff's ten-ish steps split on one line: every act whose inputs are live reads is the recipe's;
every judgement is the Planner's.

`just kickoff <epic> --label <name>... [--dry-run]` — a new recipe beside `just epic`, reusing
`planRoute`/`applyPlan` and `planWake` rather than a second mapping — performs, in order:

1. reads the epic, its live children, the declared label catalogue and the workspace members;
2. applies exactly the answered labels (refuses a label outside the catalogue; adds only what is
   missing, so a rerun with the same set writes nothing);
3. records the one `human` seat readback as one top-level comment on the epic, rendered from the
   workspace approval owner, only when no readback comment exists (the readback template is
   MIR-829's message surface — cited, not restated);
4. opens the epic body's `## Iterations` ledger row for iteration 1 from the live children
   (the stage-1 spec child and its pending verdict), one bounded `edit-description`, idempotent on a
   rerun;
5. applies `promoted` to the container and to its stage-1 spec child — two distinct tickets, one row
   each, in the same run, through the route plan (the container quiet, the spec child mentioned by
   its planned owner); it never applies `claimed`;
6. runs the wake reconciliation (`just wake <epic>`'s plan) for the container's rules and the
   children's guards;
7. writes nothing on a rerun; `--dry-run` prints the plan and writes nothing.

What stays the Planner's: the placement (root, iteration, child epic, drill), the human's one answer
(which labels — the recipe takes them as input and never chooses them), the epic body's prose
(destination, constraints, decisions, out of scope), the spec and its breakdown, and the slicing.
`just epic` remains the one creator; `just kickoff` never creates a container. The carriers cite the
recipe for the mechanical acts and keep the human's question with the Planner and `skills/epic`.

### D7 — Comment before status: how the order is carried (item 9)

The rule is one sentence: **the starter is always the row's last write, and every comment the
transition carries lands before a position write that starts work.**

- `just route` (and `just guard`) accepts the run's own handoff prose as an input (a prose file,
  `--prose-file`), refusing a file that carries a mention (a mention in prose would queue a run
  nobody routed). The plan's write list carries the prose comment first, then the row's own writes:
  - **position-started (`none`) rows** — `pass-nopr`, `merged`, `accepted`, `abandoned`: prose →
    record (line + optional note) → role (`--unassign` bare for `none`) → property (if any) →
    position, bare, last. The platform's sub-issue wake or direct wake therefore fires on a ticket
    that already carries the run's prose, the record and the note. A `none` row whose resolved seat
    is the seat already holding the ticket keeps its position suppressed and starts nothing, because
    the run applying it is already live.
  - **mention-started rows** — `promoted` (leaf), `claimed`, `delivered`, `pass`, `fail`, `changes`,
    `stuck`, `cleared`: prose (if any) → position `--no-start` → role (`--no-start`, omitted when
    the same seat) → property (if any) → record, whose one mention is the starter and the last write.
    The record cannot precede the position: the platform binds the queued comment run to the board
    the comment saw (MIR-830), so the position must already be written. **This is the one named
    exception to "the record precedes the position"**; the prose still precedes the position on
    every row.
- A run that posts prose outside `just route` (for example a review verdict) writes it before it
  applies the row; the carriers state the order and the recipe's prose input is the supported path
  for prose that belongs to the transition (the Reviewer's merge comment before `merged`, the
  implementer's handoff before `delivered`).
- The fixture builds, over every row of the table, a plan with prose and a record and asserts the
  position write is the last write and follows every comment on a position-started row, that prose
  precedes the position on every row, that a mention row's record is last after its position, that a
  prose file carrying a mention is refused, that a plan moving a position before its prose comment is
  refused, and that a status write after a comment carrying a mention is refused. This closes A9's
  fixture with the one platform-evidenced exception named.

### D8 — No second edit to live positions (item 8)

The change is forward-only and needs the table and recipes alone. No workspace object is renamed,
mapped or retired, so no `migrations/changelog.jsonl` entry is written; `just sync` converges with no
delta. Live tickets keep their positions and take the new rows when their next event fires; MIR-829's
in-flight set is untouched. A ticket at `todo` is recovered by the declared `claimed` row, not by a
hand edit; `just audit` names it with the row out. The iteration's ledger records the rule and the
one recovery row, and the release notes carry the change.

### D9 — Carriers and pins (item 7)

Every prose sentence that restates a row, an order or a kickoff/guard step is replaced by a citation
of the table or the recipe, or deleted when the recipe's own docstring is the rule's one home:

| Carrier | What moves |
| --- | --- |
| `docs/factory.md` | route-table section cites the table and the kind-keyed dispatch; the `todo` paragraph states the recovery-only position and `claimed`; the kickoff section cites `just kickoff` (labels, readback, ledger, one row per ticket, wake); the guard/planner paragraph cites `just guard`; comment-before-status cites the recipe order; the closing-pair sections cite the released spec |
| `GLOSSARY.md` | **backlog**, **todo**, **event**, **dispatch** / **starter**, **handoff**, **planned owner**, **kickoff**, **terminal-run guard** entries cite the table and recipes; `todo` is the recovery-only position |
| `shared/instructions.md` | `## Delivery` cites `routes/table.json`, `just route`, one row per ticket per run and the prose-before-position order; `## Handoffs` cites `just guard` and `just kickoff` |
| `roles/planner.md` | kickoff bullets cite `just kickoff` (one `promoted` row per ticket, container quiet, no `claimed`); promotion and close cite the kind-keyed row; guard paragraph cites `just guard`; `todo` recovery cites `claimed` |
| `roles/implementer.md`, `roles/reviewer.md`, `roles/general.md`, `roles/release.md` | cite the row and the prose-before-row order; the Reviewer's merge comment precedes `merged`; no row or order restated |
| `skills/epic/SKILL.md`, `skills/to-tickets/SKILL.md`, `skills/code-review/SKILL.md`, `skills/pr/SKILL.md` | kickoff cites `just kickoff`; promotion lands `in_progress` and never `todo`; the Reviewer's merge comment precedes the `merged` row; no second copy of a row |
| `templates/declared.json` | the guard instruction is the `just guard <ticket>` recipe call; `retired` terms name the retired prose and instruction ("`promoted` moves a ticket to `todo`", "`claimed` moves `todo` to `in_progress`", "apply `stuck` … otherwise write nothing and post nothing", a container's promotion mention) with this spec as their replacement, so `just audit` prints a line for any live carrier that re-adds one |
| `templates/workflows/factory.json` | unchanged: seven positions, every step `handler: none`; the guide's prose states the recovery position |

Pins: `tests/parity.test.js` holds the table rows, the kind-keyed dispatch, no `to: todo`, the
one-row/one-ticket refusals, the prose/record/position order and the guard plan; `tests/wake.test.js`
holds the guard recipe and the declared instruction; `tests/contracts.test.js`,
`tests/factory-workflow.test.js`, `tests/docs.test.js` and `tests/skills.test.js` hold the amended
prose with bounded phrases and a mutation per pin; the audit fixtures hold the `todo` line and the
retired-term scan. `just validate`, `just test` and `just audit` are the checks.

### D10 — The closing pair's scope (item 10)

The closing pair's contract is read as released by
`candidate-verification-and-release-readback.md` and is not re-decided: the candidate verification
child (stage 5, lower of the two highest, `Kind: verification`, empty budget, `general` seat) reads
the container's integration branch head as a tree before the release merges; the release child
(stage 6, highest and last, `Kind: release`, `release` seat) composes from the verified candidate
head and merges only the verified tree into `main`; the Planner's acceptance run records the release
readback and rests acceptance on it.

This iteration's verification evidence carries: `just validate` and `just test` at the integration
head; the new fixture results (table, kind-keyed dispatch, one-row/one-run refusals, prose/record/
position order, guard recipe, kickoff recipe, audit lines); a throwaway-platform walk on a throwaway
project bound to Factory (`just epic`, `just kickoff`, rerun writes nothing; `just guard` unmet is
silent and a terminal comment-started run with no record emits `stuck` naming the run and its stop
reason); and the `just measure <epic>` block against the comparable kickoff/close baseline. No host
install is needed: the surface is `deployed-surface: none`, verified on the candidate tree. The
verification records the candidate head and tree as one fixed line and its verdict; the release
carries the included children and the non-goals union; the Planner's release readback proves the
merged tree equals the verified candidate tree and the catalogue sync converges at the merged head.

### D11 — The measurement (item 7, A7)

The verification evidence records `just measure <epic>`'s block for this epic and the comparable
baseline the kickoff and close are read against (the epic whose kickoff and close the recipes
replace), showing fewer calls and runs on the comparable kickoff and close. `just measure` is the one
method; the baseline is a recorded reading, not a second method, and the numbers stay on the ticket
and the ledger, never in this page.

## Testing Decisions

- **Behavior at the seam, not internals.** The fixtures call `planRoute`, `planPromotion`, `applyPlan`,
  the guard and kickoff plans, and the recipes' `--dry-run` outputs; assertions read the write list,
  the rendered record and the refusal message, not private helpers.
- **Table-driven over every row and every kind.** The parity matrix plans each row of
  `routes/table.json` for a container and for a leaf and asserts: one mention on `mention` rows and
  none on `none` rows; the starter last; prose before the position on every row; the record before
  the position on position-started rows and the position before the record on mention rows; no row
  targets `todo`; `promoted` targets `in_progress`; the container's `promoted` has no mention and no
  starter.
- **Refusals have negatives.** A two-row plan for one ticket, a status write after a mention, a run
  that already routed the ticket, a prose file with a mention, a kickoff label outside the catalogue,
  and a promotion that would land `todo` each fail with the named input.
- **Guard fixtures.** Unmet cases (closed, in flight, a record in the window, a healed `stuck` naming
  the run) write nothing and post nothing; met cases (silent `completed`, abnormal `failed` with
  error/failure_reason, colliding reason tokens, over-budget reason) emit one `stuck` row with the
  run and stop reason; the wake instruction equals the recipe call.
- **Kickoff fixtures.** The offline plan applies the labels, the one readback comment, the ledger
  row, one `promoted` row per ticket and the wake plan; a rerun writes nothing; a label outside the
  catalogue refuses before any write; the container row carries no mention and the spec child's row
  carries one.
- **Audit fixtures.** An open ticket at `todo` prints one line naming `claimed`; a container in
  `todo` prints the same; a live carrier re-adding a retired term prints one line; the declared
  guard instruction is the recipe call.
- **Prose pins with mutations.** Each amended carrier's rule is one bounded phrase in its section and
  a mutated carrier that loses it fails; exact quotes stay only for headings, record lines, parsed
  fields and commands (the existing pattern in `tests/support/pins.js`).
- **Live-platform evidence on throwaway objects** in candidate verification, as D10 names; no
  production object and no host pin is touched.
- **Prior art:** the existing table-driven write-order pin and the release/candidate fixtures in
  `tests/parity.test.js`, `tests/wake.test.js`'s guard fixtures and `tests/factory-workflow.test.js`'s
  kickoff pins are the shapes this iteration extends rather than replaces.

## Out of Scope

The message-surface templates and readback/evidence formats (MIR-829's), the closing pair's contract
and release readback (released), the platform's workflow-handler routing (ADR-0057), a new status or
label, a ledger recipe, a migrations entry, any second edit to live positions, and any repository
other than `miran248/multica-workspace`.

## Proposed breakdown

| Stage | Ticket | Blocked by | What it delivers |
| --- | --- | --- | --- |
| 2 | [MIR-838](https://multica.ai/miran248/issues/MIR-838) — The row: `promoted` lands `in_progress`, containers start quietly, one row per ticket per run | | Table and schema change (`promoted` → `in_progress`, kind-keyed dispatch, `claimed` recovery row, no `to: todo`), plan/order refusals across route/promote/close, and the table-driven parity/route fixtures (A1, A3, A4, A9 fixture). |
| 3 | [MIR-839](https://multica.ai/miran248/issues/MIR-839) — The guard recipe: `just guard <ticket>` | | The new recipe over the shared missing-record classifier, its unmet/met behavior and `--dry-run`, the declared guard instruction pointing at it, and the wake/guard fixtures (A5). |
| 3 | [MIR-840](https://multica.ai/miran248/issues/MIR-840) — The kickoff recipe: `just kickoff <epic>` | | The new idempotent recipe for labels, the one human readback, the ledger row, one `promoted` row per ticket and the wake plan, reusing the route and wake plans, with its fixtures (A6). |
| 4 | [MIR-841](https://multica.ai/miran248/issues/MIR-841) — Carriers and pins: cite the table and recipes, audit the drift | | The guide, glossary, briefs and skills cite the table and recipes; the `todo` audit line and the retired-term rows land; the bounded prose pins and audit fixtures hold the contract (A2, A7). |
| 5 | [MIR-842](https://multica.ai/miran248/issues/MIR-842) — Candidate verification | | Runs the offline checks, the new fixtures and the throwaway-platform walk at the candidate tree, records the candidate head/tree and the `just measure` block, and passes the candidate before the release merges (A7, A8). |
| 6 | [MIR-843](https://multica.ai/miran248/issues/MIR-843) — Release | | Releases the verified candidate tree to `main` as one squash; the Planner's release readback proves the merged tree and catalogue sync against the verified candidate (A8). |

## The open items, answered

| # | Question | Answer |
| --- | --- | --- |
| 1 | The skip-`todo` table | `promoted` is `backlog → in_progress` on `owner` with kind-keyed dispatch; `claimed` survives as `todo → in_progress` on `owner`, mention-started, as the recovery row; no row lands `todo`; the kickoff applies only `promoted` (D1) |
| 2 | The workflow's `todo` step | The step stays built-in with `handler: none` and no routing fields; `todo` is a recovery-only position whose exit is the declared `claimed` row; audit names any open ticket there; no handler routing (D2) |
| 3 | Container starts | The row's dispatch is keyed by ticket kind: container `none` (no mention, no starter), leaf `mention`; the container holds `in_progress` from the kickoff's run and is woken only by the sub-issue wake, heartbeat or park release (D3) |
| 4 | One row per ticket per run | Plan-level and run-window refusals in route/promote/close plus the parity fixture; a two-row plan, a status after a mention, and a second row from the same run are refused before any write (D4) |
| 5 | The guard recipe | `just guard <ticket>` reads the ticket, timeline, runs and the latest comment-started run record; unmet prints/writes/posts nothing; met emits the table's `stuck` row with `--hold needs-info` and the run/stop reason in the note; the declared instruction is the recipe call (D5) |
| 6 | The kickoff ceremony | `just kickoff <epic> --label …` does labels, the one human readback, the ledger row, one `promoted` row per ticket and the wake, idempotently; placement, the label answer, epic prose and slicing stay the Planner's (D6) |
| 7 | Carriers and pins | The table in D9 names every carrier and what each cites; parity/audit/wake/contracts/docs/skills tests pin the table, the refusals, the guard, the kickoff and the prose; `just audit` reads the retired terms (D9) |
| 8 | No second edit to live positions | Forward-only: no migration entry, no bulk edit, no workspace object rename; live tickets take the new rows forward and `todo` recovers by `claimed` (D8) |
| 9 | Comment-before-status order | `just route` carries the run's handoff prose first, then the record and note, then the position on position-started rows; on mention rows the prose precedes the position and the record is the named last-write exception because the run binds to the board it saw; fixtures pin both (D7) |
| 10 | The closing pair's scope | Read as released; this iteration's verification runs the offline suite, the new fixtures and the throwaway-platform walk on the candidate tree and records the measurement; no host install; the release carries the verified tree and the Planner's readback accepts (D10) |
