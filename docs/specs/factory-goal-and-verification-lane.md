# The goal and the verification lane

`integration: MIR-498` — forked from `main` at the spec sha. `deployed-surface: none`: this is a
catalogue of prose, workflow text and tests, so the artefact is consumable on `main` at the
release merge sha, and the verification reads that sha rather than a URL.

Accepted 2026-12-09. Approval is the merge of this spec's pull request into the epic's
integration branch, which approves the spec and the published set together. Nothing in this
document is edited after that merge; a changed decision is a new spec.

## Problem Statement

**Every seat optimises locally, and nobody owns the total.** The catalogue states what each seat
must not skip — gates, checks, required sections — and says nothing about how much a seat should
*do*. The live result is visible on the epics: a spec that needs a paragraph grows a design
essay, a delivery ticket grows a scope nobody asked for, a review adds style nits that cost a
round trip, a release carries an opportunistic fix, and the epic grows children that could have
been one. Each addition is defensible alone; together they are why a slice that ends in one
paragraph of behaviour costs several days of handoffs.

**Nothing measures the budget, and nothing should.** The catalogue deleted its length caps
because a cap on bytes makes a seat write shorter, not smaller, and because a gate on size invites
gaming rather than judgement. So the goal cannot arrive as a number: it has to arrive as a
*declared* budget a reviewer can check against a diff — what this ticket may touch, and what the
slice deliberately does not do.

**A slice ends when its code merges, which is not when its behaviour works.** The Factory's last
child is the release: the release PR squashes the integration branch onto `main`, the Reviewer
merges it, and the epic is accepted. Nothing checks the released surface. A release that merges a
tree the catalogue cannot load, a sync that never runs, or a prompt that never carries the new
clause is accepted exactly like one that works, because the only evidence the epic reads is the
merge itself. The integration branch is scratch and the release is a single squash, so the merge
sha is the first moment the real artefact exists — and the last moment anyone looks.

**A failed check today has no route.** There is no verification column, so a defect found after
the release has no ticket kind to sit in: the choices are a new epic (which pays a spec, a slice
and a release to fix one line), a direct PR into `main` (which leaves the epic's acceptance
false), or nothing. And a failure that is *not* a code defect — the host step did not run, the
sync was never executed, the artefact is missing — has no route at all, so it gets treated as a
defect and pays for a code cycle it does not need.

## Solution

State the goal once, in structural terms, in the contract every seat reads; give each seat the one
clause that turns it into its own job; require a design and a non-goal list in every spec; and add
a verification lane after the release, on the seats that already exist, whose verdict either
closes the epic or opens a fix cycle inside it.

- **One goal clause in `shared/instructions.md`.** *The fewest steps that still meet the done
  line.* It binds the work and never the workflow: no seat saves a step by skipping a gate, a
  check or a required section. Scope is declared **before** the diff — `## Touch` on the ticket,
  `## Non-goals` in its spec — so the budget is a fact the reviewer reads rather than an
  impression. A breach is a finding, never a block, and a seat may re-forecast before the diff.
- **Six clauses, one per job.** Planner, Implementer, Reviewer, Release and General each gain the
  sentence that expresses the goal as their work; the human lane gains it as the
  `awaiting_merge` column text, because that is the only prose the member seat reads. A shared
  goal that arrives as five different jobs needs five different sentences; one sentence copied
  five times would be ignored five times.
- **Same-stage children carry disjoint budgets.** Two children on one stage must not claim the
  same file: a diff outside its own declared scope, or into a path a same-stage sibling claims,
  is a reviewer FAIL — and so is a diff the reviewer cannot cover in one pass, citing the files it
  could not reach. Size is judged in files cited, never in a number.
- **Every spec declares a design and a non-goal list.** `## Design` is required when the slice has
  more than one delivery child or its budget spans a module; otherwise it is the one line
  `## Design: none — single ticket, <n> files`. It is reviewed at `spec_review` against the seam,
  the deletion test, the existing pattern it follows and what is deliberately not built —
  reviewed, not merely present.
- **The lane rides the existing `general` seat.** Two new columns, no new agent: `verify_progress`
  is handled by `general` — the only unsandboxed seat, so the only one that can read a deployed
  surface — and `verify_review` by the Reviewer, judging evidence instead of re-running the
  deployment. The spec declares `deployed-surface: <url | package | none>`; `none` is a valid and
  *checked* surface (the artefact is consumable on `main` at the release merge sha), so no epic
  silently loses its last gate.
- **A verification completes on its verdict.** It opens no pull request, so it has nothing to
  merge: the Reviewer posts the verdict with its class and per-criterion evidence, then moves the
  ticket to `done`. The **epic's** acceptance reads that verdict — PASS closes the epic, FAIL
  files the fix cycle.
