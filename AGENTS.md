# multica-workspace

This repository declares and provisions the one-ticket Change factory for a Multica workspace.
Its working-tree files contain no workspace identity, owner, runtime ID, personal email or private project name.
The sync derives all of them from the live platform, so keep the repository anonymous.

## Knowledge

- Factory behaviour, usage and boundaries: [factory/README.md](factory/README.md)
- The declaration itself: [factory/config.json](factory/config.json), `factory/agents/`,
  `factory/columns/`, `factory/skills/`, `factory/sync.md`
- Catalogue skills: `skills/` (provenance in `skills/manifest.json` and `NOTICE`)
- Vocabulary: the `## Vocabulary` section of
  [factory/agents/_shared.md](factory/agents/_shared.md). It names the canonical term for every
  factory concept and is provisioned into every actor's instructions automatically.
- Legacy migration: [MIGRATION.md](MIGRATION.md)
- Release notes: [CHANGELOG.md](CHANGELOG.md)

## Plain language

All human-readable prose in this repository follows plain-language rules derived from ISO 24495-1:2023.
The rules also borrow structure rules from ISO/IEC/IEEE 26514:2022 and WCAG 2.2.
They apply to briefs, columns, skills, docs, ticket bodies, comments and replies.
They also apply to human-facing script help, error and instruction text.
Machine-consumed strings stay byte-identical: headers, markers, status keys, outcome tokens,
field keys, commands, flags, paths, mention forms and the commit and PR title convention.
When two rules conflict, follow the shared brief's `## Rule precedence` order in
[factory/agents/_shared.md](factory/agents/_shared.md).

### Principles

- **Relevance:** readers get what they need for the work. Remove detail that does not change a decision or action.
- **Findability:** readers can find the rule or fact quickly. Use descriptive headings and put the action first.
- **Comprehensibility:** readers understand the text on first read. Use short sentences, common words and consistent terms.
- **Usability:** readers can act on the text. Name the exact command, route, gate or evidence the reader needs.

### Companion rules

- Keep one topic per section, and make the first sentence state what the section covers.
- Write instructions in command form, and put a constraint before the step it restricts.
- Use one term for one concept from the `## Vocabulary` table, and define a new term there once.
- Use consistent labels for the same thing, and use semantic headings and lists for structure.
- Cross-reference a rule's home instead of copying it.

### Reading checks

- There is no reading-level index gate.
- A fresh-reader spot check answers what is true now, what was decided and what the reader must do next.

### Ticket bodies, comments and replies

Every prose block starts with what is true now, what was decided and what you must do next.
Bullet-list blocks such as `## Fields`, `## Baseline`, `## Amendments`, `## Acceptance` and `## Review state` keep their list shape.
Put any required action or human gate first.
For the three action blocks that move the ticket on return (`## Waiting`, `## Host request` and
`## Human request`), lead with the exact action and the `return:` line.
`## Blocked` is a wait marker with no `return:` line and no route.
Keep the ticket body as current truth, and supersede old text in place.
History stays in git and the issue thread, while recorded evidence keeps its point-in-time fact.

### Status and citations

These rules are original wording, not copied standard text.
The repository is not certified under ISO 24495-1, and no claim of certification is made.
Say "derived from ISO 24495-1", never "certified compliant".
`tests/plain-language.test.js` enforces the ticket-body template shape, semantic headings
in longer files, this rulebook's single home, the markdown walker's daemon-sidecar skip,
runtime-block stripping and the no-certification rule.
`README.md` and `factory/README.md` point here.

## Conventions

- Commit subjects and PR titles follow the shared brief's commit and PR title convention in
  [factory/agents/_shared.md](factory/agents/_shared.md).
  The subject and title carry the bare ticket key and satisfy the target repository's release convention.
  One PR is one squash commit whose subject is the PR title. Preserve history.
- Factory ticket status is owned by factory actors under the shared brief's ticket-closure and
  PR-automation rule. That rule also covers the persistent `pr-merged` watcher and the squash-aware
  already-merged check and readback. PR auto-complete is off on every ticket, and a merged linked PR
  has no other default side effect.
