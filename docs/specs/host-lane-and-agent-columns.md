# The host lane, the agent columns and one completion rule

`integration: MIR-536` — forked from `main` at the spec sha. `deployed-surface: none`: this is a
catalogue of prose, workflow text, a ledger schema and the pins that read them, so the artefact is
consumable on `main` at the release merge sha, and the verification reads that sha rather than a
URL.

Accepted 2026-12-10. Approval is the merge of this spec's pull request into the epic's integration
branch, which approves the spec and the published set together. Nothing in this document is edited
after that merge; a changed decision is a new spec.

## Problem Statement

**The agent lane has a handler and no name.** `spec_*`, `human_*`, `release_*` and `verify_*` each
carry a name, a handler, an icon, a colour and instructions. `in_progress` and `in_review` carry a
handler and the platform's built-in names, no presentation at all, and — on `in_review` — a
description that is false in this workflow: the platform says the work is waiting on *human* review
and that the move finalizes an autopilot run, while the Reviewer merges and nothing finalizes. The
platform refuses to modify a built-in status, so the Factory cannot repair the description in place
and has never given its busiest lane the presentation every other lane has.

**The host act has no lane.** `general` is the only unsandboxed seat and it already runs
`verify_progress`; a ticket whose deliverable is a *host act* — apply a manifest, install or restart
a service, provision an environment — has no column of its own. Shared `## Delivery` asked every
delivery ticket to declare `host: general | human | none` and promised the work would be planned to
`general`, while `roles/general.md` and `roles/release.md` describe the same host step as an
in-place handover from another lane. The declaration is prose on top of a graph that cannot honour
it, and it is the second carrier of a fact the planned owner already states: shared `## Ownership`
says a ticket whose acceptance needs the host is planned to the live `general` seat (ADR-0017,
ADR-0010).

**Two rules were already copied, and the copy is about to go stale.** Every review column restates
the completion rule — "a merge completes this ticket" — instead of citing the one rule that decides
it, so the reviewer holds a sentence in five places and the route in none. And `blocked` enumerates
six triage routes *and* says the ticket returns to the lane its timeline records: a second copy that
this slice's own seventh lane would make visibly out of date the moment it landed.

## Solution

Four moves, and the third and fourth are what the first two expose.

- **A host lane of two columns on the seats that already exist** (ADR-0044). `host_progress` on
  `general`, `host_review` on the Reviewer, in that order. The lane is **act-only**: the deliverable
  is an applied host state plus its evidence, and it opens no pull request. A code change stays in a
  sandboxed lane, and *applying* it stays the in-place handover the release and general seats already
  describe. Three verdicts, three routes: `pass` to `done`, `fail` back to `host_progress`,
  `unreachable` to `blocked`. `verify_review`'s `deployment` class stops parking a deploy in triage
  and returns it to `host_progress` instead.
- **The selector is the planned owner, and the prose line goes.** A delivery child published with
  `--assignee general` is promoted to `host_progress`, exactly as the human seat's child is promoted
  to `human_progress`; `has-human-implementer` still wins for the epic's whole delivery lane, and a
  status move never needs permission, so the human hands a ticket over by moving it. Shared
  `## Delivery`'s `host:` line is deleted and the one sentence in it that is a different rule —
  approval, secrets and account-level steps stay with the human lane — moves rather than disappears.
  ADR-0011 is **amended**: the mode still selects the lane where it speaks, and the planned owner
  selects among the lanes the mode leaves open.
- **The agent lane finally carries its own name** (ADR-0045). `agent_progress` / `agent_review`
  replace the two built-ins in the Factory's steps with `next` and `back` preserved, join the guards
  and the presentation (emerald, `half` / `three_quarters`), and leave the built-ins in the Default
  workflow, which must keep accepting every status. Because a status cannot be *dropped* from a live
  workflow without a map, the catalogue gains that capability first: a step-level `map` in the
  migration ledger, threaded into the workflow write, with a plan that shows it and a read-back that
  no ticket remains on a dropped key.
- **One completion rule, one carrier.** "A merge completes the ticket; `awaiting_merge` when the
  human must merge (`spec_review` in every mode, and a `main`-based PR under `has-human-release`);
  `done` when there is no pull request to merge." It lives in `code-review`, which every review
  column already cites; the columns cite it and restate nothing. `verify_review` stops being a
  one-off "no merge" exception and becomes the no-PR *class*, which is what lets the host lane enter
  the graph without a fourth completion mechanism. `blocked` keeps the timeline rule and loses its
  six-route enumeration.

## Non-goals

- **A host lane that authors diffs.** It would need `pr` and `tdd` on a seat pinned to one task at a
  time, and it duplicates the code lane for a case the in-place handover already covers. A host act
  that genuinely needs a diff is a new ADR.
- **A new agent, squad, label, autopilot or wake.** `general` exists, `verify_progress` is already
  its column, and the epic flag vocabulary stays `has-human-implementer` / `has-human-release`.
- **Renaming, recolouring or re-describing the built-ins.** The platform refuses it; the retirement
  replaces them and leaves them in Default.
- **Reusing the verification's verdict classes for the host lane**, or inventing a fourth
  `deployed-surface` value for one release.
- **A `host:` line, a `delivers:` field, or any other per-ticket host declaration.** The planned
  owner is the selector, and a second carrier is the defect ADR-0010 names.
- **A second copy of the completion rule** in the guide, a column, a role or a skill. The guide and
  the columns cite `code-review`; the pin fails the second copy.
- **Editing an accepted ADR.** ADR-0011 is amended and ADR-0037's lane phrase is superseded, both by
  number, in the new records; the old files keep their text.

## Design