- **A released epic may gain a fix cycle without a new spec.** FAIL of class `defect` files
  fix → release → verify inside the same epic, with no spec child: the approved slice is
  unchanged, so there is nothing to re-approve, and the fix's acceptance is the failing
  verification's evidence. The fix must be released, because the integration branch is not the
  verified surface.
- **Every verdict names its class, and the class decides the route.** `defect` opens the fix
  cycle. `deployment` — the release did not land, the host step failed, the artefact is missing —
  opens no code cycle: the verification ticket moves to `blocked` for triage and the deploy is
  redone by `general` or the human lane. `unverifiable` completes with an `inconclusive` verdict
  and the epic's acceptance records the gap. Cycles are uncapped; the **same class on two
  consecutive cycles** parks the epic in `human_progress` with both verdicts side by side, because
  a repeated class is a decision no seat may take.
- **Release and verification are a pair.** A release is always followed by a verification, so the
  epic's last child is always a verification child. `roles/planner.md`'s "the final child is
  release" is superseded.

## Design

**The seam.** This repository has no runtime of its own; its contract is text and its seam is the
pins. So the slice is designed at that seam: the *rules* go where a seat reads them — `shared/`,
`roles/`, `skills/` — and the *lane* goes where the platform acts on it, the workflow's column
instructions. Nothing new sits between them: the goal clause is read through the existing prompt
render, and the two columns are read through the existing promotion. The verification lane is
reached by the one handoff the catalogue already has — a status move — and its completion is the
one place a status move replaces a merge.

**The no-PR exception is carved where the drill lane carved its own.** `shared/## Handoffs` says an
empty pull-request read is the operator's fix and a `blocked` move, and a verification opens no
pull request at all — so that rule cannot be read against it. The exception is stated in the
carrier that owns the ticket kind, not in shared: `verify_progress`'s column text says the
evidence comment is the deliverable and there is no link to read back, and the guide states it
beside the pair, exactly as the drill lane's "no pull request, no merge" is stated in the column
text and the guide without editing shared. `shared/## Handoffs` is not touched, and a delivery run
that finds the two texts side by side cites the column rather than "fixing" shared.

**The deletion test.** Delete the goal clause and the five seat clauses are the only carriers
left, so each seat re-derives "how few steps" from its own column text and the slice drifts as it
already has. Delete `## Design` and each spec decides for itself whether a seam is worth stating,
which is how a slice of one paragraph acquires a design essay. Delete `verify_progress` and the
epic's acceptance returns to the release merge: the lane cannot be replaced by a condition, a
label or an autopilot, because the platform has no verification event and a condition cannot run a
check. Delete `verify_review` and the verdict has no class, so `deployment` pays for a code cycle
it does not need. Each part earns its removal only by reappearing in a seat.

**The existing pattern.** The verification's completion is the pattern the drill lane already
uses: a ticket whose deliverable is evidence completes on the evidence, without a pull request and
without a merge. The two columns are the pattern `release_progress`/`release_review` already uses:
one work column on a seat that acts, one review column whose verdict is independent, the pair
declared, the FAIL routed back. And the class-to-route table is the pattern `blocked` already
uses: triage is a lane, not a park.

**What is deliberately not built.** No new agent, no second-model or panel review, no numeric
budget gate, no measurement scoreboard, no seeded-defect harness, no periodic audit autopilot, no
label. The lane is two columns and prose; the goal is one clause and six sentences.

## User Stories

1. As a planner, I want one goal clause I can point a slice at, so that "smaller" is an argument with a rule behind it rather than a taste.
2. As a planner, I want `## Non-goals` to be a required section, so that the scope I refuse is written before the diff instead of negotiated after it.
3. As a planner, I want `## Design` required only when the slice is wide, so that a one-ticket slice does not pay for a design essay.
4. As a planner, I want the promotion route for a verification child stated beside the four rows, so that the last stage starts without a second table.
5. As an implementer, I want my scope to be the ticket's declared list, so that "smallest" means "inside the budget" and not "as short as I can argue".
6. As an implementer, I want the receipts rule, so that the commands I ran are part of the delivery and not something a reviewer has to reconstruct.
7. As a reviewer, I want the smallest-change question asked before correctness, so that a diff that is right but too big is still a finding.
8. As a reviewer, I want a report of a check that did not run to be blocking, so that "passing" cannot be a claim.
9. As a reviewer, I want a deletion offered instead of a style nit, so that the cheapest finding is the one that removes code.
10. As a release seat, I want "the smallest promotion that lands the epic", so that an opportunistic fix does not ride a release.
11. As the general seat, I want a verification column that is mine, so that a host check has a lane instead of being claimed by a sandboxed seat.
12. As a reviewer, I want to judge verification evidence without re-running the deployment, so that the verdict is independent of the seat that produced it.
13. As a planner, I want the epic's acceptance to read a verdict, so that "accepted" means "the released surface was checked".
14. As a planner, I want a failed verification to open a fix cycle inside the epic, so that one defect does not cost a new spec, a new slice and a new release.
15. As a planner, I want `deployment` failures to skip the code cycle, so that a host step that did not run does not look like a defect.
16. As a planner, I want the same class twice to park the epic, so that a repeated failure is a decision for the human rather than a loop.
17. As an operator, I want `deployed-surface: none` to be a real, checked surface, so that a prose catalogue does not lose its last gate.
18. As a reviewer of a spec, I want the no-numeric-gate rule pinned, so that the goal cannot quietly return as a cap.

