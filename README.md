# multica-workspace

The one-ticket Change factory for Multica: workflow columns, agent briefs, skills, scheduled
prompts and an idempotent provisioner. The repository holds no workspace ID, owner ID, runtime ID,
email or consumer repository URL: every run resolves those from the live platform, so the same
declaration applies to any workspace on any Multica account.

## The Change workflow

A ticket enters through chat or intake, is triaged once, then follows the lane its fields select.
The column briefs are authoritative; this diagram draws nominal routes only, and the shared brief's
field-to-route substitution rule maps them to `verify`, `human_implement`, `human_merge` and
`rollout` from the live fields.

```mermaid
flowchart TD
  chat["chat (general)"] -->|"change skill creates ticket"| triage
  triage -->|"needs design"| spec
  triage -->|"straight to implement"| implement
  triage -->|"uncertain"| human_triage
  triage -->|"duplicate"| cancelled
  triage -->|"not a change"| done

  spec -->|"go: plan needed"| plan
  spec -->|"go: trivial implementation"| implement
  spec -->|"go: no implementation"| done
  spec -.->|"pause: ## Waiting (return: spec)"| human_reply
  plan -.->|"pause: ## Waiting (return: plan)"| human_reply
  human_reply -->|"human reply recorded"| spec
  human_reply -->|"human reply recorded"| plan
  plan -->|"plan complete"| implement

  implement -->|"checks green"| review
  review -->|"findings"| implement
  review -.->|"non-convergence"| human_triage
  review -->|"satisfied"| verify
  verify -->|"fail"| implement
  verify -->|"pass"| merge
  merge -->|"base moved or conflict"| implement
  merge -->|"merged"| done

  host -->|"returns to return: column"| implement
  host --> human_triage
  human_triage -->|"human decision recorded"| implement
  blocked -->|"blocker clears"| triage

  implement -.->|"out-of-sandbox act"| host
  implement -.->|"human-only step"| human_triage
  implement -.->|"parked: ## Blocked"| blocked
  spec -.->|"out-of-sandbox act"| host
  plan -.->|"out-of-sandbox act"| host
  review -.->|"out-of-sandbox act"| host
  verify -.->|"out-of-sandbox act"| host
  merge -.->|"policy rejection"| human_triage
```

The canonical rules — active tickets, idling statuses derived by declaration, live plan fields,
human gates, field-to-route substitution, guardrails and exact-head check evidence, the factory
guard, persistent PR and relation watchers and stopping and waiting — live once in
[`factory/agents/_shared.md`](factory/agents/_shared.md); column and actor briefs point at them.
The shared brief's guardrails and check evidence rule puts deterministic mechanisms before
prompting and requires exact-head check evidence before merge; the step briefs and the `review`
skill point at that one rule.
Agents name outcome tokens and use `just route` and `just wake`; the route table, validated fields
writer and wakeup reconciler live in `factory/flow.js`, and every generated wakeup instruction
starts with a `[factory-wakeup:<name> authority=wakeup|column]` header under the shared brief's
run-authority table. Non-convergence is actor-judged: steps carry no numeric budgets and escalate
to `human_triage` when the same failure or finding recurs without progress, with "never retry an
identical failure in a loop" as the safety line.
An **integration parent** is an optional, thin epic handled inside the normal Change flow with no
new column or actor: any active change ticket may spawn linked child tickets and remain their
integration target. The canonical contract lives in
[`factory/agents/_shared.md`](factory/agents/_shared.md) and the method lives once in the
factory-local `epic` skill.

Persistent PR and relation watchers, the status-agnostic stale-safe conflict rework and closure
routes, and the non-GitHub conflict fallback follow the shared brief's persistent PR and relation
watcher rule in [`factory/agents/_shared.md`](factory/agents/_shared.md); the hourly sweep prompt
carries the operational fallback.
The human columns are the escalation `human_triage`, the gates `human_implement` and
`human_merge`, and the waiting column `human_reply`. `merge: agent` is the default, so the `merge`
actor lands a verified change autonomously; only `merge: human` routes a merge outcome to
`human_merge`. Verification is the trust gate for autonomous merging: `verify` defaults to `yes`
for any ticket with executable behaviour (docs/config-only tickets may opt out with a stated
reason), and `risk: high` deepens verification rather than routing to the human gate. The
human-decision flow is the shared brief's waiting rule — pause with `## Waiting` and route to
`human_reply` — and platform agent question cards are scoped out of the factory briefs for now;
the comparison and what a later switch would require live in [factory/README.md](factory/README.md).

