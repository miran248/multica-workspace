# The deploy chain reference

`integration: MIR-346` — forked from `main` at `ea639aa`. The spec is delivered under this
topology, so the record is what a rework and a later reader check against.

Accepted 2026-12-01. Approval is the merge of this spec's pull request into `MIR-346`, which
completes MIR-347 and approves the published set — the stage-2 delivery child MIR-348 and the
final-stage release child MIR-349. MIR-346 is the epic. ADR-0032 records the chain's contract; the
`deploy chain`
term is defined once in the glossary. This slice supersedes nothing.

## Problem Statement

The repository ships one GitHub Actions workflow — `validate`, on push to `main` and on pull
requests — and no release automation. A consumer that wants a deploy tied to its releases has
nothing to copy: no producer that opens a release PR and tags the merge, no consumer that deploys
a tag, no statement of how the two are wired, and no convention the names follow.

The gap is not a missing feature in this repository; this repository deploys nothing. The gap is
a missing **reference**: an adopting repository has to rediscover the same four facts every time
— which workflow fires the deploy, how a run on `main` is told from a release, what the two
workflows may rename without breaking the chain, and what the default token costs. Those are
easy to get wrong silently: a `workflow_run` filter matches a workflow's `name` and not its path,
a `push` trigger on the consumer looks harmless and is a loop, and a release PR opened with the
default token carries no CI.

The catalog is anonymous and stateless, so the reference has to assume no stack, no package
registry and no production environment. It can pin the text and the shape; it cannot observe a
deploy. That limit is part of the problem the spec has to state, not hide.

## Solution

Ship a reference an adopting repository copies by hand: two workflows and two release-please
files under `templates/repo/`, one ADR that records the chain's contract, one guide section that
names the operator's prerequisites, one glossary term, and tests that pin the text.

- **The chain is two workflows joined by one tag.** `release-please` runs on push to `main`,
  opens or updates the release PR, and creates the `vX.Y.Z` tag when that PR merges.
  `release-deploy` fires on the producer's completed run and deploys only when a `v*` tag points
  at the run's `head_sha`. The tag is the deployed revision; the sha is only how the consumer
  finds it.
- **The firing act is one testable sentence.** A deploy fires iff the producer's run on `main`
  completed successfully and a `v*` tag points at that run's `head_sha`. An ordinary push writes
  `no release tag at <sha>; nothing to deploy` and exits 0 before the deploy step. A `workflow_run`
  workflow runs only from the default branch, so the consumer is inert until the release PR that
  adds it lands.
- **The producer's `name:` is the interface, and it is frozen.** `workflow_run.workflows` matches
  a workflow's name, never its path, so a rename silently kills the chain; the reference pins
  `release-please`, the name the action's own README uses. The consumer's name is not an
  interface.
- **The catalog adopts a naming convention.** Every workflow the catalog ships carries a
  top-level, bare kebab-case `name:` and the `.yaml` extension, and one test walks both workflow
  directories. The convention does not assert `name == stem`: coupling a local filename to a
  cross-repo interface makes a rename change a name.
- **The cost is stated, not hidden.** With the default `GITHUB_TOKEN` the release PR triggers no
  CI; required checks on it are an operator delta. The guide names that cost, the two settings
  the operator must change, and `repository_dispatch` as the escape hatch the reference never
  ships.
- **The text pins are the acceptance.** A deploy needs a repository that deploys; this repository
  has none. The offline suite proves the files carry the expected shape. The live behaviour is
  named as the one thing only an adopting repository can observe, never claimed here.

## User Stories