- Keep the repository anonymous in code, tests and docs. Use no live UUIDs, personal email or user
  name, home path, private repository name or private project name. That rule covers working-tree
  files only: git commit metadata keeps the configured author identity, history is preserved and the
  identity is never changed.
- Use CodeGraph for code discovery before `grep` or reading files: the `codegraph` MCP server
  when bound, otherwise the `codegraph` CLI; `grep`/`read` only for non-code files, and always
  read the exact file before editing. Only `.codegraph/.gitignore` is committed; never add
  `.codegraph/` to the root `.gitignore`.
- Repository hygiene follows the shared brief. CodeGraph's hygiene applies on the first interaction
  with a target repository. The Change factory contract for repository knowledge applies in any change
  touching a target repository, not only the first interaction.

  Under that contract, a target repository's live knowledge lives in its `AGENTS.md` and `README.md`.
  The only linked knowledge exceptions are a migration runbook and release notes.
  Fold live knowledge into `AGENTS.md` and `README.md`, including `GLOSSARY.md`, stale `docs/` trees,
  indexes and duplicated docs. Inline record conclusions in `AGENTS.md` as current rules and delete
  the old files instead of keeping linked archives. Git history preserves them, and old conclusions
  must be re-derived or tested rather than trusted. Keep cleanup bounded to the knowledge surface and
  its links, and do not create per-repository tickets to retrofit it.

  This repository is the factory itself. Its live knowledge is this file, `README.md`, and the factory
  sources linked under `## Knowledge`: `factory/README.md`, `factory/config.json`, the declaration
  under `factory/` and `skills/`, and the canonical `## Vocabulary` in `factory/agents/_shared.md`.
  `MIGRATION.md` and `CHANGELOG.md` are its migration runbook and release notes exceptions.

  Respect a target repository's own documentation contract by default. Applying the Change factory
  contract is opt-in. The ticket's Request or Decisions, or any human decision at any time while the
  ticket is active, can make or change that choice. It needs no separate permission step. That can
  happen in chat, on the ticket or by a direct body edit. Respecting the repository's own contract
  remains the explicit escape hatch a ticket can request.
- The repository runs no CI: `npm test` is the check, so run it before delivery.
  Tests never touch a live workspace.
  `tests/factory-sync.test.js` drives `factory/sync.js` against a stateful fake `multica`.
  `tests/mcp-assign.test.js` drives the human-lane recipe against a multi-workspace fake `multica`.
  `tests/flow.test.js` drives `factory/flow.js` (`route`, `field`, `baseline`, `wake`, `guard`) and its pure tables.
  `tests/ops.test.js` drives `factory/ops.js` (`guard` and `retry`) against a fake `multica`.
  `tests/glossary.test.js` rejects banned synonyms from the vocabulary table.
  `tests/prose.js` provides the recursive markdown walker `markdownSurfaces`, the documented
  root-level daemon-sidecar path matcher `isDaemonSidecarPath`, the run-root working-`AGENTS.md`
  `MULTICA-RUNTIME` block stripper `stripRuntimeBlock` and the script-prose reader `readScriptProse`.
  The plain-language and glossary checks use the walker, stripper and script-prose reader.
  The consistency check uses the walker, stripper and sidecar matcher.
  The config check uses only `isDaemonSidecarPath`.
  `tests/config.test.js` checks the declaration invariants.
  It also checks the zero-dependency posture, catalogue manifest, release metadata and declaration file sets.
  `tests/consistency.test.js` rejects actor-description, skill-binding, brief pointer-binding
  and shared-brief drift.
  It also enforces the shared-rule pointers and one-home checks.
  It also checks local links, documented commands, repository anonymity and the checkout modes
  rule's single home and pointers.
  It covers the precedence order, baseline, amendments, acceptance criteria, review state,
  collector protocol and `just baseline check <ticket>`.
  It also rejects prose that tells a specialist to mention its invoker and asserts the specialist
  briefs, the `review` skill and the `review` column point only at the collector protocol.
  `tests/plain-language.test.js` enforces the ticket-body template shape, semantic headings
  in longer files, the rulebook's single home, the markdown walker's daemon-sidecar skip,
  runtime-block stripping and the no-certification rule.