## Implementation Decisions

**D1 — The goal is structural, and its carriers are declarations.** The goal is: *the fewest steps
that still meet the done line*. It is enforced by two declarations that exist before the diff —
`## Touch` on the ticket and `## Non-goals` in its spec — and by nothing that measures. Three
consequences are explicit, because each has been the failure mode: no seat saves a step by
skipping a gate, a check or a required section; a breach of the declared budget is a finding, not
a block, so the review records it and the merge stays the human's decision; and a seat may
re-forecast before the diff — narrowing the budget as it learns is the goal working, not a
renegotiation. ADR-0038 records it.

**D2 — One clause per job, and the human lane gets a column sentence.** The goal arrives as five
different jobs, so it lands as five clauses: Planner (non-goals before the slice, the fewest
children, every scope filled from the slice and never guessed, tickets small enough to be accepted
in one review pass, several same-stage children preferred over one large one); Implementer (the
smallest complete diff inside the declared scope, every new branch or validation naming the input
that breaks without it or being removed, receipts on the ticket); Reviewer (the smallest change
that meets the done line first, correctness second, a deletion offered instead of a style nit, the
commands run recorded in the verdict); Release (the smallest promotion that lands the epic, no
scope, no opportunistic fixes); General (the host step asked for and nothing more, the evidence
reported, never a claim). The human lane's carrier is the `awaiting_merge` column text — merge
what improves the codebase, and a breach of the goal is a question, not a veto — because the
member seat reads that column and no role file.

**D3 — Same-stage children declare disjoint budgets.** Two children on one stage run in parallel
against the same integration branch, so they must not claim one file. A diff outside its own
declared scope, or into a path a same-stage sibling claims, is a reviewer FAIL; so is a diff the
reviewer cannot cover in one pass, citing the files it could not reach. Size is judged in files
cited, never in a number — the budget is the list, and the list is what the reviewer reads. If two
childrens' budgets cannot stay disjoint, the breakdown splits them further rather than serialising
them, which is what this epic's own stage 2 does (D9).

**D4 — `## Design` is required, and reviewed, not merely present.** Every spec carries
`## Design`: required when the slice has more than one delivery child, or when its declared budget
spans a module; otherwise the one line `## Design: none — single ticket, <n> files`. It states the
seam the change sits behind, the deletion test, the existing pattern it follows and what is
deliberately not built. `spec_review` reviews it against those four, so a design section that
restates the solution is a finding. `to-spec` puts the section in its template; a spec written
before this rule that omits it is not edited — the rule binds the next slice.

**D5 — The lane is two columns on existing seats, with no new agent.** `verify_progress` is
handled by `general`, the only unsandboxed seat, so the only seat that can read a deployed surface
or run a host step; `verify_review` is handled by the Reviewer, whose job is an independent verdict
on evidence and never a re-run of the deployment. The spec declares
`deployed-surface: <url | package | none>`; `none` is a valid and checked surface — the artefact is
consumable on `main` at the release merge sha — so a prose catalogue still has a last gate. No new
agent, role, label, autopilot or wake. ADR-0039 records the lane and the three classes.

**D6 — A verification opens no pull request, and completes on its verdict.** There is no diff, so
there is nothing to link and nothing to merge: this is the one work column whose deliverable is a
comment, and the one review column whose completion is a status move rather than a merge. That is
why `verify_progress` is outside the `linked PR is the handoff` set while still being an agent
column, and why `verify_review` declares `done` as its `next` and `verify_progress` as its `back`
instead of `awaiting_merge`. The verdict names a class:
`defect` — the code does not do what the spec promises;
`deployment` — the release, the host step or the artefact did not land the surface the spec
declares;
`unverifiable` — the surface or the evidence could not be reached. `defect` completes the
verification as `done` and opens the fix cycle (D7); `deployment` moves the verification to
`blocked` for triage, from which `general` or the human lane redoes the deploy — no code cycle,
because no code is implicated; `unverifiable` completes as `done` with an `inconclusive` verdict
and the epic's acceptance records the gap rather than pretending to a PASS.

