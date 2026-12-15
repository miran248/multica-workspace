---
name: epic
description: Name a container's placement and run the root kickoff. Use when an epic opens, at any depth, and when a loop files its next child epic.
---

An epic is a container: a ticket whose shape is its children — one or more iterations plus the closing
pair. Which container it is, is read from where it sits, never declared: a container carries no kind
of its own, because its shape is its children's.

## Placement

Name the placement before anything else. It is a fact of the graph (`parent_issue_id`), not a choice
to infer from the conversation, and a run that guesses it files work nobody can reach.

- **root epic** — no parent. The programme's container: the integration branch is its key, cut from
  `main`, and its iterations ledger and closing pair live in its body.
- **iteration N** — a stage of a container: the spec child at stage 1, then the tickets its spec
  publishes, in the stages that spec gives them.
- **child epic** — a child container of a container whose children include a container, one per
  repository of the project, filed by that container's woken run at its own stage. It is the same
  container shape at any depth: its own integration branch cut from its parent container's branch —
  `main` only at the root — its own stage-1 spec child, delivery stages and closing pair; its release
  lands on its parent container's branch, and only a root's release lands on `main`.
- **drill** — a throwaway project and disposable repositories that prove a graph change, or a change
  to how a wake, a park or an iteration behaves, on the platform before the catalogue reaches a live
  project. It is placed like a container — root or child — and carries the same pair at whatever
  depth it sits: its release lands on its parent container's branch when nested, `main` when it is a
  root.

An iteration and a child epic carry **no** root ceremony: the packet, the labels and the readback are
root-only facts, and a child epic filed with `has-human-spec` dies, because iterations run unattended
and only the release waits for a person.

## The root ceremony

The packet asks one question — which acts the human owns — and it has three fields. The labels are the last of them, always:

- **Destination** — the repository, and the project when it matters.
- **Slice outline** — the proposed stages and what each ticket delivers.
- **The acts the human owns** — which of the three acts the human keeps, or none: `has-human-implementer`
  (the implement), `has-human-spec` (merge the spec), `has-human-release` (merge the release). A label names
  a human act, never a seat other than the `human` one, and **an absent label means the agent acts**.

The packet ends on **one close-and-start question: apply the chosen labels and start stage 1.** That
answer is the yes that starts the factory, and it is the only one: a menu of modes, or a label per
container shape, is drift.

A human act reads the one `human` seat — the table's `human` role, the workspace's approval owner —
and the kickoff records that seat on the epic as a readback, never a per-epic choice.

## The door

`just epic` opens the container and its stage-1 spec child, both in `backlog` on the planned owner,
and a second run of the same command writes nothing:

    just epic --title "<container>" --spec-title "<spec>" --owner planner --repo <owner/name> \
      --project <id> --goal "<goal>" --acceptance "<criterion>" ...

A child epic passes `--parent <container> --stage <n>` instead of `--project`, because its stage
belongs to the container that files it. The container carries no `Kind:` line — a container's shape is
its children's — and the spec child carries `Kind: spec`, which is what makes its pull request the
spec pull request.

Then the kickoff's mechanical acts are `just kickoff <epic> --label <name>`: it writes the epic
body's `## Iterations` ledger, applies the labels the human's one answer names, records the
readback, applies one `promoted` row per ticket through `routes/table.json`'s kind-keyed dispatch —
the container quiet, its stage-1 spec child mention-started, never `claimed` — and reconciles the
wakes (ADR-0048; the 0.15.1 alignment is ADR-0057). Promotion lands `in_progress` and never `todo`.
The published closing pair is candidate verification then the release: `to-tickets` publishes the
verification child below the release child, the release highest and last and held in `backlog` until
the verification's PASS. A container's positions are one sequence — `backlog`, `todo`, `in_progress`,
`done` or `cancelled` — and `todo` is never a resting place: it is a recovery-only position, and a
ticket a person sets there is recovered by `just route <ticket> claimed`. The container holds
`in_progress` through every iteration until the closing run applies only the `accepted` row. No seat
writes a position or an assignee by hand.

Grilling is the interview that decides *what* to build and creates nothing; this skill is the one that
places it.

## The gate

A child epic may have epic children, and tickets may be siblings of epics, **iff every child names its gate**; a leaf under a gate-less container is the only real defect.

Which act merges what is `skills/code-review/`'s one exit rule, read at each PASS: cite it, never
restate it. Every other rule the placed container then follows — its stages, its promotion, its
closing pair, its guide to the seats — is `docs/factory.md`.
