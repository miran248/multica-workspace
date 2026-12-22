# multica-workspace

This repository declares and provisions the one-ticket Change factory for a Multica workspace. It
contains no workspace identity, owner, runtime ID, personal email or private project/repository
name; the sync derives all of them from the live platform. Keep it that way.

## Knowledge

- Factory behaviour, usage and boundaries: [factory/README.md](factory/README.md)
- The declaration itself: [factory/config.json](factory/config.json), `factory/agents/`,
  `factory/columns/`, `factory/skills/`, `factory/sweep.md`, `factory/sync.md`
- Catalogue skills: `skills/` (provenance in `skills/manifest.json` and `NOTICE`)
- Vocabulary: the `## Vocabulary` section of
  [factory/agents/_shared.md](factory/agents/_shared.md) — the canonical term for every factory
  concept, provisioned into every actor's instructions automatically
- Legacy migration: [MIGRATION.md](MIGRATION.md)
- Release notes: [CHANGELOG.md](CHANGELOG.md)

## Conventions

- Commit subjects and PR titles follow the shared brief's commit and PR title convention in
  [factory/agents/_shared.md](factory/agents/_shared.md): the target repository's release/commit
  convention plus the bare ticket key, as one squash commit whose subject is the PR title.
  Preserve history.
- Factory ticket status is owned by factory actors under the shared brief's ticket-closure and
  PR-automation rule, which also covers the persistent `pr-merged` watcher and the squash-aware
  already-merged check and readback: PR auto-complete is off on every ticket, and a merged linked
  PR has no other default side effect.
- Keep the repository anonymous in code, tests and docs: no live UUIDs, no personal email or user
  name, no home path, and no private repository or project name.
- Use CodeGraph for code discovery before `grep` or reading files: the `codegraph` MCP server
  when bound, otherwise the `codegraph` CLI; `grep`/`read` only for non-code files, and always
  read the exact file before editing. Only `.codegraph/.gitignore` is committed; never add
  `.codegraph/` to the root `.gitignore`.
- Repository hygiene follows the shared brief: CodeGraph's hygiene applies on the first interaction,
  and the Change factory contract for repository knowledge applies in any change touching a target
  repository. Under that contract a target repository's live project and domain knowledge lives in
  its `AGENTS.md` and `README.md` — the only linked knowledge exceptions are a migration runbook
  and release notes — with no `GLOSSARY.md`, stale `docs/` tree, index, duplicated docs or linked
  archive; point-in-time record conclusions are inlined in `AGENTS.md` as current rules and their
  files deleted, and cleanup stays bounded to the knowledge surface and its links. This repository
  is the factory itself: its live knowledge is this file, `README.md`, and the factory sources
  linked under `## Knowledge` — `factory/README.md`, `factory/config.json`, the declaration under
  `factory/` and `skills/`, and the canonical `## Vocabulary` in `factory/agents/_shared.md` — with
  `MIGRATION.md` and `CHANGELOG.md` as its migration runbook and release notes exceptions. Respect
  a target repository's own documentation contract by default; applying the Change factory contract
  is opt-in. The choice can be made or changed by the ticket's Request or Decisions, or by any
  human decision at any time while the ticket is active — in chat, on the ticket or by a direct
  body edit — with no separate permission step; respecting the repository's own contract remains
  the explicit escape hatch a ticket can request.
- The repository runs no CI: `npm test` is the check, run it before delivery. Tests never touch a
  live workspace; `tests/factory-sync.test.js` drives `factory/sync.js` against a stateful fake
  `multica`, `tests/mcp-assign.test.js` drives the human-lane recipe against a multi-workspace
  fake `multica`, `tests/flow.test.js` drives `factory/flow.js` (`route`, `field`, `wake`,
  `guard`) and its pure route/wakeup tables, `tests/ops.test.js` drives `factory/ops.js` (`guard`
  and `retry`) directly against a fake `multica`, `tests/glossary.test.js` rejects banned synonyms
  from the shared brief's vocabulary table, `tests/config.test.js` checks the declaration
  invariants, and `tests/consistency.test.js` rejects actor-description, skill-binding and
  shared-brief drift and enforces the shared-rule pointers and one-home checks.