1. As an adopter, I want four files I can copy into my repository by hand, so that I do not have to reconstruct the wiring from two tools' documentation.
2. As an adopter, I want the producer and the consumer shipped together, so that the firing edge is visible in one place instead of inferred from a workflow name.
3. As an adopter, I want the deploy to consume the release tag rather than the commit, so that the deployed revision is the release identity and not a sha that happens to carry a tag.
4. As an adopter, I want an ordinary push to exit green without deploying, so that non-release merges are not failures and not silent deploys.
5. As an adopter, I want the exact no-tag message, so that a skipped deploy is legible in the run instead of an empty step.
6. As an adopter, I want the consumer to be inert until the release PR lands it, so that adding the reference cannot deploy from a feature branch.
7. As an adopter, I want the watch list to name the producer exactly once, so that the edge has one home and one failure mode.
8. As an adopter, I want the consumer to carry no `push` trigger, so that the chain cannot loop on its own merge.
9. As an adopter, I want the producer's name frozen at `release-please`, so that a local rename is caught as an interface change rather than shipping a dead chain.
10. As an adopter, I want the consumer's name unpinned, so that renaming it is a local choice and not a chain change.
11. As an adopter, I want the reference to assert no maximum chain length, so that a further hop is allowed and pins the previous consumer where it is written.
12. As an adopter, I want the release type, the tag shape and the manifest seed decided for me with reasons, so that the first release PR is not a configuration experiment.
13. As an adopter whose version lives somewhere other than `version.txt`, I want the guide to name the values I change, so that adopting the reference is an edit and not a rewrite.
14. As an adopter, I want every shipped workflow to carry a bare kebab-case name and the `.yaml` extension, so that the catalog's files are uniform and the interface is unmistakable.
15. As a maintainer, I want the naming rule to leave `name == stem` unasserted, so that the one name that is an interface stays decoupled from a filename.
16. As a maintainer, I want the naming test to walk `templates/repo/` as well as `.github/workflows/`, so that a copied reference cannot drift from the rule.
17. As an operator, I want the guide to state that a default-token release PR triggers no CI, so that I do not mistake a green release PR for a tested one.
18. As an operator, I want the two prerequisites named — "Allow GitHub Actions to create and approve pull requests" and a bypass or App token on a protected `main` — so that the first release does not fail on a setting.
19. As an operator, I want `repository_dispatch` named as the escape hatch and never shipped, so that the cost has an exit without a second workflow in the reference.
20. As an operator, I want no weekly reconcile workflow, so that the producer stays the only schedule-free trigger and there is no second source of truth.
21. As a maintainer, I want `validate.yml` renamed to `validate.yaml` with its name unchanged, so that the extension rule holds without breaking the check's identity.
22. As a reader, I want the spec to enumerate the expected snapshot per file, so that a reviewer can compare the tests against the decision instead of against a vague promise.
23. As a reviewer, I want the missing live drill named in the spec, so that the acceptance is honestly the text pins and not an implied production observation.
24. As a future maintainer, I want ADR-0032 to record the contract, the frozen name, the token cost and the convention, so that a later change is a new decision and not an edit.

## Implementation Decisions

### D1 — The reference is four inert files under `templates/repo/`

The reference is four files, copied by hand into the adopting repository's root with their paths
preserved:

- `.github/workflows/release-please.yaml` — the producer;
- `.github/workflows/release-deploy.yaml` — the consumer;
- `release-please-config.json` — the release type and the tag shape;
- `.release-please-manifest.json` — the released-version seed.

Under `templates/repo/` the same four paths sit below the template prefix. The directory is
inert to the catalog: nothing in `templates/default.json` names it, no resolver reads it,
`just validate` never sees it, and `just test` walks it only as text — the anonymity check treats
each YAML and JSON as catalog text with no consumer identity. `templates/repo/` is a reference,
not a deployable object. Nothing in the catalog resolves it.

The reference deploys nothing. The consumer's deploy step is a placeholder an adopter replaces
with its own command; the reference's job is the firing edge, the guard, the tag lookup and the
exit, not a production integration.

### D2 — The firing act is one sentence, and this is its mechanism

**A deploy fires iff the producer's run on `main` completed successfully and a `v*` tag points at
that run's `head_sha`.**

- **Producer trigger.** `on: push: branches: [main]`. The producer opens or updates the release
  PR on each push and creates the tag when the release PR merges. It is a single job whose step
  is `googleapis/release-please-action@v4`, reading the config and manifest files.
- **Consumer trigger.** `on: workflow_run: workflows: [release-please], types: [completed],
  branches: [main]`. The consumer therefore sees every completed producer run on `main`,
  including an ordinary push that created no tag.
