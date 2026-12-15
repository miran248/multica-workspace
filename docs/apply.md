# Apply the catalog to a workspace

Run everything from the workspace's own runtime. The `multica` CLI uses that runtime's
credentials; the catalog itself holds none.

That holds for the operations an agent runtime may perform. It does not hold for the operations the
platform reserves to a workspace owner or admin — `property create` and `property update` — where an
agent runtime is refused before it writes anything. A plan that carries one of them — a property the
catalog declares and the workspace has not created yet — runs under the owner's own credentials
instead; the release lane's rule is the same one, act only under recorded authority, access included
([`roles/release.md`](../roles/release.md)). The help page does not answer which operations those
are: `multica property create --help` lists flags and carries no permission note, so the read is the
operation's own answer, `You do not have permission to access this resource`, exit 3. A workspace
may carry no admin at all, so the owner is its only guaranteed actor.

## First install

```sh
git clone <this repository> multica-workspace
cd multica-workspace
just setup
just validate && just test
just sync --dry-run     # inspect the plan first
just sync
just schedule           # optional: install the daily sync
```

The catalog's platform floor is Multica 0.15.1 or newer, declared once in
`templates/default.json`. The resolver refuses a lower version before any plan or write —
`--dry-run` included — against the CLI that runs the sync and each bound runtime's
`metadata.cli_version`, and a version it cannot read refuses rather than passing. Upgrade the CLI
and every bound runtime together: a matching CLI can still dispatch to an older runtime.

`just sync` refuses before any write when it cannot resolve an unambiguous binding or the
platform floor:

| Refusal | Fix |
| --- | --- |
| no owner | add an owner to the workspace |
| no online runtime of a bound provider | start the runtime for that role's `provider`, or for `defaults.required_provider` when the role pins none (`pi`, `dsh` or `codex`) |
| no `origin` | `git remote add origin <url>`; the rendered prompt uses it |
| app not on `https://multica.ai` | `just sync --app-url <origin>` or `MULTICA_APP_URL=<origin>`; an https origin, no path, query, fragment or credentials |
| CLI or runtime below the floor | upgrade the CLI and every bound runtime to Multica 0.15.1 or newer; the refusal names the syncing CLI version, and each failing role with its runtime id and `metadata.cli_version` |
| uncommitted source | commit or stash the checkout |

A second online runtime of a bound provider is not a refusal: the oldest registration binds (by
`created_at`, then `id`) and the plan names it, so a duplicate never moves a role. That is the
state a freshly upgraded built-in leaves beside a pinned profile — stop the duplicate when it is
convenient, not to unblock a sync ([ADR-0056](../docs/adr/0056-the-oldest-online-runtime-binds.md)).

## Create a project

Create a Factory project with `multica project create --workflow Factory`, which binds the Factory
workflow at creation. `just sync` still reconciles an existing project's binding, because an
existing project has no create call to carry it; no project-creation recipe exists and no other
bootstrap path is documented. [ADR-0057](../docs/adr/0057-the-alignment-with-multica-0-15-1.md)
records the 0.15.1 reading behind both calls.

## Bootstrap the workspace properties

On a workspace that does not yet carry a property the catalog declares, `just sync` plans an
owner/admin-only `property create`. Every agent runtime is refused it: the platform answers
`You do not have permission to access this resource`, exit 3, and a seat stops at that operation,
recording the plan instead of retrying it
([ADR-0053](../docs/adr/0053-owner-admin-operations-are-the-human-lane.md)).

The human is the actor: a workspace owner or admin runs `just property create` once, under their
own credentials, in their own shell. The recipe renders the command from `templates/default.json`,
the declaration's one carrier; the name is optional, defaulting when the declaration carries one
property and required, naming the property, when it carries several. A name the catalog does not
declare is refused before any platform call.

A live property that differs from the declaration shows on `multica property list`, or as a
`property` line `just audit` prints. Repair it with `just property update`: update takes no
`--type`, and `--option` replaces the whole option list while keeping option ids and the values
already written to them.

