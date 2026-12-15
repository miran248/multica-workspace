# Declared agent message surfaces: templates, recipes and free prose

`integration: MIR-829` — the epic's branch, cut from `main` at `161acbb` (MIR-807's release squash,
the head the kickoff read). `issue: MIR-830` — the epic's stage-1 spec child, iteration 1 of
MIR-829. The merge of this page's pull request into that branch approves this record and the set at
the end. The set: this child in stage 1, three delivery children in stages 2 to 4 (MIR-831,
MIR-832, MIR-833), and the closing pair — the verification MIR-834 in stage 5 and the release
MIR-835 in stage 6 — every later stage published `backlog` with its planned owner.

`deployed-surface: none`. The artefact is the catalogue on `main` at the release's merge sha: the
declared surface table, the templates under `routes/`, the new justfile recipes, the guide and
briefs that cite them, and the parity guard that holds them.

Accepted 2026-12-15. Approval is the merge of this page's pull request into `MIR-829`, which
approves the spec and the published set together. Nothing here is edited after that merge; a
changed decision is the next iteration's spec.

## Problem Statement

A run spends its first calls reconstructing the shape of its own output. MIR-769's acceptance run
took over four minutes and 44 tool calls, and calls 1–31 were orientation and reads before its
first write: it had no acceptance-comment template and no recipe around the readback decision, so it
read `roles/planner.md`, `docs/factory.md`, the spec, `routes/table.json` and
`scripts/readback.js`, then searched MIR-766's timeline for a prior acceptance comment to copy.

The gap is not only that comment. One declared surface — the transition record line — has a
template, a renderer, budgets and a parity test; the ticket body and PR body have templates too.
Every other contract-shaped message is improvised from prose spread across the carriers:

| surface | today |
| --- | --- |
| ticket body | `routes/issue.md` ← `just file` / `just epic` |
| PR body | `routes/pr.md` ← `just pr --body-file`; the `{{body}}` slot is run prose |
| transition record | `routes/comment.md` + `routes/table.json` ← `just route` |
| stage-close line | `scripts/close.js` (`close_lines: 1`) |
| candidate identity line | `scripts/verify.js` (`candidate: <head> tree <tree>`) |
| release readback / acceptance comment | fields computed in `scripts/readback.js`, no template, no recipe |
| verification / host-lane evidence comment | prose only ("five-field block"), no template file |
| Reviewer verdict comment | class parsed from the record note by `promote.js::verdictOf`, shape only in prose |
| kickoff comment, human-seat readback | prose only |
| loop iteration journal, park/stall, abandoned/cancelled record | prose only |
| finding comment (`P2 — file:line: …`) | stated in the brief, no template |

Two consequences follow, and they are the class this slice retires. A seat cannot tell a contract
shape from prose, so it reads the implementation or hunts the timeline for an example — the calls
the goal wants spent on the ticket. And every shape stated in two carriers drifts: the readback's
fields live in `docs/factory.md`, `roles/planner.md`, `scripts/readback.js` and the specs at once,
the evidence block in the guide, the briefs and two lanes' prose, the verdict in the guide, the
review skill and `roles/reviewer.md`. The human decision of 2026-12-15 is that ceremony is
documented once and, where the machine owns the fields, automated in `just`; a seat works on its
ticket, not on the shape of its own output.

## Solution

One declared surface table owns the inventory. Every agent-authored message surface — ticket body,
PR body, transition record, close line, candidate line, release readback and acceptance comment,
evidence block, Reviewer verdict, finding, kickoff readback, loop journal, stall comment,
cancelled-container record, the epic body's shaped parts, and the epic body's own prose — is one
row naming its class: a **template** with declared slots, a **recipe-rendered shape** whose machine
fields the justfile fills from live reads, or **explicit free prose** with its declared budget and
no shape. Every shaped surface has a template file under `routes/`; one renderer renders them, with
budgets beside the existing ones in `routes/budgets.json`, and `just validate` plus `tests/parity`
fail a missing template, a slot/renderer mismatch, a missing budget or an undeclared surface.

Four surfaces leave prose and become justfile recipes so no seat hand-transcribes a machine field:
`just readback <epic>` renders the release readback and the acceptance comment from the merge,
verified tree, host evidence and catalogue sync; `just evidence <ticket>` renders the shared
five-field evidence block for verification and host acts with the candidate line and timestamp
filled from reads; `just verdict <ticket>` renders the Reviewer verdict through the one route
executor; `just finding` renders the one-line finding. The existing surfaces keep their recipes and
templates and gain a row.

The free-prose boundary is stated once in the guide: the PR body's prose, the spec page and the
iteration journal narrative have no shape, only a declared budget, and no template may creep into
them. Every carrier that restated a shape — guide, glossary, shared contract, role briefs, skills —
cites the surface by its template or recipe name instead, so no rule has two homes and no run has
two rules to reconcile. The existing `routes/` template, renderer, budgets and parity-test seam is
extended, never replaced.

## Non-goals

- **No new runtime, renderer framework, service, dependency or schema language** — `scripts/`,
  `routes/` and the `justfile` are the layer; the existing config validation and route renderer
  carry the declaration.
- **No change to `routes/table.json` rows, positions or the record line** the table renders — the
  transition surface is registered in the new table, never rewritten.
