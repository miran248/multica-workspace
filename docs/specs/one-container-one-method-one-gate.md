# One container, one method, one gate

`integration: MIR-624` — forked from `main` at `432b149`. `issue: MIR-625` — the epic's stage-1 spec
child; the merge of this page's pull request into that branch approves this record, the four ADR
amendments named below, the one supersession named below, and the set at the end. The set: MIR-625 in
stage 1, seven work children in stages 2 to 8, and the closing pair — the release in stage 9 and its
verification in stage 10 — every later stage published `backlog` with its planned owner.

`deployed-surface: none`. The artefact is the catalogue on `main` at the release's merge sha: the skill
set, the five seat briefs and the shared contract, the route table and its two templates, the four
recipes that apply them and the pins that read them. `none` is a checked surface, not an exemption.

Accepted 2026-12-12. Approval is the merge of this page's pull request into `MIR-624`, which approves
the spec and the published set together. Nothing here is edited after that merge; a changed decision is
the next iteration's spec.

## Problem Statement

**Wayfinder is a second container.** The MIR-608 retro filed a map — MIR-621 — and two decision
tickets, MIR-622 and MIR-623, for two findings the retro itself had produced. The map was not an epic,
its five `wayfinder:*` labels were read by no role, its decision tickets carried no acceptance (a
`## Question` body draws body-lint drift), and the decisions it produced had to be folded into this epic
by hand — which is this page. `skills/wayfinder/` also keeps the loop epic's *decision ticket* and
*crossroads* vocabulary alive (`roles/planner.md:66,69-70`, `GLOSSARY.md:330-331,351-356`,
ADR-0035:35,41), two terms that describe machinery no seat has run since.

**Retro is a second copy of a rule that already has its home.** `skills/retro/SKILL.md` tells an agent
that "a repo with no guardrail is itself a finding" — false by ADR-0047 (the repository runs no CI) and
ADR-0051 (the drift list is the only detector) — while `roles/general.md:7` already states the method:
read run and token evidence, propose at most two grounded changes as issues that still go through the
Planner. A second carrier of one rule drifts by construction (ADR-0010), and this one had.

**Grilling carries the method and the container.** `skills/grilling/SKILL.md:1-34` is the interview;
`:36-46` is root-epic ceremony — the packet, the mode labels, the `human` readback, "opens in
`backlog`" — so a skill about asking questions owns a container's creation. `to-spec` says "Do NOT
interview the user; just synthesize" (`skills/to-spec/SKILL.md:6`), so an iteration cannot ask a
question at all. And nothing creates a container: `just file` refuses a ticket without a parent
(`scripts/file.js:27`, ADR-0049), so `just epic` has no twin and every epic's creation is a ritual a run
performs by hand.

**The gate is an exception, not a rule.** `skills/code-review/SKILL.md:58-60` states the spec-PR exit
unconditionally, and there it is the **first** of the four bullets; `docs/adr/0014-…:33-38` carries the
same four with the unconditional spec exit **fourth**, which is where "bullet 4" comes from. Either
reading makes _every_ spec PR take `pass` regardless of the epic's labels: a loop cannot run an
iteration unattended, and there is no label that says it may.

**The kind is a body line with a negative for the spec child.** `scripts/route.js:38` holds three
values and `kindOf()` (`:300-305`) falls back to `delivery` when no line is present (`:302`). The
glossary's `spec child` entry (`GLOSSARY.md:251-256`) names no kind at all, and `lintIssue`
(`scripts/route.js:428`) refuses the absence — so a spec child cannot carry one until `spec` is a
value. The one line that reads like a definition, "spec child, no `Kind:` line" (`:329`), is the **loop
container's** exemption list, not the child's, which is how the defect survived a reading. Every gate
and promote read is therefore a read of an absence, and an absence cannot fail loudly.

**Two owed decisions are live and unbuilt.** MIR-622 and MIR-623 were interviewed and accepted on
2026-12-12; their threads record the decisions in full, and their own tickets are being deleted with the
map because a decision's carrier is the epic, not a ticket. Their carriers — one clause of ADR-0006,
one read in `scripts/promote.js` — are still the old ones.

## Solution

One container, one method, one gate. A `grilling` that is only the interview and creates nothing; an
`epic` skill that names placement and the root ceremony; a `just epic` that creates a container and its
stage-1 spec child the way `just file` creates a child. A decision is an iteration whose tickets are
documentation, not a third size, so the unit stands at two. Wayfinder and retro retire with their five
labels and their two vocabularies, and the loop's body noun becomes the **charter**. A gate that reads
as a rule at three acts — implement, merge the spec, merge `main` — with one label family where absent
means the agent and present means the human, so a loop can run its iterations unattended and still owe a
human the merge to `main`. A kind that is one body line with four positive values and no fallback, so
no reader infers a base from nothing.

## Destination

Three sentences, and no fourth.

A container is created by one door — `just epic` opens an epic and its stage-1 spec child, `epic` is the
skill that names placement, and `grilling` keeps only the interview and creates nothing. A method is
stated once — a decision is an iteration whose tickets are documentation, the unit stands at two sizes,
and wayfinder and retro are gone with their five labels, their decision tickets and their crossroads. A
gate is one rule at three acts — implement, merge the spec, merge `main` — named by one label family
where absent means the agent and present means the human, and every child publishes its kind as one
positive body line with no fallback.

## Non-goals

- **Recursion, mixed ticket/epic siblings and the dispatch rule a container needs.** They are the next
  epic's: this page writes the gate predicate one sentence long so no later session re-litigates the ban
  from git, and decides nothing else about nesting.
