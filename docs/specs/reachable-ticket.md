# The reachable ticket, the record line and the drift list

`integration: MIR-600` — forked from `main` at `02bd36e`. `issue: MIR-601` — the epic's stage-1
spec child, and the merge of its pull request into the integration branch approves this document
and the set it publishes. The set, each child by key and stage: MIR-601 and MIR-598 in stage 1,
MIR-592 and MIR-593 in stage 2, MIR-602 in stage 3, MIR-603 in stage 4, MIR-604 in stage 5, MIR-605
in stage 6, MIR-606 in stage 7. Every later stage was `backlog` when this pull request opened; the
stage-1 pair had already taken the `promoted` row, and that promotion is the one that started this
run.

`deployed-surface: none`: this is a catalogue of prose, route data, recipes and the pins that read
them, so the artefact is consumable on `main` at the release merge sha, and the verification reads
that sha rather than a URL.

Accepted 2026-12-11. Approval is the merge of this spec's pull request into the integration branch,
which approves the spec and the published set together. Nothing in this document is edited after
that merge; a changed decision is a new spec.

## Problem Statement

**A ticket can be fully described and still be unreachable.** Factory 2.0 made position, role and
the next row data, and it made the record carry its own dispatch. It left the entrance alone.
`backlog` dispatches nothing, and `just promote` reads one thing: an epic's children
(`scripts/promote.js:15-27`). So a ticket with no parent is not promoted, is not audited, and
nothing watches it — MIR-592, MIR-593 and MIR-598 were filed on 12-11 with a planned owner and no
parent, and each sat with zero comments and no pull request because no run was ever scheduled for
it. MIR-248 and MIR-490 have sat parentless in `todo` since 12-08, one still carrying the
`--until-status cancelled` rule ADR-0026 retired. Parentless is therefore permanent, and the only
door left for those tickets is a human who already knows they exist.

**Nothing writes the issue template, so its budgets are decoration.** `renderIssue` has exactly one
live call and it carries `enforce: false` under a comment saying the body is rendered for review and
never written (`scripts/route.js:410`). Every real body is freehand prose: the six children this
epic filed carry `## TRAPS` only because the heading was typed into each of them by hand, and the
three tickets it adopted carry no such heading at all. A template no writer emits is a suggestion,
and a budget nothing enforces is a number.

**The record states its transition up to four times.** `just route` defaults `--what` to the
transition, defaults `--next` to two bullets restating the transition and its reason, and renders a
four-key fence carrying the same pair (`scripts/route.js:28`, `:160-190`, `:380-383`). The mention
one line below the fence already names the role the `role:` key repeats. So the seat that reads a
record reads one transition four times, and the field a reader would edit is the field the parser
pins first.

**The wakeups were improvised because nothing declares them.** The 12-11 grilling sampled 17 tickets
and found 16 rules, 9 of them undeclared: six hand-made rules on one ticket, a bare fire-once rule
on another, and MIR-248's retired condition still enabled. A seat invented a second starter every
time a mention did not fire, because no document said which rules exist and `just audit`
(`scripts/audit.js`) never looked at one — it compares the workflow, the label set, the properties
and `hold-reason`, and reads tickets with `--fields identifier,status,properties` only
(`scripts/audit.js:71-88`).

The cost is one shape in four places: a ticket nobody can reach, a promotion that cannot see it, a
record whose one fact is stated four times, and a clock a seat invents to compensate.

## Solution

Close the door, state the record once, and make drift a report. Five moves, each a rule with one
carrier:

1. **One creator.** `just file` renders `routes/issue.md` with the budgets enforced and cannot emit a
   ticket without a parent and a stage. Every ticket is a child of the ticket that created it, so
   `just promote` is total over the tickets it can see.
2. **One record line.** The record becomes `**event** · from → to · mention`, the comment's first
   line. `role` is deleted; `from` stays because two rows read it. The fence and the restating
   defaults go with it.
3. **Three audit checks.** `just audit` names a parentless ticket, an undeclared wakeup, and a body
   that fails the renderer's own lint — no fourth oracle, and no schedule.
