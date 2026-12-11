# One route table, seven positions and two templates

`integration: MIR-573` — forked from `main` at the spec sha. `issue: MIR-575` — the epic's stage-2
spec child (stage 1 was MIR-574, the dispatch drill), and the merge of its pull request into
`MIR-573` is what approves this document. The set
it publishes, every child `backlog` before that merge: MIR-582 (route machinery), MIR-583 (five
labels retire), MIR-584 (the seats cite the table, and a blocked reason becomes a property), MIR-585
(the graph replacement), MIR-586 (the release) and MIR-587 (the verification).

`deployed-surface: none`: this is a catalogue of prose, a workflow text, one data file and the pins
that read them, so the artefact is consumable on `main` at the release merge sha, and the
verification reads that sha rather than a URL.

Accepted 2026-12-10. Approval is the merge of this spec's pull request into the epic's integration
branch, which approves the spec and the published set together. Nothing in this document is edited
after that merge; a changed decision is a new spec.

## Problem Statement

**Every route the graph cannot express is prose, and nothing can fail it.** The Factory's statuses
each declare one handler, one `next` and one `back`. That is a route table until a route is
conditional, and four of the catalogue's busiest routes are: promotion (which lane, from which
label), the human gate (does this PASS merge or wait), the send-backs from that gate, and triage
(where does a parked ticket resume). Those four live in instructions — nineteen steps' worth, plus
five role files, the guide, and a route table inside a test file that pins prose targets by string
match. ADR-0004 chose that knowingly, because a column has three fields and a condition needs a
fourth.

**The model's price is a column per seat, per lane, per mode.** Nineteen steps carry fourteen
custom statuses. A new lane costs two columns, a guide row, a glossary entry and a route-table row
in two files: the host lane paid all five. A new mode costs twin columns, because a column cannot
branch on a label (ADR-0011). A lane whose deliverable is evidence needed its own status pair
because a column cannot complete without a merge (ADR-0039). And the two busiest columns had to be
replaced by declared twins because a built-in's description is false here and the platform refuses
to let the catalogue correct it (ADR-0045). Each repair was right inside the model. The model is
what charges for them.

**The role was never the graph's to carry.** Entering a status assigns its handler, so the assignee
already says whose turn it is; the graph re-encodes that as one handler per column, and then cannot
branch on it. Meanwhile the four conditional routes are decided by a run that already reads the
ticket — so the decision has an owner, and the graph is a second, incomplete record of it.

**And the dispatch mechanism was undocumented.** Shared `## Delivery` told every seat that a status
move hands the ticket to its handler. The drill (MIR-574, `host_review` verdict `pass`, on 0.14.3)
measured what actually starts a run, and the drill's second round (case g) measured the one this
slice now builds on: **a comment carrying one agent mention starts exactly one run for that agent**
— on a `handler: none` step, for a ticket that already holds that agent, and for a different seat
than the one holding it — while a member mention starts none. Everything else here follows from that
and from the drill's first round: `--no-start` starts nothing, and the record is in the issue state at
the instant the run exists because the record *is* the mention.

## Solution

Five moves. The first is the record; the other four are what it makes possible.

- **One table owns every transition** (ADR-0048, superseding ADR-0004). `(status, event) → (status,
  role)`, as a repository file, with `just route <ticket> <event>`, `just promote <epic>` and
  `just audit` as its only executors. A pair with no row is refused, and nothing else — not a role
  file, not a skill, not the guide, not a workflow instruction — may decide a transition.
- **Seven built-in statuses carry position only, and every step declares `handler: none`.** A status
  says where a ticket sits; the assignee says whose turn it is. A **suppressed** status write
  dispatches nothing — and a **bare** one starts one run for the seat already holding the ticket
  (case g4), which is why every write a recipe makes carries `--no-start` and why no seat writes a
  position by hand. The graph cannot route, and the table is the only thing that decides.
- **Every write is suppressed, and the record is the starter.** `status … --no-start` → role
  `--no-start` → the record comment, which on a `mention` row carries exactly one mention of the
  resolved seat. An agent mention starts the run and the record is its evidence, so there is no
  second artifact and no ordering question: the run exists because the record does. A member mention
  is the same link with one difference — it notifies and starts nothing (g2), which is precisely what
  the human gate needs: the member is clickable and notified, and no seat is launched.
- **Two templates become the only writer of a ticket body and a route record**, rendered by
  `just route`, with their shape and their word budgets pinned as data. A new seat writes the same
  body as every other seat.
- **The carriers shrink to match.** Five labels retire because nothing branches on a label; a
  blocked reason becomes a workspace property written by one route; the promotion table, the exit
  rule and the triage map stop being prose in five briefs and become rows. The guide stops
  describing a graph and describes a table.

## Non-goals

- **An orchestrator or a classifier.** `promote` and `audit` are recipes over data; the routed
  decisions are lookups. A classifier returns only if a case appears that `just` cannot express, as
  its own epic, with its provider question asked then.
- **Renaming `main`, the built-in statuses, or the repository's branch conventions.** Position is
  all the statuses carry; a name the platform refuses to let the catalogue correct is exactly what
  this slice retires.
- **Re-opening MIR-536.** Its host lane, evidence block and three verdicts become table rows; its
  `agent_*` rename (D8) and its six-lane `awaiting_merge` gate (D10) are superseded here and
  recorded as superseded, not re-litigated.
- **A second carrier of whose turn it is** — a `role:` field, a `delivers:` line, a per-ticket host
  declaration, a label family under a new prefix.
- **Rewriting historical tickets.** The reader accepts the capital and lowercase field forms and
  either heading case; the writer emits the lowercase field form and the all-caps titles, and the
  bodies already on the platform keep working. The case rule governs what the two templates render
  and what the epic's and the ticket's bodies show, not a body written before it; and it does not
  reach this spec's own headings, which keep the to-spec template's title case (`## Problem
  Statement`, `## Non-goals`) that `tests/factory-workflow.test.js` pins — a different carrier, owned
  by no child of this slice.
- **A workspace write before the release.** The children run on the current Factory; the workspace is
  written once, at the release, and rolled back by the previous `steps-file`.
- **New agents, squads, autopilots or wakes.** The five seats and the member seat are the whole
  vocabulary; nothing here adds a seat.

## Design

**The seam is the existing one: the repository is the rule and the pins are the enforcement.**
Nothing here adds a runtime. The table is a data file read by two recipes; the templates are two
repository files rendered by the same recipe that reads the table; the workflow file declares seven
steps with no handlers; and the parity test is one file whose assertions name the carriers they
read. So a reviewer reads a diff against a data file, two templates, a workflow and a set of
assertions — not against prose that promises a behaviour.

**The deletion test.** Delete the table and the four conditional routes are prose again, in five
briefs and a test file — the state this slice exists to end. Delete `handler: none` and the graph
becomes a second, partial route record that a status write can enforce, which is how a stale column
dispatches the wrong seat. Delete the record and the trigger goes with it: with the mention the record
*is* the starter, so there is no order to get wrong — the run exists because the record does, and a
run that began before it would have read the ticket as it was a moment earlier. Delete the templates and every
seat's body diverges by author, which is the state the five briefs are in today. Delete the parity
test and the table drifts from the workflow silently, because the platform will still accept a
status it does not know and the catalogue will still render.