- **Any new status, route row, event, wake rule, label beyond `has-human-spec`, or property.** The seven
  positions and the twelve events stand (`routes/table.json`), and a `kind` property was measured and
  refused for now (D8).
- **The `has-loop` container's park, journal, count and heartbeat rules.** ADR-0035's rules stand
  unchanged; only the decision-ticket vocabulary, the `map` → `charter` noun and the posture line move.
- **Any repository other than `miran248/multica-workspace`.** One integration branch, one `main`, one
  release path.
- **Any change to `main` outside the closing release.** The slice lands on `MIR-624`; stage 9 is the only
  act that reaches `main`.
- **The lost `(#155)` squash suffix and MIR-615's verdict note.** Recorded as owed and unclaimed; this
  epic neither files them nor closes them.

## Design

**The seam is already there, and this page uses two and builds none.** Every rule this page changes is
read at one of two existing seams: the **body line plus the route table** — what `scripts/route.js`
renders and `scripts/promote.js` reads, which is data, not code — and the **prose carriers with their
pins** — the guide, the glossary, the five briefs and the skills, each held by an assertion in
`tests/contracts.test.js` or `tests/factory-workflow.test.js`. A rule that is read nowhere is the defect
this page deletes; a rule that is read twice is the defect it narrows.

**The deletion test.** After stage 3 ships, deleting `skills/grilling/SKILL.md`'s interview must break
the skill's pins, and deleting the `epic` skill must break creation's; deleting `skills/wayfinder/` and
`skills/retro/` must break nothing but their own absence, because no role, recipe or pin names them.
After stage 5, deleting the `writes` array's order must fail the table-driven pin over every row of
`routes/table.json` — one pin, every row, and a deliberately reversed plan that must fail it.

**The existing pattern each piece follows.** `just epic` follows `just file`: offline plan, one platform
create, `backlog`, the parent's project, a rerun that writes nothing. The gate follows `roles/reviewer.md`
and `code-review`'s one copy rule: a rule is stated once and cited, never restated (ADR-0010). The kind
follows `Kind:` itself: one body line, one reader, no fallback. The route's write order follows
`promote`, which already writes the position and the owner with `--no-start` before the record
(`scripts/promote.js:40-47`) — the shipped half of the order this page makes universal.

**What is deliberately not built.** No `Kind: epic` (node size is derived from the graph — a ticket with
children is a container, and `parent_issue_id` already carries it). No decision ticket kind, no
crossroads stage, no map. No `kind` property, no new status, no gate column, no second entrypoint. No
per-kind skill: a new kind of work never gets a new skill (D3).

## Traps

- The mode question asks **which acts the human owns**; a menu of modes is drift, and so is a label per
  container shape.
- No ticket relies on a record to carry a move: the position write precedes it only once **stage 5**
  ships, and until then a record's mention is the only starter (ADR-0052).
- A merged ADR is immutable except where this epic's decisions say amend in place; the rest is
  superseded **by name**, and ADR-0054 is the one supersession here.

## User Stories

1. As the operator, I want one command that opens an epic and its spec child, so that creating a
   container is a recipe and not a ritual a run improvises.
2. As the Planner, I want a skill that names placement — root epic, iteration N, loop child, drill — so
   that I never infer a container's shape from the conversation I happen to be in.
3. As the Planner, I want `grilling` to be only the interview, so that asking questions does not create
   tickets, labels or a container as a side effect.
4. As the Planner in an agent-run spec, I want the interview's rounds to be my recommendations in the
   spec body, so that an iteration can ask a question at all.
5. As a fresh run, I want the root-only ceremony — the packet, the human acts, the readback — in one
   skill, so that an iteration's `epic` call cannot carry the packet by mistake.
6. As the operator, I want to answer one question — which acts does the human own? — so that choosing a
   mode is not a menu of shapes I have to learn.
7. As the Reviewer, I want one exit rule with three acts, so that I read the base and the epic's labels
   and nothing else.
8. As the Reviewer, I want a spec PR without `has-human-spec` to merge at the reviewed head, so that a
   loop can run an iteration unattended.
9. As the Reviewer, I want a spec PR under `has-human-spec` to stay open at the member gate, so that the
   human merge is the approval, not a label a run set for itself.
10. As a loop epic's woken run, I want the posture — spec agent, release human — written as one standing
    constraint in the charter, so that I apply it to each child epic I file without re-deciding it.
11. As the operator, I want one label family where absent means the agent and present means the human, so
    that the three acts are read the same way and no label names a seat other than mine.
12. As the Planner, I want a decision to be an iteration whose tickets are documentation, so that a
    decision keeps the merge as its evidence and the unit needs no third size.
13. As a reader of the guide, I want the unit stated at two sizes in one home, so that no page needs the
    deleted map to be legible.
14. As a fresh run, I want wayfinder and retro gone from the skill set, the manifest, the planner
    binding, `NOTICE` and the labels, so that no pin, role or picker offers a method the factory no
    longer runs.
15. As the general seat, I want the improvement loop to cite my own brief, so that "read run and token
    evidence, propose at most two changes through the Planner" is the one copy of the rule I follow.
16. As the operator, I want the five `wayfinder:*` labels retired at zero usage, so that `just audit`
    prints no undeclared label and no ticket is left carrying one.
17. As the Planner, I want the loop's body called the charter in every carrier, so that one container
    has one noun for the page a woken run reads.
18. As the Implementer, I want the spec child to publish `Kind: spec`, so that no reader treats its
    absence as a delivery child.
