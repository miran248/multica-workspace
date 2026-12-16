# Every change is an iteration, and only the release reaches `main`

`integration: MIR-608` — forked from `main` at `524c8b9`. `issue: MIR-609` — the epic's stage-1 spec
child; the merge of this page's pull request into that branch approves this record, ADR-0054,
ADR-0055 and the set named at the end. The set: MIR-609 in stage 1, four work children in stages 2 to
5, and the closing pair — the release in stage 6 and its verification in stage 7 — every later stage
published `backlog` with its planned owner.

`deployed-surface: none`. The artefact is the catalogue on `main` at the release's merge sha: prose,
route data, three recipes and the pins that read them. `none` is a checked surface, not an exemption.

Accepted 2026-12-11. Approval is the merge of this spec's pull request into `MIR-608`, which approves
the spec and the published set together. Nothing here is edited after that merge; a changed decision
is a new spec.

## Problem Statement

**The freeze made a found change cost a new epic, so the change was made in place instead.** ADR-0019
latches the approved slice at the first started child and answers a later change with a new epic. The
epic that released on 2026-12-11 then found four. MIR-607 was a real change: it was made in place and
written into MIR-600's decision log as "inside the frozen slice", which it was not. Three further
defects were recorded as owed, because no stage could take a diff and the freeze left neither a stage
nor a spec to file one in. A rule the delivery routes around is a ceremony, and the owed defects are
its bill.

**The base was a per-ticket field with a fallback, so a third of the slice landed on `main`.**
`shared/instructions.md:17` reads `Base: the ticket's Branch:, absent means main`. Three of one epic's
six delivery pull requests — #140, #142 and #143 — merged into `main` while the integration branch
existed and worked. The topology was prose; nothing in the graph made it true, and a fallback cannot
fail loudly.

**The pair was located by counting stages.** `GLOSSARY.md:255` reads the release as "the child of the
stage before the final one", `skills/to-tickets/SKILL.md:69` publishes the verification "in the final
stage", and `docs/factory.md:210` says "the stage before the verification child". An ordinal cannot
describe a kind: it breaks whenever a stage sits above the pair, it cannot name the pair when a failing
verification files another, and it forced the loop epic to keep a private copy of the iteration rule
at `docs/factory.md:343`.

**Promotion dispatched before it wrote.** `scripts/promote.js` posts the `promoted` record first and
writes the position behind the record's mention, so the child's run dispatches against a snapshot that
predates the write: six sightings in one day, each a refused `claimed` and a duplicate record. The
sixth left a record with no position at all — the previous epic's verification read `todo` with a
`claimed` record on it, and no row leaves `todo` for `delivered`. The recipe's own docstring states the
order the code does not implement.

**The drift detector cannot see three of the shapes this decision makes ordinary.** The container
exemption is derived from live children (`scripts/audit.js:140`, `:151-155`), so an epic whose children
are all terminal prints as a parentless ticket. A `promoted` record with no later position move — the
stalled promotion MIR-604 recorded as a P2 — is invisible. A child staged outside its iteration is
invisible too. All three become routine once the pair is a published kind and an iteration may be
filed after it.

## Solution

An epic stops being one approved set. It is one or more **iterations** — each a spec child and the
tickets that spec publishes — plus its **closing pair**, and **one change is one iteration**. A change
is approved where it belongs: by the iteration's own spec pull request, merged before its tickets
open. The pair is recognised by its published **kind**, and promotion refuses it while any delivery
child is open. A child's **base** is its parent's key, and only the release crosses into `main`. A
failing verification does not close the epic: the verdict is acceptance, the **epic body** records it,
and the next iteration is filed inside the same epic.

What ADR-0019 protected survives — one approval at a time, one open spec pull request, no drift under
a running set. What it cost — a new epic per found change — does not, and neither does the machinery
that enforced it.

## The unit at three sizes

- **A decision** is a spec with no tickets and no pull request; its deliverable is one line in
  `Decisions so far`.
- **A change** is a spec and the tickets it publishes: one iteration.
- **An epic** is iterations plus its closing pair.

Stated once, in the guide. The glossary defines the three terms, `to-tickets` slices an iteration, and
the loop section cites this rule instead of restating it.

