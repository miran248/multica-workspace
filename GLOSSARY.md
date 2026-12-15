# Glossary

The vocabulary this catalog uses. Terms are defined once, in the sense the code uses them;
when an issue, spec or commit names a concept, it uses the term here rather than a synonym.

## Catalog

**catalog** — `templates/default.json` plus the assets it names (roles, shared instructions,
labels, skill bindings, the `config-sync` autopilot). It is the only deployable unit;
`just validate` refuses anything but `default`.

**role** — one of the five seats: `general`, `planner`, `implementer`, `reviewer`, `release`.
A role's behavior is `roles/<role>.md`; the shared rules are `shared/instructions.md`.

**shared instructions** — `shared/instructions.md`, the contract every role renders.

**skill binding** — the single role a skill attaches to, declared only in
`templates/default.json`. There is no second role field to drift.

**logical id** — a skill's stable name: the `skills/<logical-id>/` directory and the
manifest's `logical_id`. Sync matches live skills by this name; nothing else identifies one.

**provenance status** — the auditable record in `skills/manifest.json` of where a skill came
from. One of `identical`, `fork`, `rewrite`, `own`. A record, not an enforced byte identity:
Git is the pin, and the skill directory is its file set.

- **identical** — recorded as the pinned upstream file unchanged.
- **fork** — upstream-derived with local edits; the manifest names the upstream skill.
- **rewrite** — local text written from an upstream method; the manifest names that method.
- **own** — no upstream; the catalog's own contract. Carries no `upstream` field.

**upstream pin** — `mattpocock/skills@4ae2317`, the provenance record for every non-`own`
skill. It is not a dependency: nothing fetches it, and a skill is a local file set.

## Sync

**consumer workspace** — a live workspace the catalog is synced into. The same catalog
applies unchanged to any number of them, each at or above the version floor.

**version floor** — the minimum platform the catalog runs on: Multica 0.15.1, declared once and
refused at the resolver before any plan or write, `--dry-run` included, against the syncing CLI
and each bound runtime's `metadata.cli_version`, naming the role, the runtime and its version. A
version that cannot be read refuses too. ADR-0030 owns the declaration and the refusal; ADR-0043
supersedes its bump rule, so the number is a configuration constant moved across its carriers in
one pull request. The refusal table in `docs/apply.md` is the operator's side.

**live binding** — what a run resolves at start and never stores: the workspace id, name,
slug and owners (`multica workspace get`, `member list`), the bound runtime of each role
(`runtime list`: the oldest online runtime of that role's provider — `agents.<role>.provider`,
else `defaults.required_provider` — so a role may run on a different harness family), the
checkout's `origin` and the app origin. A missing runtime or owner refuses the run.

**workspace url** — `app_url` + `identity.workspace_slug`, rendered once at sync as
`{{workspace_url}}` and the base of every issue reference an agent writes. `app_url` is
operator state: it defaults to `https://multica.ai` and overrides with `--app-url` /
`MULTICA_APP_URL`. Git holds the parameter, never the resolved value.

**sync** — reconcile live objects to the catalog by name: match → update, archived agent →
restore, absent → create. Read-only over Git.

**plan** — the operations and checks a run computes against live state, hashed as
`plan_hash`. `--dry-run` prints it and writes nothing.

**operation** — a planned write: create, update, set or delete.

**check** — a plan entry for an object already matching the catalog. A plan with no operations
and only checks is converged.

**converged** — `status: configured`: zero operations. Git and the workspace are unchanged.

**retirement** — deleting a live object whose declared name is absent from the catalog.
Never inferred from a rename; it is the absence, and it is guarded.

**guard** — the four refusals that block a retirement: an agent that owns open issues, a label
in use, a project-bound workflow, and an autopilot without an explicit retire event in
`migrations/changelog.jsonl`.

**journal** — the untracked record of an applied run, under `.local/config-sync/`
(`CONFIG_SYNC_STATE` moves it). A retry re-plans from live state rather than replaying it.

**lock** — the per-workspace file that stops two concurrent runs; a second run reports the
holder.

**shared hash** — the hash of the resolved catalog bytes a run would import. The readback
covers the same bytes, so the hash names exactly what was deployed.

**sync control** — the `config-sync` autopilot that runs the daily sync. Operator state: a
sync refreshes its title, prompt and assignee only; `just schedule` creates it when missing
and ensures exactly one enabled schedule trigger.

