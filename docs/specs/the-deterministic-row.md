# The deterministic row

`integration: MIR-640` — forked from `main` at `63ad241`. `issue: MIR-641` — the epic's stage-1 spec
child; the merge of this page's pull request into that branch approves this record, the one ADR
amendment named below, and the set at the end. The set: MIR-641 in stage 1, four work children in
stages 2 to 5, and the closing pair — the release in stage 6 and its verification in stage 7 — every
later stage published `backlog` with its planned owner.

`deployed-surface: none`. The artefact is the catalogue on `main` at the release's merge sha: the
route recipe with its table-driven pin, the two new recipes with their budget and template, the guide,
the glossary, the planner contract and the amended ADR. `none` is a checked surface, not an exemption.

Accepted 2026-12-12. Approval is the merge of this page's pull request into `MIR-640`, which approves
the spec and the published set together. Nothing here is edited after that merge; a changed decision
is the next iteration's spec.

## Problem Statement

Three of a run's acts are prose it improvises, and each is where it drifts and where it spends: the
order it writes a transition in, the narrative it adds under the record, and the reads it makes before
it can plan. All three were measured on MIR-624 on 2026-12-12, and none of them is a judgement call.

**The order.** `status in_progress → done` at 20:12:15, the `accepted` record at 20:12:17, the closing
ledger at 20:13:16. The row that closed the stage is a `dispatch: none` row, so it carries no mention
and nothing it posts starts the next run: the platform's own wake is keyed to the position write, and
it started a reader two seconds before the record the reader needed existed. `planRoute` builds one
order for every row — position, role, property, record — and `tests/parity.test.js`'s table-driven pin
asserts that order over every row of `routes/table.json`, so the rule and its pin both state the
defect as policy.

**The narrative.** The ten "Stage N closed" comments are 38.5k characters, and they restate what
`just promote` had already written on the next stage's children. The epic-level run that posts one has
no work to do that the promotion does not already do.

**The reads.** Across 57 runs: `issue get` 188, `issue comment list` 212, `issue pull-requests` 37,
`issue children` 33 — roughly 470 calls spent answering "where is this ticket" one fact at a time.
`just pr` does not exist at all: a delivery run composes the title by hand, derives the base from the
body by hand, opens the pull request, and reads the link back in a second call — three places for one
fact to be wrong.

The common cause is the same one ADR-0010 names. A row's order, the close's evidence and a ticket's
state are each a fact that a recipe could decide and a run currently improvises, so each has a second
carrier — the run's memory — that can disagree with the table, the ledger and the board.

## Solution

Three facts move from a run's prose into the catalogue. **The order is the row's `dispatch`**: a row
whose record starts the next run writes the position first and the record last, and a row whose
position starts it writes the record first and the position last, so the row's starter is always its
last write. **The close is one promotion and one ledger edit**: closing a stage promotes the parent
with `just promote` and posts nothing, and the closing narrative is an edit of the epic body's
`## Iterations`, never a second comment. **The reads collapse into two recipes**: `just ticket` returns
a ticket's state, its last record per event and its linked pull request in one call inside a declared
budget, and `just pr` opens the delivering ticket's pull request against the base its `Kind:` derives,
appends the ticket key to the title and reads the link back in the same call.

## Destination

Three sentences, and no fourth.

A row writes in the order its dispatch requires — the position first when the record's mention is the
starter, the record first when the position is — so the run a row starts always reads a row that
already exists, and a row that is never written is a line `just audit` prints rather than a silence. A
run posts one comment per transition and nothing else, and a closing narrative is an
edit of the epic body's `## Iterations`. A run learns one ticket's state in one call and opens its pull
request in one call, so a hand-off costs a read rather than a ritual.

## Non-goals

- **MIR-635's programme** — the wake recipe, the depth rules, mixed siblings and the runtime selector.
  `just wake` here would give the wake a second carrier, which is the defect this page removes.
- **MIR-636's programme** — the retired-rule detector, the one pair shape and the release
  precondition. Its epic owns those carriers and this page neither files them nor pre-empts them.
- **Any new status, route row, event, label or property.** The seven positions, the twelve events and
  the property stand; one row's order changes and one row's record reading is repaired. A third
  `dispatch` value is refused: the rule stays two-valued and total over the table (D1).
- **`just route` promoting the parent.** The rejected shape is stated with its reasons in D2; a row
  stays one ticket's write, and the promotion stays a run's one call.