- **No third-party skill or MCP import at run time** — external tool collections are evaluated in
  this spec only and nothing is imported or called by a seat in this iteration.
- **No shape imposed on surfaces declared free prose** — PR body, spec page, journal narrative and
  the epic body's narrative sections keep their state and style; only a budget is declared.
- **No new label, property, wake, position or human-gate change**, and no change to seat routing.
- **No repository other than `miran248/multica-workspace`** — `multica-sandbox` and the live
  workspace definitions are outside this slice.
- **No rewrite of merged records** — ADRs, merged specs, `CHANGELOG.md` and the retired rows stay
  read, never edited.

## Design

**One seam, extended.** The catalogue already declares data in `routes/` and `templates/`, validates
it through `scripts/config.js` against `schemas/`, renders message shapes through `scripts/route.js`'s
one template renderer with budgets from `routes/budgets.json`, and pins the result in
`tests/parity.test.js`. The change sits behind that seam: one declared surface table
(`routes/surfaces.json`, validated by its schema through the same loader `templates/declared.json`
uses), template files under `routes/` for every shaped surface, and one recipe in the `justfile`
per machine-filled surface rendering its template through the same renderer. Nothing adds a second
renderer, a second budget file, a second route mapping or a new runtime; the readback's field set
and agreement rule stay `scripts/readback.js`'s `READBACK_FIELDS` and `readbackDecision()`, which the
readback template's slots must equal.

**The deletion test.** After stage 2, deleting a row from the surface table must make the parity
suite fail for a template file the table no longer declares, and renaming a template placeholder
must fail the slot/renderer assertion. After stage 3, deleting a recipe from the `justfile` must
fail its surface row's assertion, and deleting the readback recipe must leave no other renderer of
the acceptance block — the Planner's run has nothing left to copy by hand. After stage 4, deleting
the guide's one boundary section must fail a bounded pin and leave a carrier instructing a shape
that has no second home. After the release, `just verify` and the release readback prove the
candidate's declared surfaces from the integration branch head, and the acceptance run uses the new
readback surface on this epic itself.

**The existing pattern each piece follows.** The declared surface table follows
`templates/declared.json`: one file, one closed schema, one loader, one validator, and a reader that
prints what it found. A recipe-rendered surface follows `just close` and `just verify`: read-only
where the existing gates write nothing, it names its inputs and output in its usage, prints the
complete bytes, refuses a missing input before printing, and pins a budget the render fails past
rather than truncating. The review/verdict row follows `just route`: the record line is rendered by
`routes/comment.md` through `route.js`'s planner, and the verdict recipe plans and applies the same
row rather than holding a second event mapping. The carrier cleanup follows the close line's
precedent, where the guide cites `docs/specs/the-close-the-runtime-delivers.md` § D2 instead of
restating the grammar.

**What is deliberately not built.** No template engine beyond `renderTemplate`'s `{{slot}}`
substitution; no generated conversation surface from Multica objects; no post-only "ceremony
daemon"; no validator over the platform's own message stream; no migration of historical comments;
no new route row, event, status, label, property or wake. The readback and evidence recipes print
the bytes and leave the comment write to the same rule every other agent comment uses.

## User Stories

1. As the Planner, I want every agent-authored surface declared once in a table, so I read one
   declaration instead of reconstructing a shape from scripts and old timelines.
2. As the Planner, I want the release readback and acceptance comment rendered by one recipe, so my
   acceptance run posts bytes whose machine fields it did not transcribe.
3. As the Planner, I want the recipe's agreement answer to decide the `accepted` row, so acceptance
   rests on the readback rather than on a seat's reading of it.
4. As the Planner, I want the kickoff readback templated, so the human-seat record is the same on
   every epic and cites the seat it read.
5. As the Planner, I want the iterations-ledger row and the loop charter's headings templated, so
   ledgers and charters stay comparable across epics without a seat reproducing them.
6. As the Planner, I want the stall comment and the cancelled-container record templated, so a park
   and a sweep name every fact the next run must read.
7. As the Planner, I want the readback recipe to write nothing, so composing the acceptance comment
   cannot move a ticket or post twice.
8. As the Implementer, I want the ticket body and PR body templates to stay the one carriers of
   their shapes, so I write prose only where prose is declared.
9. As the Implementer, I want the PR body's prose boundary declared once, so I do not hunt for a
   structure that deliberately does not exist.
10. As the Reviewer, I want `just verdict` to render the verdict comment and apply the row, so my
    class, criterion, remedy and commit land in the shape every recipe reads.
11. As the Reviewer, I want `just finding` to render the one-line finding, so every finding shares
    one line and no seat types its punctuation by hand.
12. As the Reviewer, I want the verification class to be read from the rendered record for every
    class, so the release gate never loses a verdict to a typo or a paraphrase.
13. As the Reviewer, I want the verdict template to carry evidence per criterion and the commands I
    ran, so a verdict has one shape on a PR, a candidate verification and a host act.
14. As the general seat, I want `just evidence` to render the shared five-field block with the
    candidate line and timestamp filled from reads, so verification and host evidence never keep
    two formats.
15. As the general seat, I want a missing observation field refused before anything prints, so an
    empty evidence comment never posts.
16. As the general seat, I want the candidate line rendered by `just verify`, so a head sha or tree
    sha is never typed by a seat.
