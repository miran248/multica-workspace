# The owner/admin property bootstrap runbook and recipe

`integration: MIR-823` — the epic's branch, cut from `main` at `161acbb` (MIR-807's release squash,
`#216`, the head the kickoff read). `issue: MIR-824` — the epic's stage-1 spec child, iteration 1 of
MIR-823. The merge of this page's pull request into that branch approves this record and the set at
the end. The set: this child in stage 1, two delivery children in stage 2 (MIR-825 the recipe,
MIR-826 the runbook), the candidate verification MIR-827 in stage 3 and the release MIR-828 in
stage 4, every later stage published `backlog` with its planned owner.

`deployed-surface: none`. The artefact is the catalogue on `main` at the release's merge sha: the
`just property` recipe backed by its script, the apply guide's bootstrap section and the pins that
hold both. No live workspace is written by this iteration.

Accepted 2026-12-15. Approval is the merge of this page's pull request into `MIR-823`, which
approves the spec and the published set together. Nothing here is edited after that merge; a
changed decision is the next iteration's spec.

## Problem Statement

A scheduled daily catalog sync on a workspace that does not yet carry the declared workspace property
stops at the owner/admin-only operation. `just sync` plans `multica property create` for
`hold-reason`, and the platform refuses every agent runtime with `You do not have permission to
access this resource` and exit 3
([ADR-0053](../adr/0053-owner-admin-operations-are-the-human-lane.md)). The rule and the actor split
are stated in `docs/apply.md`, but the guide has no procedure for the human to follow and no concrete
command for them to run, and the justfile has no recipe for it.

The human is left to hand-type the create or update argv from `templates/default.json`, which is the
declaration's only carrier. Hand-typed, it drifts: an update that passes `--type` is refused, and an
update whose `--option` list is shortened replaces the whole list, so the values `stuck` already
wrote to an option can be lost. An agent runtime that tries the operation spends a run on a wall it
cannot move.

## Solution

The catalogue carries one recipe for the two property writes and the guide carries the runbook that
uses it.

`just property <create|update> [name]` is backed by `scripts/property.js`, which reads
`templates/default.json` through the existing catalogue loader and renders the same argv the sync
plan's property operations already emit. `create` carries the declared name, type, description and
options; `update` carries the declared name, description and options, takes no `--type`, and repeats
`--option` once per declared option in declaration order so the platform replaces the whole list
while matching existing options by name and keeping their ids — the values already written survive a
drift repair. The name is
optional and resolves from the declaration; a name the catalogue does not declare is refused before
any platform call. The recipe executes under whatever credentials the shell carries, so the owner
runs it once under their own and an agent runtime receives the platform's own refusal, exit 3, and
stops.

`docs/apply.md` gains a `## Bootstrap the workspace properties` section between "Create a project"
and "Repository prerequisites". It states the sync plan's owner/admin-only `property create` and the
exit-3 refusal, the human's one `just property create` run under their own credentials, the drift
case and its `just property update` repair, the `multica property list` readback, and the next
`just sync` and daily sync converging with no property operation planned. ADR-0053 is cited and not
amended; `README.md` adds no copy.

## Non-goals

- **Automating `property create` or `property update`** from an agent runtime, sync, schedule or
  credential change — the platform refusal and ADR-0053 stand; no seat retries the operation, holds
  the owner's credential or routes around the refusal. The recipe is the human's.
- **A converge or third verb, or a wrapper around `multica property list`** — `create` and `update`
  are the platform's two operations, which one is needed is the sync plan's comparison or the
  refusal / `just audit` line, and the readback is the platform's own list.
- **A fixed `hold-reason` command copy in the justfile, the script or the guide** — `templates/default.json`
  stays the one carrier of the declared name, type, description and option list; a second copy drifts
  when the declaration changes.
- **Changing the sync, route or audit paths** — `deployment.js` stays the comparison that emits the
  property operations, and `scripts/sync.js`, `scripts/route.js` and `scripts/audit.js` do not move.