- **A ledger recipe.** The ledger edit is one bounded `edit-description` on a table row the epic body
  already owns; a `just ledger` would be a second vocabulary for a page nothing parses (D2).
- **Any repository other than `miran248/multica-workspace`**, and any change to `main` outside this
  epic's closing release.
- **Rewriting a merged ADR or a merged spec.** ADR-0006 is amended in place, the precedent MIR-625
  set, and no other record is touched.
- **The loop epic** — its two wakes, its park, its dispatch rule and its journal.

## Design

**The seam is the row, and it already exists.** Every fact this page changes is read at one of two
places: the plan `planRoute` computes from `routes/table.json` — data, not code, and the one thing
both `just route` and `just promote` consume — and the recipes at `scripts/` that a run calls, each
with its pin in `tests/parity.test.js`. The two new recipes are new *calls*, not a new layer: each is
one file, one `justfile` line, one usage string, and one read of the platform's existing endpoints.

**The deletion test.** After stage 2 ships, deleting the branch in `planRoute` that reads
`route.dispatch` must fail the table-driven pin over every row, and deleting the pin must leave the
`none` rows writing the order the MIR-624 measurement recorded. After stage 3, deleting the close
contract from `roles/planner.md` must fail its pin, and deleting the second-comment fixture must let a
plan carrying two comment writes through. After stage 4, deleting the budget read from `just ticket`
must let a maximal fixture ticket print past its declared lines. After stage 5, deleting the link
read-back from `just pr` must leave a run able to deliver against an unlisted pull request.

**The existing pattern each piece follows.** `just ticket` and `just pr` follow `just route`,
`just promote`, `just file` and `just epic`: an offline plan where the input is checkable, one
platform call per act, a `--dry-run` that prints the calls and writes nothing, and a rerun that either
writes nothing or fails loudly. The order derivation follows `route.dispatch` itself: the table
already declares which starter a row has, and the writer currently ignores the field. The close
contract follows `just promote`'s own records: the promotion already says what closed and what opens,
so the run that applies it has nothing to add.

**What is deliberately not built.** No third `dispatch` value, no route row, no ledger recipe, no
second template for the close, no PR body composed from the ticket, no audit mode that repairs. No
wake, no detector, no pair shape: those are MIR-635's and MIR-636's and this page names them only to
refuse them.

## Traps

- A `none` row that writes its position before its record starts the platform's wake on a ticket whose
  substance does not exist yet — the MIR-624 defect in the other direction, and the one order a later
  row must not take.
- Two carriers for one fact is drift: the close's evidence is the promotion's records plus the ledger,
  and a "Stage N closed" comment is a third copy that will disagree with both.
- The second-comment rule is about a transition, not about a run's voice: a verdict, a finding and an
  answer are one comment each and are not what "one comment per event" forbids.

## User Stories

1. As a fresh Implementer run, I want the record of my closing row to exist before the platform's wake
   starts the next run, so that the run reads a ticket that already says what happened.
2. As the Planner, I want a `none` row's queue of writes to be the table's, not a policy sentence, so
   that a thirteenth row cannot take a second order.
3. As a reader of ADR-0006, I want its order bullet dispatch-conditional, so that the record states the
   rule the recipe keeps instead of the rule the recipe broke.
4. As the operator, I want a partial row to never dispatch, so that a platform refusal costs a wrong
   board rather than a run against a missing record.
5. As the operator, I want `just audit` to name a record whose position never landed and a position
   behind its record, so that a partial row is a printed line rather than a silence.
6. As the Planner in an epic-level run, I want the close to be `just promote` plus a ledger edit, so
   that closing a stage costs one call instead of a run that narrates it.
7. As a reader of an epic body, I want the closing narrative to be an edit of `## Iterations`, so that
   one fact has one home and a stale copy does not survive in the comments.
8. As a Reviewer, I want a run's whole output on a transition to be one comment, so that a verdict and
   its record cannot drift apart.
9. As a fresh Implementer run, I want one call that returns the status, the assignee, the kind, the
   stage, the last record per event and the linked pull request's head, so that planning costs one read.
10. As the Planner in a close run, I want the same call to name the frontier stage, so that I never
    read `issue children` to find out what comes next.
11. As the operator, I want `just ticket`'s output bounded by a declared number of lines, so that the
    one read cannot grow into the four it replaces.
12. As an Implementer, I want `just pr` to derive the base from the ticket's `Kind:` and the head from
    its key, so that no pull request lands on the wrong branch by hand.