17. As a maintainer, I want the surface table validated by `just validate` against a closed schema,
    so a malformed declaration fails before any run reads it.
18. As a maintainer, I want `tests/parity` to fail on a missing template, a slot/renderer mismatch,
    a missing budget key and an undeclared surface, so drift cannot land silently.
19. As a maintainer, I want every guard paired with the mutation that must fail it, so each check
    has a negative and none passes by absence.
20. As a maintainer, I want a fixture proving each template and recipe against its live shape, so a
    render is checked offline without a platform walk.
21. As a maintainer, I want the existing renderer, budgets and record line extended rather than
    replaced, so the surfaces that already work keep their contracts.
22. As a maintainer, I want a recipe's usage to name its inputs and output, so a seat never opens
    `scripts/` to use it and the trap that a template still costs a script read is closed.
23. As a maintainer, I want the free-prose boundary stated once and asserted from both sides, so
    nobody invents a shape for prose and no template creeps into a free-prose surface.
24. As a maintainer, I want every carrier to cite a surface by template or recipe name and restate
    no field list, so two carriers cannot diverge and one rule has one home.
25. As a maintainer, I want bounded citation pins with their negatives, so a reword does not fail
    the suite and a missing citation still does.
26. As a maintainer, I want the retired rows, record trees and merged records read and never
    rewritten, so superseded material keeps its text.
27. As the operator, I want a comparable stage measured by `just measure <epic>` to show fewer calls
    per run than the MIR-769 baseline, so the change is judged by the method already fixed.
28. As the operator, I want no live reading quoted in the catalogue, so the measurement lives once
    on the epic evidence and never becomes a second carrier.
29. As the operator, I want no new row, position, label, property, wake, dependency or gate change,
    so the slice stays inside the catalogue's existing contracts.
30. As the operator, I want the closing pair in the standard order: candidate verification reads
    the integration branch head before the release merges, and acceptance rests on the readback.
31. As the operator, I want external tool collections evaluated and not imported, so the vetted
    layer stays this repository's scripts and skills.
32. As a reader, I want the guide to carry one "Agent message surfaces" section stating the three
    classes and the free-prose boundary, so every other page cites it and none restates it.
33. As the next iteration, I want this spec to answer the parent's ten open items explicitly, so the
    approval covers each answer rather than leaving one to be guessed.

## Implementation Decisions

### D1 — One declared surface table is the inventory (item 1)

`routes/surfaces.json` (with a closed schema at `schemas/surfaces.schema.json`, validated by
`just validate` through the same loader seam as `templates/declared.json`) is the one inventory of
agent-authored message surfaces. A row declares:

- `id` — the surface's name, unique, and the name every carrier cites;
- `class` — `template`, `recipe` or `free-prose`, one of the three and never an open set;
- `carrier` — the writer, a `justfile` recipe name and its script, or the renderer for a template;
- `template` — the template file under `routes/` for a template or recipe row, absent for
  `free-prose`;
- `slots` — the placeholder names the template owns, each marked `machine` (a recipe fills it from
  reads) or `run` (the caller supplies it);
- `budgets` — the `routes/budgets.json` keys that bound the render, or the explicit no-ceiling
  answer `none`.

The rows, and nothing else, are the inventory:

| id | class | carrier today → carrier declared | template | machine vs run slots |
| --- | --- | --- | --- | --- |
| `ticket-body` | template | `just file`, `just epic` | `routes/issue.md` | run: repository, kind, goal, acceptance, traps, non_goals |
| `pull-request-body` | template | `just pr --body-file` | `routes/pr.md` | run: body (free prose), link |
| `transition-record` | template | `just route` | `routes/comment.md` + `routes/table.json` | machine: record; run: note; evidence bullets are appended below the template render, not a slot |
| `stage-close-line` | recipe | `just close` | `routes/close.md` | machine: close line |
| `candidate-identity` | recipe | `just verify` | `routes/candidate.md` | machine: candidate line, verdict word |
| `release-readback` | recipe | new `just readback <epic>` | `routes/readback.md` | machine: merge sha, merge tree, verified tree, equality, host candidate digest, installed digest, rollback target, catalogue sync, decision, findings |
| `evidence-block` | recipe | new `just evidence <ticket>` | `routes/evidence.md` | machine: ticket, candidate line (verification only), timestamp; run: commands run, host identity, state before, state after |
| `reviewer-verdict` | recipe | new `just verdict <ticket>` | `routes/verdict.md` + `routes/comment.md` | machine: record line, mention; run: class, criterion, remedy, commit, evidence per criterion, commands |
| `finding` | recipe | new `just finding` | `routes/finding.md` | run: severity, file, line, trigger, consequence, fix |
| `kickoff-readback` | template | Planner's kickoff | `routes/kickoff.md` | run: seat name, seat id, role, mode and labels |
| `iteration-journal` | free-prose | loop journal comment | — | no slots; budget key |
| `stall-comment` | template | heartbeat's stall comment | `routes/stall.md` | run: container, trigger, in-flight counts per phase, what was read |
| `cancelled-container-record` | template | cancelled sweep's record | `routes/cancelled.md` | run: container, children, merged, abandoned, reason |
| `iterations-ledger-row` | template | Planner's ledger edit | `routes/ledger.md` | run: iteration, spec child, stages, verdict and link |
| `loop-charter` | template | loop epic body | `routes/charter.md` | the six headings; run: the prose under each, plus the readback block |
| `spec-page` | free-prose | `to-spec` run | — | no slots; budget `none` |
| `epic-body-narrative` | free-prose | kickoff and Planner body prose | — | no slots; budget `none` |

