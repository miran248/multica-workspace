# Migrating from the legacy Epic Factory

The legacy epic Factory and the Change factory can coexist in one workspace: they use different
workflow objects, agent names and catalogue assets. `factory/sync.js --retire` performs the
one-way workspace cutover once the Change factory is provisioned. This is the runbook for a
workspace that is still on the legacy `Factory` workflow.

## Before you start

- The Change factory is merged on `main` and `just test` passes.
- You know what open legacy tickets are in flight. Legacy-only workflow statuses map to human
  columns: `in_progress → human_triage`, `in_review → human_merge`. Built-in positions (`backlog`,
  `todo`, `blocked`, `done`, `cancelled`) keep their meaning. Legacy runs should be finished or
  cancelled first: a run still in flight under the old Factory can stall on a brief that the new
  sync has already converged.
- Archived projects that still point at the old workflow are part of the cutover too: they block
  `workflow delete` and `--retire` rebinds them as well.
- An owner/admin human is available for the owner-only steps: archiving or removing the legacy
  `hold-reason` custom property, adding a missing workspace MCP library entry and assigning
  workspace MCP servers to actors through `just mcp-assign`. Agents receive exit 3 on
  `property create`/`property update` and `agent mcp add`/`enable`, and the sync never retries
  that.
- The workspace MCP library already contains a `codegraph` entry: `factory/sync.js` refuses before
  any write and names the human lane when it is missing.
- The workspace has at least one online runtime for each provider the Change declaration binds
  (`pi` for sandboxed actors, `dsh` for `general`, `host` and `rollout`).
- The Change factory's chat seat is `general`. `--retire` leaves the legacy `planner` agent
  untouched because it is outside the Change factory; a legacy workspace still using `planner`
  for chat moves chat to `general` as a separate workspace change.

## Cutover

1. **Plan the Change factory** (writes nothing):

   ```sh
   just plan --project <name>
   # or: node factory/sync.js --project <name>
   ```

   Pass `--project <name>` (repeatable) for each extra project that should use the `Change`
   workflow, and pass the same flags to the apply and readback below.

