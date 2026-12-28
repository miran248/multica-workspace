# Factory definitions

The one-ticket change factory, as provisioned by `factory/sync.js`.
See the design summary in this directory's briefs.
Nothing here names a private caller repository: the sync takes project names on the command line
(`--project <name>`) when a project should use the workflow.
No project is bound implicitly, and every named project is preflighted before any write.

## Plain language

All factory prose follows the plain-language rulebook in `AGENTS.md` `## Plain language`.
That rulebook is derived from ISO 24495-1:2023.
The `## Ticket-body templates` section of `agents/_shared.md` defines the ticket-body shapes,
including `## Baseline`, `## Amendments`, `## Acceptance` and `## Review state`.
The shared brief's `## Rule precedence` order settles conflicting rules.
`tests/plain-language.test.js` enforces the structural checks: the ticket-body template shape,
semantic headings in longer files, the rulebook's single home, the markdown walker's daemon-sidecar
skip, runtime-block stripping and the no-certification rule.

## Layout

- `config.json` declares the workflow, columns, actors, workspace MCP servers, skills and
  autopilots.
  Actors carry their model and `thinking_level`.
- `columns/*.md` holds each column's instructions, which scope a run in that column.
  Routes name outcome tokens passed to `just route <ticket> <outcome>`.
  The route table in `flow.js` reads the live fields block and applies field-to-route substitution
  for `route_by_instructions` steps.
- `agents/_shared.md` and `agents/*.md` hold the agent-level instructions.
  That is the shared contract, including the canonical `## Vocabulary` table, and the actor's own
  brief.
- `skills/change/SKILL.md`: the factory-local `change` skill is bound only to `general`.
- `skills/idea/SKILL.md`: the factory-local `idea` skill is bound only to `general`, and lives in
  `factory/skills/idea/SKILL.md`.
  It formalizes a change across turns through a per-turn formal reply with an attached `grilling`
  round when a decision remains.
  Each settled decision uses the cleaned decision-entry form from the `grilling` skill's
  decision ledger, and capture writes those entries straight into the ticket body's
  `## Decisions` block.
  The `grilling` skill is bound to `general` `spec` `plan` `implement` `review` `verify` `merge`
  and `rollout`.
  It labels each question with its round number (`rN`) and question number (`QN`), such as
  `r1 Q1`, so a label stays unique across rounds.
- `skills/review/SKILL.md`: the factory-local `review` skill is bound to `general` and `review`, with
  the exact-head check-evidence and guardrail-finding method.
- `skills/integration-parent/SKILL.md`: the factory-local `integration-parent` skill is bound to
  `general` `triage` `spec` `plan` `implement` `review` `verify` `merge` and `rollout`.
  It is the integration-parent method under the normal flow, with no new column or actor.
- `skills/project/SKILL.md`: the factory-local `project` skill is bound to `general` `spec` `plan`
  and `review`.
  It owns the destination-doc method.
- `skills/rework/SKILL.md`: the factory-local `rework` skill is bound to `general` `plan` `implement`
  and `review`.
  It owns the replacement method for illegal states, duplication and reinvention.
- `skills/rework-target/SKILL.md`: the factory-local `rework-target` skill is bound to `general`
  `spec` `plan` `implement` `verify` and `quality`.
  It owns the method for imposed extreme targets and measurable baselines.
- `skills/audit-context/SKILL.md`: the factory-local `audit-context` skill is bound to `general`
  `plan` `implement` `review` and `docs`.
  It owns the method for auditing agent-facing claims, resolving conflicts between them and
  replacing mechanically enforceable rules with checks.
- `sync.md` is the scheduled factory sync prompt.
  It syncs from the newest release tag only, never from `main`.
  Its enabled or disabled status is owned in the workspace.
- `sync.js` is the idempotent, autonomous provisioner, pure Node stdlib plus the `multica` CLI.
- `mcp-assign.js` is the human-lane workspace MCP assignment recipe, pure Node stdlib plus the
  `multica` CLI.
  It discovers workspaces, resolves declared `mcp_servers` by name and idempotently converges
  per-actor assignments.
- `mcp.js` is the shared workspace MCP assignment entry matching used by `sync.js` and
  `mcp-assign.js`.