The epic body is a body, so it is declared: its shaped parts are template rows
(`kickoff-readback`, `iterations-ledger-row`, `loop-charter`) and its narrative sections are
declared free prose beside the PR body, the spec page and the journal. A surface not in this table
is not a shape: no template file may exist for it, and no recipe may render it (D8).

### D2 — The three classes and the free-prose boundary (items 2 and 6)

- **template** — a fixed shape in a file under `routes/`; its `{{slot}}` set is the template's, the
  renderer fills it, budgets are enforced at render, and a caller that supplies a slot the template
  does not declare or omits one it does is refused. Template rows are `ticket-body`,
  `pull-request-body`, `transition-record`, `kickoff-readback`, `stall-comment`,
  `cancelled-container-record`, `iterations-ledger-row` and `loop-charter`. The `pull-request-body`
  template fixes only its wrapper — the prose slot first, the ticket's workspace link last — and
  declares its prose slot free prose; `loop-charter` fixes only the six headings and their order
  and declares the prose under them free prose.
- **recipe** — a template whose `machine` slots no caller fills: its justfile recipe reads the live
  values (the candidate line from the integration head and tree, the timestamp, the record line,
  the readback fields) and renders the whole message through the one renderer. The caller supplies
  only the declared `run` slots, each bounded by a budget, and a missing one is refused rather than
  rendered empty. `just verdict` additionally plans and applies the row the one route executor
  resolves, so the record line, mention, writes and their order remain the table's.
- **free-prose** — explicitly no shape: no template file, no slots, no renderer. A row carries a
  declared budget key: a word ceiling for prose a writer emits (the PR body's prose slot through
  `just pr`, the journal's narrative) or the explicit no-ceiling answer `none` where the
  repository's rule is that length is the author's judgement (the spec page, the epic body's
  narrative). A parity assertion fails if a free-prose row gains a template file or a template row
  gains a free-prose id; a carrier that teaches a template for one of them is a finding at review.

The free-prose boundary is stated **once**: the guide's one "Agent message surfaces" section names
the three classes, cites `routes/surfaces.json` and lists the free-prose surfaces by id. Every other
carrier cites that section or the surface itself and states no boundary of its own.

### D3 — The readback and acceptance recipe (item 4)

One recipe, `just readback <epic>`, serves both the release readback block and the acceptance
comment; there is never a second renderer of either. It reads: the release child's merged pull
request — the merge sha on the base branch and that commit's tree; the verification child's
recorded PASS and its verified candidate tree through the same read `just verify` uses; the host
evidence recorded for a host surface (candidate digest, installed digest, rollback target); and the
catalogue sync at the merged head through `just sync --dry-run`'s plan (converged, or the delta). It
passes those values through `readbackDecision()` and renders `routes/readback.md`, whose declared
slots equal `READBACK_FIELDS` plus the decision and the findings: the field block, the decision
(`accepted` or `not accepted`) and, on disagreement, every finding with both values kept. It prints
the complete acceptance-comment bytes and writes nothing — it moves no ticket, posts nothing and
applies no row. **The Planner fills nothing:** it posts those bytes unchanged as the acceptance
comment and, only when the recipe's decision is `accepted`, applies the `accepted` row through
`just route`. A mismatch keeps both values in the comment and no `accepted` row; the existing
remedy path files the next iteration's spec. This epic's own acceptance runs this recipe against
its own release (A6).

### D4 — The evidence recipe (item 5, first half)

`just evidence <ticket>` renders one five-field block for both the verification lane and the host
act, because the two lanes already share one format and a second would diverge. It reads what the
machine owns — the ticket's key and kind, the candidate line through the same integration-head and
tree read as `just verify` for a verification ticket (a host act carries no candidate line), and
the UTC timestamp — and it takes the observation fields from the run: the commands run and what
each returned, the host identity the act applied to, the state read before and the state read
after. A missing observation field is refused before any bytes print. It renders `routes/evidence.md`
through the one renderer at its declared budgets, prints the complete comment bytes and writes
nothing; the seat posts them and applies its lane's row. It is the one carrier of the block's field
labels: the guide and briefs cite it instead of describing the fields.

### D5 — The verdict recipe (item 5, second half)

`just verdict <ticket>` renders every Reviewer verdict through the one route executor and the one
renderer. It takes the verdict's own facts — the class (`pass`, `fail`, `changes` on a pull request;
`pass`, `defect`, `deployment`, `unverifiable` on a candidate verification; `pass`, `fail`,
`unreachable` on a host act), the failing criterion when not a PASS, the remedy (`rework` or
`requirement`) when a defect names one, the reviewed commit or exact head, evidence per criterion,
the commands run and what each returned, and the limits — and renders the comment as the record
line first (through `routes/comment.md` and `route.js`'s planner, with the one mention and the row
the table resolves for the ticket's state and the verdict's event) and the `routes/verdict.md`
block below it. It plans and applies the row through `route.js`'s existing plan/apply pair; it holds
no event mapping of its own and adds no row to `routes/table.json`. For a candidate verification the
class is written into the record note in the shape `promote.js::verdictOf` already parses, the
parser is not changed, and a fixture asserts the rendered comment reads back through `verdictOf` for
every class. `verdictOf` remains the release gate's one read.