4. **A declared wake set.** Three members, written once in the shared contract and cited where a
   rule already lives. Any other rule is drift, and a failed hand-off is re-posted or re-routed,
   never re-armed.
5. **An unchanged table.** `routes/table.json`, the seven positions, the events and `handler: none`
   are exactly as delivered. Nothing in this slice writes a position, an assignee or a mention by
   hand.

What the five moves buy, in the order they fail today: a ticket is reachable because it cannot be
created without a parent; a promotion is total because it reads children; a record is one line
because the row is the line; a wakeup is drift because a set declares it; and the table is
untouched because none of this needed a new route.

## Non-goals

- **Any code.** No `just file`, no parser, no audit check, no table row. This ticket produces the
  document and its ADRs; the eight delivery children write the code against it.
- **Editing the route table, the seven positions or a step handler.** No event, no role key, no
  `dispatch` value and no `handler` changes.
- **Cutting or rewriting the five seat briefs.** One bullet joins the shared contract; the rest of
  the briefs move only where a sentence names the fence.
- **Re-rendering an existing body**, including the three adopted tickets and this epic's own.
- **Any schedule, autopilot, sweeper or fourth detector.** The audit is a recipe that runs inside
  runs.
- **Any work on the unrelated private projects** beyond the one re-triage ticket the kickoff
  already filed. MIR-248 and MIR-490 are neither cancelled nor rescued here.
- **Editing an accepted ADR.** The three decisions are new files that supersede or cite by number.

## Design

**The seam is the one this catalogue already has: a repository file is the rule and a pin is the
enforcement.** Nothing here adds a runtime, a service or a second artifact to keep in step. The
creator is a recipe over the template that already exists; the record is a renderer over the
template that already exists; the three checks extend the audit that already runs inside the
Planner's acceptance; the declared set is a paragraph in the contract every brief already renders.
So a reviewer reads a diff against a template, a table and a set of assertions.

**The deletion test decides each move.** Delete `just file` and a ticket can again be created
without a parent, so `just promote` stops being total and the audit's parentless line becomes
permanent drift. Delete the record line and `role` comes back as a second carrier of what the
mention already decides. Delete any one of the three checks and the drift list stops naming the
thing it was added for — a loose ticket, an invented clock, or a body that cannot be rendered.
Delete the declared set and "undeclared" has no definition, so the check cannot be written. Change
the table and the slice pays for a transition nobody asked for: the defects are reachability, a
record and a detector, none of which is a route.

**The existing pattern it follows.** The route table's own carrier rule (ADR-0048): one table, one
record format, one dispatcher, and every other statement cites them. The catalogue's one-copy rule
(ADR-0010): a rule that appears twice is a drift the next slice pays for. And the audit's own shape:
a report that writes nothing and exits non-zero on a line (ADR-0021 — the report is evidence, not a
gate that passed by assumption).

**What is deliberately not built.** No native issue template (the platform has none, so the recipe
is the writer), no `routes/verdict.md` (a verdict is the record line plus prose), no second
creation path and no `just ticket` alias, no fourth `deployed-surface` value, and no detector with
its own clock. A shape nothing enforces is a second truth.

## The five moves

### 1. One creator — `just file`

