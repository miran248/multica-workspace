# The platform floor and a leaner always-on contract

`integration: MIR-513` — forked from `main` at `617c3d0`. The spec is delivered under this
topology, so the record is what a rework and a later reader check against.

Accepted 2026-12-09. Approval is the merge of this spec's pull request into `MIR-513`, which
completes MIR-514 and approves the published set — MIR-518 in stage 2, MIR-519 in stage 3, MIR-520
in stage 4, and the release child MIR-521 in stage 5. MIR-513 is the epic. ADR-0043 records the
floor's replacement rule and supersedes ADR-0030's; ADR-0032's D1 gains a dated amendment; the
runtime-selector ADR takes `0042`. ADR-0010 is the rewrite's boundary, and
[the deploy chain](deploy-chain.md) is the record that parked the duplicate `0019` pair
deliberately. No verification child is published, for the reason D10 states; the epic records the
gap.

## Problem Statement

**The floor's number costs a decision.** ADR-0030 declares the floor once and refuses below it,
which is the part that works. Its consequence line then makes the constant a rule: "a later
minimum is a new decision and a new spec, not an edit to the number"
([0030](../adr/0030-the-catalog-declares-a-platform-floor.md)). That was written when a platform
release was a rare event and the contract genuinely depended on the new capabilities. It is now
the thing standing between the owner and a one-line change: a number that must move because the
platform moved costs an ADR, a spec, a slice and a release. Nothing in the refusal, the both-sides
check or the one declaration needs that. The rule has outlived its argument, and the repository
has no way to say so except by superseding it.

**The always-on surface is repeated prose.** The rendered project instructions a run receives are
mostly the daemon's own brief; this catalog adds `shared/instructions.md` and `roles/*.md`, of
which `roles/planner.md` alone is 12 474 bytes. Every byte there is paid on every run of every
seat, and the same rules are restated across the role, the skill that publishes what the role
decides, the generated workflow and the guide. ADR-0010 called a second copy a defect; nothing
since has measured the contract against it, so the copies have accumulated. The platform's own
0.14.3 work — "enforce agent rules in lints/tests and prune redundant agent docs" — moves in the
same direction on the other side of the line.

**The repository cannot release itself, and it carries a duplicate decision number.** It has one
GitHub Actions workflow, no release automation and no repository version, while it ships a
release-please reference that an adopting repository copies by hand — a reference it forbids
itself, because it had nothing to release. It also has two files numbered `0019`: the freeze
decision, cited by ADR-0040's amendment, the guide and the suite, and the runtime selector, which
landed second and is cited by two notes and by the two ADRs that superseded part of it. The
deploy-chain slice parked that pair on purpose, because it changed neither decision. This slice
does not change them either — but it is the slice that can see the whole citation set, and a
duplicate number that is already visible is cheaper to correct now than after a third file lands
on it.

## Solution

Five movements, each with the alternative it rejects:

- **The rule behind the number changes; the number's protections do not.** A new ADR supersedes
  ADR-0030's "a later minimum is a new decision and a new spec" and states the replacement rule:
  `platform.floor` is a configuration constant, bumped by a ticket that moves every carrier and
  its test in one pull request, while release-please owns repository versions and the platform
  floor stays a platform fact. The both-sides check, the refusal before any write and the one
  declaration stay exactly as they are.
- **The floor moves to 0.14.3 in every carrier, in one pull request.** The declaration, the four
  prose surfaces that state it, and the seven test files that pin the literal move together; the
  fixtures stop defaulting to a hard-coded version, so the next bump is one number and its
  restatements rather than a rename across the suite.
- **The always-on surface is trimmed to ADR-0010's boundary.** `shared/instructions.md`,
  `roles/*.md` and the four skills that restate the shared contract are cut only where the rule
  already has another carrier — a status, a handler, a test pin, another document. The delivery
  publishes its inventory, so the reviewer checks that every deleted sentence has a destination
  instead of checking a word count.
- **release-please lands at this repository's root, and ADR-0032's D1 is amended to allow it.**
  The producer, the config and the manifest move to the root; the consumer does not, because this
  repository still deploys nothing. `templates/repo/` keeps all four files as the adopter's
  reference, and no adopter's file changes meaning.
- **The duplicate `0019` is corrected by renumbering the later file.** The runtime selector takes
  `0042`, every live citation of that decision moves with it, the freeze decision keeps `0019`,
  and the numbering rule plus a test make the next duplicate visible at review rather than at the
  next archaeology.

The floor is declared ahead of the runtime that proves it — the owner's chosen ordering, recorded
as a named exception rather than hidden. The release readback states which side of the refusal the
workspace is on.

## User Stories