- The canonical factory rules — active tickets, idling statuses derived by declaration, live plan
  fields, human gates, field-to-route substitution, guardrails and exact-head check evidence, the
  factory guard, persistent PR and relation watchers and stopping and waiting — live once in
  [factory/agents/_shared.md](factory/agents/_shared.md); column and actor briefs point at them.
  The live `merge` field defaults to `agent`: only `merge: human`, set with `just field <ticket>
  set merge human --reason <text>`, routes a merge outcome to `human_merge`, while `merge: agent`
  lets the `merge` actor land a verified change autonomously; `risk: high` deepens verification
  rather than routing to the human gate, `verify` defaults to `yes` for any ticket with executable
  behaviour (docs/config-only tickets may opt out with a stated reason), and verification is the
  trust gate for autonomous merging.
  The guard's canonical `[factory-guard]` instruction has one home there, is armed at ticket
  capture before the first `triage` run (`general` through the `change` skill, a human with
  `just guard <ticket-id>`) and is ensured and reused by `triage` through the same recipe; the
  workflow-mandated mutation authorization (arming the factory guard, recording a decision and
  retrying a failed column without a separate confirmation) lives there too. The shared brief sets
  no numeric step budgets: non-convergence is actor-judged and escalates to `human_triage` when the
  same failure or finding recurs without progress; never retry an identical failure in a loop.
- Factory routes and wakeups are deterministic: `factory/flow.js` owns the pure route table and
  field-to-route substitution (`just route <ticket> <outcome>`), the validated fields-block writer
  (`just field <ticket> set <key> <value> --reason <text>`), and the pure desired-wakeup table
  behind the wakeup reconciler (`just wake <ticket>`, also called by `just route` after every move
  and by the hourly sweep for in-flight tickets). The failure guard is the `guard` row
  (`just guard <ticket-id>` remains its alias), and the persistent PR and relation watchers, the
  status-agnostic stale-safe rework and closure routes, and the non-GitHub conflict fallback
  follow the shared brief's persistent PR and relation watcher rule; the hourly sweep prompt owns
  the operational fallback. Every generated wakeup instruction starts with a
  `[factory-wakeup:<name> authority=wakeup|column]` header under the shared brief's run-authority
  table; column and actor briefs name outcome tokens instead of status keys or raw wakeup
  commands. `just route` fails closed on a missing or ambiguous fields block, scopes return tokens
  to their return-capable column, validates return columns and reapplies substitution, and no-ops
  a stale rework or closure wakeup on a terminal or advanced ticket; `just wake` respects
  circuit-breaker pauses, re-arms drifted watcher pauses, removes expiry drift, and ignores unknown
  rule names. `tests/flow.test.js`
  covers the route table, desired-wakeup table and fake-`multica` convergence (second run no-op,
  persistent PR/relation watchers, duplicate and stale cleanup, stale wakeup refusal, one guard,
  the integration-parent guard and child closure).
- Deterministic guardrails and exact-head check evidence follow the shared brief's guardrails and
  check evidence rule, which defines `guardrail`; the step briefs and the `review` skill point at
  that one rule, and `tests/consistency.test.js` keeps its definition single-homed.
- An integration parent is an optional, thin epic under the normal Change flow with no new column
  or actor. The canonical contract lives in
  [factory/agents/_shared.md](factory/agents/_shared.md) and the method in the factory-local `epic`
  skill bound to `general` `triage` `spec` `plan` `implement` `review` `verify` `merge` and
  `rollout`.
- The factory's human-decision flow is the shared brief's waiting rule: pause with a `## Waiting`
  block (`return:` names the waiting column) and route the ticket to `human_reply`; platform agent
  question cards (`multica issue question ask`) are scoped out of the factory briefs for now. The
  comparison of the two flows and what switching to platform-native question cards would require
  live in [factory/README.md](factory/README.md).
- One word per concept: use the terms in the `## Vocabulary` table of
  [factory/agents/_shared.md](factory/agents/_shared.md) in briefs, columns, comments and docs;
  never coin a synonym (`stage`, `role`, `transition`, `iteration`, `pipeline`, `effort`, ...)
  for an established term. Every actor's provisioned instructions include `_shared.md`, so the
  table is loaded automatically on each run; a new recurring pattern earns a row in that table in
  the same PR that names it.