**D7 — A released epic takes a fix cycle without a new spec.** FAIL of class `defect` files
fix → release → verify inside the **same** epic, with no spec child: the approved slice is
unchanged, so there is nothing to re-approve, and the fix's acceptance is the failing
verification's evidence — the criterion that failed, the class, and the verdict that recorded it.
The fix must be released, because the integration branch is not the verified surface and a fix
merged there is unverified. Cycles are uncapped — a second defect after a second release is
ordinary work — but the **same class on two consecutive cycles** parks the epic in
`human_progress` with both verdicts side by side, because a class that repeats is a decision about
the remedy, and no seat may take it. ADR-0040 records this and amends ADR-0019's freeze:
[0019-the-slice-freezes-at-the-first-started-child.md](../adr/0019-the-slice-freezes-at-the-first-started-child.md)
freezes the *approved slice*; a fix cycle reuses that approved slice and adds no acceptance
criterion, so it is not a reslice and needs no revision PR. A real change to what the slice
promises is still a new epic, with the old epic's affected acceptance recorded as superseded and
cited.

**D8 — Release and verification are a pair.** A release is always followed by a verification, so
the epic's last child is always a verification child; `roles/planner.md`'s "the final child is
release" becomes "the final child is release plus its verification". The promotion mapping keeps
its four label-selected rows — the verification kind is selected by no label, so it is stated
beside the table: a verification child is promoted to `verify_progress`. ADR-0041 records the
pair.

**D9 — The breakdown, and why stage 2 is two file-disjoint siblings.** Stage 1 is this spec
child; stage 2 is two children whose declared budgets intersect in no file; stage 3 is the
release; stage 4 is the verification. The split follows the *pin boundary*, not the layer: a new
pin lands in the same child as the text it pins, and no new pin reads a file the other child
changes, so a same-stage sibling is green on its own head and needs no base merge to pass review.

That is why one child owns `shared/`, the five roles and `code-review` with
`tests/contracts.test.js` — the file that already reads shared and role text — and the other owns
the workflow, the guide, the two slicing skills and both factory test files, which already read
them. It is also why the promotion table keeps its four rows: a fifth row is authored in
`roles/planner.md` and pinned by both factory test files, so it would have made each child red
until the other merged. The verification kind is promoted by prose beside the table instead, which
is the smaller change and the one the missing row was asking for — the table answers *which label
selects which lane*, and no label selects a verification. A rule for the next slice, not just this
one: when a declaration and its pin fall in different files, either they share a child or the
declaration goes beside the pinned one.

**D10 — What must not change.** The exit rule in `code-review` keeps its four bullets: a
verification has no base and no merge, so it is outside the rule, and adding a fifth branch to it
would make every PASS ask a question that does not apply. `awaiting_merge` stays the only human
merge, and a verification never enters it. The ticket body keeps its three sections — `What`,
`Acceptance`, `Touch` — because a fourth section on every ticket is a cost the goal forbids; a
non-goal a child must respect is read from the spec the ticket names. The caps stay deleted: no
byte, word or line budget returns, and nothing measures a contract's length. No live platform
state enters the catalogue: no issue identifier beyond the integration branch this spec records,
no sha beyond the creation node, no workspace URL. `spec_review`, `in_review`, `human_review`,
`release_review` and `awaiting_merge` keep their handlers, their edges and their instructions.

## The exact text

The delivery tickets apply this text. A sentence that is here and not in the carrier is the
defect; a sentence in the carrier and not here is a finding.

### `shared/instructions.md` — the goal clause

A new first section, before `## Ownership`:

```md
## Goal
- The fewest steps that still meet the done line. The goal binds the work, never the workflow: no
  seat saves a step by skipping a gate, a check or a required section. Scope is declared before the
  diff — `## Touch` on the ticket, `## Non-goals` in its spec — a breach is a finding rather than a
  block, and a re-forecast before the diff is always allowed.
```

### The five seat clauses and the human lane's sentence

One bullet added to each role's existing list:

```md
roles/planner.md
- Serve the goal: `## Non-goals` before the slice, the fewest children that reach the done line,
  every ticket's scope filled from the slice and never guessed, each ticket small enough to be
  accepted in one review pass, and several same-stage children preferred over one large one.

roles/implementer.md
- Smallest complete diff inside the declared scope: every new branch or validation names the input
  that breaks without it, or it is removed, and the receipts — the commands run and what each
  returned — go on the ticket.