1. As the repository owner, I want the floor's number to be a configuration constant, so that a platform release does not cost an ADR, a spec, a slice and a release.
2. As the repository owner, I want the replacement rule to say what the old rule keeps, so that the both-sides check and the refusal are not re-litigated with every bump.
3. As a reviewer, I want the new rule to say what it cannot do — it does not lower the floor and it does not remove the refusal — so that a bump cannot become a quiet narrowing of the supported platform.
4. As an operator, I want the refusal to keep naming both sides and both versions, so that a version skew is still visible before any write.
5. As an operator running `--dry-run`, I want the refusal to fire before the plan, so that a plan printed against an unsupported platform never reads as a result.
6. As a maintainer, I want every carrier of the number to move in one pull request, so that no intermediate tree states a floor the catalog does not mean.
7. As a maintainer, I want the carrier list read from the repository rather than remembered, so that a carrier added later is found by the same search instead of by luck.
8. As a maintainer, I want the fixtures to default to the declared floor, so that the suite does not encode the digits in a second and third place.
9. As a maintainer, I want the prose assertions built from the declared value, so that a carrier left behind fails the suite while the bump itself needs no test edit.
10. As a reviewer, I want the below-floor and above-floor cases derived from the declaration, so that the refusal is proved at every number instead of at the one the test was written for.
11. As a maintainer, I want the home floor stated in the guide where the refusal is, so that an operator reads the requirement and the row that fixes it in one place.
12. As a Planner run, I want `roles/planner.md` smaller, so that every run pays less for the same contract.
13. As a Planner run, I want every rule I execute to stay stated in the seat that executes it, so that the trim cannot leave me obeying a rule nobody wrote down.
14. As a reviewer, I want the delivery's inventory table — rule, one home, pin — so that I check destinations instead of debating word counts.
15. As a maintainer, I want a sentence deleted only when another carrier states the same rule, so that the cut is a deduplication and not an opinion about what reads as redundant.
16. As a maintainer, I want the skills' provenance to record divergence, so that the next reader can tell a deliberate fork from drift.
17. As a maintainer, I want a skill that is left untouched to keep its provenance status, so that the manifest does not claim a rewrite that did not happen.
18. As a maintainer, I want the provenance's own test to check the manifest's shape rather than restate its arithmetic, so that a provenance change is one file's edit.
19. As the repository owner, I want release-please at this repository's root, so that the catalog has a version derived from Conventional Commits.
20. As an adopter, I want the reference under `templates/repo/` to stay exactly as it is, so that copying it by hand still yields the four files the deploy chain documents.
21. As an adopter, I want nothing in the catalog's own configuration to resolve `templates/repo/`, so that the reference cannot become a second source of truth for my workflows.
22. As a reviewer, I want ADR-0032's amendment dated and additive, so that the accepted decision stays readable as the history of what was forbidden and why.
23. As a reader, I want the amendment to name what it keeps — the consumer half of D1, the inert reference, no adopter's file changing meaning — so that the reversal is scoped to the producer.
24. As a maintainer, I want exactly one ADR to carry `0019`, so that a citation of the freeze decision means the freeze decision.
25. As a maintainer, I want the selector decision's new number to carry its title and status line, so that the file does not lie about the number it holds.
26. As a maintainer, I want every live citation of the selector decision updated with it, including the bare-number ones, so that no citation silently re-points at the freeze decision.
27. As a reader, I want the accepted records to stay as written, so that a superseded text remains the history of what was decided at that date.
28. As a reviewer, I want the ADR numbering rule stated and checked, so that a duplicate number is caught at review rather than discovered by a later slice.
29. As the repository owner, I want the floor declared before the runtime proves it, with the refusal named as the accepted consequence, so that the honest failure mode is recorded instead of a silent half-apply.
30. As an operator, I want the release readback to name which side of the refusal the workspace is on, so that the epic is not accepted on an assumption about the desktop app.
31. As a future maintainer, I want the verification's absence named with its reason and the condition that lifts it, so that the rule is not quietly retired along with the child.
32. As a future maintainer, I want the next slice under a synced workspace to publish the verification child and argue nothing, so that the exception expires by itself.

## Implementation Decisions

### D1 — The floor's rule becomes a configuration constant, and ADR-0043 supersedes ADR-0030's

A new decision file, `docs/adr/0043-*.md`, supersedes the consequence line of
[ADR-0030](../adr/0030-the-catalog-declares-a-platform-floor.md) that makes a later minimum "a new
decision and a new spec". It is a supersession by number, not an edit: ADR-0030's accepted text
stays exactly as written, which is the precedent
[ADR-0005](../adr/0005-the-merged-spec-pr-is-the-approval.md) set on ADR-0004 and the one
`docs/adr/README.md` states.

