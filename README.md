# multica-workspace

The one-ticket Change factory for Multica: workflow columns, agent briefs, skills, scheduled
prompts and an idempotent provisioner. The repository holds no workspace ID, owner ID, runtime ID,
email or consumer repository URL: every run resolves those from the live platform, so the same
declaration applies to any workspace on any Multica account.

## The Change workflow

A ticket enters through chat or intake, is triaged once, then follows the lane its fields select.
The column briefs are authoritative; this diagram is the shape they implement.

```mermaid
flowchart TD
  chat["chat (general)"] -->|"change skill creates ticket"| triage
  triage -->|"design lane"| spec
  triage -->|"fast lane, implement: agent"| implement
  triage -->|"lane fast, implement: human"| human_implement
  triage -->|"uncertain"| human_triage
  triage -->|"duplicate"| cancelled
  triage -->|"not a change"| done

  spec -->|"go: plan needed"| plan
  spec -->|"go: trivial implementation"| implement
  spec -->|"go: no implementation"| done
  plan -->|"implement: agent"| implement
  plan -->|"implement: human"| human_implement

  implement -->|"checks green"| review
  review -->|"findings (max 3 rounds)"| implement
  review -->|"risk: high, deploy: yes or verify: yes"| verify
  review -->|"otherwise"| merge
  verify -->|"fail"| implement
  verify -->|"pass, risk: low"| merge
  verify -->|"pass, risk: high"| human_merge
  human_implement -->|"human moves"| review
  human_merge -->|"human approves"| merge

  merge -->|"merged, deploy: no"| done
  merge -->|"merged, deploy: yes"| rollout
  merge -->|"base moved or conflict"| implement
  rollout -->|"deployed"| done
  rollout -->|"failed, after rollback"| human_triage

  host -->|"returns to return: column"| implement
  host --> human_triage
  human_triage -->|"human decision recorded"| implement
  blocked -->|"blocker clears"| triage

  implement -.->|"out-of-sandbox act"| host
  implement -.->|"human-only step"| human_triage
  implement -.->|"parked: ## Blocked"| blocked
  spec -.->|"human decision needed"| human_triage
  spec -.->|"out-of-sandbox act"| host
  plan -.->|"out-of-sandbox act"| host
  review -.->|"out-of-sandbox act"| host
  verify -.->|"out-of-sandbox act"| host
  merge -.->|"policy rejection"| human_triage
```

- `human_triage` is the escalation column: a human comments the decision and the woken actor
  records it in place and routes the ticket to the next step its brief names, or the human moves
  the ticket directly.
- `human_implement` and `human_merge` are human gates: the human's move is the approval itself;
  they are the default routes for `implement: human` and `risk: high`, not locks. Activity on an
  idling gate ticket is not parked: activity that implies another step (such as back to
  `implement`) routes there, and an answer that leaves the pending decision with the human is
  recorded in the body and routed back to that human column.
- While a ticket is active, its actors may change whatever the change needs — `## Request`,
  `## Decisions`, `## Plan`, non-goals, the fields block, the repository and the PR — without
  asking a human first; human permission is reserved for the human lane. An **idling status** is
  a column where a ticket waits for a human or an external trigger rather than an agent's next
  step: `backlog`, `todo`, `blocked`, `human_triage`, `human_implement` and `human_merge` (`done`
  and `cancelled` are terminal, not idling). Any activity of any kind on the ticket — a ticket
  comment, a human decision in chat, a PR discussion or update, a direct body edit, or a wakeup
  event such as a child closing, a dependency finishing, access being granted or missing input
  being supplied — makes a ticket idling in any column an active ticket: the actor woken by that
  activity records the decision in place in the ticket body (`## Request`, `## Decisions`,
  `## Plan`, non-goals, fields, as applicable) and routes the ticket to the next step its brief
  names, carrying out the decided step, not leaving it parked for a second move. A human decision
  can enter at capture in `## Request`, and any later activity while the ticket is active alters
  it. The fields block is live state any column may revise in place with a one-line reason
  (including raising or lowering `risk`), triage's values are starting defaults, and a human
  override is applied in place. In chat, `general` may edit or comment on any active ticket
  directly — refining the body and fields and posting findings — without going through the
  ticket's column actor, and records a human's chat decision on any active ticket directly,
  routing an idling ticket to the next step the decision implies while leaving a human gate's
  approval move to the human; it never implements in chat, while column ownership governs routing
  and moving only and capturing a new ticket still leaves its fields to `triage`.
- `host` handles any out-of-sandbox act requested with a `## Host request` block and returns the
  ticket to the requesting column's `return:` key; `rollout` is the deploy step only when
  `deploy: yes`.
- `blocked` is an idling status: parking with a `## Blocked` block naming the owner and `return:`
  column; any activity that clears the blocker activates the ticket and the woken actor routes it
  to `return:` (or `triage` when none is recorded), never leaving it parked.