## Implementation Decisions

### D1 — An iteration is a spec child and the tickets it publishes

An iteration opens with its own spec child, which publishes its tickets in `backlog` in stage order.
The iteration's spec pull request is its approval: it is merged before any of its tickets opens, and
one open spec pull request per epic still holds. MIR-279's second-spec-PR defect therefore stays
closed without a latch, because there is exactly one approval per iteration and never two in flight.
Inside an iteration the stage is the wait; a ticket that must follow another gets a higher stage, and
several tickets may share a stage only when they are genuinely parallel.

### D2 — One change is one iteration

A **change** is a defect the delivery found, a gap that blocks an acceptance criterion, or a decision
the delivery falsified. It joins the epic as a ticket at a stage above the work it corrects while the
iteration is open, or as the next iteration when the pair has been filed. **New capability is a new
epic**, so an epic still ends: the test is whether the request changes what the epic promised, or only
whether the promise came true. What replaces ADR-0019's freeze is not a wider window but a narrower
promise — the spec approves a change, not a fixed set, and an iteration's set is settled by its own
merge and by nothing else. No amendments section, no revision pull request, no superseded criterion.

### D3 — The closing pair is a kind, not an ordinal

The pair is the release and the verification that follows it, filed last by the spec run of the
iteration they close, in the epic's two highest stages. `just file` publishes the kind in the body —
`Kind: delivery`, `Kind: release` or `Kind: verification`, the glossary's three kinds — and the ordinal
read is deleted everywhere: no "stage before the final one", no "final stage", no stage number used to
name an iteration or the pair. Promotion takes the lowest open stage and promotes a stage holding a
pair child only when **every** `delivery` child under the epic is terminal, so a pair staged above an
open work stage waits and says which work stage it waits on. When a later work stage is filed above a
published pair, the Planner re-stages the pair's two children above it — `issue update --stage` on
those two tickets, no position, no record, no mention — because the platform's stage barrier orders
children by number. The number is bookkeeping for the barrier; the kind is what every seat and every
recipe reads.

### D4 — A failing verification files the next iteration, and the epic body carries it

The verdict is acceptance, not the merge (ADR-0041), so a `defect` class does not close the epic. The
verification completes; every child of the epic is then terminal; the platform's own sub-issue wake
starts the epic's assignee — the Planner — with no wakeup rule armed and no position written. In that
run the Planner rewrites the epic body's iterations section, one row per iteration: its stages, its
spec child's key, its verdict's class and the link to the verdict. It then files the next iteration's
spec child in `backlog` at the next stage, with the repeated pair above that iteration's tickets, and
applies `promoted` to the spec child, whose record is the starter. Nothing about the failure is
carried by a position, a status or a second lane: `## Iterations` in the epic body is the ledger, and
the epic stays where it is. A `deployment` verdict is the host lane's act and an `unverifiable` one
records the gap; neither files an iteration.

### D5 — A child's base comes from its ancestry

The base is a fact of the graph. A child of an epic targets the epic's key — its parent's identifier —
and the release is the only child whose base is `main`; the verification opens no pull request and its
surface is `main`. `Branch:` leaves `routes/issue.md` and every published body, and `Kind:` takes its
place, so the one child that crosses into `main` says so by kind rather than by a line an author types.
`just file` takes `--kind`, refuses `--branch`, derives the base, and creates every child in
`backlog`. The five seat briefs, the guide and the glossary read the derived base and no fallback, and
`just audit` prints a delivery pull request based on `main` and a live body that still carries
`Branch:`.

### D6 — A published child is proposed work

A child is created in `backlog`, and `just file` passes that status itself. A creation that lands in
the project's default `todo` with an agent assignee dispatches that seat before the merge that would
approve the set — measured on this epic's own stage-1 child, and on the previous epic's verification
whose promotion record left it there. Nothing starts until the merge approves the set and `promoted`
moves the child.

### D7 — One branch per epic, and the pair is the only way onto `main`

The integration branch is the epic's key, forked from `main` at the spec sha before the spec pull
request exists. Every delivery pull request heads its ticket's key and bases on that branch; the
release pull request heads the release child's key and bases on `main`. No ticket body names a base,
and no seat infers one.

