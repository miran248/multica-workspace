# The preconfigured Git identity in the catalogue

`integration: MIR-861` — the epic's branch, cut from `main` at `8a8c856` (MIR-828's release squash,
`#232`, the head the kickoff read). `issue: MIR-862` — the epic's stage-1 spec child, iteration 1 of
MIR-861. The merge of this page's pull request into that branch approves this record and the set at
the end. The set: this child in stage 1, one delivery child MIR-867 in stage 2, the candidate
verification MIR-868 in stage 3 and the release MIR-869 in stage 4, every later stage published
`backlog` with its planned owner.

`deployed-surface: none`. The artefact is the catalogue on `main` at the release's merge sha: the
shared instruction bullet every seat brief renders. No live workspace is written by this iteration;
the next scheduled sync is what reads the catalogue.

Accepted 2026-12-15. Approval is the merge of this page's pull request into `MIR-861`, which approves
the spec and the published set together. Nothing here is edited after that merge; a changed decision
is the next iteration's spec.

## Problem Statement

Every seat brief renders the catalogue's `shared/instructions.md`, and that contract says nothing
about the Git identity a sandboxed run already has. Runs that once hit an identity error invented a
seat address, and later runs kept passing `git -c user.*` even after the sandbox preconfigured the
account identity before the run started. The platform brief already states the rule for a managed
checkout — "Commits use the Git identity the checkout is configured with; keep it unless asked", a
`## Managed Git Identity` block in the per-turn message overrides it, and a requested override in a
managed checkout uses `git config --worktree user.name` / `user.email` — but the catalogue that reaches
every seat carries no such sentence, so a run sees only the platform's commit-time line and
improvises its own config.

Two boundaries make the fix delicate. The catalogue is anonymous and public: naming the account, an
email address, a hostname, a home path, a workspace id or a launcher variable breaks that invariant.
And the sandbox repository owns the mechanism — the preconfiguration itself and its environment
export — so restating how the identity is written or which config scope wins would duplicate a
contract that drifts.

## Solution

One concise bullet in `shared/instructions.md` states that the run's Git identity is preconfigured
before the run starts, names the forbidden actions, and points at the platform brief's
`## Managed Git Identity` block as the only override. It states no mechanism and adds no procedure.
The change is one file: no role file, template, skill, workflow, schema, sync behaviour, sandbox code
or test changes. `just validate` and `just test` stay the check.

## Non-goals

- **Any sandbox, launcher or entrypoint change** — the environment export and its regression test
  belong to the sandbox epic, not this catalogue slice.
- **Changing the platform-generated brief sections** (`## Shell Safety`, `## Managed Git Identity`
  rendering) or the procedure they state — the platform owns them.
- **Changing identity resolution, introducing an override procedure, or editing role files,
  templates, skills or sync behaviour** — the bullet states the rule, not a second procedure.
- **Any git wrapper, hook, alias or `--author` blocker** — the rule is instructions, not enforcement.
- **Any repository other than `miran248/multica-workspace`** and any other catalogue file restating
  the rule.
- **Writing to any live workspace** — the catalogue is stateless; a scheduled sync is the only way the
  bullet reaches a seat brief.

## Design

### D1 — The exact text, and where it sits (A1, A4)

One bullet is inserted in `shared/instructions.md` under `## Delivery`, immediately after the first
bullet (one open PR per delivering ticket, one squash, Conventional Commits). The exact text is:

```markdown
- The run's Git identity is preconfigured before the run starts. A run never sets or overrides it on its own initiative — no `git config user.*` in any scope, no `git -c user.*`, no `git commit --author` — and keeps the configured identity unless asked; a `## Managed Git Identity` block in the per-turn message is the only override.
```

The bullet carries the three pieces the epic asks for and nothing else:

1. **The identity is preconfigured before the run starts** — stated once, in the run's own terms.
2. **The forbidden actions** — no `git config user.*` in any scope, no `git -c user.*`, no
   `git commit --author`.
3. **The one override** — the `## Managed Git Identity` block in the per-turn message is the only
   override, and the run keeps the configured identity unless asked.

It adds no config-write instruction, no precedence rule, no wrapper and no override procedure. The
delivery child implements this bullet verbatim; any change of wording is the next iteration's spec.