**project workflow** — the `Factory` workflow bound to every live project: the seven built-in
positions, each with no handler, no `next` and no `back`. Entering a position routes nothing and
assigns nobody; the route table decides what may happen next, and the Default workflow — the
platform's, with no step of its own — keeps accepting every status.

## Factory

**epic** — one or more **iterations** plus the closing pair: the unit at its largest size. A
**change** is one iteration, and a **decision** is an iteration whose tickets are documentation, so
there is no third size; an epic ends when its release readback accepts it after its pair has verified it. A root epic and a nested epic are
one container shape at any depth: each has its own stage-1 spec child, delivery stages and closing
pair, and its own integration branch cut from its parent container's branch — `main` only at the
root ([the merged spec's D6](docs/specs/one-declared-set.md)). ADR-0054 keeps its text and its
third size is superseded by name by `docs/specs/one-container-one-method-one-gate.md` (D4).

**container** — a ticket with children, at any depth; a root and a nested container have the same
shape. A container whose children include a container files child epics and carries the loop rules;
an ordinary container files tickets. The fact is read from the graph, never from a label.

**iteration** — the unit of change: a spec child and the tickets that spec publishes, in
consecutive stages. The iteration's spec pull request is its approval — merged before any of its
tickets opens — and one open spec pull request per epic still holds, each iteration having its own.
An implementation `defect` found at candidate verification reworks the release candidate in the
same iteration with no new spec (a **rework** delivery child and a fresh verification below the
pair, the unstarted release re-staged above them); only a **requirement gap** opens the next
iteration's spec, cancelling the old unmerged release (`abandoned`). While the pair is in flight no
second iteration opens after a requirement gap. ADR-0054 (amended in place);
[the merged spec's D12](docs/specs/one-declared-set.md) states the one pair shape.

**change** — one iteration: a spec and the tickets it publishes. A defect the delivery found, a gap
that blocks an acceptance criterion, or a decision the delivery falsified is a change; an
implementation defect reworks the candidate in the same iteration, and only a requirement gap is
the next iteration's spec (`docs/specs/one-container-one-method-one-gate.md` D4).

**decision** — an iteration whose delivery tickets are documentation: an ADR, a glossary line, a
spec section. It is approved by the merge of its spec pull request and keeps that merge as its
evidence, like any other iteration; it is not a size of its own, and no body section is its carrier.

**iterations ledger** — the epic body's `## Iterations` section, and the one record of what each
iteration was and what its verdict was: the kickoff states the rows, and `routes/ledger.md`
(`iterations-ledger-row`) is the row template. A candidate rework is recorded
in its iteration's row with the verdict, the failing criterion, the rework and fresh-verification
keys and the old and new candidate trees; the ledger is also the only carrier of a requirement gap
and of the iteration that follows it — no position, no status and no second lane carries either.
ADR-0054 (amended in place).

**position** — where a ticket sits, and the only thing a status says. The seven positions are
`backlog`, `todo`, `in_progress`, `in_review`, `blocked`, `done` and `cancelled`; the Factory
declares exactly these and no custom status. Whose turn it is, is the assignee; what may happen
next is a `route table` row.

**backlog** — the position of a published but unstarted ticket. Nothing dispatches from here; the
`promoted` row in `routes/table.json` moves a ticket to `in_progress` — a leaf by its record's one
mention of its planned owner, a container quietly — and `just promote <epic>` applies it.

**todo** — a recovery-only position. No row in `routes/table.json` lands a ticket there; a promotion
moves a ticket straight to `in_progress`. A ticket a person sets to `todo` is recovered by the
declared `claimed` row through `just route <ticket> claimed`, which moves it to `in_progress` and
starts its owner; `just audit` prints one line for any open ticket sitting there.

**in_progress** — a run is live on the assigned seat. The seat is the role the row wrote: one of
the five agents, or the member for human work.

**in_review** — a verdict is pending. With the Reviewer assigned it is a review; with the member
seat assigned it is the **gate**, and the `pass` row is what puts it there. A review that returns the ticket writes `in_progress` on the author of its `delivered` record. What closes a ticket at this
position is `code-review`'s completion rule, and which act merges what is its one exit rule — read at
each PASS, at three acts, where an absent label means the agent acts; both are cited here and never
copied.

**blocked** — the triage status: missing information or an external condition. It never carries a
wait on another issue; that is a **blocker**, and the platform starts the ticket when the last one
ends. The `stuck` row writes it, assigns the Planner and sets `hold-reason`; the `cleared` row
returns the ticket to the pair its `stuck` record names and unsets the reason, and `abandoned`
cancels it. Nothing else stays parked.

**done** — a terminal position. A child's `done` is branch-scoped — delivered and reviewed on the
integration branch; a container's `done` is granted only by the Planner's acceptance after its own
release merge and the **release readback**, `main`-scoped at the root and scoped to the branch its
release landed on when nested.

**cancelled** — a terminal position, written by `abandoned`, with `--duplicate-of` when the ticket
is a duplicate. No row leaves it.

**blocker** — a `--blocked-by` relation on the ticket that waits, and the only carrier for a wait
on another issue. A promoted ticket with an open blocker starts nothing; it stays where it is, or
in `backlog` until promoted, and the platform starts its assignee when the last blocker ends. A
cross-slice dependency names the dependency's epic and sits on every delivery child that needs
it, set at publish — never on the spec child, the release child or the epic. The woken run
verifies the dependency's release squash is on the branch it descends from and syncs the base; a
cancelled or deleted blocker is not a delivery, so the run records the finding and applies `stuck`
with a reason.

**stage wait** — the blocker the platform materialises on every later-stage child of a parent,
against every earlier-stage sibling, with `via: stage`. It is the stage barrier inside an epic:
the catalog adds no manual intra-epic edge, and a same-stage dependency is a slicing defect —
distinct stages, never a relation.

**route table** — `routes/table.json`: the whole route vocabulary, as rows of
`(status, event)` → `(status, role)`. Each row also declares `dispatch` (`mention`, `none`, or the
kind-keyed map for `promoted`) and, on the two triage rows, the `hold-reason` operation. A pair with
no row is refused, and nothing else — not a role file, not a skill, not the guide — may decide a
transition. `just route`, `just promote`, `just close` and `just audit` are its only executors.
ADR-0048. The 0.15.1 alignment — the floor, the platform's adopted semantics, the trial's per-row
refusal and the seven-position decision — is
[ADR-0057](docs/adr/0057-the-alignment-with-multica-0-15-1.md).

**dispatch** — how a row starts a run, read from `routes/table.json`: `mention`, `none`, or the
kind-keyed map for `promoted`, where a leaf mentions its planned owner and a container is quiet.
`just route`, `just promote` and `just close` read the same value.

**starter** — the row's last write: a `mention` row's record, or a `none` row's position. `just
route` writes the handoff prose before the position write, and on a mention row the record stays
last so the queued run is bound to the position the row already wrote.

**event** — the name of what happened, and the second half of a row's key: `promoted`, `claimed`,
`delivered`, `pass`, `pass-nopr`, `merged`, `fail`, `changes`, `stuck`, `cleared`, `accepted`,
`abandoned`. An event is chosen, never invented: a pair the table does not declare has no row, and
`just route <ticket> <event>` applies the row.

**record** — the comment a route row posts, rendered from `routes/comment.md` (`transition-record`)
through `just route`; its note lies inside the budget `routes/budgets.json` declares. It is both the
row's history and its dispatch: the row's starter is its last write, and which write that is — the
record's one mention, or a `none` row's position — is ADR-0006's, as is the residual a row that
stops short leaves. `from` is the pair the ticket held before the row, which is what `author` and
`previous` read.

**hold-reason** — the one workspace custom property, `select`, with `needs-info`,
`needs-decision`, `external` and `host-unreachable`. A `blocked` ticket carries exactly one and no
ticket outside `blocked` carries any; the `stuck` row sets it and `cleared` unsets it. A property
is exclusive and filterable where a label is additive, so the retired `needs-info` label's
vocabulary lives here instead.

**handoff** — the record and its one mention, after the linked pull request exists. Its write order,
its `--no-start` suppression and the residual it can leave are ADR-0006's, and the mention of the
resolved seat is the starter of a `mention` row: an agent mention starts
that agent's run, and the member mention notifies and starts nothing. `just route <ticket> <event>
--prose-file <path>` writes the handoff prose before the position write; the Reviewer's merge
comment precedes the `merged` row. No seat writes a
position or an assignee by hand. The PR's title and head branch carry the delivering ticket's key,
never the epic's; the link is read back (`multica issue pull-requests`) and the move waits until
the PR is listed. The link goes first and the record last, so the run the mention starts reads the
record. An empty read is the operator's fix and a `blocked` move, never a started lane. The PR body
is the run's free prose under the guide's `## Agent message surfaces` boundary: `--body-file` hands
it to `just pr`, which renders `routes/pr.md` and closes it with the ticket's link; GitHub already
renders the commits and the
diff, so the body restates neither, and an inline `--body` is refused.

**handoff gate** — the one question that ends the kickoff and starts the factory: **which acts does
the human own?** The packet is the destination, the slice outline and that answer, and the answer
stays the last field. The three acts are `has-human-implementer`, `has-human-spec` and
`has-human-release`, or none of them: a label names a human act, never a seat other than the `human`
one, and an absent label means the agent acts. A human act reads the one `human` seat — the table's
`human` role, which is the workspace's approval owner — and the kickoff records it on the epic as a
readback, never a per-epic choice. `just epic` is the container's door, and the epic with its
stage-1 spec child is
created in
`backlog` on the planned owner; the answer is the yes that starts the spec run: `just kickoff
<epic> --label <name>` applies the labels, records the readback, opens the ledger, applies one
`promoted` row per ticket through the route plan — a container quiet, its stage-1 spec child
mention-started, never `claimed` — and reconciles the wakes. A change after the spec's merge is the
next iteration's spec, never an edit to an approved set.
One prose copy in `skills/epic`; the Planner contract names the route.

**kickoff** — `just kickoff <epic> --label <name>`: the recipe for the kickoff's mechanical acts —
the answered labels, the one `human` seat readback, the `## Iterations` ledger row, one `promoted`
row per ticket through `routes/table.json` and the wake reconciliation — idempotent on a rerun. The
label answer, the placement, the epic prose and the slicing stay the Planner's.

**terminal-run guard** — `just guard <ticket>`: the recipe reading the platform's run record for the
ticket's latest comment-started run. When that run ended without a record it applies the table's
`stuck` row naming the run and its stop reason; when the condition is unmet it writes and posts
nothing. The declared instruction in `templates/declared.json` is that recipe call, and `just audit`
shares the missing-record read.

**planned owner** — the assignee an issue carries from creation: the seat the `promoted` row's
`owner` resolves to, paired with `--project` at create time, so a child published to the `general`
seat starts on `general` and one published to the human seat starts on the member. The row's
kind-keyed dispatch starts a leaf by mention; a container holds its planned owner quietly. Every
agent-created issue carries one, and the Planner is the fallback when the catalog cannot name the
seat. The human lane's planned owner is the `human` seat — the table's `human` role, the
workspace's approval owner — read at create time; no ticket is unassigned. The mode labels select the planned
owner at publication: `has-human-implementer` makes a delivery child the human's, and
`has-human-release` selects no seat and tells the gate the human merges.

**carrier** — the one home of a rule: a **native carrier** the platform stores or acts on (a
position, an assignee, a stage, an issue link, a wakeup, an autopilot, a label or the property), a
**data** file a recipe reads (`routes/table.json`), or exactly one prose copy in the seat that
reads the rule. A second copy is a defect; a declared document that no sync deploys is not a
carrier. The rule inventory in the accepted spec is the measured form.

**message surface** — one agent-authored body, reply or comment declared once in `routes/surfaces.json`.
The guide's `## Agent message surfaces` section states the three classes (`template`, `recipe`,
`free-prose`), each surface's carrier and the free-prose boundary; a carrier cites a surface by its
row id, template or recipe name and restates neither its field list nor its layout.

**release child** — the child of a published slice whose `Kind:` is `release`, the epic's highest
stage and last publication, held in `backlog` until the candidate verification is `done` with a PASS
naming a verified candidate tree and then handed to the release seat at `in_progress` and reviewed on
the Reviewer at `in_review`. Its pull request is the release branch into the branch its container
descends from — `main` at the root — and merges only the verified candidate tree as one squash commit
there; its `done` is the only proof the spec is released. It is linked to itself only, never to the
epic.

**deploy chain** — the producer workflow, the release tag it creates, and the consumer workflow
that deploys that tag: `release-please` on push to `main`, the `vX.Y.Z` tag at the release PR's
merge, and `release-deploy` on the producer's completed run when a `v*` tag points at the run's
`head_sha`. The producer's name is the edge, the file stem is not; the tag is the deployed
revision, not the sha; and a run with no tag writes `no release tag at <sha>; nothing to deploy`
and exits 0 before the deploy step. ADR-0032 owns the decision; the guide names the operator's
side.

**drill** — a throwaway project and disposable repositories bound to the live Factory workflow, or
to a copy of the workflow a graph change would alter, used to prove a graph change, or a change to
how a wake, a park or an iteration behaves, on the platform before the catalog reaches a live
project. A graph-change drill runs one epic per mode, one ticket on each seat, both release exits,
the epic state and an in-flight move; a loop drill runs one iteration filing one child epic per
repository and proves the park release, the heartbeat's silence, the stage close, the park and the
cascade sweep over a subtree deepest first, each by its `issue timeline` evidence. A drill is placed
like a container — root or child — and carries the same pair at whatever depth it sits: its release
lands on its parent container's branch when nested and on `main` when it is a root, with platform
evidence as its deliverable and no diff. The copy, the epics and the project are archived when it is
green.

**spec child** — the child that carries a spec pull request, including the proposed breakdown and
the iteration's published set: the epic's stage-1 child for the first iteration, and each later
iteration's own spec child at its first stage. It carries `Kind: spec`, whose base is its
container's key just like a delivery child's. The PR is headed by the spec child's key and targets
the spec's integration branch. Its merge approves the spec, the breakdown and the set: the workspace PR rule
completes the child, which wakes the Planner to promote the slice. The spec PR is never linked to
the epic.

**integration branch** — a container's key, forked from its parent container's branch — `main`
only at the root — at the spec sha, and the base of the spec PR and of every delivery PR in that
spec. It is scratch: unprotected, it deploys nothing, and the Planner deletes it when it accepts
the container. It is never a pull request's head.

**release branch** — the release child's key, forked from the integration branch at the release
head and the head of the release PR into the branch its container descends from — its parent
container's key, `main` only at the root. The release PR is the only path from the container's
integration branch to that base, and the container's key never heads it.

**slice release** — the release child and the one squash that carries the whole slice onto the
branch its container descends from — `main` at the root. The release PR is its pre-merge gate and
merges only the verified candidate tree: `just release <ticket>` refuses an unverified candidate, a
candidate tree mismatch, a behind base and changed merge content before a head exists, one named line
each; release order is the Reviewer's `mergeStateStatus` read against that base, with the
repository's up-to-date requirement as the expected operator state, never an open-head query or a
park. A package release such as release-please is outside the factory and is not the slice release.

**rewrite/lease** — a rework adds a commit to the same head; a rewrite replaces the head only when
the commits themselves must not remain, on your own PR head, after a fetch, with
`git push --force-with-lease=<remote-ref>:<expected-sha>`, and never with `--force`, `-f`,
`--mirror`, a `+` refspec, `main` or the integration branch. The lease, not a review, is what
stops a rewrite from replacing a head another run pushed in between.

**ticket kind** — spec, delivery, release or verification, published in the body as `Kind:` by
`just file` and read from it by every seat and recipe. A body with no line, or a value outside the
four, is refused rather than read as the default `delivery`. It is a body marker, not a stage read:
the number is bookkeeping for the stage barrier, so a drill stage or a later iteration changes it
without changing the kind. Three bases, one carrier, no fallback: a spec or a delivery child's pull
request targets its parent container's key; the release targets the branch its container descends
from — its parent container's key, `main` only at the root; the verification opens no pull request
and reads its container's integration branch head — the candidate tree — before the release merges.
ADR-0039 (amended in place), ADR-0055 (amended in place); ADR-0041 is superseded by name. Whose turn
each kind belongs to is the `promoted` row's `owner`, not the kind itself.

**candidate tree** — the tree sha of the container's integration branch head, recorded by the
evidence recipe (`just evidence <ticket>`, `routes/evidence.md`) with the candidate line
`just verify <ticket>` prints (`routes/candidate.md`). It is the verified identity the release gate
and the release readback compare — never the candidate head sha and never the merge sha, because a
squash merge makes a new commit (D2).

**release gate** — `just release <ticket>`'s preconditions before a release head exists: the five
existing ones plus `verified candidate`, `candidate tree`, `behind base` and `merge content`, one
named line each; the gate composes nothing, pushes nothing and merges nothing (D2, D10).

**release readback** — the one surface the Planner's acceptance run posts after the release merge:
`just readback <epic>` renders `routes/readback.md` from the live reads and the Planner posts those
bytes unchanged; agreement applies `accepted`, and a mismatch records both values and applies none (D4).

**evidence block** — the one evidence surface the verification lane and the host act both post:
`just evidence <ticket>` renders `routes/evidence.md` from the machine reads and the run's
observation fields, refusing a missing field before printing. Its slots and budget are declared in
`routes/surfaces.json` (`evidence-block`) and `routes/budgets.json`; no carrier restates its fields.

**verdict comment** — the Reviewer's verdict surface: `just verdict <ticket>` renders
`routes/verdict.md` below the `routes/comment.md` record line and applies the row `routes/table.json`
resolves. Its slots and budget are declared in `routes/surfaces.json` (`reviewer-verdict`) and
`routes/budgets.json`; no carrier restates its fields.

**finding** — the one-line finding surface `just finding` renders from `routes/finding.md`;
`just verdict` and `just route --evidence` embed its lines, and its severity vocabulary is declared
in `routes/surfaces.json`.

**branch-scoped `done`** — a child's `done` means delivered and reviewed on the integration
branch; a container's `done` means the release squash is on the branch its release landed on — `main`
at the root — and only the Planner's acceptance grants it.

**proposed breakdown** — the ticket list and blocking edges carried by the spec pull request.
It is reviewed with the spec, and the merge that approves the spec approves the breakdown. The
spec run publishes the children in `backlog` before the merge that approves them, so the set is
final when that merge is reviewed; the merge is what starts them. Each iteration's spec pull
request carries its own set, and only that merge approves it.

**expected snapshot** — the live state an approved spec declares that acceptance should find:
names, counts and shape, recorded as an expectation, not as a claim that live state is current at
read time.

**executed set** — the set the delivering run actually observed when it ran the acceptance,
reported on the ticket with the commit SHA and the evidence. The release verifies it against the
expected snapshot; a delta is reported, never inferred or quietly absorbed.

**verification** — candidate verification, the lane that verifies the candidate before the release merges:
the `general` seat at `in_progress` reads the container's integration branch head once every work
child is terminal and executes the acceptance checks against the candidate tree — in a throwaway
project for a catalogue surface, or on a candidate image/launcher in an isolated sandbox with the
default pin untouched for a host surface — and records its evidence through `just evidence <ticket>`
(`routes/evidence.md`); the Reviewer at `in_review` judges that evidence without re-running the
check. A
verification opens no pull request, so its verdict is its deliverable and the no-pull-request row is its completion. A PASS permits the release merge but never closes the epic; a `defect` or `unverifiable` row promotes none. The epic's acceptance is the Planner's release readback after the release merge.
ADR-0039 (amended in place).

**verdict class** — the class every verification verdict names, which decides the row: `defect`
completes the verification; an implementation defect reworks the release candidate in the same
iteration (a **rework** delivery child and a fresh verification below the pair, the unstarted release
re-staged above them, no spec child), while a `requirement` remedy opens the next iteration's spec
and cancels the old unmerged release child `abandoned`, recorded in the iterations ledger;
`deployment` — the release, the host step or
the artefact did not land the surface — opens no code cycle, and the `fail` row sends the
verification ticket back to the `general` seat that delivered it, while the deploy is redone and the
candidate tree verified again; `unverifiable` completes the ticket with an `inconclusive` verdict
and the epic's acceptance records the gap.

**deployed surface** — what the spec declares with `deployed-surface: <url | package | none>`: what
candidate verification exercises before the release merges. `none` is a valid and checked surface —
the artefact is consumable on the candidate tree the verification reads — so a catalogue with no
deployment still has a last gate, and `none` never means "no check".

**rework** — an implementation `defect`'s remedy, in the same iteration: a rework `Kind: delivery`
child below the pair and a fresh candidate verification above it, the unstarted release re-staged
above the fresh verification, and no spec child; the ledger's row records the verdict, criterion,
keys and trees (D5).

**requirement gap** — a `defect` whose remedy is `requirement`: the approved spec omitted or
mis-stated a requirement, so the next iteration's spec child is filed in `backlog` at the next stage
and the old unmerged release child is cancelled `abandoned`; the approved set's meaning is unchanged
(D5).

**host candidate** — a candidate image/launcher built from the candidate tree and tagged apart from
the default pin, exercised in an isolated sandbox with the default pin untouched before the merge;
the default changes only after the merge, when the installed digest/pin is read back against the
candidate digest and the rollback target (D6).

## The loop

**loop epic** — a container whose children include a container in the Factory workflow, at any
depth: one epic that files its own child epics, one iteration at a time, from the charter it keeps
in its own body. It is a container, so it is exempt from the epic's shape — no acceptance readback,
no integration branch, no release child, no spec child, no `Kind:` line — and from nothing else: it
enters the workflow, reaches `done` or `cancelled`, and every child epic it files still reaches its
container's branch and, at the root, `main` through its own release. Its children are child epics,
one per repository of the project; a delivery ticket child is a finding, and the dispatch repository
rule is the container's. `done` retires the programme; `cancelled` runs the cascade sweep once over
its subtree, deepest first. The fact is read from the graph, not from a label.

**iteration on a loop epic** — one stage of the container, and its boundary is the platform's own
sub-issue wake: the parent is woken when every sub-issue is closed, or when a stage closes while the
next stage has `backlog` work to promote. The iteration's children are created started — `in_progress` for
a child epic and for its stage-1 spec child — because the loop has no per-iteration
gate and the gate is each child's own spec merge. Nothing is filed ahead: no child of the next
stage exists while this one is open, so the wake fires once. Stage numbers are per parent and
never reused; `Highest stage used` in the body is the counter. The catalog arms no condition, no
timer and no self-armed wake for the boundary.

**park** — a loop epic's stop on the member seat at `in_progress`: the row starts no agent run, and
the human's flip back to the programme's row starts the next run through the park release that
`just wake <epic>` reconciles instead of at the heartbeat. `blocked` is not the park —
its row triages immediately — so the exception is prose in the Planner's contract and the guide.
Parking is triggered, never scheduled: a decision the loop may not take, the same theme failing
twice, or a stage open across two heartbeats with no child movement.

**charter** — a loop epic's body, and the page a woken run reads before it decides: the
`loop-charter` template `routes/charter.md` fixes its headings and their order, rewritten in place,
while the comments are the journal. Its `Standing constraints` carry the loop's posture as one line,
**spec agent, release human**: a child epic the loop files carries `has-human-release` and no `has-human-spec`, so an
iteration runs unattended and only the release waits for a person. Labels are local, so the loop's own
labels are inert on its container, and flipping the posture mid-programme is editing that line, not
re-labelling live children. The container's wakes are operator state that `just wake <epic>`
reconciles — the park release on one that files child epics and the heartbeat floor on every
container — never a rule the charter or a run carries in memory.

**count, don't cap** — the loop's answer to in-flight limits: every journal states the count of
open work by phase — spec, delivery, release and merge queue — and no cap is enforced. The written
revisit trigger is more than five open child epics, or a spec PR unmerged across two iterations,
which parks the container with the count and the reason instead of filing again. The human merge
queue is the de facto cap and the Planner's single concurrency slot serializes filing, so a run
reads the journal first and never assumes it is the only Planner context.

**iteration journal** — the loop's per-iteration narrative surface, `iteration-journal` in
`routes/surfaces.json`: explicit free prose with the budget `journal_words` and no template or field
list, as the guide's `## Agent message surfaces` section states.

## The goal

**goal** — *the fewest steps that still meet the done line*, stated once in shared `## Goal` and
carried as one clause by the five seats and as the gate's own sentence for the human lane.
It binds the work, never the workflow: no seat saves a step by skipping a gate, a check or a
required section. It is structural, so it is checked by a reader against a diff, never by a count.
ADR-0038.

**non-goals** — the spec's `## Non-goals` section: what the slice deliberately does not do, each
with the reason. Together with the tickets' `## Touch` it is the scope a diff may not cross, and a
non-goal that turns out to be wrong is changed before the diff rather than explained after it.

**declared budget** — the scope a ticket or a slice carries before any work: the ticket's
`## Touch` list of paths and the spec's `## Non-goals`. A diff outside its own budget, or into a
path a same-stage sibling claims, is a reviewer FAIL, and so is a diff the reviewer cannot cover in
one pass, citing the files it could not reach. Size is judged in files cited, never in a number; a
breach is a finding, and a re-forecast before the diff is always allowed.

**design section** — the spec's `## Design`: required when the slice has more than one delivery
child or its declared budget spans a module, otherwise the slice states that its design is none. It
states the seam, the deletion test, the existing pattern the change follows and what is deliberately
not built, and the spec review reads it against those four rather than for its presence.