Read-only specialists (`research`, `scout`, `security`, `docs`, `quality`) have no column: they
report findings and never edit files or move the ticket. The `debug` specialist also has no column
and never moves the ticket; it works read-only unless the invoking brief explicitly asks for a fix
in the working tree. The `quality` specialist checks each touched surface against its quality bar —
a named comparable reference or measurable threshold — and reports concrete gaps or says explicitly
when no meaningful bar exists; `review` invokes every catalog specialist whose description matches
a domain the diff touches, including `quality` alongside `docs` and `security`, and waits for their
reports before deciding.

## Layout

- `factory/` — the Change factory declaration:
  - `config.json` — workflow columns, actors (model and `thinking_level`), workspace MCP servers,
    skills and autopilots.
  - `columns/*.md` — each column's instructions; routes name outcome tokens passed to
    `just route <ticket> <outcome>`, whose route table and live fields block own the destination.
  - `agents/_shared.md` + `agents/*.md` — the shared contract (including the canonical
    `## Vocabulary` table) and each actor's brief.
  - `skills/change/`, `skills/idea/`, `skills/review/`, `skills/epic/` — factory-local skills:
    `change` captures a change ticket, `idea` is the prompt-only formalization method in
    `factory/skills/idea/SKILL.md`, and `review` performs the exact-head two-axis review with the
    check-evidence and guardrail-finding method. The factory-local `epic` skill is bound to
    `general` `triage` `spec` `plan` `implement` `review` `verify` `merge` and `rollout` and owns
    the integration-parent method without adding a column or actor.
  - `sweep.md`, `sync.md` — the scheduled liveness sweep and factory sync prompts.
  - `sync.js` — idempotent, autonomous provisioner (pure Node stdlib + the `multica` CLI).
  - `mcp-assign.js` — human-lane recipe that assigns declared workspace MCP servers to every actor
    across all visible workspaces or selected workspace names/IDs.
  - `mcp.js` — shared workspace MCP assignment entry matching for `sync.js` and `mcp-assign.js`.
  - `flow.js` — deterministic factory operations: the pure route table and field-to-route
    substitution behind `just route` (fail-closed fields block, scoped return tokens, the
    integration-parent refusal to advance to review or merge while any child is open, a child
    merge closing the child at `done` instead of rollout, and the status-agnostic stale-safe
    conflict and closure routes), the validated fields-block writer behind `just field`, the pure
    desired-wakeup table behind `just wake` (the persistent continuous guard, PR and relation
    watchers, including the parent's `children-done` watcher, defined by the shared brief's rule),
    and the guard row behind `just guard`.
  - `ops.js` — the canonical retry comment operation behind `just retry` (mentioning the current
    agent assignee and keeping its CLI file input inside the current working directory); `guard`
    is the alias for the guard row of `flow.js`.
  - `README.md` — the factory's behaviour, usage and boundaries.
- `skills/` — the catalogue skills the factory binds; `skills/manifest.json` and `NOTICE` record
  their provenance.
- `justfile` — thin recipes over `node factory/sync.js` (`just plan`, `apply`, `retire-plan`,
  `retire`), the human-lane `just mcp-assign` / `just mcp-assign-plan` recipe, the factory ticket
  operations `just route <ticket> <outcome>`, `just field <ticket> set <key> <value> --reason
  <text>`, `just wake <ticket>`, `just guard <ticket-id>`, and `just retry <ticket-id>` (default
  marker `[factory-guard:<status key>]`, optional `--marker`, `--message` and `--parent
  <comment-id>`), and `just test` (`node --test`).
- `MIGRATION.md` — the legacy Epic Factory → Change factory migration runbook.
- `tests/factory-sync.test.js` — offline plan, apply, convergence and `--retire` tests against a
  fake `multica`; `tests/mcp-assign.test.js` — multi-workspace MCP assignment recipe tests against
  a stateful fake `multica`; `tests/flow.test.js` — pure route-table and desired-wakeup tests plus
  fake-`multica` convergence tests for `just route`, `just field` and `just wake`;
  `tests/ops.test.js` — `factory/ops.js` guard and retry tests against a fake `multica`;
  `tests/glossary.test.js` — vocabulary and banned-synonym checks;
  `tests/config.test.js` — declaration invariants (one actor per agent column, referenced files);
  `tests/consistency.test.js` — brief/description ownership, documented skill bindings and
  shared-rule pointers with one-home checks.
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

   This creates or converges the workflow statuses and their colour/icon presentation, the 16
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
   the offline sync, MCP assignment and ticket-operations tests against a fake `multica` plus the
   config, consistency and vocabulary checks, and touches no live workspace.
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