19. As the Reviewer, I want an absent `Kind:` to be refused rather than read as `delivery`, so that a
    body the writer wrote can fail loudly instead of quietly becoming work.
20. As the Planner, I want `promote`'s frontier to be the lowest open stage holding a `delivery` child,
    so that the spec run's own stage is never mistaken for the work it published.
21. As the Implementer, I want `just route` to write the position and the role before the record, so
    that the run the record's mention starts reads a position that already exists.
22. As the operator, I want the residual stated once — a platform refusal of the record after the first
    write — and its repair to be my re-posted record, so that a half-applied row has one answer instead
    of a compensating revert.
23. As the Planner, I want `promote` to name every open pair child outside the frontier with
    `pair waits on work stage N (…)`, so that a pair that lost its turn says which work it waits on.
24. As the Implementer, I want the pair-close shape to print no `null` and no naming, so that an
    unguarded extension of the wait fails the test it would otherwise pass.
25. As the operator, I want the prose pins to compare bounded phrases instead of whole pages, so that a
    rule can be edited without forty assertions failing on wording.
26. As a reader of an ADR, I want the four amended records to keep their shape and gain an `Amended:`
    line, so that an amendment is visible where the decision lives and immutability is not quietly lost.
27. As the Implementer, I want every script's `main()` to be reached by a test or to lose its export, so
    that the recipe surface has one entrypoint and one guard.
28. As the operator, I want the release squashed onto `main` and the verification to walk a container
    created by `just epic`, so that the destination is read on the released workspace and not only in
    prose.

## Implementation Decisions

### D1 — Grilling is the method; `epic` is the container

`grilling` keeps the frontier, the rounds, the facts-first discipline and the decision ledger
(`skills/grilling/SKILL.md:6-34`), creates nothing and knows no tracker. A new `epic` skill names
**placement** — root epic, iteration N, loop child, drill — and carries the root-only ceremony: the
packet, the acts the human owns, the `human` readback, creation in `backlog`. `to-spec` and `to-tickets`
are unchanged. Four skills, one argument each, no modes.

Grilling runs synchronously **only where a human is present** — a chat session, or a loop's park
release. Inside an agent-run spec the rounds are the run's recommendations in the spec body and the spec
merge is the answer; that is what lets an iteration ask a question at all, and why an iteration's `epic`
call must not carry the packet: labels and readback are root-only facts.

### D2 — `just epic` is the symmetric door to `just file`

`just epic` opens a container and its stage-1 spec child in `backlog`, on the route-table recipe adapter
rather than beside it: offline plan first, one platform create, the parent's project, the planned owner,
and a rerun that writes nothing. The spec child is created by the same renderer `just file` uses and
carries `Kind: spec` (D8); the container carries no `Kind:` line, because a container's shape is its
children's (`docs/specs/loop-epic.md`'s exemption, ADR-0035).

### D3 — One node type: the iteration

An epic is iterations plus its closing pair. Node size is **derived from the graph** — has children or
not — never declared, so there is no `Kind: epic` and no second carrier for a fact `parent_issue_id`
already holds. There are two emitters (tickets, or a child epic — the loop only) and one approval (the
spec merge). The extension points are a mode label, a container flag with its dispatch rule, and a route
row; **a new kind of work never gets a new skill.**

### D4 — A decision is an iteration whose tickets are documentation, and the unit stands at two sizes

The decision size is deleted. ADR-0054:68-70 and `docs/factory.md:119-123` state three sizes, and the
decision size's carrier was the loop map's `Decisions so far`, which dies with wayfinder. A decision is
an iteration whose delivery tickets are documentation — an ADR, a glossary line, a spec section — so it
keeps **the merge** as its evidence, and the unit stands at two sizes: a **change** (a spec and the
tickets it publishes) and an **epic** (iterations plus its closing pair).

ADR-0054 is **superseded by name**, not amended: this epic's decisions amend four records and name none
for ADR-0054, and a merged ADR is immutable outside that list. This page states the two sizes; stage 4
states them in the guide and the glossary, which are the one home the guide already claims, and
ADR-0054's text stays as approved.

### D5 — Wayfinder and retro retire, and the vocabulary with them

`skills/wayfinder/`, `skills/retro/`, their `skills/manifest.json` entries, the planner's `wayfinder`
binding and `NOTICE:34` go. The five `wayfinder:*` labels retire at **zero usage** — `wayfinder:map`
sits on MIR-433 (cancelled) and `wayfinder:task` on MIR-442 (done), and `issue label remove` clears
both; `scripts/deployment.js:314-317` refuses to delete a label that is still used, and a live but
undeclared label is a permanent `just audit` line (`scripts/audit.js:226-229`). The **decision ticket**
and the **crossroads** leave `roles/planner.md`, `GLOSSARY.md`, `docs/factory.md` and ADR-0035 (amended
in place, § The four ADR amendments), and the drill's loop behaviours lose the crossroads with them.

The loop's body section is renamed **charter** — already its name in `tests/contracts.test.js:608-610`,
`docs/specs/loop-epic.md` and `docs/factory.md:438` — and `map` leaves the planner contract and the
glossary with it. The six sections and their order do not change.

### D6 — The gate is one rule at three acts

A label names **the human's act**, never a seat other than the `human` one, and **absent means the
agent**:

| act | label | absent | present |
| --- | --- | --- | --- |
| implement | `has-human-implementer` | the Implementer seat | the live `human` seat is the planned owner |
| merge the spec | `has-human-spec` | the Reviewer's `merged` at the reviewed head | the `pass` row: the member gate |
| merge `main` | `has-human-release` | the Reviewer's `merged` | the `pass` row: the member gate |