**The existing pattern it follows.** The ledger: one append-only carrier for facts a name-keyed sync
cannot infer, validated offline, deleted once every workspace has passed it — the table and the
retirement map are the same shape. The verification lane (ADR-0039): evidence-only work becomes a
row, not a lane. The completion rule: a rule with one carrier that its callers cite. And the
`validate` recipe: offline, deterministic, failing closed before any live read.

**What is deliberately not built.** No fourth ticket section, no second evidence format, no
per-ticket route record outside the comment template, no parity test that reads a live workspace
(the live half is `just audit`, read-only, reported as evidence), no count of lanes or statuses in
prose, and no change to the Default workflow, which is the platform's and keeps accepting every
status it is handed.

## User Stories

1. As a planner, I want one table to be the whole route vocabulary, so that "what may happen next" has one place to read and one place to change.
2. As a planner, I want a new seat to cost a row, so that adding a lane stops costing two columns, a guide row and a second table.
3. As a planner, I want the status to carry position only, so that a status never lies about whose turn it is when the assignee changed.
4. As an implementer, I want the dispatch order to be a rule I follow rather than a sentence I interpret, so that the run I start reads the record I wrote.
5. As a reviewer, I want a route record with four machine-readable lines, so that I do not parse prose to learn where the ticket goes or where it came from.
6. As a reviewer, I want a fail to route back to the author's lane by name, so that a verdict never has to invent a target.
7. As a reviewer, I want the gate to be a position rather than a status of its own, so that `in_review` plus the member seat is the same fact as `in_review` plus me.
8. As a human seat, I want the assignment the platform makes when a ticket lands on me to start nothing, so that reading the gate is my move and not a run's.
9. As a human seat, I want the five state labels gone, so that no ticket carries a second opinion about its position.
10. As a human seat, I want a blocked reason that is exclusive, so that a ticket cannot carry two reasons at once.
11. As a general seat, I want a host act and a verification to be rows in the same table, so that neither needs a lane of its own.
12. As a release seat, I want the release route to be a row like any other, so that production promotion is not a special column graph.
13. As an operator, I want `just audit` to report drift read-only, so that a divergence is evidence rather than a failed gate.
14. As an operator, I want the whole workspace write to happen once, at the release, so that no run half-renames a live board.
15. As an operator, I want a rollback that is the previous steps file, so that the one big write has a known undo.
16. As an operator, I want the seven columns to be the platform's own, so that no custom status needs presentation the catalogue has to keep in step.
17. As a reviewer, I want the parity test to name every carrier it reads, so that "the rule has one home" is a failing test rather than a convention.
18. As a planner, I want the templates to be files with word budgets as numbers, so that a body that drifts is a red test and not a taste argument.
19. As a planner, I want the record comment to carry the instruction it used to carry as prose, so that a run's brief and its record are the same artefact.
20. As a reviewer, I want the retirement map to be one ledger event with a plan and a read-back, so that the fourteen keys move once and nothing is left on a dropped status.
21. As an operator, I want the ledger to refuse a drop without a map, so that the hard order is enforced by validation and not by memory.
22. As a verifier, I want a `blocked` ticket's reason to be a property the audit reads, so that the verification checks a value and not a label's presence.
23. As a planner, I want the epic's children to run on the graph they replace, so that the migration is proven by the thing being migrated.

## Implementation Decisions

**D1 — Seven position statuses, zero custom keys, and `handler: none` on every step.** `backlog`,
`todo`, `in_progress`, `in_review`, `blocked`, `done`, `cancelled`: all built-ins, no `new_status`,
no presentation the catalogue maintains. `todo` is the frontier — its turn, dispatched, before the
run has claimed it; `in_progress` is a run live; `in_review` is a verdict or a human merge owed. A
step carries no handler, no `next` and no `back`, so the workflow cannot route. ADR-0048 supersedes
ADR-0004 and amends 0011, 0039 and 0045 by number; the old files are not edited.

**D2 — One table, twelve events, and a refused pair.** The key space is the seven statuses crossed
with `promoted`, `claimed`, `delivered`, `pass`, `pass-nopr`, `merged`, `fail`, `changes`, `stuck`,
`cleared`, `accepted`, `abandoned`. A pair with no row is refused with the events that status
accepts. The fidelity rules the graph used to carry are rows now, so the table is total where the
graph was partial: the gate is `(in_review, pass) → (in_review, human)`, the author's send-back is
`(in_review, fail) → (in_progress, author)` and `(in_review, changes) → (in_progress, author)`, and
triage is `(…, stuck) → (blocked, planner)` / `(blocked, cleared) → (previous, previous)`.

**D3 — The role vocabulary is ten keys, and three are derived from one declared field.** `planner`,
`implementer`, `reviewer`, `release`, `general`, `human` and `none` are fixed; `owner` resolves to the
ticket's live assignee (promotion never changes who owns the work); `author` resolves to the role in
the `from:` field of this ticket's latest `delivered` record; `previous` resolves to the pair in the
`from:` field of its latest `stuck` record. Each derived role therefore reads **one named record kind
on this ticket** — not the timeline, not a scan, not a second store — and the field it reads is the
origin pair D5 requires. `human` resolves to the workspace's approval owner — the member seat the
live workflow's handler names — and every fixed role resolves through the catalogue's agent bindings.

**D4 — The record is the starter: one mention, on the rows that owe a mention.** Every write a route
makes is suppressed. `just route` writes the `to` status with `--no-start`, writes the row's `role`
with `--no-start`, then posts the record comment — and on a `mention` row that comment carries exactly
one mention of the resolved seat, rendered from it. What that mention does depends on the seat it
names: an **agent** mention starts the run — the platform enqueues one for the mentioned agent with
the comment as the run's evidence, so the record is in the issue state at the instant the run exists —
while the **member** mention on `pass` notifies and starts nothing (g2), which is the human gate. Both
are one mention of the row's own seat; only the agent one is a starter. That is the ordering the drill's first round bought
(record-then-assign puts the record in the state the run reads; assign-then-record does not), without
a second artifact and without an unsuppressed write.

Measured on 0.14.3, case g, on throwaway objects in a throwaway project:

- **g1** — one agent mention, on a `todo`-positioned, agent-held, `handler: none` ticket: **one
  run**, for the mentioned agent, attribution `source: delegation`, evidence
  `{kind: comment, ref_id: …}`.
- **g3** — the same write with a *different* seat mentioned (`in_review`, the implementer holding,
  the reviewer mentioned): **one run for the reviewer**. The mention dispatches, not the assignee, so
  a row never needs the seat to change.
- **g2** — one member mention: **zero runs**, and the mention itself still resolves and notifies (a
  member is not an agent, so there is no run to start). That is what lets `pass` carry a mention: the
  human gate is a seat a person is told about, never a seat the platform launches.
- **g4** — a status write *without* `--no-start` on an agent-held ticket: **one run**, evidence
  `issue_assignment`, no assignee change. The status write is therefore a working starter, and it is
  still rejected for a reason that is not "it does not work": the position write would have to come
  *after* the record, while the record names the position it was posted for. The mention removes that
  circle, because the trigger and the record are one artifact.