- **Conclusion guard.** The deploy job carries `if: github.event.workflow_run.conclusion ==
  'success'`. A failed producer run is not a deploy candidate, and `workflow_run` does not filter
  by conclusion.
- **Checkout and tags.** The job checks out `ref: ${{ github.event.workflow_run.head_sha }}` with
  `fetch-depth: 0`, then runs `git fetch --tags`. The checkout is the run's sha, not the
  consumer's own default-branch commit.
- **The tag lookup is the business filter.** `TAG="$(git tag --points-at "$SHA" --list 'v*' |
  sort -V | tail -1)"`. `workflow_run` has no tag filter and no path filter, so the tag lookup is
  the only thing that distinguishes a release merge from any other push to `main`. `--points-at`
  pins the tag to the run's sha; `--list 'v*'` restricts it to release tags; `sort -V | tail -1`
  takes the highest when more than one tag points at the sha.
- **The tag is the deployed revision.** The deploy step checks out `ref: ${{ steps.tag.outputs.tag
  }}`, not the sha. The tag is the release identity; the sha is only how the consumer found it.
  The deploy consumes the release tag.
- **The empty result exits 0 before the deploy step.** When the lookup is empty, the run writes
  exactly `no release tag at <sha>; nothing to deploy` and exits 0. The deploy step is guarded by
  the same output, so it never starts. A push that is not a release is a green no-op, not a
  failure, and a skipped deploy is legible instead of an empty step.
- **The default-branch rule.** GitHub runs a `workflow_run` workflow only from the default
  branch. The consumer is inert until the release PR that adds it merges into `main`; a consumer
  on a feature branch cannot deploy.
- **Permissions.** The producer needs `contents: write`, `issues: write` and `pull-requests:
  write` to push the release branch/tag and open the release PR. The consumer needs only
  `contents: read`, because it deploys the checked-out tag and writes nothing back.
- **Consumer concurrency.** `concurrency: {group: release-deploy, cancel-in-progress: false}`.
  A deploy that has started is not cancelled by the next producer run.

### D3 — The producer's name is the interface; the file stem is not

`workflow_run.workflows` matches the workflow's top-level `name:`, never its path and never its
file stem. The producer's name is therefore a cross-repository interface and is frozen at
`release-please`, the name `googleapis/release-please-action`'s own README uses. Renaming the
producer silently breaks the chain: the consumer simply never fires, and nothing in the adopting
repository reports it.

The consumer's `release-deploy` is not an interface. Nothing outside the file reads it, so it may
change without touching the chain. A further hop — a second consumer that watches the first —
pins the previous consumer's name at the hop where that watch is written; the reference ships no
such hop and states the rule so the hop is not invented ad hoc.

Two edges are pinned, exactly:

- the watch list is exactly `[release-please]`;
- the consumer has no `push:` trigger;
- no shipped workflow lists its own name (a self-watch is a loop).

No maximum length is asserted. The reference's chain is two links because the reference is two
files, not because the contract ends there; a longer chain is allowed as long as each hop pins
the name it watches at the hop.

### D4 — The config and the tag shape are decided explicitly

`release-please-config.json` carries three decisions:

- **`release-type: simple`.** The stack-agnostic strategy: it reads and writes `version.txt` and
  `CHANGELOG.md` and assumes nothing about the language or package manager. An anonymous catalog
  cannot pick a stack, and `simple` is the one type whose assumptions are only a plain version
  file and a changelog. An adopting repository whose version lives elsewhere (a `package.json`, a
  `pyproject.toml`, a `Cargo.toml`) changes the release type or its `version-file`; the guide
  names both.
- **`include-component-in-tag: false`.** The tag shape is `vX.Y.Z`, with no component prefix.
  The consumer's `--list 'v*'` filter and the published tags therefore agree; a component prefix
  would make the chain's business filter miss the tags it is supposed to find.
- **`packages: {".": {}}`.** One root package, matching the copied layout. A monorepo is the
  adopter's variation, not the reference's default.

`.release-please-manifest.json` is seeded `{".": "0.0.0"}`. The manifest is release-please's
record of the last released version per package; `0.0.0` is the bootstrap that lets the first
release PR compute the first version from the merged commit types. An adopting repository that
already has a version seeds that version instead.