- **Writing to any live workspace from this iteration** — no property is created, updated, read or
  listed by any run of this slice; the verification reads the candidate tree, and the bootstrap stays
  the human's step.
- **A second copy of the procedure in `README.md`** — the guide is the one home of the runbook.

## Design

The change sits behind two seams and adds none: the recipe surface and the guide's section.

- **The recipe surface seam.** The `just` recipe is one line delegating to `scripts/property.js`,
  which joins the existing recipe surface: a private `main` reached through the one `entrypoint`
  guard, a usage string `--help` prints and a refused invocation reprints, and the same platform
  runner every other recipe writes through. `scripts/property.js` reads the declaration via the
  existing catalogue loader — the same call `just validate` and the sync read — and renders two argv
  shapes, `create` and `update`. The argv's *flags* are the sync effect's own property commands: the
  recipe parses the declaration and builds the argv, and the suite pins that argv equal to the call
  the sync effect makes for the same declaration against the platform double. That is deliberate: the
  alternative — exporting the command render out of `deployment.js` and sharing it — would edit the
  sync path, which this slice's non-goals forbid. One carrier of the declaration
  (`templates/default.json`), one argv per verb, held
  together by a test rather than by a shared export.
- **The guide seam.** The runbook is a section of `docs/apply.md` placed by its heading order,
  written in the guide's existing style: the page's opening already states the owner/admin split and
  quotes the platform's refusal without citing ADR-0053, and the sections above the new one carry
  setup steps, not procedure. This section states the procedure the ADR's Decision points at and
  carries the guide's ADR-0053 link; `### The operator read and its record` sits below it, inside
  the prerequisites. The pins in `tests/docs.test.js` read the page the way the actor-split pin
  already does — the heading order and the terms the section must carry — so a moved or gutted
  section fails rather than reviews.
- **The pattern each piece follows.** `scripts/property.js` follows `scripts/schedule.js` and
  `scripts/sync.js`: `parseArgs`, a `USAGE` string, positional validation before any platform read,
  one `main` through `entrypoint`, a JSON receipt on stdout. The pins follow the existing recipe
  surface: `tests/cli.test.js`'s `REACHED_HERE` entry with a refused invocation, the justfile
  command pin, and `tests/docs.test.js`'s prose pins beside the actor split's.
- **Deletion test.** Delete the `property` recipe or the script's argv rendering and `tests/cli.test.js`
  and the property unit tests fail; delete the guide's section or move it and the docs pin fails;
  change `templates/default.json`'s options and the recipe's rendered argv follows with no code edit,
  because nothing restates the list.
- **Deliberately not built.** No shared command-render export out of `deployment.js`; no `--dry-run`,
  `--converge` or third verb; no live read (`property list`/`property get`) before or after the write;
  no workspace flag on the recipe; no fixed option list in the justfile, the script or the guide; no
  second copy of the runbook outside `docs/apply.md`.

## User Stories

1. As the workspace owner, I want `just property create` to render the declared property's create
   command from `templates/default.json`, so that I can bootstrap a workspace without transcribing
   the declaration by hand.
2. As the workspace owner, I want `just property update` to render the declared property's update
   command with no `--type`, so that I repair a drifted property without the platform refusing the
   flag.
3. As the workspace owner, I want the update to repeat the declared options in declaration order, so
   that `--option` replaces the whole list while the platform keeps existing option ids and the
   values already written to them.
4. As the workspace owner, I want the name argument to default when the catalogue declares one
   property, so that `just property create` is a complete command without a literal name in the
   justfile.
5. As the workspace owner, I want an omitted name refused when the catalogue declares more than one
   property, naming the declared ones, so that the default never guesses which property to write.
6. As the workspace owner, I want an undeclared name refused before any platform call, so that a
   typo costs no refused request and no partial write.
7. As an agent runtime, I want the recipe to run through the platform as every other recipe does, so
   that I receive the platform's own `You do not have permission to access this resource`, exit 3,
   and stop rather than retry.
8. As the workspace owner, I want no retry, fallback, credential handling or workspace flag in the
   recipe, so that it acts only under the credentials my own shell carries.