### D8 — No version shorthand

release-please owns the version, the catalogue has exactly one, and an epic is named by what it
changes. No live carrier names an epic by a generation number, and an ADR or spec that already did is
a merged record and stays as approved.

### D9 — The owed defects ride as this iteration's tickets

Iteration 1's four work tickets are the slice's own defects, not a second epic: promotion's write
order and its pin; the base derivation with the `Branch:` removal; the audit's three lines; and the
docs migration. ADR-0052's typo is carried by ADR-0055 because a merged ADR is immutable, and
ADR-0052's starter-less recovery needs no ticket — the table already answers it, since a seat whose row
is refused can route `stuck`, whose mention starts the Planner's run, so no seat needs to start itself.

## What this retires, and where

| Retired | Carrier today | Replaced by |
| --- | --- | --- |
| The reslice window, the freeze latch, the revision pull request, the superseded criterion | `docs/adr/0019-the-slice-freezes-at-the-first-started-child.md:20-42` (the Decision), `docs/factory.md:393-419`, `roles/planner.md:10-12` | D1, D2: a change is a ticket in the epic's open iteration or the next iteration, approved by that iteration's spec merge |
| `Base: the ticket's Branch:, absent means main` | `shared/instructions.md:17` | D5: the base is the parent epic's key; `main` only for the release |
| The per-ticket `Branch:` field | `scripts/file.js:24,30,34,79` (`--branch`), `routes/issue.md:2` (`Branch: {{branch}}`) | D5: `Kind:` in the body and the derived base |
| The ordinal read of the pair and of an iteration | `skills/to-tickets/SKILL.md:69`, `GLOSSARY.md:253-257` (`ticket kind` is "a stage read"), `docs/factory.md:210`, `:261` | D3: the pair is a published kind, and promotion reads it |
| The loop epic's private copy of the staging rule | `docs/factory.md:343` | D1: the guide states the unit once and the loop cites it; the loop's dispatch, park, count, heartbeat and journal rules stand |
| ADR-0040's fix cycle with no spec child | `docs/adr/0040-a-released-epic-takes-a-fix-cycle-not-a-new-spec.md:25-49`, `docs/factory.md` § The verification lane | D4: a failing verification files the next iteration, spec first |
| ADR-0019 itself | `docs/adr/0019-the-slice-freezes-at-the-first-started-child.md` | ADR-0054, which supersedes it by name; the merged record is not edited |
| ADR-0041's stage-ordinal reading | `docs/adr/0041-every-release-is-followed-by-a-verification.md:27-43` | ADR-0055, which keeps the pair rule and supersedes the numbering |
| ADR-0052's `a second sea` typo | `docs/adr/0052-a-seat-applies-the-row-it-computes.md:30` | ADR-0055 carries the correction; the merged record is not edited |
| The `Factory N` shorthand | the guide, the glossary, `to-tickets`, the loop spec | D8: the epic is named by what it changes |

## Testing Decisions

The offline matrix is where each rule is held, because the repository runs no CI (ADR-0047) and a
delivery pull request into the integration branch runs no check:

- **Promotion.** A fixture epic whose pair is staged above an open work stage promotes the work stage
  only; a second run writes nothing; the recorded write order puts the position before the record.
- **Creation.** `just file` refuses `--branch` and an undeclared kind, writes `Kind:` and no
  `Branch:`, derives the base for the three kinds, and creates in `backlog`.
- **Audit.** Three fixture reads: a container whose children are all terminal; a `promoted` record with
  no later position move; a delivery child above a published pair. Each prints one line, sorted, and
  the run exits non-zero.
- **Prose.** The pins that quote the retired sentences move to the new rule rather than being deleted;
  a test edited to match a half-migrated page is the migration failing.

## Live acceptance

Run on the released workspace, and recorded on the verification child. The catalogue is stateless, so
the evidence belongs on the ticket, never in this repository.