`docs/apply.md` says which values an adopting repository changes for a stack whose version lives
somewhere other than `version.txt`: the release type (or its `version-file`) and the manifest
seed. The tag shape and the watch list are not theirs to change — they are the chain.

### D5 — The naming convention and its test

Every GitHub Actions workflow this catalog ships carries:

- a **top-level, bare `name:`** — a literal string, not an expression, not a nested job name;
- a **kebab-case** name — lowercase words joined by `-`, no spaces, no underscores, no capitals;
- the **`.yaml` extension**.

`tests/github-workflows.test.js` walks `.github/workflows/` and `templates/repo/` and asserts
those three properties for every workflow file it finds. It does **not** assert `name == stem`.
An asserting equality would couple a local filename to the cross-repository interface: renaming
the producer's file would then demand renaming the producer, which silently kills the chain.

The scope is the catalog's shipped workflows and any workflow an adopting repository adds or
edits. Existing consumer workflows rename in their own change, not in this slice. The rule's one
prose home is the `AGENTS.md` `## Conventions` line; the `AGENTS.md` `## Knowledge` section gains
a pointer at `templates/repo/` as the reference.

### D6 — The default token's cost and the operator prerequisites are in the guide

`docs/apply.md` gains the deploy-chain section:

- **Default `GITHUB_TOKEN`.** A release-please pull request created or updated with the default
  token triggers no `pull_request` run. The release PR therefore carries no CI; required checks
  on it are an operator delta, delivered by an operator-applied check or a GitHub App token. The
  post-merge `validate` run on `main` is the first check of the released tree.
- **"Allow GitHub Actions to create and approve pull requests"** must be enabled, or the
  producer cannot open the release PR.
- **A protected `main`** needs a bypass for the release PR's merge, or a GitHub App token; the
  default token cannot push a protected branch. The guide names both.
- **`repository_dispatch`** is the escape hatch when the token's trigger suppression is
  unacceptable. The guide names it; the reference never ships it. A second workflow in the
  reference would be a second contract.
- **No weekly reconcile.** The producer runs on every push and is idempotent. A schedule adds a
  trigger and a run cost with no new fact, and a second source of truth for the manifest.

### D7 — The rename is mechanical and its four live citations move

`.github/workflows/validate.yml` becomes `.github/workflows/validate.yaml`; its `name: validate`
does not change. The rename is the naming convention's first application, not a new rule.

Four live references move with it:

- `docs/apply.md:56` — the reference-implementation sentence;
- `tests/factory-workflow.test.js:785` — the push-filter read;
- `tests/factory-workflow.test.js:786` — the pull-request-filter read;
- `tests/factory-workflow.test.js:794` — the fixture path.

The two filter reads are a pair: both name the workflow inside the failure message they build, so
a rename that moves only one leaves a live old path that the `validate.yaml` pin cannot see —
nothing asserts the contents of a message string.

`docs/specs/catalog-rollout.md:59` stays as written. Accepted specs are records, not live
documentation; its `validate.yml` is the file as it existed when that spec was approved, and
editing it would falsify the record.

### D8 — One glossary entry, `deploy chain`

`GLOSSARY.md` gains one `## Factory` entry:

> **deploy chain** — the producer workflow, the release tag it creates, and the consumer workflow
> that deploys that tag: `release-please` on push to `main`, the `vX.Y.Z` tag at the release PR's
> merge, and `release-deploy` on the producer's completed run when a `v*` tag points at the run's
> `head_sha`. The producer's name is the edge, the file stem is not; the tag is the deployed
> revision, not the sha; and a run with no tag writes `no release tag at <sha>; nothing to deploy`
> and exits 0 before the deploy step. ADR-0032 owns the decision; the guide names the operator's
> side.

The block above is the shipped entry verbatim, `GLOSSARY.md:171-177`; this decision record states
the same facts and quotes its carrier rather than paraphrasing it. It is defined once, in the
sense the code uses it, and read by ADR-0032 and `docs/apply.md`. A second definition is the
defect ADR-0010 names: one carrier or one reader, never two copies.