The replacement rule: **`platform.floor` is a configuration constant.** A ticket bumps it by
moving every carrier and every test that pins it in one pull request. Repository versions belong
to release-please, derived from Conventional Commits; the platform floor stays a platform fact and
no release version may lower it.

The new rule keeps what ADR-0030 argued correctly, and the ADR says so:

- the check runs **against both sides** — the syncing CLI and each bound runtime's
  `metadata.cli_version`;
- the **refusal comes before any plan or write**, `--dry-run` included, and a version that cannot
  be read refuses rather than passing;
- the floor is declared **once**, and the prose states it as documentation, never as a second rule.

The new rule cannot do two things, and the ADR names both so a bump cannot smuggle either:
it **cannot lower the floor** — a bump moves the minimum forward, and a lower number would be a
different decision with a different argument — and it **cannot remove the refusal** — the refusal
is what makes the floor a fact instead of a hope.

*Rejected:* editing ADR-0030's consequence line. The repository's ADR rule is immutable once
accepted, and a decision that changes another is a new file that supersedes by number. Editing the
old line would also destroy the argument a reader needs to understand why the rule exists.
*Rejected:* a second ADR beside ADR-0030 rather than superseding it. Two live rules for one number
is exactly the second carrier ADR-0010 calls a defect.

### D2 — 0.14.3 moves every carrier, in one pull request

The number's carriers are fixed by the repository, not by memory. At this spec's head there are
five prose or data carriers and seven test files, and the slice moves all of them together:

| Carrier | What it holds |
| --- | --- |
| `templates/default.json` | `platform.floor` — the one declaration; the only JSON in the catalog that declares a floor, which the existing suite already asserts |
| `README.md` | the floor sentence that opens the catalog's own description |
| `docs/apply.md` | the floor paragraph and the refusal table's "CLI or runtime below the floor" row |
| `GLOSSARY.md` | the `version floor` entry, which is the term's one definition |
| `docs/factory.md` | the guide's platform-floor section, which states the floor and the refusal for a reader of the workflow |
| seven test files | `tests/native-dependencies.test.js`, `tests/sync.test.js`, `tests/workspace.test.js`, `tests/cli.test.js`, `tests/factory-workflow.test.js`, `tests/support/helpers.js`, `tests/support/platform.js` |

The last row is the correction this spec makes to its own briefing: the epic named "the tests that
pin it" and the spec child's scope said six files with five listed. The repository has seven
files that pin the literal; the list above is the repository's. A carrier list that is one file
short is the half-applied contract the floor exists to prevent, so the list is stated as an
enumeration and the delivery re-runs the same search before it opens for review.

**The two ADRs that name 0.13.0 are not carriers.** ADR-0029 and ADR-0030 name the floor as it
stood at their decision date; their accepted text is history, not live documentation, and ADR-0030
already carries a dated note that says in those words that the accepted text stands as history.
`docs/specs/native-dependencies.md` is the same shape. None of the three is edited: an accepted
record that is corrected after the fact stops being a record
([ADR-0021](../adr/0021-the-spec-records-the-rule-not-the-live-state.md)).

The `docs/apply.md` refusal row already names the floor in its fix cell — `Multica 0.13.0 or newer` —
so the row's version moves with the declaration and nothing else in the row changes. The number
stays stated once inside the row: the operator reads it there, and the row is the operator's side
of the refusal.

*Rejected:* moving the declaration now and letting the prose follow on its next edit. That is how
the number ends up stated twice with two values, and the refusal's own message becomes the place
it is discovered.

### D3 — The fixtures stop encoding the version; the suite derives it from the declaration

The suite encodes 0.13.0 in three kinds of place: the fixture's fake binding and fake runtimes
default to it, several assertions match the digits in a regular expression, and a few compare
against the literal. That is the reason a bump costs a test edit today, and it is the "two places"
this decision removes.

- **The fixtures read the declaration.** `tests/support/helpers.js` and `tests/support/platform.js`
  build their default versions from `templates/default.json`'s `platform.floor`. A fake platform
  is therefore at the declared floor unless a test says otherwise, and the fixtures never carry
  the digits.
- **A below-floor version is derived, never typed.** The refusal's cases build their versions from
  the declared value — one patch below, one minor above, an unreadable string — so the refusal is
  proved at every number instead of at the number the test was written for. The unreadable and
  null cases keep their own shape; they are about the reader, not the number.
- **Prose assertions are built from the declared value.** The guide, README, apply and glossary
  sentences are matched by a pattern built from `platform.floor`, so a carrier left behind fails
  while the assertion itself never carries a version.
