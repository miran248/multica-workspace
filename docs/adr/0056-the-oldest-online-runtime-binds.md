# 0056 — The oldest online runtime of a provider binds

- Status: Accepted 2026-12-12 (the MIR-633 release blocker; directed on that ticket's thread).
- Supersedes:
  [0033-a-role-may-pin-its-provider.md](0033-a-role-may-pin-its-provider.md)'s "zero or several
  refuses" clause,
  [0042-the-runtime-selector-is-provider-agnostic.md](0042-the-runtime-selector-is-provider-agnostic.md)'s
  several-runtime refusal with its "no `--runtime-id` choice" consequence, and the "single online
  runtime" wording of [0001](0001-anonymous-stateless-catalog.md) and
  [0030](0030-the-catalog-declares-a-platform-floor.md), **in part**. Everything else in those
  records stands: one call per distinct provider the catalog binds, zero online runtimes refuses,
  a role may pin its family, and the floor covers every bound runtime.

## Context

ADR-0042 made the selector refuse when several online runtimes served one provider, on the premise
that a second online runtime is a misconfiguration to stop. The live workspace produced a second
one that is not a misconfiguration: the desktop runtime registers its built-in `pi` beside the
pinned `pi` profile, both online and both heartbeating from the same daemon. The refusal then
blocks every reconciliation, and deleting the registration does not clear it — the built-in
re-registers under a new id within the minute. Stopping the instance is a host action, and a
release run cannot take it; the refusal therefore guards nothing it can fix while blocking work it
cannot unblock.

## Decision

`selectRuntime` binds the oldest online runtime of the provider: the online candidates are sorted
by `created_at`, then by `id`, and the first is taken. A newer registration never displaces the
binding, so a repeated sync keeps every role on the runtime it already held, and a duplicate is a
fact the plan names rather than a refusal. Zero online runtimes of a bound provider still refuses
before any write, and there is still no per-run `--runtime-id` choice: the catalogue reads the
registration history instead of asking the operator to pick.

## Consequences

- A second online registration of a bound family cannot block a sync; it is named in the plan and
  ignored until it becomes the oldest.
- The binding is deterministic across runs and machines: one inventory yields one runtime.
- Removing a duplicate is still the tidy state, but it is no longer a prerequisite for a write.
- The offline suite pins the oldest-wins selection, its tie on `id`, the zero-online refusal and
  the missing-provider refusal; the live binding is still read back from the platform.