roles/reviewer.md
- Ask first for the smallest change that meets the done line, then for correctness: offer a
  deletion instead of a style nit, and record in the verdict the commands you ran.

roles/release.md
- Promote the smallest thing that lands the epic: no scope, no opportunistic fix, nothing the
  approved slice did not name.

roles/general.md
- Take the host step the ticket asks for and nothing more, report the evidence you found, and never
  let a claim stand in for a check.
```

The `planner` bullet list also loses its `/final child is release/` reading: the bullet becomes

```md
- `done` at acceptance; the final child is release plus its verification, because a release is
  always followed by one.
```

and one line follows the promotion table, inside the Planner contract:

```md
- A verification child is promoted to `verify_progress`, whatever the epic's labels: it is the one
  kind no mode selects, and it follows the release it verifies.
```

The human lane's sentence is appended to the `awaiting_merge` column instructions:

```md
Merge what improves the codebase; a breach of the goal is a question to answer, not a veto.
```

### `skills/code-review` — the forced questions and the receipts

A new section, after `## Delivery checks` and before `## The spec PASS set read`:

```md
## The goal questions

Answer all three in the verdict, on the Standards axis and before the verdict is written:

1. **The smallest change.** What is the smallest change that meets the done line, and is this diff
   nearer to it than that? A diff larger than that names what it adds beyond the done line, and an
   addition with no reason is a finding.
2. **The declared scope.** Does every changed path sit inside the scope the ticket declares, and
   does every new branch or validation name the input that breaks without it? A file outside the
   scope, or a branch no input breaks, is a finding.
3. **The receipts.** What did you run? The verdict carries each command and what it returned. A
   check you did not run is written as not run, never as passing; a run reported as passing that
   did not run is a blocking finding.
```

`## The exit rule` is not touched: its four bullets stand, and a verification is outside it.

### `skills/to-spec` — `## Design` and `## Non-goals`

Two sections added to the skill's `<spec-template>`, in this order after `## Solution`, and the
process step that opens the spec names them:

```md
## Non-goals

What this slice deliberately does not do, each with the reason. Together with the tickets'
`## Touch` this is the declared budget: a diff that crosses a non-goal is a finding, and a
non-goal that turns out to be wrong is changed before the diff, never explained after it.

## Design

Required when the slice has more than one delivery child, or when its declared budget spans a
module: the seam the change sits behind, the deletion test, the existing pattern it follows, and
what is deliberately not built. Otherwise one line: `## Design: none — single ticket, <n> files`.
```

### `skills/to-tickets` — the design and non-goal read

One paragraph in the process, between the vertical-slice rules and the breakdown read:

```md
Read the spec's `## Design` and `## Non-goals` before slicing. The children's scopes partition the
spec's declared budget — no child inherits the whole slice — and a child whose scope crosses a
non-goal, or whose stage order contradicts the design's seam, is a slicing defect fixed in the
breakdown, never a reason to widen one ticket. The ticket body keeps its three sections: the scope
lives in `## Touch`, and a non-goal a child must respect is read from the spec the ticket names. A
verification child is published like any other and promoted to `verify_progress`; its budget is
empty, and its `Branch:` line is `main`, the surface it verifies.
```

### `templates/workflows/factory.json` — the two columns

Both steps go after `awaiting_merge` and before `blocked`, in this order:

```json
{
  "status_key": "verify_progress",
  "new_status": { "name": "Verify progress", "category": "started", "icon": "half", "color": "#14b8a6" },
  "handler": { "type": "agent", "role": "general" },
  "next_status_key": "verify_review",
  "instructions": "Verify the released surface: read the ticket, its spec and the release's recorded identity, then execute each acceptance check against the surface the spec declares and record the command, what it returned and the sha it ran against. A `deployed-surface: none` ticket verifies the artefact on `main` at the release merge sha. This column opens no pull request — a verification writes no diff, so the evidence comment on this ticket is the deliverable and there is no link to read back. Report what you observed and what you could not reach; report configured, verified or pending, and never a claim. Then move the ticket to verify_review: the evidence is the handoff and the move is your last action. An external blocker moves the ticket to blocked with the reason."
},
{
  "status_key": "verify_review",
  "new_status": { "name": "Verify review", "category": "started", "icon": "three_quarters", "color": "#14b8a6" },
  "handler": { "type": "agent", "role": "reviewer" },
  "next_status_key": "done",
  "back_status_key": "verify_progress",
  "instructions": "Judge the verification's evidence where it was recorded: never re-run the deployment, and never take a claim for a check. Each acceptance criterion is pass, fail or unreachable, and the verdict names its class: `defect` — the code does not do what the spec promises; `deployment` — the release, the host step or the artefact did not land the surface the spec declares; `unverifiable` — the surface or the evidence could not be reached. Post the verdict with its class, the evidence per criterion and the commands the verification ran, then complete the ticket: this review has no pull request and no merge, so the verdict is the completion and the move to done is your last action. A `deployment` class opens no code cycle: move the ticket to blocked with the class and the missing surface instead. Evidence that cannot be judged goes back to verify_progress. Never verify your own work."
}
```

`blocked`'s instructions gain the verification lane in its triage sentence — `verify_progress`
joins the list of lanes a triaged ticket returns to — and `awaiting_merge`'s instructions gain the
human lane's one sentence quoted above.

### `docs/factory.md` — the guide

`just render-factory` regenerates the graph and the column table; the authored prose gains one
section, `## The verification lane`, placed after `## One integration branch per spec`, stating:
`verify_progress` on `general` and `verify_review` on the Reviewer; the pair rule; the
`deployed-surface` line and `none` as a checked surface; the three classes and their three
routings; the fix cycle with no spec child and its reading of ADR-0019; the uncapped cycles and the
same-class park; the completion on a verdict instead of a merge; and the no-PR exception — a
verification opens no pull request, so the empty-link read in shared `## Handoffs` is not applied to
it, and that rule stays untouched. Three authored passages move
with it: the promotion section says the verification kind is promoted to `verify_progress` beside
the four rows; `Who moves what` gains the verification work and review in the seats that own them;
and *Live acceptance* names the verification verdict as the epic's acceptance evidence.