### D9 — ADR-0032 records the decision and supersedes nothing

`docs/adr/0032-the-deploy-chain.md`, in the house format: title `# 0032 — The deploy chain`, a
`Status` line (`Accepted, 2026-12-01 (approved in the MIR-347 spec)`), `## Context`, `##
Decision`, `## Consequences`. It records the chain's contract, the frozen producer name, the
default-token cost and the adopted naming convention.

Number 0032 is next. The duplicate `0019` pair and every live citation of it stay untouched; this
decision does not change the runtime selector or the freeze.

### D10 — The expected snapshot is the pins, per file

`tests/github-workflows.test.js` asserts, per file. Every path below is the file as this slice
ships it, under `templates/repo/` — the reference is inert there and an adopting repository copies
it to its root by hand. The root spellings (`.github/workflows/release-please.yaml`,
`release-please-config.json` and the rest) are the adopter's layout after the copy, and this
test does not assert them: planting the reference at the catalog's own root is what D1 forbids.

**Producer** — `templates/repo/.github/workflows/release-please.yaml`:

- top-level `name: release-please`;
- `on: push: branches: [main]` and no other trigger;
- permissions exactly `contents: write`, `issues: write`, `pull-requests: write`;
- one step using `googleapis/release-please-action@v4` (the major is pinned, not a digest);
- the config and manifest inputs name the two JSON files.

**Consumer** — `templates/repo/.github/workflows/release-deploy.yaml`:

- top-level `name: release-deploy`;
- `workflow_run` with `workflows: [release-please]`, `types: [completed]`, `branches: [main]`;
- no `push:` key anywhere in the file;
- the conclusion guard `github.event.workflow_run.conclusion == 'success'`;
- a checkout of `github.event.workflow_run.head_sha` followed by `git fetch --tags`;
- the tag lookup `git tag --points-at "$SHA" --list 'v*' | sort -V | tail -1`;
- the deploy checkout uses the tag output, not the sha;
- the empty result writes exactly `no release tag at <sha>; nothing to deploy` and exits 0
  before the deploy step;
- permissions exactly `contents: read`;
- `concurrency` with `cancel-in-progress: false`.

**Config and manifest** — both under `templates/repo/`, spelled `templates/repo/release-please-config.json`
and `templates/repo/.release-please-manifest.json`:

- `release-please-config.json`: `release-type: simple`, `include-component-in-tag: false`, and a
  `packages` object with exactly the key `"."`;
- `.release-please-manifest.json`: exactly `{".": "0.0.0"}`.

**Every shipped workflow**

- every file under `.github/workflows/` and `templates/repo/.github/workflows/` ends `.yaml`;
- every such file has a top-level `name:` matching `^[a-z0-9]+(-[a-z0-9]+)*$` — bare kebab-case;
- the test asserts the presence of the three properties, never `name == stem`.

**The rename**

- no `.github/workflows/*.yml` remains;
- the four live references read `validate.yaml`, including both filter reads at
  `tests/factory-workflow.test.js:785` and `:786`;
- `docs/specs/catalog-rollout.md` still reads `validate.yml`.

### D11 — The missing live drill is named, not implied

A deploy needs a repository that deploys; this repository has none. There is no drill: a drill
epic would need a disposable repository with a real deploy target, and it would prove the
adopter's repository, not the catalog's text. The acceptance is therefore the text pins and the
offline suite, and the spec says so in those words.

The one thing an adopting repository must observe is the live behaviour the suite cannot prove:
a successful producer run on `main` with a `v*` tag at its `head_sha` fires the consumer and
deploys that tag; a successful producer run with no tag exits green before the deploy step; a
failed producer run does not start the deploy job. That is recorded as the adopter's one
observation, never as a claim made here.

## Testing Decisions

The seam is the existing offline matrix, not a new module. `tests/github-workflows.test.js` is
the new reader: it walks the two workflow directories and both JSON files and asserts the
expected snapshot above. Prior art is `tests/factory-workflow.test.js`, which reads workflow
files and the guide together, and `tests/docs.test.js`, which reads the spec and ADR shapes;
`tests/anonymity.test.js` already walks every YAML and JSON in the tree, so the copied reference
is covered as catalog text without a new exemption.

