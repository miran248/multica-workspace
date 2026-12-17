# multica-workspace

This repository declares and provisions the one-ticket Change factory for a Multica workspace. It
contains no workspace identity, owner, runtime ID, personal email or private project/repository
name; the sync derives all of them from the live platform. Keep it that way.

## Knowledge

- Factory behaviour, usage and boundaries: [factory/README.md](factory/README.md)
- The declaration itself: [factory/config.json](factory/config.json), `factory/agents/`,
  `factory/columns/`, `factory/skills/`, `factory/sweep.md`, `factory/sync.md`
- Catalogue skills: `skills/` (provenance in `skills/manifest.json` and `NOTICE`)
- Release notes: [CHANGELOG.md](CHANGELOG.md)

## Conventions

- Use Conventional Commits: `type(scope): description`, optional `!` for breaking changes. One PR
  is one squash commit and the PR title is the subject; the squash appends `(#N)`.
- Keep the repository anonymous in code, tests and docs: no live UUIDs, no personal email or user
  name, no home path, and no private repository or project name.
- The repository runs no CI: `npm test` is the check, run it before delivery. Tests never touch a
  live workspace; `tests/factory-sync.test.js` drives `factory/sync.js` against a stateful fake
  `multica`.
- `factory/sync.js` is pure Node stdlib + the `multica` CLI: plan by default, write only with
  `--apply`, read every write back, and converge to zero operations on a second run.
- Skills bind only through `factory/config.json` (`skills[].agents`); unbound catalogue skills are
  deleted rather than kept.