9. As the operator, I want `just property --help` to print the usage and a refused invocation to
   reprint the same usage, so that the surface documents itself the way every recipe does.
10. As the operator, I want the recipe to join the recipe surface — private `main`, one entrypoint
    guard, `REACHED_HERE` entry and justfile command pin — so that a new recipe cannot skip the
    surface the suite reads.
11. As the operator, I want the recipe's argv pinned equal to the sync plan's property commands, so
    that a change in either carrier fails the suite instead of reaching a live workspace differently.
12. As the operator, I want the guide's `## Bootstrap the workspace properties` section between
    "Create a project" and "Repository prerequisites", so that I meet the property step before the
    repository prerequisites and not buried in operational notes.
13. As the operator, I want the section to quote the sync plan's `property create` and the platform's
    exit-3 refusal, so that I recognise the failure a sync stops on.
14. As the operator, I want the section to name the human as the actor and the one `just property
    create` command they run under their own credentials, so that I know the run is mine and not a
    seat's.
15. As the operator, I want the drift case and its `just property update` repair in the section, so
    that a live property that differs from the declaration has a stated path.
16. As the operator, I want `multica property list` as the readback, so that the platform's own list
    proves the definition and no wrapper stands between me and it.
17. As the operator, I want the section to end on the next `just sync` and the daily sync converging
    with no property operation, so that I know the bootstrap is complete.
18. As the reviewer, I want ADR-0053 unchanged and cited by the section, so that this slice adds a
    procedure and no rule.
19. As the reviewer, I want the guide to restate no declared option list, so that
    `templates/default.json` remains the declaration's only carrier.
20. As the reviewer, I want `tests/docs.test.js` to pin the section's order and terms, so that moving
    or gutting the section fails the suite.
21. As the reviewer, I want no script outside the property recipe to call `property create` or
    `property update`, so that no agent runtime, sync, schedule or credential change gains a path to
    the owner/admin-only write.
22. As the reviewer, I want `deployment.js` and the sync, route and audit paths unchanged from the
    base, so that the comparison stays the comparison.
23. As the general seat, I want candidate verification to read the candidate tree, the pins and the
    suite before the release merges, so that a PASS names a verified tree.
24. As the release lane, I want one squash onto `main` carrying the recipe, the runbook and their
    pins with the suite green at the released head, so that the catalogue lands in one reviewable
    commit.
25. As a future iteration, I want the spec to fix the recipe grammar, the argv shapes and the
    runbook's required terms, so that a later change to either is a new spec and never a silent
    widening.

## Implementation Decisions

- **D1 — The recipe surface is `just property <create|update> [name]`, backed by
  `scripts/property.js`.** The justfile carries one `property` recipe delegating to
  `scripts/property.js` with its arguments forwarded, and nothing else: no flags, no name and no
  command copy. `scripts/property.js` keeps its `main` private, runs it through the one entrypoint
  guard, prints a usage string on `--help`, and refuses a missing verb, an unknown verb or extra
  positional arguments by printing that same usage. The surface is exactly the two verbs and the
  optional name; no `--dry-run`, no converge verb and no third verb is added.
- **D2 — The name resolves from the declaration, never from a literal.** `scripts/property.js`
  reads `templates/default.json` through the existing catalogue loader and takes the declared
  properties as the only name set. When the name is omitted, it resolves only if the declaration
  carries exactly one property; a declaration with zero or several properties and no name is refused,
  naming the declared properties. A name the declaration does not carry is refused before any
  platform call, naming the declared properties. No `hold-reason` literal appears in the justfile, in
  the script's name
  resolution or in the guide's command.
