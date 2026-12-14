# The wake write and the healed record

`integration: MIR-636` — the epic's branch, whose tree is `main`'s at `edacc0d` (MIR-724's release
squash of #197; the branch's own last commit is `277e53b`). `issue: MIR-744` — the epic's stage-18
spec child, iteration 2 of MIR-636. The merge of this page's pull request into that branch approves
this record and the set at the end. The set: this child in stage 18, two work children in stage 19,
and the closing pair — the release in stage 20 and its verification in stage 21 — every later stage
published `backlog` with its planned owner.

`deployed-surface: none`. The artefact is the catalogue on `main` at the release's merge sha: the
wake recipe's two container rules carry their declared instruction, and the audit's missing-row check
accepts the guard's `stuck` record as the row a silent run wrote.

Accepted 2026-12-14. Approval is the merge of this page's pull request into `MIR-636`, which approves
the spec and the published set together. Nothing here is edited after that merge; a changed decision
is the next iteration's spec.

## Problem Statement

Iteration 1's verification, [MIR-725](https://multica.ai/miran248/issues/MIR-725), read the released
catalogue at `edacc0d` live and found two defects. The Reviewer's verdict classed them `defect` at
that head: A5 of the epic's acceptance was not met, and the healed ticket never settled. Both are
measured on the released catalogue, not inferred.

**The wake write fails at the platform's required field.** `just wake MIR-727` (a throwaway
container that files child epics) and `just wake MIR-729` (a throwaway ordinary container) both exit
5 on the first live write:

```text
Invalid request: invalid wakeup: instruction must contain 1–12000 bytes
Command failed: multica --workspace-id … issue wakeup create 01a274e5-05e1-73fb-931e-972d513d55cc --kind every --every 24h --agent-id 3b5e2f5a-169d-4a83-bd56-280e6cecc555 --output json
```

`scripts/wake.js`'s `heartbeatFlags` and `parkFlags` pass no `--instruction`; only `guardFlags` does,
with the text read from `templates/declared.json`'s terminal-run guard member. The platform refuses
the create, so zero rules land on the container — no heartbeat, no park release, and no guard on any
child: `issue wakeup list` stayed at 0 on `MIR-727`, `MIR-729`, `MIR-728` and `MIR-742` after the
attempts. The recipe's health check compares no instruction for either container rule, and the
declared member "the loop epic's two" carries both shapes with no `instruction` field at all, so the
audit could not require one either. The wake test double in `tests/wake.test.js` builds a rule from
the flags and accepts an absent instruction (`instruction: flag(args, 'instruction')` set to null),
which is why `just test` was 318 pass, 0 fail while every live write refused.

**A guard-healed ticket still prints a missing record.** With the guard armed on the `MIR-742`
fixture, a comment-started planner run (`01a274ea-a499-7727-9af3-7ce76862a27c`) ended at 14:18:09Z
writing no record. The guard fired once on `task.completed` and its run applied `stuck` at 14:19:23Z:
the ticket reached `blocked` (`hold-reason = needs-info`) with the note `run 01a274ea-a499-7727-9af3-7ce76862a27c
ended completed with no record`, and the rule read `enabled: false`, `fire_count: 1`. `just audit`
still printed:

```text
MIR-742: a record from the run ≠ none (run 01a274ea-a499-7727-9af3-7ce76862a27c, ended 2026-12-14T14:18:09Z, still blocked)
```

`scripts/audit.js`'s `missingRow` looks for a record only inside the silent run's own window
(`started_at` to `completed_at`), and `recordEvents` parses the record's first line and drops the
note below it, which names the run. The healing record lands after the run's window by
construction. Because `scripts/wake.js`'s `planGuard` reuses `missingRow` as its whole check, a
re-armed guard reads the same healed ticket as missing its record too, so the healed state cannot
settle and `just audit` stays non-zero for every ticket the guard heals.

## Solution

The two container rules gain the instruction the platform requires, declared once and read by the
recipe, the health check and the audit from one table: the loop's two rules become two declared wake
members — the heartbeat floor and the park release — each with its own instruction beside the guard's,
and the recipe writes that text on create and in place update while refusing before any write when a
member's instruction is missing, empty or over the platform's 12000-byte limit. The wake test double
models the platform's required field, so a flag set that omits it fails offline.

The missing-row check learns that the guard's `stuck` record naming the silent run is the row that run
wrote, read from the same single `missingRow` function the audit line and `planGuard` already share.
A healed ticket prints no missing-record line, and a re-armed guard reads it as healed and writes
nothing; the guard still writes only `stuck` and is never a router.

## Non-goals

