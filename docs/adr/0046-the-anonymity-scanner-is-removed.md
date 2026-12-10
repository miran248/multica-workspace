# 0046 — The anonymity scanner is removed

- Status: Accepted, 2026-12-10 (decided in MIR-566)
- Supersedes: [0001](0001-anonymous-stateless-catalog.md)'s enforcement consequence only; the
  anonymity and statelessness decision stands.

## Context

[ADR-0001](0001-anonymous-stateless-catalog.md) kept the catalog anonymous, and
`tests/anonymity.test.js` enforced it by scanning every file for a live UUID, a personal email,
an absolute home path, the consumer workspace handle and a consumer project name.

The scanner could not coexist with the release the catalog now generates. release-please
writes `CHANGELOG.md` with commit and issue links to the repository's own public origin, which
carries the account handle; the 1.0.0 release pull request failed exactly one test, the
scanner, and every one of its matches was the catalog citing itself.

The rule the scan was meant to serve is narrower than the scan: a consumer's *private*
repositories and projects must not appear. A public repository cannot hold that denylist
without publishing the names it exists to keep out, and the public handle is the origin of the
repository the catalog ships from, so it is not identity.

## Decision

`tests/anonymity.test.js` is deleted. `AGENTS.md` keeps the contract as a review rule: no live
UUID, no personal email or user name, no home path, and no private repository or project name.
Nothing scans for it; the review does.

## Consequences

- A generated changelog may link the public repository it belongs to, so the release pull
  request is not blocked by its own changelog.
- A private repository or project name entering the catalog is a review finding rather than a
  failing test, and no check in CI can catch it.
- The offline suite loses the file that restated the consumer's identity in order to forbid it.