`spec` is already the discriminator that a PR is a spec PR (`Kind:`, D8), so the rule needs no new fact.
`skills/code-review/SKILL.md`'s exit rule becomes those three acts: its **first** bullet (ADR-0014's
fourth) stops being unconditional and becomes conditional on `has-human-spec`, and its base reads are
replaced by the ordered rule ADR-0014 now states; `roles/reviewer.md:6`'s duplicate sentence is deleted,
so the rule has one copy; ADR-0014 is amended in place. `has-human-spec` is a new label —
`triage: false`, description `Epic flag: the human merges the spec PR after a pass.` — and nothing else
in the label set moves.

### D7 — The loop's posture is spec agent, release human

Iterations run unattended, nothing reaches `main` unseen, and the human cost scales with child epics
filed rather than with stages. It is recorded as **one line in the charter's `Standing constraints`** and
applied to each child epic at filing: a loop's child carries `has-human-release` and no
`has-human-spec`. Labels are local, so the loop's own labels are inert on its container, and flipping
the posture mid-programme is editing that line — not re-labelling live children.

### D8 — `spec` joins the kinds, and absence is a refusal

`spec` joins `KINDS` (`scripts/route.js:38`); `kindOf()`'s absent-means-`delivery` fallback is deleted,
so an absent kind is a refusal, never a delivery (`scripts/route.js:298-305`); `lintIssue()`
(`:423-439`) and `just audit` read the positive value; `baseOf()` (`:311-316`) sends `spec` and
`delivery` to the parent epic's key and the release to `main`; `just file` requires `--kind` too
(`scripts/file.js:24`). The glossary's `spec child` entry (`GLOSSARY.md:251-256`) gains the kind and its
`ticket kind` entry (`:274-284`) states the four positive values, while the container's exemption list
(`:326-334`) keeps its no-`Kind:` line: a container is not a ticket and carries none.

A `select` property was measured and refused **for now**. The reason and the condition that would bring
it back are stated once, in ADR-0055's rejected alternatives, which this page amends (D12); they are not
repeated here.

### D9 — The route writes the position before the record (MIR-622)

`just route`'s writes become `status --no-start` → `assign --no-start` → `property` → **the record**,
the record last. Every position and role write is suppressed where the flag is accepted; the four
`role: none` rows are the one exemption, stated below. The record's one mention is the only starter, and
the merge keeps comment-then-merge, because a merge is not a row.

The guarantee **narrows honestly**. `declaredParent` (`scripts/route.js:452-465`) and `assertUnmoved`
(`:557-562`) already refuse at plan time with zero writes, so what remains is a platform failure of the
record after the first write: the position lands with no record. **The repair is the human lane
re-posting the record** — no compensating revert, no `--record-only` mode, and no seat self-starts to
fix it.

Carriers cut to one rule: ADR-0006 amended in place, and `shared/instructions.md:22`,
`docs/factory.md:83-90`, `GLOSSARY.md:191-196`, route's inline comment (`scripts/route.js:518-529`) and
its usage (`:604-612`) cite it. Two older records state the same suppression —
`docs/adr/0048-one-table-owns-every-transition.md:48,62,87` and
`docs/adr/0050-the-record-states-the-transition-once.md:9` — and both are read through this exemption:
neither is amended, and neither is cited as the order's carrier. `positionFirst`
(`scripts/promote.js:44-47`) and its call site (`:74`) are deleted: there is one order, not two.

The pin is **one table-driven test over every row of `routes/table.json`** that asserts
`[status, assign, (property), comment]`, the record last, exactly one mention, the declared placement,
and `--no-start` on every position and role write **that can take it**. The four `role: none` rows write
a bare `--unassign`, because the CLI refuses `--unassign --no-start` before any write
(`scripts/route.js:523-526`, pinned at `tests/parity.test.js:427-429`) and an unassign starts nothing on
its own; the pin asserts that exemption rather than the flag, so it is green on all twelve rows. A
deliberately reversed plan must fail it. The six order-bearing pins
(`tests/parity.test.js:468,533,562,585,632,664`) keep their other assertions and stop carrying the order.
Shipped `promote` already writes `[status, assign, comment]` and keeps doing so.

### D10 — `promote` names the pair outside the frontier (MIR-623)

`just promote` names **every open pair child outside the frontier stage** while a work stage is still
open, with the work stage it waits on: `skipped <key>: pair waits on work stage N (<work keys>)` — the
lost turn's existing reason, reused verbatim. The frontier gains one more read: it is the lowest open
stage holding a **`delivery`** child, so a `spec` child's stage (the spec run's own) is never treated as
work, and a rerun still writes nothing.

The naming is read **only while the `waits` string holds**, because unguarded it prints
`skipped <key>: null` for the pair-close shape and lifts the line above the frontier. No carrier
changes: `docs/factory.md:143-148` already states the guarded rule, and `scripts/promote.js:1-6,26-27,
90-97` say the same — the code catches up. `tests/parity.test.js:763-810`'s pair test gains the normal
shape in place, its lost-turn assertions stay byte-identical, and the pair-close shape joins as the
negative (no `null`, no `pair waits on`), so the unguarded extension fails the test it would otherwise
pass.

### D11 — Recursion is deferred and the gate predicate is written now

A child epic may have epic children, and tickets may be siblings of epics, **iff every child names its
gate**; a leaf under a gate-less container is the only real defect. The recursion epic owns the dispatch
rule, the container exemption, the cascade sweep and the pair refusal. This page writes the predicate
into the `epic` skill and the guide as one sentence plus one `just audit` line, so no future session
re-litigates the ban from git.