## Testing Decisions

A good test here pins a rule once, in the file that owns the carrier, and asserts absence where a
rule must not return: this repository's tests *are* the contract, and its prior art is the pin —
`tests/factory-workflow.test.js` for the graph, the routes and the guide, `tests/contracts.test.js`
for the shared and role text, `tests/render-factory.test.js` for the generated guide. No test
asserts a sentence's length, and none asserts a count of words: the goal is pinned as a rule, never
as a budget.

This stage changes no test. It adds documents, and the existing pins already cover them:
`tests/docs.test.js` asserts every ADR is numbered and carries `## Context`, `## Decision` and
`## Consequences`, and every spec opens with its title and records its acceptance;
`tests/anonymity.test.js` scans every Markdown file for a live identity, a consumer name and an
absolute path; and the same file's link check resolves every relative link in `docs/`. Stage 1 is
green on those three unchanged.

**`tests/contracts.test.js` — stage 2, the seat child.** Changed:

- a pin on the shared `## Goal` section: the fewest steps, the no-skipped-gate qualifier, the
  declared budget, finding-not-block and the allowed re-forecast, each a phrase assertion;
- a pin per seat clause, one for each of the five roles, so a clause that loses its qualifier
  fails; the planner's clause, its `release plus its verification` reading and its
  verification-promotion line are pinned here, because this file owns the role text;
- a pin on `code-review`'s `## The goal questions`: three questions, the smallest change first,
  the deletion-over-nit rule, and the receipts rule with the blocking finding for a run reported as
  passing — and a pin that `## The exit rule` still has its four bullets;
- the glossary entries below, one definition each, which stage 1 landed;
- a negative: no numeric budget returns to `shared/`, `roles/` or `skills/` — the terms the caps
  test already forbids, extended to the new clauses.

**`tests/factory-workflow.test.js` — stage 2, the lane child.** Changed:

- `COLUMNS` gains `verify_progress` and `verify_review` after `awaiting_merge`, so the graph is
  seventeen columns, and the test's title moves with it;
- `PRESENTED` gains both, in workflow order, so the presentation declarations are checked;
- `ROUTES` gains `verify_progress: ['verify_review', 'blocked']` and
  `verify_review: ['verify_progress', 'done', 'blocked']`, and `blocked` gains `verify_progress`;
- `COLUMN_SNAPSHOT` gains the two rows — agent/`general`/`verify_review`/null and
  agent/`reviewer`/`done`/`verify_progress` — so a handler or edge change fails;
- a new verdict test: `verify_review`'s `next` is `done`, its `back` is `verify_progress`, it never
  names `awaiting_merge`, it names the three classes and the receipts, and `verify_progress` opens
  no pull request (`REVIEWS` and `WORK` stay the four PR columns each, with a separate
  `VERDICTS = ['verify_review']`);
- a new walk case: `verify_progress → verify_review → done` ends assigned to the Reviewer;
- the guide pins: the verification section's rules, the promotion prose, the pair rule, and the
  human lane's `awaiting_merge` sentence as the guide states it;
