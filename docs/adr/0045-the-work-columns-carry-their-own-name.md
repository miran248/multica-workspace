# 0045 — The work columns carry their own name

- Status: Accepted, 2026-12-10 (approved in this epic's spec merge)
- Supersedes: nothing — it retires two built-in columns in favour of declared twins, and adds the
  capability the retirement needs.
- Related: [0010-a-rule-has-one-carrier-or-one-reader.md](0010-a-rule-has-one-carrier-or-one-reader.md),
  [0011-the-mode-selects-the-lane-at-promotion.md](0011-the-mode-selects-the-lane-at-promotion.md),
  [0017-creation-names-the-planned-owner.md](0017-creation-names-the-planned-owner.md)

## Context

Two of the Factory's columns are the platform's built-ins: `in_progress` and `in_review`. Every other
lane in this workflow declares its own name, icon and colour; these two carry a handler and nothing
else, and `in_review`'s description is false here — the platform says the work waits on *human*
review and that the move finalizes an autopilot run, while the Reviewer merges and nothing finalizes.

The platform refuses to modify a built-in status ("Built-in statuses cannot be modified"), so the
false description cannot be corrected and the agent lane cannot be presented like its five
neighbours. The workaround is the one this catalogue already uses for a name it must own: declare a
status of its own (`new_status`) and put the step on it.

Adding a status is expressible today. Retiring one is not. The deployment writes the workflow steps
with `new_statuses[step.status_key]` for a step the live workflow does not yet carry, so a new column
is a ledger-free update. The same write never passes `--map`, and the platform refuses a steps list
that drops a status issues still use:

> When the new steps drop a status that issues still use, map each dropped status with `--map old=new`.

On a fresh install that refusal is invisible. On a live workspace in the middle of an epic it is the
first sync failing, with an undocumented manual CLI call as its recovery — which is exactly the
failure a catalogue that reconciles by name is supposed to prevent.

## Decision

**The two built-in work columns are retired in favour of declared twins.**

- `agent_progress` and `agent_review` join `COLUMNS`, `REVIEWS`, `WORK` and `PRESENTED` on emerald
  `#10b981`, `half` and `three_quarters`, with `next` and `back` preserved exactly: the lane behaves
  as it does today and only gains its name.
- The built-ins stay in the Default workflow, which must keep accepting every status (ADR-0017). The
  Factory declares the twins; nothing else in the catalogue moves.
- Every live carrier of the built-in key moves with it: the workflow steps, the promotion table's
  delivery row, the guide's authored references, the slicing skills' never-create list, and the
  presentation and route guards. Accepted ADRs and specs keep the old key as the record they are.

**The catalogue learns to retire a status as a capability, not as a one-off.**

- **The step-level map belongs in the ledger.** `migrations/changelog.jsonl` is the designed home for
  a one-time, non-inferable change, and `schemas/migration.schema.json` is where its shape is pinned.
  A `map` event names the workflow, its pairs and a note; the schema requires `name` and `map` on that
  kind and refuses a pair that is empty, and it keeps `additionalProperties: false`.
- **A `from` on the declared step was rejected.** It would linger in the workflow as permanent state
  describing a transition that happens once, and every later reader of the step would have to know
  when to ignore it. The ledger is append-only and is deleted once every workspace has passed the
  event; that is the shape of a one-time change.
- **The write path threads `--map`.** The workflow update passes each pair, and the plan carries them,
  so `sync --dry-run` shows exactly which issues will move before anything is written. The read-back
  then asserts that no issue remains on a dropped key: the platform moves issues itself, so a
  non-empty read means the map did not apply.
- **Validation fails closed, on the model the rename events already use.** A workflow step drop with
  no live map event covering it blocks every run; a map event whose target is neither declared nor
  mapped later blocks; a map event whose source is still declared blocks.
- **Nothing may drop a status before the map ships.** That is a hard stage order, not a preference:
  the capability lands before the rename that uses it.

## Consequences

- The agent lane is presented like every other lane, and the built-in false description no longer
  describes anything the Factory runs.
- The graph stays nineteen columns: two declared statuses replace two built-ins, and the workspace's
  tickets move once, by the map, at the sync that lands the rename.
- A future rename, retirement or merge of a live status is an ordinary ledger event with a plan and
  a read-back, instead of a manual CLI call during a failed sync.
- The ledger is a deployment carrier, so its shape is pinned by `tests/migrations.test.js` rather
  than by the guide: one home per rule (ADR-0010) does not need a second copy in prose.