### D2 — The anonymity constraint (A2)

The added text names no account name, email address, hostname, home path, workspace UUID or launcher
variable name. It speaks only of "the run's Git identity", "the configured identity" and the platform
brief's block name. No catalogue file may restate the rule with an identifier, and the delivery adds
none; the repository's existing anonymity checks stay green under `just test`.

### D3 — Agreement with the platform brief (A3)

The catalogue bullet must agree with, and never contradict or duplicate, the platform brief's
existing sentences:

- "Commits use the Git identity the checkout is configured with; keep it unless asked."
- "A `## Managed Git Identity` block in the per-turn message overrides this rule."
- "For a requested override in a managed checkout use `git config --worktree user.name` / `user.email`
  — plain or `--local` config can leak into a shared cache; never change the global identity."

The catalogue states the same rule at the brief level — preconfigured before the run starts, never set
or overridden on the run's own initiative, kept unless asked, the block as the only override — and
leaves the `git config --worktree` mechanics to the platform sentence. It does not name `--worktree`,
does not describe cache leakage and offers no second procedure. "On its own initiative" is the
qualifier that keeps the prohibition consistent with the platform's requested-override sentence: when
asked, the platform's `git config --worktree` sentence governs; otherwise no `git config user.*` in any
scope, no `git -c user.*` and no `git commit --author`.

### D4 — One file and the check (A4, A5)

The diff is the one bullet in `shared/instructions.md` and nothing else: no role file, no template, no
skill, no workflow, no schema, no script, no test and no other catalogue file. The verification reads
the candidate tree's `shared/instructions.md`, compares the bullet verbatim, and confirms every seat
brief renders it through the existing `shared_instructions` binding. `just validate` and `just test`
are the check the delivery and the candidate verification run.

### D5 — The published set (A5)

Iteration 1 publishes the adopted delivery child, the candidate verification and the release — three
children in ascending stages above this spec child: MIR-867 (delivery, stage 2, implementer), MIR-868
(verification, stage 3, general) and MIR-869 (release, stage 4, release). Each is `backlog`, carries
`Repo: miran248/multica-workspace`, its `Kind:` and its `## NON-GOALS`, and holds its planned owner.
No child carries a `--blocked-by` edge: one repository and one integration branch mean the stage
barrier is the only wait. The release is held in `backlog` until the verification is `done` with a
PASS naming a verified candidate tree.

## Testing Decisions

- **No test file changes in this iteration.** The delivery's scope is one bullet in
  `shared/instructions.md`; the suite and the validator are the check, and they run unchanged.
- **The verification reads the candidate tree, not the suite alone.** It confirms the bullet is
  present verbatim, its three pieces are stated, the anonymity constraint holds, the wording agrees
  with the platform brief, the diff is confined to `shared/instructions.md`, and the rendered brief
  carries the bullet.
- **The negative read.** A candidate tree whose `shared/instructions.md` omits the bullet, or whose
  text or another catalogue file offers a competing config procedure, fails the verification read.

## Live acceptance

No live workspace is written by this iteration, so the acceptance evidence is read on the candidate
tree before the release merges and on the released head after it. The catalogue is stateless, so the
evidence belongs on the verification and release tickets, never in this repository.

| Scenario | Shape | Expected evidence |
| --- | --- | --- |
| the candidate tree | the integration branch head before the release merges | `just validate` and `just test` green at the candidate head; the head and its tree recorded |
| the bullet | `shared/instructions.md` in the candidate checkout | the exact D1 bullet under `## Delivery` after the first bullet; no other catalogue file restates it |
| anonymity | the added text and the catalogue | no account name, email, hostname, home path, workspace id or launcher variable in the added text; the suite's anonymity checks green |
| the platform brief | the platform brief's identity, `## Managed Git Identity` and `git config --worktree` sentences | the catalogue wording agrees and adds no competing procedure or precedence |
| the rendered brief | every seat brief from the catalogue | each renders the bullet through `shared_instructions`; the diff is `shared/instructions.md` only |
| the release | the release merge on `main` | the merged tree equals the verified candidate tree; `just validate` and `just test` green at the released head |

## Out of Scope

- **The sandbox preconfiguration, launcher and environment export**, including the regression test that
  belongs to the sandbox epic.