- `factory/sync.js` is pure Node stdlib + the `multica` CLI: plan by default, write only with
  `--apply`, read every write back, and converge to zero operations on a second run. Project
  bindings come only from `--project` and are preflighted before any write; it never calls the
  human-only `agent mcp add`/`enable`: every declared workspace MCP server in `mcp_servers`
  (`codegraph`) is resolved from the live `workspace mcp list`, a missing library entry refuses
  before any write naming the human lane, and an existing declared actor whose declared assignment
  is missing or disabled refuses before any write naming the human-run recipe `just mcp-assign`
  (newly created actors are reported for that recipe in plan/apply output); `--apply` converges
  workspace skills to the declared catalogue and removes Change columns from the workspace `Default`
  workflow, which still accepts every status. Autopilot enabled/disabled status is owned in the
  workspace and never changed by sync.
- `factory/mcp-assign.js` is the human-lane workspace MCP assignment recipe (`just mcp-assign`, or
  `just mcp-assign-plan` to preview): run with a human/owner `multica` credential, it discovers
  every workspace visible to `multica workspace list` by default or only the workspace names/IDs
  passed as arguments, hardcodes no workspace or server ID, resolves each declared `mcp_servers`
  name from each workspace's live `workspace mcp list` (failing clearly when missing), and
  idempotently adds missing assignments enabled and enables disabled ones for every actor from
  live `agent list` and `agent mcp list`, leaving enabled assignments alone and reporting per
  workspace/actor with a repeat run as a no-op.
- `factory/ops.js` backs the `just retry <ticket-id>` recipe and the `just guard <ticket-id>`
  alias: `guard` delegates to the guard row of the wakeup reconciler in `factory/flow.js`, which
  writes the canonical `[factory-wakeup:guard authority=wakeup] [factory-guard]` instruction from
  its one home in `factory/agents/_shared.md` and ensures the ticket carries exactly one enabled
  persistent continuous `task.failed,task.cancelled` event wakeup targeting the live `triage` actor (creating it
  when absent, converging or re-enabling an existing guard in place and deleting duplicates,
  reading back the result); `retry` posts the canonical retry comment with an explicit mention link
  to the ticket's current agent assignee and refuses a non-agent assignee. It defaults to marker
  `[factory-guard:<status key>]` from the ticket's status key and message `Retry this column's step
  after the failed run.`, with optional `--marker`, `--message` and `--parent <comment-id>` (reply
  under that comment thread); the default marker is what the canonical guard instruction recognises
  as the column's retry. Both obey Multica CLI 0.17.0's workdir-only file rule: `guard` passes the
  canonical instruction with the native `--instruction` flag instead of writing an external temp
  file, and `retry` writes its comment body to a unique temporary file inside the current working
  directory and removes it after the CLI call (also on failure).
- Read-only specialists (`research`, `scout`, `security`, `docs`, `quality`) have no column: they
  report findings and never edit files or move the ticket. The `debug` specialist also has no
  column and never moves the ticket; it works read-only unless the invoking brief explicitly asks
  for a fix in the working tree. The `quality` specialist checks each touched surface against its
  quality bar — a named comparable reference or measurable threshold — and reports concrete gaps
  or says explicitly when no meaningful bar exists; `review` invokes every specialist whose catalog
  description matches a domain the diff touches, including `quality` alongside `docs` and
  `security`, and waits for their reports before deciding.
- Skills bind only through `factory/config.json` (`skills[].agents`); unbound catalogue skills are
  deleted rather than kept. A skill is an explicit, invocable method bound to the actors that need
  it and to `general`, so the same method can be invoked in chat before a ticket exists and called
  by a column brief instead of restated. The factory-local `change` skill is bound only to
  `general`; the factory-local `idea` skill is bound only to `general` and lives in
  `factory/skills/idea/SKILL.md`; and the factory-local `review` skill is bound to `general` and
  `review`. Universal rules (including the host boundary) live in
  `factory/agents/_shared.md`, the actor's identity/boundaries in `factory/agents/<actor>.md`, and
  the step's procedure and routes in `factory/columns/<key>.md`; a rule keeps one home and other
  briefs point at it rather than restating it.