- `flow.js` holds the deterministic factory operations.
  Its pure `computeDestination(status, outcome, fields)` route table applies field-to-route
  substitution behind `just route <ticket> <outcome>`:
  `implement: human` goes to `human_implement`, and `merge: human` → `human_merge`.
  `verify` when `risk: high`, `deploy: yes` or `verify: yes`; `rollout` follows `merge` or
  `already-merged` when `deploy: yes`.
  `merge` `base-merged-clean` routes to `verify` when verify runs and otherwise continues in
  `merge` with new-head evidence.
  `just route` moves with `multica issue status` and reconciles wakeups.
  The route captures the `request-decisions` baseline digest on `spec` `go-*`, the
  `plan-acceptance` digest on `plan` `complete`, and both digests on fast-lane `implement`
  before handoff.

  The pure baseline parsers and writers in `flow.js` back `just baseline capture <ticket>
  [request-decisions|plan-acceptance|both]` (default `both`) and `just baseline check <ticket>`.
  Capture preserves unrelated ticket-body blocks, respects `--description-base-revision` and
  refuses an unrecorded spec edit.
  The check verifies the normalized SHA-256 digest chain, amendment rows and acceptance criteria,
  and fails closed with the offending section or row.

  It reads live child links and refuses an integration parent advancing to review, verify, merge or
  closure while any child is open.
  A child ticket's merge closes the child at `done` there rather than substituting rollout.
  The route refuses a missing, incomplete or ambiguous `## Fields` block and any missing required
  field; an absent `merge` defaults to `agent`.
  It reads return blocks fence-aware with a status-scoped return token: `host-returned`,
  `reply-returned` and `human-request-returned`.
  A `## Blocked` wait marker carries no `return:` line and no route.
  It validates the return column and reapplies field substitution.
  The validated `just field <ticket> set <key> <value> --reason <text>` writer updates the live
  fields block with an escaped one-line reason.

  The pure `desiredWakeups` table behind the wakeup reconciler `just wake <ticket>` creates missing
  factory-owned rules and updates drifted ones.
  It derives the guard and PR watcher rules only, not child or blocker relation wakeup rules.
  The reconciler recognizes legacy `children-done` and `issue-done:*` rows as factory-owned and
  deletes them on the next `just wake` or `just route`.

  It removes expiry drift, respects circuit-breaker pauses and re-arms drifted watcher pauses.
  It deletes duplicates and stale rules, reads back, and is a no-op on a second run.
  Only the reconciler's known rule names are factory-owned.
  The failure guard is the `guard` row, and `just guard <ticket-id>` stays its alias.
  Every generated instruction starts with a `[factory-wakeup:<name> authority=wakeup|column]` header.
  The persistent PR watchers, native relation wakeups and the status-agnostic stale-safe conflict
  and closure routes are canonical in [`agents/_shared.md`](agents/_shared.md).
- `ops.js` is the canonical retry comment operation behind `just retry`.
  It mentions the current agent assignee.
  Its default marker is `[factory-guard:<status key>]` and its default message is
  `Retry this column's step after the failed run.`.
  It accepts optional `--marker`, `--message` and `--parent <comment-id>` to override the marker or
  message or reply under that comment thread.
  It refuses a non-agent assignee, and `guard` delegates to the guard row of the wakeup reconciler.
  The canonical guard instruction uses `multica issue wakeup checkin` only in its active-run
  no-action branch when the run's `[WAKEUP]` block offers the exact command, and otherwise re-arms
  and posts one short comment; condition rules and branches a person must act on never call
  check-in.
  It stays inside Multica CLI 0.17.4's workdir-only file rule.
  `retry` writes its comment body to a unique temporary file under the current working directory and
  removes it afterward.

## Baseline, amendments, acceptance and review state

