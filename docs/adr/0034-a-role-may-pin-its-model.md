# 0034 — A role may pin its model

- Status: Accepted, 2026-12-03 (decided in chat)
- Supersedes: 0019, in part (the one model id that bound every role)

## Context

ADR-0019 made the model id catalog data and named one literal for the whole roster:
`defaults.model` carries the id the pinned image lists, and every role inherits it. ADR-0033 then
gave a role its own provider family, so the roster can span two harnesses. The model id did not
follow: it stayed one string, and a model id is the *runtime's* spelling of a model, not the
model's own name.

The live workspace showed both halves of that gap at once. The same DeepSeek model is
`deepseek/deepseek-flash` on Pi and `deepseek-official/deepseek-flash` on Dsh — the provider
segment is the harness's provider registry key, and the two harnesses key it differently. The
host seat, pinned to Dsh, was synced with Pi's string and failed two ways in one run:
`DSH_RUNTIME_ERROR: no adapter registered for provider "deepseek"` at dispatch, and
`model "deepseek/deepseek-flash" was not found in the runtime catalog` when the pinned
`thinking_level` was applied. Neither the sync nor the catalog could see the mismatch, because
the catalog declared one id that was never true for every role.

A live state the catalog cannot declare is drift. This is the third field to move by the same
rule: the role declares what only it can know, and the default covers the rest.

## Decision

A role may pin its own model id in the catalog:

- **`agents.<role>.model`** — optional; absent means `defaults.model`. Both properties reference
  one `$defs.model_id`, so the id's shape has one carrier in the schema and no script repeats it.
- **One merge, one guard.** The role entry already overrides the defaults when the role's agent
  record is built; the pin needs no new resolution path. The `flash-first-v1` family guard moves
  from "the defaults name the family" to "every role's resolved id names the family", so a pin is
  another spelling of the model, never an exit from the policy.
- **The shipped ids are the ids each runtime lists.** `defaults.model` keeps the Pi spelling,
  because four of five roles run Pi; the host seat pins the Dsh spelling beside its provider pin.
  Which literal each runtime carries is operator-verified from its own model listing
  (`<runtime> --list-models`, or the model picker), never asserted from the other runtime's.
- **The pinned id and the pinned thinking level travel together.** A model that a runtime does
  not list — or lists without thinking-level control — silently drops the level the catalog
  pins, so the id is chosen for the level as well as the model. Both shipped ids do carry it:
  Pi's `deepseek/deepseek-flash` and Dsh's `deepseek-official/deepseek-flash` are the flash model
  each harness keys, with the same levels, and Pi's is what the workspace has always run.
- **The policy is flash everywhere.** `defaults.model` and the host seat's pin are both flash;
  `deepseek-v4-pro` is a sibling the family guard accepts, never a shipped value. The host seat
  once read as pro-consuming because its id was the sibling harness's spelling: the level was
  dropped and the request went out unconfigured. A wrong id is repaired by naming the right
  spelling, not by adopting the model that the fallback happened to serve.

## Consequences

- A role's model survives the next sync: reverting is deleting one catalog line, and moving a
  seat to another spelling is editing one.
- The catalog declares a per-runtime fact instead of the live workspace remembering it; the
  drift that surfaced as a dispatch error and a dropped thinking level is a refusal offline
  instead.
- `defaults.model` is now the majority spelling, not a universal one. A workspace with one
  family is unchanged: a catalog that pins nothing resolves to the default for every role.
- A role pin that leaves the DeepSeek family refuses offline (`flash-first-v1`), and so does an
  empty id, so a typo cannot quietly select a non-policy model.
- The live model/level pair is still verified at agent create/update time, not before the write:
  no runtime exposes a model inventory through `runtime list` (`docs/apply.md`). The catalog now
  names what the runtimes list; the readback confirms it landed.
- The offline suite pins the shipped spellings, the inherit-the-default case, the family refusal
  for a pinned id and the schema's empty-string refusal; the deployed agent records pin the
  merged id per role.