- **The declaration is checked for shape, not for digits.** The suite asserts that the declared
  value is a dotted numeric version, that no other JSON declares a floor, and that the resolver
  reports the declared value as its `platform_floor`. It does not assert `floor === '0.14.3'`: a
  literal there would be the second place the bump pays for, and the rule D1 states — a bump moves
  every carrier in one reviewed pull request and cannot lower the floor — is the check. That is
  prose by design, because the comparison it needs is to a number the tree deliberately does not
  keep ([ADR-0010](../adr/0010-a-rule-has-one-carrier-or-one-reader.md): a rule the platform cannot
  express stays prose, and the reviewer is the reader).

*Rejected:* one literal tripwire per test file, kept "so the number is visible". It is visible in
the declaration and in four prose carriers; a third home in a regex is the defect being removed.
*Rejected:* deleting the refusal's below-floor cases because the fixtures now agree with the
declaration. A declaration with no refusal test proves a number, not the rule.

### D4 — The rewrite's boundary is ADR-0010, and its instrument is the inventory

The always-on surface — `shared/instructions.md`, `roles/*.md`, and the four skills that restate
the shared contract (`to-spec`, `to-tickets`, `wayfinder`, `grilling`) — is cut to
[ADR-0010](../adr/0010-a-rule-has-one-carrier-or-one-reader.md)'s boundary: **a rule is enforced by
one native carrier, or by exactly one prose copy in the seat that reads it, and a second copy is a
defect.**

The delivery is therefore an inventory, not an edit pass. For each rule the four surfaces state,
the inventory names its one home — a status, a handler, a stage, an issue link, a wakeup, an
autopilot or a label; a test pin; or the one prose copy — and every deleted sentence appears in
that table with the home that keeps it. The table ships in the delivery pull request's body, so
the reviewer reads destinations. Two consequences the delivery must respect:

- **A pin that moves moves with its rule.** `tests/contracts.test.js` pins rule sentences against
  the carrier that states them, and `tests/native-dependencies.test.js` does the same for the
  dependency carriers. Where the inventory keeps a rule in a different home, the pin follows it in
  the same pull request; a pin deleted without a destination home is a finding, never a
  simplification.
- **A rule whose only reader is the file being trimmed stays.** The loop charter is the Planner's
  own; a shipped skill's body is the only statement of the method it carries; and
  `setup-multica-project`'s scaffold is out of this slice entirely (its rewrite provenance
  already records that divergence). The trim removes second copies, not long sentences.

`roles/planner.md` is the main target, and the spec states why rather than a number: it is
injected on every Planner run, it carries the whole loop charter beside the shared delivery and
handoff contract, and several of its sentences restate a rule that another carrier already holds
— the promotion mapping beside the guide's mode matrix, the blocker edge beside `to-tickets`, the
handoff shape beside `shared/## Handoffs`. Which of two homes survives is the inventory's call,
and it is the call the reviewer checks: either the guide keeps the presentation and the role
points at it, or the role keeps the rule the seat executes and the guide's copy becomes a pointer.
What the delivery may not leave behind is both.

*Rejected:* a byte or word budget per file, or a percentage target. A cap measures the wrong
thing: it deletes the sentence that carries a rule and keeps three that do not, and the contract
already has no numeric budgets left
([ADR-0038](../adr/0038-the-goal-is-a-declared-budget-never-a-gate.md)).
*Rejected:* trimming `shared/instructions.md` and the roles but not the skills, or the reverse.
The duplication is across the seam — the role restates the skill, the skill restates the shared
contract — so a cut on one side only leaves the other side's copy as the second home.

### D5 — `skills/manifest.json` records divergence, and its test reads the record

A skill that is trimmed stops being a verbatim fork of the pinned upstream commit, so its
provenance status records `rewrite` with its `upstream` named. A skill the inventory does not touch
keeps the status it has — `fork` or `identical` — and a `rewrite` is never recorded for a file whose
bytes did not move.

The field's meaning for the next reader is stated in the manifest's own terms and is not a second
attribution carrier: it records **how far a file has diverged from the upstream commit the
manifest pins**, so that a later reader can tell a deliberate adaptation from drift. It is not a
licence claim (the manifest's `provenance` block and `NOTICE` hold that), and it is not a pin — the
suite already refuses byte counts and hashes in it.

`tests/skills.test.js` currently restates the manifest's arithmetic (`identical: 2`, `fork: 9`,
`rewrite: 4`) and the literal set of rewritten skills. Both are a second copy of a fact the
manifest already holds, and both must be edited by hand whenever a skill's status moves. The
delivery replaces them with the checks that are about the manifest rather than about its
contents: every entry is well formed, every non-`own` status names an upstream, the directory set
and the manifest's set agree (which they already assert), and no entry carries a byte count or a
hash. A provenance change is then one file's edit, and the record is read by a human — which is
what a provenance record is for.

