# multica-workspace

The one-ticket Change factory for Multica: workflow columns, agent briefs, skills, scheduled
prompts and an idempotent provisioner.
The repository holds no workspace ID, owner ID, runtime ID, email or consumer repository URL.
Every run resolves those from the live platform, so the same declaration applies to any workspace on
any Multica account.

## Plain language

All repository prose follows the plain-language rulebook in `AGENTS.md` `## Plain language`.
That rulebook is derived from ISO 24495-1:2023.
`tests/plain-language.test.js` enforces the structural checks: the ticket-body template shape,
semantic headings in longer files, the rulebook's single home, the markdown walker's daemon-sidecar
skip, runtime-block stripping and the no-certification rule.

## The Change workflow

A ticket enters through chat or intake, is triaged once, then follows the lane its fields select.
The column briefs are authoritative; this diagram draws nominal routes only.
The shared brief's field-to-route substitution rule maps them to `verify`, `human_implement`,
`human_merge` and `rollout` from the live fields.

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
  merge -->|"base moved: base-merged"| review
  merge -->|"base moved: base-merged-clean, verify runs"| verify
  merge -->|"checks failed, invalid or conflict"| implement
  merge -->|"merged"| done

  host -->|"returns to return: column"| implement
  host --> human_triage
  human_triage -->|"human decision recorded"| implement

  implement -.->|"out-of-sandbox act"| host
  implement -.->|"human-only step"| human_triage
  spec -.->|"out-of-sandbox act"| host
  plan -.->|"out-of-sandbox act"| host
  review -.->|"out-of-sandbox act"| host
  verify -.->|"out-of-sandbox act"| host
  merge -.->|"policy rejection"| human_triage
```

A pending wait keeps the ticket in its current column and assignee with a `## Blocked` wait marker
and no `return:` line or route.
Linked child and blocker waits resume the current column actor through the platform's native
sub-issue wakeup and blocker-cleared enqueue.
Unlinked blockers and missing information stay in the current column until later human activity.

The canonical rules live once in [`factory/agents/_shared.md`](factory/agents/_shared.md).
They cover active tickets, idling statuses derived by declaration, live plan fields, human gates,
field-to-route substitution, checkout modes, guardrails and exact-head check evidence,
the factory guard, persistent PR watchers and native relation wakeups, and stopping and waiting.
They also cover the rule precedence order, baseline, amendments, acceptance criteria, review state
and the collector protocol.
Column and actor briefs point at them.
The shared brief's asking rule owns how an actor asks another agent or a human, with the `grilling`
method in `skills/grilling/SKILL.md`.

The shared brief's guardrails and check evidence rule puts deterministic mechanisms before prompting
and requires exact-head check evidence before merge.
The step briefs and the `review` skill point at that one rule.

Repository checkout modes follow the shared brief's `## Checkout modes` rule in
[`factory/agents/_shared.md`](factory/agents/_shared.md). A run works in either a shared in-place
checkout or a managed task workdir. The `triage` column brief owns the branch procedure and
`factory/sync.md` owns the sync prompt.

Agents name outcome tokens and use `just route` and `just wake`.
The route table, validated fields writer and wakeup reconciler live in `factory/flow.js`.
Every generated wakeup instruction starts with a `[factory-wakeup:<name> authority=wakeup|column]`
header under the shared brief's run-authority table.
Non-convergence is actor-judged: steps carry no numeric budgets.
A step escalates to `human_triage` when the same failure or finding recurs without progress.
The safety line is "never retry an identical failure in a loop".

An **integration parent** is an optional integration target inside the normal Change flow with no
new column or actor.
Any active change ticket may spawn linked child tickets and remain their integration target.
The canonical contract lives in [`factory/agents/_shared.md`](factory/agents/_shared.md).
The method lives once in the factory-local `integration-parent` skill.
An epic is a planning unit in the destination hierarchy; an integration parent is the change ticket
that integrates its child tickets.

