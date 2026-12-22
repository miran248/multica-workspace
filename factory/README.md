# Factory definitions

The one-ticket change factory, as provisioned by `factory/sync.js`. See the design summary in
this directory's briefs. Nothing here names a private caller repository: the sync takes project
names on the command line (`--project <name>`) when a project should use the workflow. No project
is bound implicitly, and every named project is preflighted before any write.

## Layout

- `config.json` — the declared workflow, columns, actors (with their model and `thinking_level`), workspace MCP servers, skills and autopilots.
- `columns/*.md` — each column's instructions (the run's scope in that column). Routes name
  outcome tokens passed to `just route <ticket> <outcome>`; the route table in `flow.js` reads the
  live fields block and applies field-to-route substitution for `route_by_instructions` steps.
- `agents/_shared.md` + `agents/*.md` — the agent-level instructions (the shared contract
  including the canonical `## Vocabulary` table, and the actor's own brief).
- `skills/change/SKILL.md` — factory-local skill bound to `general`.
- `skills/idea/SKILL.md` — factory-local skill bound to `general`.
- `skills/review/SKILL.md` — factory-local skill bound to `general` and `review`, with the
  exact-head check-evidence and guardrail-finding method.
- `skills/epic/SKILL.md` — factory-local skill bound to `general` `triage` `spec` `plan` `implement`
  `review` `verify` `merge` and `rollout`: the integration-parent method under the normal flow,
  with no new column or actor.
- `sweep.md` — the scheduled liveness sweep prompt; it runs `just wake <ticket>` for every
  in-flight ticket to converge factory-owned wakeups, `{{agent_columns}}` renders the declared
  agent-handled columns, and `{{idling_columns}}` and `{{terminal_columns}}` render the derived
  idling and terminal columns in declaration order.
- `sync.md` — the scheduled factory sync prompt: syncs from the newest release tag only, never from `main`; its enabled/disabled status is owned in the workspace.
- `sync.js` — idempotent, autonomous provisioner, pure Node stdlib + the `multica` CLI.
- `mcp-assign.js` — human-lane workspace MCP assignment recipe (pure Node stdlib + the `multica`
  CLI): discovers workspaces, resolves declared `mcp_servers` by name and idempotently converges
  per-actor assignments.
- `mcp.js` — shared workspace MCP assignment entry matching used by `sync.js` and `mcp-assign.js`.
- `flow.js` — deterministic factory operations: the pure `computeDestination(status, outcome,
  fields)` route table with field-to-route substitution (`implement: human` → `human_implement`,
  `merge: human` → `human_merge`, `verify` when `risk: high`, `deploy: yes` or `verify: yes`,
  `rollout` after `merge` or `already-merged` when `deploy: yes`) behind `just route <ticket>
  <outcome>`, which moves with `multica issue status` and reconciles wakeups. It reads live child
  links and refuses an integration parent advancing to review/merge while any child is open; a
  child ticket's merge closes the child at `done` there rather than substituting rollout. The
  route refuses a missing, incomplete or ambiguous `## Fields` block and any missing required
  field (an absent `merge` defaults to `agent`), reads return blocks fence-aware with a
  status-scoped return token
  (`host-returned`, `reply-returned`, `unblocked`, `human-request-returned`), and validates the
  return column and reapplies field substitution. The validated `just field <ticket> set <key>
  <value> --reason <text>` writer updates the live fields block with an escaped one-line reason;
  the pure `desiredWakeups` table behind the wakeup reconciler `just wake <ticket>` creates
  missing factory-owned rules, updates drifted ones (removing expiry drift, respecting
  circuit-breaker pauses and re-arming drifted watcher pauses), deletes duplicates and stale
  rules, reads back, and is a no-op on a second run; only the reconciler's known rule names are
  factory-owned. The failure guard is the `guard` row (`just guard <ticket-id>` stays its alias).
  Every generated instruction starts with a `[factory-wakeup:<name> authority=wakeup|column]`
  header; the persistent PR and relation watchers, the status-agnostic stale-safe conflict and
  closure routes, and the non-GitHub conflict fallback are canonical in
  [`agents/_shared.md`](agents/_shared.md), with the operational fallback in `sweep.md`.
- `ops.js` — the canonical retry comment operation behind `just retry`, mentioning the current
  agent assignee, defaulting to marker `[factory-guard:<status key>]` and message
  `Retry this column's step after the failed run.`, with optional `--marker`, `--message` and
  `--parent <comment-id>` (reply under that comment thread), and refusing a non-agent assignee;
  `guard` delegates to the guard row of the wakeup reconciler. It stays inside Multica CLI 0.17.0's
  workdir-only file rule: `retry` writes its comment body to a unique temporary file under the
  current working directory that is removed afterward.

## Active tickets and plan fields

The canonical rules — active tickets, idling statuses derived by declaration, live plan fields,
human gates, field-to-route substitution, guardrails and exact-head check evidence, the factory
guard, persistent PR and relation watchers and stopping and waiting — live once in
[`factory/agents/_shared.md`](agents/_shared.md); column and actor briefs point at the shared
brief's persistent PR and relation watcher rule, and `sweep.md` owns the operational fallback.
Briefs
name outcome tokens and use `just route`/`just field`/`just wake` instead of typing status keys or
raw wakeup commands; `flow.js` owns the route table and wakeup reconciler, and the shared brief's
run-authority table says whether a generated wakeup replaces or re-runs the column brief.

## Guardrails and check evidence

The shared brief's guardrails and check evidence rule lives once in
[`agents/_shared.md`](agents/_shared.md) and defines `guardrail`; it puts deterministic mechanisms
before prompting and requires exact-head check evidence before merge. The step briefs and the
`review` skill point at that one rule, and `tests/consistency.test.js` enforces that the canonical
definition stays single-homed.

## Integration parents

An integration parent is an optional, thin epic handled by the normal Change flow with no new
column or actor and no second flow. The canonical contract lives once in
[`agents/_shared.md`](agents/_shared.md); the method lives once in the factory-local `epic` skill
for the normal-flow actors that can own a parent. Column and actor briefs point at both rather
than restating them.

The live `merge` field defaults to `agent`: with `merge: agent` the `merge` actor lands a verified
change autonomously; only `merge: human`, set with `just field <ticket> set merge human --reason
<text>`, routes a merge outcome to `human_merge`. Verification is the trust gate for autonomous merging and
is decoupled from human approval: `verify` defaults to `yes` for any ticket with executable
behaviour (docs/config-only tickets may opt out with a stated reason), and `risk: high` deepens
verification rather than routing to the human gate.

## Commit, PR title and ticket closure

The commit and PR title convention and the ticket-closure and PR-automation rules live once in
[`agents/_shared.md`](agents/_shared.md); the briefs and columns point at them. This column set
implements those rules: `implement` titles the PR under the convention, `review` checks it under
Standards, `merge` preflights it and accepts an open or draft PR or an already-merged linked PR at the
approved head under the shared brief's already-merged check and readback, capture and `triage`
keep PR auto-complete off, the shared brief's ticket-closure and PR-automation rule continues the
ticket on a direct human merge, `human_merge` may merge the PR directly, and only the declared
ticket-closure actors move a ticket to `done`. For `deploy: yes`,
`rollout` verifies that the release tag, image or deploy artifact for the merged commit exists
and that production serves it; a missing release is a rollout failure routed to `human_triage`
for fix-forward.

Release automation stays with release-please: open the PR with a Conventional Commit title and
let release-please create and merge the version PR; `Factory sync` applies only the new release
tag to workspaces.

## Human-decision flow: `human_reply` now, platform question cards later

The factory's human-decision flow is the shared brief's waiting rule: a step that pauses for a
human answer writes the `## Waiting` block with the pending item and `return: <column key>` in the
ticket body and routes the ticket to `human_reply`, a member-handled idling column. Platform agent
question cards posted with `multica issue question ask` (the platform daemon's `### Asking for a
decision` guidance in Multica 0.17.0) are scoped out of the factory briefs for now; the shared
brief's waiting rule is the one rule that says so, and the column and actor briefs point at it.
Switching the factory to platform-native question cards is a human decision for later.

| Aspect | Factory `human_reply` flow | Platform question card flow |
| --- | --- | --- |
| Waiting state and status handling | The ticket is routed to `human_reply`; the status change reassigns it to that column's member handler and leaves it waiting on the board as a member-handled idling column, with the pending item recorded in the ticket body's `## Waiting` block. The agent ends its turn after routing. | The question card is the run's reply in the issue thread; the ticket's status, column and assignee stay unchanged, so nothing on the board marks it as waiting beyond the open question card. The agent ends its turn after posting the question card. |
| Notification | Entering `human_reply` produces the normal status-change and reassignment inbox notifications; the pending item is readable in the ticket body. | The question card is the run's thread reply under the same parent the reply would use and is the open waiting marker; there is no status or assignment change to notify. |
| Answer delivery and wakeup | The human replies by comment or moves the ticket directly; that activity activates the idling ticket, and the woken actor records the decision in the ticket body and routes it back to `return:`. The reply is free-form prose the actor must interpret. | The person answers the question card by picking options or writing an answer and submits once (first answer wins); the answer arrives as a reply under the question and starts the next run automatically, naming each question title and chosen option id/label or `Other`. A plain reply under the question is discussion only; only someone who may start the agent can answer, and a deleted answer reopens the question. Questions and answers cannot be edited. |
| Routing | `return: <column key>` in the `## Waiting` block tells the woken actor where to route the ticket after recording the decision; routing to `human_reply` is the agent's move and the human may move it back directly. | No status change or route is written while waiting; the next run starts from the answer in the ticket's current column, so no `return:` key is needed. The platform guidance lets a question card replace a `blocked` route when the missing piece is the decision. |
| Sandbox CLI prerequisite | Uses status, comment and body-edit commands already in the pinned Multica CLI 0.16.0. | Needs `multica issue question ask`, which the pinned sandbox image's Multica CLI 0.16.0 does not have (`multica issue` has no `question` subcommand), while the 0.17.0 daemon already injects `### Asking for a decision` guidance. |

What a later switch to platform-native question cards would require:

- A human decision to switch; this repository keeps the `human_reply` flow until then.
- Bumping the sandbox image's Multica CLI pin from 0.16.0 to a release that ships `multica issue
  question ask` (0.17.0 or newer) and verifying the command in every runtime factory actors use,
  so the installed CLI matches the daemon-injected `### Asking for a decision` guidance.
- Replacing the shared brief's waiting rule and its column and actor pointers with the platform
  question card procedure: `multica issue question ask` under the same parent reply, one question
  card per decision with concrete options, ending the turn after it succeeds and leaving status
  unchanged; the spec recap/`go` and plan split questions would need explicit option shapes.
- Deciding the fate of the `human_reply` column and its member handler in `factory/config.json`,
  `factory/sync.js` and the tests — remove it if every human pause becomes a question card, or
  keep it for free-form waits — and accounting for the unchanged status while a question card is
  open in the sweep, failure guard and idling-status rules.
- Updating `README.md`, `AGENTS.md`, this file and the consistency tests to state the new flow as
  current.

## Where a rule lives

- `agents/_shared.md` — the universal run contract (active-ticket adaptation, idling status by
  declaration, live field revision, overridable gates, field-to-route substitution, the commit
  and PR title convention, ticket closure and PR automation, stopping and waiting including the
  human-decision flow, the host boundary and `general`'s chat edit/comment authority) and the
  `## Vocabulary` table; loaded by every actor on every run.
- `agents/<actor>.md` — who the actor is, its permanent boundaries and its always-on method;
  provisioned as part of the actor's instructions and loaded on every run of that actor.
- `columns/<key>.md` — the step's procedure, outputs and routes; the workflow injects it when a
  ticket sits in that column. Its routes name outcome tokens for `just route`.
- `skills/` (catalogue) and `factory/skills/` (factory-local) — explicit, invocable methods:
  shared across actors and bound to `general` so they can be invoked in chat before a ticket
  exists; loaded on demand (progressive disclosure). A column or actor brief names the skill it
  must use instead of restating the method.
- One rule has one home: a universal rule lives in `_shared.md` (including the host boundary), a
  step's route lives in its column, an actor's identity and boundaries live in its brief, and a
  method lives in its skill. Never restate a rule in a second brief; point at it instead.
- Every agent-handled column has its own actor (`columns[].actor`); the human columns
  (`human_triage`, `human_implement`, `human_merge`, `human_reply`) are member-handled and the
  system positions carry no handler. `tests/config.test.js` enforces one actor per agent column.
  Read-only specialists (`research`, `scout`, `security`, `docs`, `quality`) have no column: they
  report findings and never edit files or move the ticket. The `debug` specialist also has no
  column and never moves the ticket; it works read-only unless the invoking brief explicitly asks
  for a fix in the working tree. The `quality` specialist checks each touched surface against its
  quality bar — a named comparable reference or measurable threshold — and says explicitly when no
  meaningful bar exists; `review` invokes every catalog specialist whose description matches a
  domain the diff touches, including `quality` alongside `docs` and `security`, and waits for
  their reports before deciding.

The target repository's `AGENTS.md` is the current truth for the project a ticket changes: its
rules, structure, operations and `## Vocabulary`. The change's PR keeps it current (`implement`,
`domain-modeling`, `review`); the factory's own `## Vocabulary` in `_shared.md` governs factory
terms only and is never the target project's domain language.

Repository hygiene is also universal and lives only in `agents/_shared.md`. On the first
interaction with a target repository, an actor applies CodeGraph's hygiene in that change; the
Change factory contract for repository knowledge applies in any change touching the repository,
not only the first interaction. Under that contract, live knowledge — including `GLOSSARY.md`,
stale `docs/` trees, indexes and duplicated docs — is folded into `AGENTS.md` (rules, structure,
operations, `## Vocabulary`) and `README.md`; the latest point-in-time record conclusions are
inlined into `AGENTS.md` as current rules and the record files and other obsolete constructs are
deleted rather than kept as linked archives (git history preserves them, and a conclusion that
once held true must not be silently trusted, so re-derive or test any uncertain conclusion
instead). Cleanup stays bounded to the repository's knowledge surface and its links, and no
per-repository tickets are created to retrofit it. The only linked knowledge exceptions for a
target repository are a migration runbook and release notes. Respect the target repository's own
documentation contract by default; applying the Change factory contract is opt-in. The choice can
be made or changed by the ticket's Request or Decisions, or by any human decision at any time while
the ticket is active — in chat, on the ticket or by a direct body edit — with no separate
permission step. Respecting the repository's own documentation contract remains the explicit escape
hatch a ticket can request.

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
just wake <ticket-id>                           # converge factory-owned wakeups from live ticket state
just guard <ticket-id>                          # alias for the guard row of the wakeup reconciler
just retry <ticket-id>                          # post the canonical [factory-guard:<status key>] retry comment
# or: node factory/flow.js route|field|wake|guard ...
#     node factory/ops.js retry <ticket-id> [--marker <marker>] [--message <text>] [--parent <comment-id>]
# retry defaults to marker [factory-guard:<ticket status key>] and message
# "Retry this column's step after the failed run."; --marker and --message override them and
# --parent replies under that comment thread.
```

The script resolves live state first (workspace user, runtimes, agents, statuses, workflow,
projects, autopilots, workspace MCP library and each actor's MCP assignments) and compares it with
the declarations; a converged run writes nothing. It
is autonomous: each declared autopilot (`Factory sweep` hourly, `Factory sync` daily) converges
its prompt, agent, mode and its one schedule trigger (updating or deleting a duplicate instead of
adding a second), while its enabled/disabled status stays owned in the workspace, and each
actor's skill set converges; workspace skills converge to the declared catalogue, so undeclared
skills are deleted; Change columns are removed from the workspace `Default` workflow while its
acceptance of every status stays unchanged; it creates new agents workspace-invocable
(invocation permission is create-time only — `agent update --permission-mode` is owner-only and
answers every agent runtime exit 3, so sync never retries it on update), and it never needs a
human decision except the owner/admin human-lane steps: workspace properties, adding a missing
workspace MCP library entry, and assigning workspace MCP servers to actors through the
`just mcp-assign` recipe.

Workspace MCP assignment is human-lane: `agent mcp add` and `agent mcp enable` are owner-reserved
and refuse every agent seat, so `factory/sync.js` never calls them. It resolves every declared
`mcp_servers` name from the live `workspace mcp list` and refuses before any write naming the human
lane when the library lacks one. When an existing declared actor's declared assignment is missing
or disabled, it also refuses before any write and names `just mcp-assign`; newly created actors
start without MCP assignments and are listed under `humanLane` in the plan/apply output for the
same recipe. Run `just mcp-assign` before apply when an existing declared actor lacks an enabled
assignment, and again after apply for newly created actors. `factory/mcp-assign.js` (run with a
human/owner `multica` credential) hardcodes no
workspace or server ID: it selects every workspace visible to `multica workspace list` by default
or the workspace names/IDs passed as arguments, resolves each declared server by name from each
workspace's live `workspace mcp list` (failing clearly when one is missing), and idempotently
converges every actor from live `agent list` and `agent mcp list` — adding missing assignments
enabled, enabling disabled ones, leaving enabled assignments alone, reading back every write and
reporting per workspace/actor so a repeat run is a no-op. The `--retire` step is
explicit because the old factory has to survive the drill first (see [MIGRATION.md](../MIGRATION.md)
for the full runbook): it rebinds every project still on
the old workflow, archived projects included (mapping its old statuses), deletes the old workflow,
archives the retired agents, deletes the retired autopilot and the complete legacy skill and label
sets declared in `retire.skills` and `retire.labels` (including `has-loop` and the five
`wayfinder:*` labels), and is idempotent on a second run. The old `planner` agent is not archived
by `--retire`: it is outside the factory and chat runs on `general`.

Each actor also carries its concurrency cap (`max_concurrent_tasks`, 1–50): `1` where order matters
(`triage` is the single dedupe door, `merge` lands on its PR's base, `host` and `rollout`
serialise host state and the deploy sequence), and `50` — the practical uncapped value — for every independent step
(`spec`, `plan`, `implement`, `review`, `verify`, specialists and `general`). Columns declare
their workspace-catalog presentation (colour and icon) in `factory/config.json`; sync creates or
reconciles it with `issue-status update`.

Idling tickets are activated by activity under the shared brief's idling-status rule, so no human
click is needed for bookkeeping; stopping and waiting, factory-guard arming and actor-judged
non-convergence follow the shared brief. The shared brief sets no numeric step budgets: a step
escalates to `human_triage` when the same failure or finding recurs without progress, and never
retries an identical failure in a loop. The factory guard is armed at ticket capture — `general`
through the `change` skill, or a human with `just guard <ticket-id>` — before the first `triage`
run, and
`triage` ensures and reuses it through the same recipe so the ticket carries exactly one guard that
stays effective for later columns; `just retry <ticket-id>` posts the canonical
`[factory-guard:<status key>]` retry comment (optional `--marker`, `--message` and `--parent
<comment-id>` to override the marker or message or reply under that comment thread) mentioning the
current agent assignee and refuses a non-agent assignee.

Each actor resolves a model and a `thinking_level`: `defaults.models` names each provider's model
id (Pi's `deepseek/deepseek-flash`, Dsh's `deepseek-official/deepseek-flash`), `defaults.thinking_level`
is the fallback thinking level (`high`), and an actor may pin `model` or `thinking_level` beside its
provider. Sync compares both on create and update. The model id and the level travel together: an
id a runtime does not list silently drops the pinned level, so sync refuses a thinking level outside the
model family's set offline (DeepSeek-family models expose `low`, `high` and `max`) instead of
discovering it at run time. Skills are declared once for the whole factory: borrowed catalogue
skills (`../skills/<name>/SKILL.md`) keep their frontmatter description, factory-local skills
live under `skills/<name>/`, and each actor's skill set is converged to the skills that name it
(`agent skills set`), so a removed binding does not linger. The workspace skill set converges to
the declared catalogue: `--apply` deletes undeclared workspace skills, including the legacy set
(`code-review`, `pr`, `retro`, `setup-multica-project`, `to-spec`, `to-tickets`, `wayfinder`); the
legacy `epic` skill name is reclaimed and converged to the declared factory-local `epic` skill.
The factory-local `change` skill is bound only to `general`, the factory-local `idea` skill is
bound only to `general` (its method lives in `factory/skills/idea/SKILL.md`), and the
factory-local `review` skill is bound to `general` and `review`, so the review method can be
invoked in chat or in the review column. The factory-local `epic` skill is bound to `general`
`triage` `spec` `plan` `implement` `review` `verify` `merge` and `rollout`, owning the
integration-parent method with no new column or actor.
Statuses, agents, workflow handoffs, skills and projects provision from an agent seat. Owner/admin-
reserved workspace operations — measured on `property create`, `property update`, adding a missing
workspace MCP library entry and `agent mcp add`/`enable`, answered to every agent runtime with
`You do not have permission to access this resource` (exit 3) — are the human's: a missing library
entry refuses before any write and names the human lane, the `just mcp-assign` recipe converges
workspace MCP assignments, and a plan that contains an owner/admin property operation is written
as a `## Human request` block for the human to run under their own credentials, never retried by
a seat. Runtime binding is by provider — `pi` (the oldest
online runtime) for sandboxed actors, and `provider: dsh`, the host runtime with computer-use, for
`general` (the chat seat), `host` and `rollout` — never a hardcoded runtime or workspace ID. All
three dsh actors carry the shared brief's `## Host boundary`.
