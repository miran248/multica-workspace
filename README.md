# multica-workspace

An anonymous, stateless catalog of [Multica](https://multica.ai) agents, skills, labels,
workflows and one scheduled sync. The repository holds no workspace ID, owner ID, runtime ID,
email or consumer repository URL: every run resolves those from the live platform.

The same catalog applies to any number of workspaces, on any Multica account that runs its
platform floor: Multica 0.13.0 or newer. The floor is declared once in the catalog and refused at
the resolver before any plan or write — `--dry-run` included — against the syncing CLI and
every bound runtime's `metadata.cli_version`, naming the failing side, its role and its version.
A workspace never writes back to Git, so the catalog stays a delivery input rather than a
workspace record.

Documentation: [docs/README.md](docs/README.md) is the index; [GLOSSARY.md](GLOSSARY.md) holds
the vocabulary, [docs/adr/](docs/adr/) the decisions, [docs/specs/](docs/specs/) the accepted
specs, [docs/factory.md](docs/factory.md) the Factory workflow guide, and
[docs/apply.md](docs/apply.md) the application guide.

## The Factory workflow

The workflow turns an epic into merged code. A stage-1 spec child is approved by merging its
PR, then agent and human lanes deliver, each with its own review column and send-back.
`blocked` is triage for any column, and `done`/`cancelled` are terminal. The status graph,
the modes, the edge cases and the live acceptance checklist are in
[docs/factory.md](docs/factory.md).

## Apply it to a workspace

Run this from the workspace's own runtime — the command uses that runtime's `multica`
credentials.

```sh
git clone <this repository> multica-workspace
cd multica-workspace
just setup
just validate && just test
just sync        # reconcile this workspace with the catalog, read back
just schedule    # optional: install the daily sync
```

`just sync` needs a GitHub `origin`; the origin URL is what the scheduled sync's prompt tells
the next run to check out. Everything else is resolved live:

| Fact | Source |
| --- | --- |
| workspace id, name, slug | `multica workspace get` |
| approval owner, report recipient | `multica workspace member list` (role `owner`, `user_id`) |
| agent runtimes | `multica runtime list` (exactly one online runtime of each role's provider: `agents.<role>.provider`, else `defaults.required_provider`) |
| timezone | the catalog (`UTC`); `just schedule` passes it to the trigger |

The runtime selector names no provider: `agents.<role>.provider` and `defaults.required_provider`
accept `pi`, `dsh` and `codex` from one schema enum. A role without a pin binds the single online
runtime of the default provider; a role that pins one binds the single online runtime of its own
family, so the workspace needs one online runtime per provider the catalog binds. Zero online
runtimes for a bound provider, or two, refuses the run before any write — a second online runtime
is a misconfiguration to stop, not a choice to make.

`just sync --dry-run` prints the plan and writes nothing. `--keep-unmanaged` skips retirement
for one run. `--app-url URL` (or `MULTICA_APP_URL`) points the rendered issue-link base at a
self-hosted app; it defaults to `https://multica.ai` and must be an https origin with no path.

## What a sync does

1. Resolves the live binding and refuses on any ambiguity: no owner, not exactly one online
   runtime of each bound provider, no `origin`, uncommitted source.
2. Plans by name against live state. A matching name is updated in place, an archived agent
   with a declared name is restored, an absent object is created.
3. Retires what the catalog no longer declares, unless a guard blocks it: an agent that owns
   open issues, a label in use, a project-bound workflow, an autopilot without an explicit
   retire event.
4. Writes the plan, reads every object back, and records a journal under `.local/config-sync/`
   (override with `CONFIG_SYNC_STATE`). A lock stops concurrent runs of the same workspace.
   A retry re-plans from live state, so a create whose response was lost is found by name and
   never duplicated; only a moved source during a partial run is refused.
5. Leaves Git untouched. Identity is name-based, so no live ID ever enters the catalog.

The `config-sync` autopilot is refreshed by title but never created, deleted, paused or
rescheduled by a sync. `just schedule` is the operator command that creates it when missing
and ensures exactly one enabled schedule trigger.

## Layout

| Path | Contents |
| --- | --- |
| `shared/instructions.md` | rules shared by every role |
| `roles/` | five seats, each one job |
| `skills/` | the fifteen bound methods; each attaches to exactly one role |
| `templates/default.json` | the only deployable catalog: agents, labels, defaults, skills, autopilots and workflows |
| `templates/autopilots/` | the `config-sync` control and its prompt |
| `templates/workflows/` | the `Factory` project workflow |
| `templates/repo/` | the four-file deploy chain reference: two workflows and two release-please files, copied by hand and inert to the catalog |
| `schemas/` | JSON Schema contracts for the catalog, binding, skills and ledger |
| `migrations/` | optional ledger for renames and authorized retirements |
| `scripts/` | resolver, live binding, plan/apply, lock and journal |
| `tests/` | offline suite; the platform is a stateful test double |
| `GLOSSARY.md` | the catalog's vocabulary |
| `docs/` | documentation index, ADRs, accepted specs, the Factory usage guide and the apply guide |
| `.github/workflows/` | CI: the offline suite on every push and pull request |

`just validate` resolves the whole catalog against a placeholder binding — no workspace,
credentials or network needed. `just test` runs the suite.

## Brevity caps

Every contract is capped; a finding or packet over its cap is a blocking review finding.

| Cap | Applies to | Checked by |
| --- | --- | --- |
| 340 words | `shared/instructions.md` | `tests/brevity.test.js` |
| 130 words | each `roles/<role>.md` | `tests/brevity.test.js` |
| 100 characters | a template description | `tests/brevity.test.js` |
| 1 KB | a single finding | review, per the shared `## Handoffs` |
| 800 bytes | a human-facing decision packet | review, per the shared `## Handoffs` |

The review comment itself carries no line or byte cap: its `## What` / `## Evidence` /
`## Next` shape and its one-line findings stay, and the evidence is written for the finding.

## Skills and provenance

`skills/manifest.json` records the upstream pin (`mattpocock/skills@4ae2317`, MIT) and each
skill's status: `identical`, `fork`, `rewrite` or `own`. A status is an auditable record, not
an enforced byte identity; Git is the pin, and each skill directory is its file set. See
[NOTICE](NOTICE) for attribution.

## Changing the catalog

- Shared behavior belongs in `shared/instructions.md`, role behavior in `roles/`, bindings
  and metadata in `templates/default.json`. A skill edit ships its bytes in the same commit.
- Every skill attaches to exactly one role. Moving a skill between roles is a catalog edit;
  there is no second role field to drift.
- Renames and explicit retirements go in `migrations/changelog.jsonl`; they cannot be inferred
  from names. Events can be scoped to a workspace slug, which an autopilot event must be.
- Run `just validate && just test`, then open a PR. A merge reaches every workspace's next
  scheduled sync; runtime access and verification stay local.

CI runs `npm run validate` and `npm test` on every push and pull request.

## License

MIT — see [LICENSE](LICENSE) and [NOTICE](NOTICE).