Destination docs live in the `Project destinations` workspace doc folder. A project has at most one
`Project destination: <project title>` doc, created or updated only when a human invokes the
factory-local `project` skill in chat, with `Initiative: <title>` docs and split `Epic: <title>`
docs in the same folder. The destination folder and doc are workspace-visible. The project
`description` carries a `Destination doc: <doc-id>` line written with `multica project update`.
The factory-local `project` skill is bound to `general` `spec` `plan` and `review`, and owns the
destination-doc method.

Persistent PR watchers, native relation wakeups and the status-agnostic stale-safe conflict and
closure routes follow the shared brief's
`Persistent PR watchers and native relation wakeups` rule in
[`factory/agents/_shared.md`](factory/agents/_shared.md).

The human columns are the escalation `human_triage`, the gates `human_implement` and `human_merge`,
and the waiting column `human_reply`.
`merge: agent` is the default, so the `merge` actor lands a verified change autonomously.
Only `merge: human` routes a merge outcome to `human_merge`.
Verification is the trust gate for autonomous merging.
`verify` defaults to `yes` for any ticket with executable behaviour, and docs/config-only tickets may
opt out with a stated reason.
`risk: high` deepens verification rather than routing to the human gate.

The human-decision flow is the shared brief's waiting rule: pause with a `## Waiting` block and
route to `human_reply`.
Platform agent question cards are scoped out of the factory briefs for now, even though the pinned
Multica CLI 0.17.4 ships `multica issue question ask`.
The comparison and what a later switch would require live in [factory/README.md](factory/README.md).

## Specialists

Read-only specialists (`research`, `scout`, `security`, `docs`, `quality`) have no column.
They report findings and never edit files or move the ticket.
The `debug` specialist also has no column and never moves the ticket.
It works read-only unless the invoking brief explicitly asks for a fix in the working tree.
When `review` invokes a specialist, its report follows the shared brief's `## Collector protocol`.

The `quality` specialist checks each touched surface against its quality bar.
A quality bar is a named comparable reference or measurable threshold.
It reports concrete gaps or says explicitly when no meaningful bar exists.
`review` invokes every catalog specialist whose description matches a domain the diff touches,
including `quality` alongside `docs` and `security`.
It waits for their reports before deciding.

## Layout