- the pins on `to-spec`'s `## Design` and `## Non-goals` template sections with the one-line
  escape, and on `to-tickets`' read of both plus the budget-partition sentence — both skills are
  read by this file already, and both change in this child.

**`tests/render-factory.test.js` — stage 2, the lane child.** Unchanged if the generated blocks and
the promotion section keep their shapes: the graph and column table are projections of the workflow
file, so both new columns appear when `just render-factory` runs; the promotion table stays four
rows and the exit rule two bullets, and the verification route is prose. If a rendered edge or a
promotion row is added instead, this file's counts move with it.

**`tests/sync.test.js` — stage 2, the lane child.** Changed, because two of its lines are the
deploy's own projection of the graph: the step-key array and the declared-status rows each list
every column, so a child that adds two columns cannot leave the file untouched and cannot be green
without it. The change is those two lists gaining `verify_progress` and `verify_review` in workflow
order with their icon and their colour; nothing else in the file moves. The declared budget carries
the path, so the budget states what the tests already require.

**`GLOSSARY.md` — stage 2, the lane child.** Changed in two places. The `human lane` entry says
every review declares `awaiting_merge` as its next, and a verification declares `done`; it becomes
"Every pull-request review declares `awaiting_merge` as its next, and a verification's verdict is
its completion." The `ticket kind` entry, and the `release child` and `slice release` entries that
read the stage off it, call the release the final-stage child; ADR-0039 makes the verification a
third ticket kind and ADR-0041 puts the release in the stage before the final one, so all three
move with the stage the lane added. The entry is the glossary's reading of the columns, and the
column set is what moved, so the entries move rather than the edges. The pins for both readings
live in `tests/factory-workflow.test.js`, the file this child owns, because
`tests/contracts.test.js` belongs to the sibling.

**`docs/factory.md`** is regenerated by `just render-factory` and asserted byte-for-byte by
`tests/render-factory.test.js`; no hand edit inside either generated block survives. The guide's
prose additions are pinned by `tests/factory-workflow.test.js`, not by the renderer.

**`scripts/render-factory.js`** is unchanged. **`tests/docs.test.js`** is unchanged.

## Live acceptance

`deployed-surface: none`, so the verified surface is the artefact on `main` at the release merge
sha. Stage 4 runs one verification and records one verdict, in the shape the class table implies.
The expected snapshot:

- `just validate` and `just test` are green at the release merge sha, on a fresh checkout;
- the workflow resolves seventeen columns, and `verify_progress` is handled by `general` while
  `verify_review` is handled by the Reviewer;
- `docs/factory.md`'s generated table and graph match the workflow file at that sha
  (`node scripts/render-factory.js --check`, the command `tests/render-factory.test.js` spawns; the
  `just` recipe takes no arguments), and the guide carries `## The verification lane`;
- the five rendered prompts carry the goal line: `shared/instructions.md`'s `## Goal` is present in
  the rendered shared contract, and each of the five roles carries its clause;
- `just sync` runs as a **host step by `general`** — the only unsandboxed seat — and reports
  `configured` with zero operations against the live workspace, plus a readback that the two
  columns exist with their handlers, their presentation and their edges;
- the live workspace's prompts carry the goal line, read back once after the sync.

The executed set is what the verification run actually observed: for each line above, the command
it ran and what the command returned. A line it could not run is reported as unreached and
becomes the verdict it deserves — `deployment` when the surface was not there to read,
`unverifiable` when the evidence could not be gathered — never a PASS by assumption. The epic's
acceptance reads the verdict, not this list.

## Non-goals

- **No new agent, role or seat.** The lane rides `general` and the Reviewer; a sixth role would be
  a new prompt, a new binding, a new runtime and a new budget for a check one seat can run.
- **No label, autopilot, migration or wake.** The verification is reached by the promotion the
  stage boundary already performs, and the `config-sync` autopilot is untouched.
- **No fifth bullet in the exit rule.** A verification has no base and no merge; the completion
  belongs to the column, and the shared rule stays four bullets.
- **No fourth section on the ticket body.** `Touch` is the budget; a non-goal list per ticket would
  repeat the spec and go stale.
- **No numeric budget, no measurement scoreboard.** Length is not size, and a count is a gate.
- **No live platform state in the catalogue.** No issue identifier beyond the integration branch
  this spec records, no sha beyond the creation node, no workspace URL.
- **No edit to an accepted spec.** The four ADRs are new; ADR-0019 is amended, never rewritten.

## Out of Scope

Second-model or panel review; a seeded-defect harness ("Crazy Ivan") that would prove the lane
catches a real defect; the periodic audit autopilot; a wayfinder map for a programme of slices; a
verification for a UI surface (this repository has none); and any change to the platform's own
handoff semantics — the lane is the catalogue's prose and two columns, nothing the platform
enforces.