**The seam is the same one this catalogue always has: the workflow file is the rule and the pins are
the enforcement.** Nothing here adds a runtime. The host pair is two steps in `factory.json` whose
instructions are the lane's procedure, reached by the promotion the Planner already performs; the
`agent_*` rename is the same two steps under new keys; the completion rule is one section in the
skill every review column already names; and the map is a ledger event whose shape is pinned by the
schema and whose behaviour is pinned by `tests/migrations.test.js`. So a reviewer reads a diff
against a graph, a schema and a set of assertions — not against prose that promises a behaviour.

**The deletion test.** Delete `host_progress` and a host ticket is planned to `general` with nowhere
to sit: it lands in `agent_progress`, whose handler is the Implementer, a sandboxed seat that cannot
run the act — the exact defect the `host:` line was invented to paper over. Delete the map and the
first sync after the rename either fails on a live workspace or is completed by a manual CLI call
nobody records. Delete the completion rule and its single carrier and the five restatements drift,
each column deciding for itself what `done` means. Each part earns its removal only by reappearing
somewhere the platform can read.

**The existing pattern it follows.** The verification lane (ADR-0039): two columns on existing
seats, a work column whose deliverable is evidence, a review column whose verdict is the completion,
`new_status` for both, instructions that carry the route. The `agent_*` twins follow the release and
verification pairs: `new_status` with `next`/`back` preserved, so behaviour is identical and only the
declaration changes. The map follows the rename events already in the ledger: one append-only,
non-inferable change, validated offline, deleted once every workspace has passed it.

**What is deliberately not built.** No fourth section on a ticket body, no second evidence format,
no verdict vocabulary shared between two lanes, no gate on host work, no `host:`-shaped declaration,
no count of lanes written into prose (a count is a number that goes stale; the gate is described by
which columns declare it), and no change to the Default workflow beyond leaving it alone.

## User Stories

1. As a general seat, I want a column that is mine for a host act, so that a ticket that needs an install or a readback is promoted to me instead of to a sandboxed lane that cannot run it.
2. As a planner, I want the planned owner to be the whole selector, so that a host ticket starts in the right lane without a declaration I have to remember to write.
3. As a planner, I want the `host:` line deleted rather than honoured, so that the graph and the prose stop disagreeing about who does the work.
4. As a planner, I want ADR-0011 amended and not reversed, so that the epic's labels still choose the lane wherever they speak and only the remainder is the planned owner's.
5. As an implementer, I want a host act to be somebody else's lane, so that "apply this" is not a scope I am asked to fake from a sandbox.
6. As a general seat, I want one evidence shape, so that the block I write on a host ticket is the block the verification lane reads later instead of a second format I have to learn.
7. As a reviewer, I want to judge the recorded block and not re-run the act, so that the verdict is independent of the seat that produced the evidence.
8. As a reviewer, I want three words with three routes, so that a half-applied act and an unreachable host are not the same finding.
9. As a reviewer, I want the host lane's vocabulary to be its own, so that `defect` never opens a fix cycle this lane does not have.
10. As a planner, I want a failed deploy to resume in the host lane, so that triage stops standing in for a lane.
11. As an operator, I want the host pair presented like every other lane, so that the board distinguishes machine work from person work at a glance.
12. As an operator, I want the agent lane to carry a name and an icon, so that the busiest column stops being the one anonymous pair on the board.
13. As a reviewer, I want `in_review`'s false description to stop describing anything, so that no run reads "human review" on an agent's pull request.
14. As a planner, I want the built-ins left in the Default workflow, so that a project that is not the Factory still accepts every status it is handed.
15. As an operator, I want a status retired through the ledger, so that the sync which retires it plans the move and reads it back instead of failing halfway.
16. As a planner, I want a map event to be a schema fact, so that a malformed pair blocks every run before any platform read.
17. As a release seat, I want the retirement to be impossible before the map ships, so that a hard stage order is the only thing standing between a rename and a broken sync.
18. As a reviewer, I want one completion rule, so that "what closes this ticket" has one answer and one place to read it.
19. As a planner, I want `verify_review` to be the no-PR class rather than an exception, so that the host lane can complete on a verdict without a fourth mechanism.
20. As a human seat, I want `awaiting_merge` described as the gate rather than as my lane's own column, so that the other lanes that land there recognise it.
21. As a planner, I want `blocked` to keep the timeline route and lose the enumeration, so that adding a lane does not silently make a six-route list wrong.
22. As a reviewer, I want every column to cite the rule it obeys instead of restating it, so that a drift is a red test rather than a stale sentence.
23. As a general seat, I want a drill that walks the new lane on a throwaway project, so that the first real host ticket is not the experiment.
24. As a release seat, I want the release to hand the apply path over rather than claim it, so that the catalogue's own rule is the one its release follows.
25. As an operator, I want the verification to read the live graph back, so that "the lane exists" is a read-back and not a merge.

## Implementation Decisions

**D1 — The host lane is two columns on already-live seats, and it is act-only.** `host_progress`
(handler `general`, next `host_review`) and `host_review` (handler `reviewer`, next `done`, back
`host_progress`). A host ticket's deliverable is an applied host state plus its evidence. ADR-0044.

**D2 — The selector is the planned owner, and the prose carrier goes.** `roles/planner.md`'s table
gains one row, its third cell `host_progress`, and the sentence beside the table states that
`has-human-implementer` wins over the planned owner for the epic's whole delivery lane. Shared
`## Delivery`'s `host:` line is deleted; the general sentence at `## Ownership` stays; the human-lane
boundary the deleted line carries is a different rule and moves to `## Ownership`. The `host: human`
label of `docs/apply.md`'s operator lane is re-worded to the human seat, because a vocabulary with a
rule carrier deleted and a paragraph still using it is a dangling reference. ADR-0037's phrase is
superseded by number and the file is not edited.