### D6 — The finding recipe (item 5, third part)

`just finding` renders the one-line finding from `routes/finding.md`'s slots — severity, file, line,
trigger, consequence and fix — as `P2 — file:line: trigger; consequence; fix`. The severity
vocabulary is declared once in `routes/surfaces.json`; the shape this slice lays down carries the
value already stated and invents no new level. The recipe prints the line; `just verdict` and
`just route --evidence` embed lines rendered by the same renderer, so a finding is never typed by
hand and no second format exists. It does not post on its own: a finding lives in the review or
verdict comment or in a `just route --evidence` bullet.

### D7 — The existing surfaces are registered, not rewritten (item 4)

`ticket-body`, `pull-request-body`, `transition-record`, `stage-close-line` and `candidate-identity`
keep their current recipes, templates, renderers, refusals and budgets; each gains a row in the
declared table, and its existing budget key is that row's budget. `stage-close-line` and
`candidate-identity` gain a template file equal to the bytes their scripts already print
(`routes/close.md`, `routes/candidate.md`), with a line budget beside `close_lines`, and their
scripts read that template through the one renderer, so the slot/renderer parity holds for them as
for the rest. `routes/table.json` rows, positions and the record line rendered from
`routes/comment.md` do not change; the record stream is already the fixed point every other surface
now meets.

### D8 — The declared table's assertions and the parity guard (item 3)

`just validate` compiles `schemas/surfaces.schema.json` with the existing Ajv seam and refuses a
malformed table: an unknown class, a duplicate id, a missing carrier, a template row with no
template, a free-prose row with a template, a slot list that is not distinct, or a budget key absent
from `routes/budgets.json` (only the explicit `none` is admitted without a key). `tests/parity.test.js`
adds the surface guard, one helper driven by mutations so each failure is proved by the input that
must fail it:

1. **Missing template** — every `template` and `recipe` row's file exists under `routes/`; a row
   whose file is absent fails.
2. **Slot/renderer mismatch** — a template's placeholder set equals its row's declared slots, and
   each renderer supplies exactly the slots its surface declares; a renamed or extra placeholder
   fails.
3. **Missing budget** — every budget key a row names exists in `routes/budgets.json` and is
   positive, and the render fails one unit past it rather than truncating.
4. **Undeclared surface** — every `routes/*.md` template file is some row's template, every
   message-rendering recipe in the `justfile` is some row's carrier, and the renderer's closed map
   refuses a surface id the table does not hold; a new template, recipe or renderer id without a
   row fails.
5. **Free prose with a template** — a free-prose row has no template file and no template row
   claims its id; a template appearing for one fails.

### D9 — Fixtures and the live shape (item 7)

Each template and recipe has a fixture proving it against a captured live shape, and each positive
is paired with its negative: a slot omitted, one word or bullet over budget, a missing observation
field, a verdict of each class read back through `verdictOf`, a readback decision accepted and one
declined with both values kept. Recipe fixtures run against the platform double, so the whole
contract is proved offline with no live platform call. A fixture also asserts every surface row's
carrier is reachable from the `justfile` (or is a renderer the named recipe calls) and its usage
names its inputs and its output bytes — the operational form of the trap that a template which
still leaves a seat reading `scripts/` has not shortened the run.

### D10 — The measurement (item 7, last clause)

The method is unchanged: `just measure <epic>` prints the epic's five numbers, and the epic body
names MIR-769's acceptance run — 44 tool calls, most of them before the first write — as the
baseline. Candidate verification (D12) records the epic's block and compares the calls per run of a
comparable stage — one whose work these surfaces cover, a delivery stage and the acceptance readback
— with that baseline, and states the baseline and the new reading in one block. The reading lives
once on the epic's verification evidence and never in this repository (ADR-0010); this page and the
carriers quote no figure.

### D11 — Carriers cite the declared surface (item 8)

`docs/factory.md` gains one "Agent message surfaces" section: the three classes, the declared
table, and the free-prose boundary, stated nowhere else. Every carrier that today restates a shape
— `docs/factory.md`'s verification lane, host lane, `done has two scopes`, loop journal and
`Who moves what`; `GLOSSARY.md`'s entry terms; `shared/instructions.md`'s handoff bullet;
`roles/planner.md`, `roles/reviewer.md`, `roles/general.md`, `roles/release.md`; `skills/code-review`,
`skills/pr`, `skills/to-spec` and the other skills that name a message shape; `docs/apply.md` where
it describes an evidence or readback block — cites the surface by its template or recipe name and
restates neither the field list nor the layout. Bounded citation pins replace shape pins, each with
a negative, so a reword does not fail the suite and a missing citation does. The retired rows, the
record trees and merged records are read, never rewritten.

### D12 — The closing pair, the live walk and this epic's acceptance (items 7 and 9)

