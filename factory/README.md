# Factory definitions

The one-ticket change factory, as provisioned by `factory/sync.js`. See the design summary in
this directory's briefs. Nothing here names a private caller repository: the sync takes project
names on the command line (`--project <name>`) when a project should use the workflow. No project
is bound implicitly, and every named project is preflighted before any write.

## Layout

- `config.json` — the declared workflow, columns, actors (with their model and `thinking_level`), workspace MCP servers, skills and autopilots.
- `columns/*.md` — each column's instructions (the run's scope in that column). `{{status:<key>}}`
  tokens name the allowed destination columns for `route_by_instructions` steps.
- `agents/_shared.md` + `agents/*.md` — the agent-level instructions (the shared contract
  including the canonical `## Vocabulary` table, and the actor's own brief).
- `skills/change/SKILL.md` — factory-local skill bound to `general`.
- `skills/review/SKILL.md` — factory-local skill bound to `general` and `review`.
- `sweep.md` — the scheduled liveness sweep prompt; `{{agent_columns}}` renders the declared agent-handled columns.
- `sync.md` — the scheduled factory sync prompt: syncs from the newest release tag only, never from `main`; its enabled/disabled status is owned in the workspace.
- `sync.js` — idempotent, autonomous provisioner, pure Node stdlib + the `multica` CLI.
- `mcp-assign.js` — human-lane workspace MCP assignment recipe (pure Node stdlib + the `multica`
  CLI): discovers workspaces, resolves declared `mcp_servers` by name and idempotently converges
  per-actor assignments.
- `mcp.js` — shared workspace MCP assignment entry matching used by `sync.js` and `mcp-assign.js`.

## Active tickets and plan fields

While a ticket is active, its actors may change whatever the change needs — `## Request`,
`## Decisions`, `## Plan`, non-goals, the fields block, the repository and the PR — without asking
a human first; human permission is reserved for the human lane. An **idling status** is a column
where a ticket waits for a human or an external trigger rather than an agent's next step:
`backlog`, `todo`, `blocked`, `human_triage`, `human_implement` and `human_merge` (`done` and
`cancelled` are terminal, not idling). Any activity of any kind on the ticket — a ticket
comment, a human decision in chat, a PR discussion or update, a direct body edit, or a wakeup
event such as a child closing, a dependency finishing, access being granted or missing input
being supplied — makes a ticket idling in any column an active ticket: the actor woken by that
activity records the decision in place in the ticket body (`## Request`, `## Decisions`,
`## Plan`, non-goals, fields, as applicable) and routes the ticket to the next step its brief
names, carrying out the decided step, not leaving it parked for a second move. A human decision
can enter at capture in `## Request`, and any later activity while the ticket is active alters
it. The fields block is live state, not a lock: any column may revise it in place with a
one-line reason (raising or lowering `risk`, or changing `lane`, `verify`, `deploy`, `implement`
or `merge_mode`), triage's values are starting defaults, and a human override is applied in
place instead of left for a human edit. The human gates (`human_implement` when `implement:
human`, `human_merge` when `risk: high`) remain the default routes, not locks; activity on an
idling gate ticket is not parked: activity that implies another step (such as back to
`implement`) routes there, and an answer that leaves the pending decision with the human is
recorded in the body and routed back to that human column. In chat, `general` may edit or
comment on any active ticket directly — refining the body and fields and posting findings — and
records a human's chat decision on any active ticket directly, without going through its column
actor, routing an idling ticket to the next step the decision implies while leaving a human
gate's approval move to the human; it never implements in chat, while column ownership governs
routing and moving only and capturing a new ticket still leaves its fields to `triage`.

## Where a rule lives

- `agents/_shared.md` — the universal run contract (including active-ticket adaptation,
  idling-status activation, live field revision, overridable gates and `general`'s chat
  edit/comment authority) and the `## Vocabulary` table; loaded by every actor on every run.
- `agents/<actor>.md` — who the actor is, its permanent boundaries and its always-on method;
  provisioned as part of the actor's instructions and loaded on every run of that actor.
- `columns/<key>.md` — the step's procedure, outputs and routes; the workflow injects it when a
  ticket sits in that column. Its `{{status:<key>}}` tokens name the allowed destination columns.
- `skills/` (catalogue) and `factory/skills/` (factory-local) — explicit, invocable methods:
  shared across actors and bound to `general` so they can be invoked in chat before a ticket
  exists; loaded on demand (progressive disclosure). A column or actor brief names the skill it
  must use instead of restating the method.
- One rule has one home: a universal rule lives in `_shared.md` (including the host boundary), a
  step's route lives in its column, an actor's identity and boundaries live in its brief, and a
  method lives in its skill. Never restate a rule in a second brief; point at it instead.
- Every agent-handled column has its own actor (`columns[].actor`); the human columns
  (`human_triage`, `human_implement`, `human_merge`) are member-handled and the five system
  positions (`backlog`, `todo`, `blocked`, `done`, `cancelled`) carry no handler.
  `tests/config.test.js` enforces one actor per agent column.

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
(`triage` is the single dedupe door, `merge` lands on a shared main, `host` and `rollout`
serialise host state and the deploy sequence), and `50` — the practical uncapped value — for every independent step
(`spec`, `plan`, `implement`, `review`, `verify`, specialists and `general`). Columns declare
their workspace-catalog presentation (colour and icon) in `factory/config.json`; sync creates or
reconciles it with `issue-status update`.

Idling tickets are activated by activity under the shared brief's idling-status rule, so no human
click is needed for bookkeeping: a `blocked` ticket records `## Blocked` with `return:` and the
activity that clears its blocker activates it to route there; a human comment answering a
`## Human request` is recorded as `## Human evidence` and routed to `return:` by the woken
actor; `triage` arms a one-shot `[factory-guard]` failure wakeup on every ticket so a failed run
retries its column once before escalating; and `merge` waits on checks, retries a transient API
rejection once, and only escalates a policy rejection it cannot fix.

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
the declared catalogue: `--apply` deletes undeclared workspace skills, including the complete
legacy set (`code-review`, `epic`, `pr`, `retro`, `setup-multica-project`, `to-spec`, `to-tickets`,
`wayfinder`). The factory-local `change` skill is bound only to `general`, and the factory-local
`review` skill is bound to `general` and `review`, so the review method can be invoked in chat or
in the review column.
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
three dsh actors carry the shared contract's host boundary: no secrets or account credentials,
no owner/admin-retried operations, no push to `main`.