- **D3 — The argv matches the sync plan's property commands.** `create` renders `property create
  --name <name> --type <type> --description <description>`, then one `--option <option>` per declared
  option in declaration order. `update` renders `property update <name> --name <name> --description
  <description>`, then the same `--option` repetition, and carries **no `--type`**. Options are passed
  as their declared names with no colour suffix, because the declaration carries none; the platform's
  `--option` on update replaces the full list and matches existing options by name, so their ids and
  the values already written survive. The update's target operand is the declared name — the platform
  accepts id or name — where the sync effect passes the live record's id. The flags and their order
  are the sync effect's own; the two shapes are pinned equal for the same declaration by a test that
  drives the sync effect's property operation against the platform double and compares the recorded
  call's flags with the recipe's argv.
- **D4 — Execution and refusal.** The recipe executes the write through the existing platform runner,
  the one platform boundary, against the `multica` CLI the shell carries, and adds no retry, no
  fallback, no credential handling and no workspace flag. On success it prints the returned definition
  as JSON. A refusal is the platform's own message on stderr and its own exit status, propagated
  unchanged: an agent runtime gets `You do not have permission to access this resource`, exit 3, and
  stops; the recipe never reads live state (`property list`, `property get`) before or after the
  write.
- **D5 — The runbook is a section of `docs/apply.md`.** `## Bootstrap the workspace properties` sits
  after `## Create a project` and before `## Repository prerequisites`. It carries: (a) what the sync
  plan does on a workspace missing the declared property — plans an owner/admin-only `property
  create`, which every agent runtime is refused with `You do not have permission to access this
  resource`, exit 3, and at which a seat stops and records the plan, citing ADR-0053 by link; (b) the
  human as the actor, running `just property create` once under their own credentials in their own
  shell, naming the declared property when the declaration carries several; (c) the drift case — a
  live property that differs from the declaration as `multica property list` shows it, or a `property`
  line `just audit` prints — repaired by `just property update`, with the note that update takes no
  `--type` and that `--option` replaces the whole list while keeping option ids and their values; (d)
  the readback, `multica property list` showing the declared definition with the options in declared
  order; and (e) the convergence, `just sync --dry-run` planning no property operation and the next
  daily sync converging. The section restates no declared option list and no fixed `hold-reason`
  argv, carries no workspace id, slug, date or live value, and `README.md` adds no copy. ADR-0053 is
  cited and not amended.
- **D6 — The pins.** `tests/cli.test.js`'s `REACHED_HERE` gains the property recipe with a refused
  verb, so the guard path, the usage and the stdout/stderr contract are asserted, and the justfile
  command pin gains the property recipe's command. The property unit tests cover: the create argv and
  the update argv (asserting the absence of `--type` on update and the declared option order), the
  option-replacement shape, the undeclared name refused with no platform call, the single-property
  default and the multi-property refusal, and the argv parity with the sync effect's recorded property
  call. `tests/docs.test.js` pins the section's placement between the two neighbouring headings and
  its terms — the exit-3 refusal, the human's `just property create` and `just property update`, the
  `multica property list` readback, the next sync converging, the ADR-0053 link and the absence of a
  `README.md` copy — beside the actor split's existing pins.
- **D7 — What does not move.** `scripts/deployment.js`, `scripts/sync.js`, `scripts/route.js`,
  `scripts/audit.js`, `scripts/schedule.js`, `templates/default.json`, `routes/` and ADR-0053 are
  unchanged. The drift comparison stays the sync plan's and the audit's; the recipe adds no third
  comparison.

## Testing Decisions

The repository runs no CI (ADR-0047), so the offline matrix is where the recipe and the runbook are
held, and the verification child is where the candidate tree is read before the release.

- **Good tests compare behaviour a reader can see**: the argv the recipe would send for the declared
  catalogue, the exit and message of a refused invocation, the absence of a platform call for an
  undeclared name, the recorded sync effect call the argv is compared with, and the guide's heading
  order and terms. Not private helpers, and never a whole file quoted back.
- **Every rule gets a negative.** An update that carries `--type` fails the argv assertion; an option
  list out of declaration order or shortened fails; an undeclared name that reaches the platform
  fails; a two-property declaration with no name that defaults fails; a moved guide section or a
  dropped exit-3 term fails the docs pin; a reverted sync effect's property call that differs from the
  recipe's argv fails the parity pin.