- **The platform-generated brief sections and their rendering**, and any change to the platform's
  identity resolution or `## Managed Git Identity` procedure.
- **Role files, templates, skills, workflows, schemas, scripts, sync behaviour and tests** — the
  bullet lives once in `shared/instructions.md` and nothing else restates it.
- **A git wrapper, hook, alias or `--author` blocker**, and any override procedure of the catalogue's.
- **Any repository other than `miran248/multica-workspace`** and any live workspace write.

## Proposed breakdown

Iteration 1 — the preconfigured Git identity rule in the catalogue. One delivery child in stage 2,
then the closing pair at stages 3 and 4. Every child is published `backlog` by this run, with `Repo:`,
its `Kind:`, its planned owner and its `## NON-GOALS`; this spec child is stage 1, so the frontier
reaches stage 2 only after this page's pull request merges.

| stage | ticket | owner | Blocked by | delivers | check |
| --- | --- | --- | --- | --- | --- |
| 1 | [MIR-862](https://multica.ai/miran248/issues/MIR-862) — Spec: state the preconfigured Git identity in the catalogue | planner | — | this page and the published set | this pull request merged on `MIR-861` |
| 2 | [MIR-867](https://multica.ai/miran248/issues/MIR-867) — docs(shared): state the preconfigured Git identity in the shared instructions | implementer | — | the one D1 bullet in `shared/instructions.md`, verbatim, with no other file changed | `just validate` and `just test`; the bullet present; anonymity and platform-brief agreement |
| 3 | [MIR-868](https://multica.ai/miran248/issues/MIR-868) — Verify the preconfigured Git identity rule in the shared instructions | general | — | the candidate tree read before the release: the bullet, the one-file diff, the suite and the rendered brief | a verdict at `in_review` on the general seat naming the candidate head and tree |
| 4 | [MIR-869](https://multica.ai/miran248/issues/MIR-869) — Release: the preconfigured Git identity rule in the shared instructions | release | — | one squash onto `main` carrying the verified candidate tree | `just validate` and `just test` green at the released head; merged tree equal to the verified candidate tree |

`Blocked by` is empty for every child: one repository, one integration branch, no cross-slice edge, so
the stage barrier is the only wait.

### Stage 2 — the bullet; stage 3 — verify; stage 4 — release

The delivery child's whole diff is the one bullet in `shared/instructions.md` (D1). The verification
child carries `Kind: verification`, opens no pull request, reads the container's integration branch
head as the candidate tree and records its verdict at `in_review` on the general seat; its evidence is
the bullet, the one-file diff, the anonymity read, the platform-brief agreement and
`just validate` / `just test` at the candidate head. The release child carries `Kind: release`, its
pull request is its own key into `main`, it composes from the verified candidate head and merges the
verified tree, and records its readback. Both are held in `backlog`: the release is promoted only on
a verification PASS naming a verified candidate tree.

## Further Notes

**Baseline at the cut point.** At `8a8c856` (`origin/main`), the checkout's `.tool-versions` pins
node `26.12.0`; `just validate` reports the valid catalogue and `just test` is 385 pass, 0 fail,
0 skipped. This page adds only a page under `docs/specs/` and its index row, so the suite is unchanged
by this commit; the delivery child's check is the first place the bullet is read under the suite.

**Today the catalogue is silent on Git identity.** `shared/instructions.md` holds no Git identity
sentence, so the only carrier a seat sees is the platform brief's commit-time line. The new bullet
sits beside the commit-subject rule under `## Delivery`, the section that already carries the
Conventional Commits and squash rules, so a run reads the identity rule and the subject rule together.
No other catalogue file is edited and no second copy is added.

**The cancelled earlier delivery.** MIR-858 was an earlier stage-2 delivery child of this epic,
cancelled `abandoned` before this iteration's set was published; it left no merged change. This spec
and its set re-file the delivery as MIR-867 at stage 2 and the closing pair as MIR-868 and MIR-869 at
stages 3 and 4; nothing in MIR-858 is carried forward as a scope change.

**No live write this iteration.** The catalogue is stateless and no workspace is written; the
verification reads the candidate tree and the suite, and the release readback compares the merged
tree with the verified candidate. The next scheduled sync is the platform's own read.
