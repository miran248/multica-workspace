# 0047 — The repository runs no CI

- Status: Accepted, 2026-12-10 (decided in MIR-567)
- Supersedes: nothing. The deploy chain reference in
  [0032](0032-the-deploy-chain.md) is untouched; the repository's own `validate` run leaves.

## Context

The repository ran `validate` on `push` to `main` and on `pull_request` to `main`: `npm ci`,
`npm run validate` and `npm test`. Every delivery already runs the same two commands locally
before it opens a pull request, so the run reported a tree that had been checked the same way
an hour earlier.

It also could not guard what it was aimed at. A release pull request is opened with the
default `GITHUB_TOKEN`, and GitHub holds its `pull_request` run until someone with write
access approves it. A required check that nothing can produce without a personal access token
or a GitHub App is not a gate; it is a stall. The catalog takes neither credential, so the
check has to go, not the PR.

## Decision

`.github/workflows/validate.yaml` is deleted. `just validate && just test` run locally before
delivery and are the check. The `main-required-checks` ruleset drops the `validate` status
check with it.

## Consequences

- A pull request carries no automated check; the local run and the review are what stand behind
  a merge, and a contribution that skips both reaches `main` unnoticed.
- The release pull request has no run to approve and no check to satisfy, so the release flow
  stops depending on a credential GitHub requires but the catalog refuses.
- The reference is unchanged: `templates/repo/` still ships `release-please` and
  `release-deploy`, and an adopting repository still supplies its own check.