- `factory/` holds the Change factory declaration:
  - `config.json` defines workflow columns, actors (model and `thinking_level`), workspace MCP
    servers, skills and autopilots.
  - `columns/*.md` holds each column's instructions. Routes name outcome tokens passed to
    `just route <ticket> <outcome>`; the route table and live fields block own the destination.
  - `agents/_shared.md` and `agents/*.md` hold the shared contract (including the canonical
    `## Vocabulary` table) and each actor's brief.
  - `skills/change/` captures a change ticket.
    `skills/idea/` formalizes a change across turns through a per-turn formal reply with an
    attached `grilling` round when a decision remains, in `factory/skills/idea/SKILL.md`.
    Each settled decision uses the cleaned decision-entry form from the `grilling` skill's
    decision ledger, and capture writes those entries straight into the ticket body's
    `## Decisions` block.
    The `grilling` skill is bound to `general` `spec` `plan` `implement` `review` `verify` `merge`
    and `rollout`.
    It labels each question with its round number (`rN`) and question number (`QN`), such as
    `r1 Q1`, so a label stays unique across rounds.
    `skills/review/` performs the exact-head two-axis review with the check-evidence and
    guardrail-finding method.
    The factory-local `project` skill is bound to `general` `spec` `plan` and `review`, and owns the
    destination-doc method in `factory/skills/project/SKILL.md`.
    The factory-local `integration-parent` skill is bound to `general` `triage` `spec` `plan`
    `implement` `review` `verify` `merge` and `rollout`, and owns the integration-parent method
    without a new column or actor.
    The factory-local `rework` skill is bound to `general` `plan` `implement` and `review`, and owns
    the replacement method for illegal states, duplication and reinvention.
    The factory-local `rework-target` skill is bound to `general` `spec` `plan` `implement`
    `verify` and `quality`, and owns the method for imposed extreme targets.
    The factory-local `audit-context` skill is bound to `general` `plan` `implement` `review` and
    `docs`, and owns the method for auditing agent-facing claims, resolving conflicts between them
    and replacing mechanically enforceable rules with checks.
  - `sync.md` is the scheduled factory sync prompt.
  - `sync.js` is the idempotent autonomous provisioner, pure Node stdlib plus the `multica` CLI.
  - `mcp-assign.js` is the human-lane recipe that assigns declared workspace MCP servers to every
    actor across all visible workspaces or selected workspace names and IDs.
  - `mcp.js` is the shared workspace MCP assignment entry matching for `sync.js` and `mcp-assign.js`.
  - `flow.js` holds the deterministic factory operations: the pure route table and field-to-route
    substitution behind `just route`, the validated fields-block writer behind `just field`, the
    pure desired-wakeup table behind `just wake`, and the guard row behind `just guard`.

    `just route` fails closed on a missing or ambiguous fields block and scopes return tokens.
    It captures the baseline digest pairs on `spec` `go-*`, `plan` `complete` and fast-lane
    `implement` routes, and `base-merged-clean` routes an equal-patch-id base merge to `verify` or
    keeps it in `merge`.
    `just baseline capture <ticket> [request-decisions|plan-acceptance|both]` writes a missing
    baseline digest (default `both`) and refuses an unrecorded edit. `just baseline check <ticket>`
    verifies the normalized SHA-256 baseline chain, amendments and acceptance criteria; `review`,
    `verify` and `merge` preflight run it.
    It refuses an integration parent advancing to review, verify, merge or closure while any child is open.
    A child merge closes the child at `done` instead of rollout.
    It also owns the status-agnostic stale-safe conflict and closure routes.
    The desired-wakeup table covers the persistent continuous guard and PR watchers defined by the
    shared brief's rule.
    It derives no child or blocker relation wakeup rules, and the reconciler deletes legacy
    `children-done` and `issue-done:*` rows on the next run.
  - `ops.js` is the canonical retry comment operation behind `just retry`, mentioning the current
    agent assignee and keeping its CLI file input inside the current working directory. `guard` is
    the alias for the guard row of `flow.js`.
    The canonical guard instruction uses `multica issue wakeup checkin` only when the run's
    `[WAKEUP]` block offers the exact command and another run is already active with nothing to
    report; otherwise it re-arms in place and posts one short comment. Condition rules never call
    check-in.
  - `README.md` is the factory's behaviour, usage and boundaries.
- `skills/` holds the catalogue skills the factory binds; `skills/manifest.json` and `NOTICE`
  record their provenance.
- `justfile` holds thin recipes over `node factory/sync.js` (`just plan`, `apply`, `retire-plan`,
  `retire`), the human-lane `just mcp-assign` and `just mcp-assign-plan` recipes, and the factory
  ticket operations.
  Those operations are `just route <ticket> <outcome>`, `just field <ticket> set <key> <value>
  --reason <text>`, `just baseline capture <ticket> [pair]`, `just baseline check <ticket>`,
  `just wake <ticket>`, `just guard <ticket-id>` and `just retry <ticket-id>`.
  `just retry` defaults to marker `[factory-guard:<status key>]`.
  It accepts optional `--marker`, `--message` and `--parent <comment-id>`.
  `just test` runs `node --test`.
- `MIGRATION.md` is the legacy Epic Factory to Change factory migration runbook.
- `tests/` holds the offline checks.
  `tests/factory-sync.test.js` covers offline plan, apply, convergence and `--retire` against a fake
  `multica`.
  `tests/mcp-assign.test.js` covers the multi-workspace MCP assignment recipe against a stateful
  fake `multica`.
  `tests/flow.test.js` covers the pure route and desired-wakeup tables plus fake-`multica`
  convergence for `just route`, `just field`, `just baseline` and `just wake`, including baseline
  normalization, capture and amendment checks.
  `tests/ops.test.js` covers `factory/ops.js` guard and retry against a fake `multica`.
  `tests/glossary.test.js` covers vocabulary and banned synonyms.
  `tests/config.test.js` covers declaration invariants: one actor per agent column and referenced
  files. It also covers the zero-dependency posture, catalogue manifest, release metadata and
  declaration file sets.
  `tests/prose.js` provides the recursive markdown walker `markdownSurfaces`, the documented
  root-level daemon-sidecar path matcher `isDaemonSidecarPath`, the run-root working-`AGENTS.md`
  `MULTICA-RUNTIME` block stripper `stripRuntimeBlock` and the script-prose reader
  `readScriptProse`. The plain-language and glossary checks use the walker, stripper and
  script-prose reader; the consistency check uses the walker, stripper and sidecar matcher; the
  config check uses only `isDaemonSidecarPath`.
  `tests/consistency.test.js` covers brief and description ownership, documented skill bindings,
  brief pointer bindings and shared-rule pointers with one-home checks. It also checks local links,
  documented commands, repository anonymity and the checkout modes rule's single home and
  pointers.
  `tests/plain-language.test.js` covers the plain-language templates, semantic headings, rulebook
  pointers, the markdown walker's daemon-sidecar skip, runtime-block stripping and the
  no-certification rule.