This section covers the baseline, amendments, acceptance criteria and review state rules.
The canonical rules live once in [`factory/agents/_shared.md`](agents/_shared.md), with templates in
its `## Ticket-body templates` section.
`spec` `go-*` captures `request-decisions` and `plan` `complete` captures `plan-acceptance`; the fast
lane writes `## Acceptance` and captures both before editing. Every later spec edit needs an
`## Amendments` row with a
reason, material flag, human approval for material rows and new digest.
Each `## Acceptance` row is an immutable `AC-n` criterion with its exact proving command or
`inspect: <what and where>` clause.
`## Review state` is updated in place with the reviewed head, AC status and evidence, finding rows
and specialist coverage rows.
The `review` skill owns the finding citation rule, cross-round recurrence method and specialist
scoping.
The shared brief owns the `## Collector protocol` and its markers.
`review`, `verify` and `merge` preflight run `just baseline check <ticket>`; implement and verify
record AC and exact-head evidence outside the hashed sections.
Run `npm test` and `just baseline check <ticket>` at the exact head.

## Active tickets and plan fields

The canonical rules live once in [`factory/agents/_shared.md`](agents/_shared.md).
They cover active tickets, idling statuses derived by declaration, live plan fields, human gates,
field-to-route substitution, checkout modes, guardrails and exact-head check evidence,
the factory guard, persistent PR watchers and native relation wakeups, and stopping and waiting.
Column and actor briefs point at the shared brief's
`Persistent PR watchers and native relation wakeups` rule.

Briefs name outcome tokens and use `just route`, `just field` and `just wake`.
They never type status keys or raw wakeup commands.
`flow.js` owns the route table and wakeup reconciler.
The shared brief's run-authority table says whether a generated wakeup replaces or re-runs the
column brief.

The Change workflow has no `blocked` step and the route table has no `blocked` outcome or
`unblocked` return.
Child, blocker and relation waits follow the shared brief's child and dependency wakeup rule.
The failure guard's check-in branch follows its canonical instruction and the guard paragraph above.

## Guardrails and check evidence

The shared brief's guardrails and check evidence rule lives once in
[`agents/_shared.md`](agents/_shared.md) and defines `guardrail`.
It puts deterministic mechanisms before prompting and requires exact-head check evidence before merge.
The step briefs and the `review` skill point at that one rule.
`tests/consistency.test.js` enforces that the canonical definition stays single-homed.
`tests/prose.js` provides the recursive markdown walker `markdownSurfaces`, the documented
root-level daemon-sidecar path matcher `isDaemonSidecarPath`, the run-root working-`AGENTS.md`
`MULTICA-RUNTIME` block stripper `stripRuntimeBlock` and the script-prose reader
`readScriptProse`. The plain-language and glossary checks use the walker, stripper and
script-prose reader; the consistency check uses the walker, stripper and sidecar matcher; the
config check uses only `isDaemonSidecarPath`.

## Integration parents

An integration parent is an optional integration target handled by the normal Change flow.
It has no new column or actor and no second flow.
An epic is a planning unit in the destination hierarchy; an integration parent is the change ticket
that integrates its child tickets.
The canonical contract lives once in [`agents/_shared.md`](agents/_shared.md).
The method lives once in the factory-local `integration-parent` skill for the normal-flow actors
that can own a parent.
Column and actor briefs point at both rather than restating them.

## Project destinations