- **Prior art**: `tests/cli.test.js`'s `REACHED_HERE` loop and justfile command pin for the recipe
  surface; `tests/schedule.test.js` and `tests/sync.test.js` for driving a recipe against the fake
  platform and reading `state.calls`; `tests/docs.test.js`'s prose pins for the operator read, the
  actor split and the repository-state statements.
- **Which modules are tested**: the property recipe script and its argv rendering, the justfile
  recipe, the catalogue loader's declaration read as the tests already exercise it, the sync effect's
  property operation through the test double, and `docs/apply.md` through `tests/docs.test.js`. No
  production module beyond the new script and the justfile is edited, and `scripts/deployment.js` is
  read by the parity test, never edited.
- **Seams used**: the recipe's own exported plan/argv function through the test module (the same way
  other recipes are exercised), the `REACHED_HERE` process seam for the guard and usage, the fake
  platform's recorded calls for argv parity, and the guide's heading order through the docs pins.

## Live acceptance

No live workspace is written by this iteration, so the acceptance evidence is read on the candidate
tree before the release merges and on the released head after it. The catalogue is stateless, so the
evidence belongs on the verification and release tickets, never in this repository.

| Scenario | Shape | Expected evidence |
| --- | --- | --- |
| the candidate tree | the integration branch head before the release merges | `just validate` and `just test` green at the candidate head; the head and its tree recorded |
| the recipe surface | `just property --help` and a refused verb in the candidate checkout | the usage printed through the guard; the refused verb reprints the same usage and exits 1 |
| the argv | the property unit tests against `templates/default.json` and the sync effect's recorded property call | create and update argv equal the sync effect's flags, update carries no `--type`, options repeat in declared order |
| the runbook | the docs pin and a read of `docs/apply.md` | the section sits after "Create a project" and before "Repository prerequisites" with the refusal, commands, readback and convergence; ADR-0053 unchanged; `README.md` carries no copy |
| the refusal | the candidate tree's callers and the suite | no script outside the property recipe calls `property create` or `property update`; no live workspace was written |
| the release | the release merge on `main` | the merged tree equals the verified candidate tree; `just validate` and `just test` green at the released head |

## Out of Scope

- **Automating the property writes from any agent runtime, sync, schedule or credential change.** The
  platform refusal and ADR-0053 stand; the human lane is the actor.
- **Amending ADR-0053 or re-deciding the actor split.** The runbook is the procedure its Decision
  points at and adds no rule.
- **Changing the sync, route or audit paths, the drift comparison or the declared property itself.**
  `deployment.js` and `templates/default.json` keep their text.
- **Any live workspace operation.** No run of this slice lists, reads, creates or updates a property
  on a live workspace; the human's run is theirs.
- **A second copy of the procedure, a converge verb, a `property list` wrapper or any other
  repository.** One guide, two verbs, one repository.

## Proposed breakdown

Iteration 1 — the owner/admin property bootstrap runbook and recipe. Two parallel delivery children in
stage 2, then the closing pair at stages 3 and 4. Every child is published `backlog` by this run,
with `Repo:`, its `Kind:`, its planned owner and its `## NON-GOALS`; this spec child is stage 1, so
the frontier reaches stage 2 only after this page's pull request merges.