The closing pair is the catalogue's standard order: candidate verification at stage 5
(`Kind: verification`) reads the container's integration branch head — `MIR-829` — as the candidate
tree, and the release at stage 6 (`Kind: release`) is held in `backlog` until the verification is
`done` with a PASS naming the verified tree, then merges into `main` only. Verification runs offline
checks at the candidate tree — `just validate`, `just test`, every fixture — and a throwaway
project synced from the candidate tree for the live catalogue surface, walking the scenarios in the
`## Live acceptance` table and archiving and deleting its fixtures; no fixture needs a live platform
walk beyond that throwaway object. Its evidence is recorded through the new `just evidence` surface,
and the Reviewer's verdict through `just verdict`, so the slice is exercised by its own contract.
After the release merges, this epic's acceptance run uses `just readback <epic>` on its own release
and applies `accepted` only on the recipe's agreement: the new surface is proved on the slice that
defines it, and acceptance rests on the release readback.

### D13 — External tooling is evaluated, not imported (item 10)

The human decision of 2026-12-15 is recorded as an input: the catalogue's own `skills/` and
`scripts/` are the vetted layer; external skill collections, workspace skills and platform MCP tools
are evaluated in this spec only and nothing from outside is vendored, imported or called by a seat
in this iteration. The templates and recipes live in `scripts/`, `routes/` and the `justfile`
because they need the checkout's files, git trees and the offline suite, which a runtime workspace
skill does not carry; the catalogue syncs by name and stays the one deployable unit. A later
evaluation that wants an external tool vendors it into this repository first.

### The open items, answered

| # | Question | Answer |
| --- | --- | --- |
| 1 | The surface inventory | Seventeen rows in `routes/surfaces.json` from the ticket body through the epic body's shaped parts and narrative (D1) |
| 2 | The template/recipe/free-prose boundary | Three closed classes: template with declared slots, recipe with machine slots filled by `just`, free-prose with a declared budget and no shape (D2) |
| 3 | The declared surface table's file, schema and assertions | `routes/surfaces.json` + `schemas/surfaces.schema.json`, validated by `just validate`; parity fails missing template, slot mismatch, missing budget, undeclared surface, template on free prose (D1, D8) |
| 4 | The accept/readback recipe | `just readback <epic>` serves both block and acceptance comment, reads merge/tree, verified tree, host evidence and sync through `readbackDecision()`, prints the bytes, writes nothing, and the Planner fills nothing (D3) |
| 5 | The other machine-field recipes | `just evidence <ticket>` for the shared five-field block; `just verdict <ticket>` through the one route executor; `just finding` for the one-line finding (D4, D5, D6, D7) |
| 6 | The free-prose declaration | A `free-prose` row with a declared budget key or explicit `none`, no template file and no slots; the boundary is stated once in the guide and guarded from both sides (D2, D11) |
| 7 | The parity and fixture contract, and the call-count test | Mutation-driven parity helper; live-shape fixtures with a negative each; usage-names-inputs fixture; `just measure <epic>` on a comparable stage against MIR-769's baseline recorded on the verification evidence (D8, D9, D10) |
| 8 | The carrier cleanup | Guide, glossary, shared contract, role briefs, skills and apply guide cite the surface by name; bounded citation pins with negatives; retired rows and record trees untouched (D11) |
| 9 | The scope of the closing pair | Standard pair: stage 5 candidate verification on the integration head, stage 6 release held until PASS; offline suite plus a throwaway project synced from the candidate tree; this epic's own readback proves the new surface (D12) |
| 10 | The external-tooling evaluation | Recorded as an input: evaluate, do not import; the vetted layer is this repository's `skills/`, `scripts/`, `routes/` and `justfile` (D13) |

## Testing Decisions

The repository runs no CI (ADR-0047), so the offline suite is the regression home and candidate
verification is the live read on the candidate tree.

- **Good tests compare the bytes and the decision a reader sees**: the comment a recipe prints for
  a live-shaped input, the refusal for a missing slot or a missing observation field, the
  `verdictOf` answer for each rendered class, the `accepted` or declined readback with both values
  kept, and the parity helper's failure for each declared mutation. Not private helpers, not a whole
  page quoted back, and never a live reading.
- **Prose pins are bounded and cite rather than quote**: the guide's boundary section, each
  carrier's citation of a surface name, and the free-prose ids are asserted by presence and
  citation; the restatements are removed, not reworded into new pins.
- **Every guard gets a negative**: a missing template, a renamed placeholder, an extra placeholder,
  a budget key absent from `routes/budgets.json`, a new template file outside the table, a recipe
  missing from the `justfile`, a free-prose row beside a template, one word or bullet over budget,
  a missing observation field, each verdict class not read back, and a declined readback.
- **Which modules are tested**: the declared surface table and schema through `scripts/config.js`'s
  validation; the extended template renderer and slot check in `scripts/route.js`; `scripts/close.js`
  and `scripts/verify.js` reading their templates; the new readback, evidence, verdict and finding
  recipes (with `scripts/readback.js`'s `readbackDecision()` and `promote.js`'s `verdictOf`
  unchanged); `tests/parity.test.js`, `tests/contracts.test.js`, `tests/factory-workflow.test.js`,
  `tests/docs.test.js` and a new surface-parity fixture beside them.
- **Prior art**: `tests/parity.test.js`'s template byte-for-byte render and budget-boundary tests
  (`P6`, `P7`), its `readbackDecision()` and `verdictOf` fixtures, its platform double, and
  `tests/contracts.test.js`'s bounded prose and retired-term pins.