**D3 — `has-human-implementer` wins, and the lane is not a lock.** An epic that says the human
implements has every delivery child published to the human seat, and a `general`-assigned child
inside it is a publish-time finding the Planner fixes, not a second promotion path. A later status
move reassigns natively, so a human hands a ticket to `agent_progress` or `host_progress` by moving
it — ADR-0011 as amended, read in the direction that keeps the epic-wide label authoritative.

**D4 — One evidence shape, shared with `verify_progress`.** Commands run, what each returned, the
host identity the act applied to, the state read before and after, the timestamp — one comment,
posted before the move to `host_review`. The Reviewer judges the block and never re-reads the host.
A host act that changes a deployed surface leaves the same block the verification lane later reads.
This is ADR-0039's split, cited; the spec does not restate why an act and a verdict are two seats.

**D5 — Three verdicts, three routes.** `pass` → `done`; `fail` → `host_progress`; `unreachable` →
`blocked` for the Planner. The verification's classes are not reused: a verdict vocabulary is a
route table, and `defect` there means "the code does not do what the spec promises" and opens a fix
cycle this lane does not have. ADR-0044.

**D6 — `verify_review`'s `deployment` class is rebound to `host_progress`,** carrying the class and
the missing surface on the ticket. Today a deploy that did not land parks the verification in
`blocked` and asks the human or `general` to redo it from a column that means triage; after this
slice the deploy has a lane to return to. This is the only integration point between the two lanes,
and it is why the host pair must land before the rebinding is written: a route to a column that does
not exist is a red graph.

**D7 — The host pair is presented.** Slate `#64748b`, `half` for `host_progress`, `three_quarters`
for `host_review`, declared as `new_status` in `PRESENTED`. Slate is the machine/person distinction
the palette already draws — spec blue, human violet, release orange, verify teal, epic sky. White was
rejected on legibility: the chip's colour *is* its dot and border.

**D8 — The two built-in work columns are retired for named twins.** `agent_progress` /
`agent_review` on emerald `#10b981`, `half` / `three_quarters`, joining `COLUMNS`, `REVIEWS`, `WORK`
and `PRESENTED` with `next` and `back` preserved exactly. The built-ins stay in the Default
workflow, which must keep accepting every status (ADR-0017). Rejected: keeping them — behaviour is
identical, so the only thing bought is an unchangeable false description, and the price is that every
live project's tickets move once, which is why D9 is a precondition rather than an afterthought.
ADR-0045.

**D9 — The catalogue learns to retire a status, as a capability.** A ledger `map` event —
`kind: "map"`, `entity: "workflow"`, `name`, `map` of old→new pairs, `note` — with the schema
extended and the deployment threading `--map` on the workflow write. The ledger is the home because
it is the designed carrier of a one-time non-inferable change and is deleted once every workspace
has passed the event; a `from` on the declared step was rejected because it would linger as
permanent state. Validation fails closed on the model the rename events already use: a drop with no
live map event, a target neither declared nor mapped later, a source still declared. The plan carries
the pairs, so `sync --dry-run` shows the move before anything is written, and the read-back asserts
that no issue remains on a dropped key — the platform moves issues itself, so a non-empty read means
the map did not apply. Nothing drops a status before this ships: a hard stage order, not a
preference.

**D10 — One completion rule, stated once in `code-review`.** The rule, in its own section, and every
review column cites `code-review` for it: the four pull-request reviews keep the exit rule's act and
drop the sentence that restates the rule; `verify_review` and `host_review` name the verdict as the
completion; `awaiting_merge` keeps its violet and is re-described as the human gate — the spec
approval always lands there, and a `main`-based PR lands there under `has-human-release`, so it is
not the human lane's own column. The guide's passages that name the human's act cite the rule too,
so the count of prose copies is one. A lane count is not written into the prose: the gate is
described by which columns declare it.

**D11 — `blocked` keeps the timeline route and loses the enumeration.** Its six-route list goes; the
rule that a triaged ticket returns to the lane its timeline records stays. Because a handled column
must name where the ticket moves, `blocked` becomes the one handled column whose route is read from
the ticket rather than fixed — the guard states that exception instead of forcing a seventh entry
into a list this slice exists to delete.

**D12 — The guards move with the columns, and each pin belongs to the child that turns it.**
`tests/factory-workflow.test.js` gains both host columns in `COLUMNS`, `PRESENTED`, `ROUTES` and
`COLUMN_SNAPSHOT` (the seventeen-row snapshot becomes nineteen, message included), moves
`host_review` into the verdict set rather than the pull-request review set, gains the walk
`host_progress → host_review → done` ending on the Reviewer, and pins the host column text, the three
verdicts, the no-PR rule and the new `deployment` route. `tests/sync.test.js` gains the step keys and
the two declared statuses. `tests/render-factory.test.js` changes nothing for the host pair: it
iterates the resolved columns and its promotion pins belong to D13's stage. After D8 the same files
move again for the rename, and `tests/migrations.test.js` gains the map cases.

**D13 — The promotion row is a stage of its own, because its pins cannot be split.** The row is one
table in two files (`roles/planner.md` and the guide's authored promotion section) and that shape is
asserted **five** times: `tests/contracts.test.js` and `tests/factory-workflow.test.js` each compare
the planner's rows to four literal rows, `tests/factory-workflow.test.js` and
`tests/render-factory.test.js` each compare the guide's section to four rows, and
`tests/render-factory.test.js` compares the guide's rows with the planner's. Adding the row therefore
turns `tests/contracts.test.js` red on the graph child's head while the row itself sits in another
child's file, and no arrangement of two same-stage children fixes it: the graph child must re-render
the guide, so both children need `docs/factory.md`, and the row cannot live without all five counts
moving with it. A same-stage dependency is a slicing defect and the fix is a distinct stage, so the
row leaves stage 2 and takes stage 3. Its stage also owns the sentences that count the rows — the
guide's three `four-row` / `four rows` passages and `skills/to-tickets`' promotion mapping — and the
drill paragraph, which today says the drill is “promoted into this lane rather than by the four-row
table” and is the one promotion that bypasses it: with the row in place the drill is promoted like any
other ticket, so the paragraph and its pin change together. Everything after stage 3 shifts by one;
the epic's grouping is preserved where it holds (graph and carriers in parallel, the map a stage
before the drop, the drill after the row, release then verification).