### D12 — What the merged records read after this page

Four ADRs are amended **in place**, because this epic's decisions say so for those four and for no
others; each keeps its sections, its status line and its consequences, and gains an `Amended:` line
naming the date and this page. One record — ADR-0054 — is superseded **by name** (D4). § The four ADR
amendments names the clause each one changes; nothing is restated here.

## What this retires, and where

| Retired | Carrier today | Replaced by | Stage |
| --- | --- | --- | --- |
| `skills/wayfinder/` — the map, the decision ticket, the one-at-a-time discipline | `skills/wayfinder/SKILL.md` | the `epic` skill's placement ladder and `grilling`'s interview (D1); a decision is an iteration of documentation (D4) | 3 |
| `skills/retro/` — "a repo with no guardrail is itself a finding" | `skills/retro/SKILL.md`, `templates/default.json` `general.skills` | `roles/general.md:7`'s improvement loop, which already states the method and files through the Planner | 3 |
| their two manifest records | `skills/manifest.json` | the skill set the catalogue declares; no substitute entry | 3 |
| the planner's `wayfinder` binding | `templates/default.json` `planner.skills` | `epic` | 3 |
| `NOTICE:34`'s `wayfinder, retro` | `NOTICE` | the fork list's remaining names | 3 |
| the five `wayfinder:*` label definitions | `templates/default.json`; pinned at `tests/labels.test.js:29-30`, `tests/parity.test.js:56-61` | none: no role reads them (ADR-0010). Retired at zero usage — `scripts/deployment.js:314-317` | 3 |
| the **decision ticket** | `roles/planner.md:66,69`, `docs/factory.md:391,412-419`, `GLOSSARY.md:330-331`, ADR-0035:35,41 | D4: a decision is an iteration whose tickets are documentation; the dispatch rule names child epics only | 3 |
| the **crossroads** | `GLOSSARY.md:351-356`, `roles/planner.md:70`, `docs/factory.md:416-419`, `tests/contracts.test.js:611`, the drill's loop behaviours (`GLOSSARY.md:247`) | nothing: a stage holds a child epic, and a lone decision is an iteration like any other | 3 |
| the loop's **`map`** noun | `roles/planner.md:48`, `docs/factory.md:418,424`, `GLOSSARY.md:326-328` | the **charter**, the same six sections in the same order (D5) | 3 |
| grilling's root ceremony — the packet, the mode labels, the `human` readback | `skills/grilling/SKILL.md:36-46` | the `epic` skill's root-only placement (D1) | 3 |
| the mode menu — "apply the chosen mode labels" | `skills/grilling/SKILL.md:42`, `GLOSSARY.md:200-211` (`handoff gate`) | one question, **which acts does the human own?**, answered by the three labels (D6) | 3 |
| the exit rule's unconditional spec-PR bullet | `skills/code-review/SKILL.md:58-60` (the carrier's first bullet), ADR-0014's fourth bullet | the same bullet conditional on `has-human-spec`; absent means the Reviewer's `merged` at the reviewed head (D6) | 3 |
| `roles/reviewer.md`'s duplicate of the exit rule | `roles/reviewer.md:6` | `code-review`'s one copy, cited and not restated | 3 |
| the **decision size** | `docs/factory.md:119-123`, `GLOSSARY.md:98-101,113-114`, ADR-0054:68-70 | D4: the unit at two sizes; a decision is an iteration of documentation | 4 |
| `positionFirst` | `scripts/promote.js:44-47,74` | the route's own order (D9) — one order, not two | 5 |
| the record-first write order | `scripts/route.js:518-529`, `shared/instructions.md:22`, `docs/factory.md:83-90`, `GLOSSARY.md:191-196`, ADR-0006's first bullet | the position first, the record last, the merge still comment-then-merge (D9) | 5 |
| `kindOf()`'s absent-means-`delivery` fallback | `scripts/route.js:298-305`; `scripts/file.js:24` (`--kind`'s `?? 'delivery'`) | four positive values and a refusal on absence (D8) | 2 |
| the spec child's absent kind | `GLOSSARY.md:251-256` (the entry names no kind) and `scripts/route.js:428` (`lintIssue` refuses the absence); the container's exemption list at `GLOSSARY.md:326-334` stays | `Kind: spec` in the body, written by `just epic` and read by the frontier (D8) | 2 |
| `to-tickets`' `Branch:` template | `skills/to-tickets/SKILL.md` (the issue template and the verification's `Branch: main`) | `Kind:` alone, the base read from the parent — ADR-0055's rule, whose field this template still publishes | 2 |

## The four ADR amendments

Each record keeps its sections and gains one `Amended: 2026-12-12, MIR-625` line under `Status`, naming
the clause set below. Each row names the clause and the decision in this page that states the rule; the
rule is not written a third time here.

**Why in place, and not a successor.** Each amendment corrects a clause of a decision that stays
accepted, in the place that clause is read. A successor record would leave the amended sentence standing
in the old text, so every reader would have to pair a number with a clause to know which sentence still
holds — the two-carrier defect ADR-0010 names, at record level. That reasoning is what
`docs/adr/README.md`'s new exception requires, per record:

- **0006** — the order it states is the record's own decision and its Context holds the measurement; a
  successor would leave the reversed order standing in the record four carriers cite.
- **0014** — the exit is read from this record at every PASS, so two accepted records stating it is
  precisely the second copy the record exists to remove.
- **0035** — the container's five rules are read from this one record; a successor would make a reader
  pair a number with each of five clauses to know what the container may do.