- **Re-deciding MIR-636's answered open items, or rewriting a merged ADR or merged spec** — the
  decided container shape, the wake set's existence and the guard's instruction text stay as
  approved; this page fixes the write and the read that missed them.
- **Any repository other than `miran248/multica-workspace`, and any change to `main` outside this
  iteration's closing release** — one repository, one integration branch, one release squash.
- **Any new status, route row, event, label or property, and any task-event router** — the guard
  writes no row but `stuck`, and no seat writes a position or mention by hand.
- **Any live wake rule written by a delivery ticket's run** — the live board evidence belongs to the
  verification child, on throwaway fixtures, the way MIR-725 measured the refusal.
- **Changing the heartbeat's interval, the park release's condition or budget, the guard's event set
  or mode, or the container predicate** — only the instruction declaration, the flag sets, the health
  read, the test double and the missing-row read move.
- **A second timeline reader for the healed record, a second wake declaration surface, or a second
  copy of the declared member names** — one reader answers both callers, and one table carries every
  instruction.

## Design

The change sits behind two existing seams and adds none.

- **The wake plan seam.** `scripts/wake.js`'s `planWake` remains the one planner for all three rule
  kinds: each rule is a spec carrying its purpose's flags, its shape and its instruction, and the
  instruction and match data are read from one declared member in `templates/declared.json`. The
  guard's existing read of its instruction is generalized to a member lookup shared by the three
  purposes; the plan refuses before the first write when an armed member declares no non-empty
  instruction or one over the platform's 12000-byte limit, the same way it already refuses an
  undeclared shape before any write. `healthy` compares the declared instruction for every purpose,
  so a live rule carrying an absent or different instruction is updated in place, and a rerun against
  a reconciled container still writes nothing. The declared set's "the loop epic's two" member splits
  into two members — the heartbeat floor and the park release — because the schema's `instruction` is
  a per-member field and the two purposes carry different instructions; one purpose, one rule, one
  declared member is the deletion test: drop the instruction from a member and the recipe refuses
  before any write rather than sending the platform a refusal. `matchesWake` already refuses a live
  rule whose instruction differs from its member's, so the audit reads the new text for free.
- **The missing-row seam.** `scripts/audit.js`'s `missingRow` stays the single reader of "did this
  run write its row", called by the audit's `a record from the run` line and by `planGuard`. The
  parsed record keeps the comment's note beside the first-line record, so one parse of the timeline
  serves both the record identity and the run it names; `stalledPromotion` and `recordAhead` read the
  same parsed records and are unchanged. `missingRow` treats a `stuck` record whose note names that
  run as the row the run wrote, in addition to a record inside the run's window; a `stuck` record
  naming a different run, or no run, does not close it. The guard's note already names the run it
  read (`run <id> ended <status> with no record`), so the writer is unchanged.
- **The pattern each piece follows.** The guard's instruction is already read from the declared table
  and compared in `healthy` and `matchesWake` (D9, D10); the guard's note already names the run it
  read. This iteration extends both precedents to the two container rules and to the reader rather
  than inventing a second declaration or a second read.
- **Deliberately not built.** No router, no new row, no second timeline scan, no change to the
  record's stored shape or the note's wording, and no second instruction carrier in JavaScript.

The one catalogue prose move the split forces: `shared/instructions.md`'s wake bullet names the
declared members, so it moves from four names to five once, with the pin that counts them and each
rendered seat brief following the one shared file. No role brief names the loop's two by member name.

A single iteration carries the two fixes because they are two halves of one verdict's repair and
share no code path: the wake write is a recipe-plus-declaration fix and the healed record is one read
in the audit the guard also calls. They ship as two same-stage work children — each small enough for
one review pass — then the closing pair.

## User Stories

1. As the Planner, I want `just wake <epic>` to pass a non-empty instruction on the heartbeat and the
   park release, so that a live container actually gains its two rules instead of failing on the
   first create.
2. As the Planner, I want the recipe to write the same instruction on create and on in place update,
   so that a re-enabled paused or spent rule carries the declared text.
3. As the Planner, I want the heartbeat's instruction to state the daily re-read it owns, so that the
   woken run promotes a frontier child, re-arms a spent guard and never re-decides a live batch.
4. As the Planner, I want the park release's instruction to state that the member's flip is read and
   the container reassigned to the Planner before the run ends, so that the park is flipped, not
   implemented.
5. As the operator, I want each container rule's instruction declared once in
   `templates/declared.json`, so that the recipe, the audit and the reader of the contract cannot
   disagree about the text.