- `.codegraph/.gitignore` holds the generated CodeGraph ignore rule; the local index and database
  stay machine-local.
- `CHANGELOG.md` holds release notes.
  `.github/release-please-config.json`, `.github/release-please-manifest.json`,
  `.github/version.txt` and `.github/workflows/release-please.yaml` hold release automation.
- `LICENSE` and `NOTICE`.

The legacy epic Factory catalogue (roles, routes, project scripts and old `just` recipes) was retired
with the Change factory; its history remains in Git.

## Repository hygiene

Repository hygiene is part of the shared contract in
[`factory/agents/_shared.md`](factory/agents/_shared.md).
It applies as part of the change touching a target repository, never as a per-repository retrofit
ticket.

- CodeGraph: on the first interaction with a target repository, run `codegraph init -y`.
  Commit the generated `.codegraph/.gitignore`, never add `.codegraph/` to the root `.gitignore`,
  and add the generic discovery line to the repository's `AGENTS.md`.
- Change factory contract for repository knowledge: applies in any change touching the target
  repository, not only the first interaction.
  Fold live knowledge into `AGENTS.md` (rules, structure, operations, `## Vocabulary`) and
  `README.md`.
  That knowledge includes `GLOSSARY.md`, stale `docs/` trees, indexes and duplicated docs.

  Inline the latest point-in-time record conclusions into `AGENTS.md` as current rules.
  Delete the record files and other obsolete constructs rather than keeping linked archives.
  Git history preserves them, and a conclusion that once held true must not be silently trusted.
  Re-derive or test any uncertain conclusion instead.
  Keep the cleanup bounded to the repository's knowledge surface and its links.
  The only linked knowledge exceptions for a target repository are a migration runbook and release
  notes.
- Respect the target repository's own documentation contract by default; applying the Change factory
  contract is opt-in.
  The ticket's Request or Decisions can make or change that choice.
  Any human decision at any time while the ticket is active can also make or change it.
  That can happen in chat, on the ticket or by a direct body edit, with no separate permission step.
  Respecting the repository's own documentation contract remains the explicit escape hatch a ticket
  can request.

## Install and apply

Run these steps from the workspace's own runtime.
The commands use that runtime's `multica` credentials and read the live workspace state before
writing anything.

1. **Check requirements**: use Node.js as pinned by `.tool-versions`.
   Use an authenticated `multica` CLI on `PATH` (`multica config show`), `git` with the GitHub CLI
   (`gh auth status`) for releases, and `just` for the recipes.
   The `node factory/sync.js` form works without `just`.
   Run `node --version` and `multica user profile get` to confirm.

   The workspace MCP library must already contain a `codegraph` entry.
   Adding a missing library entry is an owner/admin human-lane operation.
   `factory/sync.js` refuses before any write naming the human lane when it is absent.
   Assigning workspace MCP servers to actors is also human-lane; `agent mcp add` and `agent mcp
   enable` refuse an agent seat.
   `factory/sync.js` never attempts it.
   It refuses before any write naming `just mcp-assign` when an existing declared actor lacks a
   declared assignment or has it disabled.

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

   Pass `--project <name>` (repeatable) for every project that should use the `Change` workflow.
   Pass the same flags to the apply in step 4 and the readback in step 6.
   No project is bound implicitly, and every named project is preflighted before `--apply` writes
   anything.
   When an existing declared actor such as a legacy `general` lacks an enabled declared MCP
   assignment, run the human-lane `just mcp-assign` in step 5 first.
   Then re-run the plan; the recipe is idempotent.

