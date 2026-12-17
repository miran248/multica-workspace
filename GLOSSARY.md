# Glossary

Canonical vocabulary for the Change factory. One term per concept: use the term in the left
column, not the words in the right one. `factory/sync.js` embeds this file in every actor's
instructions, and `tests/glossary.test.js` fails if a banned synonym appears in the README,
AGENTS.md or `factory/` briefs. New recurring patterns get a row here in the same PR that names
them — never a second word in a brief or comment.

| Term | Meaning | Avoid |
| --- | --- | --- |
| ticket | the one change issue a project carries; "change ticket" is the same thing | task, work item, card |
| ticket body | the current state of a ticket: request, decisions, plan, evidence, blocked block | ticket description |
| column | a workflow position with a brief; the system columns are `backlog`, `todo`, `blocked`, `done`, `cancelled` | stage, pipeline stage |
| status key | a column's machine key in `config.json` (e.g. `human_triage`) | status id |
| handoff | the handler and instructions a workflow attaches to a column | transition |
| actor | the agent bound to one or more columns or to chat: `general`, `triage`, `spec`, `plan`, `implement`, `review`, `verify`, `merge`, `host`, and the specialists | role |
| seat | the agent identity a run executes as: the chat seat is `general`, the host seat is `host` | — |
| brief | the whole instructions a run follows: `agents/_shared.md` + this glossary + the actor or column instructions | — |
| human column | `human_triage`, `human_implement`, `human_merge`: a ticket waits there for a human | — |
| human gate | `human_implement` and `human_merge`: the human's move is the approval; a comment wakes an agent to answer, not to move the ticket | approval stage |
| human lane | steps only a human may take: owner/admin-reserved operations, secrets, account-level actions | human path |
| lane | the ticket's route choice: `design` (spec + plan) or `fast` (straight to implement) | track |
| risk | the ticket's plan field `low` or `high`; `high` requires verification and a human merge gate | — |
| plan fields | the ticket body's `lane`, `risk`, `deploy`, `verify`, `implement`, `merge_mode`, plus `rollback` when `deploy: yes` | — |
| route | moving a ticket to a column its brief names, or back per a mechanical resume | — |
| preflight | the `merge` column's checks before it touches a PR: exact head, current base, checks green, mergeable | pre-check |
| review round | one findings → `implement` → `review` pass; at most 3, the 4th escalates | iteration, review loop |
| finding | a numbered review item to fix, each naming the input or trigger that breaks without it | nit |
| specialist | `security`, `docs` (and the `research`, `debug`, `scout` actors): mentioned by an actor, reports back, never moves the ticket | subagent, helper |
| escalation | routing a ticket to `human_triage` because the automated path stopped | — |
| host request / host evidence | `## Host request` asks for an out-of-sandbox act (`return:` names the column to resume); `## Host evidence` records the result | host handoff |
| human request / human evidence | `## Human request` asks for a command or act only a human may take (`return:` names the column to resume); a human comment supplies `## Human evidence` | human handoff |
| blocked block | `## Blocked` in the ticket body, naming the owner, the reason and the `return:` column that resumes the ticket | blocker note |
| factory guard | the one-shot `[factory-guard]` wakeup on `task.failed`/`task.cancelled`; a guard run retries the column once, then escalates | retry rule, failure hook |
| wakeup | a persisted Multica rule (`event`, `condition` or `at`) that starts a run later | wake-up |
| sweep | the hourly `Factory sweep` autopilot audit of in-flight tickets | heartbeat, patrol |
| factory sync | the daily `Factory sync` autopilot that syncs the workspace from the newest release tag, never `main` | nightly sync, catalog sync |
| workflow | the `Change` workflow object: its ordered columns and their handoffs | pipeline |
| project binding | a project switched to the Change workflow via `projects` in `config.json` or `--project` | project assignment |
| runtime / provider | the Multica runtime and its provider (`pi` for sandboxed actors, `dsh` host runtime with computer-use for `general` and `host`) | executor |
| model / thinking level / concurrency cap | the actor's settings: model id, `thinking_level` (`low`, `high`, `max`), `max_concurrent_tasks` (1–50) | effort |
| catalogue skill / factory-local skill | a skill shipped in `skills/` with provenance in `skills/manifest.json` and `NOTICE`, or one in `factory/skills/` | plugin |
| mention link / real link | in Multica `[MIR-1](mention://issue/<id>)`; on GitHub `<app-url>/<slug>/issues/MIR-1`; commit, PR title and branch carry the bare key | — |
| retire | the `--retire` migration from the legacy Factory: rebinds projects, deletes its workflow/autopilot/labels and archives its agents | — |