Read the result back with `multica property list`, which shows the declared definition with the
options in declared order. After that, `just sync --dry-run` plans no property operation and the
next `just sync` and daily sync converge.

## Repository prerequisites

The catalog cannot set repository settings, so an operator owns these before a Factory
repository adopts the integration branch:

| Prerequisite | State | Why |
| --- | --- | --- |
| integration branch protection | unprotected | the branch is the epic's key and the base of the spec approval and every delivery PR; it deploys nothing, and the Planner deletes it on acceptance |
| **Automatically delete head branches** | on | a merge from the GitHub UI does not delete the head branch itself, and the release merge deletes the release branch |
| **Allow auto-merge** | off | an armed pull request merges on its checks and completes the linked ticket, bypassing the human gates |
| **Require branches to be up to date** on `main` | on | release order is this requirement plus the Reviewer's `mergeStateStatus`; behind or dirty must fail |

### Requiring an up-to-date head on `main`

**Require branches to be up to date** is the one prerequisite with a procedure, because GitHub
carries it inside *Require status checks to pass* and offers it in two carriers. It is account-level
operator state: a person applies it, the lane is the human seat, and no run writes it.

- **Carrier.** A branch protection rule on `main`, or a branch ruleset targeting `main` with its
  enforcement active. Either satisfies the requirement, and a repository may already use either.
- **Required check.** The repository's own check, selected: the `name:` of the workflow or of its
  job, in the workflow filtered to `main`. The strict switch lives
  inside *Require status checks to pass*, so a carrier with no check selected enforces nothing, and
  GitHub offers a check only after it has run against `main` once.
- **Switch.** *Require branches to be up to date before merging*, on. It is the strict mode of the
  required checks: a carrier that requires the check without it leaves a behind branch mergeable.
- **Scope.** `main` alone. Never the integration branch: the spec PR and every ticket PR target it
  and run no check, so a carrier that matched it would gate them and cost the run the filter saves.

An adopting repository substitutes its own check's `name:`; the guide enumerates none.

### The operator read and its record

A read confirms the carrier took and gives the next reader something to compare against. Read both
endpoints, because the requirement has two carriers and either answers for it:

| Carrier | Read |
| --- | --- |
| branch protection rule | `repos/{owner}/{repo}/branches/main/protection` |
| branch ruleset | `repos/{owner}/{repo}/rules/branches/main` |

A ruleset-governed branch answers `404 Branch not protected` on the protection endpoint while the
requirement is fully in force, so **a protection 404 alone is not absence**. The record says which
carrier answered.

A read is recorded as a dated comment on the epic that owns the repository — one record per read, in
this shape:

| Read at (UTC) | Repository | Allow auto-merge | Delete head branches | Up-to-date on `main` | Applied by | Project binding | Read by |
| --- | --- | --- | --- | --- | --- | --- | --- |

`Applied by` names who set the carrier and the read that confirmed it, with that read's date, and is
filled only when the requirement is present; absent, the field reads `—` and the read is the
operator delta below. Three rules go with the shape:

- Records are **appended and never edited**: a later read is a new record, so the earlier one stays
  as evidence of what was true on its date and a delta an acceptance cites is never erased.
- The **newest record is the baseline**: the expected state comes from this guide's tables and the
  last observed state from the newest record, and nothing is re-derived from a live query before the
  comparison.
- A read of **one repository** is recorded on that repository's epic, so two slices about two
  repositories never edit one register.

The guide states the shape and carries no value of its own — no repository, id or date — because the
catalog is anonymous and no approved document holds live state. The record lives on the ticket,
where the read, its delta and the acceptance already are.

A read that still finds the requirement absent is an **operator delta**: the setting is named, the
lane is the human seat, and it is reported with the record. It is never a park, never a hold on a
green merge and never a write a run attempts, and a later applied read is a new record, not a
correction of the old one. None of this changes what the catalog does: it asserts the expected state
and verifies nothing, no script reads a repository setting, and `just validate` stays offline.