- The canonical factory rules live once in [factory/agents/_shared.md](factory/agents/_shared.md).
  They cover active tickets, idling statuses derived by declaration, live plan fields, human gates,
  field-to-route substitution, checkout modes, guardrails and exact-head check evidence,
  the factory guard, persistent PR watchers and native relation wakeups, and stopping and waiting.
  They also cover the rule precedence order, baseline, amendments, acceptance criteria, review
  state and the collector protocol.
  Column and actor briefs point at them.
- The live `merge` field defaults to `agent`. Only `merge: human`, set with
  `just field <ticket> set merge human --reason <text>`, routes a merge outcome to `human_merge`.
  `merge: agent` lets the `merge` actor land a verified change autonomously.
  `risk: high` deepens verification rather than routing to the human gate.
  `verify` defaults to `yes` for any ticket with executable behaviour. Docs/config-only tickets may
  opt out with a stated reason. Verification is the trust gate for autonomous merging.
- The guard's canonical `[factory-guard]` instruction has one home in the shared brief.
  `general` arms it through the `change` skill at capture, before the first `triage` run.
  A human arms a ticket they cut with `just guard <ticket-id>`.
  `triage` ensures and reuses that guard through the same recipe.
  The shared brief also holds the workflow-mandated mutation authorization: arming the factory guard,
  recording a decision and retrying a failed column need no separate confirmation.
- The shared brief sets no numeric step budgets. Non-convergence is actor-judged and escalates to
  `human_triage` when the same failure or finding recurs without progress. Never retry an identical
  failure in a loop.
- Factory routes and wakeups are deterministic. `factory/flow.js` owns the pure route table and
  field-to-route substitution behind `just route <ticket> <outcome>`. It also owns the validated
  fields-block writer behind `just field <ticket> set <key> <value> --reason <text>`. The pure
  desired-wakeup table behind the wakeup reconciler `just wake <ticket>` lives there too.
  `just route` calls that reconciler after every move. The failure guard is the `guard` row, and
  `just guard <ticket-id>` remains its alias. `just baseline capture <ticket>
  [request-decisions|plan-acceptance|both]` records a missing baseline digest (default `both`) and
  refuses an unrecorded edit. `just baseline check <ticket>` verifies the baseline chain, amendment
  rows and acceptance criteria. The `spec` `go-*` route captures `request-decisions`, the `plan`
  `complete` route captures `plan-acceptance`, and the fast lane's `implement` route captures both on
  the `green` handoff; the implement column also captures both manually before editing. `review`,
  `verify` and `merge` preflight run `just baseline check`.
  The `merge` route adds `base-merged-clean` for an equal stable patch-id with green checks.

  The Change workflow has no `blocked` step and the route table has no `blocked` outcome or
  `unblocked` return.
  The pure desired-wakeup table, relation waits and legacy watcher-row cleanup follow the shared
  brief's `Persistent PR watchers and native relation wakeups` rule. Every generated wakeup
  instruction starts with a `[factory-wakeup:<name> authority=wakeup|column]` header under the
  shared brief's run-authority table. Column and actor briefs name outcome tokens instead of status
  keys or raw wakeup commands.

- `just route` fails closed on a missing or ambiguous fields block. It scopes return tokens to their
  return-capable column, validates return columns and reapplies substitution. It no-ops a stale
  conflict or closure wakeup on a terminal or advanced ticket. `just wake` respects circuit-breaker
  pauses, re-arms drifted watcher pauses, removes expiry drift and ignores unknown rule names.
  `tests/flow.test.js` covers the route table, desired-wakeup table and fake-`multica` convergence.
  It covers a second-run no-op, persistent PR watchers, legacy relation row cleanup, duplicate and
  stale cleanup, stale wakeup refusal, one guard, the check-in branch, the integration-parent guard
  and child closure.