**g4 against the first round's case f, reconciled rather than waved away.** Case f wrote
`in_progress`, on a ticket whose assignee had just been written by a suppressed `assign`, and saw no
run over 24 seconds; g4 wrote `todo`, on a ticket whose assignee had been set at creation and never
written since, and saw one. The pair therefore does not settle the platform's rule — the two differ
in the position written and in whether a suppressed assignment preceded the write — and this spec
does not need it to. What the delivery must know is narrower and is measured both times: **a
suppressed write starts nothing**, which is why every recipe write is suppressed, and a bare write
*can* start a run for the seat already held (g4), which is why no seat writes a position by hand and
why the mention, not a write, is the starter. Whether a bare write bridges an unassigned ticket to
its assignee is left open, unrelied on, and named here so the next reader does not mistake the two
cases for the same measurement.

So `dispatch` has exactly two values:

| `dispatch` | the row's writes |
| --- | --- |
| `mention` | status `--no-start`, role `--no-start`, record with **one** mention of the resolved seat — the run starts, or, for the member seat, the member is notified and nothing starts |
| `none` | status `--no-start`, role `--no-start`, record with **no** mention — nothing starts |

`mention` is for the seven rows that owe a mention: `promoted`, `delivered`, `fail`, `changes`,
`stuck`, `cleared` and `pass`. What that mention does is decided by the seat it resolves to, not by
the row: an **agent** mention starts a run, the **member** mention notifies and starts nothing (g2).
Two of the seven always name an agent — `delivered` and `stuck` write the reviewer and the planner —
and one always names the member, `pass`; the other four name whichever seat their record resolves to:
`promoted` writes `owner` (the ticket's live assignee), `fail` and `changes` write `author` (the role
in the `from:` of the latest `delivered` record), and `cleared` writes `previous` (the pair in the
`from:` of the latest `stuck` record). So a gate-held ticket taken through `stuck --hold external` and
`cleared` returns to `in_review`/the member, and its mention notifies without starting anything — the
same is true of `fail` after a human lane's `delivered`. `none` covers `claimed` and the four
terminals: `claimed` is the run's own first write, so a mention there would start a **second** run for
the seat that is already working (g1 measured exactly that), and the terminals resolve to no seat at
all.

**One mention, in one place, of the row's own seat.** The renderer emits the mention only in the
`## NEXT` slot, only on a `mention` row, and only from the row's resolved seat — its link type and its
effect both follow that seat, so an agent mention starts a run and the member mention notifies. A
record with a second mention, a mention in `WHAT` or `EVIDENCE`, a mention of a seat the row did not
resolve to, or any mention on a `none` row is refused. That is the same
shape as the fence's grammar: one writer, one slot, and a parity assertion that fails a second copy —
a stray mention is a run nobody asked for, which is why it is refused rather than reviewed.

The two earlier mechanisms are dropped rather than kept as fallbacks. An unsuppressed assignment
started the run only when the seat changed, which the mention does not require (g3). The drilled
wakeup worked but needed an `--instruction-file`, because the record had to be handed across twice;
with the mention the record is the instruction. Neither is a second path — a fallback that is never
taken is a second mechanism nobody measures again.

Two rules survive from the earlier design. Every write stays `--no-start`, so no write can start a run
by accident and the mention is the only starter. And a member seat is mentioned rather than
dispatched: `pass` writes `role: human` suppressed and lets the record's member mention notify,
because a member mention starts nothing (g2) — the member is notified and clickable, and no seat is
launched.

**D5 — The record is a fence, and the fence carries both ends of the row.** The comment template
carries one fenced block of exactly four lines — `status:<to>`, `role:<role>`, `reason:<event>`,
`from:<from-status>/<from-role>` — with no space after the colon, no other keys and no prose inside
it. `status` and `role` are the pair the row writes, `reason` is the event name, and `from` is the
pair the ticket held before the row applied, resolved to the seat that actually held it, or `none`
when no seat did. The mention D4 dispatches with is *not* a fence field: the fence is the
machine-readable record of what was written, and the mention is a rendered line above it.

The fourth line is the origin the record has to carry, and it is not decoration: `author` and
`previous` are assignments back to a seat the ticket no longer holds, so that pair has to be written
down where the next run can read it. Reading it from the timeline instead would make every send-back and
every triage a history query, which is the second store the record exists to avoid. A record missing
a line, padded, carrying a fifth key, or writing `from` as anything but `<status>/<role>` or `none`
is refused by the renderer, so the fence has one grammar and the parity test can read it.

**D6 — Two templates, one writer, one case, and word budgets as numbers.** The issue body is
`repo:`/`branch:` first, then `## GOAL`, `## ACCEPTANCE`, `## NON-GOALS`. The comment is `## WHAT`,
`## EVIDENCE`, `## NEXT`, plus `## INSTRUCTION` when the step needs one.

The case is two rules, and they point opposite ways on purpose. **Section titles are UPPERCASE —
all caps**, because the gate read the lowercase form as badly paired with the prose beneath it and
asked for the titles to be lifted; `## GOAL`, not `## Goal`. **Keys stay lowercase**, because `repo:`,
`branch:`, `status:`, `role:`, `reason:` and `from:` are field names rather than titles, and the
writer's lowercase field form is already the one the catalogue emits.

Four carriers already spell a heading in title case — `shared/instructions.md`'s `## Handoffs` bullet
names the three review headings, `tests/contracts.test.js` and `tests/docs.test.js` each pin
`['## What', '## Evidence', '## Next']` against it, and `skills/to-tickets/SKILL.md`'s issue template
spells `## What` / `## Acceptance` — and every one of them flips to the all-caps spelling in the
same pass.
P6 compares bytes, so the spelling here is the only spelling: `## GOAL`, `## ACCEPTANCE`,
`## NON-GOALS`, `## WHAT`, `## EVIDENCE`, `## NEXT`, `## INSTRUCTION`.

Prose only under `GOAL` and `WHAT`; every enumerable claim a bullet. Budgets: `GOAL` ≤ 120 words,
`WHAT` ≤ 120, each `ACCEPTANCE` and `EVIDENCE` bullet ≤ 40, `ACCEPTANCE` ≤ 12 bullets, `NON-GOALS` ≤
8 bullets, `NEXT` ≤ 5 bullets, `INSTRUCTION` ≤ 200 words as bullets, and the comment ≤ 300 words
without its instruction. All are asserted by the parity test on rendered fixtures, so a budget is a
number a reviewer reads in a failing message.

**D7 — `just route`, `just promote` and `just audit` are the only executors.** `route` reads the
ticket's live status and applies the row, dispatch included; `promote` reads the live children and
applies `promoted` to the frontier — the lowest open stage whose predecessors are terminal —
skipping any child not in `backlog`, so a rerun is idempotent, writing each promoted child's `todo`
position and `owner` role with `--no-start` and then posting its record with the one mention that
starts it; `audit` reads the live workflow, labels, properties and open
tickets and reports drift, exiting non-zero, writing nothing. Each of the three takes `--dry-run`,
which prints the writes and the rendered bytes it would make. No seat's brief may call
`issue status` or `issue assign` directly for a transition: the recipes are the writer, and the
parity test asserts the raw calls appear nowhere in the briefs.

