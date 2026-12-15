# Using the Factory workflow

The Factory workflow turns a spec into merged code. It is bound to every live project, so an
issue created in a project enters these positions; an issue outside a project uses the
workspace Default workflow, whose statuses route nothing.

A **position** says where a ticket sits; the **assignee** says whose turn it is. The workflow file
is the source: `templates/workflows/factory.json` declares the seven built-in positions with no
handler, no `next`, no `back` and no presentation. `just render-factory` writes this guide's graph
and position table from it, and `tests/render-factory.test.js` fails when the two differ. The
prose around those blocks stays authored and is pinned by `tests/factory-workflow.test.js`; the
routes themselves are data in `routes/table.json` and are pinned by `tests/parity.test.js`.

**One table owns every transition.** `routes/table.json` maps `(status, event)` to
`(status, role)`, and `just route`, `just promote`, `just close` and `just audit` are its only
executors. The decision is [ADR-0048](adr/0048-one-table-owns-every-transition.md), which supersedes
[ADR-0004](adr/0004-columns-carry-agent-decided-routes.md); the 0.15.1 alignment — the floor, the
platform's semantics and the trial's per-row reading — is
[ADR-0057](adr/0057-the-alignment-with-multica-0-15-1.md); the approval artifact is
[ADR-0005](adr/0005-the-merged-spec-pr-is-the-approval.md); [ADR-0006](adr/0006-comment-first-merge-last.md)
records the comment-first order and the auto-merge ban; [ADR-0007](adr/0007-publish-the-slice-in-the-spec-run.md)
moves the slice publication into the spec run; [ADR-0008](adr/0008-spec-approval-targets-the-integration-branch.md)
retargets the approval merge at the integration branch,
[ADR-0009](adr/0009-release-the-spec-as-one-squash.md) releases the spec as one squash on
`main`, and [ADR-0014](adr/0014-the-merge-exit-is-read-at-the-pass.md) reads the merge exit
once, at the PASS; [ADR-0016](adr/0016-every-grilled-slice-takes-the-integration-topology.md)
deletes the second topology and asks the labels at the kickoff. The unit is
[ADR-0054](adr/0054-every-change-is-an-iteration.md), which supersedes
[ADR-0019](adr/0019-the-slice-freezes-at-the-first-started-child.md) by name, and
[ADR-0055](adr/0055-the-closing-pair-is-a-kind.md) states the pair and the ancestry-derived base;
the one-ticket link and
the unlink correction [ADR-0020](adr/0020-one-pr-links-to-one-ticket.md), and the
rule/expected-snapshot/executed-set reading
[ADR-0021](adr/0021-the-spec-records-the-rule-not-the-live-state.md).
[ADR-0022](adr/0022-branch-names-are-ticket-ids.md) makes every branch a ticket id,
[ADR-0023](adr/0023-a-rewrite-is-leased-and-never-required.md) leases a rewrite,
[ADR-0024](adr/0024-every-ticket-names-a-planned-owner.md) names a planned owner,
[ADR-0025](adr/0025-the-epic-is-in-progress-from-the-kickoff.md) starts the epic in progress,
[ADR-0026](adr/0026-the-platform-wake-is-the-wake.md) makes the platform wake the promotion,
[ADR-0027](adr/0027-the-release-lane-does-not-serialize.md) removes the release query,
[ADR-0028](adr/0028-one-human-seat-per-workflow.md) names one human seat,
[ADR-0029](adr/0029-a-dependency-wait-is-a-blocker.md) makes a wait a blocker,
[ADR-0030](adr/0030-the-catalog-declares-a-platform-floor.md) declares the platform floor and
[ADR-0031](adr/0031-the-stale-sweep-retires.md) retires the stale sweep.

## The seven positions

<!-- factory:graph:start (generated from templates/workflows/factory.json; do not edit) -->
```mermaid
flowchart TD
  backlog
  todo
  in_progress
  in_review
  blocked
  done
  cancelled
```
<!-- factory:graph:end -->

Seven positions and no arrows: no step declares a `next` or a `back`, so the graph routes nothing.
A ticket reaching a position does not dispatch the seat that would have handled it: the row's
starter is its last write, and which write that is — the record's one mention, or a `none` row's
position — is ADR-0006's. `done` and `cancelled` are terminal: no row leaves them. The Default
workflow is the platform's, it declares no step of its own, and it keeps accepting every status it
is handed. No custom status is declared: the near-twenty-status option was refused on the 0.15.1
trial's evidence, and [ADR-0057](adr/0057-the-alignment-with-multica-0-15-1.md) names the
condition that reopens it.

## The route table

`routes/table.json` is the whole route vocabulary, and a row is read as data:

- **`from`** is the position the ticket sits in and **`event`** is what happened; together they are
  the row's key. A pair with no row is refused, and the refusal prints the events that position
  accepts.
- **`to`** is the position the row writes, or `previous` — the pair the ticket held before its
  latest `stuck` record.
- **`role`** is the seat the row assigns: one of the five agent roles, the `human` seat, `owner`
  (the live assignee), `author` (the role in the latest `delivered` record), `previous` (the pair
  in the latest `stuck` record) or `none`.
- **`dispatch`** is `mention`, `none`, or the `promoted` row's kind-keyed map: whether the record
  carries one mention of the resolved seat. An agent mention starts that agent's run and the record
  is its evidence; the member mention notifies and starts nothing. `just promote` and `just close`
  read the row's map by the ticket's kind, so a container's promotion is quiet and a leaf's record
  mentions its planned owner. A `none` row carries no mention: its position is the starter, and the
  wake that position starts is ADR-0006's.
- **`property`** is absent, or the route's `hold-reason` operation.

`just route <ticket> <event> [--prose-file <path>]` resolves the row from the ticket's live
position and, unless `--dry-run`, applies it: the writes and their order, its `--no-start`
suppression and the residual it leaves are ADR-0006's, and one row is applied per ticket per run.
`just route` writes the run's handoff prose before the position write. The record is the
`transition-record` template (`routes/comment.md`), which `just route` renders with the mention the
row resolves; it is one line on the comment's first line — `**event**` · `from` → `to` · the
resolved seat's mention — with a note below it only when there is one, and on a `mention` row its
mention is the starter and last write. A transition is exactly one comment — the record plus at
most one note inside `routes/budgets.json`'s budget — and a run with more to say edits the ledger
or the spec rather than posting beside it. A record that would carry a second mention, one of a
seat the row did not resolve to, or any mention on a `none` row is refused before anything is
written, and the ticket's revision is read again before the first write, so a board that already
moved is refused with nothing written.

A seat learns where a ticket stands in one call: `just ticket <key>` prints the state line, the latest
record per event, the open linked pull request with its head and base, and, for a container, the
frontier stage with its children — inside `routes/budgets.json`'s line budget. The layout is
`scripts/ticket.js`'s, so this guide and the seat briefs name the call and never restate it. The
0.15.1 platform reads — run transcripts, full activity history, wakeup scans, CLI resolve-skip and
batch/claim — replace none of `just ticket`, `just audit` and `just measure`, so none is adopted
and each keeps one read path ([ADR-0057](adr/0057-the-alignment-with-multica-0-15-1.md)).

No platform step handler or workflow status reference is a carrier beside this table: the 0.15.1
trial refused a move for every row, and [ADR-0057](adr/0057-the-alignment-with-multica-0-15-1.md)
records the per-row reading and the condition a row would move on.