- Deterministic guardrails and exact-head check evidence follow the shared brief's guardrails and
  check evidence rule, which defines `guardrail`. The step briefs and the `review` skill point at
  that one rule, and `tests/consistency.test.js` keeps its definition single-homed.
- An integration parent is an optional integration target inside the normal Change flow with no
  new column or actor. The canonical contract lives in
  [factory/agents/_shared.md](factory/agents/_shared.md). The method lives in the factory-local
  `integration-parent` skill bound to `general` `triage` `spec` `plan` `implement` `review`
  `verify` `merge` and `rollout`.
  An epic is a planning unit in the destination hierarchy; an integration parent is the change
  ticket that integrates its child tickets.
- Repository checkout modes follow the shared brief's `## Checkout modes` rule in
  [factory/agents/_shared.md](factory/agents/_shared.md). A run works in either a shared in-place
  checkout or a managed task workdir. The `triage` column brief owns the branch procedure and
  `factory/sync.md` owns the sync prompt.
- The factory's human-decision flow is the shared brief's waiting rule: pause with a `## Waiting`
  block and route the ticket to `human_reply`. Platform agent question cards (`multica issue question
  ask`) are scoped out of the factory briefs for now, even though the pinned Multica CLI 0.17.4 ships
  the command. The comparison of the two flows and what a later switch would require live in
  [factory/README.md](factory/README.md).
- Project destinations live in the `Project destinations` workspace doc folder. A project has at
  most one `Project destination: <project title>` doc, with `Initiative: <title>` docs and split
  `Epic: <title>` docs in the same folder. The factory-local `project` skill creates or updates the
  doc when a human invokes it in chat, and owns the method. The destination folder and doc are
  workspace-visible. The project `description` carries a `Destination doc: <doc-id>` line written
  with `multica project update`.
- One word per concept: use the terms in the `## Vocabulary` table of
  [factory/agents/_shared.md](factory/agents/_shared.md) in briefs, columns, comments and docs.
  Never coin a synonym for an established term. Every actor's provisioned instructions include
  `_shared.md`, so the table loads on every run. A new recurring pattern earns a row in that table
  in the same PR that names it.
- `factory/sync.js` uses pure Node stdlib and the `multica` CLI. It plans by default, writes only
  with `--apply`, reads every write back and converges to zero operations on a second run.
  It reads each actor's full details through `multica agent get <id>` because `multica agent list`
  rows omit `instructions`.
  Project bindings come only from `--project`, and every named project is preflighted before any write.
  It never calls the human-only `agent mcp add` or `agent mcp enable`.

  Every declared workspace MCP server in `mcp_servers` (`codegraph`) resolves from the live
  `workspace mcp list`. A missing library entry refuses before any write and names the human lane.
  An existing declared actor whose declared assignment is missing or disabled also refuses before any
  write and names the human-run recipe `just mcp-assign`. Plan and apply output report newly created
  actors for that recipe.

- `--apply` converges workspace skills to the declared catalogue and removes Change columns from the
  workspace `Default` workflow, which still accepts every status. Autopilot enabled or disabled
  status is owned in the workspace and never changed by sync.
