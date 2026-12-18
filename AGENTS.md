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

- Use Conventional Commits: `type(scope): description`, optional `!` for breaking changes. One PR
  is one squash commit and the PR title is the subject; the squash appends `(#N)`.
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
  fake `multica`, `tests/glossary.test.js` rejects banned synonyms from the shared brief's
  vocabulary table, and `tests/consistency.test.js` rejects actor-description, skill-binding and
  shared-brief drift and covers the active-ticket, idling-status, overridable-gate and
  field-revision rules.
- Active tickets are the unit of adaptation: while a ticket is active its actors may change
  whatever the change needs (`## Request`, `## Decisions`, `## Plan`, non-goals, fields block,
  repository and PR) without asking a human first; human permission is reserved for the human lane.
  An **idling status** is a column where a ticket waits for a human or an external trigger rather
  than an agent's next step: `backlog`, `todo`, `blocked`, `human_triage`, `human_implement` and
  `human_merge` (`done` and `cancelled` are terminal, not idling). Any activity of any kind on
  the ticket — a ticket comment, a human decision in chat, a PR discussion or update, a direct
  body edit, or a wakeup event such as a child closing, a dependency finishing, access being
  granted or missing input being supplied — makes a ticket idling in any column an active ticket:
  the actor woken by that activity records the decision in place in the ticket body and routes
  the ticket to the next step its brief names, carrying out the decided step, not leaving it
  parked for a second move; a human decision can enter at capture in `## Request`, and any later
  activity while the ticket is active alters it. The fields block is live state any column may
  revise in place with a one-line reason (triage's values are starting defaults, a human override
  is applied in place), the human gates (`human_implement` for `implement: human`, `human_merge`
  for `risk: high`) are default routes rather than locks and remain approval gates, and activity
  on an idling gate ticket still routes to the next step it implies, or records an answer and
  routes back to that human column. In chat `general` may edit or comment on any active ticket
  and record a human's chat decision on it directly, routing an idling ticket to the next step the
  decision implies while leaving a human gate's approval move to the human, never implementing in
  chat and never writing an assignee. These rules live once in `factory/agents/_shared.md`;
  column and actor briefs point at them.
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
- Skills bind only through `factory/config.json` (`skills[].agents`); unbound catalogue skills are
  deleted rather than kept. A skill is an explicit, invocable method bound to the actors that need
  it and to `general`, so the same method can be invoked in chat before a ticket exists and called
  by a column brief instead of restated. Universal rules (including the host boundary) live in
  `factory/agents/_shared.md`, the actor's identity/boundaries in `factory/agents/<actor>.md`, and
  the step's procedure and routes in `factory/columns/<key>.md`; a rule keeps one home and other
  briefs point at it rather than restating it.