Destination docs live in the `Project destinations` workspace doc folder.
A project has at most one `Project destination: <project title>` doc, created or updated only when
a human invokes the factory-local `project` skill in chat.
Initiative docs are titled `Initiative: <title>`, and a split epic doc is titled `Epic: <title>`.
The destination folder and docs are workspace-visible.
The project `description` carries a `Destination doc: <doc-id>` line written with
`multica project update`.
The factory-local `project` skill owns the destination-doc method; its binding is in
[Layout](#layout).

The live `merge` field defaults to `agent`.
With `merge: agent` the `merge` actor lands a verified change autonomously.
Only `merge: human`, set with `just field <ticket> set merge human --reason <text>`, routes a merge
outcome to `human_merge`.
Verification is the trust gate for autonomous merging and is decoupled from human approval.
`verify` defaults to `yes` for any ticket with executable behaviour.
Docs/config-only tickets may opt out with a stated reason.
`risk: high` deepens verification rather than routing to the human gate.

## Commit, PR title and ticket closure

The commit and PR title convention and the ticket-closure and PR-automation rules live once in
[`agents/_shared.md`](agents/_shared.md), and the briefs and columns point at them.
This column set implements those rules:

- `implement` titles the PR under the convention.
- `review` checks it under Standards.
- `merge` preflights it and accepts an open or draft PR or an already-merged linked PR at the
  approved head under the shared brief's already-merged check and readback.
- Capture and `triage` keep PR auto-complete off.
- The shared brief's ticket-closure and PR-automation rule continues the ticket on a direct human
  merge, and `human_merge` may merge the PR directly.
- Only the declared ticket-closure actors move a ticket to `done`.

For `deploy: yes`, `rollout` verifies that the release tag, image or deploy artifact for the merged
commit exists.
It also verifies that production serves it.
A missing release is a rollout failure routed to `human_triage` for fix-forward.

Release automation stays with release-please.
Open the PR with a Conventional Commit title and let release-please create and merge the version PR.
`Factory sync` applies only the new release tag to workspaces.

## Human-decision flow: `human_reply` now, platform question cards later

The factory's human-decision flow is the shared brief's waiting rule.
A step that pauses for a human answer writes the `## Waiting` block with the pending item and
`return: <column key>` in the ticket body.

It then routes the ticket to `human_reply`, a member-handled idling column.
Platform agent question cards posted with `multica issue question ask` are scoped out of the factory
briefs for now by human decision.
The pinned Multica CLI is 0.17.4 and already ships `multica issue question ask`, and the daemon
injects `### Asking for a decision` guidance.
The shared brief's waiting rule is the one rule that says so, and the column and actor briefs point
at it.
Switching the factory to platform-native question cards is a human decision for later.

| Aspect | Factory `human_reply` flow | Platform question card flow |
| --- | --- | --- |
| Waiting state and status handling | The ticket is routed to `human_reply`; the status change reassigns it to that column's member handler and leaves it waiting on the board as a member-handled idling column, with the pending item recorded in the ticket body's `## Waiting` block. The agent ends its turn after routing. | The question card is the run's reply in the issue thread; the ticket's status, column and assignee stay unchanged, so nothing on the board marks it as waiting beyond the open question card. The agent ends its turn after posting the question card. |
| Notification | Entering `human_reply` produces the normal status-change and reassignment inbox notifications; the pending item is readable in the ticket body. | The question card is the run's thread reply under the same parent the reply would use and is the open waiting marker; there is no status or assignment change to notify. |
| Answer delivery and wakeup | The human replies by comment or moves the ticket directly; that activity activates the idling ticket, and the woken actor records the decision in the ticket body and routes it back to `return:`. The reply is free-form prose the actor must interpret. | The person answers the question card by picking options or writing an answer and submits once (first answer wins); the answer arrives as a reply under the question and starts the next run automatically, naming each question title and chosen option id/label or `Other`. A plain reply under the question is discussion only; only someone who may start the agent can answer, and a deleted answer reopens the question. Questions and answers cannot be edited. |
| Routing | `return: <column key>` in the `## Waiting` block tells the woken actor where to route the ticket after recording the decision; routing to `human_reply` is the agent's move and the human may move it back directly. | No status change or route is written while waiting; the next run starts from the answer in the ticket's current column, so no `return:` key is needed. The platform guidance lets a question card replace a pending human decision without a route. |
| Sandbox CLI prerequisite | Uses status, comment and body-edit commands in the pinned Multica CLI 0.17.4. | `multica issue question ask` ships in the pinned Multica CLI 0.17.4, and the daemon injects `### Asking for a decision` guidance. The switch stays deferred by human decision, not by the CLI pin. |

What a later switch to platform-native question cards would require:

- A human decision to switch; this repository keeps the `human_reply` flow until then.
- Confirming `multica issue question ask` in every runtime factory actors use.
  The pinned Multica CLI 0.17.4 already ships it, and the daemon injects the
  `### Asking for a decision` guidance.
- Replacing the shared brief's waiting rule and its column and actor pointers with the platform
  question card procedure.
  The procedure posts `multica issue question ask` under the same parent reply, with one question
  card per decision, concrete options and an end to the turn after it succeeds.
  Status stays unchanged, and the spec recap and `go` and plan split questions need explicit option
  shapes.
- Deciding the fate of the `human_reply` column and its member handler in `factory/config.json`,
  `factory/sync.js` and the tests.
  Remove it if every human pause becomes a question card, or keep it for free-form waits.
  Also account for the unchanged status while a question card is open in the failure guard and
  idling-status rules.
- Updating `README.md`, `AGENTS.md`, this file and the consistency tests to state the new flow as
  current.

## Where a rule lives

- `agents/_shared.md` holds the universal run contract and the `## Vocabulary` table.
  The contract covers the asking rule for questions to another agent or a human, active-ticket
  adaptation, idling status by declaration, live field revision, checkout modes,
  overridable gates and field-to-route substitution, rule precedence, baseline, amendments,
  acceptance criteria, review state and the collector protocol.
  It also covers the commit and PR title convention, ticket closure and PR automation, stopping and
  waiting including the human-decision flow, the host boundary and `general`'s chat edit and comment
  authority.
  Every actor loads it on every run.
- `agents/<actor>.md` says who the actor is, its permanent boundaries and its always-on method.
  An actor's instructions include it, and that actor loads it on every run.
- `columns/<key>.md` holds the step's procedure, outputs and routes.
  The workflow injects it when a ticket sits in that column, and its routes name outcome tokens for
  `just route`.
- Catalogue `skills/` and factory-local `factory/skills/` hold explicit, invocable methods.
  They are shared across actors and bound to `general` so they can run in chat before a ticket
  exists, and they load on demand.
  A column or actor brief names the skill it must use instead of restating the method.
- One rule has one home.
  A universal rule lives in `_shared.md`, including the host boundary; a step's route lives in its
  column; an actor's identity and boundaries live in its brief; and a method lives in its skill.
  Never restate a rule in a second brief; point at it instead.
- Every agent-handled column has its own actor (`columns[].actor`).
  The human columns (`human_triage`, `human_implement`, `human_merge`, `human_reply`) are
  member-handled, and the system positions carry no handler.
  `tests/config.test.js` enforces one actor per agent column.
- Read-only specialists (`research`, `scout`, `security`, `docs`, `quality`) have no column.
  They report findings and never edit files or move the ticket.
  The `debug` specialist also has no column and never moves the ticket.
  It works read-only unless the invoking brief explicitly asks for a fix in the working tree.
  When `review` invokes a specialist, its report follows the shared brief's `## Collector protocol`.
  The `quality` specialist checks each touched surface against its quality bar, a named comparable
  reference or measurable threshold.
  It says explicitly when no meaningful bar exists.
  `review` invokes every catalog specialist whose description matches a domain the diff touches,
  including `quality` alongside `docs` and `security`.
  It waits for their reports before deciding.

The target repository's `AGENTS.md` is the current truth for the project a ticket changes: its
rules, structure, operations and `## Vocabulary`.
The change's PR keeps it current through `implement`, `domain-modeling` and `review`.
The factory's own `## Vocabulary` in `_shared.md` governs factory terms only and is never the target
project's domain language.

Repository hygiene is also universal and lives only in `agents/_shared.md`.
On the first interaction with a target repository, an actor applies CodeGraph's hygiene in that
change.

The Change factory contract for repository knowledge applies in any change touching the repository,
not only the first interaction.
Under that contract, live knowledge is folded into `AGENTS.md` (rules, structure, operations,
`## Vocabulary`) and `README.md`.
That includes `GLOSSARY.md`, stale `docs/` trees, indexes and duplicated docs.
The latest point-in-time record conclusions are inlined into `AGENTS.md` as current rules.
The record files and other obsolete constructs are deleted rather than kept as linked archives.

Git history preserves them, and a conclusion that once held true must not be silently trusted.
Re-derive or test any uncertain conclusion instead.
Cleanup stays bounded to the repository's knowledge surface and its links.
No per-repository tickets are created to retrofit it.
The only linked knowledge exceptions for a target repository are a migration runbook and release
notes.

Respect the target repository's own documentation contract by default; applying the Change factory
contract is opt-in.
The ticket's Request or Decisions can make or change that choice.
Any human decision at any time while the ticket is active can also make or change it.
That can happen in chat, on the ticket or by a direct body edit, with no separate permission step.
Respecting the repository's own documentation contract remains the explicit escape hatch a ticket
can request.

## Checkout modes

The shared brief's `## Checkout modes` rule is canonical.
A run works in either a shared in-place checkout or a managed task workdir.
The `triage` column brief owns the branch procedure.
`factory/sync.md` owns the sync prompt for both modes: it exports the release tag tree to a
temporary directory in a shared in-place checkout and checks out the release tag detached in a
managed task workdir.

## Usage

```sh
node factory/sync.js            # plan only (dry run, writes nothing)
node factory/sync.js --apply    # converge statuses, agents, skills, workflow, Default columns, autopilots
node factory/sync.js --apply --project <name>   # also switch that project to the workflow
node factory/sync.js --apply --retire           # after the drill: rebind old projects, delete the old workflow/autopilot/legacy skills/labels, archive the retired agents
node factory/sync.js --apply --retire --project <name>   # same, with project bindings

# Human lane (run with a human/owner multica credential):
just mcp-assign                                 # assign declared mcp_servers to every actor in all visible workspaces
just mcp-assign <workspace-name-or-id>...       # only the selected workspaces
just mcp-assign-plan                            # preview the assignment plan (writes nothing)
# or: node factory/mcp-assign.js [--dry-run] [<workspace-name-or-id>]...

# Factory ticket operations:
just route <ticket-id> <outcome>                # move by outcome token; applies fields substitution and reconciles wakeups
just field <ticket-id> set <key> <value> --reason <text>   # validated fields-block writer with a one-line reason
just baseline capture <ticket-id> [pair]        # capture request-decisions, plan-acceptance or both (default both)
just baseline check <ticket-id>                 # verify the baseline chain, amendments and acceptance list
just wake <ticket-id>                           # converge factory-owned wakeups from live ticket state
just guard <ticket-id>                          # alias for the guard row of the wakeup reconciler
just retry <ticket-id>                          # post the canonical [factory-guard:<status key>] retry comment
# or: node factory/flow.js route|field|baseline|wake|guard ...
#     node factory/ops.js retry <ticket-id> [--marker <marker>] [--message <text>] [--parent <comment-id>]
# retry defaults to marker [factory-guard:<ticket status key>] and message
# "Retry this column's step after the failed run."; --marker and --message override them and
# --parent replies under that comment thread.
```

The script resolves live state first: workspace user, runtimes, agents, statuses, workflow, projects,
autopilots, workspace MCP library and each actor's MCP assignments.
It reads each actor's full details through `multica agent get <id>` because `multica agent list`
rows omit `instructions`.
It compares that state with the declarations, and a converged run writes nothing.

It is autonomous.
Each declared autopilot (`Factory sync` daily) converges its prompt, agent, mode and its one
schedule trigger.
A duplicate trigger is updated or deleted instead of adding a second.
The autopilot's enabled or disabled status stays owned in the workspace.

Each actor's skill set converges, and workspace skills converge to the declared catalogue.
Undeclared skills are deleted.
Change columns are removed from the workspace `Default` workflow while its acceptance of every
status stays unchanged.
New agents are created workspace-invocable; invocation permission is create-time only.
`agent update --permission-mode` is owner-only and answers every agent runtime exit 3, so sync never
retries it on update.
It needs no human decision except the owner/admin human-lane steps: workspace properties, adding a
missing workspace MCP library entry, and assigning workspace MCP servers to actors through the
`just mcp-assign` recipe.

Workspace MCP assignment is human-lane: `agent mcp add` and `agent mcp enable` are owner-reserved and
refuse every agent seat, so `factory/sync.js` never calls them.

It resolves every declared `mcp_servers` name from the live `workspace mcp list` and refuses before
any write naming the human lane when the library lacks one.
When an existing declared actor's declared assignment is missing or disabled, it also refuses before
any write and names `just mcp-assign`.
Newly created actors start without MCP assignments and are listed under `humanLane` in the plan and
apply output for the same recipe.
Run `just mcp-assign` before apply when an existing declared actor lacks an enabled assignment.
Run it again after apply for newly created actors.

`factory/mcp-assign.js` runs with a human or owner `multica` credential and hardcodes no workspace or
server ID.
It selects every workspace visible to `multica workspace list` by default, or the workspace names
and IDs passed as arguments.
It resolves each declared server by name from each workspace's live `workspace mcp list`, and fails
clearly when one is missing.
It idempotently converges every actor from live `agent list` and `agent mcp list`.
It adds missing assignments enabled, enables disabled ones and leaves enabled assignments alone.
It reads back every write and reports per workspace and actor, so a repeat run is a no-op.

The `--retire` step is explicit because the old factory has to survive the drill first.
See [MIGRATION.md](../MIGRATION.md) for the full runbook.

It rebinds every project still on the old workflow, archived projects included, and maps its old
statuses.
It deletes the old workflow, archives the retired agents and deletes the retired autopilot.
It deletes the complete legacy skill and label sets declared in `retire.skills` and `retire.labels`,
including `has-loop` and the five `wayfinder:*` labels.
It is idempotent on a second run.
The old `planner` agent is not archived by `--retire`: it is outside the factory and chat runs on
`general`.

Each actor also carries its concurrency cap (`max_concurrent_tasks`, 1–50).
Use `1` where order matters: `triage` is the single dedupe door, `merge` lands on its PR's base, and
`host` and `rollout` serialize host state and the deploy sequence.
Use `50`, the practical uncapped value, for every independent step.
Those are `spec`, `plan`, `implement`, `review`, `verify`, specialists and `general`.
Columns declare their workspace-catalog presentation (colour and icon) in `factory/config.json`.
Sync creates or reconciles it with `issue-status update`.

Idling tickets are activated by activity under the shared brief's idling-status rule, so no human
click is needed for bookkeeping.
Stopping and waiting, factory-guard arming and actor-judged non-convergence follow the shared brief.
The shared brief sets no numeric step budgets.
A step escalates to `human_triage` when the same failure or finding recurs without progress, and never
retries an identical failure in a loop.

The factory guard is armed at ticket capture before the first `triage` run.
`general` arms it through the `change` skill, or a human arms it with `just guard <ticket-id>`.
`triage` ensures and reuses it through the same recipe, so the ticket carries exactly one guard that
stays effective for later columns.
`just retry <ticket-id>` posts the canonical `[factory-guard:<status key>]` retry comment.
Optional `--marker`, `--message` and `--parent <comment-id>` override the marker or message or reply
under that comment thread.
It mentions the current agent assignee and refuses a non-agent assignee.

Each actor resolves a model and a `thinking_level`.
`defaults.models` names each provider's model id: Pi's `deepseek/deepseek-flash`, Dsh's
`deepseek-official/deepseek-flash`.
`defaults.thinking_level` is the fallback thinking level (`high`).
An actor may pin `model` or `thinking_level` beside its provider.
Sync compares both on create and update.
The model id and the level travel together.
An id a runtime does not list silently drops the pinned level, so sync refuses an unsupported level
offline.
DeepSeek-family models expose `low`, `high` and `max`.

Skills are declared once for the whole factory.
Borrowed catalogue skills (`../skills/<name>/SKILL.md`) keep their frontmatter description.

Factory-local skills live under `skills/<name>/`.

Each actor's skill set converges to the skills that name it through `agent skills set`, so a removed
binding does not linger.

The workspace skill set converges to the declared catalogue: `--apply` deletes undeclared workspace
skills.
That includes the legacy set (`code-review`, `epic`, `pr`, `retro`, `setup-multica-project`,
`to-spec`, `to-tickets`, `wayfinder`).
The legacy `epic` name is undeclared; sync deletes it.
`integration-parent` is the declared factory-local skill.

Statuses, agents, workflow handoffs, skills and projects provision from an agent seat.
Owner/admin-reserved workspace operations are the human's.
They answer every agent runtime with `You do not have permission to access this resource` (exit 3).
Examples are `property create`, `property update`, adding a missing workspace MCP library entry and
`agent mcp add` or `agent mcp enable`.
A missing library entry refuses before any write and names the human lane.
The `just mcp-assign` recipe converges workspace MCP assignments.
A plan that contains an owner/admin property operation is written as a `## Human request` block for
the human to run under their own credentials.
A seat never retries it.

Runtime binding is by provider, never a hardcoded runtime or workspace ID.
`pi` is the oldest online runtime, used for sandboxed actors.
`provider: dsh` is the host runtime with computer-use, used for `general` (the chat seat), `host` and
`rollout`.
All three dsh actors carry the shared brief's `## Host boundary`.