- **0055** — the kinds and the base are one rule read by four recipes; a successor would leave the
  three-kind read live in the record the glossary cites.

| ADR | Clause it changes | Stated by | Shipped in |
| --- | --- | --- | --- |
| [0006](../adr/0006-comment-first-merge-last.md) | Decision bullet 1, the Consequences bullet on stalling, the Consequences bullet on the offline matrix, and a new Consequences bullet for the one order | D9 | this page; stage 5 ships the code |
| [0014](../adr/0014-the-merge-exit-is-read-at-the-pass.md) | the Decision's four bullets, replaced by one ordered rule; the Consequences bullets on the one copy and on the label set | D6 | this page; stage 3 ships the skill |
| [0035](../adr/0035-the-loop-epic-runs-its-own-iterations.md) | Decision bullet 1's dispatch rule, bullet 2's started-creation line, bullet 5's body noun, the drill bullet's behaviour list, and the Consequences paragraph on the terms | D5, D7 | this page; stage 3 ships the prose |
| [0055](../adr/0055-the-closing-pair-is-a-kind.md) | the Decision's opening pair rule, and the Alternatives-rejected entry for the kind's property | D8 | this page; stages 2 and 3 ship the code and prose |

`docs/adr/README.md`'s immutability rule gains the exception it now has to describe: a record is amended
in place **only** where an approved spec names the clause and says why in place rather than in a
successor, and the amendment is visible as the `Amended:` line; everything else is superseded by a new
number.

## Testing Decisions

The repository runs no CI (ADR-0047), so the offline matrix is the only place a rule is held, and the
verification child is the only place it is read live.

- **Good tests here compare behaviour a reader can see**: a recipe's plan and stdout, the order of the
  writes a row makes, the body a creator renders, the frontier a promotion picks, the drift an audit
  prints. Not private helpers, and never a whole page quoted back.
- **Prose pins are bounded.** An assertion matches a phrase and its negation ("absent means the agent",
  not "the rule is that a label absent means…"), so a rule can be reworded without a red suite and a rule
  that is *missing* still fails. Stage 7 measures what stays prose and why.
- **Every guard gets a negative.** The reversed plan (route order), the pair-close shape (promote's
  naming), the absent `Kind:` (kind), the spec child's stage (the frontier), the fourth label (the gate).
  A test that only proves the happy path cannot distinguish a guard from its absence.
- **Which modules are tested:** `route`, `promote`, `file`, the new `epic`, `audit`, `config`
  (`just validate`), plus the pins over `GLOSSARY.md`, `docs/factory.md`, `shared/instructions.md`, the
  five briefs and the four skills that changed.
- **Prior art:** `tests/parity.test.js`'s plan/write assertions and its fixture-epic pair test;
  `tests/contracts.test.js`'s bounded prose checks; `tests/factory-workflow.test.js`'s loop contract;
  `tests/labels.test.js`'s label-name pin.
- **The one new seam:** a table-driven route-order pin that reads `routes/table.json` and the plan shape
  rather than any row's prose. It exists so a thirteenth row cannot be added without a place in the
  order.

## Live acceptance

Run on the released workspace and recorded on the verification child. The catalogue is stateless, so the
evidence belongs on the ticket, never in this repository.

| Scenario | Shape | Expected evidence |
| --- | --- | --- |
| one container | `just epic` against the live workspace, with the stage-1 spec child | the container and its spec child exist in `backlog`, the spec child carries `Kind: spec`, and a rerun writes nothing |
| one method | the skill set and the five seat briefs on the released catalogue | `wayfinder` and `retro` absent from `skills/`, the manifest, the planner binding and `NOTICE`; `grilling` states no container; `epic` names placement and the root ceremony |
| one gate | a delivery PR and a spec PR under each label state | with `has-human-spec` the spec PR takes `pass`; without it `merged` at the reviewed head; `main` under `has-human-release` takes `pass`; absent, `merged` |
| the order | a promoted child's and a routed ticket's timeline | the position write precedes the record, the record carries exactly one mention, every position and role write carries `--no-start` except a `role: none` row's bare `--unassign` |
| the pair named | a fixture epic with an open work stage and a published pair | `just promote` names each open pair child with `pair waits on work stage N (…)`; the pair-close shape names none and prints no `null` |
| the kind refused | a body with no `Kind:` line | `just audit` names it; `kindOf` refuses it; no reader treats it as `delivery` |
| the labels | the live label set and two cleared tickets | `just audit` prints no undeclared label; MIR-433 and MIR-442 carry no `wayfinder:*` label |
| the promote read | `just promote MIR-624 --dry-run` on the released head | prints `stage 2` first and writes nothing (see § Further notes for the two readings and their causes) |

## Out of Scope

- **The recursion epic.** Nesting, the container exemption, the dispatch rule a container needs, the
  cascade sweep and the pair refusal are its set; this page writes one predicate sentence and one audit
  line and stops.
- **The wayfinder tickets' deletion.** `multica issue delete MIR-621 MIR-622 MIR-623 --yes` is the human
  lane's single command — the platform refuses it to a seat — and the retirement does not wait for it;
  their decisions are in this page in full.
- **The `(#155)` squash suffix and MIR-615's verdict note.** Recorded as owed, unclaimed, and not filed
  here.
- **Any live state.** This page publishes a set; it reconciles nothing, writes no position and moves no
  ticket but the ones its own run claims.

## Proposed breakdown