*Rejected:* keeping the distribution assertion as a tripwire. It is arithmetic derived from the
file it checks; when it fails it says nothing the manifest does not already say, and it charges a
second edit for every deliberate change.
*Rejected:* recording a `rewrite` for every skill in the four so the status is uniform. A status
that everyone carries distinguishes nothing.

### D6 — release-please lands at the root: the producer, the config and the manifest

Three of the reference's four files move to this repository's root, copied unmodified from
`templates/repo/`:

- `.github/workflows/release-please.yaml` — the producer;
- `release-please-config.json` — `release-type: simple`, `include-component-in-tag: false`, one
  root package;
- `.release-please-manifest.json` — seeded `{".": "0.0.0"}`.

`version.txt` is added at the root, seeded `0.0.0`: the `simple` strategy reads and writes that
file, and copying the config unmodified is worth one file whose only content is the version. The
first release pull request the producer opens computes the first version from the merged commit
types, which is what a `0.0.0` seed means.

**The consumer does not land.** `release-deploy.yaml` stays under `templates/repo/` alone. This
repository deploys nothing, and the reference's own decision says the consumer's deploy step is a
placeholder an adopter replaces: a live placeholder would fire on every release merge to run a
step whose only honest output is that it did nothing. A deploy for this repository is a new
decision with a real target, not a copy step.

`templates/repo/` keeps all four files and stays inert: nothing in `templates/default.json` names
it, no resolver reads it, `just validate` never sees it, and `just test` walks it only as text. The
catalog's root copies are not a second carrier of the reference's rules — they are the reference
instantiated for a repository that now has a version — so the reference's pins stay in
`tests/github-workflows.test.js` and the root files are covered by the naming check that already
walks `.github/workflows/`.

The live behaviour is not claimed. The producer's first release pull request is the observation,
and it is named as owed rather than assumed; a repository setting that forbids the action from
opening pull requests is a finding on the ticket, not a defect in the copy.

*Rejected:* planting all four files "because the reference is four files". The consumer's job is to
deploy a tag, and there is no tag to deploy here.
*Rejected:* `release-type: node` so `package.json` carries the version. This repository is not a
package, its `package.json` is a test runner's, and the reference's stack-agnostic type is the one
whose assumptions are a version file and a changelog.

### D7 — ADR-0032's D1 is amended by a dated section, not by an edit

[ADR-0032](../adr/0032-the-deploy-chain.md)'s D1 keeps the four reference files inert under
`templates/repo/` and forbids the same files at the catalog's own root, because the catalog had
nothing to release. That reason is gone: the catalog now has a version to track and Conventional
Commits to derive it from.

The amendment is a dated section appended to ADR-0032 — `## Amendment, 2026-12-09` — in the shape
ADR-0030's `## Note, 2026-12-02` already uses. It records the new reason, states that the
producer, the config and the manifest are allowed at the root while the consumer stays forbidden,
and names what does not change: `templates/repo/` stays inert with all four files, nothing in
`templates/default.json` names it, and no adopter's file changes meaning. The accepted text above
it is untouched, so the prohibition's original reason stays readable beside the amendment that
narrows it.

*Rejected:* a new ADR superseding ADR-0032. The amendment narrows one prohibition of a live
decision; it does not change the chain, the frozen producer name, the token cost or the naming
convention, which are the four things ADR-0032 says a later change would need a new ADR for.
*Rejected:* editing D1 in place. An accepted decision edited after the fact cannot be diffed
against what was approved.

### D8 — The duplicate `0019` is corrected by renumbering the later file

The runtime-selector decision landed second, on 2026-12-01, and takes the next free number,
`0042`. The freeze decision keeps `0019`: ADR-0040's amendment, the guide's link and
`tests/contracts.test.js`'s `adr/0019-` pin all cite it by that number, and renumbering the file
those three live carriers point at would move more than the correction is worth. The glossary is
not among them — its `version floor` entry cites ADR-0030 alone, and the freeze, not the floor, is
what `0019` holds — so nothing in `GLOSSARY.md` moves with the renumber.

The renumber is a file move plus the number inside the file: the title's number and the status
line's number move with it, so the file does not lie about itself. Every **live citation of that
decision** moves with it, and the list is the repository's, not two links:

- the two linked citations in ADR-0001's and ADR-0030's dated notes;
- the bare-number citations in ADR-0033 and ADR-0034 — their `Supersedes:` lines and the sentences
  that name the selector decision — which matter more than the links: left behind, a bare `0019`
  does not dangle, it silently re-points at the freeze decision, and a reader would believe the
  provider pin superseded the wrong decision.