The CI trigger shape is part of the same operator state:

| Trigger | Shape | Why |
| --- | --- | --- |
| `push` | `branches: [main]` | the post-merge run is the only check of the merged tree and the deploy/bookkeeping point |
| `pull_request` | `branches: [main]` | the release PR is the first automated check of the integrated tree; the spec PR and the ticket PRs into the integration branch cost no run |

The catalog ships no check workflow of its own: `just validate` and `just test` are its check,
run locally before delivery. An adopting repository's check runs on `push: branches: [main]`
and on `pull_request: branches: [main]`; filtering an N-ticket spec to those triggers reduces
it from `2N + 2` runs to two — the release PR and the post-merge push.

## The deploy chain

`templates/repo/` is a four-file reference an adopting repository copies by hand into its own
root: the producer `.github/workflows/release-please.yaml`, the consumer
`.github/workflows/release-deploy.yaml`, `release-please-config.json` and
`.release-please-manifest.json`. Nothing in the catalog resolves the directory — `just validate`
never reads it — and the reference deploys nothing: the consumer's deploy step is a placeholder
to replace with the adopter's own command.

The producer runs on `push` to `main` and opens or updates the release PR; the consumer runs on
that producer's completed run and deploys only when a `v*` tag points at the run's `head_sha`.
An ordinary push exits green with `no release tag at <sha>; nothing to deploy`. The producer's
`name:` is the interface — `workflow_run.workflows` matches a name, not a path, and not a filename
stem — so renaming it ends the chain silently. The consumer's own name is not an interface.

The default `GITHUB_TOKEN` costs one thing: a release-please pull request created or updated with
it triggers no `pull_request` run, so the release PR carries no CI. Required checks on that PR are
the adopter's delta, and the post-merge `validate` run on `main` is the first check of the
released tree. Before the first release an operator must:

- enable **"Allow GitHub Actions to create and approve pull requests"**, or the producer cannot
  open the release PR;
- give the release PR a bypass, or a GitHub App token, on a protected `main` — the default token
  cannot push a protected branch.

`repository_dispatch` is the escape hatch when that trigger suppression is unacceptable. The
guide names it; the reference never ships it, because a second workflow would be a second
contract. The producer is idempotent on every push and there is no weekly reconcile workflow.

The config uses `release-type: simple`, which reads and writes `version.txt` and `CHANGELOG.md`.
If the adopter's version lives somewhere else — a `package.json`, a `pyproject.toml`, a
`Cargo.toml` — change the release type (or its `version-file`) and seed
`.release-please-manifest.json` with the current version instead of `0.0.0`. Leave
`include-component-in-tag: false` and the consumer's watch list alone: the `vX.Y.Z` tag shape and
the `[release-please]` edge are the chain.

`changelog-sections` lists every conventional type and hides none, so the generated notes carry
documentation, refactors, tests, build and CI along with features and fixes — the changelog is
the history, not a features-and-fixes sampler. release-please reads the same list to decide
whether a commit is user-facing, so a push that carries only those types also opens a release
pull request, as a patch bump; mark a type `hidden: true` to keep it out of both the notes and
the release. The manifest seeds `0.0.0`, which release-please reads as a first release of
`1.0.0`; with every section visible, that first changelog is the repository's whole history.

## Operational notes

The live runtime binding is operator state: the catalog declares the provider family each role
binds (`agents.<role>.provider`, else `defaults.required_provider`) and a sync resolves the
runtime from `runtime list`. A cutover is recorded here as history, never as a declared value.

| Cutover | From | To | Date |
| --- | --- | --- | --- |
| the live workspace's delivery roles (`implementer`, `planner`, `release`, `reviewer`) | `dsh` | `pi`, image `sbx-pi:1.6.0-13` | 2026-12-02 |