**D14 — `docs/apply.md` is repaired with the rule it followed.** Its operator lane names the human
seat instead of the deleted vocabulary, in both places, and `tests/docs.test.js`'s two pins move with
it. This is not scope creep: a rule deleted from its carrier while a paragraph still cites it by name
is the second-copy defect ADR-0010 names, in the direction of a dangling reference.

**D15 — `deployed-surface: none`.** The catalogue is consumable on `main` at the release merge sha,
and the live read-back of the graph is `general`'s own act in the verification child. No fourth
surface value is invented for one release (ADR-0039's list is closed).

## The carrier inventory

Measured on the repository at this spec's head. **Rule** is a prose carrier, **native** is something
the platform stores or acts on, **rendering** is generated from a source, **guard** is a pin.

| Carrier | Kind | What changes |
| --- | --- | --- |
| `templates/workflows/factory.json` | native | Two steps `host_progress` / `host_review` with their handlers, edges, `new_status` and instructions; `verify_review`'s `deployment` sentence rebound to `host_progress`; `blocked`'s enumeration deleted; later, `in_progress` / `in_review` replaced by `agent_progress` / `agent_review`. |
| `templates/default.json` | native | Nothing: it declares no status entry, and the built-ins stay in Default (ADR-0017). The row is recorded so a reader sees the absence was checked. |
| `shared/instructions.md` | rule | `## Delivery`'s `host:` line deleted; its human-lane boundary clause moved to `## Ownership`. `:10`'s general-seat sentence unchanged. |
| `roles/planner.md` | rule | The promotion table gains the `general` → `host_progress` row with the `has-human-implementer` precedence; the drill paragraph stops calling the drill a promotion the table bypasses; `in_progress` in the delivery row becomes `agent_progress`. |
| `roles/general.md` | rule | Unchanged: the seat's contract already says it takes the host step and reports the evidence; the lane's procedure lives in the columns (ADR-0010, ADR-0044). |
| `roles/release.md` | rule | Unchanged: the in-place handover and the "never claims the install" sentence are the rule this lane reuses. |
| `docs/apply.md` | rule | The operator lane's `host: human` label re-worded to the human seat, in both places. |
| `docs/factory.md` | rendering + rule | The generated column table and graph (two new columns, then two renamed); the promotion table's fifth row and the three passages that count the rows as four; a host-lane section; the `deployment` route; the human-gate description; the completion rule cited, not restated; the `blocked` enumeration gone. |
| `GLOSSARY.md` | rule | A `host lane` entry; the `planned owner` and `factory mode` entries gain the planned-owner selector; a new `agent lane` entry names the new columns, because no such entry exists today and the file names neither built-in key; the `human lane` entry reads the gate and the verdict completion. |
| `docs/adr/0011-the-mode-selects-the-lane-at-promotion.md` | rule (immutable) | Not edited. Amended by number in ADR-0044. |
| `docs/adr/0037-the-operator-read-lives-on-the-epic.md` | rule (immutable) | Not edited. Its `host: human` lane phrase is superseded by ADR-0044; the decision stands. |
| `docs/adr/0039-verification-is-a-lane-on-the-general-seat.md` | rule (immutable) | Not edited. ADR-0044 rebinds its `deployment` route and cites its act/verdict split. |
| `migrations/changelog.jsonl` | native | The `map` event that retires the two built-in keys in the Factory workflow. |
| `schemas/migration.schema.json` | native | `kind` gains `map`; the `map` property and its `required` pairs; `additionalProperties: false` kept. |
| `migrations/README.md` | rule | The `map` event's shape and its three fail-closed rules, beside the rename and retire examples. |
| `scripts/deployment.js` | native | The workflow write threads `--map` from the live map event; the plan carries the pairs; the read-back asserts no issue remains on a dropped key. |
| `skills/code-review/SKILL.md` | rule | The completion rule's one section. The exit rule keeps its four bullets. |
| `skills/to-tickets/SKILL.md` | rule | The promotion mapping stops being `four-row`; the never-create list names `agent_progress` instead of `in_progress`. |
| `tests/factory-workflow.test.js` | guard | `COLUMNS`, `PRESENTED`, `ROUTES`, `COLUMN_SNAPSHOT` and its message, the verdict set, the walk cases, the host text, the `blocked` exception; both promotion-row counts (the planner's literal rows and the guide section's), the two `four-row` guide pins, the `to-tickets` mapping pin, the drill pin, the completion-rule citation. |
| `tests/contracts.test.js` | guard | `HOST_RULE` inverted: the line's absence, no file reintroducing it, the boundary sentence pinned where it moved with its capital, the seat assertions read from `## Ownership`, both seat sentences kept; the planner's promotion-row count, its test title and the comment that names four rows. |
| `tests/docs.test.js` | guard | The two `docs/apply.md` lane pins. |
| `tests/migrations.test.js` | guard | A map event's shape, its fail-closed rules, its refusal of a drop without a map. |
| `tests/sync.test.js` | guard | The step-key array and the declared-status rows. |
| `tests/render-factory.test.js` | guard | The promotion table's row count, the five rows it matches and the guide-against-planner row comparison; the delivery row's status at the rename. |

Every entry above is a *rule*, a *rendering*, a *native* carrier or a *guard*; no entry is a second
copy of a rule that already has a home.

## The exact text

The delivery tickets apply this text. A sentence that is here and not in the carrier is the defect;
a sentence in the carrier and not here is a finding.

### The two host steps

`host_progress` is declared after `release_progress` and `host_review` after `release_review`, in that
order: the step array is the column order the graph guard asserts, and the two bands stay one band
each — work columns, then review columns. `awaiting_merge` keeps its position after both and before
the verification lane, so the gate is declared once the review columns it serves are in place.

```json
{
  "status_key": "host_progress",
  "new_status": { "name": "Host progress", "category": "started", "icon": "half", "color": "#64748b" },
  "handler": { "type": "agent", "role": "general" },
  "next_status_key": "host_review",
  "instructions": "Apply the host state the ticket asks for, on the host, and nothing more. Record the commands you ran and what each returned, the host identity the act applied to, the state read before and after, and the timestamp, as one comment on this ticket before you move it. This column opens no pull request: the deliverable is an applied host state and its evidence, so there is no diff and no link to read back. Then move the ticket to host_review: the evidence comment is the handoff and the move is your last action. An external blocker moves the ticket to blocked with the reason. Planner-owned spec text belongs in spec_progress, not here."
},
{
  "status_key": "host_review",
  "new_status": { "name": "Host review", "category": "started", "icon": "three_quarters", "color": "#64748b" },
  "handler": { "type": "agent", "role": "reviewer" },
  "next_status_key": "done",
  "back_status_key": "host_progress",
  "instructions": "Judge the host act's evidence where it was recorded: never re-run the act, and never take a claim for a check. Post the verdict with the evidence per criterion and the commands the host run recorded, and name it one of three words: `pass` — the host state the ticket names is applied, so complete the ticket and move it to done; `fail` — the act was wrong or half-applied, so move the ticket back to host_progress; `unreachable` — the host could not be read, so nothing is claimed and the ticket moves to blocked with what could not be reached. This review has no pull request and no merge: the verdict is the completion and the move is your last action. Never judge your own act."
}
```

### `verify_review`'s rebound route

The `deployment` sentence becomes, in the same clause:

```md
A `deployment` class opens no code cycle: move the ticket to host_progress with the class and the
missing surface instead.
```

### `blocked`, with the enumeration gone

```md
Triage why the ticket stopped. `blocked` is triage only — a missing input or an external condition —
and a dependency wait never comes here: it is a `--blocked-by` blocker the platform releases. A
cancelled or deleted blocker is not a delivery, so the woken run records the finding here for the
Planner. A triaged ticket returns to the lane its timeline records. Unblock or cancel; nothing else
stays parked.
```

### `skills/code-review/SKILL.md` — the completion rule

A new section, after `## The exit rule`:

```md
## The completion rule

A merge completes the ticket. `awaiting_merge` when the human must merge — `spec_review` in every
mode, and a `main`-based pull request under `has-human-release`; `done` when there is no pull request
to merge. A review column cites this rule and restates none of it.
```

`## The exit rule` keeps its four bullets and gains no fifth.

### The six review columns

The four pull-request reviews drop the clause that restates the rule — `a merge completes this
ticket, so do not move it` — and say instead:

```md
The exit rule and the completion rule in `code-review` decide the merge, a gate or the completion;
this column never moves a merged ticket.
```

`verify_review` and `host_review` name the rule and their own verdict as the completion, once stage
5's section exists to cite. No column names `has-human-release` or `has-human-implementer`: the rule
reads them, the column cites the rule. Both verdict columns land on their verdict text in stage 2 and
on the citation in stage 6, so neither cites a section before it is written.

### `roles/planner.md` — the fifth row and its sentence

```md
| `general` | delivery | `host_progress` |
```

followed by, inside the Planner contract and replacing the table-only reading of who implements:

```md
- `has-human-implementer` wins over the planned owner for the epic's whole delivery lane: a
  `general`-assigned child inside such an epic is a publish-time finding, not a second promotion
  path. A later status move reassigns natively, so the human hands a ticket over by moving it.
```

### `awaiting_merge` — the gate

The column's two opening sentences — the instruction and the restatement of the completion rule —
become, in **stage 6**, when the rule has a section to cite:

```md
This column is the human gate rather than one lane's: a spec approval always lands here, and a
`main`-based pull request lands here under `has-human-release`. Merge the reviewed pull request at
its exact head when you are satisfied, and do not move the ticket: `code-review`'s completion rule
makes the merge the completion.
```

Stage 2 adds only the first sentence and leaves `the merge completes this ticket, so do not move it`
standing, because the rule's section does not exist until stage 6 — and stage 2 changes no assertion
there. Stage 5 renames the lane the change-first list names (`in_progress` → `agent_progress`). Stage
6 replaces the second sentence with the citation and moves the `merge completes this ticket`
assertion off the column and onto the rule, so the two land together and neither stage leaves a
dangling citation or a red pin. The rest of the column is unchanged: the spec approval clause, the
change-first list, the head-branch deletion, the auto-merge prohibition and the goal question.

### `shared/instructions.md`

`:16` is deleted whole. One bullet is appended to `## Ownership`:

```md
- Approval, secrets and account-level steps stay with the human lane, and a step a run may not take
  is never a sandboxed seat's.
```

The bullet carries the boundary and nothing else. It does not repeat `:10`'s sentence — a ticket
whose acceptance needs the host is planned to the live `general` seat — because that sentence is the
carrier the selector rests on and `:10` keeps it; repeating it a second time in the same section is
the copy ADR-0010 names, and this slice exists to remove one, not add one.

### `docs/apply.md`

Both occurrences of the operator lane read `the lane is the human seat` instead of the deleted
vocabulary; nothing else in the file moves.

### `GLOSSARY.md`

- **`host lane`** — a new entry: `host_progress` on `general` and `host_review` on the Reviewer; the deliverable is an applied host state and its evidence; the lane opens no pull request; `pass` completes, `fail` returns, `unreachable` parks it for the Planner. Slate, so machine work reads as machine work.
- **`planned owner`** — gains the selector sentence: the assignee an issue carries from creation is the lane promotion picks, so a child published to `general` starts in `host_progress` and one published to the human seat starts in `human_progress`.
- **`factory mode`** — gains ADR-0011's amendment: the mode selects the lane where it speaks, and the planned owner selects among the lanes it leaves open.
- **`agent lane`** — a new entry, because the glossary has none today and names neither built-in key: `agent_progress` / `agent_review` on emerald, and the built-ins stay in the Default workflow for the reason ADR-0017 gives.
- **`human lane`** — reads `awaiting_merge` as the gate rather than the lane's own column, and a verdict review's completion as its verdict.

The five entries do not land in one stage, and each says which child owns it. `host lane` is stage 2's
graph child: it describes the two columns, and that child's acceptance pins the entry. `planned owner`
and `factory mode` are stage 3's promotion child, because both sentences describe the row that child
adds and are read by the pins it moves. `agent lane` is stage 5's and `human lane` stage 6's.
`GLOSSARY.md` therefore has one owner per stage and never two in the same stage, and the file's entry
count is not pinned anywhere — so an entry claimed twice would land as a duplicate rather than as a
red test, which is why each one is assigned here rather than left to the reader.

### `roles/planner.md` — the drill paragraph, which the row changes

The `### The drill` paragraph stops claiming the drill is promoted around the table, because after
stage 3 the row is exactly how it is promoted:

```md
A drill ticket produces platform evidence and no diff, and the graph has no status for that. It is
planned like any other ticket — published to the `general` seat and promoted into `host_progress` by
its planned owner — then executed with this seat's own tools and completed on its archived `issue
timeline` evidence by manual move to `done`: no pull request, no merge, no delivery run. That
completion is the one place evidence replaces a merge, and it is stated so no reviewer waits for a
pull request that will never exist.
```

`promoted into this lane` and `the one promotion that bypasses the table` both leave the contract;
the pin at `tests/factory-workflow.test.js` that requires them moves with the paragraph.

### The counting sentences, which the fifth row falsifies

`four rows` / `four-row` are asserted in five places, and every one moves in stage 3 with the row:

```md
docs/factory.md  A verification child is promoted to `verify_progress` beside those rows, whatever the epic's
                 labels
                 — `beside those four rows` becomes `beside that table`
docs/factory.md  The Planner reads the ticket's kind from its stage, not from a body marker; the same four-row
                 table is the one in `roles/planner.md`.
                 — `the same four-row table` becomes `the same table`
docs/factory.md  … promote the frontier by the four-row table in `roles/planner.md`
                 — `the four-row table` becomes `the promotion table`
skills/to-tickets/SKILL.md  … the promotion wake starts the frontier by the four-row mapping in `roles/planner.md`
                 — `the four-row mapping` becomes `the promotion table`, and a host ticket is named beside
                   the verification kind as the second kind no mode selects
```

The pins that read those strings move in the same commit: the guide's `four-row` match in two places
and the skill's `four-row mapping` match, all three in `tests/factory-workflow.test.js`. None is
re-pinned to `five-row`: a count in prose is the thing that goes stale, so the sentence stops counting
and the table stays the one place the rows live.

## Testing Decisions

A test here pins a rule once, in the file that owns the carrier, and asserts absence where a rule
must not return. The prior art is the pin: the graph and its routes in
`tests/factory-workflow.test.js`, the shared and role text in `tests/contracts.test.js`, the ledger
in `tests/migrations.test.js`, the rendered guide in `tests/render-factory.test.js`. No test asserts
a count of words, and none asserts a lane count in prose.

**`tests/contracts.test.js` — inverted, not deleted.** `HOST_RULE` carries three phrases today — the
lane line, `only unsandboxed seat`, and `never a sandboxed lane's`. The line is what is deleted, and
the other two leave the pin **with** it rather than being reworded: they are clauses of the deleted
sentence, no other shared carrier states them, and the fact they describe is carried by ADR-0039 and
the guide's verification section. So:

- the lane line becomes an absence assertion — gone from shared `## Delivery`, and no catalogue file
  reintroduces it, with the existing second-copy loop unchanged in shape (the probe that appends the
  line to a role keeps using the literal as its needle, which is now its only use);
- `only unsandboxed seat` and `never a sandboxed lane's` leave `HOST_RULE`; nothing asserts them in
  shared, and the contract test does not invent a home for them;
- the boundary sentence is pinned where it moved — `## Ownership` — by the phrase `Approval, secrets
  and account-level steps stay with the human lane`, capitalised as the bullet carries it, so a
  literal `includes` matches and the boundary cannot vanish with the line;
- the two assertions that read `## Delivery` for the seat — that it names `general`, and that it
  names no agent id — read `## Ownership` instead, because that is where the seat is still named once
  the line is gone. `## Ownership` carries `general` at `:10`'s host-planning sentence and no id, so
  both hold there and go red if the seat leaves the shared contract entirely;
- the two seat sentences stay asserted exactly as they are: `roles/release.md` publishes the
  artefact and never claims the install, `roles/general.md` reports the evidence.

A contract with the line put back must fail, one where the boundary sentence went missing with the
line must fail, and one where the shared contract stops naming `general` must fail.

**`tests/docs.test.js`** moves its two `docs/apply.md` pins to the new wording, so a deleted
vocabulary cannot survive in the operator guide.

**`tests/contracts.test.js` — the promotion row, in its own stage.** The planner's table is pinned at
exactly four rows in `plannerPairViolations`, with a comment and a test title that both say four, and
a negative probe that appends a fifth row. Stage 3 moves the count to five, the comment and the title
with it, and keeps the probe — but re-aimed at the row the table must never gain: the
`verify_progress` row is still caught by the row-content check, which is what the probe was always
protecting, so the `four rows` count and the `a verification row replaced the prose` check stay two
distinct assertions.

**`tests/factory-workflow.test.js`** extends:

- `COLUMNS` gains `host_progress` after `release_progress` and `host_review` after `release_review`,
  so work columns stay one band and review columns the next; the test's own title moves with the
  count. The graph resolves nineteen columns, then nineteen again after the rename.
- `PRESENTED` gains both, in workflow order, and the presentation assertion keeps checking that the
  declared set is exactly the columns carrying `new_status`.
- `ROUTES` gains `host_progress: ['host_review', 'blocked', 'spec_progress']` and
  `host_review: ['host_progress', 'blocked', 'done']`; `verify_review`'s entry swaps `blocked` for
  `host_progress`; `blocked`'s entry empties and its timeline sentence is pinned instead.
- A new walk case: `host_progress → host_review → done` ends assigned to the Reviewer, and
  `host_review` never names `awaiting_merge`.
- The completion-rule pin: `code-review` carries the rule's clauses; the four pull-request reviews
  and the two verdict reviews cite it; no column restates the rule's clause; `awaiting_merge` is
  described as the gate and keeps its colour; the guide's human passage cites the rule. The existing
  `merge completes this ticket` assertion moves from the column to the rule.
- The handled-column guard gains its one exception: a handled column's instructions name where the
  ticket moves, and `blocked` names the timeline instead — a fixed target there would be the
  enumeration this slice deletes.
- `COLUMN_SNAPSHOT` gains the two host rows in column order and its failure message stops saying
  `seventeen columns`; the loop contract compares that snapshot to the resolved workflow, so without
  it the graph change is red on the loop test rather than the graph test.
- The promotion pins move in stage 3 with the row and the sentences: both row counts in this file (the
  planner's literal four and the guide section's four), the two `four-row` matches, the `to-tickets`
  mapping match, and the drill pin — the last two read the new sentences, not a count.

**`tests/sync.test.js`** gains the two host keys in its step-key array and their declared status
rows with icon and colour; after the rename the same array and rows carry `agent_progress` /
`agent_review`.

**`tests/render-factory.test.js`** moves the promotion table's row count from four to five in stage
3, adds the fifth row to the five rows it matches and keeps the comparison of the guide's rows with
`roles/planner.md`'s — the two carriers are one table, so the count and the comparison have to move
together. Its delivery row moves from `in_progress` to `agent_progress` at the rename.

**`tests/migrations.test.js`** gains: a `map` event loads and validates; a malformed map (empty
pairs, a pair on another entity, a target neither declared nor mapped later, a source still
declared) blocks resolution before any platform read; and a sync that drops a workflow step with no
live map event is refused with a plan, while the same drop with the event threads the pairs and
reads back that no issue remains on the dropped key.

**What the checks must show at the released head.** `just validate` resolves the catalogue offline
with the ledger event present and reports no deployment reason. `just test` is green on a fresh
checkout, with the graph at nineteen columns, the promotion table at five rows, and the completion
rule asserted once. `just render-factory` rewrites nothing (`node scripts/render-factory.js --check`
reports the guide current), so the generated table, the graph and the provenance line match the
workflow file byte for byte.

## Live acceptance

`deployed-surface: none`, so the verified surface is the artefact on `main` at the release merge
sha, and the live graph is read back by `general` in the verification child. The expected snapshot:

- `just validate`, `just test` and the renderer's `--check` are green at the release merge sha, on a
  fresh checkout;
- the workflow resolves nineteen columns, `host_progress` is handled by `general` and `host_review`
  by the Reviewer, and the built-in keys no longer appear in the Factory's steps while remaining in
  Default;
- the promotion table carries five rows and the delivery row names the new work column;
- `just sync --dry-run` plans the two status declarations and the two retirements with their pairs,
  and the applied sync reports `configured` with the map recorded, and a read-back that lists no
  issue on either dropped key;
- the live workflow is read back with both host columns' handlers, edges, presentation and
  instructions, the five promotion rows in the synced planner prompt, and the seven bound projects
  unchanged;
- one drill timeline is archived, showing a host ticket promoted by its planned owner through
  `host_progress → host_review → done`.

The verification reports what it observed and what it could not reach; a line it could not run
becomes the verdict it deserves — `deployment` when the surface was not there, `unverifiable` when
the evidence could not be gathered — never a PASS by assumption.

## Out of Scope

The documentation migration, the image, the launcher and any `sbx` behaviour: owned elsewhere, and
this slice reads their result. A second-model or panel review of a host act; a gate or approval on
host work; a seeded-failure drill harness; a dashboard or scoreboard for lane usage; any change to
the platform's own handoff semantics (this is the catalogue's graph and prose, nothing the platform
enforces); and a UI surface for the host lane, since this repository has none.