13. As an Implementer, I want `just pr` to append the ticket key to the title, so that the squash
    subject carries the two identifiers without my typing them.
14. As a Reviewer, I want `just pr` to read the link back and fail when it is not listed, so that the
    hand-off check is the recipe's act rather than a second call I might skip.
15. As the operator, I want `just pr` to refuse a title that already carries a key or a number, so
    that GitHub's suffix stays the only parenthesis in the subject.
16. As a Reviewer, I want `just pr` to refuse a second open pull request for one ticket, so that
    ADR-0020's one link per ticket is enforced where the link is made.
17. As the Auditor, I want the placement of a record to be a fact of the ticket the row is for, so
    that a run writing another ticket's row places it where that ticket can carry it.
18. As the operator, I want the epic re-measured on its own runs against MIR-624's baseline, so that
    the per-act delta is a number in the ledger and not an impression.

## Implementation Decisions

### D1 — The starter is the row's last write (A1, A2)

`planRoute` derives the order from `route.dispatch`, which the table already declares:

| `dispatch` | shape | starter |
| --- | --- | --- |
| `mention` | `status --no-start` → `assign --no-start` → `(property)` → **record** | the record's one mention |
| `none` | **record** → `role` → `(property)` → `status` | the position write |

Everything except the starter precedes it, so the run a row starts always reads a record and a board
that exist. **The role write is the row's own, and the shape above names it as `role` for that reason:**
a `role: none` row writes `--unassign` bare, because the CLI refuses `--unassign --no-start` and an
unassign starts nothing on its own, and every row that resolves a seat writes `assign --to-id …
--no-start` — `claimed`'s `owner` included, because an unsuppressed assignment starts that seat's run
and on `claimed` that is the second run the row exists to avoid. So suppression is unchanged in kind
and narrower in scope: every write carries `--no-start` except the starter, the bare `--unassign` is
the one exemption, and `claimed`'s position stays suppressed **although it is a `none` row's last
write**, because the run applying it is the run the `promoted` record's mention already started — a
bare status write would start a second run for the seat that already holds the ticket (drill case g4,
ADR-0048).

**Which wake a `none` row's position starts, named once.** The platform's own sub-issue wake
(ADR-0026): the parent's assignee is woken when a child reaches a terminal position, which is how a
stage close reaches the Planner at all. On a ticket whose parent is not a container the same write
starts one run for the seat the ticket already holds, which is why a `none` row's other writes stay
suppressed.

**`claimed` keeps its record, and it is the one row this page gives a reading to.** Its event is the
only one whose dispatch is the run already live, so its record has no starter to be; but it is the row
whose failure D6 must read (a claim whose position never landed), and dropping it would buy one comment
per ticket and cost the table an exemption — a row that writes no record — which is a second order
under another name. It writes `record → assign --no-start → status --no-start`: the record states the
pair the ticket held, the position follows it, and nothing starts.

**The pin.** One table-driven pin in `tests/parity.test.js` reads `routes/table.json` and asserts the
shape its `dispatch` derives over every row — the order, the starter's place, `--no-start` everywhere
the flag is accepted, exactly one mention on a `mention` row and none on a `none` row, the declared
placement — and a plan that writes a `none` row's position before its record fails it. That is the
third order the pin must refuse. The six order-bearing assertions that read one row each keep their
other claims and stop carrying the order.