4. **Apply** the plan:

   ```sh
   just apply --project <name>
   # or: node factory/sync.js --apply --project <name>
   ```

   This creates or converges the workflow statuses and their colour and icon presentation.
   It converges the 16 actors: runtime, model, thinking level, concurrency cap and instructions
   including the vocabulary. Sync reads each actor's instructions through `multica agent get <id>`
   because `multica agent list` rows omit them.
   It converges the declared workspace skills and skill assignments; undeclared skills are deleted.
   It converges the `Change` workflow handoffs and the workspace `Default` workflow.
   Change columns are removed from `Default` while it still accepts every status.
   It applies project bindings passed with `--project` and the `Factory sync` autopilot.

   If the workspace MCP library has no `codegraph` entry, sync refuses before any write and names
   the human lane.

   Each autopilot's enabled or disabled status is owned in the workspace and never changed by sync.
   Permissions are create-time only, so an existing agent is never retried on an owner/admin-reserved
   update.
   If an existing declared actor lacks a declared MCP assignment or has it disabled, sync refuses
   before any write naming `just mcp-assign`.
   Run step 5 and re-run apply.
   The plan and apply output list pending MCP assignments for actors this run creates under
   `humanLane`; run the recipe again after apply so those new actors receive them.

5. **Assign workspace MCP servers (human lane)**: run the recipe with a human or owner `multica`
   credential:

   ```sh
   just mcp-assign
   # or select workspaces by name or ID:
   just mcp-assign <workspace-name-or-id>
   # preview with: just mcp-assign-plan
   ```

   Run it before apply when an existing declared actor lacks an enabled declared assignment.
   Run it again after apply to cover newly created actors; the repeat is a no-op where nothing
   changed.

   No workspace or MCP server ID is hardcoded.

   It discovers every workspace visible to `multica workspace list` by default, or only the passed
   names and IDs.
   It resolves every declared `mcp_servers` entry from each workspace's live `workspace mcp list`,
   and fails clearly when a declared server is missing from the library.
   It idempotently adds missing assignments enabled and enables disabled ones.
   It reads every actor from live `agent list` and `agent mcp list`.
   A repeat run is a no-op.
   An agent seat cannot run `agent mcp add` or `agent mcp enable`.
   After `just apply` creates new actors, or when an existing actor's assignment is missing or
   disabled, `factory/sync.js` refuses before any write naming this recipe.

6. **Read back**: run `just plan --project <name>` again.
   It must print `"status": "configured"` with `"operations": []`, with no stale legacy skill or
   `Default` column left behind.
   A second `just apply --project <name>` is a no-op; after retirement no stale legacy label remains
   either.

7. **Run the offline check**: `just test` or `npm test`.
   There are no dependencies to install.
   It runs the offline sync, MCP assignment and ticket-operations tests against a fake `multica`,
   plus the config, consistency, glossary and plain-language checks.
   It touches no live workspace.

8. **Migrate a workspace still on the legacy Factory**: follow [MIGRATION.md](MIGRATION.md).
   In short: `just retire-plan` reviews the retirement, `just retire` applies it, and the
   owner/admin-only removal of the legacy `hold-reason` property stays with the human lane.

Releases are automated by release-please on `main`.
Enable or pause `Factory sync` in the workspace; sync leaves that live status untouched.

## Vocabulary

The canonical vocabulary is the `## Vocabulary` section of
[`factory/agents/_shared.md`](factory/agents/_shared.md).
Every actor's provisioned instructions are `_shared.md` plus its own brief.
The table is loaded automatically on every run with no extra sync step or instruction.
Changing a term is one `just apply` away.
One word per concept: the table's `Avoid` column names the synonyms that must not be used.
Those include `stage`, `role`, `transition`, `iteration`, `pipeline` and `effort`.
`tests/glossary.test.js` fails `just test` if one reappears in the README, `AGENTS.md`,
`factory/` briefs, `MIGRATION.md`, catalogue skills or script prose.
A new recurring pattern earns a row in that table in the same PR that names it.