## Proposed breakdown

Stage 1 is this spec child; its merge approves the spec and the set. Stage 2 is two children whose
declared budgets intersect in no file, so they run in parallel and each is green on its own head.
Stage 3 is the release onto `main`; its budget is the union of the slice. Stage 4 is the
verification, whose budget is empty and whose deliverable is the verdict — the epic's acceptance
reads it.

| Stage | Ticket | Planned owner | Delivers | `Touch` |
| --- | --- | --- | --- | --- |
| 1 | This spec child | Planner | This document, ADR-0038 to ADR-0041, the glossary terms, the proposed breakdown and the spec PR into `MIR-498`. | `docs/specs/`, `docs/adr/`, `GLOSSARY.md` |
| 2 | Carry the goal into the seats' contracts | Implementer | The shared `## Goal` clause; the five seat clauses, the `release plus its verification` reading and the verification-promotion line; the human lane's `awaiting_merge` sentence; `code-review`'s goal questions and receipts; the pins in `tests/contracts.test.js` and the glossary pins. | `shared/instructions.md`, `roles/planner.md`, `roles/implementer.md`, `roles/reviewer.md`, `roles/release.md`, `roles/general.md`, `skills/code-review/SKILL.md`, `tests/contracts.test.js` |
| 2 | The verification lane: the columns, the guide and the slicing skills | Implementer | The two workflow steps with their exact text, the guide's section and its moved passages, `to-spec`'s `## Design` and `## Non-goals` and `to-tickets`' read of both, and the graph, guide and skill pins. | `templates/workflows/factory.json`, `docs/factory.md`, `skills/to-spec/SKILL.md`, `skills/to-tickets/SKILL.md`, `tests/factory-workflow.test.js`, `tests/sync.test.js`, `tests/render-factory.test.js`, `GLOSSARY.md`, `docs/specs/factory-goal-and-verification-lane.md` |
| 3 | Release the goal and the verification lane to `main` | Release | One squash onto `main` carrying every merged child, the full check at the release head, and the merge sha the verification reads. | The union of stages 1 and 2 |
| 4 | Verify the released catalogue and the live lane | General | The verdict: `just validate` and `just test` at the merge sha, the rendered prompts carrying the goal line, the two columns read back in the live workspace after `just sync` runs as a host step, and `inconclusive` where a line could not be run. | None — evidence, no diff |

The two stage-2 children are file-disjoint by construction and that is the rule this slice has to
demonstrate on its own children: neither lists a path the other lists, and neither needs the other
merged to be green.

## Further Notes

**Why the goal is not a gate.** A gate is checkable by a machine, and "too many steps" is not: the
smallest change that meets a done line is a judgement about the codebase. So the goal is stated as
a declared budget — a list of paths and a list of refusals — which is checkable by a *reader*, and
the reviewer is the reader. A gate would also fail the catalogue's own test: it has no numeric
budgets left, and the reason they were deleted has not changed.

**Why the lane rides `general` rather than a new seat.** The check that closes this epic is a host
step — run the sync, read the prompts back — and only `general` runs on the host. A new agent would
need a runtime, a provider pin and a place in the promotion table to do what one existing seat does
with a column. The Reviewer judges the evidence because the independent verdict is the pattern the
catalogue already uses for a release; re-running the deployment would make the verdict a claim by
the seat that produced it.

**Why `none` is a surface.** A prose catalogue's artefact is its own consumability: the suite is
green at the sha, the workflow resolves, the prompts render. Writing `none` as "no verification"
would drop the last gate on exactly the slices that cannot fail a deploy — and those are the
slices whose regressions are silent, because nothing else reads them.

**Why the fix cycle needs no spec child.** The freeze in ADR-0019 protects the *approved slice*:
the criteria the human merged. A fix cycle changes no criterion — it makes the approved one true —
so re-approving it would ask the human to approve the same list twice, and a spec child would cost
a merge for it. What the epic must not do is change the promise, and that is still a new epic.

**Why the same class twice parks.** One defect after a release is ordinary; the same class twice
means the remedy was wrong — the criterion is unverifiable as written, or the deploy step is not
the deploy step — and choosing a different remedy is the human's decision. Parking with both
verdicts side by side is the cheapest way to ask.

**Reversibility.** Every judgement here is prose plus two declared columns: the columns can be
deleted, their text reworded, and the clauses removed by an ordinary spec, and a workspace that
syncs the change back needs no migration. The one-way door is the promotion: once a verification
child exists in a live epic, deleting `verify_progress` would leave it with no lane — which is why
the lane ships with its promotion route and the route is prose beside the table.