## Proposed breakdown

Stage 1 is this spec child; its merge approves the spec and the set. Stage 2 is two children whose
declared budgets intersect in no file, so they run in parallel and each is green on its own head:
the graph child owns the workflow, the guide, the glossary's host-lane entry and the three graph
pins; the carriers child owns the shared line, the operator guide and the two contract pins.

Stage 3 is the promotion row, alone, and D13 states why it cannot be shared: the row is one table in
two files and is counted in three, and the graph child has to re-render the guide, so both stage-2
children would need `docs/factory.md`. A same-stage dependency is a slicing defect and the fix is a
distinct stage, so the row gets one — with the sentences that count the rows, the drill paragraph,
and every pin that reads them. Stages 4 to 6 are the capability, the rename and the dedup, in the one
order that keeps every sync safe. Stage 7 walks the new lane on a throwaway project, stage 8
releases, and stage 9 verifies the released surface. No child carries a dependency edge: the intra-
epic edges are the platform's stage barriers, and the one hard order — the map before any drop — is a
stage apart.

| Stage | Ticket | Blocked by | Planned owner | Delivers | `Touch` |
| --- | --- | --- | --- | --- | --- |
| 1 | This spec child | — | Planner | This document, ADR-0044, ADR-0045, the carrier inventory and the spec PR into the integration branch. | `docs/specs/`, `docs/adr/` |
| 2 | The host pair in the graph | — | Implementer | The two host steps with their exact text, the `verify_review` rebinding, the `blocked` dedup, the glossary's host-lane entry, and the graph and rendering pins. | `templates/workflows/factory.json`, `docs/factory.md`, `GLOSSARY.md`, `tests/factory-workflow.test.js`, `tests/sync.test.js` |
| 2 | Carriers: the host line and the operator guide | — | Implementer | The `host:` line's deletion, the human-lane boundary moved to `## Ownership` without repeating the general-seat sentence, the two seat assertions read from where the seat still is, the operator lane re-worded, and the inverted contract pin. | `shared/instructions.md`, `docs/apply.md`, `tests/contracts.test.js`, `tests/docs.test.js` |
| 3 | The planned-owner promotion row | — | Implementer | The fifth row in the planner's table and the guide's, the precedence sentence, the sentences that counted four rows, `to-tickets`' mapping, the drill paragraph that no longer bypasses the table, the glossary's two selector entries, and the five promotion-table assertions in the three pin files. | `roles/planner.md`, `docs/factory.md`, `GLOSSARY.md`, `skills/to-tickets/SKILL.md`, `tests/contracts.test.js`, `tests/factory-workflow.test.js`, `tests/render-factory.test.js` |
| 4 | The catalogue can retire a status | — | Implementer | The `map` event in the ledger and its schema, `--map` on the workflow write with a plan that carries the pairs and a read-back that no issue remains on a dropped key, the ledger's own prose, and the pins that a drop without a map is refused. | `migrations/`, `schemas/migration.schema.json`, `scripts/deployment.js`, `tests/migrations.test.js`, `tests/sync.test.js` |
| 5 | The rename to the agent columns | — | Implementer | `agent_progress` / `agent_review` replacing the built-ins in the Factory steps, the ledger event that maps them, the guards, the delivery row, the guide's references and the slicing skills' never-create list. | `templates/workflows/factory.json`, `migrations/changelog.jsonl`, `roles/planner.md`, `skills/to-tickets/SKILL.md`, `docs/factory.md`, `GLOSSARY.md`, `tests/factory-workflow.test.js`, `tests/sync.test.js`, `tests/render-factory.test.js` |
| 6 | One completion rule, one copy | — | Implementer | The rule's section in `code-review`, the six review columns citing it, the gate re-described, the guide's passages citing it, and the pins that fail a second copy. | `skills/code-review/SKILL.md`, `templates/workflows/factory.json`, `docs/factory.md`, `GLOSSARY.md`, `tests/factory-workflow.test.js` |
| 7 | Drill: the host lane on a throwaway project | — | `general` | A throwaway project bound to a copy of the workflow, one ticket in each lane including a host act promoted by its planned owner, both release exits, the epic state and an in-flight move of a human-mode ticket, archived when green: evidence only, no diff. | None — evidence, no diff |
| 8 | Release the host lane, the agent columns and one completion rule | — | Release | One squash onto `main` carrying every merged child, the two ADRs and the amended contracts, the full check at the release head, the integration branch deleted, and the apply path handed to `general` in place with the sync plan empty and the read-back recorded. | The union of stages 1 to 6 |
| 9 | Verify the released catalogue and the live lanes | — | `general` | The live read-back: nineteen columns with the host pair and the new work columns, handlers, edges, instructions and presentation, the five promotion rows in the synced prompt, the bound projects unchanged, no issue on either dropped key, and one archived drill timeline. | None — evidence, no diff |