- `general` is the chat seat: it can invoke the skills in chat to build a change's context with
  the person before capturing it with the `change` skill, and under the active-ticket and
  idling-status rules it may edit or comment on an active ticket directly and record a human's
  chat decision in place, routing an idling ticket to the next step the decision implies; it
  never chooses routing on its own, never writes an assignee, and never implements in chat.

## Layout

- `factory/` — the Change factory declaration:
  - `config.json` — workflow columns, actors (model and `thinking_level`), workspace MCP servers,
    skills and autopilots.
  - `columns/*.md` — each column's instructions; `{{status:<key>}}` tokens name its allowed
    destination columns.
  - `agents/_shared.md` + `agents/*.md` — the shared contract (including the canonical
    `## Vocabulary` table) and each actor's brief.
  - `skills/change/`, `skills/review/` — factory-local skills.
  - `sweep.md`, `sync.md` — the scheduled liveness sweep and factory sync prompts.
  - `sync.js` — idempotent, autonomous provisioner (pure Node stdlib + the `multica` CLI).
  - `mcp-assign.js` — human-lane recipe that assigns declared workspace MCP servers to every actor
    across all visible workspaces or selected workspace names/IDs.
  - `mcp.js` — shared workspace MCP assignment entry matching for `sync.js` and `mcp-assign.js`.
  - `README.md` — the factory's behaviour, usage and boundaries.
- `skills/` — the catalogue skills the factory binds; `skills/manifest.json` and `NOTICE` record
  their provenance.
- `justfile` — thin recipes over `node factory/sync.js` (`just plan`, `apply`, `retire-plan`,
  `retire`), the human-lane `just mcp-assign` / `just mcp-assign-plan` recipe, and `just test`
  (`node --test`).
- `MIGRATION.md` — the legacy Epic Factory → Change factory migration runbook.
- `tests/factory-sync.test.js` — offline plan, apply, convergence and `--retire` tests against a
  fake `multica`; `tests/mcp-assign.test.js` — multi-workspace MCP assignment recipe tests against
  a stateful fake `multica`; `tests/glossary.test.js` — vocabulary and banned-synonym checks;
  `tests/config.test.js` — declaration invariants (one actor per agent column, referenced files);
  `tests/consistency.test.js` — brief/description ownership, documented skill bindings,
  shared-brief drift checks and active-ticket/gate/field-revision consistency checks.
- `.codegraph/.gitignore` — the generated CodeGraph ignore rule; the local index and database stay
  machine-local.
- `CHANGELOG.md` — release notes; `.github/release-please-config.json`,
  `.github/release-please-manifest.json`, `.github/version.txt` and
  `.github/workflows/release-please.yaml` — release automation.
- `LICENSE`, `NOTICE`.

The legacy epic Factory catalogue (roles, routes, project scripts and old `just` recipes) was
retired with the Change factory; its history remains in Git.

## Repository hygiene

Repository hygiene is part of the shared contract in
[`factory/agents/_shared.md`](factory/agents/_shared.md), applied as part of the change touching a
target repository — never as a per-repository retrofit ticket.

- CodeGraph: on the first interaction with a target repository, run `codegraph init -y`, commit
  the generated `.codegraph/.gitignore`, never add `.codegraph/` to the root `.gitignore`, and add
  the generic discovery line to the repository's `AGENTS.md`.
- Change factory contract for repository knowledge: applies in any change touching the target
  repository, not only the first interaction. Fold live knowledge — including `GLOSSARY.md`,
  stale `docs/` trees, indexes and duplicated docs — into `AGENTS.md` (rules, structure,
  operations, `## Vocabulary`) and `README.md`. Inline the latest point-in-time record conclusions
  into `AGENTS.md` as current rules and delete the record files and other obsolete constructs
  rather than keeping linked archives: git history preserves them, and a conclusion that once held
  true must not be silently trusted, so re-derive or test any uncertain conclusion instead. Keep
  the cleanup bounded to the repository's knowledge surface and its links. The only linked
  knowledge exceptions for a target repository are a migration runbook and release notes.
- Respect the target repository's own documentation contract by default; applying the Change
  factory contract is opt-in. The choice can be made or changed by the ticket's Request or
  Decisions, or by any human decision at any time while the ticket is active — in chat, on the
  ticket or by a direct body edit — with no separate permission step. Respecting the repository's
  own documentation contract remains the explicit escape hatch a ticket can request.

## Install and apply

Run these steps from the workspace's own runtime — the commands use that runtime's `multica`
credentials and read the live workspace state before writing anything.