Accepted records keep their text. No accepted spec links the selector file — the mentions are
prose about the duplicate pair or about the freeze — so no accepted spec's link breaks, and the
records that name `0019` stay as they were approved. The link check in `tests/docs.test.js` is the
reason the two *linked* citations cannot be left behind: it walks the documentation and fails on a
dead relative path.

The numbering rule gains one home and one check. `docs/adr/README.md` states it — the number is a
directory fact, a duplicate is a defect fixed by renumbering the later file and never by editing
the earlier, and the next free number is the highest plus one — and `tests/docs.test.js` gains the
assertion that no two ADR files share a number. The prose says why; the test makes it visible at
review, which is the mechanism ADR-0010 asks for when a rule can be checked.

*Rejected:* renumbering the freeze decision instead. It is cited by three live carriers and an
amendment, and it is the older file, so the rule "renumber the later one" points the other way.
*Rejected:* leaving the pair parked as `docs/specs/deploy-chain.md` did. That slice changed
neither decision, so it had no reason to touch their numbers; this slice touches both decision
areas, and a deliberate parking that nobody revisits is how a defect becomes a convention.

### D9 — The floor is declared ahead of the runtime that proves it

0.14.3 is declared in this slice while the runtime that satisfies it is pinned and asserted at
build time in another repository, whose live readback was still owed at this epic's kickoff. The
refusal window is the owner's accepted consequence, and the spec states it rather than hiding it:

- The resolver reads the bound runtime's `metadata.cli_version` and the syncing CLI's version. A
  runtime still reporting below 0.14.3 makes the next sync refuse **before any write**, naming both
  versions and each failing role. That is an honest refusal, not a broken catalog.
- **The release readback records which side of the refusal the workspace is on**, read at the
  released head: each bound runtime's `metadata.cli_version` against the declared floor, with one
  of `applied`, `refused` or `pending` and the reason. The apply itself is the operator's host
  step — the lane is `host: human` — and no run claims it.
- **Nothing in this slice is gated on the desktop app.** The merge is not held for it, and the
  epic is not accepted on an assumption about it: the readback states the fact either way, and a
  refusal names what clears it — the image re-pin, then `just sync`.

*Rejected:* holding the number at 0.13.0 until a live runtime reports 0.14.3. The owner chose the
floor; the contract's job is to declare the platform it targets, and a number held back for a
runtime is a number that will be bumped by whoever happens to notice.
*Rejected:* making the desktop app's version part of the check. The floor names the platform the
catalog runs on, and the app is a client of it, not a boundary of the contract.

### D10 — The verification is discharged inside the release child, and the exception is named

[ADR-0041](../adr/0041-every-release-is-followed-by-a-verification.md) makes a release and a
verification a pair, and the epic's last child a verification. **This slice takes the named
exception**, for a reason that is a fact about the live workspace rather than a judgement about
the rule: the live Factory workflow binds no `verify_progress` and no `verify_review` handler — the
workspace is one catalog apply behind this repository, and its operator state records it. A
verification child published now would sit in a stage whose only promotion move the platform
rejects, and the epic would park on a failed status move instead of ending on a verdict. The
previous slice through this epic took the same exception for the same gap, so following it here is
a precedent, not a second invention.

What discharges the pairing instead is stated, so nothing is silently dropped: the **release
child's readback** carries the checks at the released head, the byte-identity of the generated
workflow, every included child with its merged pull request, and the floor's side, and the
**Planner's epic acceptance cites that readback** as the evidence it accepts on. What lifts the
exception is the sync that lands the two columns: the next slice under a synced workspace
publishes its verification child and argues nothing. The epic records the gap either way.

*Rejected:* publishing the verification child in `backlog` and letting it wait. A child that no
column can promote is not the pairing ADR-0041 describes, and its stage would never close.
*Rejected:* verifying in this spec's own stage-1 run. Verification is a lane on the unsandboxed
seat, and a verdict produced by the seat that produced the evidence is a claim, not a verdict.

### D11 — The cross-slice dependency is stated as a rule with no instance

The rule is shared `## Delivery`'s: a delivery child whose acceptance needs another slice's
runtime carries `--blocked-by <that epic>` at publish, and the edge never sits on the spec child,
the release child or the epic. The dependency for this slice is epic MIR-511 in the sandbox
repository, which moved the image's `multica` pin to 0.14.3 and proved it.

