# Factory definitions

The one-ticket change factory, as provisioned by `factory/sync.js`. See the design summary in
this directory's briefs. Nothing here names a private caller repository: the sync takes extra
project names on the command line (`--project <name>`) when a project other than the default
should use the workflow.

## Layout

- `config.json` — the declared workflow, columns, actors (with their model and `thinking_level`), skills and sweep.
- `columns/*.md` — each column's instructions (the run's scope in that column). `{{status:<key>}}`
  tokens name the allowed destination columns for `route_by_instructions` steps.
- `agents/_shared.md` + `agents/*.md` — the agent-level instructions (shared contract + role).
- `skills/change/SKILL.md` — the `change` skill assigned to `general` and `triage`.
- `skills/review/SKILL.md` — the factory's two-axis review skill assigned to `review`.
- `sweep.md` — the scheduled liveness sweep prompt.
- `sync.js` — idempotent provisioner, pure Node stdlib + the `multica` CLI.

## Usage

```sh
node factory/sync.js            # plan only (dry run, writes nothing)
node factory/sync.js --apply    # create/update statuses, agents, skill, workflow, projects, sweep
node factory/sync.js --apply --project <name>   # also switch that project to the workflow
```

The script resolves live state first (workspace user, runtimes, agents, statuses, workflow,
projects, autopilot) and compares it with the declarations; a converged run writes nothing.

Each actor resolves a model and a `thinking_level`: `defaults.models` names each provider's model
id (Pi's `deepseek/deepseek-flash`, Dsh's `deepseek-official/deepseek-flash`), `defaults.thinking_level`
is the fallback effort (`high`), and an actor may pin `model` or `thinking_level` beside its
provider. Sync compares both on create and update. The model id and the level travel together: an
id a runtime does not list silently drops the pinned level, so sync refuses an effort outside the
model family's set offline (DeepSeek-family models expose `low`, `high` and `max`) instead of
discovering it at run time. Skills are declared once for the whole factory: borrowed catalogue
skills (`../skills/<name>/SKILL.md`) keep their frontmatter description, factory-local skills
live under `skills/<name>/`, and each actor's skill set is converged to the skills that name it
(`agent skills set`), so a removed binding does not linger. The old-contract catalogue skills
(`code-review`, `pr`, `to-spec`, `to-tickets`, `epic`) stay unbound until they are adapted or
retired with the old factory.
Statuses, agents, workflow handoffs, skills and projects provision from an agent seat. Owner/admin-
reserved workspace operations — measured on `property create` and `property update`, answered to
every agent runtime with `You do not have permission to access this resource` (exit 3)
([ADR-0053](../docs/adr/0053-owner-admin-operations-are-the-human-lane.md)) — are the human's:
a plan that contains one is written as a `## Human request` block for the human to run under
their own credentials, never retried by a seat. Runtime binding is by provider — `pi` (the oldest
online runtime) for sandboxed actors, and a per-agent `provider: dsh` override for the `host` seat,
the one host-access actor — never a hardcoded runtime or workspace ID.