**ADR-0006 is amended in place.** A successor record would leave the position-first sentence standing
in the record four carriers cite (`shared/instructions.md`, the glossary, the guide, and the two
recipes' own docstrings), which is the two-carrier defect ADR-0010 names at record level. § The ADR
amendment names the clauses; the record keeps its sections, its status line and its reasoning.

### D2 — The close is one promotion, and the epic-level run posts nothing (A3, A5)

**The chosen shape is `just promote` alone.** The alternative — `just route` promoting the parent
after its own row lands — is refused for three reasons. A row would become a multi-ticket transaction:
`planRoute` computes writes for one ticket, and a promotion inside it writes positions, roles and
records for every child of the parent's frontier stage. Its failure mode is worse than the one D6
reads, because a row that fails halfway would leave the parent half-promoted with no run left to notice.
And it makes the placement defect D3 repairs a load-bearing part of every closing row rather than one
recipe's read, when the platform's wake already delivers the parent to the run that can promote it.

So the epic-level run's whole contract is two calls:

- **A stage close** (a `delivery` child reaches a terminal position while a later stage waits):
  `just promote <epic>`. Its records are the close's evidence; the run adds none.
- **An iteration close** (the verification child is terminal): `just promote <epic>`, then one bounded
  `edit-description` on the epic body's `## Iterations` row, and — only when the verdict's class is
  `defect` — the next iteration's spec child in `backlog` at the next stage.

**No narrative, and the reason is written down once.** The promotion already posts a record naming each
child it moved and each child it skipped with the stage it waits on; a "Stage N closed" comment restates
both. The guide's own reading of the ledger — one line per iteration with its stages, its spec child's
key, its verdict's class and the link — is the close's only prose, and it is an edit because the ledger
is the epic body's section, not a comment.

**One comment per event is a fixture, and the fixture is over the rendered comment.** For every row,
the plan carries exactly one write with content, and `routes/comment.md`'s placeholder set is exactly
`{record, note}` — a plan mutated to carry a second comment write, and a template that grows a third
slot, both fail. The note is already budgeted (`routes/budgets.json`'s `note_words`) and already
refused when it repeats the line's event or target; the rule's other half is prose in the guide and the
planner contract — a run with more to say edits the ledger or the spec. The detector is a fixture rather
than an audit line because the artefact is the rendered comment, and a live reader cannot tell a run's
second comment from a reviewer's finding — those are one comment each and are not what the rule forbids.

**The epic-level run's own fixture.** A contract pin over `roles/planner.md`'s close contract: the
paragraph names the run's calls, and the pin fails it when a comment step appears among them. That is
the offline half; the live half is the verification's, which reads the epic's comment count per stage
close on the released catalogue.

### D3 — The placement is the plan's ticket's fact

`declaredParent` asks which ticket the *run* was started on and never which ticket the record is for.
`just promote` is the case that exposes it: an epic-level run woken by a comment opens records on the
frontier's children, and the placement it computes is a comment that lives on the epic — a ticket
cannot carry another ticket's record, so the write is either refused after the promotion's first
position landed or placed on a comment the child cannot see.

The rule: a record replies under a declared `--parent`; failing that, under the run's trigger comment
**only when the plan's ticket is the ticket the run was started on**; otherwise it is a top-level
comment on the plan's ticket. The pin: a comment-started run promoting a child places that child's
record top-level, and the same run writing a row on its own ticket still replies under its trigger.
This is the kickoff's P2 finding, filed against `scripts/route.js`'s `declaredParent` on 2026-12-12,
and it ships with this stage because the close contract is what makes cross-ticket writes routine.

### D4 — `just ticket` answers in one call, inside the budget (A4)

One recipe, one call, one layout:

```text
MIR-641  in_progress  implementer  kind: delivery  stage: 2  parent: MIR-640
promoted  backlog/planner → todo/implementer        2026-12-12T20:48Z
claimed   todo/planner → in_progress/implementer    2026-12-12T20:48Z
pr        #165  head MIR-641 → MIR-640  open
frontier  stage 2  MIR-64x in_progress, MIR-64y backlog
```

The first line is the ticket's state; the middle block is the latest record per event, one line each;
the pull-request line is the open link with its head and base; the last line appears only for a
container and names the frontier stage with its children. The budget is **rendered lines**, declared in
`routes/budgets.json` as one number derived from the layout — one identity line, at most one line per
declared event, at most one line per open link, at most one frontier line — and the recipe prints no
fact twice, so a maximal ticket fits it and a renderer that wraps a fact onto a second line fails the
pin. It does not truncate: a fact that does not fit the layout is a renderer defect, and the pin's
maximal fixture ticket (every event, an open link, an open frontier) is what holds it.

The seat makes one call; the recipe makes the reads the platform needs — the ticket, its comments, its
linked pull requests, and its children when it is a container. The budget is the seat's, and it is why
this is a recipe and not four reads in a brief.

### D5 — `just pr` opens the pull request and reads the link back (A6)

`just pr <ticket> --title "<type>(<scope>): <summary>"`:

- **Title.** The recipe appends `, <KEY>`. It refuses a title that already carries the key, a
  parenthesis-number (GitHub's own suffix), or no `type(scope):` shape; the run types the subject, the
  recipe types the identifiers.
- **Head and base.** The head is the ticket's key (ADR-0022), and the base is read from the body's
  `Kind:` by the same derivation promotion and review already read (ADR-0055): `spec` and `delivery`
  target the parent epic's key, `release` targets `main`, and `verification` is refused because it
  opens no pull request.
- **Body.** `routes/pr.md`, rendered by the recipe through its two slots `{{body}}` and `{{link}}`,
  carries the delivering run's own prose about the change — what it is, why it exists and how it was
  verified — closed by the ticket's workspace link as the last line. The run hands the prose over in
  a file (`--body-file`, absent or empty refused); an inline `--body` is refused, because the
  description is one file and not a command-line string. GitHub already renders the branch's commits
  and its diff, so the body restates neither and the recipe renders no commit list, no diffstat and
  no head/base line: it resolves `origin/<head>` and `origin/<base>` only to prove the change is
  pushed. Amended in place at MIR-646's gate (2026-12-12): a workspace link alone is unreadable
  outside the workspace, a render of what the page already shows is not a description, and the body
  is therefore the run's prose with the link as its reference.
- **One link.** A ticket that already holds an open linked pull request is refused (ADR-0020).
- **The read-back, in the same call.** The recipe reads `issue pull-requests` after the create and
  fails loudly when the new pull request is not listed — the empty read is the operator's fix (shared
  `## Handoffs`), and the run that would have applied `delivered` now cannot. It prints the link and
  nothing else.

`just pr` never merges and never arms anything: the exit rule stays `code-review`'s.

### D6 — The residual is one state, read in three directions

A row that stops between its writes never dispatches, because the starter is its last write: on a
`mention` row a failure after the position write leaves a position with no record and starts nothing;
on a `none` row a failure after the record leaves a record with no position and starts nothing either.
The repair is ADR-0006's one answer, unchanged: the human lane completes the row once — the record
re-posted, or the position written — and there is no compensating revert, no `--record-only` or
position-only mode, and no seat self-starts.

**A run that writes no row at all leaves neither state.** On 2026-12-12 at 20:55 this epic's own
stage-1 spec run ended with its pull request open, its set published and the `delivered` row it held
never applied: it recorded the omission as a constraint — "the run is bound to `in_progress` and may
not move the issue" — that no carrier states, and the ticket then sat in `in_progress` with no record
to read and nothing armed to notice. It is the same defect one step earlier: the row is the unit, and
a row that never happens leaves neither direction anything to read.

What this page adds is the reading. `just audit` already names the promoted direction
(`stalledPromotion`: a `promoted` record whose position never landed). It gains the mirror in the same
check: a ticket whose latest record states a `to` its live position does not hold is one line naming
the record, its timestamp and the position the ticket still has. And it gains the third state, whose
fact is the run rather than a record: a ticket carrying a `Kind:` whose latest comment-started run is
terminal and wrote no record inside its own window is one line naming the ticket, the position it
still holds and the run. The run list is one call the report adds to the two it already makes per
open ticket, and comment-started is the only run kind read, so a wake that legitimately writes nothing
— the reviewer's conflicts watch, the iteration close — is not a line. One reader, three states, and
the open-ticket scope the report already has.

### D7 — Carriers, and what stays prose

One rule, one home, and the pins read the home:

| fact | carrier after this page | pinned by |
| --- | --- | --- |
| the write order and the starter | `scripts/route.js`, citing ADR-0006 | the table-driven pin, plus a reversed and a position-first plan that must fail |
| the rule, once | ADR-0006's first Decision bullet and three Consequences bullets | the ADR pins that already read the record |
| the suppression and the residual, cited | `shared/instructions.md`'s Delivery bullet, unchanged | the pin that requires the ADR citation |
| the seat's reading | `docs/factory.md`'s route-table section, `GLOSSARY.md`'s `record`, `handoff`, `todo` and `claim` entries | `tests/contracts.test.js`'s bounded prose checks |
| the placement | `scripts/route.js`'s `declaredParent` | the two-placement pin |
| the close contract | `roles/planner.md` and the guide's iteration passage | the close contract's pin |
| one comment per event | `routes/comment.md`'s placeholders and `routes/budgets.json` | the rendered-comment fixture |
| a ticket in one call | `scripts/ticket.js`, `routes/budgets.json` | the maximal fixture ticket |
| a PR in one call | `scripts/pr.js`, `routes/pr.md` | the title, base, link and read-back pins |

Prose that stays prose, and why: the guide says *what* a close run does, because a run reads it once
and the recipe prints the rest; the planner contract names the three acts of an iteration close, because
the class that selects the third is a verdict word, not a table cell. Nothing restates the order — the
guide cites ADR-0006, as it does today.

### D8 — The measurement is the verification's, and the ledger carries the delta (A7, A8)

MIR-624's baseline is 57 runs, 2,761 tool calls and 127 comments, 62 of them prose (248k chars), of
which the ten closing narratives are 38.5k. The verification child re-measures this epic's own runs and
comments at the release's merge sha — runs, tool calls, comments, prose comments and characters, and the
ten-to-four reduction in epic-level runs — and records the per-act delta in the epic body's
`## Iterations` row. The epic's acceptance reads that number, so the delta is an artefact of the
closing pair rather than an impression in a comment.

## The ADR amendment

One record is amended in place and no other changes. It keeps its sections, its status line, its
Context and its reasoning, and gains a second `Amended:` line naming this page.

| ADR | Clause it changes | Stated by |
| --- | --- | --- |
| [0006](../adr/0006-comment-first-merge-last.md) | Decision bullet 1; the Consequences bullet on stalling; the Consequences bullet on the offline matrix | D1, D6 |

The bullet currently reads "the position is written before it" unconditionally. That sentence is a
true reading of the shipped recipe and a false reading of any `none` row, and the pin that cites it
asserts the unconditional order over rows the recipe writes the other way. An amendment is the only
place the correction can live: the record is cited by four carriers, and a successor would leave the
unconditional sentence standing in each of their readings.

## What this retires, and where

| Retired | Carrier today | Replaced by | Stage |
| --- | --- | --- | --- |
| the one-order rule (`[status, assign, (property), comment]` for every row) | `scripts/route.js`'s `writes`, its docstring and its usage; ADR-0006 bullet 1; the table-driven pin | the dispatch-conditional order, D1 | 2 |
| the "every status write suppressed, the mention is the only starter" reading | `GLOSSARY.md`'s `record` and `handoff` entries, `docs/factory.md`'s route-table section | the starter is the last write; a `none` row's position is the platform's wake, D1 | 2 |
| the promoted-only residual read | `scripts/audit.js`'s `stalledPromotion` | one check, three states, D6 | 2 |
| a run's placement read from its trigger alone | `scripts/route.js`'s `declaredParent` | the plan's ticket's fact, D3 | 3 |
| the "Stage N closed" narrative | `roles/planner.md`, the guide's iteration passage, the ten comments MIR-624 measured | `just promote` plus the ledger edit, D2 | 3 |
| the second comment on a transition | no carrier — a run's habit, measured in MIR-624's prose count | one comment per event, with a fixture on the rendered comment, D2 | 3 |
| `issue get` + `comment list` + `children` as the way to learn a ticket | every seat brief's prose | `just ticket`, D4 | 4 |
| a hand-composed PR title, base and link read-back | `roles/implementer.md`'s prose, the guide's commit section | `just pr`, D5 | 5 |

## Testing Decisions

The repository runs no CI (ADR-0047), so the offline matrix is the only place a rule is held, and the
verification child is the only place it is read live.

- **Good tests here compare behaviour a reader can see**: the order of the writes a row makes, the
  lines a recipe prints, the bytes a template renders, the drift an audit names, the title and base a
  create carries. Never private helpers, never a whole page quoted back.
- **Every guard gets a negative.** The reversed plan, the position-first `none` row, a template with a
  third placeholder, a plan with two comment writes, a budget overrun, a title that already carries a
  key, a verification asking for a pull request, a second open link, and a close contract with a
  comment step. A test that only proves the happy path cannot distinguish a guard from its absence.
- **The new seams are two fixtures and no more**: the table-driven order pin (stage 2) and the
  maximal-line `just ticket` fixture (stage 4). The rendered-comment fixture and the close-contract pin
  extend pins that exist.
- **Which modules are tested:** `route` (plan, order, placement), `audit` (the three-state residual),
  the new `ticket` and `pr`, `promote` (unchanged, re-read for the two-order world), and the prose pins
  over `docs/factory.md`, `GLOSSARY.md`, `roles/planner.md` and `routes/comment.md`.
- **Prior art:** `tests/parity.test.js`'s plan and write assertions plus its fixture-epic promotion
  test; `tests/contracts.test.js`'s bounded prose checks; `tests/docs.test.js`'s template-rendering
  check; the double in `tests/support/`.

## Live acceptance

Run on the released workspace and recorded on the verification child. The catalogue is stateless, so
the evidence belongs on the ticket, never in this repository.

| Scenario | Shape | Expected evidence |
| --- | --- | --- |
| the order, both ways | a `mention` row and a `none` row applied on a throwaway ticket | the timeline shows the position before the record on the first and the record before the position on the second, exactly one mention where the row owes one, `--no-start` on every other write |
| the close | a fixture epic whose stage 1 is closed by its last child | one epic-level run starts, `just promote` moves the next stage, and the epic's comments gain no narrative |
| the ledger | an iteration close | the `## Iterations` row is edited in place; the comment count is unchanged |
| the one read | `just ticket` on a delivered ticket and on the epic | one line of state, one line per event, the open link's head and base, the frontier for the epic; the output is inside the declared budget |
| the one call | a delivery ticket's pull request | `just pr` appends the key, derives the base from the kind, prints the link, and the link is listed on the ticket |
| the refusal | a title carrying `(#N)`, a second open link, a verification ticket | each is refused with nothing created |
| the placement | a comment-started epic run promoting a child | the child's record is top-level on the child; the run's own row still replies under its trigger |
| the residual | a row whose position write is refused after its record landed | `just audit` names the record, its timestamp and the position the ticket still holds |
| the missing row | a comment-started run that ends without applying the row it holds | `just audit` names the ticket, the position it still holds and the run, after the run's terminal state |
| the measurement | MIR-624's four numbers on this epic's runs | the per-act delta is in the `## Iterations` row and on the verification's evidence |

## Out of Scope

- **The two neighbouring epics.** MIR-635's wake, depth, mixed-sibling and runtime work and MIR-636's
  detector, pair shape and release precondition are published or will be; this page names them to
  refuse them and files nothing for either.
- **Any live state.** This page publishes a set. It reconciles nothing, writes no position and moves no
  ticket but the ones its own run claims.
- **MIR-624's own tickets.** Their narratives are the measurement, not a repair target; nothing is
  edited on a merged iteration.
- **A ledger recipe, a route-table field, a third `dispatch` value.** Each is a second vocabulary for a
  fact that already has one, and each is refused in D1, D2 and the Non-goals.

## Proposed breakdown

Iteration 1 — the deterministic row. Four work children in stages 2 to 5, then the epic's closing pair
at 6 and 7. Every child is published `backlog` by this run, with `Repo:`, its `Kind:`, its planned owner
and its `## NON-GOALS`. The order is the file collisions, not a dependency: every child edits the guide,
so two in one stage would meet in the same sections, and each stage is one review pass over one subject.
`Blocked by` is empty for every child: one repository, one integration branch, no cross-slice edge, so
the stage barrier is the only wait.

| stage | ticket | owner | delivers | check |
| --- | --- | --- | --- | --- |
| 1 | MIR-641 — Spec: the deterministic row | planner | this page, the ADR-0006 amendment and the published set | this pull request merged on `MIR-640` |
| 2 | MIR-642 — Route: the starter is the row's last write | implementer | `planRoute`'s order derived from `dispatch`, `claimed`'s record kept and its position suppressed, the table-driven pin with its two negatives, the audit's three-state residual read, ADR-0006 amended in place, the guide and glossary carriers | `just test`; a dry run of every row in `routes/table.json`; a reversed and a position-first plan that must fail |
| 3 | MIR-643 — Close: one comment per event, and the run is one promotion | implementer | the epic-level run's contract (`just promote` plus the ledger edit, no narrative) in `roles/planner.md` and the guide, the placement read from the plan's ticket, the rendered-comment fixture and the close-contract pin | `just test`; a comment-started run promoting a child places its record top-level |
| 4 | MIR-644 — Recipe: just ticket answers in one call | implementer | `scripts/ticket.js`, the `ticket` recipe, `routes/budgets.json`'s line budget, the maximal fixture, the seat briefs citing it | `just test`; the maximal fixture inside the budget; the read set asserted against the double |
| 5 | MIR-645 — Recipe: just pr opens the pull request and reads the link back | implementer | `scripts/pr.js`, `routes/pr.md`, the `pr` recipe, the title, base, one-link and read-back rules, the guide and brief carriers | `just test`; a dry run printing the create; a refused title, a refused second link and a refused verification |
| 6 | MIR-646 — Release: one row, one record, one call | release | the catalogue squashed onto `main`, the workspace reconciled | `just sync --dry-run` empty at the released head |
| 7 | MIR-647 — Verify the deterministic row | general | the A1–A6 checks on the released catalogue, the A7 re-measurement and the per-act delta | a verdict at `in_review` on the general seat |

### Stage 2 — Route: the starter is the row's last write

Carriers: `scripts/route.js`'s `planRoute` writes, its module docstring and its usage; `scripts/audit.js`'s
residual check; `docs/adr/0006-comment-first-merge-last.md` (already amended by this page, read and cited,
not re-edited); `docs/factory.md`'s route-table section; `GLOSSARY.md`'s `record`, `handoff`, `todo` and
`claimed` entries; `tests/parity.test.js`'s order pin and the six order-bearing assertions that stop
carrying the order; `tests/contracts.test.js`'s shared-contract pin, which keeps requiring the ADR
citation and stops requiring one order.

### Stage 3 — Close: one comment per event, and the run is one promotion

Carriers: `roles/planner.md`'s promotion and iteration bullets; `docs/factory.md`'s iteration passage and
the route-table paragraph on the record; `scripts/route.js`'s `declaredParent`; `routes/comment.md`'s
placeholder set as the fixture reads it; `tests/contracts.test.js`'s close-contract pin; `tests/parity.test.js`'s
rendered-comment fixture and its two placements.

### Stage 4 — Recipe: `just ticket` in one call

Carriers: new `scripts/ticket.js` with its usage; `justfile`'s `ticket` recipe; `routes/budgets.json`'s
line budget; `docs/factory.md`'s route-table section; `roles/planner.md`, `roles/implementer.md` and
`roles/reviewer.md` citing the call where they now name reads; `tests/parity.test.js`'s maximal fixture.

### Stage 5 — Recipe: `just pr` and the link read back

Carriers: new `scripts/pr.js` with its usage; new `routes/pr.md`; `justfile`'s `pr` recipe;
`docs/factory.md`'s commit section; `roles/implementer.md`; `tests/parity.test.js`'s title, base,
one-link and read-back pins.

### Stage 6 — Release, and stage 7 — Verify

The release child carries `Kind: release` and its pull request is its own key into `main`; the
verification carries `Kind: verification`, opens no pull request, and its evidence is this page's live
acceptance table plus the A7 measurement. Both are published last, in that order.

## Further notes

Facts measured while writing this page, so the next run reads them rather than re-deriving them.

**The baseline is `63ad241`: `npm ci && just test` → 270 pass, 0 fail.** The ADR-0006 amendment this
page carries keeps the two phrases the catalogue's pins read from that record ("The comment is the
handoff", "allow_auto_merge"), so the spec pull request is green on its own head.

**MIR-624's measurement, re-read for this page.** 57 runs (11 epic-level, 46 child), 2,761 tool calls
(237 epic, 2,524 child), 127 comments (16 epic, 111 child), 62 prose comments at 248k characters, of
which the ten "Stage N closed" narratives are 38.5k. The re-reads are `issue get` 188, `comment list`
212, `pull-requests` 37, `children` 33. A7 asks for the same four numbers on this epic, which has four
delivery children rather than ten, so the delta is read per act as well as in absolute terms.

**The order defect, as MIR-624 recorded it.** `status in_progress → done` at 20:12:15, the `accepted`
record at 20:12:17, the closing ledger at 20:13:16. The row was `accepted`, a `none` row: under the
order this page states, its record would have landed first and its position would have been the starter,
so the ledger edit's run would have read the ticket's final record rather than racing it.

**The kickoff's P2 finding rides stage 3.** On 2026-12-12 the kickoff run, started by a comment on the
epic, wrote a `promoted` row and a `claimed` row on this ticket with the trigger withheld, because
`declaredParent` would have placed both records under a comment that lives on MIR-640: "the placement
has to read the plan's ticket against the run's ticket and fall back to top-level". D3 is that repair,
and the close contract is the shape that makes it routine rather than exceptional.

**`just promote`'s frontier is unchanged.** It already reads the lowest open stage that holds a
`delivery` child and names every open pair child outside the frontier with the work stage it waits on;
the close contract adds no promotion rule, so a second run of `just promote` still writes nothing.

**Why `claimed` keeps its record, in one line for the reviewer who asks.** It is the only record a
failed row can leave without its position, and D6's mirror reads exactly that state; the comment it
costs is one per ticket, and the exemption that dropping it would buy — a row that writes no record —
is a second order under another name.