6. As the operator, I want `just wake <epic>` to refuse before its first write when an armed member
   declares no instruction or one the platform would reject, so that a declaration gap is a local
   failure, never half-armed rules.
7. As the operator, I want a hand-armed heartbeat or park rule carrying a missing or different
   instruction to be updated in place to the declared text, so that the recipe reconciles rather than
   creating a second rule.
8. As the operator, I want a second run of `just wake <epic>` to write nothing once the rules carry
   their declared instructions, so that the recipe stays idempotent.
9. As the operator, I want the audit's declared wake set to print a line for a heartbeat or park rule
   whose instruction differs from its declared member's text, so that drift is visible.
10. As the test reader, I want the wake test double to refuse a create or update whose `--instruction`
    is absent, empty or over the platform's limit with the platform's own refusal, so that a flag set
    the live platform rejects fails offline.
11. As a reviewer, I want a fixture that drops `--instruction` from the heartbeat or park flag set to
    fail the suite, so that the MIR-725 regression cannot return silently.
12. As the Reviewer, I want the shared wake bullet to name the declared members once and the pin to
    count them, so that splitting one member into two is carried in the one prose copy.
13. As the Guard, I want a ticket whose silent run I healed to read as having its record, so that a
    re-armed guard writes nothing and posts nothing.
14. As the audit reader, I want `just audit` to stop printing `a record from the run` for a ticket
    whose healing `stuck` record names the run, so that `just audit` can return to zero after a heal.
15. As the audit reader, I want a `stuck` record naming a different run, or no run, not to close the
    line, so that a record written for another reason never masks an unwritten row.
16. As the maintainer, I want the record's note read beside its first-line record from the one
    timeline parse, so that the note's reader adds no second scan or second parser.
17. As the maintainer, I want `missingRow` to remain the one function both the audit line and
    `planGuard` call, so that the audit's check and the guard's instruction cannot drift apart.
18. As the maintainer, I want the guard to write no row but `stuck` and to remain never a router, so
    that the transition stays in the run holding the row.
19. As the operator, I want a healed ticket in `blocked` to stay silent on the idle line, so that the
    heal changes no resting-position rule.
20. As the Planner, I want iteration 2's set published `backlog` before the spec pull request leaves
    the spec position, so that the merge approves the set and the frontier wake promotes it once.
21. As the Reviewer, I want the release child squashed onto `main` as one commit carrying its key, so
    that both fixes land together for verification.
22. As the general seat, I want a released catalogue on `main` whose `just wake` writes live rules
    with instructions and whose healed ticket stops printing, so that MIR-725's A5 and its second P2
    both read met.
23. As the epic, I want the verification to accept the iteration on a `pass` verdict or file the next
    iteration on a `defect`, so that the programme advances on evidence.

## Implementation Decisions

- **D1 — The instruction is a declared member's text; the container's two rules are two members.**
  `templates/declared.json`'s `wakes` array splits "the loop epic's two" into two members, the
  heartbeat floor and the park release, each with its own `instruction` string and its one match
  alternative (the heartbeat's cadence; the park release's single continuous agent-assignee
  condition — `matchesWake` rejects the retired `issue_field` status shape and
  `tests/contracts.test.js` pins it as drift, while the recipe keeps `purposeOf`'s legacy read so an
  old park release is updated in place). The guard member and the other two
  members do not move, and the guard's instruction text is unchanged. The schema already carries
  `instruction` as a per-member string with a minimum length one; no schema field is added.