- **What the suite cannot prove**: that a recipe's printed bytes survive posting to the live
  platform as the comment a run reads back, that a throwaway project synced from the candidate tree
  shows the same surface, and that a comparable-stage `just measure` reading falls against the
  baseline. Those are candidate verification's rows in `## Live acceptance`.

## Live acceptance

Run on the candidate tree at the integration branch head and recorded on the verification ticket;
the acceptance readback is recorded on the epic with the release's merge evidence.

| Scenario | Shape | Expected evidence |
| --- | --- | --- |
| the declared table and suite | the candidate checkout at the integration head | `just validate` and `just test` are green; every template and recipe fixture renders its live shape; each mutation fails its guard |
| the free-prose boundary | the guide, glossary, briefs, skills and the declared table | the three classes and the boundary read once; no free-prose surface owns a template file; no carrier restates a field list |
| the machine-field recipes | the candidate checkout and the platform double | `just readback`, `just evidence`, `just verdict` and `just finding` print their complete bytes with no field a seat transcribed; a missing input refuses before printing |
| a live throwaway surface | a throwaway project synced from the candidate tree | a ticket body, verdict comment and evidence block posted from the candidate's templates are read back on the platform; fixtures are archived and deleted |
| the comparable-stage measurement | this epic and the MIR-769 baseline | `just measure <epic>` records the epic's five numbers and a comparable stage's calls per run is lower than the baseline; the block names both readings and lives once |
| the closing readback | this epic's own release on `main` | `just readback <epic>` prints the merge tree equal to the verified tree and the catalogue sync converged; the acceptance comment is those bytes and `accepted` applies only on the recipe's agreement |

## Out of Scope

- **A new runtime, renderer, schema language, service, external package or dependency** — the
  existing `scripts/`, `routes/` and `justfile` layer carries the declaration and the renders.
- **Any change to `routes/table.json`, the record line, the seven positions or the twelve events** —
  the transition surface is read and registered, never edited.
- **Any third-party skill, workspace skill or MCP import at run time** — external tooling is
  evaluated and recorded as an input only.
- **Any shape for the surfaces declared free prose** — PR body prose, spec page, journal narrative
  and the epic body's narrative sections keep a budget and no structure.
- **Any repository other than `miran248/multica-workspace`**, any live workspace definition, and any
  change to labels, properties, wakes, seat routing or the human gate.
- **Rewriting merged ADRs, specs, `CHANGELOG.md` or the retired rows** — the record trees keep
  their text and are excluded from the residue scan.
- **Re-deciding the Multica 0.15.1 alignment** — the floor, the platform workarounds and the
  seven-position decision are read as released.

## Proposed breakdown

