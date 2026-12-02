# 0033 — A role may pin its provider

- Status: Accepted, 2026-12-02 (decided in chat; delivered in MIR-366)
- Supersedes: 0019, in part (the one provider family that bound every role); 0030, in part (the
  one bound runtime whose `metadata.cli_version` the floor checked)

## Context

ADR-0019 made the selector provider-agnostic: `defaults.required_provider` names one family, and
every role binds the single online runtime of it. That holds while every seat runs the same
harness. The live workspace now needs one seat on a second harness family — the host seat
(`general`) on Dsh, the four delivery seats on Pi — and the catalog had no way to say so: the
binding was moved by hand, and the next sync read the default provider and rebound that role
silently, with no error and no report line.

A live state the catalog cannot declare is drift. Two rules had to move together, because each
assumed one runtime: the selector ("every role binds the one family") and the platform floor
("the bound runtime's `cli_version`").

## Decision

A role may pin its provider family in the catalog:

- **`agents.<role>.provider`** — optional, one value of the schema's provider enum (`pi`, `dsh`,
  `codex`); absent means `defaults.required_provider`. The enum is declared once in the catalog
  schema and referenced by both properties, so no script and no second list repeats it.
- **One selector, one call per distinct provider.** `selectRuntime` keeps its contract — exactly
  one online runtime of *a* provider; zero or several refuses and names that provider — and the
  resolver calls it once per distinct provider the catalog binds. A second online runtime of a
  family still refuses.
- **Each role binds the runtime of its own provider.** The binding's role → runtime map is
  unchanged: still a plain role → id map, still one runtime id per role.
- **The floor covers every bound runtime.** The binding carries, per role, the runtime id and its
  `metadata.cli_version` (`versions.runtimes`), so the check, the refusal and the report read one
  fact. A refusal names the role, the runtime and its version, and an unreadable version refuses
  too. Checking one runtime would let a matching CLI dispatch to the lower one and pass.
- **The plan guards each role's runtime against that role's provider**, never against the default
  provider; otherwise the first sync after a pin landed would refuse on the pinned role.
- **The report names the binding.** `just sync --dry-run` and the journal carry role → runtime id
  and `cli_version`; a single runtime id no longer describes it.

What this replaces is restated, not deleted: exactly one online runtime of a provider, zero or
several refuses — now per bound provider rather than once for the whole roster.

## Consequences

- The catalog declares the binding instead of the live workspace remembering it: a role's harness
  survives the next sync, and reverting is deleting one catalog line.
- A workspace with one family is unchanged: a catalog that pins nothing binds exactly as ADR-0019
  describes, and the same code and prose serve both.
- The workspace keeps the pinned family installed for as long as a role pins it. That is the
  accepted cost — one seat is a different harness family by design, and retiring that family
  while a role pins it is no longer a rollback.
- The offline suite pins the per-role binding, the missing and duplicated runtime refusals by
  provider, the wrong-provider guard and the floor naming; the live binding is read back from the
  platform.
- ADR-0019 remains the decision for the selector's provider-agnosticism and its refusal of a
  `--runtime-id` choice; ADR-0030 remains the decision for the floor itself. Only their
  one-runtime rules are superseded here: one family for every role, one runtime checked.