- **D2 — The recipe passes, checks and refuses the instruction from the declaration.**
  `scripts/wake.js` reads each armed member's instruction from the catalogue's one declaration, appends
  `--instruction <text>` to the heartbeat and park-release flag sets on create and update (the guard
  already does), and `healthy` compares it for every purpose. The plan refuses before the first write
  when an armed member's instruction is absent, empty or over the platform's 12000-byte limit (the
  platform's own bound, measured on `--help`/the live refusal). A rule lacking the declared text is
  updated in place; a rule carrying it is unchanged, so a rerun writes nothing.
- **D3 — The wake test double enforces the platform's required field.** `tests/wake.test.js`'s
  platform double refuses `issue wakeup create` and `issue wakeup update` when the `--instruction`
  flag is absent, empty or over 12000 bytes, with the platform's refusal message, and a fixture
  asserts a flag set without it fails. The existing heartbeat and park tests carry the declared
  instruction in their asserted writes.
- **D4 — The guard's `stuck` record naming the silent run is the row that run wrote.**
  `scripts/audit.js`'s parsed record keeps the comment's note beside its first-line record;
  `missingRow` treats a record of event `stuck` whose note names the silent run id as the row the run
  wrote, in addition to a record inside the run's window. The match is the run id the guard writes
  (`run <id>`), not a substring, so a record naming a longer or different id does not close the line.
  Both the audit's `a record from the run` line and `planGuard` go silent for the healed ticket; a
  healed ticket's `stuck` record changes no other check, and the guard still writes only `stuck`.
- **D5 — The shared wake bullet moves once.** `shared/instructions.md`'s wake bullet names the
  declared members and moves from four names to five — cross-ticket conditions, the heartbeat floor,
  the park release, the terminal-run guard, and the reviewer's conflicts watch — and the pin that
  counts the names and each rendered brief follow that one file. The guide and the glossary name no
  member count and do not move.

## Testing Decisions

The repository runs no CI (ADR-0047), so the offline matrix is where the rules are held and the
verification child is where they are read live on the released workspace.

- **Good tests compare behaviour a reader can see**: the writes a plan would make, the flags a create
  passes, the drift lines an audit prints, the null a guard plans on a healed ticket. Not private
  helpers, and never a whole file quoted back.
- **Every fix gets a negative.** The double refuses a flag set that omits `--instruction`; a rerun
  writes nothing; a hand-armed rule without the text is updated in place; a `stuck` record naming
  another run still prints the missing-record line; a ticket whose record landed inside the window
  stays silent as before.
- **Prior art**: `tests/wake.test.js`'s `wakePlatform` double and its create/update/rerun assertions,
  and the guard fixture that plans `stuck`; `tests/contracts.test.js`'s three residual fixtures and
  its declared-wake fixture and prose pins.
- **Which modules are tested:** `scripts/wake.js`, `scripts/audit.js` (`missingRow`,
  `recordEvents`), `templates/declared.json` and its loader, and the shared wake bullet's pin; no
  new module is added and no second detector is built.
- **Seams used:** `planWake`/`executeWake` for the write, the test double for the platform's field,
  and `missingRow`/`planGuard` for the healed record.

## Live acceptance

Run on the released workspace and recorded on the verification child. The catalogue is stateless, so
the evidence belongs on the ticket, never in this repository.

| Scenario | Shape | Expected evidence |
| --- | --- | --- |
| the wake write | `just wake <fixture epic>` on a throwaway container that files child epics, then a rerun | heartbeat and park release created with non-empty instructions, one spent guard per non-container child, a rerun writes nothing |
| the wake write, ordinary | `just wake` on a throwaway ordinary container, then a rerun | heartbeat and child guards, no park release, a rerun writes nothing |
| the healed record | a guarded fixture ticket whose comment-started run ends writing nothing | the guard applies `stuck` naming the run; `just audit` prints no missing-record line for it; a re-armed guard writes nothing |
| the suite | `just test` at the released head | the double refuses an instruction-less flag set and the healed-record fixture fails the read that ignored the guard's `stuck` record |
| the verdict | the released head on `main` | a verdict at `in_review` on the general seat: `pass` accepts the iteration, `defect` files the next |

## Out of Scope

- **Iteration 1's slice and MIR-725's other criteria.** They stay as delivered and accepted; this
  page repairs only the two defects the verdict found.
- **The merged specs and ADRs it cites.** They keep their text; no amendment is filed.
- **Any host step, deployment or package release.** The deliverable is the catalogue on `main`.
- **Any live state this page's own run does not claim.** It publishes a set, promotes nothing and
  moves no ticket but its own spec child.
- **A second detector, a second reader or a second declaration surface.** One table, one
  `missingRow`, one audit.

## Proposed breakdown

Iteration 2 — the wake write and the healed record. Two work children in stage 19, then the epic's
closing pair at stages 20 and 21. Every child is published `backlog` by this run, with `Repo:`, its
`Kind:`, its planned owner and its `## NON-GOALS`; this spec child is stage 18, so the frontier
reaches stage 19 only after this page's pull request merges.

| stage | ticket | owner | Blocked by | delivers | check |
| --- | --- | --- | --- | --- | --- |
| 18 | [MIR-744](https://multica.ai/miran248/issues/MIR-744) — Spec: one declared set, iteration 2 | planner | — | this page and the published set | this pull request merged on `MIR-636` |
| 19 | [MIR-745](https://multica.ai/miran248/issues/MIR-745) — Wake: the container's two rules carry their declared instruction | implementer | — | the two declared members with their instructions, the recipe's flags and health read, the refusal before a write, the shared wake bullet and its pin, the double's required-field refusal | `just test`; a flag set without the instruction fails the double; a rerun writes nothing |
| 19 | [MIR-746](https://multica.ai/miran248/issues/MIR-746) — Healed: the guard's stuck record is the row a silent run wrote | implementer | — | the note beside the parsed record, `missingRow`'s healing read, the healed fixture and its negative, the `planGuard` null check | `just test`; the healed ticket prints no line and `planGuard` returns null |
| 20 | [MIR-747](https://multica.ai/miran248/issues/MIR-747) — Release: the wake write and the healed record | release | — | both fixes squashed onto `main` as one commit carrying its key | `just validate` and `just test` green at the released head |
| 21 | [MIR-748](https://multica.ai/miran248/issues/MIR-748) — Verify the wake write and the healed record | general | — | the live wake write and the healed record on the released workspace | a verdict at `in_review` on the general seat |

`Blocked by` is empty for every child: one repository, one integration branch, no cross-slice edge,
so the stage barrier is the only wait.

### Stage 19 — Wake: the container's two rules carry their declared instruction

Carriers: `templates/declared.json`'s `wakes` (the heartbeat floor and the park release as two
members, each with its instruction; the guard unchanged); `scripts/wake.js`'s member instruction
read, `heartbeatFlags`/`parkFlags`/`parkShape`, `healthy`, and the refusal before the first write;
`shared/instructions.md`'s wake bullet and the pin that counts the declared names; `tests/wake.test.js`
(the test double's required instruction and its refusal, the existing heartbeat/park assertions, the
fixture that drops the flag, and its without-loop filter on "the loop epic's two" that refuses the
plan before a write); `tests/contracts.test.js`'s declared-wake fixtures and the without-loop fixture
that names the member. The guide, the glossary and the role briefs name no instruction text and do
not move.

### Stage 19 — Healed: the guard's stuck record is the row a silent run wrote

Carriers: `scripts/audit.js`'s `recordEvents` (the note kept beside the parsed record) and
`missingRow` (a `stuck` record naming the run counts as the row written); `tests/contracts.test.js`'s
residual fixtures (the healed MIR-742 shape prints no line, and a `stuck` record naming another run
still prints) and `tests/wake.test.js`'s `planGuard` fixture (a healed timeline plans null). The
guard's instruction text, `GUARD_EVENTS`, the `stuck` note's wording, `roles/planner.md`, the guide's
idle line and the route table do not move.

### Stage 20 — Release, and stage 21 — Verify

The release child carries `Kind: release` and its pull request is its own key into `main`; it merges
the base, runs the suite and records its readback. The verification child carries `Kind: verification`,
opens no pull request and is the acceptance's evidence on the released workspace, then records its
verdict at `in_review` on the general seat. Both are published last, in that order, and neither
carries a `## GOAL` beyond its instance.

## Further Notes

Facts measured while writing this page, recorded so the next run reads them rather than re-deriving
them.

**Baseline at the cut point.** The checkout's `.tool-versions` pins node `26.12.0`; at `edacc0d`'s
tree (`origin/MIR-636` at `277e53b`), `npm ci && just validate` is green and `just test` is 318 pass,
0 fail, 0 skipped. The page adds nothing under `scripts/`, `tests/` or `templates/`, so the suite is
unchanged by this commit; the release lane's check is the first place the whole matrix is read with
the fixes.

**The live refusal names the field.** The platform's refusal is exact — `Invalid request: invalid
wakeup: instruction must contain 1–12000 bytes` — and it fires on the first write, so a dry run
hides it: the dry run printed the planned flags with no instruction and exited 0 while the real call
exited 5. The test double's silence is the same shape: `ruleFrom` read the flag and stored null.

**The healing record lands after the silent window by construction.** `planGuard` builds the note
from the started run and the route posts the record when the guard run executes, which is after the
run's `completed_at`; there is no ordering that places it inside the window. The reader therefore has
to read the record by its event and the run it names, not by the window alone.

**The split of the loop's two rules into two members is a consequence of the schema, not a re-decision.** The declared
wake schema carries `instruction` per member, and the guard already proves the pattern: one purpose,
one member, one exact instruction the audit compares. The loop's two rules have two different
instructions, so one member cannot carry both without one going unchecked or the platform receiving
the wrong text. No open item of MIR-636 asked how the member count is shaped; the four names become
five where they are named once, in `shared/instructions.md`.

**MIR-725's fixtures are the live shape the verification repeats.** The verification that found
the refusal armed the guard by issuing the exact platform call the dry run printed, on a throwaway
project with throwaway tickets and branch refs, and deleted every fixture afterwards so the only
open pull request was the pre-existing one and `main` stayed `edacc0d`. Stage 21 repeats that shape
on the released head and deletes what it creates.