A good test here asserts an external, rendered property: the name a `workflow_run` would match,
the trigger a run would read, the guard, the lookup command, the exact no-tag message, the
permissions and the tag the deploy checks out. It does not import a helper, simulate a GitHub
event, or assert a byte identity.

The text pins are the whole acceptance because the chain's live behaviour is GitHub's. The test
proves the files carry the shape; the spec states that only an adopting repository can observe
the deploy. Each pin is a presence assertion, and each named absence — the consumer's `push:`
trigger, a `.yml` workflow, `name == stem` — is a separate negative assertion, so a reference
that drops a guard or adds a trigger fails the suite.

The rename is proved by the same suite: `tests/factory-workflow.test.js` reads
`.github/workflows/validate.yaml`, and a `.yml` file fails the naming test's extension check.

## Out of Scope

- A live drill, a disposable deploying repository, or any platform observation. The spec names
  the gap instead.
- The `release-please` action's internals and its version arithmetic; the reference pins the
  action's major only.
- A protected-branch configuration, an App token or any repository setting. Those are operator
  state, named in the guide.
- `repository_dispatch` as a shipped file. It is named as the escape hatch and never shipped.
- A weekly reconcile workflow.
- Making `templates/repo/` a resolvable catalog object. It stays inert.
- Renaming other repositories' consumer workflows; they rename in their own change.
- Editing `docs/specs/catalog-rollout.md` or the duplicate ADR-0019.

## Proposed breakdown

| Stage | Ticket | Owner | Blocked by | Delivers |
| --- | --- | --- | --- | --- |
| 1 | MIR-347 | Planner | — | this spec, ADR-0032, the `deploy chain` term |
| 2 | MIR-348 | Implementer | — | the guide, the reference and its pins, the rename |
| 3 | MIR-349 | Release | — | the release PR, `just sync`, the readback, the acceptance evidence |

Stage 2 is one squash: the guide, the reference, the rename and the pins move together so no
intermediate tree describes files that do not exist. This slice has no cross-slice dependency;
the `Blocked by` cell is the column the spec's format carries for slices that do.

## Further Notes

**Why the tag is the deployed revision.** A sha is a commit; a tag is a release. Deploying the
tag means the deployed revision is the one a human can name, and `--points-at` means the consumer
cannot deploy a tag that happens to be nearby. The business filter is the tag, not the branch,
because `workflow_run` has no tag filter and a release merge is indistinguishable from any other
push to `main` without it.

**Why `sort -V | tail -1`.** More than one tag can point at a sha during a repair or a re-tag.
`sort -V` orders `v1.9.0` before `v1.10.0` where a lexical sort would not, and `tail -1` takes
the highest. The alternative — deploying every tag at the sha — would make one push deploy twice.

**Why the name is frozen but the stem is not.** `workflow_run.workflows` matches a name. A
filename is a local choice; the name is a cross-repository interface. Pinning the stem would
make a harmless file rename a chain break, which is the failure the reference exists to prevent.

**Why no maximum length.** The contract is the edge, not the count. A further hop is allowed and
pins the name it watches where that hop is written; asserting "two links only" would turn a
future integration into a spec violation instead of a new decision.

**Why the release PR carries no CI with the default token.** GitHub suppresses workflows triggered
by events created with the default `GITHUB_TOKEN` to prevent recursion. The release PR is created
by the producer with that token, so no `pull_request` run fires. The post-merge `validate` is the
first check of the released tree; required checks on the release PR need an App token or an
operator-applied check. The guide says this in one place so an operator does not read a green
release PR as a tested one.

**Why the reference is inert.** `templates/repo/` sits outside the catalog the resolver reads. A
resolvable copy would make the reference a deployable object and a second source of truth for
the producer; copying by hand is what keeps the reference a shape an adopter adapts. `just test`
walks it so the shape cannot drift from the rule.

**Reversibility.** Nothing here is a platform feature: the reference, the guide, the rename and
the test are files, and the ADR records the decision. A later decision that changes the release
type, the tag shape or the naming convention is a new ADR and a new spec, which is the point of
the record.
