# multica-workspace

The one-ticket Change factory for Multica: workflow columns, agent briefs, skills, scheduled
prompts and an idempotent provisioner. The repository holds no workspace ID, owner ID, runtime ID,
email or consumer repository URL: every run resolves those from the live platform, so the same
declaration applies to any workspace on any Multica account.

## Layout

- `factory/` — the Change factory declaration:
  - `config.json` — workflow columns, actors (model and `thinking_level`), skills and autopilots.
  - `columns/*.md` — each column's instructions; `{{status:<key>}}` tokens name its allowed
    destination columns.
  - `agents/_shared.md` + `agents/*.md` — the agent-level shared contract and each actor's brief.
  - `skills/change/`, `skills/review/` — factory-local skills.
  - `sweep.md`, `sync.md` — the scheduled liveness sweep and factory sync prompts.
  - `sync.js` — idempotent, autonomous provisioner (pure Node stdlib + the `multica` CLI).
  - `README.md` — the factory's behaviour, usage and boundaries.
- `skills/` — the catalogue skills the factory binds; `skills/manifest.json` and `NOTICE` record
  their provenance.
- `tests/factory-sync.test.js` — offline plan, apply, convergence and `--retire` tests against a
  fake `multica`.
- `CHANGELOG.md`, `version.txt`, `release-please-config.json`, `.release-please-manifest.json`,
  `.github/workflows/release-please.yaml` — release automation.
- `LICENSE`, `NOTICE`.

The legacy epic Factory catalogue (roles, routes, project scripts and `just` recipes) was retired
with the Change factory; its history remains in Git.

## Usage

Run this from the workspace's own runtime — it uses that runtime's `multica` credentials.

```sh
node factory/sync.js                            # plan only (dry run, writes nothing)
node factory/sync.js --apply                    # converge statuses, agents, skills, workflow, projects, autopilots
node factory/sync.js --apply --project <name>   # also switch that project to the Change workflow
node factory/sync.js --apply --retire           # retire the legacy Factory workflow, agents, autopilot and labels
npm test                                        # offline factory-sync tests
```

Requirements: Node.js as pinned by `.tool-versions`, an authenticated `multica` CLI on `PATH`, and
Git/GitHub CLI for releases. The repository runs no CI; `npm test` is the check.