1. **Check requirements**: Node.js as pinned by `.tool-versions`, an authenticated `multica` CLI
   on `PATH` (`multica config show`), `git` with the GitHub CLI (`gh auth status`) for releases,
   and `just` for the recipes (the `node factory/sync.js` form works without it). The workspace
   MCP library must already contain a `codegraph` entry: adding a missing library entry is an
   owner/admin human-lane operation, and `factory/sync.js` refuses before any write naming the
   human lane when it is absent. Run `node --version` and `multica user profile get` to confirm.
   Assigning workspace MCP servers to actors is also human-lane (`agent mcp add`/`enable` refuses
   an agent seat): `factory/sync.js` never attempts it and refuses before any write naming
   `just mcp-assign` when an existing declared actor lacks a declared assignment or has it
   disabled.
2. **Clone the repository** and enter it:

   ```sh
   git clone <this repository> multica-workspace
   cd multica-workspace
   ```

3. **Plan first** (writes nothing):

   ```sh
   just plan --project <name>
   # or: node factory/sync.js --project <name>
   ```

   Pass `--project <name>` (repeatable) for every project that should use the `Change`
   workflow, and pass the same flags to the apply in step 4 and the readback in step 6. No
   project is bound implicitly, and every named project is preflighted before `--apply` writes
   anything. When an existing declared actor (for example a legacy `general`) lacks an enabled
   declared MCP assignment, run the human-lane `just mcp-assign` in step 5 first, then re-run the
   plan; the recipe is idempotent and a repeat run after apply covers newly created actors.
4. **Apply** the plan:

   ```sh
   just apply --project <name>
   # or: node factory/sync.js --apply --project <name>
   ```

   This creates or converges the workflow statuses and their colour/icon presentation, the 15
   actors (runtime, model, thinking level, concurrency cap, instructions including the
   vocabulary), the declared workspace skills (undeclared skills are deleted), skill assignments,
   the `Change` workflow handoffs, the workspace `Default` workflow (Change columns are removed
   while it still accepts every status), project bindings passed with `--project`, and the
   `Factory sweep` and `Factory sync` autopilots. If the workspace MCP library has no `codegraph`
   entry, sync refuses before any write and names the human lane. Each autopilot's enabled/disabled
   status is owned in the workspace and never changed by sync. Permissions are create-time only,
   so an existing agent is never retried on an owner/admin-reserved update. If an existing
   declared actor lacks a declared MCP assignment or has it disabled, sync refuses before any
   write naming `just mcp-assign`: run step 5 and re-run apply. The plan and apply output list
   pending MCP assignments for actors this run creates under `humanLane`; run the recipe again
   after apply so those new actors receive them.
5. **Assign workspace MCP servers (human lane)**: run the recipe with a human/owner `multica`
   credential:

   ```sh
   just mcp-assign
   # or select workspaces by name or ID:
   just mcp-assign <workspace-name-or-id>
   # preview with: just mcp-assign-plan
   ```

   Run it before apply when an existing declared actor lacks an enabled declared assignment, and
   again after apply to cover newly created actors (the repeat is a no-op where nothing changed).
   No workspace or MCP server ID is hardcoded: it discovers every workspace visible to
   `multica workspace list` by default (or only the names/IDs passed), resolves every declared
   `mcp_servers` entry from each workspace's live `workspace mcp list`, fails clearly when a
   declared server is missing from the library, and idempotently adds missing assignments enabled
   and enables disabled ones for every actor from live `agent list` and `agent mcp list`. A repeat
   run is a no-op. An agent seat cannot run `agent mcp add`/`enable`; after `just apply` creates
   new actors, or when an existing actor's assignment is missing or disabled, `factory/sync.js`
   refuses before any write naming this recipe.
6. **Read back**: run `just plan --project <name>` again — it must print `"status":
   "configured"` with `"operations": []`, with no stale legacy skill or `Default` column left
   behind. A second `just apply --project <name>` is a no-op; after retirement no stale legacy
   label remains either.
7. **Run the offline check**: `just test` (or `npm test`) — no dependencies to install; it runs
   the offline sync and MCP assignment tests against a fake `multica` plus the config,
   consistency and vocabulary checks, and touches no live workspace.
8. **Migrating a workspace still on the legacy Factory**: follow [MIGRATION.md](MIGRATION.md).
   In short: `just retire-plan` reviews the retirement, `just retire` applies it, and the
   owner/admin-only removal of the legacy `hold-reason` property stays with the human lane.

Releases are automated by release-please on `main`; enable or pause `Factory sync` in the
workspace and sync leaves that live status untouched.

## Vocabulary

The canonical vocabulary is the `## Vocabulary` section of
[`factory/agents/_shared.md`](factory/agents/_shared.md). Because every actor's provisioned
instructions are `_shared.md` plus its own brief, the table is loaded automatically on every run
with no extra sync step or instruction; changing a term is one `just apply` away. One word per
concept: the table's `Avoid` column names the synonyms that must not be used (`stage`,
`role`, `transition`, `iteration`, `pipeline`, `effort`, ...), and `tests/glossary.test.js` fails
`just test` if one reappears in the README, `AGENTS.md` or `factory/` briefs. A new recurring
pattern earns a row in that table in the same PR that names it.
