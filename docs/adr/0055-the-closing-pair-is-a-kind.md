# 0055 — The closing pair is a kind, and a child's base comes from its ancestry

- Status: Accepted 2026-12-11 (MIR-609; approved by its merge into the integration branch `MIR-608`)
- Amended: 2026-12-12, MIR-625 — the Decision's opening pair rule now names four kinds with no
  fallback and the pair by its two kinds, and the Alternatives-rejected entry "A label or a property
  for the kind" is narrowed to refuse the property for now instead of for good. Approved by the
  merge of [the spec](../specs/one-container-one-method-one-gate.md) into `MIR-624`.
- Amended: 2026-12-14, MIR-806 — the pair's location, promotion, base and publication clauses: the
  verification is the lower pair kind, the release the highest and last publication promoted only on
  a PASS, and the verification reads the container's integration branch head as the candidate tree.
  Approved by the merge of [the spec](../specs/candidate-verification-and-release-readback.md) into
  `MIR-769`.
- Supersedes: [0041-every-release-is-followed-by-a-verification.md](0041-every-release-is-followed-by-a-verification.md)'s
  **stage-ordinal reading** — the pair as "stage 3 release, stage 4 verification", and the release as
  "the child of the stage before the verification". ADR-0041's pair rule stands: a release is always
  followed by its verification, and the verification is the one kind no mode selects. It also
  supersedes the `absent means main` base in `shared/instructions.md` and the `Branch:` field in
  `routes/issue.md`, which are the same rule read from two carriers.
- Carries: [0052-a-seat-applies-the-row-it-computes.md](0052-a-seat-applies-the-row-it-computes.md)'s
  first Context paragraph, line 30 — `re-applied by a second sea` reads **`a second seat`**. A merged
  ADR is not edited; the correction is published here and ADR-0052's text stays as approved.
- Related: [0054-every-change-is-an-iteration.md](0054-every-change-is-an-iteration.md),
  [0019](0019-the-slice-freezes-at-the-first-started-child.md),
  [0039](0039-verification-is-a-lane-on-the-general-seat.md),
  [0048](0048-one-table-owns-every-transition.md), [0049](0049-creation-is-the-only-door.md).

## Context

ADR-0041 made the pair last and gave it a stage number: "every stage 3 release is followed by a stage
4 verification". A number is a position in a sequence, and the sequence moves. A drill or diagnostic
stage above the pair — the glossary's own `ticket kind` entry names it (`GLOSSARY.md:255-257`) — a
second pair filed after a failing verification, and an iteration filed after both, each change where
the release and the verification sit; so the kind was re-derived from arithmetic every time, and the
glossary stated that derivation as the definition: "it is a stage read, not a body marker"
(`GLOSSARY.md:253-257`). The loop epic kept its
own copy of the same arithmetic at `docs/factory.md:343`, because a container that files its own
iterations could not borrow a rule that counted stages.

The base had the same shape one level down. `shared/instructions.md:17` read `Base: the ticket's
Branch:, absent means main`, and every body carried `Branch:` because `just file` required it. Three
of the six delivery pull requests of the released epic — #140, #142, #143 — merged into `main` while
the integration branch existed and worked. A field with a fallback states a preference; a base is a
fact of the graph, and the graph already knows it: the child's parent is the epic, and the epic's
identifier is the branch.

## Decision

**The closing pair is a kind, published in the body.** `just file` renders `Kind: spec`,
`Kind: delivery`, `Kind: release` or `Kind: verification` — four kinds, which the epic's labels and
the planner already select between — and the pair is the two children whose kind is `release` or
`verification`. An absent `Kind:` is refused, never read as the default `delivery`, because a kind
with a fallback cannot fail loudly.

- **Location.** The release and its verification are the epic's two highest stages, filed last by the
  spec run of the iteration they close. When a later work stage is filed under a pair that is already
  published, the Planner re-stages the two pair children above it (`issue update --stage` on those two
  tickets, no position, no record, no mention), because the platform's stage barrier orders children
  by number. The number is bookkeeping for the barrier; the kind is what every seat and every recipe
  reads.
- **Promotion.** `just promote` promotes the frontier — the lowest open stage — and promotes a stage
  holding a pair child only when every `delivery` child under the epic is terminal. A rerun writes
  nothing. A pair published or re-staged above an open work stage therefore waits, and a pair that
  loses its turn is named with the work stage it waits on.
- **The base.** A child's pull request targets its parent epic's key. The release is the only child
  whose base is `main`; the verification opens no pull request and its surface is `main`. `Branch:`
  leaves `routes/issue.md` and every published body, `just file` takes `--kind` and refuses
  `--branch`, the fallback sentence leaves `shared/instructions.md`, and `just audit` prints a
  delivery pull request based on `main` and a live body that still carries `Branch:`.
- **Publication.** A created child lands in `backlog`. `just file` passes the status itself, so a
  published child is proposed work and starts nothing until the merge that approves it and the
  `promoted` row.

The verification keeps ADR-0041's contract: it is promoted by the same `promoted` row, no mode
selects it, it opens no pull request, and its evidence is its deliverable. What changes is how it is
recognised and where it sits.

## Consequences

- A release and a verification are found by reading two bodies, not by counting, so a drill stage, a
  repeated pair and a second iteration all land without re-deriving an ordinal.
- `just audit` can name the two staging mistakes an ordinal could not: a delivery child above a
  published pair, and a pair beside an open work stage.
- A delivery pull request based on `main` is a printed line rather than a review finding, and the
  three pull requests that reached `main` are the measured reason.
- `just file` gains one flag and loses one; `routes/issue.md` swaps one line. No position, event,
  table row, label, property or wake rule moves, and no ticket body carries a base any more.
- Reversibility: the kind, the derivation and the audit line are recipe and prose rules, changeable by
  an ordinary spec. What does not reverse is why: an ordinal and a fallback both fail silently, and
  both failures were measured on one epic.

## Alternatives rejected

- **Keeping `Branch:` and deriving its value.** A field whose value is computed is a field that can be
  typed wrong; the epic that paid for it had three pull requests merged into `main` by the fallback
  alone. One carrier — `Kind:` — and one reader — the parent's key.
- **Reading the kind from the stage.** It is the current rule and the defect: the number moves when a
  pair repeats or an iteration is filed, and every reader then has to re-derive it.
- **Reading the kind from the planned owner** (the release seat, the general seat). A host act and a
  verification share the `general` seat, so the owner does not determine the kind; it follows it.
- **Reading the kind from a title prefix** (`Release: …`). Titles are prose an author types and a
  rename in a body edit changes a route.
- **A label or a property for the kind.** The kind is not a route and not a triage fact, and the
  workspace's labels and properties are the modes' and the hold reason's (ADR-0011, ADR-0048). A
  `select` property was measured and **refused for now**: it buys queryability and an enum
  comparison, and costs a human-only definition step (ADR-0053), a `promote` dependency on the
  definitions map, and an option list whose `update --option` replaces the whole set — for one
  genuinely new value. When a second value or a saved view needs it, the property is the carrier.
- **A new table row for the pair.** The pair is promoted by `promoted` like every other child; only
  the read of the frontier changes, and the table already owns every transition (ADR-0048).