| Scenario | Shape | Expected evidence |
| --- | --- | --- |
| iteration walk | a change ticket published, promoted, delivered, reviewed and merged on the epic's branch under its own key | the run ids quoted; the pull request bases on the epic's key |
| pair waits | a fixture epic with an open work stage and a published pair | `just promote` promotes the work stage and names the pair stage it skipped and why |
| write order | a promoted child's timeline | the position write precedes the `promoted` record; the child's first run reads the new position |
| base on ancestry | `just file` for a delivery child and for the release | `Kind:` and no `Branch:`; the delivery pull request bases on the epic's key, the release on `main` |
| audit's three lines | a container with all children terminal, a stalled promotion, a child above the pair | one line each, sorted, non-zero exit, no write |
| next iteration | a failing verification | the verdict names its class; the epic body's iterations row cites it; the next spec child is filed `backlog` and promoted |
| one unit | the guide, the glossary, `to-tickets`, the loop spec | the unit is stated once; no carrier names the pair by ordinal; no live carrier names an epic by a generation number |

## Out of scope

- **Any new status, table row, event, label, property or wake rule.** The seven positions, the twelve
  events and the three declared wake members stand.
- **Cutting the five seat briefs.** Only the delivery and base paragraph they already carry changes.
- **The loop epic's container or the wayfinder labels.** Only the loop's private copy of the staging
  rule is deleted.
- **A second verification lane, or a rework cycle as a status pair.**
- **The re-triage of the parentless private-project epics (MIR-599) or their two parentless tickets.**
- **Any change to `main` outside the closing release.**

## Proposed breakdown

Iteration 1 — the unit, its base and the owed defects. Four work children, then the epic's closing
pair. Every child is published `backlog` by this run, with `Repo:`, `Branch:` and its planned owner;
the four below are stages 2 to 5, and the pair is stages 6 and 7.

| stage | ticket | owner | delivers | check |
| --- | --- | --- | --- | --- |
| 1 | MIR-609 — Spec: an epic is iterations plus one closing pair | planner | this page, ADR-0054, ADR-0055 and the published set | this pull request merged on `MIR-608` |
| 2 | MIR-610 — Promote: the pair promotes last, and the position lands before the record | implementer | `promote.js`: the kind rule on the frontier, the position write before the record, the skipped-pair reason | `just test`; a dry run on a fixture epic with an open work stage and a published pair |
| 3 | MIR-611 — Base: a child's pull request targets the epic's branch | implementer | ancestry-derived base; `--kind` on `just file`; `Branch:` gone from the template, the briefs, the guide and the glossary; the `backlog` publish; two audit lines | `just test`; `just validate`; `just audit` |
| 4 | MIR-612 — Audit: a closed container set, a stalled promotion, an unfiled child | implementer | `audit.js`: the closed container set, the stalled-promotion line, the slicing line | `just test`; `just audit` against the live workspace |
| 5 | MIR-613 — Docs: the guide loses the freeze, the reslice window and the ordinal arithmetic | implementer | the contract, the guide, the glossary, `to-tickets`, the loop spec: one statement of the unit, the pair by kind, the epic body's ledger, no `Factory N` | `just validate`; `just test` |
| 6 | MIR-614 — Release: iterations, one branch, and the pair last | release | the catalogue squashed onto `main`, the workspace reconciled | `just sync --dry-run` empty at the released head |
| 7 | MIR-615 — Verify the iteration unit and the pair | general | one live iteration walked end to end, the recipes read back on the released workspace | a verdict at `in_review` on the general seat |

## Further notes

Two facts measured while publishing this set, recorded because the next run reads them rather than
re-deriving them.

**`just file` lands a child in `todo`.** The recipe's create carries no `--status`, so a child arrives
in the project's default position — `todo` with an agent assignee, which dispatches that seat before
the spec pull request has approved the set. This epic's own stage-1 child arrived that way, and so
did the previous epic's verification. Published children were therefore created through the platform
CLI with `--status backlog` and the bodies `just file` renders, and the recipe's status is D6's,
carried by stage 3.

**`just promote --dry-run` prints the frontier, not the set.** On this epic it prints `stage 1` and
`skipped MIR-609: already in_progress` — the stage the spec run holds — and writes nothing; the four
work children are read from `multica issue children`, which prints them in stage order. A recipe that
prints only the frontier cannot show a set, which is why stage 2's acceptance is about the frontier's
kind read and the skip reasons rather than a listing.