**No child in this slice carries the edge, and that emptiness is stated rather than left to look
like an omission.** Every delivery child's acceptance is offline — the suite, the render check, the
text pins — so none of them needs a live runtime to be correct. The one place the runtime is read
is the release child's readback, and the contract forbids an edge there. MIR-511 is `done` in any
case, so an edge would clear on creation.

*Rejected:* putting the edge on the release child so the set "names its dependency". Forbidden by
the contract, and the release is the one child whose acceptance genuinely reads the runtime — the
edge would be legal-looking and wrong.
*Rejected:* blocking stage 2 on MIR-511. The floor's own acceptance does not read a runtime; the
wait would be a wait on nothing, and the floor is deliberately declared ahead of the runtime that
proves it (D9).

## Testing Decisions

The seam is the existing offline matrix, not a new module. Eleven existing files carry the work —
the nine below and the two `tests/support` fixtures — and two assertions are added, each an
addition to a file that already reads what it checks:

- `tests/native-dependencies.test.js` — the floor's declaration and the refusal, rewired to derive
  the version (D3), and the guide's floor sentence, matched from the declared value.
- `tests/sync.test.js`, `tests/workspace.test.js`, `tests/cli.test.js` — the plan, the binding and
  the dry-run refusal, with the fixtures supplying the floor instead of a literal.
- `tests/support/helpers.js` and `tests/support/platform.js` — the fake binding and the fake
  runtimes default to the declared floor instead of a literal (D3). They are two of the seven
  floor pins and they carry no rule of their own, which is why D3 fixes them in the fixtures
  rather than in the assertions that read them.
- `tests/contracts.test.js` — the inventory's executable form: each rule is pinned to the carrier
  that states it, a phrase that moves takes its pin with it, and a rule that ends up with two
  prose copies fails. This file is what makes D4 checkable.
- `tests/docs.test.js` — the numbering rule's check: no two ADR files share a number, on top of the
  link walk it already does, which is what catches a citation left behind by D8.
- `tests/github-workflows.test.js` — the naming walk already covers the root producer; the
  reference's own pins keep covering `templates/repo/`.
- `tests/skills.test.js` — the manifest's shape and consistency, with its arithmetic restatement
  removed (D5).
- `tests/render-factory.test.js` — the rendered column table and graph, unchanged by the trim and
  therefore a check on it: a trim that moved a clause out of a column's instruction changes the
  render, and the render is pinned.

A good test here asserts an external, rendered property: the version the resolver reports, the
refusal it raises and the versions it names, the sentence a seat's instructions actually carry, the
number a file actually holds, the name and triggers a workflow actually declares. It does not
assert a byte count, a percentage, or a literal the declaration already holds. Prior art is the
phrase-pin tables in `tests/contracts.test.js` and `tests/native-dependencies.test.js`, and the
per-file snapshot in
[the deploy chain](deploy-chain.md).

Two things the suite cannot prove, and the spec says so rather than implying them:

- **That the inventory was run.** The suite can prove that no rule lost its only carrier *where it
  pins the rule*; it cannot prove the deleted sentences had destinations. That is the reviewer's
  read of the inventory table, which is why the table is the delivery's required output and not a
  nicety.
- **That release-please works here.** The suite proves the root files carry the reference's shape
  and pass the naming convention. Whether GitHub lets the action open its first pull request is
  the repository's setting, observed once and recorded.

The rename and the renumber are proved by the same suite: a stale link fails `tests/docs.test.js`,
a duplicate number fails the new assertion, and a workflow file that is not `.yaml` or not named
bare-kebab fails the naming walk.

## Out of Scope

- **Lowering the floor or removing the refusal.** D1's rule names both as things the number cannot
  do, and neither is a candidate here.
- **The image, the launcher, the `sbx` behaviour and the live runtime readback.** The sandbox
  repository owns them; this slice reads their result and records which side of the refusal the
  workspace is on.
- **A live drill of release-please, or a deploy target for this repository.** The first release
  pull request is the observation; a deploy is a new decision with a real target.
- **`release-deploy.yaml` at the catalog's root.** D6 keeps the consumer forbidden.
- **A verification child.** D10's named exception; the epic records the gap.
- **`setup-multica-project`'s scaffold and the shipped skills' own carriers.** A skill's body is
  the only statement of the method it carries, and the scaffold is stale only under the docs
  migration the epic rejects.
- **Multica documents as a second memory store.** Rejected by the owner with the reason ADR-0005
  already records; neither repository's specs, ADRs or glossary move.
- **Retiring ADRs wholesale, or editing any accepted ADR's text or any accepted spec.** The
  supersession and the amendment are additive; the records stay as approved.
- **A second carrier of the floor's number, the provenance status or the mode matrix.** The trim
  removes them; it does not add one.

## Proposed breakdown

