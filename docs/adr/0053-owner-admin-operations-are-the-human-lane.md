# 0053 — Owner/admin-only operations belong to the human lane

- Status: Accepted, 2026-12-11 (MIR-607; approved by its merge into the integration branch)
- Supersedes: nothing. It records a measurement the catalogue did not have a carrier for, and it
  amends no decision.

## Context

The catalogue declares a workspace property: `hold-reason`, the `blocked` ticket's reason, written by
the `stuck` row and cleared by `cleared` (ADR-0048). A property is a workspace object, and the
platform reserves some workspace objects to a workspace owner or admin. `multica property create
--help` and `multica property update --help` list their flags and name no permission at all, so the
help page cannot tell a reader who may run them.

MIR-586 measured the answer four times, on the release seat, the general seat twice and the planner:
each attempt at `property create` returned `You do not have permission to access this resource` and
exited 3, on CLI 0.14.3, while `multica workspace member list` showed the workspace's only member —
`miran` — holding the `owner` role. The catalogue's first Factory 2.0 sync plan therefore began with
an operation no agent runtime can perform, and MIR-586's one-way write halted on it twice: once with
the release seat, once when the planner reproduced the refusal first-hand.

The gap has no upstream record. #5383 (open) and its closed, unmerged fix #5627 are about a
comment-started run's placement, not about this; nothing in the platform's tracker covers
owner/admin-only operations being unreachable from an agent runtime, and a duplicate request would
be a request for a different decision rather than a second reading of this one. MIR-593 corrected
`docs/apply.md` to name the split for the sync; this record states the rule the split rests on.

## Decision

**Owner/admin-only workspace operations are the human lane's alone.** Where the platform reserves an
operation to a workspace owner or admin — measured on `property create` and `property update` — no
agent seat performs it: not the release seat, not the general seat, and not the planner. The rule is
"no agent can" as measured, never "seats should not": the refusal is the platform's answer to every
agent runtime, so a seat that retries it spends a run on a wall it cannot move.

**The host lane holds no workspace privilege either.** `general` is the only seat on the host, and
its privilege is the machine — install, restart, readback — never the workspace. A host step that
needs an owner/admin operation is the human's step; the host seat reports the refusal it measured
and stops.

**A plan containing one stops at the operation and records it.** A sync, release or migration plan
that names an owner/admin-only operation is not executed past it by a seat. The seat records the
plan, the operation and the refusal on the ticket, and the human runs it under their own credentials,
or the catalogue stops declaring the object. A seat that meets one during a release stops rather
than takes it.

**The human lane is the actor for the operation, and the guide says so once.** `docs/apply.md` names
the split — the operations an agent runtime may perform and the ones the platform reserves to an
owner or admin, with the platform's own refusal quoted so a reader recognises it (MIR-593). No
version, role id or plan hash enters the guide; the catalogue stays anonymous.

## Consequences

- A plan with an owner/admin operation has one actor, and it is the human. The next release that
  needs `hold-reason` created does not spend a run discovering the refusal.
- The host lane is pointed at the machine. A host ticket that needs a workspace write names it as the
  human's step instead of routing it to `general`, whose only credential is the host.
- The refusal is evidence, not a drift line: `just audit` compares the catalogue with the live
  workspace, and a missing property it cannot create is reported to the human, never repaired by a
  seat.
- No upstream issue is filed for this. #5383 stays the placement's, #5627 stays closed, and the rule
  is the catalogue's own consequence of a measurement.
- Reversibility: if the platform later grants an agent runtime an owner/admin operation, the rule is
  a new decision with a new measurement. Until then a seat that takes the step is a defect the
  refusal finds.

## Alternatives rejected

- **"Seats should not perform owner/admin operations."** That reads the measurement as a policy. The
  platform refuses every agent runtime with exit 3, so there is no choice to make and no permission
  to request; a softer sentence invites a retry.
- **Requesting the permission for an agent seat, a new runtime, or a token with the owner's scope.**
  This slice's non-goals name it, and an agent holding the workspace owner's credential is the
  privilege escalation the separation exists to prevent.
- **Filing an upstream issue for a new-thread or a property write by an agent.** #5383 already covers
  the placement, and it is open; a second issue for a different capability would be a duplicate ask
  with no measurement behind it.
- **Letting the host seat run the operation because it is "the only seat on the machine".** The host
  seat's privilege is the machine; a workspace object is not on the machine, and the refusal it
  measured on MIR-586 is the same one the release seat measured.