`just file` is the only creator of a ticket, and it cannot create a loose one: `--parent` and
`--stage` are required, so a missing parent is refused before any write (`scripts/file.js` today
does not exist; the recipe and its writer are MIR-602's). It renders `routes/issue.md` with the same
`renderIssue` the route already uses, but with `enforce: true`, so the four sections and their
budgets bind at creation instead of at review. It always writes `Repo:` and `Branch:`, takes the
planned owner as a required input, and completes with the platform's own create — `--project`,
`--parent`, `--stage`, `--assignee` — so the ticket arrives reachable and with its owner.

**Adoption is not a creation path.** A ticket filed before this epic is adopted by a parent write,
made once by the Planner; it does not re-enter the creator, and the creator cannot emit a ticket
with an absent parent. The three tickets this epic adopted (MIR-598, MIR-592, MIR-593) keep their
freestyle bodies, and the audit's body lint names them: they are the declared allowance, and the
set is closed because nothing can be created without `just file` after it lands.

### 2. One record line

The record is one line, and the line is the comment's first line:

```md
**delivered** · `in_progress/implementer` → `in_review` · @reviewer (mention://agent/<id>)
```

The template carries it as `{{record}}` and one optional `{{note}}`; `renderComment` composes the
line so the separator and the mention are absent on a `none` row. Nothing else survives: no
`## WHAT`/`## EVIDENCE`/`## NEXT`, no fence, no `role:`. The fence keys, the four-line rule, the
key order, the padding rule and the empty-value rule are deleted with the fence, and `parseRecord`
now reads line one. A comment whose first line is not a record is not a record, which is what makes
a quoted record below the line inert.

`from` stays, and it is load-bearing rather than decorative: `author` reads `delivered.from` and
`previous` reads `stuck.from` (`routes/table.json`), which is how a `fail` reaches the seat that
delivered and a `cleared` returns to the pair the ticket held before it was stuck. `role` goes
because the mention *is* the role: the resolved seat is written into the line, and the assertion
compares the mention's id with the seat the row resolved, so a record cannot name a role it does
not dispatch.

### 3. Three audit checks

`just audit` gains exactly three checks and no oracle:

- **parentless** — every open ticket with no parent whose owner is an agent seat is a line. A
  parentless ticket owned by the human seat is not: the human is the pull-based lane, whose tickets
  are driven by them and not by a promotion. Without that exemption the two private-project epics and the
  one re-triage ticket this slice files would be permanent audit lines.
- **undeclared wakeup** — every open ticket's rules are compared with the declared set, and a rule
  outside it is a line naming the rule. A disabled rule is not drift, and the loop's park rule is
  deliberately continuous, so neither is a finding.
- **body lint** — every live body is put through the renderer's own parser, and a body that fails
  it is a line by key. The lint shares the parser with `just file`, so the writer and the detector
  cannot disagree about what a valid body is.

The report keeps its existing shape — `<carrier or ticket>: <expected> ≠ <observed>`, one line per
drift, a stable order, nothing written, a non-zero exit on any line — and the three checks append
the ticket lines after the workflow, label and property lines. `inert` is not observable;
unreachable is, which is why there is no fourth check for a ticket that simply sits.

### 4. A declared wake set

Three members are declared, and that is the whole list:

- **cross-ticket conditions** — an `--until-*` rule on a ticket that waits for another ticket or a
  pull request;
- **the loop epic's two** — its park release and its heartbeat, one purpose each;
- **the reviewer's `pull_request: conflicts` watch**.

The set is written once, as a bullet in `shared/instructions.md`, which every one of the five seat
briefs renders; the guide and the skills that already explain one member cite the bullet rather
than restating the list. A hand-off that silently fails is re-posted with its mention, or routed
again — never re-armed. An invented rule is now a finding with a name, and the audit's second
check is what prints it.

### 5. An unchanged table

`routes/table.json` is exactly as delivered: seven positions, twelve events, ten role keys, the same
rows, the same `dispatch` values, the same `hold-reason` operations. This slice changes what a
record looks like and what a creation requires, not what a transition is. No step gains a handler,
no position is added or dropped, and no seat writes a position, an assignee or a mention by hand.
The parity test keeps asserting the table against the resolved workflow, and this slice's only
table-adjacent change is that its record fixtures change shape.

## Implementation Decisions

**D1 — Creation is the only door (ADR-0049).** `just file` is the only creator. Its required inputs
are `--title`, `--parent`, `--stage`, `--owner`, `--repo` and `--branch`; a missing parent or stage
is refused before any write. It renders `routes/issue.md` with `enforce: true`, so the four sections
and their budgets bind, and it creates the ticket with the project, the parent, the stage and the
planned owner in one call.

**D2 — The record is one line (ADR-0050).** `routes/comment.md` becomes `{{record}}`, a blank line
and `{{note}}`. `renderComment` composes the line from the event, the pair the ticket held, the pair
the row writes and the mention, where the pair is `status/role` or `none`, and the separator and the
mention are absent on a `none` row. The record is the
comment's first line. `FENCE_KEYS`, the fence, the four-line rule and the padding rules are
deleted; the parser reads line one; `role` is deleted; `from` is kept.

**D3 — The restating defaults go, and the note replaces them.** `--what`, `--next` and
`--instruction` are deleted. `--note` is the only prose input: one line, at most 25 words, refused
when it repeats the event token or the target token, and absent entirely when there is no note. A
verdict is the record line plus the prose the reviewing seat writes, and `routes/verdict.md` is not
built. A finding keeps its one-line form, `P2 — file:line: trigger; consequence; fix`.

**D4 — The issue template widens by exactly two things.** `## TRAPS` sits between `## ACCEPTANCE`
and `## NON-GOALS` (at most three bullets of at most 25 words, and `- none known` when there is
none), and acceptance is numbered `A1..An` with at most eight criteria, so a verdict can cite a
criterion instead of quoting prose. `Repo:` and `Branch:` stay, are always written, and are spelled
with the capital the six children this epic filed carry them with. The budgets are kept in
`routes/budgets.json` — GOAL 120 words, ACCEPTANCE 8 criteria, TRAPS 3 bullets of 25 words,
NON-GOALS 6 bullets, note 25 words — and enforced by `renderIssue`. The per-bullet cap on
acceptance is not carried: a criterion is a check, and the only per-line number this slice adds is
the note's.

**D5 — Three checks, no oracle (ADR-0051).** The parentless check exempts the human seat. The wake
check compares against the three declared members, accepts a disabled rule and the loop's
continuous park rule, and names a rule outside the set by its own mode and condition. The body lint
reuses the renderer's parser, so a live body is judged by the writer's own rules. All three append
ticket lines to the existing report; the report writes nothing, keeps a stable order and exits
non-zero on any line.

**D6 — The declared set is prose once and code once.** The shared contract carries the bullet every
brief renders; the audit carries the three names as its declaration. They are the only two copies,
and a pin checks that the same three are named in both, so the prose cannot drift from the
detector.

**D7 — The allowance is keyed, not a tolerance.** On the released workspace the audit's only lines
are MIR-248 and MIR-490 (parentless, agent-owned, deliberately not rescued) and the three pre-writer
bodies (MIR-598, MIR-592, MIR-593). Any other line is a finding, and a finding becomes a child of
the ticket that found it — never a repair inside an audit.

**D8 — The table, the positions and the handlers are untouched.** No event is added, no row moves,
no `dispatch` or `hold-reason` value changes, and no step gains a handler. `routes/table.json`,
`templates/workflows/factory.json`'s positions and the parity test's table assertions stand as
delivered.

**D9 — One head per pull request, and the base each acceptance names.** The integration branch
`MIR-600` is forked from `main` at `02bd36e`, and every pull request this set files heads its own
ticket's key. The spec and the delivery children base on `MIR-600`, because that is what their
acceptance requires. The three adopted tickets base on `main`, because that is what their published
acceptance names. The release child's pull request lands on `main`: its head carries the integration
branch's tree with `main` merged into it before review, and its squash is the release. The
verification opens no pull request, so it has no base.

**D10 — The record's own write is a declared placement, and stage 1 fixes it.** A comment-triggered
run cannot create a top-level comment on 0.14.3, so `just route` half-applies from such a run: the
position and the role land and the record is refused. MIR-598 makes the placement an input of the
row and pre-flights the refusal, which is why it shares stage 1 with this spec: the spec merge is
the first hand-off the next stages read, and a chain that cannot post its record cannot hand off.

**D11 — `deployed-surface: none`.** The artefact is the catalogue on `main` at the release merge
sha, and the live read-back is the verification child's own act. No fourth surface value is
invented for one release (ADR-0039's list is closed).

**D12 — The spec is frozen at its merge.** A changed decision is a new spec; a revision inside the
reslice window is a commit on this pull request's head. The three ADRs are immutable once accepted
and are cited by number, never edited.

## User Stories

1. As a Planner, I want a ticket to be creatable only as a child of the ticket that created it, so
   that no published ticket can sit outside a promotion.
2. As a Planner, I want the creator to refuse a body over its budget, so that a budget I declare is
   a rule rather than a suggestion.
3. As an Implementer, I want my ticket to carry `## TRAPS`, so that the trap I would otherwise walk
   into is written where I read it.
4. As a Reviewer, I want acceptance numbered, so that my verdict can cite `A3` instead of quoting a
   paragraph.
5. As a seat reading a record, I want the transition stated once, so that I know which line is the
   rule and which is prose.
6. As a seat posting a record, I want no field to fill in that the mention already says, so that a
   route row is one call and not five arguments.
7. As a Planner, I want a parentless ticket owned by an agent to be printed, so that the next loose
   ticket is found by a run instead of by a human who remembered it.
8. As a Planner, I want the human seat's parentless tickets exempt, so that a pull-based lane's
   tickets are not permanent drift.
9. As a Planner, I want an invented wakeup to be a line on the audit, so that "undeclared" has a
   definition and a failure is re-routed instead of re-armed.
10. As a Reviewer, I want a live body judged by the same parser that writes it, so that the two
    cannot disagree about what a valid body is.

## The carrier inventory

Measured on the repository at this spec's head. **Rule** is a prose carrier, **native** is something
the platform stores or acts on, **rendering** is generated from a source, and **guard** is a pin.
The child column names the ticket that owns each change; where one carrier takes two decisions in
two stages, both children are named and each owns a different sentence of it.

| Carrier | Kind | What changes | Child |
| --- | --- | --- | --- |
| `routes/issue.md` | rule | `## TRAPS` between `## ACCEPTANCE` and `## NON-GOALS`; `Repo:`/`Branch:` always written, and the two field lines capitalised from the carrier's `repo:`/`branch:`. | MIR-602 |
| `routes/budgets.json` | data | The four section budgets and the note's 25 words; the restating budgets go. | MIR-602 |
| `scripts/file.js` | native | The creator: required parent and stage, `renderIssue` with enforcement, one create. | MIR-602 |
| `justfile` | native | The `file` recipe. | MIR-602 |
| `scripts/route.js` | native | `ISSUE_HEADINGS` gains `## TRAPS`; the body lint is exported for the audit. | MIR-602 |
| `scripts/route.js` | native | The record parser, the renderer, the assertion, the deleted fence and defaults, the dead `enforce: false` path. | MIR-603 |
| `routes/comment.md` | rule | `{{record}}` and the optional `{{note}}`. | MIR-603 |
| `shared/instructions.md` | rule | `## Handoffs` names the line, not the fence; the declared wake set is one bullet. | MIR-603 (the line), MIR-604 (the set) |
| `GLOSSARY.md` | rule | The `record` entry states the line and the note. | MIR-603 |
| `docs/factory.md` | rendering + rule | The route-table and handoff passages name the line; the drill table cites the declared set. | MIR-603, MIR-604 |
| `scripts/audit.js` | native | The body lint is wired to the report; the three checks and the declared set. | MIR-602 (the lint), MIR-604 (the checks) |
| `scripts/promote.js` | native | Unchanged: the promotion applies the new record through `planRoute`. | — |
| `routes/table.json` | data | Unchanged, deliberately. | — |
| `tests/support/routes.js` | guard | The `fence`/`record` fixtures become the one-line record. | MIR-603 |
| `tests/parity.test.js` | guard | The template bytes, the budgets, the parser, the mention's placement, the `fail`/`cleared` targets, the creator's refusals. | MIR-602, MIR-603 |
| `tests/contracts.test.js` | guard | The audit's three checks, the exemption, the allowance, the declared set, the derived-role reads. | MIR-604, MIR-603 |
| `tests/factory-workflow.test.js`, `tests/docs.test.js` | guard | The two docs fixes in stage 2. | MIR-592, MIR-593 |

Every entry above is a rule, a rendering, a native carrier or a guard; no entry is a second copy of
a rule that already has a home.

## The exact text

The delivery tickets apply this text. A sentence that is here and not in the carrier is a defect; a
sentence in the carrier and not here is a finding.

### `routes/issue.md`

```md
Repo: {{repository}}
Branch: {{branch}}

## GOAL

{{goal}}

## ACCEPTANCE

{{acceptance}}

## TRAPS

{{traps}}

## NON-GOALS

{{non_goals}}
```

`ISSUE_HEADINGS` in `scripts/route.js` becomes `['## GOAL', '## ACCEPTANCE', '## TRAPS',
'## NON-GOALS']`, in that order, and `assertHeadings` refuses a template that carries one in another
case or out of order.

The two field lines are capitalised in the template: the carrier at this head spells them `repo:`
and `branch:`, while the six children this epic filed spell them `Repo:` and `Branch:`, and
MIR-602's acceptance names the capital. The reader is case-insensitive either way, so this is a
spelling of the carrier
rather than a new behaviour — named here because an unnamed change of the carrier is a finding by
this section's own rule.

### `routes/budgets.json`

```json
{
  "goal_words": 120,
  "acceptance_bullets": 8,
  "trap_bullets": 3,
  "trap_words": 25,
  "non_goals_bullets": 6,
  "note_words": 25
}
```

A body over any of these is refused, not warned about. `- none known` is one bullet and counts as
one.

### `just file`

```
file --title <text> --parent <ticket> --stage <n> --owner <seat> --repo <owner/name>
     --branch <base> [--goal <text>] [--acceptance <text>]... [--trap <text>]...
     [--non-goal <text>]... [--dry-run]
```

`--dry-run` prints the bytes it would create. A missing parent or stage is refused before any read
of the platform, and every budget failure is refused before any write. The create carries
`--project`, `--parent`, `--stage` and `--assignee`, and prints the created key.

### The record line

```md
**<event>** · `<from-status>/<from-role>` → `<to-status>` · <mention>
```

- `from` is the pair the ticket held before the row, written `status/role`, or `none` when the
  ticket held no seat.
- The mention is the resolved seat's chip — `(mention://agent/<id>)` for an agent seat, labelled with
  the seat's roster name, or `(mention://member/<id>)` for the member — and is written only on a
  `mention` dispatch row; a `none` row ends at the target status and carries no separator.
- The line is the comment's first line. A record quoted below prose is not a record.
- A note, when there is one, is the next non-empty line, at most 25 words, and it may not repeat the
  event token or the target token.
- Exactly one mention is allowed, and it is the one on the line: a second mention anywhere in the
  comment, a mention of a seat the row did not resolve, or any mention on a `none` row is refused
  before anything is written.

### `routes/comment.md`

```md
{{record}}

{{note}}
```

### `just audit`'s three checks

```
<ticket>: parent ≠ absent
<ticket>: declared wake set ≠ <mode> <condition>
<ticket>: body lint ≠ <the heading or budget that fails>
```

The expected half names the rule and the observed half names the fact, in the report's existing
shape. The ticket lines follow the workflow, label and property lines, in ticket-key order, and the
report still writes nothing and exits non-zero on any line.

### The declared wake set — `shared/instructions.md`, `## Handoffs`

```md
- A wakeup is only what wires tickets together, and three members are declared: cross-ticket
  conditions (`--until-*`), the loop epic's two (its park release and its heartbeat), and the
  reviewer's `pull_request: conflicts` watch. Any other rule is drift, and a failed hand-off is
  re-posted with its mention, or routed again — never re-armed.
```

The bullet is the set's one prose copy; the five briefs render it from this file, and the guide and
the skill that already explain one member cite it.

### The glossary's `record` entry

```md
**record** — the comment a route row posts: its first line states the event, the pair the ticket held
before the row and the pair the row writes, then the resolved seat's mention, and a note of at most 25
words below it says only what the line does not. It is both the row's
history and its dispatch: with every status write suppressed, the mention is what starts the run,
and it is the evidence that run reads. `from` is the pair the ticket held before the row, which is
what `author` and `previous` read.
```

## Testing Decisions

A test pins a rule once, in the file that owns the carrier, and asserts absence where a rule must
not return. The prior art is the pin that already exists: the templates and budgets in
`tests/parity.test.js`, the shared contract and the audit in `tests/contracts.test.js`, and the
record fixtures in `tests/support/routes.js`.

- **`tests/support/routes.js`** — `fence` and `record` become one fixture that renders the line, so
  every test that builds history builds the shape the recipe posts. (MIR-603)
- **`tests/parity.test.js`** — P6 renders both templates byte for byte and refuses a malformed line,
  a second mention, a padded key that no longer exists and a quoted record; P7 holds the four
  budgets and the note's 25 words and fails one word or one bullet over each; P8 asserts the mention
  sits on the line and only on a `mention` row; the record tests assert a `fail` reaches the
  `delivered.from` seed and a `cleared` returns to the `stuck.from` pair, through the line rather
  than the fence. The creator's cases land here: a missing parent is refused, a missing stage is
  refused, a body missing `## TRAPS` does not render, and a body one word over a budget is refused. (MIR-602,
  MIR-603)
- **`tests/contracts.test.js`** — the audit gains a case per check: a parentless agent-owned ticket
  is a line and a parentless human-owned ticket is not; a declared rule passes and an invented one
  is a line; a live body that fails the lint is a line; the three names in the code and in the
  shared bullet are the same three. The derived-role case reads the record line rather than the
  fence. (MIR-603, MIR-604)
- **`tests/factory-workflow.test.js` and `tests/docs.test.js`** — the two stage-2 docs fixes move
  their own pins: the completion-rule citation and the two `docs/apply.md` lane sentences. (MIR-592,
  MIR-593)
- **No new pin for the table.** `routes/table.json` is unchanged, so its existing assertion is the
  evidence that this slice did not route anything new.

**What the checks must show at the released head.** `just validate && just test` green on a fresh
checkout, with the record line rendered once, the four budgets enforced at creation, the audit's
three checks present, and the table's assertion unchanged. The repository runs no CI (ADR-0047);
these two commands are the check.

## Live acceptance

`deployed-surface: none`, so the verified surface is the catalogue on `main` at the release merge
sha, and the live reads are the verification child's own acts. The expected snapshot:

- `just validate && just test` green at the release merge sha on a fresh checkout;
- `just file --dry-run` on a real parent renders a body that passes the body lint, and a creation
  with no `--parent` is refused before any write;
- one live ticket's newest record is one line and that line is the comment's first line; the same
  text was posted by a comment-triggered run that completed its row in one call, and the run the
  mention started is named;
- `just audit` against the live workspace prints the workflow, label and property lines plus only
  the keyed allowance — MIR-248, MIR-490, MIR-598, MIR-592, MIR-593 — and exits non-zero on them;
- the guide and one live brief name the record line, and the live brief carries the declared wake
  set's three members;
- MIR-598, MIR-592 and MIR-593 are `done` with their bodies unchanged since adoption, and the
  release readback reports the catalogue and the workspace converged.

A line the verification could not run becomes the verdict it deserves — `deployment` when the
surface was not there, `unverifiable` when the evidence could not be gathered — never a PASS by
assumption.

## Proposed breakdown

Stage 1 is this spec child and the live break, together: the spec merge approves the set, and
MIR-598 makes the record's placement a declared input so the next stage's hand-off can post itself.
Stage 2 is the two docs repairs, which touch no file the rest of the slice touches. Stage 3 is the
creator, stage 4 the record, stage 5 the audit — in that order, because the audit's body lint is the
creator's parser and the record's line is what the fixtures build. Stage 6 releases and stage 7
verifies.

No child carries a dependency edge: the intra-epic edges are the platform's stage barriers, and the
one hard order — the parser before the lint that reuses it — is a stage apart.

| Stage | Ticket | Blocked by | Planned owner | Delivers | `Touch` |
| --- | --- | --- | --- | --- | --- |
| 1 | MIR-601 — this spec child | — | Planner | This document, ADR-0049, ADR-0050 and ADR-0051, the spec index, and the spec pull request into `MIR-600`. | `docs/specs/`, `docs/adr/` |
| 1 | MIR-598 — the record cannot be posted from a comment-triggered run | — | Implementer | The record's placement as a declared input, the refusal pre-flighted or ordered so a refusal leaves nothing half-applied, and one real row replayed in one call. | `scripts/route.js`, `tests/parity.test.js` |
| 2 | MIR-592 — the README still describes the retired column graph | — | Implementer | The README's Factory paragraph, the completion-rule citation in the review skill, and the pin that reads them. | `README.md`, `skills/code-review/SKILL.md`, `tests/factory-workflow.test.js` |
| 2 | MIR-593 — the apply guide names the wrong actor | — | Implementer | `docs/apply.md`'s split between what an agent runtime may write and what only the owner may. | `docs/apply.md` |
| 3 | MIR-602 — one creator, and the parent is not optional | — | Implementer | `just file`, the widened template, the budgets, the body lint shared with the audit, and their pins. | `justfile`, `routes/issue.md`, `routes/budgets.json`, `scripts/file.js`, `scripts/route.js`, `scripts/audit.js`, `tests/parity.test.js` |
| 4 | MIR-603 — the transition is stated once | — | Implementer | The record line, the one parser, the deleted fence and defaults, the two derived rows proven through the line, and the prose that names it. | `routes/comment.md`, `scripts/route.js`, `shared/instructions.md`, `GLOSSARY.md`, `docs/factory.md`, `tests/parity.test.js`, `tests/contracts.test.js`, `tests/support/routes.js` |
| 5 | MIR-604 — parentless, undeclared wakes and body lint | — | Implementer | The three checks, the human-seat exemption, the wake inventory against the declared set, and the set's one bullet with its pin. | `scripts/audit.js`, `shared/instructions.md`, `docs/factory.md`, `tests/contracts.test.js` |
| 6 | MIR-605 — release Factory 3.0 | — | Release | The catalogue, the ADRs and the contract squashed onto the integration branch and onto `main`, the workspace reconciled by `just sync`, and the readback that the released head is the one the workspace runs. | The union of stages 1 to 5 |
| 7 | MIR-606 — verify the reachable ticket, the record line and the audit | — | `general` | The live readback and one real chain replayed end to end from a comment-triggered run, with the allowance's keys quoted. | None — evidence, no diff |

## Further Notes

**Why the audit is a recipe and not a schedule.** A detector with its own clock is a second starter,
and this epic exists because a seat invented a second starter whenever a mention did not fire. The
audit runs inside a run that already happens — the Planner's acceptance — so it costs no new wakeup
and cannot dispatch anything. Its non-zero exit is evidence for that run, never a gate that passed
by assumption (ADR-0021).

**Why `role` went and `from` stayed.** A field is worth its line only if something reads it. `role`
was read by nothing: the mention resolves the seat, and the table's row decided it before the record
was written. `from` is read by two rows — `author` and `previous` — and without it a `fail` has no
target and a `cleared` has no pair to return to. The record therefore keeps exactly the fields a
reader or a row acts on, and the assertion proves them against the row it was planned for.

**Why the note is capped and the sections are budgeted.** A number with no writer is decoration; a
number with a writer but no enforcement is a suggestion. The creator enforces the section budgets,
and the note's 25 words are the one per-line number this slice adds, because the note's only job is
to say what the line cannot. A budget on bytes makes a seat write less, not smaller (ADR-0038), so
the note is refused for restating the line rather than merely for being long.

**Why the human seat is exempt and the allowance is keyed.** The human is the pull-based lane: their
tickets are driven by them, so a promotion finding them is not the mechanism that reaches them. The
allowance is different in kind: MIR-248 and MIR-490 are drift this epic deliberately does not
repair, and the three pre-writer bodies are drift nothing can create again. Both are named by key,
so an unlisted line is a finding rather than a tolerance.

**Reversibility.** Every judgement here is a template, a recipe, a report and a bullet of prose. The
creator can be removed by an ordinary spec, the record's shape can be widened the same way, and the
three checks can be deleted one at a time. The one-way door is the set's closure: once nothing can
be created without `just file`, the body lint has a dated boundary, and a later ticket that wants a
freestyle body has to say so in a new spec.