The host seat (`general`) stays on `dsh` under its per-role pin; the refusal table above covers
every family the schema accepts, so the cutover changes neither the table nor the fix. That seat is
also the only one that reads the credential group on the host, so what it may report and how it
answers a name missing from its shell are stated once, as the two credential lines in
[`roles/general.md`](../roles/general.md), and cited here rather than repeated.

A model id is the runtime's spelling of a model, not the model's own name: the same DeepSeek
model is `deepseek/deepseek-flash` on Pi and `deepseek-official/deepseek-flash` on Dsh. So the
catalog declares the id per role (`agents.<role>.model`, else `defaults.model`), and each literal
is the one that runtime lists — read it from the runtime itself (`<runtime> --list-models`), never
from its sibling. The shipped literals are each harness's spelling of the same flash model: Pi's
`deepseek/deepseek-flash` as the default, Dsh's `deepseek-official/deepseek-flash` on the host
seat. Both are flash, because `flash-first-v1` is a policy, not a default: a sibling id such as
`deepseek-v4-pro` passes the family guard, so nothing but the literals keeps the roster cheap.
An id a runtime does not list is not a cosmetic mismatch — that runtime drops the pinned
thinking level and dispatches the request unconfigured, which reads downstream as the wrong model
being consumed. Repair it by naming the right spelling from that runtime's own listing, never by
moving the catalog to the model the malformed request happened to reach. Changing a model is a
catalog edit, not a dispatch workaround.

- The journal and lock live under `.local/config-sync/`; `CONFIG_SYNC_STATE` moves them. A
  second concurrent run of the same workspace reports the lock holder.
- An interrupted run re-plans from live state. It refuses only if the source moved between
  the partial plan and the retry.
- `--keep-unmanaged` skips retirement for one run. Everything the catalog no longer declares
  is archived or deleted otherwise, under the open-issue, label-use, project-workflow and
  autopilot-event guards.
- The issue-link base is operator state, rendered once per sync into every role's contract as
  `app_url` + the workspace slug. It defaults to `https://multica.ai`; a self-hosted operator
  points `--app-url` / `MULTICA_APP_URL` at their own origin, and a value that is not an https
  origin refuses the run before any write. Git stores the `{{workspace_url}}` parameter only.
- Autopilot status and extra triggers are operator state. No sync and no `just schedule` run
  pauses, enables, deletes or reschedules a webhook: `just schedule` ensures exactly one
  enabled schedule trigger and refuses when it finds more than one.
- Repository settings are operator state. Apply the four prerequisites above on every repository
  a Factory project uses: the catalog cannot set repository settings, and a merge from the
  GitHub UI does not delete the head branch itself. Release order is the up-to-date requirement
  and the Reviewer's `mergeStateStatus` read; there is no open-head query and no release park, so
  a repository without the requirement is an operator delta to report, not a gap to fill.
- Leave **Allow auto-merge** off. Auto-merge is a pull-request setting, not a ticket status: an
  armed pull request merges as soon as its checks pass, and the platform completes the linked
  ticket on merge — including a gate-held ticket and a spec child.
  Arming therefore bypasses the human merge gate and can merge an unreviewed spec, waking the
  Planner to promote a set nobody approved. With the setting off, GitHub refuses the arm,
  which is the mechanical guard behind the Reviewer instruction.
- A workflow's declared statuses, where a workflow declares any, are presentation too: sync creates a missing one with the
  workflow write, repairs an existing one through `multica issue-status update`, and reads
  every declared `icon` and `color` back. Built-in statuses, names, categories, descriptions
  and positions are not managed.
- The runtime is verified only by provider and online status. `runtime list` exposes no model
  or thinking-level inventory, so an unsupported model/effort pair surfaces at agent create
  time, not before the write. That is why the model id is chosen from each runtime's own listing
  and pinned per role: a model that advertises no thinking control drops the pinned level
  silently, and a provider segment the runtime does not register refuses the dispatch itself.
