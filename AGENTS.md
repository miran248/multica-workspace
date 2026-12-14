# multica-workspace

This repository is the anonymous, stateless catalog. It contains no workspace identity,
owner, runtime or consumer URL; a sync derives all of them from the live platform. Keep it
that way — that is what makes the catalog reusable and public.

## Knowledge

- Index: [docs/README.md](docs/README.md)
- Vocabulary: [GLOSSARY.md](GLOSSARY.md); decisions: [docs/adr/](docs/adr/); accepted specs:
  [docs/specs/](docs/specs/)
- Applying it to a workspace: [docs/apply.md](docs/apply.md)
- Using the Factory workflow: [docs/factory.md](docs/factory.md)
- The deploy chain reference: [templates/repo/](templates/repo/) — the four files an adopting
  repository copies by hand; inert to the catalog.

## Conventions

- Use Conventional Commits: `type(scope): description, ABC-123`, optional scope, `!` for
  breaking changes, the ticket key after a comma at the end. One PR is one squash commit: the
  PR title is the subject, never a merge commit, and never type the pull request number — the
  squash appends `(#N)`. Preserve history.
- Shared behavior belongs in `shared/instructions.md`; role behavior in `roles/`; defaults,
  labels and bindings in `templates/default.json`; skills in `skills/<logical-id>/`.
- A skill attaches to exactly one role, declared only in `templates/default.json`. Do not add
  a second binding or a byte pin: Git is the pin, and the skill directory is its file set.
- Never gate a skill's invocation in the catalog: no `disable-model-invocation`, no
  `allow_implicit_invocation: false`. The runtime drops a gated skill from model invocation
  entirely, including a human slash selection (ADR-0003).
- `migrations/changelog.jsonl` is the only place for a rename or an authorized retirement.
  Scope an autopilot event to a workspace slug, or to `"*"` when its title renders identically
  in every workspace and the anonymous catalog cannot name one.
- Keep the catalog anonymous by review: no live UUIDs, no personal email or user name, no home
  path, and no private repository or project name in catalog and documentation files. The
  scanner that enforced this was removed (ADR-0046); the repository's own public origin,
  account handle included, is not identity.
- Every GitHub Actions workflow this catalog ships carries a top-level, bare kebab-case `name:`
  and the `.yaml` extension; `just test` walks `.github/workflows/` and `templates/repo/` and
  asserts all three. The producer's name is a cross-repository interface, so the test never
  asserts `name == stem` (ADR-0032).
- Run `just validate` and `just test` before delivery: the repository runs no CI, so this is the
  check (ADR-0047).

## The sync contract

`just sync` resolves workspace identity, owners, the oldest online runtime of each provider the
catalog binds (`agents.<role>.provider`, else `defaults.required_provider`) and the `origin` URL
live, then reconciles the catalog by name: match → update, archived agent → restore, absent →
create. Absence is retirement, guarded by open issues, label usage, project-bound workflows
and explicit autopilot events. Every write is read back; the journal lives under `.local/`.
Nothing is committed: a converged run leaves Git untouched.

`just schedule` is operator state: it creates the `config-sync` autopilot if missing and
ensures exactly one enabled schedule trigger. A sync refreshes the control's title, prompt and
assignee only; it never creates, deletes, pauses or reschedules it.

## Requirements

Node.js as pinned by `.tool-versions`, npm, `just`, authenticated local `multica`, Git/GitHub CLI
and `zip` for skill imports.
