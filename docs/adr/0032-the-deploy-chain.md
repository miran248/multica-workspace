# 0032 — The deploy chain

- Status: Accepted, 2026-12-01 (approved in the MIR-347 spec)
- Supersedes: nothing. ADR-0010's one-carrier rule stands and is extended to the workflow naming
  convention, not replaced.

## Context

The repository ships one GitHub Actions workflow, `validate`, on push to `main` and on pull
requests, and no release automation. A consumer that wants a deploy tied to its releases has
nothing to copy: no producer that opens a release PR and tags the merge, no consumer that
deploys a tag, no statement of how the two are wired, and no convention the names follow.

The wiring is easy to get wrong silently. GitHub's `workflow_run` matches a workflow's
top-level `name:`, never its path, so renaming the producer breaks the chain without an error on
either side. `workflow_run` has no tag filter and no path filter, so a consumer that fires on
every completed run on `main` deploys on ordinary pushes unless the tag lookup is the filter.
A `push:` trigger on the consumer looks harmless and is a loop. A release-please pull request
opened with the default `GITHUB_TOKEN` triggers no `pull_request` run, so the release PR has no
CI and a protected `main` cannot merge it without a bypass or an App token.

None of this is a feature this repository runs. It deploys nothing. The decision is what the
catalog ships as a reference an adopting repository copies by hand: two workflows and two
release-please files under `templates/repo/`, plus the text that pins them.

## Decision

The catalog ships a **deploy chain reference**, four inert files under `templates/repo/`, copied
by hand into an adopting repository's root:

- a producer, `.github/workflows/release-please.yaml`, named `release-please`, running on push to
  `main` with `contents: write`, `issues: write` and `pull-requests: write`, using
  `googleapis/release-please-action@v4`;
- a consumer, `.github/workflows/release-deploy.yaml`, named `release-deploy`, running on the
  producer's `workflow_run` `completed` for `workflows: [release-please]` and
  `branches: [main]`, with `contents: read`, a `concurrency` group and `cancel-in-progress:
  false`, and no `push:` trigger;
- `release-please-config.json`, with `release-type: simple`, `include-component-in-tag: false`
  (so tags are `vX.Y.Z`, no component prefix) and a single root package;
- `.release-please-manifest.json`, seeded `{".": "0.0.0"}`.

The chain's contract is one testable sentence: **a deploy fires iff the producer's run on `main`
completed successfully and a `v*` tag points at that run's `head_sha`.** The consumer checks out
that `head_sha` with `git fetch --tags`, finds the tag with
`git tag --points-at "$SHA" --list 'v*' | sort -V | tail -1`, and deploys the tag, not the sha.
When no tag points at the sha it writes `no release tag at <sha>; nothing to deploy` and exits 0
before the deploy step. A `workflow_run` workflow runs only from the default branch, so the
consumer is inert until the release PR lands it.

The producer's `name:` is the chain's one interface and is frozen at `release-please`; the file
stem is not the interface, and the consumer's `release-deploy` is not an interface because
nothing reads it. A further hop pins the previous consumer's name where that hop is written. The
catalog asserts no maximum chain length. The watch list contains exactly `release-please`, the
consumer has no `push:` trigger, and no shipped workflow lists its own name.

The catalog adopts one naming convention for every GitHub Actions workflow it ships: a
top-level, bare kebab-case `name:` and the `.yaml` extension. One test walks
`.github/workflows/` and `templates/repo/` and asserts those three properties; it does not
assert `name == stem`, because coupling a local filename to a cross-repository interface makes a
rename change a name. `validate.yml` becomes `validate.yaml` with `name: validate` unchanged, and
its four live references move — the guide's sentence and the three reads in
`tests/factory-workflow.test.js` (`:785`, `:786`, `:794`); the accepted spec that cites the old
filename stays as written.

The reference's cost is stated, not hidden. With the default `GITHUB_TOKEN` the release PR
triggers no CI, so required checks on it are an operator delta and the post-merge `validate` is
the first check of the released tree. The guide names "Allow GitHub Actions to create and approve
pull requests" and a bypass or App token on a protected `main`, and names `repository_dispatch`
as the escape hatch the reference never ships. There is no weekly reconcile.

## Consequences

- An adopting repository copies four files and gets the firing edge, the guard, the tag lookup
  and the green no-tag exit without rediscovering them.
- The producer's name becomes a load-bearing interface: a local rename is a chain break, and the
  reference freezes the name rather than the stem so the two are decoupled.
- The tag, not the sha, is the deployed revision, so the deployed artifact has a human-readable
  release identity and a re-tag is an explicit act rather than an ambiguous sha.
- Every shipped workflow is named and `.yaml`-suffixed, one test proves it, and the test walks
  the inert template so the reference cannot drift from the rule it is the reference for.
- An operator reads the token cost and the two settings before the first release; a green
  release PR is not mistaken for a tested one.
- The reference's live behaviour is not claimed. No live drill exists in this repository, so the
  spec's acceptance is the text pins; the deploy and the no-tag exit are the one thing an
  adopting repository must observe.
- `templates/repo/` stays inert: nothing in the catalog resolves it, `just validate` never sees
  it, and `just test` walks it only as text.
- The decision is reversible with files; a later change to the release type, the tag shape or the
  convention is a new ADR and a new spec, not an edit to this one.

## Amendment, 2026-12-09

This repository now has a version to track and Conventional Commits to derive it from, so the
reason the reference was parked under `templates/repo/` and nowhere else no longer holds. The
producer (`.github/workflows/release-please.yaml`), `release-please-config.json` and
`.release-please-manifest.json` are therefore allowed at this repository's root, beside a
`version.txt` seeded `0.0.0` that the `simple` release type reads and writes. The root copies are
the reference instantiated for a repository that releases itself, not a second carrier of the
reference's rules: an adopting repository still copies all four files by hand.

The consumer stays forbidden at the root. `release-deploy.yaml` fires on a release and runs a
deploy step whose only honest output here is that it did nothing; a deploy for this repository is
a new decision with a real target, not a copy step.

What does not change: `templates/repo/` stays inert with all four files, nothing in
`templates/default.json` names it, no adopter's file changes meaning, and the producer's
`name: release-please` — the chain's one interface — is frozen exactly as the accepted text above
states. The text above stands as the history of what was forbidden and why; this section narrows
one prohibition of it and nothing else.