Iteration 1 of [MIR-829](https://multica.ai/miran248/issues/MIR-829). Stage 1 is this spec child;
its merge approves the spec and the set. Stages 2 to 4 are the three delivery children, and stages 5
and 6 are the closing pair — candidate verification then the release — in the standard order.
Every child is published `backlog` by this run, with its `Repo:`, its `Kind:`, its planned owner,
its stage and its `## NON-GOALS`; no child carries a `Blocked by` edge because there is no
cross-slice dependency epic to name.

| stage | ticket | owner | Blocked by | delivers | check |
| --- | --- | --- | --- | --- | --- |
| 1 | [MIR-830](https://multica.ai/miran248/issues/MIR-830) — Spec: agent message surfaces — templates, recipes and free prose | planner | — | this page and the published set | this pull request merged on [MIR-829](https://multica.ai/miran248/issues/MIR-829) |
| 2 | [MIR-831](https://multica.ai/miran248/issues/MIR-831) — Surfaces: the declared table, templates and parity guard | implementer | — | the declared surface table and schema, a template for every shaped surface, the new budgets, and the mutation-driven parity guard (D1, D2, D7, D8, D9) | `just validate`, `just test` green at the opened head; each mutation fails its guard and every new template renders at budget |
| 3 | [MIR-832](https://multica.ai/miran248/issues/MIR-832) — Recipes: render the machine-field surfaces | implementer | — | `just readback`, `just evidence`, `just verdict` and `just finding` with their budgets, usage and fixtures (D3, D4, D5, D6, D9) | `just validate`, `just test` green at the opened head; each recipe prints its complete bytes and refuses a missing input; `verdictOf` reads every class |
| 4 | [MIR-833](https://multica.ai/miran248/issues/MIR-833) — Carriers: cite the declared surfaces and the free-prose boundary | implementer | — | the guide's one boundary section, every carrier citing the surface by name, and bounded citation pins (D2, D10, D11) | `just validate`, `just test` green at the opened head; no carrier restates a shape; the boundary reads once |
| 5 | [MIR-834](https://multica.ai/miran248/issues/MIR-834) — Verify the declared message surfaces | general | — | candidate verification on the integration head: the live acceptance rows and the comparable-stage measurement, recorded through the new evidence and verdict recipes (D10, D12) | a PASS names the verified candidate tree; the block shows the comparable stage below the MIR-769 baseline; throwaway fixtures are archived and deleted |
| 6 | [MIR-835](https://multica.ai/miran248/issues/MIR-835) — Release: declared agent message surfaces | release | — | one squash onto `main` carrying the declared surfaces, with the released-head readback (D12) | `just validate`, `just test` green at the released head; `just sync --dry-run` empty; the acceptance readback agrees |

### Stage 2 — [MIR-831](https://multica.ai/miran248/issues/MIR-831): surfaces: the declared table, templates and parity guard

Carriers: `routes/surfaces.json` and `schemas/surfaces.schema.json`; the table's loader and
`just validate` wiring in `scripts/config.js`; the new templates `routes/close.md`,
`routes/candidate.md`, `routes/readback.md`, `routes/evidence.md`, `routes/verdict.md`,
`routes/finding.md`, `routes/kickoff.md`, `routes/stall.md`, `routes/cancelled.md`,
`routes/ledger.md`, `routes/charter.md`; the slot/renderer check and the closed renderer map in
`scripts/route.js`; `routes/budgets.json`; the surface-parity fixtures in `tests/parity.test.js` and
its support. The existing `routes/issue.md`, `routes/pr.md` and `routes/comment.md` are read and
registered, never edited; `routes/table.json` is not touched. `scripts/close.js` and
`scripts/verify.js` read their new templates so their bytes and the parity check agree.

### Stage 3 — [MIR-832](https://multica.ai/miran248/issues/MIR-832): recipes: render the machine-field surfaces

Carriers: the readback, evidence, verdict and finding recipes in `scripts/` with their `justfile`
entries; the readback read that composes the merged release, the verified tree, the host evidence
and `just sync --dry-run`'s plan, calling `scripts/readback.js`'s `readbackDecision()` without
changing its field set; the evidence read that reuses `scripts/verify.js`'s candidate read and fills
the timestamp; the verdict renderer that plans and applies through `scripts/route.js` and is read
back by `scripts/promote.js::verdictOf` for every class; the finding renderer shared by the verdict
and row evidence; the new budget entries; and the fixture set with a negative per recipe. No row
is added to `routes/table.json` and the `just route`, `just close`, `just verify` and `just release`
contracts and refusals stand unchanged.

### Stage 4 — [MIR-833](https://multica.ai/miran248/issues/MIR-833): carriers: cite the declared surfaces and the free-prose boundary

Carriers: `docs/factory.md` (the one "Agent message surfaces" section, and the verification lane,
host lane, `done has two scopes`, host lane, loop journal, live acceptance and `Who moves what`
sections reduced to citations), `GLOSSARY.md` (the surface, evidence, readback, verdict, journal and
charter entries), `shared/instructions.md` (the handoff and handoff-proved bullets), the five
`roles/*.md` briefs, `skills/code-review`, `skills/pr`, `skills/to-spec` and `skills/to-tickets`,
`docs/apply.md` where it names a block shape, and the bounded citation pins in
`tests/contracts.test.js`, `tests/factory-workflow.test.js`, `tests/docs.test.js` and
`tests/support/pins.js` where a shape pin moves to a citation. No template, recipe or surface is
added in this stage, and the retired rows and record trees stay untouched.

### Stages 5 and 6 — [MIR-834](https://multica.ai/miran248/issues/MIR-834) and [MIR-835](https://multica.ai/miran248/issues/MIR-835), the closing pair

The verification child carries `Kind: verification`, opens no pull request and reads `MIR-829`'s
integration head as the candidate tree; its live rows are this page's `## Live acceptance` table,
its evidence is recorded through the new `just evidence` recipe and its verdict through `just
verdict`. Its PASS permits the release. The release child carries `Kind: release`, targets `main`,
and merges the verified tree as one squash; the Planner's acceptance then runs `just readback <epic>`
against this epic's release and applies `accepted` only on the recipe's agreement. Both children
are published `backlog` in stage order under the standard pair, carrying no `## GOAL` beyond their
instance.

## Further Notes

**Baseline read at the cut point.** The checkout at `161acbb` (`origin/main`) runs node `26.12.0`
(the `.tool-versions` pin); `npm ci` installs the locked dependencies and `just validate` and
`just test` are the offline check the delivery children open at.

**Why the dependency is a declaration and not more prose.** A rule stated in prose can only be
pinned by quoting the prose, which makes the pin a second carrier; a rule stated in a table can be
asserted structurally — a missing row, a missing file, a renamed slot and an absent budget are all
the same kind of failure the suite already knows how to report. The declared surface table therefore
carries the inventory, the schema closes it, and the guide carries only the part a table cannot say:
which surfaces are deliberately without shape.

**Why the recipes print instead of post.** A comment write has one rule already — the comment is a
file the run writes and hands to the platform — and the transition rows have one executor, the
route table's. A recipe that posted its own comment would be a second write path and a second
settlement of placement, parent and idempotence. Printing the complete bytes keeps one renderer per
surface and leaves the write where it is; `just verdict` is the one exception because its record
line is the row the route executor already owns, and it plans and applies that row rather than
reimplementing it.

**Reversibility.** The declared table is data and the templates are files; removing a recipe or a
surface row and its template restores the previous prose state in one commit. Nothing under `main`
outside this epic's closing release is touched, no historical comment is migrated, and no new
runtime or dependency is introduced to unwind.

**What MIR-829's decisions are read as.** This spec treats the epic's D-direction, non-goals and the
operator readback as inputs, not decisions to revisit: templates and recipes both, agents work only
on their given tasks, the existing seam is extended, external tooling is evaluated and not imported,
and the mode is `has-human-release` only.