Stage 1 is this spec child; its merge approves the spec and the set. Stages 2–4 are sequential
because each one's check runs at a head that includes the stage before it — the floor's carrier
sweep, then the contract trim that re-reads the pins, then the ADR and release work that moves
files the other two reference. Stage 5 is the release onto `main`, whose budget is the union of the
slice and whose readback the epic is accepted on. No child carries a `--blocked-by` edge, for the
reason D11 states.

| Stage | Ticket | Planned owner | Blocked by | Delivers |
| --- | --- | --- | --- | --- |
| 1 | MIR-514 — Spec: the 0.14.3 floor and a leaner contract | Planner | — | This document, the proposed breakdown, and the spec pull request into `MIR-513` that approves both |
| 2 | MIR-518 — Floor: one superseding ADR and every carrier | Implementer | — | ADR-0043 superseding ADR-0030's bump rule; `platform.floor` at 0.14.3; the four prose carriers and the refusal row; the suite deriving the version from the declaration instead of pinning the digits |
| 3 | MIR-519 — Contract rewrite: the always-on surface and the skills that restate it | Implementer | — | The inventory and the trim of `shared/instructions.md`, `roles/*.md` and the four skills, with every moved pin; `skills/manifest.json`'s provenance and the test that reads the record instead of restating it |
| 4 | MIR-520 — release-please at the root and the ADR numbering | Implementer | — | release-please's producer, config, manifest and `version.txt` at the root; ADR-0032's dated amendment; the selector ADR at `0042` with every live citation; the numbering rule and its test |
| 5 | MIR-521 — Release: promote the 0.14.3 floor and the leaner contract to `main` | Release | — | One squash onto `main`, the full check at the released head, the integration branch's work cited child by child, and the readback that names which side of the floor refusal the workspace is on |

There is no stage 6. The final-stage verification ADR-0041 requires is the named exception D10
states, discharged inside the release child's readback and cited by the Planner's acceptance, and
the epic records the gap and the sync that lifts it.

## Further Notes

**Why the floor stops paying a decision.** ADR-0030 was written when the contract genuinely
depended on capabilities that had just arrived, and its argument — an older platform would sync a
contract it cannot run — was right then and is right now. What has changed is the cost of
correcting it: the refusal already makes a wrong number safe, because a workspace below the floor
refuses before any write. A rule whose failure mode is an honest refusal does not need a decision
per bump; it needs a carrier sweep and a review, which is what a pull request is.

**Why the trim is not a word count.** The complaint that produced this slice was about bytes paid
on every run, and the temptation is a target. A target would be satisfiable and wrong: the
cheapest way to hit it is to delete the sentence that carries a rule, and nothing in the suite
would notice until a run obeyed a contract written nowhere. ADR-0010's boundary is the test that
can be applied sentence by sentence, and the inventory is what makes it reviewable.

**Why the selector is the file that moves.** Both files are accepted, so the correction cannot be
"the wrong one". The freeze decision has three live carriers and an amendment; the selector has
two notes and two ADRs that name it in prose. The tie is broken by the repository's own rule — the
later file takes the next free number — and by the cost: renumbering the freeze decision would
move the citations ADR-0040's amendment depends on, and an amendment's citations are the hardest
kind to move without changing what the amendment says.

**Why the consumer does not land here.** Every case in this slice is a case for removing a second
carrier. A `release-deploy.yaml` at the root would be a workflow whose contract is "deploy the tag
if there is one" pointed at a placeholder. It would fire on real releases, run a step that does
nothing, and read green — a carrier that states a rule the repository does not hold. The reference
is right where it is: an adopter copies it and replaces the deploy step with its own command.

**Why the readback is a record and not a claim.** D9's outcome is genuinely unknown at the head:
the image is pinned and asserted at build time, the live readback was owed at the kickoff, and the
desktop app is held elsewhere. A readback that said "applied" without the read would be a claim,
and one that said nothing would leave the epic accepted on an assumption. So the readback names
one of three states and the versions, and the epic's acceptance reads that.

**Why the numbered rules are in one ADR and not three.** The floor rule, the carrier sweep and the
provenance field are one decision about one thing: what a minimum means in this catalog now. Three
ADRs would each restate the others' context, which is the second carrier the trim exists to remove.

**Reversibility.** Every judgement here is prose plus files: ADR-0030's rule can be restored by
superseding ADR-0043, the amendment can be reversed by superseding ADR-0032, the renumber is a
file move, and the trim's sentences can be restored from the inventory table the delivery ships.
The one-way door is the floor itself — once a workspace syncs 0.14.3, a runtime below it refuses
until it is upgraded — which is why D9 states the window and the readback rather than leaving it to
the release.