2. **Apply the Change factory**, assign workspace MCP servers (human lane), then read it back:

   ```sh
   just mcp-assign                      # human/owner credential: preexisting actors first
   just apply --project <name>
   # if apply refuses naming just mcp-assign, run mcp-assign then re-run apply
   just mcp-assign                      # human/owner credential; covers newly created actors
   just plan --project <name>           # expect: status "configured", operations []
   ```

   The apply converges the Change workflow columns (colours and icons), the 16 actors
   (instructions, the shared vocabulary, model, thinking level, concurrency cap), the declared
   workspace skills and assignments (undeclared skills are deleted), the workflow handoffs, the
   project bindings passed with `--project` (none are bound implicitly, and every named project
   is preflighted before any write), the workspace `Default` workflow (Change columns are removed
   while it still accepts every status), and the `Factory sweep` and `Factory sync` autopilots
   (each autopilot's enabled/disabled status stays owned in the workspace). A missing `codegraph`
   entry in the workspace MCP library refuses before any write and names the human lane. The
   apply never calls `agent mcp add`/`enable`: an existing actor whose declared assignment is
   missing or disabled makes sync refuse before any write naming `just mcp-assign`, so run that
   recipe for preexisting actors such as the legacy `general` before apply (or after the refusal
   and before re-running apply). Newly created actors appear under `humanLane`, and a repeat
   `just mcp-assign` after apply converges every declared `mcp_servers` entry enabled to every
   actor across selected workspaces.

3. **Review the retirement plan** (writes nothing):

   ```sh
   just retire-plan
   # or: node factory/sync.js --retire
   ```

   The expected operations are one `retire project <title>: Factory -> Change` per active or
   archived project still on the old workflow, then `retire workflow delete Factory`,
   `retire agent archive implementer`, `reviewer`, `release`, `retire autopilot delete Daily
   catalog sync`, `retire skill delete` for any legacy skill in `retire.skills` still present
   (step 2's `--apply` already deletes undeclared skills), and `retire label delete` for each
   legacy label in `retire.labels` (including `has-loop` and the five `wayfinder:*` labels).

4. **Apply the retirement**:

   ```sh
   just retire
   # or: node factory/sync.js --apply --retire
   ```

   `--retire` rebinds active and archived projects on the old workflow to `Change` using
   `retire.project_status_map`, deletes the old workflow, archives the legacy `implementer`,
   `reviewer` and `release` agents, deletes the `Daily catalog sync` autopilot and the complete
   legacy skill and label sets (`retire.skills`, `retire.labels`, including `has-loop` and the
   five `wayfinder:*` labels). It leaves the legacy `planner` agent untouched because it is
   outside the Change factory, and is idempotent. `--apply` also converges workspace skills to the
   declared catalogue; it never assigns workspace MCP servers, and refuses before any write naming
   `just mcp-assign` when an existing declared actor's declaration is missing or disabled.

5. **Human lane** (owner/admin, not an agent):

   - Run `just mcp-assign` with a human/owner `multica` credential before apply when a declared
     actor such as the legacy `general` already exists (otherwise apply refuses before any write
     naming the recipe), and again after apply so every declared workspace MCP server is assigned
     enabled to every actor including newly created ones (all visible workspaces, or pass
     workspace names/IDs; a repeat run is a no-op).
   - Archive or remove the legacy `hold-reason` custom property in workspace settings (or the
     equivalent owner command).
   - Triage the tickets that landed in `human_triage`/`human_merge` through the status map;
     route, close or continue them as intended.
   - Move any legacy workspace chat still on `planner` to `general`, then archive `planner` when
     it is no longer needed; the Change factory's chat seat is `general`.

6. **Read back the workspace**:

   ```sh
   just retire-plan --project <name>   # expect: status "configured", operations []
   multica workflow list --output json
   ```

   Expect only the base workflow and `Change` (no `Factory`); the `Default` workflow with no
   Change columns (it still accepts every status); every project that was on `Factory` — active
   and archived — plus any project named with `--project` on `Change`; the complete legacy skill
   and label sets gone (issues keep their history, labels detach); `Factory sweep` and
   `Factory sync` present with their workspace-owned enabled/disabled status untouched; the
   legacy agents archived and the legacy `planner` intact (outside the Change factory; chat runs
   on `general`).

7. **Repository cleanup** (this repository):

   - Keep only the Change factory assets: `factory/`, the catalogue skills it binds, `justfile`,
     `MIGRATION.md`, tests, release metadata and `LICENSE`/`NOTICE`. The legacy catalogue (old
     `docs/`, roles, routes, schemas, shared instructions, templates, migrations, project
     scripts, old tests and unbound skills) is deleted; Git history keeps it.
   - Merge the major release PR (release-please bumps `.github/version.txt` and `CHANGELOG.md`).
   - Archive throwaway drill projects and seed repositories if the workspace ran the factory
     drill; keep their timelines readable and the results/patches in their own repository.

## Other workspaces and the daily sync

Each workspace runs its own runtime, credentials and checkout; nothing here pushes to another
workspace, and the scheduled sync does not migrate one.

- The Change factory's scheduled `Factory sync` prompt (`factory/sync.md`) checks out the newest
  published `vMAJOR.MINOR.PATCH` release tag, runs only the non-retire convergence (`node
  factory/sync.js --apply`), and explicitly **never runs `--retire`**. It will converge an already
  migrated workspace, never cut a legacy one over. It also waits for a release tag: before a `v2`
  tag is published it does not see the Change factory at all.
- A legacy workspace's `Daily catalog sync` autopilot is the old prompt: it checks out the default
  branch and runs `just setup`, `just validate`, `just test`, `just sync`. Those recipes no longer
  exist after the old-catalogue deletion, so that autopilot fails loudly on its next run instead
  of migrating — pause or replace it once you are ready to migrate.
- Running the new sync in an unmigrated workspace before `--retire` is not a migration: it creates
  the Change factory beside the legacy workflow, leaves legacy projects on `Factory`, deletes
  undeclared legacy skills, refuses before any write when the workspace MCP library lacks
  `codegraph` or an existing actor's declared MCP assignment is missing or disabled (naming the
  human-lane `just mcp-assign` recipe), cleans Change columns out of `Default`, and overwrites the
  existing `general` agent's brief in place (a legacy run still using the old brief can stall —
  the same failure the Phase B drill hit). Order matters.
- **Run the migration per workspace yourself** from that workspace's own runtime, with an owner/admin
  available for `hold-reason`: finish or cancel legacy runs → `just plan` → `just mcp-assign` →
  `just apply` → `just mcp-assign` again for new actors → `just retire-plan` / `just retire` →
  archive the property → read back `configured` with zero operations → enable the new
  `Factory sync` if wanted. Do this before the workspace's next daily
  sync runs, or pause the old autopilot until you can.

## Notes and troubleshooting

- **`--retire` is one-way.** Workflow deletion cannot be undone by the sync; reverting would mean
  rebuilding the legacy workflow, agents, autopilot and labels from the archived commit by hand.
- **Archived projects block `workflow delete`.** The sync now reads `project list --archived`
  during retirement and rebinds them in the same run. If a project was missed by an older
  version, switch it explicitly: `multica project workflow set <project-id> Change` (pass
  `--map old=new` only if it has issues on statuses the target does not list).
- **Labels detach, they do not delete tickets.** Deleting the legacy labels leaves every ticket
  and its history intact.
- **`Default` still accepts every status.** Sync only removes Change columns from the workspace
  `Default` workflow; issues on statuses it no longer lists keep working.
- **Project bindings are explicit.** `factory/config.json` declares no project; bind one with
  `--project <name>`. Every named project is preflighted before any write, so an unknown name
  refuses before changing the workspace.
- **Never retry an owner-only property op.** `property create`/`property update` answer exit 3
  for every agent runtime; archiving `hold-reason` is the human's step.
- **Legacy `general` was overwritten in place.** The Change sync updates the existing `general`
  agent's brief; route any legacy verification that needs the old brief to another old actor or
  cancel it before retirement.