**D8 — `hold-reason` is the only holder of a blocked reason, and the two triage routes are its only
writers.** A workspace custom property, single-select, options `needs-info`, `needs-decision`,
`external`, `host-unreachable`. Declared in the catalogue beside the labels. It is set by `stuck` —
which refuses without `--hold <one of the four options>` — and cleared by `cleared`, because the row
declares its property operation rather than the recipe inferring one from the target status: a
cleared ticket that kept its reason would read as blocked while sitting elsewhere. Both writes
happen in the same transaction as the status and the assignment, and the sync and `audit` read the
value back. The three retired state labels' vocabulary moves here rather than disappearing: `needs-
info` was a label with zero uses and is now an option; `needs-triage` and `wontfix` are absorbed by
`blocked` plus a reason and by `cancelled`, because a position already says them.

**D9 — Five labels retire, and each deletion is two writes in one commit.** `ready-for-agent` (the
assignee already says it — 50 uses), `ready-for-human` (2), `needs-triage` (1), `needs-info` (0) and
`wontfix` (0 — `cancelled` is the status) leave `templates/default.json` and enter
`migrations/changelog.jsonl` as `{"kind":"retire","entity":"label","name":…,"note":…}`. Neither write
alone resolves: validation refuses a retire whose name is still declared, and the sync refuses a
deletion whose name is still in use and unretired. `bug` and `enhancement` stay as the category half,
unprefixed; the three epic flags (`has-human-implementer`, `has-human-release`, `has-loop`) and the
five wayfinder labels stay — ten names in all, the count the catalogue holds on the day this merges,
and P4 reads the set from the catalogue rather than from this paragraph.

P4's carriers change in one pass: the five catalogue entries, the five `retire` events, the injected
triage map (one string rendered into all five briefs from `scripts/config.js`) and
`tests/labels.test.js`. Two further carriers *name* a retired label in prose and are not P4's to see:
`skills/to-tickets/SKILL.md`, which applies `ready-for-agent` at promotion — that line is the one the
epics attribute to the planner, and it lives here, not in `roles/planner.md` — and
`skills/wayfinder/SKILL.md`, whose ticket vocabulary names it too. Both belong to the seats stage's
P3, because they are briefs rather than catalogue entries; naming them here is what keeps the
deletion from leaving a dangling name that no assertion reads. Promotion applies no label at all
after this slice, which is why the `to-tickets` line leaves rather than changing label.

**D10 — The retirement prerequisite is a hard order, and it is satisfied.** No stage may drop a live
status before the step-level `--map` capability ships; a drop without a map is refused with a plan
that names the missing pairs. MIR-540 is `done` — `--map` is threaded on the workflow write, and the
sync's read-back refuses a run where an issue still holds a dropped key — so the graph stage's drop
is authorized rather than waiting. The order still governs: if a consumer workspace syncs without
the capability, its sync fails closed with the plan, and the release does not proceed.

**D11 — The self-hosting order: one write, at the release, with a recorded rollback.** The epic's
children run on the current Factory, promoted by its promotion table, because the graph that routes
a ticket is the graph that was live when the ticket started. The release writes the workspace once:
the steps file, the label deletions, the property and the archived ADRs, in one sync. Before that
write the release records the live `steps-file`; the rollback is that file plus the reverse map, and
it is stated in the release child's body so a recovery needs no reasoning. Nothing runs the new
route against the board before the verification, which is the point of the release being last but
one.

**D12 — The parity test is one file with eight assertion names, one of them in two halves.** P1
status parity (P1a and P1b), P2 role parity, P3 prose parity, P4 label parity, P5 property parity, P6
template parity, P7 budget parity, P8 dispatch parity — nine assertion definitions across eight
names. Each is listed with its carrier and its stage below. A second test file that restates a row, a label
name or a budget is a finding: the table is the fixture, and the assertions read it rather than
copying it.

**D13 — The graph's pins move with the graph, and each pin belongs to the stage that turns it.** The
four files that assert the nineteen-step graph today — `tests/factory-workflow.test.js`,
`tests/contracts.test.js`, `tests/render-factory.test.js`, `tests/sync.test.js` — are rewritten by the
graph stage, not before it, and its own acceptance is `just validate && just test` green at that
head. The label stage owns the label pins, the seats stage the brief pins and the property pin, and
the machinery stage the table, template and budget pins.

P1 is two assertions, and the split is by what each can read rather than by convenience. **P1a** is
the table's own closure — `statuses` is exactly the seven built-in keys and no other status name
appears in it — so it reads no workflow and is green the moment the table lands, in the machinery
stage. **P1b** is the workflow's agreement — the resolved Factory's steps are exactly the table's
`statuses`, each `handler: none` with no `next`, `back` or presentation — and it can only be green
once the graph is replaced, in the graph stage. Neither half reads the other's carrier, so neither is
red on its own head and every assertion has one owner in the set.

**D14 — `deployed-surface: none`, and the live readback is the verification's.** The catalogue is
consumable on `main` at the release merge sha. `just audit` reads the live workspace, the workflow,
the label set and the property, and its report is the verification child's evidence: seven statuses
with `handler: none`, the five labels absent, `hold-reason` present, and one real ticket walked
through position → record-with-its-mention → run with the run it produced named.

## The carrier inventory

Measured on the repository at this spec's head. **Rule** is a prose carrier, **native** is something
the platform stores or acts on, **data** is read by a recipe, **guard** is a pin.

| Carrier | Kind | What changes |
| --- | --- | --- |
| `routes/table.json` (new) | data | The seven statuses, the ten role keys and the twelve-event key space, with each derived role's read declared on its row. The only route vocabulary. |
| `schemas/routes.schema.json` (new) | data | The table's shape: closed status set, closed role set, closed event set, closed `dispatch` set (`mention` \| `none`), and the one-mention rule, no unknown key, no duplicate pair. |
| `routes/issue.md`, `routes/comment.md` (new) | data | The two templates: all-caps section titles (`## GOAL`, `## WHAT`, …), lowercase keys, the four-line fence, and their budgets declared beside them. |
| `scripts/route.js`, `scripts/promote.js`, `scripts/audit.js` (new) | native | The three executors: render, two suppressed writes, the record with its one mention; the frontier walk; the live drift report. |
| `justfile` | native | Three recipes, `--dry-run` on each. |
| `templates/default.json` | native | Five label entries deleted; `properties` gains `hold-reason`. |
| `schemas/catalog.schema.json` | native | The `properties` block: name, type, description, options, closed shape. |
| `schemas/migration.schema.json` | native | Unchanged: `retire` already carries `name` and `note`. |
| `migrations/changelog.jsonl` | native | Five `retire` events for the labels; one `map` event for the fourteen custom keys. |
| `scripts/config.js` | native | The `properties` block resolves and validates; the injected triage map renders the two category labels only; a workflow whose steps are all `handler: none` is accepted instead of refused as having no handoff step. |
| `scripts/deployment.js` | native | Property declarations are planned, created, updated and read back like labels; the step write no longer emits a handoff for a step that has none. |
| `scripts/render-factory.js` | native | Renders seven nodes with no edges and no handler names; the columns table reads presentation only where a step declares it. |
| `templates/workflows/factory.json` | native | Seven built-in steps, `handler: none`, no edges and no `instructions`: 0.14.3 discards the field on a handler-less step, so the citation lives in the workflow's `description`. |
| `roles/planner.md` | rule | The promotion table and the freeze/reslice prose become citations of the table and the promote recipe; the loop section's route nouns follow. The `ready-for-agent` application is not here — it is in `skills/to-tickets/SKILL.md` — so this file loses a table, not a label. |
| `roles/implementer.md`, `roles/general.md`, `roles/release.md`, `roles/reviewer.md` | rule | Per-column prose becomes the row it obeys plus the citation; the `blocked` and back-status sentences become event names. |
| `shared/instructions.md` | rule | `## Delivery`'s "a status move hands the ticket to its handler" becomes the record-then-dispatch order and the citation; `## Handoffs` names the record fence, and its `## What`/`## Evidence`/`## Next` heading names flip to the all-caps spellings. |
| `skills/to-tickets/SKILL.md` | rule | The promotion mapping and the `ready-for-agent` line leave; the issue template is cited rather than restated, and its `## What` / `## Acceptance` titles take the all-caps spellings. |
| `skills/wayfinder/SKILL.md` | rule | Its ticket vocabulary still names a retired label; the name leaves with the seats stage's P3, since it is a brief rather than a catalogue entry. |
| `skills/to-spec/SKILL.md` | rule | The reslice paragraph cites the freeze row and the table. |
| `skills/code-review/SKILL.md` | rule | The exit rule names the events it chooses between (`pass`, `pass-nopr`, `merged`) and the citation. |
| `docs/factory.md` | rule + rendering | The generated graph and columns table; the promotion section becomes the table's rules; the gate, triage, `blocked` and the loop's route nouns follow; the guide cites the table instead of restating a target. |
| `GLOSSARY.md` | rule | `route table`, `position`, `event`, `record`, `hold-reason` and the seven position entries; the column, lane and mode entries retire with the columns. |
| `docs/adr/0004-…` | rule (immutable) | Not edited. Superseded by ADR-0048. |
| `docs/adr/0011-…`, `0039-…`, `0045-…` | rule (immutable) | Not edited. Amended by number in ADR-0048. |
| `docs/adr/README.md` | rule | Unchanged: the format and numbering rules already cover a superseding record. |
| `tests/parity.test.js` (new) | guard | P1a, P1b, P2, P3, P4, P5, P6 (byte comparison, the titles' case included), P7. |
| `tests/factory-workflow.test.js` | guard | `COLUMNS`, `PRESENTED`, `ROUTES`, `COLUMN_SNAPSHOT` and its message become the seven statuses with no edges; the walk cases become route-table walks; the two promotion-row counts leave with the row. |
| `tests/contracts.test.js` | guard | The `## Touch`/`## What` pins move to the all-caps `## NON-GOALS`/`## WHAT` spellings (seats stage, because the shared contract is what they read); the planner's promotion-row count leaves; the record fence replaces the completion-rule citation it read. |
| `tests/labels.test.js` | guard | Seven triage labels become two; the five retired names become absence assertions and their ledger events; the injected map's string changes. |
| `tests/migrations.test.js` | guard | The five retire events load and validate; a deletion without its event is refused; the map event covers every custom key the graph declares. |
| `tests/sync.test.js` | guard | The step-key array becomes the seven built-ins; the declared-status rows leave; a property declaration is created and read back. |
| `tests/render-factory.test.js` | guard | Seven nodes, no edges, no promotion table. |
| `tests/docs.test.js` | guard | Its three-heading pin — `['## What', '## Evidence', '## Next']` in the shared contract — flips to the all-caps spellings in the seats stage; the anonymous-catalogue pins are unchanged. |

Every entry is a *rule*, a *rendering*, a *native* carrier, a *data* file or a *guard*; no entry is a
second copy of a rule that already has a home.

## The exact text

The delivery tickets apply this text. A sentence that is here and not in the carrier is the defect;
a sentence in the carrier and not here is a finding.

### `routes/table.json`

Every set below is closed, and the schema refuses a member it does not declare:

- `statuses` — exactly the seven built-in keys, in board order.
- `events` — exactly the twelve names.
- `roles` — exactly the ten keys of D3. `assignee` takes one of four forms: `agent:<one of the five
  catalogue roles>`, `member:human`, `ticket` (the live assignee), or `record` with a `read` naming
  the record kind and the field it takes; `none` is `null`. `read.field` is `from`, because that is
  where D5 writes the origin.
- `routes[].from` — one status key or a list of distinct status keys.
- `routes[].event` — one event name.
- `routes[].to` — a status key, or the one derived target `previous`.
- `routes[].role` — one of the ten role keys.
- `routes[].dispatch` — required, `mention` or `none`: whether the record carries the one mention of
  the resolved seat — the starter on an agent seat, the notification on the member seat (D4).
- `routes[].property` — absent, or a `{ "name": "hold-reason", "op": "set" | "clear" }` object.
- Every `(from, event)` pair is unique; a pair with no row is refused rather than defaulted.

```json
{
  "schema_version": 1,
  "workflow": "factory",
  "statuses": ["backlog", "todo", "in_progress", "in_review", "blocked", "done", "cancelled"],
  "events": ["promoted", "claimed", "delivered", "pass", "pass-nopr", "merged", "fail",
             "changes", "stuck", "cleared", "accepted", "abandoned"],
  "roles": {
    "planner":     { "assignee": "agent:planner" },
    "implementer": { "assignee": "agent:implementer" },
    "reviewer":    { "assignee": "agent:reviewer" },
    "release":     { "assignee": "agent:release" },
    "general":     { "assignee": "agent:general" },
    "human":       { "assignee": "member:human" },
    "owner":       { "assignee": "ticket" },
    "author":      { "assignee": "record", "read": { "event": "delivered", "field": "from" } },
    "previous":    { "assignee": "record", "read": { "event": "stuck", "field": "from" } },
    "none":        { "assignee": null }
  },
  "routes": [
    { "from": "backlog",  "event": "promoted",  "to": "todo",        "role": "owner",    "dispatch": "mention" },
    { "from": "todo",     "event": "claimed",   "to": "in_progress", "role": "owner",    "dispatch": "none" },
    { "from": "in_progress", "event": "delivered", "to": "in_review", "role": "reviewer", "dispatch": "mention" },
    { "from": "in_review", "event": "pass",      "to": "in_review",   "role": "human",    "dispatch": "mention" },
    { "from": "in_review", "event": "pass-nopr", "to": "done",        "role": "none",     "dispatch": "none" },
    { "from": "in_review", "event": "merged",    "to": "done",        "role": "none",     "dispatch": "none" },
    { "from": "in_review", "event": "fail",      "to": "in_progress", "role": "author",   "dispatch": "mention" },
    { "from": "in_review", "event": "changes",   "to": "in_progress", "role": "author",   "dispatch": "mention" },
    { "from": ["todo", "in_progress", "in_review"], "event": "stuck", "to": "blocked", "role": "planner", "dispatch": "mention", "property": { "name": "hold-reason", "op": "set" } },
    { "from": "blocked",  "event": "cleared",   "to": "previous",    "role": "previous", "dispatch": "mention", "property": { "name": "hold-reason", "op": "clear" } },
    { "from": "in_progress", "event": "accepted", "to": "done",      "role": "none",     "dispatch": "none" },
    { "from": ["backlog", "todo", "in_progress", "in_review", "blocked"], "event": "abandoned", "to": "cancelled", "role": "none", "dispatch": "none" }
  ]
}
```

`previous` as a target is the one derived target, and it resolves to the pair in the `from:` field of
this ticket's latest `stuck` record. `author` resolves to the role in the `from:` field of its latest
`delivered` record. Both are reads of one named record on the ticket the recipe is already holding —
not of the timeline, and not of any other record — so no row depends on a history query, and no other
key, field or row reads a record at all.

### What each role means

| Role | Assignee | Means |
| --- | --- | --- |
| `planner` | the catalogue's planner agent | owns triage, the containers and the epic's acceptance |
| `implementer` | the implementer agent | authors a code slice as one pull request |
| `reviewer` | the reviewer agent | one independent verdict at the exact head; merges when the exit rule allows |
| `release` | the release agent | the release child, onto `main` |
| `general` | the general agent | the host seat: a host act, and a verification |
| `human` | the workspace's approval owner | the gate: a spec approval, and a `main`-based pull request under `has-human-release` |
| `owner` | the ticket's live assignee | promotion never changes who owns the work |
| `author` | the role in the `from:` field of the latest `delivered` record | the lane a review sends work back to |
| `previous` | the status and role in the `from:` field of the latest `stuck` record | triage returns the ticket where it stopped |
| `none` | no assignee | a terminal seat; nothing dispatches |

### `routes/issue.md`

```md
repo: {{repository}}
branch: {{branch}}

## GOAL

{{goal}}

## ACCEPTANCE

{{acceptance}}

## NON-GOALS

{{non_goals}}
```

`repository` is `<owner/name>`, `branch` is the epic's key for a delivery child and `main` for the
release and verification children. `acceptance` and `non_goals` are rendered as bullets. The two
field lines are keys and stay lowercase; the three titles are all caps.

### `routes/comment.md`

````md
## WHAT

{{what}}

## EVIDENCE

{{evidence}}

## NEXT

```route
status:{{status}}
role:{{role}}
reason:{{event}}
from:{{from}}
```

{{mention}}
{{next}}

{{instruction}}
````

`mention` renders exactly one line — the row's seat as a mention link, `[@<role>]` immediately
followed by its target, `(mention://agent/<id>)` for an agent seat and `(mention://member/<id>)` for
the member seat, with the id resolved from that seat — on a `mention` row, and nothing at all on a
`none` row. It is the record's only mention, and what it does follows the seat it names: the starter
where that seat is an agent — always on `delivered` and `stuck`, and on `promoted`, `fail`, `changes`
and `cleared` when their record resolves to one — and the notification where it is the member, which
`pass` always is and the other four are when their record resolves to the member. It sits outside the fence, which stays four keys. `instruction` renders the
`## INSTRUCTION` section and its bullets, and renders nothing — heading included — when the row needs
none. `next` is bullets: the move, the seat that makes it, and one sentence of the reason. The fence is exactly four lines, `key:value`, no space after the colon, and
no other key: `status` and `role` are the pair the row writes, `reason` is the event, and `from` is
the pair the ticket held before the row applied — `<status>/<role>`, or `none` when no seat held it.

### The three recipes

```
just route <ticket> <event> \
    [--what <text>] [--instruction <file>] [--dry-run] \
    [--hold <needs-info|needs-decision|external|host-unreachable>]
just promote <epic> [--dry-run]
just audit [--dry-run]
```

`route` resolves `(live status, event)`; on no row it exits non-zero and prints the events that
status accepts. It renders both templates into the process's output for review, then — unless
`--dry-run` — writes the `to` status with `--no-start`, writes the row's `role` with `--no-start`,
and posts the record comment, which carries one mention of that role when the row's `dispatch` is
`mention` and none when it is `none`. Every write is suppressed; an agent mention is the only
starter, a member mention notifies and starts nothing, and a record that would carry a second
mention, a misplaced one or a mention of a seat the row did not resolve to is refused before
anything is written. It then applies the row's declared `property` operation: `set` takes its option from `--hold` and refuses without one,
`clear` unsets the value, and a row with no operation leaves it alone. `stuck` therefore requires
`just route <ticket> stuck --hold <needs-info|needs-decision|external|host-unreachable>`, and
`cleared` takes no `--hold` and unsets whatever is there. `promote` walks `issue children`, takes the lowest
open stage whose predecessors are all terminal, and applies `promoted` to each child still in
`backlog`; it reports the children it skipped and why. `audit` reads the live workflow, the label
set, the property definitions and every open ticket, and reports each drift as one line
`<ticket or carrier>: <expected> ≠ <observed>`; it writes nothing and exits non-zero on any line.

### The graph the release writes

```json
[
  { "status_key": "backlog",     "handler": { "type": "none" } },
  { "status_key": "todo",        "handler": { "type": "none" } },
  { "status_key": "in_progress", "handler": { "type": "none" } },
  { "status_key": "in_review",   "handler": { "type": "none" } },
  { "status_key": "blocked",     "handler": { "type": "none" } },
  { "status_key": "done",        "handler": { "type": "none" } },
  { "status_key": "cancelled",   "handler": { "type": "none" } }
]
```

No step carries `instructions`. On 0.14.3 the platform discards a step's `instructions` whenever its
handler is `none` — measured on throwaway workflows across all three write paths, while the same
field persists on a step with a real handler — so a declared line would be a fact the workspace
cannot hold, and the release's readback would fail after the one-way write. The citation is not
lost: the workflow's own `description` names `routes/table.json`, every brief cites it, and the
guide renders it. The step carries no `next`, no `back`, no presentation and no handler, so the
platform's own column text is the only description it has.

### The map event for the fourteen custom keys

```json
{"kind":"map","entity":"workflow","name":"Factory","map":{"epic_progress":"in_progress","spec_progress":"in_progress","spec_review":"in_review","agent_progress":"in_progress","agent_review":"in_review","human_progress":"in_progress","human_review":"in_review","release_progress":"in_progress","release_review":"in_review","host_progress":"in_progress","host_review":"in_review","verify_progress":"in_progress","verify_review":"in_review","awaiting_merge":"in_review"},"note":"one table owns every transition; the positions replace the route columns"}
```

The epic's body says twelve; the graph declares fourteen, because the two host columns landed after
that paragraph was written. The count is the file's, and the assertion is that the set is empty
afterwards — not that it was fourteen.

### The five label deletions

One line each in `migrations/changelog.jsonl`, and the entry gone from `templates/default.json`:

```json
{"kind":"retire","entity":"label","name":"ready-for-agent","note":"the assignee already says it; the label carried no position"}
{"kind":"retire","entity":"label","name":"ready-for-human","note":"the assignee already says it; the label carried no position"}
{"kind":"retire","entity":"label","name":"needs-triage","note":"triage is the blocked position and its hold-reason"}
{"kind":"retire","entity":"label","name":"needs-info","note":"a blocked reason is the hold-reason option"}
{"kind":"retire","entity":"label","name":"wontfix","note":"cancelled is the status"}
```

### The property declaration

```json
"properties": {
  "hold-reason": {
    "name": "hold-reason",
    "type": "select",
    "description": "Why a ticket is blocked. Written only by the stuck route.",
    "options": ["needs-info", "needs-decision", "external", "host-unreachable"]
  }
}
```

### The promoted triage line

The one string rendered into all five briefs becomes:

```md
Triage labels (canonical role → workspace issue label): bug→bug, enhancement→enhancement. Every triaged issue carries exactly one category label; a blocked ticket carries its `hold-reason` property instead.
```

### `shared/instructions.md` — the dispatch order

The `## Delivery` bullet that says a status move hands the ticket to its handler becomes:

```md
- A transition is one route row: `just route <ticket> <event>` writes the position and the role with
  `--no-start`, then posts the record — and the record's one mention is what starts the run, or, for
  the member seat, what notifies without starting one. Every write is suppressed; the mention is the
  only starter. Never write a position, an assignee or a mention for a transition by hand.
```

## Testing Decisions

A test here pins a rule once, in the file that owns the carrier, and asserts absence where a rule
must not return. The prior art is the pin: the graph and its routes in
`tests/factory-workflow.test.js`, the shared and role text in `tests/contracts.test.js`, the ledger
in `tests/migrations.test.js`, the rendered guide in `tests/render-factory.test.js`, the label set in
`tests/labels.test.js`. The new file follows the same shape: resolve the fixture, read the data file,
assert the carriers against it.

**`tests/parity.test.js` — eight assertion names, P1 in two halves**, each written in the stage that
can make it green:

- **P1 status parity, in two assertions.** *P1a, machinery stage:* the table's `statuses` are exactly
  the seven built-in keys and no other status name appears anywhere in it — this reads the data file
  and no workflow, so it is green the moment the table lands. *P1b, graph stage:* the resolved
  Factory's steps are exactly the table's `statuses`, each `handler: none` with no `next`, no `back`
  and no presentation, and no custom status is declared anywhere in the catalogue. Each half names
  one carrier and one stage, so neither is red before its own stage has run.
- **P2 role parity.** Every `role` value and every `routes[].role` is one of the ten declared keys;
  the five agent keys resolve through the catalogue's bindings and `human` through the workspace's
  approval owner; `owner` is the one `assignee: "ticket"` form and `none` the one `null`, with no
  other key taking either; `author` and `previous` are the only two `assignee: "record"` reads and no
  third key declares one; no row names a role the catalogue does not bind. *Machinery stage.*
- **P3 prose parity.** No brief states a transition: `roles/*.md`, `skills/*/SKILL.md`,
  `shared/instructions.md` and the guide's authored sections contain no `→` route, no `next_status`,
  no `back_status`, no `ready-for-agent`, and each cites `routes/table.json`; the raw
  `issue status`/`issue assign` calls appear in no brief. The one exception is the guide's generated
  column table, which is a rendering. *Seats stage for the briefs, graph stage for the guide.*
- **P4 label parity.** The catalogue's label set is exactly ten names — two category labels, the
  three epic flags and the five wayfinder labels — and the assertion reads that set from the
  catalogue rather than from a list in prose; the five retired names appear in no catalogue entry
  each with one `retire` event; the injected map in all five briefs equals the rendered string; `bug`
  and `enhancement` remain and are still the only `triage: true` entries. P4 reads the catalogue, the
  ledger and the rendered map, so the two skills that name a retired label are P3's, not P4's. *Label
  stage.*
- **P5 property parity.** The catalogue declares exactly one property, `hold-reason`, `select`, with
  the four options in order; the sync creates it and reads it back; the string `hold-reason` appears
  as a writer only in `scripts/route.js` and the catalogue; the `stuck` row's `set` and the `cleared`
  row's `clear` are both read by the fixture, and a fixture ticket that leaves `blocked` through
  `cleared` carries no value afterwards. *Seats stage, with the `clear` assertion wired to whatever
  stage lands the `cleared` row, which is the machinery stage's table.*
- **P6 template parity.** Rendering the issue template and the comment template with a fixture
  ticket reproduces both files byte for byte, including the section titles' all-caps case, the
  fence's four lines, the one mention line and the omitted instruction section; the renderer refuses
  a fence with a fifth line, a missing `from`, a padded key or an unknown role, and a title in any
  other case than `## GOAL`/`## ACCEPTANCE`/`## NON-GOALS`/`## WHAT`/`## EVIDENCE`/`## NEXT`/
  `## INSTRUCTION`. *Machinery stage.*
- **P7 budget parity.** The fixture bodies meet D6's numbers, and each budget fails the test when
  exceeded by one word or one bullet. *Machinery stage.*
- **P8 dispatch parity.** Every row declares `dispatch` and it is `mention` or `none`; the seven
  `mention` rows are exactly `promoted`, `delivered`, `fail`, `changes`, `stuck`, `cleared` and
  `pass`, and no `none` row renders one; every write in the plan carries `--no-start`, so the mention is the only
  starter; the rendered record for a `mention` row carries exactly one mention, of that row's
  resolved seat, in the `## NEXT` slot, and a `none` row's carries none; the mention's link type and
  its effect follow that seat — an agent mention starts a run, the member mention notifies and starts
  none — with a fixture covering both cases on a row whose seat is dynamic (`cleared` back to the
  member, and `fail` after the member's own delivery); a fixture that adds a second mention, moves it
  into `WHAT`/`EVIDENCE`, mentions a seat the row did not resolve to, or mentions on a `none` row is
  refused before any write. *Machinery stage.*

**The four graph pin files move in one commit.** `tests/factory-workflow.test.js` reads seven steps
with no edges and walks the table's rows instead of the column graph; its nineteen-row
`COLUMN_SNAPSHOT` and the two promotion-row counts leave with the rows.
`tests/contracts.test.js` moves the issue-body headings to the all-caps `## GOAL`/`## ACCEPTANCE`/
`## NON-GOALS`, flips the shared contract's three-heading pin the same way, and moves the record to
the fence. `tests/render-factory.test.js` asserts seven nodes, no edges and no authored
promotion table. `tests/sync.test.js` asserts the seven built-in keys, no declared statuses, and a
property created and read back. `tests/migrations.test.js` asserts the five retires, the map's
completeness against the graph's custom keys, and the refusal of a drop without a map.

**What the checks must show at the released head.** `just validate` resolves the catalogue with the
five retires, the map event and the property, and reports no deployment reason. `just test` is green
on a fresh checkout with all nine of the parity test's assertion definitions present. `just render-factory --check`
reports the guide current. `just route --dry-run` on a fixture ticket prints the seven writes and
the rendered bytes without making one. `just audit` against a converged workspace prints no drift.

## Live acceptance

`deployed-surface: none`, so the verified surface is the artefact on `main` at the release merge
sha, and the live workspace is read back by `general` in the verification child. The expected
snapshot:

- `just validate`, `just test` and the renderer's `--check` are green at the release merge sha, on a
  fresh checkout;
- the Factory resolves seven steps, every one `handler: none` with no `next` and no `back`, and no
  custom status remains on it while the Default workflow still accepts every status;
- `just audit` reports no drift: every open ticket's status is one of the seven, every step has no
  handler, the catalogue's labels are the live ones, `hold-reason` exists with its four options,
  no `blocked` ticket lacks a value, and no ticket outside `blocked` carries one;
- the five retired labels are absent from the workspace and from every brief's injected map;
  `bug` and `enhancement` remain;
- one real ticket is walked through position → record-with-its-mention → run, and the run the mention
  produced is named in the report;
- the rollback carrier — the previous `steps-file` and the reverse map — is recorded on the release
  child.

The verification reports what it observed and what it could not reach; a line it could not run is a
gap with its class, never a PASS by assumption.

## Out of Scope

The documentation site, the image and the launcher: owned elsewhere, and this slice reads their
result. A second-model review of a route; a gate on a route; a per-workspace copy of the table; a
UI for it, since this repository has none; and any change to the platform's own handoff semantics —
the table is the catalogue's, and the platform keeps the three fields it always had.

## Proposed breakdown

Stages 3 to 6 are the delivery children, stage 7 the release and stage 8 its verification. Stage 1
was the dispatch drill (MIR-574, `done` on a `host_review` verdict of `pass`); stage 2 is this spec
child. Every delivered child is published in `backlog` with this project, its planned owner and its
`Repo:`/`Branch:` lines, and carries no dependency edge: the intra-epic edges are the platform's
stage barriers.

The order is a hard one and the table states why. The machinery child must land before the graph,
because the graph's steps cite the table and the parity test's workflow half (P1b) reads it, while the
machinery stage owns only the table's own closure (P1a). The label
child lands before the seats child, because the seats child rewrites the injected map's consumers
and a deletion without its ledger event is refused. The graph child lands after the seats child,
because the seats child's briefs cite the seven statuses the graph declares and its own check reads
a resolved workflow. The release then writes the workspace once, and the verification reads it back.

The lane each child is promoted into is the *current* Factory's promotion table — implementer to
`agent_progress`, release to `release_progress`, `general` to `host_progress` — because the children
run on the graph they replace (D11). The planned owner is what a fresh promotion reads, and it is
named here so the promotion is not inferred.

| Stage | Ticket | Owner | Delivers | `Touch` |
| --- | --- | --- | --- | --- |
| 3 | Route machinery: the table, three recipes and two templates | Implementer | The table as data with its schema and both property operations, both templates, `just route`/`promote`/`audit` with `--dry-run`, the role resolution including the two record reads, the per-row dispatch with its one-mention rule and its refusal of a stray mention, and P1a, P2, P6, P7 and P8. | `routes/`, `schemas/routes.schema.json`, `scripts/route.js`, `scripts/promote.js`, `scripts/audit.js`, `justfile`, `tests/parity.test.js`, `tests/support/` |
| 4 | Catalogue: five labels retire | Implementer | The five catalogue entries deleted with their five ledger retire events, the injected triage map's contents and sentence, and P4. | `templates/default.json`, `migrations/changelog.jsonl`, `scripts/config.js`, `tests/labels.test.js`, `tests/migrations.test.js`, `tests/parity.test.js` |
| 5 | Seats: the briefs cite the table, and a blocked reason becomes a property | Implementer | The five briefs and the shared contract rewritten to the rows they obey, the promotion table and the skills' route prose replaced by citations, `hold-reason` declared and synced, and P3's brief half with P5. | `roles/`, `shared/instructions.md`, `skills/`, `templates/default.json`, `schemas/catalog.schema.json`, `scripts/config.js`, `scripts/deployment.js`, `tests/parity.test.js`, `tests/contracts.test.js`, `tests/docs.test.js`, `tests/sync.test.js` |
| 6 | Graph replacement: seven positions, no handlers | Implementer | The Factory's steps as the seven built-ins with `handler: none`, the fourteen-key map event, the validator that accepts a handoff-less workflow, the renderer, the guide and the glossary, the four graph pin files, and P1b with P3's guide half. | `templates/workflows/factory.json`, `migrations/changelog.jsonl`, `scripts/config.js`, `scripts/render-factory.js`, `scripts/deployment.js`, `docs/factory.md`, `GLOSSARY.md`, `tests/factory-workflow.test.js`, `tests/render-factory.test.js`, `tests/sync.test.js`, `tests/parity.test.js` |
| 7 | Release the route table | Release | One squash onto `main` carrying every merged child, the two ADRs and the amended contracts; the workspace written once — steps, label deletions, property — with the previous `steps-file` and the reverse map recorded as the rollback; the integration branch deleted. | The union of stages 1–6 |
| 8 | Verify the released route table | `general` | The live readback: seven statuses with `handler: none`, no custom status, five labels gone, `hold-reason` present, `just audit` clean, and one real ticket walked through position → record-with-its-mention → run naming the run it produced. | None — evidence, no diff |

Six files are written by more than one serial stage, in this order: `templates/default.json` by two
(stages 4 and 5 — the labels, then the property), `migrations/changelog.jsonl` by two (4 and 6 — the
retires, then the map), `scripts/config.js` by three (4, 5 and 6), `scripts/deployment.js` by two (5
and 6), `tests/sync.test.js` by two (5 and 6) and `tests/parity.test.js` by four (3, 4, 5 and 6). In
every case the hunks are disjoint and the later child merges the base before review. No two children
in one stage share a file, so no stage holds a dependency its barrier cannot express.

The release child carries the same `Repo:` with `Branch: main` and only its instance; the
verification child is published last, in the final stage, with an empty budget and `Branch: main`,
and its promotion is to `verify_progress` whatever the epic's labels. `deployed-surface: none` for
both.

## Further Notes

**Why the table is data and not a recipe.** A switch in a script is a table with a grammar, and the
parity test would have to read the source. A JSON file is the fixture the test reads, the thing
`audit` compares, and the artefact a reviewer diffs: one row added, nothing else moved.

**Why the record is a comment and not a property.** A property holds one current value; a route
record is a history, and the two derived roles — `author` and `previous` — are read from it. The
comment is already the ticket's transcript, and a fenced block in it costs no new carrier.

**Why the human gate is mentioned rather than dispatched.** `pass` declares `dispatch: mention` and
its mention resolves to the member: the member is notified and given a clickable link, and no run
starts because a member is not an agent (g2). The alternative — `dispatch: none` — left the gate
silent, which is why the gate asked for the mention; the other alternative, a run for the member, would
mean a seat that reads the ticket and does nothing, which is the column this slice retires.

**Reversibility.** Every judgement here is prose, a data file and one ledger event. The table can be
amended a row at a time; the graph can be re-declared by an ordinary spec because its seven statuses
are the platform's own; the labels and the property come back by the same sync that removed them.
The one-way doors are the two the ledger owns: the map event moves live tickets and the retire events
delete live labels, so both are written once, at the release, with a plan and a read-back.