Iteration 1 — the container, the method and the gate. Seven work children in stages 2 to 8, then the
epic's closing pair at 9 and 10. Every child is published `backlog` by this run, with `Repo:`, its
`Kind:`, its planned owner and its `## NON-GOALS`; the order is the dependency order, and it differs from
the epic body's proposed table in one place: **the kind (stage 2) precedes the container (stage 3)**,
because `just epic` cannot write a spec child's `Kind:` until `spec` is a value.

| stage | ticket | owner | delivers | check |
| --- | --- | --- | --- | --- |
| 1 | MIR-625 — Spec: one container, one method and one gate | planner | this page, the four ADR amendments and the one supersession, the `Amended:` convention, the published set | this pull request merged on `MIR-624` |
| 2 | Kind: `spec` is a value and absence is a refusal | implementer | four values in `KINDS`, no fallback in `kindOf()`, `--kind` required by `just file`, `baseOf` reading `spec`, the glossary's positive definition, `to-tickets` losing `Branch:` | `just validate && just test`; `just audit` names an absent kind and no live body is treated as `delivery` |
| 3 | Skills: the method, the container and the gate | implementer | `wayfinder` and `retro` deleted with their bindings, `NOTICE` names and the five labels retired; `grilling` method-only; the `epic` skill and `just epic`; `crossroads`, decision ticket and `map` out of the planner contract, the glossary and the guide, `charter` in; the three-act gate with `has-human-spec`, `roles/reviewer.md`'s duplicate deleted, the charter's posture line | `just validate && just test`; `just audit` prints no undeclared label; `just epic` creates a fixture container and its spec child and a rerun writes nothing |
| 4 | Docs: the decision size is deleted | implementer | the guide and the glossary state one unit at two sizes; no `Decisions so far` carrier outside the charter; ADR-0054 named as superseded by this page | `just validate && just test`; no new ADR |
| 5 | Route: the position lands before the record | implementer | `scripts/route.js` writes `status → assign → property → record`, the residual stated once, `positionFirst` deleted, the six order-bearing pins narrowed, one table-driven pin plus a reversed order that fails it | `just test`; a dry run of every row in `routes/table.json` |
| 6 | Promote: the pair is named outside the frontier | implementer | `scripts/promote.js` names each open pair child outside the frontier in `pair waits on work stage N (…)`, guarded; the frontier reads `delivery` only; the pair test gains the normal shape and the pair-close negative | `just test`; a dry run on a fixture epic with an open work stage and an open pair |
| 7 | Pins: the prose assertions are bounded | implementer | the prose-pinning assertions of `tests/contracts.test.js` and `tests/factory-workflow.test.js` replaced by bounded comparisons, with the list of what stays prose and why | `just test`; the diff names every pin it moves |
| 8 | Scripts: one entrypoint, one guard | implementer | the `scripts/` files whose `main()` no test calls get a test or lose the export; one entrypoint and one guard | `just test` |
| 9 | Release: the container, the method and the gate | release | the catalogue squashed onto `main`, the workspace reconciled | `just sync --dry-run` empty at the released head |
| 10 | Verify the container, the method and the gate | general | one container created by `just epic` walked end to end; the gate read at both label states; the route order, the pair naming and the kind read back on the released workspace | a verdict at `in_review` on the general seat |

`Blocked by` is empty for every child: the set is one repository, one integration branch and no
cross-slice edge, so the stage barrier is the only wait.

### Stage 2 — Kind: `spec` is a value and absence is a refusal

Carriers: `scripts/route.js:38` (`KINDS`), `:298-305` (`kindOf`), `:311-316` (`baseOf`), `:423-439`
(`lintIssue`, and the docstring at `:32-37`); `scripts/file.js:24,34-35`; `skills/to-tickets/SKILL.md`
(the issue template's `Branch:` lines and the verification's `Branch: main`); `GLOSSARY.md:251-257`
(`spec child`) and `:274-284` (`ticket kind`); the pins at `tests/parity.test.js`'s kind fixtures and
`tests/contracts.test.js`'s body-shape assertions. `just file`'s usage (`scripts/file.js:87-96`) states
the four values.

### Stage 3 — Skills: the method, the container and the gate

Carriers, in three commits so one PASS reads three movements:

- **Retirement.** `skills/wayfinder/SKILL.md` and `skills/retro/SKILL.md` deleted; `skills/manifest.json`
  loses two entries; `NOTICE:34` loses two names; `templates/default.json` loses `general.skills`'
  `retro`, the planner's `wayfinder` (which becomes `epic`), and the five `wayfinder-*` label blocks, and
  gains `has-human-spec`; `tests/labels.test.js:29-30`, `tests/parity.test.js:56-61,818`,
  `tests/skills.test.js:11,129,136,202` move with them.
- **The container.** New `skills/epic/SKILL.md`; new `scripts/epic.js` and the `epic` recipe in the
  `justfile`; `skills/grilling/SKILL.md` loses `:36-46` and the wayfinder sentence at `:44`, and gains
  the synchronous-only rule; `roles/planner.md:6-10,48-50,66,69-70`; `GLOSSARY.md:200-211`
  (`handoff gate`), `:242-250` (`drill`), `:326-333` (`loop epic`), `:351-356` (`crossroads`, deleted),
  and a `charter` entry in place of the map noun; `docs/factory.md:389-421,437-445`;
  `tests/contracts.test.js:259-299,610-643`, `tests/factory-workflow.test.js:558-559,620-623,939-941,
  956-958,1006`.
- **The gate.** `skills/code-review/SKILL.md:52-75`; `roles/reviewer.md:6`; `GLOSSARY.md:134-142`
  (`gate`); `docs/factory.md:105-115`; the three-act pins in `tests/contracts.test.js`.

`templates/workflows/factory.json` does not change: no status, no column, no handler.

