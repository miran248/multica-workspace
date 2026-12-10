# Migration ledger

`migrations/changelog.jsonl` is an optional, append-only ledger of changes a name-keyed sync
cannot infer. One JSON object per line, applied in order before anything is compared:

```json
{"kind":"rename","entity":"label","from":"ready-for-agent","to":"agent-ready"}
{"kind":"retire","entity":"label","name":"in-use","note":"detach after the migration"}
{"kind":"retire","entity":"autopilot","name":"Legacy sweep","workspaces":["your-workspace"]}
{"kind":"retire","entity":"autopilot","name":"Nightly digest","workspaces":["*"]}
{"kind":"map","entity":"workflow","name":"Factory","map":{"in_progress":"agent_progress"},"note":"the work columns carry their own name"}
```

- `entity` is `agent`, `autopilot`, `label`, `skill`, `squad` or `workflow`.
- `rename` keeps the live object's identity; `retire` authorizes a guarded deletion.
- `map` moves the issues off a workflow step the catalog drops: `name` is the workflow, each `map`
  key the dropped status key and each value the key it moves to. The write passes the pairs as
  `--map old=new`, the plan carries them so `--dry-run` shows the move, and the read-back refuses a
  run where an issue still holds a dropped key — the platform moves them itself.
- `workspaces` limits an event to named workspace slugs, or to `["*"]` when the title renders
  identically in every workspace; the anonymous catalog cannot name a consumer slug. Autopilot
  events always require it because the same title exists in every workspace.
- Validation is offline and fails closed: a rename whose target is neither declared nor
  renamed later, or whose source is still declared, blocks every run; so does a `map` whose target
  no step declares or a later event maps, whose source a step still declares, and a workflow write
  that drops a step no live `map` event covers.
- Once every workspace has passed an event, delete the line. Git keeps the audit.

The file is absent until the first event is needed.