- The factory-local `change` skill is bound only to `general`.
  The factory-local `idea` skill is bound only to `general` and lives in
  `factory/skills/idea/SKILL.md`.
  It formalizes a change across turns in the same chat through a per-turn formal reply.
  Each settled decision uses the cleaned decision-entry form from the `grilling` skill's
  decision ledger, and capture writes those entries straight into the ticket body's
  `## Decisions` block.
  The `grilling` skill is bound to `general` `spec` `plan` `implement` `review` `verify` `merge`
  and `rollout`.
  It labels each question with its round number (`rN`) and question number (`QN`), such as
  `r1 Q1`, so a label stays unique across rounds.
  The shared brief's asking rule owns how an actor asks another agent or a human, with the
  `grilling` method in `skills/grilling/SKILL.md`.
  The factory-local `review` skill is bound to `general` and `review`.
  The factory-local `integration-parent` skill is bound to `general` `triage` `spec` `plan`
  `implement` `review` `verify` `merge` and `rollout`.
  The factory-local `project` skill is bound to `general` `spec` `plan` and `review`, and owns the
  destination-doc method.

  The factory-local `rework` skill is bound to `general` `plan` `implement` and `review`.
  The factory-local `rework-target` skill is bound to `general` `spec` `plan` `implement`
  `verify` and `quality`, and owns the method for imposed extreme targets.
  The factory-local `audit-context` skill is bound to `general` `plan` `implement` `review` and
  `docs`, and owns the method for auditing agent-facing claims, resolving conflicts between them and
  replacing mechanically enforceable rules with checks.
  Skills bind only through `factory/config.json` (`skills[].agents`). Unbound catalogue skills are
  deleted rather than kept. A skill is an explicit, invocable method bound to the actors that need it
  and to `general`, so the same method can run in chat before a ticket exists. A column or actor brief
  names the skill instead of restating its method.
- `factory/mcp-assign.js` is the human-lane workspace MCP assignment recipe (`just mcp-assign`, or
  `just mcp-assign-plan` to preview). Run it with a human or owner `multica` credential. By default
  it discovers every workspace visible to `multica workspace list`. It can also take workspace names
  or IDs as arguments. It hardcodes no workspace or server ID.

  It resolves each declared `mcp_servers` name from each workspace's live `workspace mcp list` and
  fails clearly when one is missing. It idempotently adds missing assignments enabled and enables
  disabled ones for every actor from live `agent list` and `agent mcp list`. It leaves enabled
  assignments alone and reports per workspace and actor. A repeat run is a no-op.
- `factory/ops.js` backs `just retry <ticket-id>` and the `just guard <ticket-id>` alias.
  `guard` delegates to the guard row of the wakeup reconciler in `factory/flow.js`.
  That reconciler writes the canonical `[factory-wakeup:guard authority=wakeup] [factory-guard]`
  instruction from its one home in `factory/agents/_shared.md`. It ensures the ticket carries exactly
  one enabled persistent continuous `task.failed,task.cancelled` event wakeup targeting the live
  `triage` actor. It creates one when absent, converges or re-enables an existing guard in place,
  deletes duplicates and reads back the result.
  The canonical guard instruction uses `multica issue wakeup checkin` only in the branch where
  another run is already active, the guard has nothing to report and the run's `[WAKEUP]` block
  offers the exact command; when it does not offer the command, the guard re-arms and posts one
  short comment. Condition rules and branches a person must act on never call it.
- `retry` posts the canonical retry comment with an explicit mention link to the ticket's current
  agent assignee and refuses a non-agent assignee. It defaults to marker
  `[factory-guard:<status key>]` from the ticket's status key and message
  `Retry this column's step after the failed run.`. Optional `--marker`, `--message` and `--parent
  <comment-id>` override the marker or message or reply under that comment thread. That default
  marker is what the canonical guard instruction recognises as the column's retry.
- Both obey Multica CLI 0.17.4's workdir-only file rule. `guard` passes the canonical instruction with
  the native `--instruction` flag instead of writing an external temp file. `retry` writes its
  comment body to a unique temporary file inside the current working directory and removes it after
  the CLI call, also on failure.
- Read-only specialists (`research`, `scout`, `security`, `docs`, `quality`) have no column.
  They report findings and never edit files or move the ticket.
- The `debug` specialist also has no column and never moves the ticket. It works read-only unless the
  invoking brief explicitly asks for a fix in the working tree.
- When `review` invokes a specialist, its report follows the shared brief's `## Collector protocol`.
- The `quality` specialist checks each touched surface against its quality bar, a named comparable
  reference or measurable threshold. It reports concrete gaps or says explicitly when no meaningful
  bar exists. `review` invokes every specialist whose catalog description matches a domain the diff
  touches, including `quality` alongside `docs` and `security`. It waits for their reports before
  deciding.

## Plain-language maintenance

The rulebook above is the single home for the plain-language rules.
Change it there, update its test and point other docs at it.