### Stage 4 — Docs: the decision size is deleted

Carriers: `docs/factory.md:119-130`; `GLOSSARY.md:98-101` (`epic`) and `:113-114` (`decision`);
`docs/specs/README.md` gains this page's row. ADR-0054 is **not** edited (D4). The pins that quote the
three sizes move to the two, and the guide's one home is the section that already claims it.

### Stage 5 — Route: the position lands before the record

Carriers: `scripts/route.js:518-529` (the `writes` array and its comment), `:557-562` (`assertUnmoved`'s
re-read), `:604-612` (the usage); `scripts/promote.js:44-47,74` (`positionFirst` and its call) deleted;
`shared/instructions.md:22`; `docs/factory.md:83-90`; `GLOSSARY.md:191-196` (`handoff`);
`tests/parity.test.js:468,533,562,585,632,664` narrowed, plus the new table-driven pin and its reversed
order. ADR-0006 is amended by this page, not by this stage.

### Stage 6 — Promote: the pair is named outside the frontier

Carriers: `scripts/promote.js:1-6` (the docstring), `:23` (`workOf`), `:26-27` (`workStage`), `:49-76`
(`planPromotion`), `:90-97` (the usage); `tests/parity.test.js:763-810` (the normal shape added, the
lost-turn assertions byte-identical, the pair-close negative added). `docs/factory.md:143-148` already
states the guarded rule and does not change.

### Stage 7 — Pins: the prose assertions are bounded

Carriers: `tests/contracts.test.js` and `tests/factory-workflow.test.js` — the assertions that pin
English in `.md` files become bounded comparisons (a phrase, its negation, the section it lives in), and
the PR states what stays prose and why. The ticket measures the ratio itself; the epic body's "~320 of
~390" is that epic's estimate, not this set's.

### Stage 8 — Scripts: one entrypoint, one guard

Carriers: the `scripts/` files that export `main()` without a test reaching it — measured at this sha as
`config.js`, `render-factory.js`, `schedule.js`, `sync.js` and `deploy.js`/`migrations.js`, whichever of
the last two the ticket finds exporting — each getting a test or losing the export; `scripts/cli.js`'s
`entrypoint` stays the one guard. `scripts/promote.js` stops importing route's internals it no longer
needs once stage 5 deleted the reversal.

### Stage 9 — Release, and stage 10 — Verify

The release child carries `Kind: release` and `Branch: main` is not a body line: its PR is its own key
into `main`. The verification child carries `Kind: verification`, opens no pull request and is the
successor's evidence. Both are published last, in that order, and neither carries a `## GOAL` beyond the
instance.

## Further notes

Facts measured while writing this page, recorded so the next run reads them rather than re-deriving them.

**The baseline is `432b149`: `npm ci && just test` → 252 pass, 0 fail.** `node scripts/audit.js` prints
eleven lines on the live board once this epic exists: the ten body-lint and `Branch:` shapes the epic
body names, and the open stage-1 spec child's absent `Kind:` (`scripts/route.js:428`). That eleventh line
retires at **stage 2**, not at stage 6 as the epic body's operator state assumed: by the time the refusal
ships, MIR-625 is `done`, and `kindOf` is only read on open children (`scripts/promote.js:23`).

**A4's `just promote` read has two causes, and both readings belong here.** Run at this sha,
`just promote MIR-624 --dry-run` prints `stage 1`, then `nothing to promote`, then
`skipped MIR-625: already in_progress`: the frontier reads **open** stages only, and this run's own spec
child is open. It writes nothing, which is the half of the check that holds now. The merge of this pull
request completes MIR-625, so **the same command prints `stage 2` first and still writes nothing** as
soon as the spec child is terminal — no later stage is needed for that reading, and the verification
re-reads it there. The one thing stage 6 adds is the durable case: once the frontier reads `delivery`
only, it prints `stage 2` while a spec child is still open in the next iteration.

**The deletion of the three wayfinder tickets is the human lane's.** `multica issue delete` refused for a
seat at 14:19Z on 2026-12-12 ("issue deletion is restricted to its creator, the creating agent's owner,
and workspace owners or admins"), so the command is
`multica issue delete MIR-621 MIR-622 MIR-623 --yes`, run on the host whenever it is convenient. Their
decisions are in this page in full (D9, D10), so the retirement does not wait for it and nothing is lost.
They are cited as bare keys on purpose: a link to a deleted issue is dead. `wayfinder:map` sits on
MIR-433 (cancelled) and `wayfinder:task` on MIR-442 (done) and both are cleared by `issue label remove`,
which a seat may write.

**`just file` publishes its children through the platform CLI here.** `just file` requires `npm ci` and a
live workspace; the nine children below were created with `multica issue create --status backlog` and the
body `routes/issue.md` renders, because a created child must be `backlog` before the merge that approves
it (ADR-0055's Publication). `just epic` in stage 3 is the door that closes this gap for containers, and
`just file` remains the door for tickets.

**One measured drift rides stage 2.** `skills/to-tickets/SKILL.md` still publishes `Branch:` in its issue
template and in the verification's body, and `shared/instructions.md`'s ownership rule does not: ADR-0055
deleted the field and this skill kept it. It is the same clause as the kind — the kind is the base's only
carrier — so it is repaired there rather than filed as a finding against a merged iteration.

**The epic body's stage table is corrected in one place and only one.** The kind is stage 2 and the
container stage 3, because a spec child cannot carry `Kind: spec` before the value exists; the other
seven movements keep the epic body's contents and its order of file collision. This page's set is the
authoritative one, as the epic body says it is.