| stage | ticket | owner | Blocked by | delivers | check |
| --- | --- | --- | --- | --- | --- |
| 1 | [MIR-824](https://multica.ai/miran248/issues/MIR-824) — Spec: the owner/admin property bootstrap runbook and recipe | planner | — | this page and the published set | this pull request merged on `MIR-823` |
| 2 | [MIR-825](https://multica.ai/miran248/issues/MIR-825) — Property: the just property create/update recipe | implementer | — | the property recipe script reading the declaration, the justfile recipe, the argv parity and the unit and surface pins | `just validate` and `just test`; both verbs' argv, no `--type` on update, an undeclared name refused before any platform call, the sync effect's recorded call equal |
| 2 | [MIR-826](https://multica.ai/miran248/issues/MIR-826) — Docs: the workspace property bootstrap runbook | implementer | — | the `## Bootstrap the workspace properties` section in `docs/apply.md` and its docs pins | `just validate` and `just test`; the section's placement and terms pinned; ADR-0053 unchanged; no `README.md` copy |
| 3 | [MIR-827](https://multica.ai/miran248/issues/MIR-827) — Verify the property bootstrap runbook and recipe | general | — | the candidate tree read before the release: the recipe, the runbook, the pins and the suite | a verdict at `in_review` on the general seat naming the candidate head and tree |
| 4 | [MIR-828](https://multica.ai/miran248/issues/MIR-828) — Release: the property bootstrap runbook and recipe | release | — | one squash onto `main` carrying the verified candidate tree | `just validate` and `just test` green at the released head; merged tree equal to the verified candidate tree |

`Blocked by` is empty for every child: one repository, one integration branch, no cross-slice edge, so
the stage barrier is the only wait.

### Stage 2 — the recipe and the runbook, in parallel

The two stage-2 children touch disjoint carriers. The recipe child owns the new script, the justfile
recipe, the recipe surface test's `REACHED_HERE` entry and command pin, and the property unit tests
including the argv parity with the sync effect; it edits no page under `docs/`. The runbook child owns
the `docs/apply.md` section and its pins in `tests/docs.test.js`; it edits no script, no justfile and
no recipe test. Both may add their own test file, and neither needs the other's diff: the runbook's
command is the recipe's surface, which this page fixes as text (D1, D5), so the two land together in
any order.

### Stage 3 — Verify, and stage 4 — Release

The verification child carries `Kind: verification`, opens no pull request, reads the container's
integration branch head as the candidate tree and records its verdict at `in_review` on the general
seat; its evidence is the suite, the argv pins, the guide's section and the callers reading. The
release child carries `Kind: release`, its pull request is its own key into `main`, it composes from
the verified candidate head and merges the verified tree, and records its readback. Both are held in
`backlog`: the release is promoted only on a verification PASS naming a verified candidate tree.

## Further Notes

Facts measured while writing this page, recorded so the next run reads them rather than re-deriving
them.

**Baseline at the cut point.** The checkout's `.tool-versions` pins node `26.12.0`; at `161acbb`
(`origin/main`), `npm ci && just validate` is green and `just test` is 341 pass, 0 fail, 0 skipped.
This page adds only a page under `docs/specs/` and its index row, so the suite is unchanged by this
commit; the delivery children's checks are the first place the recipe and the page's pins are read.

**Today's declaration renders one property.** `templates/default.json` declares `properties` with one
entry today — name `hold-reason`, type `select`, description `Why a ticket is blocked. Written only
by the stuck route.` — so D2's single-property default resolves and the recipe renders one create or
one update command. The recipe reads this entry through the catalogue loader, so the name, type,
description and the option list with its order are the declaration's, never a copy here.

**The platform's two property operations, as the CLI spells them.** `multica property create` takes
`--name` and `--type` (required) plus `--description` and repeatable `--option`. `multica property
update <id-or-name>` takes `--name`, `--description` and repeatable `--option`, has no `--type` flag
at all, and documents that `--option` replaces the full option list while existing options are matched
by name so their ids and the values already set survive. `multica property list` is the readback and
takes no name argument. An agent runtime's call is refused with `You do not have permission to access
this resource` and exit 3 (ADR-0053).

**The sync effect's property calls.** `scripts/deployment.js` discovers properties with `property
list`, compares them by name with options as names, and plans `property create` (name, type,
description, options) or `property update <id>` (name, description, options — no type). The recipe's
argv mirrors those flags; the update's target is the name because the recipe reads no live id. The
parity pin drives the sync effect against the platform double and compares the recorded call, so a
change in either carrier fails the suite; `deployment.js` itself is not edited.

**No live write this iteration.** The bootstrap the runbook describes is the human's step on a
workspace that lacks the property. This iteration's runs write no workspace property; the verification
reads the candidate tree and the suite, and the release readback compares the merged tree with the
verified candidate.