`just promote <epic>` walks the live children and applies the `promoted` row, with its kind-keyed
dispatch, to the frontier stage's `backlog` children; `just audit` reports every drift between the
table, the catalogue, the live workflow and the open tickets — the ticket's body against the
writer's lint, a live body still carrying `Branch:`, a live carrier still instructing a retired rule
declared in `templates/declared.json`, a delivery pull request based on `main`, a
partial row in any of its three residual states (a `promoted` record with no position behind it, a
record whose position never followed it, and a run that ended without writing a record), a child
staged outside its iteration, a parentless ticket an agent seat owns, a wakeup rule outside the
declared set in `templates/declared.json`, a ticket nothing can start — open, blocker-free, no run in
flight, no armed rule, and a position no lane rests in — an open ticket left at `todo`, one line
naming the `claimed` recovery row, and a `hold-reason` that disagrees with the position —
writes nothing, and exits non-zero on a line. Nothing else — not a role file, not a skill, not this guide — decides a
transition.

`todo` is a recovery-only position: no row in `routes/table.json` lands a ticket there, and a
promotion moves a ticket straight to `in_progress`. A ticket a person sets to `todo` is recovered by
one call, `just route <ticket> claimed` — the declared `claimed` row — and `just audit` prints one
line for any open ticket sitting there.

The terminal-run guard is `just guard <ticket>`: the recipe reads the platform's run record for the
ticket's latest comment-started run and owns the whole condition. When it is unmet it writes nothing
and posts nothing, and when a run ended without a record it applies the table's `stuck` row naming
the run and its stop reason.

**The agent roles the table resolves** are the catalogue's five bindings; the `human` seat is the
workspace's approval owner; `owner` is the ticket's live assignee, so promotion never changes who
owns the work; `none` assigns nobody.

## Agent message surfaces

`routes/surfaces.json`, validated by `just validate` against `schemas/surfaces.schema.json`, is the
declared inventory of agent-authored message surfaces; `routes/budgets.json` holds each budget it
names. Every surface has one of three closed classes and one carrier:

