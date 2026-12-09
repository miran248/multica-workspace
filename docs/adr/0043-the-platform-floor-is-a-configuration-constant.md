# 0043 — The platform floor is a configuration constant

- Status: Accepted, 2026-12-09 (approved in the MIR-513 spec)
- Supersedes: the bump rule in
  [0030-the-catalog-declares-a-platform-floor.md](0030-the-catalog-declares-a-platform-floor.md),
  "a later minimum is a new decision and a new spec, not an edit to the number". ADR-0030 keeps
  its text: its both-sides check, its refusal before any write and its one declaration stand as
  written, and this decision supersedes the rule by number rather than editing it.

## Context

ADR-0030 declares the floor once and refuses below it, and those two choices still hold: a number
the resolver enforces makes a wrong floor an honest refusal instead of a silently half-applied
contract. Its consequence line then became a rule of its own — "the floor is a constant with an ADR
behind it; a later minimum is a new decision and a new spec, not an edit to the number" — and that
rule has outlived its argument.

It was written when a platform release was a rare event and the contract genuinely depended on
capabilities that had just arrived. The refusal is what now carries that risk: a workspace below
the floor is refused before any write, so a number that moved without its contract is visible
rather than silent. What the rule still charges is a full decision, spec, slice and release for a
number, and it charges it even when the platform moved for reasons this catalog does not read.

The floor's number also has more than one carrier — the declaration, the prose that documents it,
and the suite that pins it. A rule that makes a bump cost an ADR does not fix the carriers; it only
makes moving them rarer and therefore likelier to be half done.

## Decision

**`platform.floor` is a configuration constant.** It is bumped by a ticket that moves every carrier
of the number and every test that pins it in one pull request. Repository versions belong to
release-please, derived from Conventional Commits; the platform floor stays a platform fact, and no
release version may lower it.

- **The carriers move together.** The declaration in `templates/default.json`, the prose that
  documents it, and the suite that proves the refusal are one change: a bump that leaves a carrier
  behind is the half-applied contract the floor exists to prevent.
- **The carrier list is read from the repository, not remembered.** The delivery re-runs the
  search before it opens for review, so a carrier added later is found by the same search instead
  of by luck.
- **The suite stops encoding the digits.** The fixtures default to the declared floor, a
  below-floor version is derived from it, and the prose assertions are built from it, so a carrier
  left behind fails the suite while the next bump edits the number and its restatements only.
  Asserting a literal floor inside a test would be a third home for the number.
- **The declaration is checked for shape, not for digits.** The suite asserts the declared value's
  form, that it is the catalog's only declared floor, and that the resolver reports it; the values
  the refusal is proved with are derived.

What ADR-0030 decided correctly is unchanged, and this record keeps it by name: the check runs
against **both sides** — the syncing CLI and each bound runtime's `metadata.cli_version`; the
**refusal comes before any plan or write**, `--dry-run` included, and a version that cannot be read
refuses rather than passing; and the floor is **declared once**, the prose documenting it rather
than restating it as a second rule.

**The rule cannot do two things, and both are named so a bump cannot smuggle either:** it cannot
**lower the floor** — a bump moves the minimum forward, and a lower number is a different decision
with a different argument — and it cannot **remove the refusal** — the refusal is what makes the
floor a fact instead of a hope. Either would need a new decision superseding this one.

## Consequences

- A platform release now costs a number, its prose restatements and one reviewed pull request, not
  a decision record, a spec, a slice and a release.
- A carrier left behind fails the offline suite, because every assertion about the number is built
  from the declaration; the reviewer's read of the diff is the second check, not the only one.
- The floor remains a platform fact with one declaration and one refusal, so the guarantees an
  operator relies on are the ones ADR-0030 wrote.
- ADR-0030 stays as accepted and readable beside this file: its argument is why the refusal exists,
  and a decision that supersedes a rule does not erase the reasoning it takes over.
- Lowering the floor or removing the refusal is not available through this rule; each is a new ADR
  superseding this one.
- The rule is reversed the same way it was made: a decision that supersedes this file restores a
  per-bump decision, while every carrier and the suite stay as they are.