The stage-7 drill and the stage-9 verification are published with the planned owner `general` and
promoted to `host_progress` and `verify_progress` respectively; the drill's promotion is the row
stage 3 adds, and it is the first ticket to use it. Stages 4 and 5 are a stage apart because the
second sync after stage 5 drops two statuses and is refused by the platform unless stage 4 has
landed.

## Further Notes

**Why the lane is a lane and not a hardening of `roles/general.md`.** A lane in this catalogue is a
column with a handler, which is how a ticket is dispatched; prose in a role file dispatches nothing
while the ticket sits in a column owned by another seat. ADR-0039 chose the column for verification
for the same reason, and the same eleven-word argument is not re-derived here.

**Why the evidence block is one comment and not a document.** A file would be a second artifact to
find, link and keep current, and the review reads the ticket anyway. The five fields are the minimum
a later reader needs to know what was run, where, and what changed — the same minimum the
verification lane already records.

**Why the map is a ledger event and not a flag on the step.** A one-time change described as
permanent state is state every later reader has to date-stamp: "this `from` applied in that release"
is knowledge that lives nowhere once the release is over. The ledger already carries that fact, is
already validated offline, and is already deleted once every workspace has passed the event.

**Why the completion rule had to move before the host lane could enter.** The graph's inability to
express "this lane completes without a merge" is what made `verify_review` look like an exception; a
second no-PR lane would have made it a pattern of exceptions. Stating the rule once — merge, gate,
or verdict — is what lets both lanes be ordinary.

**Reversibility.** Every judgement here is prose, two declared columns and one ledger event. The
columns can be deleted and their text reworded by an ordinary spec; the map event is deleted once
every workspace has passed it, and a workspace that syncs the rename back needs the reverse event,
which is the same capability. The one-way door is the retirement: once the Factory's tickets are on
`agent_*`, dropping the map from the ledger does not un-move them, which is why the capability ships
a stage before the rename that uses it.