- **template** — a fixed shape in a template file under `routes/`, filled from declared slots by the
  one renderer within its budget: `ticket-body` (`just file`, `just epic`; `routes/issue.md`),
  `pull-request-body` (`just pr --body-file`; `routes/pr.md`), `transition-record` (`just route`;
  `routes/comment.md`), `kickoff-readback` (Planner's kickoff; `routes/kickoff.md`),
  `stall-comment` (heartbeat's stall comment; `routes/stall.md`), `cancelled-container-record`
  (cancelled sweep's record; `routes/cancelled.md`), `iterations-ledger-row` (Planner's ledger edit;
  `routes/ledger.md`) and `loop-charter` (loop epic body; `routes/charter.md`).
- **recipe** — a template whose machine slots a justfile recipe fills from live reads, the caller
  supplying only the declared run slots: `stage-close-line` (`just close`; `routes/close.md`),
  `candidate-identity` (`just verify`; `routes/candidate.md`), `release-readback` (`just readback
  <epic>`; `routes/readback.md`), `evidence-block` (`just evidence <ticket>`; `routes/evidence.md`),
  `reviewer-verdict` (`just verdict <ticket>`; `routes/verdict.md` over `routes/comment.md`) and
  `finding` (`just finding`; `routes/finding.md`).
- **free-prose** — explicit no shape: no template file, no slots, no renderer, only the declared
  budget. The free-prose boundary is stated here and nowhere else: the prose slot of
  `pull-request-body` (`routes/pr.md`; budget `pr_body_words`), `iteration-journal` (budget
  `journal_words`) and `spec-page` and `epic-body-narrative` (budget `none`, length the author's
  judgement) have no template and no field list, and no carrier teaches one.

Every carrier cites a surface by its row id, template or recipe name and restates neither its field
list nor its layout.

## The gate

`in_review` plus the member seat is the gate. It is not a position of its own: a spec PR lands there
under `has-human-spec`, and a release pull request based on the branch its container descends from —
`main` only at the root — lands there under `has-human-release`. The
`pass` row writes that position and assigns the member, and its mention notifies without starting a
run — which is what lets the human read the gate and merge in their own time. Who merges is the exit
rule in `skills/code-review/`, read at each PASS from the ticket's `Kind:`, the pull request's base
and the epic's labels and never cached; the merge itself is the human's act, and the completion rule
in the same skill decides what closes the ticket. A spec child's merge approves the spec, its
proposed breakdown and the published children, and wakes the Planner to promote the frontier. The
three acts are one family and read the same way: absent means the agent merges, present means the human does. Under `has-human-spec` and `has-human-release` together, one topology costs two human merges per iteration — the spec approval and the release; an epic with neither runs its iterations unattended and still owes a human nothing but its own release's base. Never enable auto-merge on a Factory repository.

## An iteration is the unit of change

An epic is one or more iterations plus its closing pair, and one change is one iteration. The unit
is stated at two sizes, and this section is its one home:

- **A change** is a spec and the tickets it publishes: one iteration.
- **An epic** is iterations plus its closing pair.

There is no third size. A decision is an iteration whose delivery tickets are documentation — an
ADR, a glossary line, a spec section — so it is approved and evidenced by its spec pull request's
merge like any other iteration, and no body section is its carrier. ADR-0054 keeps its text and is
superseded by name by [the spec that states these two](specs/one-container-one-method-one-gate.md) (D4).

An iteration opens with its own spec child in `backlog`, and that child's run publishes the
iteration's tickets. The merge of the iteration's spec pull request is what approves it and starts
it, and nothing else reopens it: one open spec pull request per epic still holds, each iteration has
its own, and a second open spec pull request stays a defect without a latch. Inside an iteration the
stage is the wait — a ticket that must follow another sits in a higher stage.

A change the delivery finds is a defect, a gap that blocks an acceptance criterion, or a decision
the delivery falsified; it joins the epic as a ticket below the pair at a stage above the work it
corrects while its iteration is open. An implementation `defect` found at candidate verification
reworks the release candidate in the same iteration with no new spec: the Planner files a rework `Kind: delivery`
child at a stage above the work it corrects and below the pair, files a fresh candidate verification
above the rework, and re-stages the unstarted release above the fresh verification, recording the
verdict, the failing criterion, both keys and the old and new candidate trees in the ledger. Only a
`requirement` remedy opens the next iteration's spec, per
[the merged spec's D4](specs/one-container-one-method-one-gate.md); the old unmerged release child is
cancelled `abandoned`. While the pair is in flight no second iteration opens, so a change of
requirement waits for the pair's verdict. No amendments section, no revision pull request, no
superseded criterion and no position carries a change of scope.

The closing pair is candidate verification and the release that follows it, filed last by the spec
run of the iteration they close, as the epic's two highest stages: the `verification` child at the
lower stage, reading the container's integration branch head as the candidate tree, and the `release`
child at the epic's highest stage and last publication. It is recognised by its `Kind:` and never
by a stage number: the promotion takes the lowest open stage and promotes a pair stage only when every
work child of its own container — a `delivery` ticket or a container child — is terminal, so a pair
staged above an open work stage waits and names the work stage it waits on. The release is held in
`backlog` until the verification is `done` with a PASS naming a verified candidate tree; any other
verdict promotes no release and the close names its class. A nested container's pair waits on its own
container's work and is promoted by its own frontier, never by its parent's. When a later work stage
is filed above a published pair while the pair is unstarted, the Planner re-stages the pair's two
children above it — `issue update --stage` on those two tickets, no position, no record, no mention —
because the platform's stage barrier orders children by number; once the release has started the pair
is in flight and is not moved. The number is bookkeeping for the barrier; the kind is what every seat
and every recipe reads. [The merged spec's D12](specs/one-declared-set.md) states the one pair shape
and the in-flight case; the closing-pair contract is the released
[closing-pair spec](specs/candidate-verification-and-release-readback.md): candidate verification
reads the container's integration branch head before the release merges, and the Planner's release
readback is the epic's acceptance.

The verdict is acceptance, not the merge: a PASS permits the release merge, and the epic's acceptance
reads the Planner's release readback after that merge, so a non-PASS completes the verification
without closing the epic. On a completion that leaves no open work the platform's own sub-issue wake
starts the Planner. A stage close is `just close <epic>` and nothing else: the promotion's records
name the children it moved and the ones it skipped, and the close's answer is its one line. The
runtime posts a run's final answer as a comment on the ticket that started the run whenever the run
delivered none there, so that line is the close's only comment; a narrative beside it is the same fact
written twice, and the copy is the one that goes stale. An iteration close also edits the epic body's
`## Iterations` section — the ledger the kickoff opened, edited in place and never restated as a
comment by one bounded `multica issue edit-description` — and applies the verdict's remedy: on an
implementation `defect` it files the rework delivery child and a fresh candidate verification with
`just file`, re-stages the unstarted release above the fresh verification, and files no spec child;
only on a `requirement` remedy does it file the next iteration's spec child in `backlog` at the next
stage, cancelling the old unmerged release child `abandoned`.
The epic stays where it is: no status, no second lane and no amendments section carries a failure. A
`deployment` verdict is the host lane's act and an `unverifiable` one records the gap; neither files
an iteration, and the verification lane below carries each class and its row.

The spec records the rule, the named exceptions and the expected snapshot; acceptance is the
executed set. A live-data delta that leaves the rule, the exceptions and the acceptance unchanged is
the named exception to re-speccing: the delivering ticket reports the set it observed and every
delta with the commit SHA and the evidence, and the release verifies the report at the integrated
head. A delta that changes the rule is the next iteration's spec.

## Triage and the blocked reason

`blocked` is triage only: a missing input or an external condition, never a parking spot and
never a dependency wait. The `stuck` row writes it, assigns the Planner, and sets the
`hold-reason` property — `needs-info`, `needs-decision`, `external` or `host-unreachable` — because
a blocked reason is exclusive and filterable where a label is additive. The `cleared` row returns
the ticket to the pair its `stuck` record names and unsets the reason; triage is that row, applied
after the Planner has the missing input, or `abandoned` when the answer is no. A dependency wait is
a **blocker** on the ticket, not this position: the platform releases it, and the woken run records
a cancelled blocker rather than parking the work.

## The kickoff labels step

Every epic takes this one topology: a stage-1 spec child, the epic's key as the integration branch,
the staged delivery children, and the closing pair last — candidate verification and then the release.
A single-ticket breakdown is the smallest epic — one delivery child, the verification and the release
— and a small task that never grills stays a regular ticket, the only PR into `main` with no slice
behind it.

The packet ends on one close-and-start question: apply the chosen labels and start stage 1. The
answer is which acts the human owns — `has-human-implementer`, `has-human-spec`, `has-human-release`,
or none of them — and it stays the last field. A label names a human act, never a seat other than the
`human` one, and an absent label means the agent acts; a read of the acts always reads the same way.
A human act reads the one `human` seat — the table's `human` role, which is the workspace's approval owner. `skills/epic` states the placement ladder and that ceremony once, and this guide restates nothing.

`just epic` is the door for a container: it creates the epic in `backlog` and the stage-1 spec child
with the project and the planned owner, the child rendered `Kind: spec`, and a rerun of the same
command writes nothing. `just kickoff <epic> --label <name>` carries the kickoff's mechanical acts:
it applies the answered labels to the epic, records the `human` seat on the epic as a readback,
opens the `## Iterations` ledger, applies one `promoted` row per ticket through the route plan — a
container's promotion is quiet, the stage-1 spec child mention-started, never `claimed` — and
reconciles the wakes; a rerun writes nothing. A container's positions are one sequence — `backlog`,
`todo`, `in_progress`, `done` or `cancelled` — and `todo` is never a resting place: it is a
recovery-only position, and a ticket a person sets there is recovered by
`just route <ticket> claimed`. The container holds `in_progress` while its children run, and its
resting places are `backlog`, a gate's `in_review` and terminal. The labels are set before the
spec PR exists, so the whole slice shares them; a label added later applies at the next PASS.

The acts select the planned owner at publication, not a position: a `has-human-implementer` child is
published to the live `human` seat and a host child to the live `general` seat, and the `promoted`
row's `owner` is whichever seat the child already carries. `has-human-spec` and `has-human-release`
select no seat; they tell the gate which merge the human keeps.

A child epic may have epic children, and tickets may be siblings of epics, **iff every child names its gate**; a leaf under a gate-less container is the only real defect, and the audit names it by its key rather than leaving it to be found at release.

The epic's body carries an `## Iterations` section from this run on, and that section is the ledger
the iteration rule above defines: one line per iteration with its stages, its spec child's key, its
verdict's class and the link to the verdict. Nothing else records an iteration — not a position, not
a status and not a second lane.

## The spec is a stage-1 child

The Planner creates the spec as the epic's stage-1 child in `backlog`, moves it through the
kickoff's `promoted` row (never `claimed`), and in that child's run writes the spec,
forks the integration branch — the epic's key — from its
parent container's branch, `main` only at the root, at the spec sha before the spec PR exists,
publishes the whole iteration with `to-tickets` — every delivery child under that container, in
`backlog`, in stage order, each with its planned owner, its
`Repo: <owner/name>` and its `Kind: delivery`, then the closing pair last — the candidate verification
child and the release child, in the epic's two highest stages — then opens the spec PR, headed by
the spec child's key and carrying the proposed breakdown, against the integration branch, and
links it only to the child, never the epic, and never after `Closes`, `Fixes` or `Resolves`.
The Reviewer leaves the PR open on PASS and the `pass` row notifies the gate; the human
merges it, the completion rule closes the child, and that completion wakes
the Planner to promote the frontier — not to slice. The merge still approves the spec and its
iteration's set: the children exist, but all are `backlog` and none has started.
No child is created after the merge that approves its set: the set is final before the child
closes.
Publishing before the child closes is what keeps the barrier wake single: the platform
re-evaluates the stage condition whenever the child set changes, so the stage wake promotes the
frontier once.

## One integration branch per epic

Every container — a root container and a nested one — is the same shape at any depth: each cuts its
own integration branch — its key — from its parent container's branch, `main` only at the root, at
the first spec sha before the spec PR exists (a branch needs a commit), and each has its own
stage-1 spec child, delivery stages and closing pair; a nested container is work to its parent's
frontier and its parent's pair waits on it ([the merged spec's D6](specs/one-declared-set.md)). The
spec PR heads the spec child's key and targets that branch, and its merge approves the spec, its
proposed breakdown and the published children exactly as before. Every published child opens its
body with `Repo: <owner/name>` above its `Kind:` line — `spec` or `delivery` for a child whose pull
request targets its container's key; `release` for the one that targets the branch its container
descends from — its parent container's key, `main` only at the root; `verification` for the child
that opens none and reads the container's integration branch head as the candidate tree; those
lines, not a promotion comment, are the repository,
the kind and the base a fresh Implementer run reads. The repository is the container's, written at
publish, because a container is single-repo by construction: one integration branch cut from its
parent's, and only a root container's release lands on `main`.

Inside an epic the stage is the wait: the platform materialises the stage barrier as a blocker
with `via: stage` on every later-stage child, and the catalog adds no manual intra-epic edge — a
same-stage dependency is a slicing defect, fixed by distinct stages, never by a relation. Across
epics the dependency is a blocker too: `--blocked-by <dependency-epic>` on every delivery child
whose work needs it, set at publish, and never on the spec child, the release child or the epic.
The edge names the epic — the group whose `done` lands after its release merge — never the
release child, and a dependency on a slice that is not yet filed is filed first. The ticket body
carries no blocker list.

A run the platform wakes when a blocker ends is build-ready before it works: it verifies the
dependency's release squash is on the branch the dependency descends from, then fetches,
ancestor-checks, merges that base into the integration branch and resolves inside `## NON-GOALS`,
with one retry on a rejected push. A
`cancelled` or deleted blocker is not a delivery: the run comments the finding and parks the
ticket in `blocked` for the Planner. A promoted ticket with an open blocker starts nothing and
stays where it is, or in `backlog` until promoted.

A release child owns the only path from its container's branch to its base — `main` at the root —
and merges only the verified candidate tree: candidate verification reads the container's integration
branch head before the merge, and the release readback after it proves the merged tree is the
verified tree rather than re-running the checks.

```text
main ──fork at the spec sha──> <epic-key>
                                  │  spec PR (approval) ───────────┐
                                  │  ticket PRs (reviewed, merged) ┤
                                  └── release child: <release-key> into main ─┴──> one squash on main
```

The integration branch is scratch: it is unprotected and it deploys nothing. The release merge
deletes the release branch, and the Planner deletes the integration branch when it accepts the
epic, so no scratch branch outlives the slice. The branch's only jobs are to hold the reviewed
spec until it is complete and to keep half-finished work off `main`.

### The release child

The candidate verification child is published in the spec run first, and the release child after it,
in `backlog`, as the epic's highest stage and last publication. Its body carries its instance —
the same `Repo:` and `Kind: release`, the release branch into the branch its container descends
from, the included children and the `## NON-GOALS` union; the procedure itself lives in
`roles/release.md`, within the released
[closing-pair contract](specs/candidate-verification-and-release-readback.md). The release is held in `backlog` until the candidate verification is `done` with
a PASS naming a verified candidate tree; then the `promoted` row hands it to the release seat at
`in_progress`, and its verdict is the Reviewer's `in_review`. The lane's act order is the target's
preconditions first, then the head, the pull request and `delivered`: `just release <ticket>` runs
the precondition set alone and refuses before a head exists — including `verified candidate`,
`candidate tree`, `behind base` and `merge content`, one named line each — composing, pushing and
merging nothing. Its PR composes the release branch from the verified candidate head and heads the
release child's key — the release branch — targeting the branch its `Kind:` derives from its
container's ancestry, `main` at the root: merge that base in, resolve, run the full suite and open
at that head, carrying exactly the verified tree. That
merge is one squash commit on its base — `main` at the root, its parent container's branch when
nested — whose subject carries the release ticket's key — no merge commit, no direct push — and it
deletes the release branch because **Automatically delete head branches** is on.

CI runs at iteration level: the release PR and the post-merge push on its base, two runs per
iteration independent of N. Ticket PRs into the integration branch run no check, which is why the
per-ticket gate is the Implementer's local run of the check that covers the diff. A red release
reworks on the release ticket at `in_progress` on the release seat, on the branch, and re-runs at
the refreshed head; children that are already `done` stay `done`.

### `done` has two scopes

`done` has two scopes: branch-scoped `done` for a child and container-scoped `done` for the
container, `main`-scoped at the root. A child's `done` means it was delivered and reviewed on the
integration branch. A container's `done` is granted by the Planner's acceptance run after its own
release merge, and it posts the **release readback** surface: `just readback <epic>` renders
`routes/readback.md` from the live reads, and the Planner posts those bytes unchanged. Agreement
applies the `accepted` row; disagreement records both values, applies no `accepted`, files the next
iteration's spec child with the finding in the ledger, and for a host mismatch the host lane rolls
back to the named rollback target. No second full test pass runs. The release child is the visible "this spec is not on its base yet" marker; no
new position is introduced for the meaning between the two.

### Release order

At most one release is merge-ready against a base at a time. Release order is the repository's
up-to-date requirement plus the Reviewer's `mergeStateStatus` read against that base — `main` at
the root, its parent container's branch when nested — before the release PASS: behind or dirty is a
FAIL. There is no open-head query and no release park. A release whose base moves while it waits
merges that base in again and re-runs the suite: it never merges a stale tree. A package release
such as release-please is outside the factory; the slice release is the merge on its base.

### The cancelled-epic sweep

The cancelled sweep runs in the run that cancels the container, as part of that run: no condition's
only trigger is a ticket's own closure. It walks the container's whole subtree once, deepest first
([the merged spec's D3](specs/one-declared-set.md)): every open descendant container takes its
per-epic sweep — close its open delivery and release PRs, delete its integration branch, cancel its
open children, record what merged and what is abandoned — then its own record and `abandoned`; the
cancelled container's own record names every child epic, what merged, what is abandoned and why the
programme stopped. Nothing under `main` is touched, and a child whose release merged stays `done`
and is cited as delivered. If the container's release already merged, do not cancel it: accept the
epic, or open a follow-up spec — a revert is a new epic.

## The verification lane

**Candidate verification runs before the release merges.** The existing `verification` child is
published in the spec run like every other child — in `backlog`, at the lower of the epic's two
highest stages, before the release child, with an empty budget and `Kind: verification` — so the
iteration's set ends on the release, the epic's highest stage and last publication. The `general`
seat runs candidate verification at `in_progress` and the Reviewer judges the evidence at
`in_review`. Neither opens a pull request — a verification writes no diff — so the evidence comment
is the deliverable and the verdict is the completion. Both children are promoted by the `promoted`
row their planned owner already names; the verification is the one kind no mode selects, so no label
picks its seat, and the release is held in `backlog` until the verification is `done` with a PASS
naming a verified candidate tree. Any other verdict promotes no release and the close names its
class.

`general` is the only unsandboxed seat and so the only one that can exercise a host or create a
throwaway project; the Reviewer's job is the independent verdict and never a re-run of the check.
The spec declares `deployed-surface: <url | package | none>`, and `none` is a valid and checked
surface rather than an exemption: the artefact is consumable on the candidate tree the verification
reads, which is the container's integration branch head. The verification records its evidence
through `just evidence <ticket>` (`routes/evidence.md`), whose candidate line `just verify <ticket>`
prints (`routes/candidate.md`); the verified identity for the release gate and the release readback
is the **tree**, never the candidate head sha and never the merge sha, because a squash merge always
makes a new commit. Candidate
verification reads the container's integration branch head once every work child is terminal — the
release candidate — never `main`: for a catalogue surface it creates a throwaway project with
`multica project create --workflow Factory`, syncs it from the candidate tree, and archives and
deletes it after the verdict; for a host surface it exercises the candidate under the host candidate
protocol in the host lane below.

The evidence's numbers are one call's: `just measure <epic>` is the one reading the verification
compares for the call-count claim, and its block is what the evidence cites; no reading is quoted in
a carrier (ADR-0010).

The verdict names one of three classes, and the class decides the row:

- `defect` — the code does not do what the spec promises. The verification completes with the
  no-pull-request row (`pass-nopr`). An implementation `defect` reworks the release candidate in the
  same iteration with no new spec: the Reviewer names the failing criterion and the remedy `rework`,
  and the Planner's woken close files a rework `Kind: delivery` child and a fresh candidate
  verification, re-stages the unstarted release above the fresh verification, and records the
  verdict, failing criterion, both keys and the old and new candidate trees in the epic body's
  `## Iterations` ledger. A criterion the approved spec omitted or mis-stated is a `defect` verdict
  whose remedy is `requirement`: only a requirement gap opens the next iteration's spec, filed in
  `backlog` at the next stage by `just file` while the old unmerged release child is cancelled
  `abandoned`; the approved set's meaning is unchanged (ADR-0054, amended in place).
- `deployment` — the release, the host step or the artefact did not land the surface the spec
  declares. No code cycle: the `fail` row sends the ticket back to the author of its `delivered`
  record — the `general` seat — and the host lane redoes the act before the candidate tree is
  verified again.
- `unverifiable` — the surface or the evidence could not be reached. The ticket completes with
  `pass-nopr`, an `inconclusive` verdict, and the epic's acceptance records the gap rather than
  claiming a PASS.

The completion is a verdict, not a merge. The ticket is at `in_review` on the Reviewer, and the
no-pull-request row completes it at `done` while `fail` returns it to its author: the Reviewer
posts the verdict `just verdict <ticket>` renders (`routes/verdict.md` over `routes/comment.md`) and
applies its row. Completing
the verification ticket is not a candidate PASS: a `defect` or `unverifiable` row promotes no
release, and only a PASS opens the release's stage. The **epic's** acceptance reads the release
readback after the release merge as `### done has two scopes` states, and applies the `accepted` row
to the container already `in_progress`: no `claimed` row precedes it. The pair is read by its two
kinds (ADR-0055, amended in place); ADR-0039 carries the lane as amended, and ADR-0040 and ADR-0041
are superseded by name by [the spec](specs/candidate-verification-and-release-readback.md).

**The no-pull-request exception.** A verification opens no pull request, so the empty-link read in
shared `## Handoffs` — the operator's fix, and a `blocked` move rather than a started lane — is not
applied to it: there is no link to read back, and the completion rule's no-pull-request class is the
row it takes. That rule stays as it is and is not edited for this lane; a run that finds the
two texts side by side cites this section rather than "fixing" shared.

## The host lane

Some tickets deliver a host state rather than a diff — apply a manifest, install or restart a
service, provision an environment — and no sandboxed seat can run one. The lane is one seat and
two positions: `general` at `in_progress` for the act, and the Reviewer at `in_review` for the
verdict. The evidence comment is the `evidence-block` recipe surface (`just evidence <ticket>`,
`routes/evidence.md`) the verification lane also posts.

The lane is act-only. A host ticket's deliverable is an applied host state plus its evidence, so it
opens no pull request: there is no diff and no link to read back, and the evidence
comment is the handoff: the run fills `just evidence <ticket>`'s declared run slots and the recipe
fills the rest from reads, so the two lanes share one evidence surface and never keep a second
format.

**The host candidate protocol.** The default host pin is never changed before the merge. Before the
merge, `general` builds the candidate image/launcher from the candidate tree and tags it apart from
the default pin — by the candidate tree sha or an equivalent candidate tag — exercises it in an
isolated sandbox with the default pin untouched, and records the candidate identity/digest and the
isolated run's result on the verification ticket; the host's default pin, installed binary and
config are not switched. After the merge, the `general` seat installs or re-pins the default to the
verified candidate, reads the installed digest/pin back from the host, and reports it through
`just readback <epic>` (`routes/readback.md`) against the candidate digest and the rollback target —
the previously installed pin/digest. On a mismatch the host lane rolls back to the named rollback target and the readback
records both digests. A candidate test that installs on the default host pin is not pre-merge
verification.

The review judges that block where it was recorded and never re-runs the act: evidence gathered
and judged by one seat is a claim, not a verdict. The verdict is one of three words, and the word
chooses the row: `pass` takes the no-pull-request row and completes the ticket at `done`; `fail`
takes the return row, back to the `general` seat at `in_progress`, because the act was wrong or
half-applied; `unreachable` takes `stuck` with `hold-reason` `host-unreachable`, because nothing was
read and nothing is claimed. The verification's `defect | deployment | unverifiable` is not reused
here: a verdict vocabulary is a route table, and `defect` would file an iteration this lane does not
have. ADR-0044 records the lane and the alternatives it rejects.

## The loop epic

A loop epic is one container in this workflow whose children include a container, at any depth: it
files its own child epics and lives in the project whose programme it runs. The fact is read from
the graph, never from a label. The dispatch repository rule is the container's: its children are
child epics, one per repository of that project, and a delivery ticket child is a finding, while an
ordinary container files tickets and several tickets in one repository are stages, not container
children; nothing at the frontier or the pair reads a repository count, and a second child epic for
one repository is a finding in the journal, not a detector line ([the merged spec's D5](specs/one-declared-set.md)).
It is exempt from the epic's shape and from nothing else: no
acceptance readback, no integration branch, no release child, no spec child, no repository line in
any body it files, because it opens no pull request of its own. It is not exempt
from the workflow — it enters these positions in a project, moves through them, reaches `done` or
`cancelled`, and every child epic it files still lands on the branch its container descends from —
`main` at the root — through its own release after its spec PR merge, which stays the only gate on
code. `done` retires the programme; `cancelled` runs the cascade sweep below. A child epic that
itself files child epics is the same container shape by the same graph read, at any depth. Its
child epics are ordinary epics in every other respect: their stages, their promotion and their exit
rule are the ones this guide already states.

**A loop epic's iteration is the guide's iteration.** A loop epic runs the same unit — a spec and
the set it publishes — one iteration at a time; on a loop epic an iteration is one stage, and its
boundary is the platform's own sub-issue wake: the parent's assignee is woken when every sub-issue
is closed. Nothing is filed ahead — no child of the next stage exists while this one is open — so
the wake fires once, and the next iteration is what the woken run files. Stage numbers are per epic and
never reused; `Highest stage used` in the body is the counter a run reads before it files. A
stage that never closes never wakes, which is why `just wake <epic>` reconciles the container's two
rules as operator state: the park release on a container that files child epics, so the member's
reassignment back to the Planner wakes the run that reads the flip, and the daily heartbeat on every
container, which may look, refill an iteration that filed nothing and notice a stall, and it may
never re-decide a live batch. A rerun writes nothing, and a paused or spent rule is re-enabled in
place.

**The children are created started.** An iteration creates its child epic at `in_progress` on the
Planner and that epic's stage-1 spec child at `in_progress`, in the same run, and files nothing else:
a delivery ticket child is a finding recorded in the journal. This is the deliberate exception to publishing into `backlog`: the loop has no per-iteration gate, and the gate is each child epic's own spec PR merge. Each child's later stages are its own spec run's business, and a decision is an
iteration whose tickets are documentation like any other, so a stage that holds one is that
iteration, not a second container shape.

**The park is the member seat at `in_progress`, as a named exception.** That position's row assigns
the human and starts no agent run, and the park is to be read and flipped back: the epic stops until
the human reads the charter and applies the row that returns it, and that flip is the programme's
approval. `blocked` is not the park — its row triages the ticket straight back out — so the rule
that any ticket may enter it as a triage position, never a parking spot, keeps holding. Parking is
triggered, never scheduled: a decision the loop may not take, the same theme failing twice, a stage
open across two heartbeats with no child movement, and creation, where the first park is the human's
read of the body. There is no per-iteration human checkpoint.

**The count, not a cap.** Every journal states the in-flight count by phase — spec, delivery,
release and merge queue — and no cap is enforced. The written revisit trigger is more than five
open child epics, or a spec PR unmerged across two iterations: the loop parks with the count and
the reason instead of filing again. The human merge queue is the de facto cap, since nothing past
a spec merge can land.

**The standing constraint.** A loop epic's destination may never include its graph predicate,
the charter's loop section, its wakes or the `drill` entry. Those arrive as an ordinary epic with a
human spec merge — exactly as this slice arrived — because with no cap and no per-iteration gate
that is what stops a loop from rewriting the rules it runs under. The Reviewer sends back a spec
PR under a loop epic whose `## NON-GOALS` reaches them; the same change is ordinary work everywhere
else.

**The cascade sweep.** Cancelling a loop epic runs the cancelled-epic sweep over its whole subtree once and deepest first, in the run that cancels: the per-epic sweep for each open child epic — close its
open PRs, delete its integration branch, cancel its open children, record what merged — then
cancel the child epic carrying that record, then post the container's own record naming every
child epic, what merged, what is abandoned and why the programme stopped, and apply `abandoned`,
walking every descendant container the same way before its parent ([the merged spec's D3](specs/one-declared-set.md)).
Nothing under `main` is touched: a child whose release merged stays `done` and is cited as
delivered.

## Positions

The position table is generated from the workflow file and carries the seven names and nothing
else: a step declares no handler and no presentation, so there is no seat and no icon to render —
whose turn it is, is the assignee, and that is a ticket's fact rather than the graph's.

<!-- factory:columns:start (generated from templates/workflows/factory.json; do not edit) -->
| Position |
| --- |
| `backlog` |
| `todo` |
| `in_progress` |
| `in_review` |
| `blocked` |
| `done` |
| `cancelled` |
<!-- factory:columns:end -->

## Who moves what

- **Human.** The spec PR is the approval: it carries the proposed breakdown and the published
  children, so merging it approves the spec and its iteration's set. Implement a
  `has-human-implementer` ticket in the ticket's `Repo:` against the base its `Kind:` derives, open
  its PR and apply `delivered`; the
  Reviewer reads it. At the gate, merge the reviewed PR: `code-review`'s completion rule makes the
  merge the completion, so do not move it to `done` yourself. Only a spec approval or a review the
  exit rule sent there reaches you; a ticket PR into the integration branch is Reviewer-merged.
  Merge what improves the codebase; a breach of the goal is a question to answer, not a veto.
  Never implement work whose planned owner is an agent.
- **Planner.** Create the epic in `backlog` and the stage-1 spec child with `just epic`; at the
  kickoff run `just kickoff <epic> --label <name>` for the chosen labels, record the one `human`
  seat — the workspace's approval owner — on the epic as a readback, open the ledger, apply one
  `promoted` row per ticket (the container quiet, its stage-1 spec child mention-started, never
  `claimed`) and reconcile the wakes. In that child's run, fork the integration
  branch — the epic's key — from its parent container's branch, `main` only at the root, at the
  spec sha, write the spec recording `integration:`,
  and publish every delivery child in `backlog` through `just file` with its planned owner, its
  stage and the body `routes/issue.md` renders, then the pair last — the candidate verification child below
  and the release child above it, the release highest and last. Then link the spec PR, targeted at
  the integration branch, to the child only. The merge approves the set and wakes you to promote, not
  to slice: create no child after the merge that approves its set, and keep the release in `backlog`
  until the verification's PASS. On a verdict, rewrite the epic body's `## Iterations` ledger and
  apply the remedy: an implementation `defect` files the rework delivery child and a fresh candidate
  verification below the pair and re-stages the unstarted release above them with no spec child;
  only a `requirement` remedy files the next iteration's spec
  ([the merged spec's D4](specs/one-container-one-method-one-gate.md)) and cancels the old unmerged
  release child `abandoned`. Close the stage with `just close <epic>`, which applies the `promoted`
  row to each `backlog` child whose planned owner is the seat it starts and prints the one line the
  runtime delivers as the close's comment; keep later stages in `backlog`. Release order is the
  repository's up-to-date requirement and the Reviewer's `mergeStateStatus`, so there is no open-head
  query and no park. Triage `blocked` with the `cleared` row, accept the epic on evidence after the
  release merge through `just readback <epic>` (`routes/readback.md`), delete the integration branch,
  and run the cancelled sweep in the run that cancels the epic.
- **Reviewer.** Owns every `in_review` verdict on a ticket: one verdict at the exact head through
  `just verdict <ticket>` (`routes/verdict.md` over `routes/comment.md`), evidence per criterion,
  then the row the exit rule chooses — `fail` or `changes` back to the author, `pass` to the gate,
  or `merged`/`pass-nopr` as the exit rule names. Post the verdict first, at the reviewed head,
  before the row, because the record's mention starts the next run; the Reviewer's merge comment
  precedes the `merged` row, and every handoff prose precedes the position write. A spec PASS
  reviews the spec and its proposed breakdown and applies the exit rule's first act: under
  `has-human-spec` it leaves the PR open and takes `pass`, and without the label the merge is the
  Reviewer's, at the reviewed head. Never enable auto-merge on a spec PR. A delivery or release PASS posts the verdict at the exact head and
  then applies the exit rule in `skills/code-review/`. A release PASS checks `mergeStateStatus`
  against the current base first and means the release PR carries the verified candidate tree, not a
  second full verification. A pull-request review starts from an open pull request: with no
  open link, comment the state and send the ticket back rather than judging or completing it. A
  verification's verdict is a review with nothing to read back — it judges the evidence
  `just evidence <ticket>` rendered (`routes/evidence.md`) where it was recorded, and the ticket's
  completion is that verdict rather than a merge. The host
  act's block is read the same way. The Reviewer never reviews its own work.
- **Implementer.** Owns the work at `in_progress` on the implementer seat: read the repository and
  kind from the `routes/issue.md` body, open the PR in that repository with
  `just pr <key> --title "type(scope): summary"` — the call derives the base from the kind and reads
  the link back — merge the base in before review, then implement and validate before applying
  `delivered`.
- **Release.** Owns the release child at `in_progress` on the release seat; the procedure and the
  deploy-time `production:` approval live in `roles/release.md`.
- **General.** Owns candidate verification at `in_progress` on the general seat: execute each acceptance
  check against the surface the spec declares — a throwaway project for a catalogue
  surface, or the candidate image in an isolated sandbox for a host surface — record the evidence
  through `just evidence <ticket>` (`routes/evidence.md`) and apply `delivered` when the evidence is
  complete.
  Its host candidate is built and tagged apart from the default pin before the merge; after the
  merge it installs or re-pins the default to the verified candidate and reads the installed
  digest/pin back against the candidate digest and the rollback target. It is the only seat on the
  host, so a verification that needs a host step is its work; it opens no pull request. Owns the
  host act too: apply the host state the ticket asks for and record the same evidence surface before
  applying `delivered`.

## The handoff is proved

The linked pull request is the delivery handoff. The record and its one mention are the dispatch on a
`mention` row — a `none` row, and a container's kind-keyed `promoted` row, carries none: the position
and the role are written with `--no-start`, and the mention of the resolved seat starts that seat's
run, or — for the member seat — notifies without starting one. `just route <ticket> <event>
--prose-file <path>` writes the run's handoff prose before the position write, so a position-started
wake reads it; on a mention row the record is the starter and last write. The order and its one
exception are ADR-0006's. The record is the `routes/comment.md` template (`transition-record`), one
line on the comment's first line — `**event**` · `from` → `to` · the resolved seat's mention — so the
transition is stated once, and the prose a seat needs sits below it. The link comes
first: after a run opens a pull request it reads the ticket's linked pull requests and moves
only when the PR is listed. `just pr <key> --title "type(scope): summary"` is that read: it opens
the pull request and reads the link back in one call, and it fails loudly rather than printing a
link the ticket does not list. An empty read is the operator's fix — the wrong key, a URL relink, or
the repository integration — and a `blocked` move, never a started lane. A ticket holds one open
linked PR: a second open link, or a link to a ticket the PR does not deliver, is a blocking finding
at review. Nothing advances a ticket when a run ends, so the seat that holds it makes the next
move; the link, the record and its mention are the whole handoff. The body is the run's free prose
under the boundary `## Agent message surfaces` declares: `just pr --body-file` renders
`routes/pr.md`'s prose slot and closes it with the ticket's workspace link. GitHub already renders
the commits and the diff, so the body restates neither; an inline `--body` is refused.

## Commits

One pull request is one squash commit on the branch it targets, and the PR title is the
subject: `type(scope): summary, TICKET` — Conventional Commits, then a comma, then the ticket
key. The key is the delivering ticket's, never the epic's; the head branch carries it too, and a
spec child's title names the change without repeating the epic key. GitHub appends the pull
request number to the squash, `(#42)`; that is the only parenthesis in the subject and nobody
types it. Never use a merge commit and never rewrite the squash subject. The run types the
subject and `just pr` types the two identifiers: the call appends the key, derives the base from
the body's `Kind:` and reads the link back, so the subject's rule is this section's and the
recipe's refusals are its own. The body is the run's description with the ticket's link as its last
line — never a restatement of the commits and the diff the page already shows — so the subject
carries the two identifiers and nothing else.

## Edge cases

- **Review send-back.** A `fail` or `changes` row assigns the role in the ticket's latest
  `delivered` record — the lane the work came from — and writes `in_progress`. The row is the
  send-back, so it cannot hand a ticket to the wrong seat; a review never names a position by hand.
- **Merge is the transition.** A pull-request review's PASS chooses `pass`, `merged` or `pass-nopr`:
  the two merge rows write `done`, and `pass` writes the gate for the human. `code-review`'s
  completion rule is what closes a ticket; a hand move to `done` would close it without what the
  rule requires, so don't. A change request takes `fail` or `changes`.
- **The release is a delivery PR whose base is derived from its container's ancestry.** The release
  child is reviewed at
  `in_review` on the Reviewer: a PASS applies the exit rule, taking `merged` in autonomous mode and
  `pass` to the gate when the epic carries `has-human-release`. It is not a second approval — the
  spec merge approved the set, and the release adds no criteria of its own. Its PASS reads the
  verified candidate tree and a current base, never a second full verification. A red release
  reworks at `in_progress` on the release seat; its `done` children stay `done`.
- **A cancelled container is swept once.** The sweep in "The cancelled-epic sweep" is mechanical
  and walks the subtree deepest first: close the open delivery and release PRs, delete the
  integration branch, cancel the remaining children and record what merged and what is abandoned.
  It runs in the run that cancels the container, never from a condition whose only trigger is that
  closure.
- **Auto-merge stays off.** Leave **Allow auto-merge** off on every Factory repository. Auto-merge
  is a pull-request setting, not a ticket position: an armed PR merges as soon as its checks pass,
  and the platform completes the linked ticket on merge — including a gate-held ticket and a spec
  child. An arm would therefore bypass the human gate, and
  a spec merge would approve an unreviewed set and wake the Planner to promote it. The Reviewer
  merges after a PASS instead, and GitHub refuses an arm while the setting is off.
- **A close is not a workflow event.** The platform completes a ticket on merge and does
  nothing on a close: a closed, unmerged PR changes no status, wakes nobody, and is not an
  automatic rejection — rejected, superseded, rebased and cancelled PRs all close the same
  way, so a close cannot be assumed to mean any of them. The actor who closes the PR owns the
  move — `abandoned` for abandoned work, or the return row to the lane that owns the rework, with
  the reason on the ticket — and the actor who closes the PR owns the unlink: `multica issue pull-requests
  unlink` removes the closed link before a replacement is linked.
- **A review needs an open PR.** Each review checks the link before judging:
  with no open pull request there is nothing to review, so the Reviewer comments the state and
  applies the return row. This is a precondition on entry, not a reaction to
  a close — nothing in the graph fires on one. A verification is the one review with no link to
  read: it opens no pull request, so its evidence comment is what it judges.
- **Spec approval.** The spec child is approved by merging its PR, which completes the child
  and wakes the Planner. The PR heads the spec child's key and targets the integration branch,
  and carries the proposed breakdown and the published children, so the merge approves both;
  the children already exist in `backlog`, and the wake promotes the frontier. A spec PR is
  reviewed at `in_review` on the Reviewer, never as a delivery; a second open spec pull request, or
  a spec pull request linked to the epic, is a FAIL, and a spec PASS applies the exit rule's first
  act: `pass` and open under `has-human-spec`, `merged` at the reviewed head without it. The
  Reviewer never merges or enables auto-merge on a spec PR the epic marks `has-human-spec`; without
  that label the merge is the Reviewer's, at the reviewed head.
- **Publishing before approval.** The spec run publishes the children before the merge because
  creating them after it is exactly the child-set change that fires the barrier twice. They are
  a proposed set, not approved work: all `backlog`, none in a running position, and no `promoted`
  row until the promotion wake. On a spec FAIL the spec run reconciles them to the
  revised breakdown; if the epic is abandoned, cancel them with it.
- **Blocked.** Any seat can apply `stuck` with a `hold-reason` for triage — a missing input or an
  external condition — and the Planner applies `cleared` to return it where the `stuck` record says
  it stopped, or `abandoned` to cancel it. A dependency wait is a blocker, not this position: the
  ticket stays in its lane, or in `backlog` until promoted, and the platform starts its run when the
  last blocker ends. The woken run's one exception is stated once in the build-ready rule above.
- **Cancel and duplicate.** Apply `abandoned`; use `--duplicate-of` so the original lists it.
- **Branch cleanup.** Enable **Automatically delete head branches** on the repository. Every
  delivery merge deletes its head branch and the release merge deletes the release branch; the
  Planner deletes the integration branch on acceptance. A merge from the GitHub UI relies on that
  setting, and the catalog cannot set it. Auto-merge is off, so no deferred merge exists.
- **Issue outside a project.** The workspace Default workflow accepts every status and routes
  nothing. The Factory's table does not apply until the issue is in a project.
- **Manual override.** Any member can move a ticket to any position and assign any seat; a status
  write alone dispatches nothing, so the move is not the handoff the record is. Apply the row
  instead. A named workflow refuses a status it does not declare.
- **Stage barriers.** A stage is a parallel barrier group, not a position: serial
  tickets get distinct stages, the spec run creates every later stage in `backlog`, and the
  platform's parent stage wake promotes the frontier — no children-done condition is armed. The slicing rules live in `roles/planner.md` and the `to-tickets` skill.

## Live acceptance

The offline matrix pins the graph and the table; it cannot prove the platform's handoff. Run this
once after a catalog change reaches a workspace, in a throwaway project with a repository resource
and the Factory workflow bound. A released epic reads two kinds of evidence: candidate verification's
PASS permits the release merge, and the Planner's release readback after that merge is the epic's
acceptance.

| Scenario | Shape | Expected evidence |
| --- | --- | --- |
| ticket-id link | a spec child and a delivery child whose PR heads are their own keys | each PR links to its own ticket; the merge completes that ticket; the title and the head name the same key |
| bare-key review | a PR body, a proposed breakdown or a spec comment with a bare ticket key | the review reads the live text in its link check and fails it on Standards; the author links the key; no PASS stands over a bare key |
| no epic link | a spec merge and a release merge with the epic still open | the epic holds no linked PR; the release child holds its release PR; the epic's state moves only by the Planner's hand |
| native wake | a stage whose children all close while a later stage waits | one Planner run starts from the platform's parent wake and promotes the frontier; no children-done condition exists |
| one conflicts rule | a reviewed PR revisited twice | `wakeup list` shows one conflicts rule; `wakeup update` replaces it in place; a second rule is never created |
| declared wakes | a ticket carrying a hand-made wakeup | `just audit` prints the rule under that ticket's key; the declared set is the four `## Handoffs` names, and a failed hand-off is re-posted or routed again, never re-armed |
| no unassigned | a published set with a human-lane child | every child carries a planned owner, the human lane's being the workspace's approval owner; the spec PASS finds no ownerless child |
| no serialization | two slices with a release each | no open-head query runs; the second release waits on the Reviewer's `mergeStateStatus` read, with the up-to-date requirement where the repository carries it; a missing requirement is reported as an operator delta, not filled by a park |
| candidate PASS | a throwaway epic whose work is terminal on an integration branch | verification promoted first and its PASS permits the release; `just verify` prints the candidate head and tree; `just release` prints `ready`; the release merges the verified tree; no wakeup on the release child is registered |
| candidate defect | a candidate that fails an approved criterion | the Reviewer records `defect` with the failing criterion; the close promotes no release, names the class, and the Planner files a rework delivery child and a fresh verification in the same iteration with no spec child; the ledger's row records it |
| tree-mismatch refusal | `just release` with no PASS, a head whose tree differs, a behind base and changed merge content | one named line per unmet precondition and no head composed |
| post-merge readback | the released head after the release merge | the acceptance run posts the bytes `just readback <epic>` renders (`routes/readback.md`); the recipe's decision accepts the epic only on agreement, and a mismatch records both values and applies no `accepted` |
| host candidate pin separation | a host-surface dry walk with a candidate image/launcher | the candidate is built/tagged and tested in an isolated sandbox with the default pin read unchanged before the merge; after the merge the installed digest/pin is read back equal to the candidate and the rollback target is named |
| cancelled sweep | a container cancelled before its release merges | the run that cancels it sweeps the subtree once and deepest first: each container closes its open PRs, deletes its integration branch, cancels its remaining children and records what merged and what is abandoned |
| autonomous | epic, spec child + three parallel children + one serial child | the whole slice already exists in `backlog` when the spec PR is reviewed; the human merge closes the child under `code-review`'s completion rule and a **single** Planner wake promotes the parallel stage (no child is created after the merge); each PASS is posted before its delivery PR merges and closes the ticket |
| integration topology | the same slice with the fork, the release child and filtered triggers | the spec PR and every delivery PR target the integration branch; a child's PASS merges into the branch and completes the child, with no CI run started for the branch; the release child is promoted and reviewed, runs the repository's checks and lands as one squash on `main`, deleting the release branch; the Planner then deletes the integration branch on acceptance |
| smallest epic | a single-ticket breakdown | the slice publishes one delivery child, the verification and the release, all `backlog`; the spec PR and the delivery PR target the integration branch, and the release is the only path to `main` |
| spec rework | a spec FAIL after the slice is published | the children stay `backlog`; the spec run reconciles them to the revised breakdown; no run starts |
| human merge | `has-human-release` epic | PASS lands at the gate; the human merges and `code-review`'s completion rule closes the ticket |
| human implements | `has-human-implementer` epic | the ticket sits at `in_progress` assigned to the human; its PR is reviewed, the PASS is posted, then merged |
| human implements and merges | both labels | `in_progress` on the human, then the Reviewer's `in_review`, then the gate; the human merges |
| blocked | any ticket applied `stuck` | the Planner applies `cleared` after the missing input arrives, or `abandoned`; the `hold-reason` property is set and then unset |
| dependency wait | a delivery child waiting on another slice's epic | it starts nothing while the blocker is open and stays in its lane, or in `backlog` until promoted; the platform starts its run when the blocker ends |
| stage wait | a later-stage child beside an earlier-stage sibling | it lists every earlier-stage sibling as the platform's stage blocker; no manual edge duplicates it, and a `--remove-blocked-by` returns success while the relation persists |
| cancelled blocker | a dependency epic cancelled while a child waits | the wait releases; the woken run records the finding as the build-ready rule states |
| verification | an epic whose spec declares `deployed-surface: none` | candidate verification is promoted before the release; `general` runs the checks on the candidate tree at `in_progress` and posts the evidence `just evidence <ticket>` renders, and the Reviewer's verdict through `just verdict <ticket>` on `in_review` names its class and completes the ticket to `done` with no pull request; a PASS permits the release merge and the release readback accepts the epic |
| next iteration | a `requirement` remedy on candidate verification | the verdict names its class and remedy; the epic body's `## Iterations` row cites them; the next spec child is filed `backlog` and promoted, and the old unmerged release child is cancelled `abandoned` |
| one unit | the guide, the glossary, `to-tickets` and the loop spec | the unit is stated once; no carrier names the pair by ordinal; no live carrier names an epic by a generation number |


Record `multica issue timeline <id>` before closing each item: it carries the position and
assignee changes that prove the route. Put the result on the test issue, not in this
repository: the catalog is stateless, and this guide is the procedure, not a workspace
record. Cancel the test tickets and close the test PRs afterwards, then delete the throwaway
project.

## The platform floor

The catalog declares one platform floor, Multica 0.15.1 or newer, in `templates/default.json`. The
resolver refuses a lower version before any plan or write — `--dry-run` included — against the
syncing CLI and each bound runtime's `metadata.cli_version`, naming the role, the runtime and its
version; a version it cannot read refuses too. The native blocker model, the stage wait and the
retired stale sweep are what the floor protects, so an older platform would sync a contract it
cannot run. Upgrade the CLI and every bound runtime together; `docs/apply.md` carries the
operator's refusal row. [ADR-0043](adr/0043-the-platform-floor-is-a-configuration-constant.md)
keeps the number a configuration constant: a bump moves every carrier in one pull request.

## Verification

`just render-factory` rewrites the generated position table and graph; `just validate` resolves the
catalog; `just test` runs the offline matrix, including the render check. All three are offline
and need no workspace. `just audit` reads the live workspace and reports drift; it writes nothing.
