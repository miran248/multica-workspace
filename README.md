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
  carries out that decided step, or moves the ticket directly.
- `human_implement` and `human_merge` are human gates: the human's move is the approval itself.
- `host` handles any out-of-sandbox act requested with a `## Host request` block and returns the
  ticket to the requesting column's `return:` key; `rollout` is the deploy step only when
  `deploy: yes`.
- `blocked` is parking with a `## Blocked` block naming the owner and `return:` column; the
  assignee resumes there when the blocker clears.

## Layout

- `factory/` — the Change factory declaration:
  - `config.json` — workflow columns, actors (model and `thinking_level`), skills and autopilots.
  - `columns/*.md` — each column's instructions; `{{status:<key>}}` tokens name its allowed
    destination columns.
  - `agents/_shared.md` + `agents/*.md` — the agent-level shared contract and each actor's brief.
  - `skills/change/`, `skills/review/` — factory-local skills.
  - `sweep.md`, `sync.md` — the scheduled liveness sweep and factory sync prompts.
  - `sync.js` — idempotent, autonomous provisioner (pure Node stdlib + the `multica` CLI).
  - `README.md` — the factory's behaviour, usage and boundaries.
- `skills/` — the catalogue skills the factory binds; `skills/manifest.json` and `NOTICE` record
  their provenance.
- `GLOSSARY.md` — the canonical vocabulary, embedded into every actor's instructions and checked
  by `npm test`.
- `tests/factory-sync.test.js` — offline plan, apply, convergence and `--retire` tests against a
  fake `multica`; `tests/glossary.test.js` — glossary and banned-synonym checks.
- `CHANGELOG.md`, `version.txt`, `release-please-config.json`, `.release-please-manifest.json`,
  `.github/workflows/release-please.yaml` — release automation.
- `LICENSE`, `NOTICE`.

The legacy epic Factory catalogue (roles, routes, project scripts and `just` recipes) was retired
with the Change factory; its history remains in Git.

## Install and apply

Run these steps from the workspace's own runtime — the commands use that runtime's `multica`
credentials and read the live workspace state before writing anything.

1. **Check requirements**: Node.js as pinned by `.tool-versions`, an authenticated `multica` CLI
   on `PATH` (`multica config show`), and `git` with the GitHub CLI (`gh auth status`) for
   releases. Run `node --version` and `multica user profile get` to confirm.
2. **Clone the repository** and enter it:

   ```sh
   git clone <this repository> multica-workspace
   cd multica-workspace
   ```

3. **Plan first** (writes nothing):

   ```sh
   node factory/sync.js
   ```

   Add `--project <name>` for every project that should also be switched to the `Change`
   workflow; `factory/config.json`'s `projects` list is bound by default.
4. **Apply** the plan:

   ```sh
   node factory/sync.js --apply
   ```

   This creates or converges the workflow statuses and their colour/icon presentation, the 14
   agents (runtime, model, thinking level, concurrency cap, instructions + glossary), skill
   definitions and assignments, the `Change` workflow handoffs, project bindings, and the
   `Factory sweep` (active) and `Factory sync` (paused) autopilots. Permissions are create-time
   only, so an existing agent is never retried on an owner/admin-reserved update.
5. **Read back**: run `node factory/sync.js` again — it must print `"status": "configured"` with
   `"operations": []`. A second `--apply` is a no-op.
6. **Run the offline check**: `npm test` (no dependencies to install; it runs the sync and
   glossary tests against a fake `multica` and touches no live workspace).
7. **Migrating a workspace still on the legacy Factory**: run
   `node factory/sync.js --apply --retire` after the plan is clean. It rebinds active and
   archived projects on the old workflow to `Change`, deletes the old workflow, autopilot and
   labels, and archives the legacy `implementer`, `reviewer` and `release` agents. Owner/admin-only
   properties (such as the old `hold-reason`) remain a human step.

Releases are automated by release-please on `main`; `Factory sync` stays paused until enabled in
the workspace.

## Vocabulary

[GLOSSARY.md](GLOSSARY.md) is the one word per concept: `column`, `actor`, `brief`, `handoff`,
`lane`, `route`, `finding`, `guard run`, `human gate`, and the rest. `factory/sync.js` embeds it
in every actor's instructions, so a live run reads the same definitions as a reviewer, and
`tests/glossary.test.js` fails if a banned synonym (`stage`, `role`, `transition`, `iteration`,
`pipeline`, `effort`, ...) appears in the README, `AGENTS.md` or `factory/` briefs. A new
recurring pattern gets a glossary row in the same PR that names it — never a second word in a
brief or comment.
