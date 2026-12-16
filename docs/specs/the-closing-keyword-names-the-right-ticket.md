# The closing keyword names the right ticket

`integration: MIR-640` — the epic's branch, at `8e023e9` (MIR-666's merge) when this page was
written. `issue: MIR-669` — the epic's stage-11 spec child, iteration 2 of MIR-640, and the addendum
the epic's ledger calls the delivery's finding. It was filed at `16:59:32Z` by the planner seat, in
the same minute the closing pair was re-staged above it (MIR-667 `11 → 13` at `16:59:24Z`, MIR-668
`12 → 14` at `16:59:25Z`) and the epic's `## Iterations` row was rewritten at `16:59:49Z` — thirteen
minutes before MIR-666 was promoted at `17:12:25Z`, so it is no close run's child. The merge of this
page's pull request into that branch approves this record and the set at the end. The set: this child
in stage 11, one delivery child — MIR-675 — in stage 12, filed by this run, and the closing pair —
the release in stage 13 and its verification in stage 14 — already published `backlog` with their
planned owners.

`deployed-surface: none`. The artefact is the catalogue on `main` at the release's merge sha: the
`pr` recipe's body refusal with its fixture, the receipt's one sentence in shared `## Handoffs`, and
ADR-0018 amended in place. `none` is a checked surface, not an exemption.

Accepted 2026-12-13. Approval is the merge of this page's pull request into `MIR-640`, which approves
the spec and the published set together. Nothing here is edited after that merge; a changed decision
is the next iteration's spec.

## Problem Statement

A run's prose about how it verified its own work is a link field the catalogue never read.

**The measured incident, to the second.** Pull request #173 — head `MIR-665`, base `MIR-640` —
merged at `2026-12-13T14:59:30Z` as `1f4a31e`. Its body, written by the delivering run like every
body in this epic, carried two receipts: `` `just close MIR-636 --dry-run` prints the stage, the
placement, the three writes and the line `` and `` `just close MIR-640 --dry-run` prints its own
frontier ``. Two seconds later, at `14:59:32Z`, two `status_changed` events landed with the same
payload shape — `source: pr_automation`, `pull_requests: #173`, actor `system`:

- MIR-640, `todo → done` (`00000000-0000-4000-8000-000000000103`);
- MIR-636, `backlog → done` (`MIR-636`'s timeline, same second).

Neither was #173's ticket. MIR-640 was the epic, its delivery still running and five stages short of
its closing pair; MIR-636 was a `backlog` epic of another programme that had not started. The platform
read `close MIR-640` and `close MIR-636` as closing keywords, auto-linked both epics (`link_source:
auto`) and its own auto-complete finished them. The sentence a run writes to prove it tested something is the sentence that closed two tickets.

**The repair cost six writes and left no record.** At `15:22:59Z` MIR-640 was restored `done → todo`;
at `15:23:06Z` its auto-complete was disabled; at `15:23:10Z` #173 was unlinked from it. MIR-636 took
the same three acts at `15:23:00Z`, `15:23:07Z` and `15:23:11Z`, restored to `backlog`. Twenty-three
minutes and twenty-seven seconds after the merge, six platform writes, and neither epic's timeline
holds a comment in that window: the repair is state with no record. The `done` those two epics
carried for those twenty-three minutes is also not nothing — a completed epic starts no child and
stops no lane.

**It is one body in nine, and it will recur.** Of this epic's nine pull requests (#166–#174), #173's
body is the only one carrying the pattern, and it carries it twice; the other eight carry none —
including #171, the release that landed on `main` at `a659a1e` with a body of the same shape and no
closing keyword in it. The habit that produced #173 is the habit the catalogue taught: a receipt is
*the commands run and what each returned*, and a command's evidence reads naturally as the command
with its subject. Writing down what you ran is exactly the act this defect punishes.

**The record named the trigger; its guard read the other two.** ADR-0018's Context names all three
link fields outright: *the platform links a PR to an issue when its title or branch contains a
routable key, or when the body puts a key after a closing keyword; a bare body mention links
nothing.* Its Consequences then asserts that *a PR can complete only the ticket it names*. It can —
#173 named MIR-640 and MIR-636, neither of which it delivered. The Decision prescribed the title and
the head branch, `planPr` implements exactly those two, and the body — the one field the record named
and no recipe read — went out unguarded. So the defect is not a missing fact; it is a fact with two
carriers and no reader, which is the drift this epic exists to remove. The receipt rule compounds it:
*the receipts go on the ticket* sent the commands to the ticket's timeline, which is why #173's
`MIR-665` row is clean and its body is not.

So the defect is not that a run typed a key. It is that a pull request's body is a link field, the
record names it, and the catalogue's own check reads two of the three fields the record names.

## Solution

Three facts move out of a run's judgment, and each gets one home.

**The body is scanned where the create is planned.** `planPr` gains one refusal: a rendered body
in which a closing keyword is followed by a key that is not the head's does not leave the machine.
The head's own key after a keyword still passes — auto-completing the delivering ticket is the feature
the platform has and the human wants kept — and a bare mention still links nothing, unchanged.

**A receipt is quoted bare.** The one thing a run writes in a body that can produce this pattern is
its evidence, so the receipt's shape is stated once, where the handoff's prose already lives: the
command bare, `` `just close` ``, and a placeholder where a command needs a target, `` `just close
<epic>` ``. The rule is a writing rule, not a scanner: what the recipe refuses is the wrong link, and
what the sentence prevents is the refusal.

**The record that claimed too much is corrected in place.** ADR-0018's consequence was falsified on
the live surface by one body, and the trigger its Context names had no reader. It gains the measured
instance, the guard, and the consequence written so it can hold — and the trigger stays where it
already is, cited rather than restated.

## Destination

A pull request can complete exactly the ticket its recipe proved it names, and a run's own evidence
can no longer complete somebody else's. The refusal costs a rerun before anything is created; the
rerun is what the sentence in shared `## Handoffs` prevents.

## Non-goals

- **Turning auto-complete off**, workspace-wide or per ticket. That is the owner's setting and the
  human lane's act, the feature stays, and the two per-ticket disables the repair already wrote are
  operator state this page does not touch.
- **The title and branch rules, and a ban on closing keywords.** The title's key refusal and the
  head's key stay as they are; refusing every keyword would delete the feature the platform has.
- **Any change to the close recipe, the route table, the templates, the record's shape or a
  workflow position.** The close's own line renders `close: stage 8 → stage 9 · MIR-665`, where the
  keyword is followed by a stage and not a key; it is safe as written.
- **A scan of the run's local commit subjects.** A commit message is a fourth field GitHub reads for
  closing keywords, the squash's body is GitHub's composition and not the recipe's, and this
  ticket's scope is the body; it is a finding on MIR-640 and the next iteration's question, recorded
  in Further notes and decided nowhere here.
- **Any repository other than `miran248/multica-workspace`**, and any change to `main` outside this
  iteration's release.
- **MIR-636's programme** — the retired-rule detector, the one pair shape and the wake. Read here,
  never restated.

## Design

### D1 — What the platform links in a body, and what a key is (A1)

**The pattern.** Three families, any case, an optional colon, then whitespace:
`close[sd]?|fix(e[sd])?|resolve[sd]?` — `close`, `closes`, `closed`, `fix`, `fixes`, `fixed`,
`resolve`, `resolves`, `resolved`. The recipe's constant is exported from `scripts/pr.js` beside
`SHAPE` and `PAREN_NUMBER`, because a pattern nothing can read is a rule no fixture can narrow.

**What follows the keyword.** The whitespace and then a key. Two facts about the gap, both decided
against a narrower reading:

- **it is `\s+`, not a space.** A keyword that ends a line and a key that starts the next is one
  sentence to a reader and one link to the platform, and markdown's soft break is not a boundary. The
  scan therefore reads across the newline too: the cost of a false refusal is a rewritten sentence,
  the cost of a missed link is two epics.
- **a key is the ticket's own key shape**, exactly as `composeTitle` already reads it: the prefix of
  the head's identifier and a number — `MIR-\d+` for a `MIR-` ticket — word-bounded and
  case-insensitive. Not *any* `word-digits` token, because a body that says `resolved UTF-8 parsing`
  names a token and not a ticket, and this recipe already refuses to mistake one for the other in
  the title. The limit is stated rather than hidden: a key of another prefix is not a key this
  workspace can read offline, and the platform's link table stays the live fact ADR-0018 calls it.

**What passes.** A keyword followed by the head's own key — `Closes MIR-669` — because the platform
then completes the delivering ticket, which is the feature. A bare mention anywhere — the body's own
`MIR-669` link line the template appends is one — because a bare mention links nothing. A body with no
keyword at all, which is eight of this epic's nine bodies today.

**What is refused**, with a message that names the phrase, the key and the head, and the count of any
further occurrences so one rerun fixes them all:

```text
pr: the body reads "Closes MIR-640" — a closing keyword followed by a key that is not the head's;
the platform links it, so the merge would complete MIR-640 and not MIR-669. Quote the command bare
(`just close`), or name its target as `just close <epic>`; 1 more phrase in the body does the same.
```

The phrasing is the delivery's to place; the three named facts and the escape are not.

**The scan reads the rendered body.** The bytes `--body-file` writes — the run's prose *plus* the
ticket's link line the template appends. Scanning the prose before the render would leave whatever the
template adds unscanned; scanning the render is scanning what the platform reads.

### D2 — The refusal in `planPr`, and nothing created (A1, A3)

The scan is two functions of the body and the head, and `planPr` calls the second: the pure
`closingReferences(body, key, { pattern })` returns the offending `{ phrase, key }` pairs, and
`readBody(body, key, { pattern })` is the throwing seam — it returns the body the render produced or
throws the message below. Both take `CLOSING` as the pattern's default, and `scripts/pr.js` exports
all three, which is exactly what MIR-675's A1 names. `planPr` is where the refusal lands, beside the
ones that function already carries, in the order a plan can fix them:

1. the title's three — a key of the ticket's prefix, a parenthesis-number, no `type(scope):` shape;
2. the base the `Kind:` derives, and the parent it needs;
3. a second open linked pull request;
4. **the body's closing keyword** — the one this page adds;
5. the pushed head and base the prose describes.

**Its position ahead of the branch read is the decision.** The render is pure, so it moves ahead of
the git read: a body that cannot pass costs no git call, and the refusal is the same one `--dry-run`
prints.
Nothing here reads the platform and nothing here writes, so a run that passes a bad body creates no
pull request, links nothing and completes nothing — the refusal is the whole cost.

**The pattern is a parameter, and that is the seam.** `closingReferences` and `readBody` take it with
`CLOSING` as the default, so the fixture can run the same rows against a narrowed copy — case-sensitive, or without
the optional colon — and require the epic-key row to pass unnoticed. A pattern no test can narrow is a
pattern nobody can prove is the one that closed MIR-636.

### D3 — The receipt's one shape (A4)

**Where.** shared `## Handoffs`' first bullet, which already owns the handoff's prose: *the body is
the run's prose, written by the run … what the change is, why it exists and how it was verified*. The
bullet gains one clause: a receipt quotes the command bare, and a command that needs its target names
it as `<epic>` — because a key beside a closing keyword is a link the merge completes (ADR-0018).
That is the only carrier: the guide's handoff passage describes the workflow and restates no writing
rule, and `roles/implementer.md`'s Output bullet keeps naming *what* the body contains without a
second statement of how a command is quoted.

**Why not the implementer brief.** The receipt rule there is about *where* evidence goes — on the
ticket — and its own pins hold it. A second carrier for the shape would be the drift this epic
removes, and the seat that writes the body is not always the implementer: a spec, a release and a
verification body are all written by other seats, and all reach shared.

**The escape is already the catalogue's habit.** `just close <epic>` is how the guide and shared
already name that command; the placeholder is what a body uses when it must describe a command whose
target is a ticket. So the rule adds a shape to a convention a reader has already met, and the
delivery's own pull request is the first body it governs — a body that describes this defect must
survive the refusal it describes, or the rule is one its author could not obey.

### D4 — ADR-0018, amended in place

The record's claim is falsified by the measurement above, and the trigger its Context already names
had no reader. Amending a merged record is this epic's precedent (ADR-0006 carries four amendment
lines), and a new ADR would leave the falsified sentence standing in the one place a reader looks for
the link rule. The amendment, in four places:

- **the header** gains one `Amended:` line naming this page, the merge that approves it, and the
  paragraphs that follow;
- **the Context** gains the measured instance and nothing about the rule: one body, #173, merged
  `14:59:30Z`, two epics completed at `14:59:32Z`, one of them from `backlog` — the case the
  sentences above it predicted;
- **the Decision** gains one bullet that *cites* the Context's trigger instead of restating it: the
  recipe refuses a keyword-adjacent key that is not the head's, before any platform write, so the
  body field the Context names is finally read; the receipt's shape is shared `## Handoffs`' clause,
  cited and not restated;
- **the Consequences** bullet that reads *a PR can complete only the ticket it names* is rewritten to
  the claim that now holds — only the ticket the recipe proved it names: the title's key, the head,
  and a key after a closing keyword that is the same key, and nothing else.

The record already carried the trigger, so the amendment adds no second statement of it: what it
lacked was a reader, and a consequence the live surface keeps. No other ADR is touched, and the
record keeps its `Accepted` status — an amendment is not a new decision.

### D5 — Carriers

| fact | carrier after this page | pinned by |
| --- | --- | --- |
| what the platform links from a body | ADR-0018's Context, already: the trigger stays there and the Decision cites it | nothing offline can prove the platform's trigger; the live row reads the recipe |
| the pattern and its scope | `scripts/pr.js`'s exported `CLOSING` | the fixture's narrowed copies |
| the refusal and its order | `scripts/pr.js`'s `planPr`, with the docstring and the usage | the same fixture |
| the receipt's shape | shared `## Handoffs`' body bullet, once | the phrase pin, its deletion and a second-copy scan |
| the corrected consequence | ADR-0018's Consequences | prose; the fixture is what makes it true |
| one carrier per rule | [ADR-0010](../adr/0010-a-rule-has-one-carrier-or-one-reader.md), cited | the pins above |

Prose that stays prose: the guide's handoff passage keeps describing the read-back and the body's
purpose, and the implementer brief keeps naming what the body contains — neither states how a command
is quoted, and neither is amended.

## Testing Decisions

No CI runs (ADR-0047), so the offline matrix is the only place a rule is held.

- **Good tests here compare a behaviour a reader can see**: the plan a body produces, and the message
  a refused body carries. Never a private helper's return value, never a page quoted back.
- **The four rows, and why exactly four.** `Closes MIR-640`, `close: MIR-640`, `fixes MIR-640` and
  `Resolved MIR-640` — each refused at the epic's key, each accepted at the head's (MIR-669), and
  together each of the pattern's three loosenesses has a witness: the case fold (`Closes`,
  `Resolved`), the optional colon (`close:`), and the other two families (`fixes`, `Resolved`).
- **The negatives are the fixture's other half**: a case-sensitive copy of the pattern must let
  `Closes MIR-640` pass unnoticed, a copy without the colon must let `close: MIR-640` pass, and a
  copy naming one family must let the other two pass. Each is a red assertion today.
- **What must not change**: a bare `MIR-640` mention is accepted, `resolved UTF-8 parsing` is
  accepted, the head's key is accepted, and the render's link line never trips the scan — the body's
  own ticket link is a bare mention and #173's defect must not become "a body may not name a ticket".
- **The message's four facts** are asserted by substring: the phrase, the key, the head and the
  further-occurrence count on a two-phrase body.
- **The receiving surface**: the refusal is exercised through `planPr` and `executePr` — a dry run
  creates nothing and makes no create call — so the fixture reads the seam a run reads.
- **The pin**: a bounded phrase in shared `## Handoffs`, proved non-vacuous by deleting it, plus the
  scan that no other carrier in the catalogue contains it. Prior art: the read-back pin in
  `tests/contracts.test.js`, which is the same shape one bullet up.

## Live acceptance

Run on the released workspace and recorded on the verification child. The catalogue is stateless, so
the evidence belongs on the ticket, never in this repository.

| Scenario | Shape | Kind | Expected evidence |
| --- | --- | --- | --- |
| the refusal | `just pr <key> --body-file … --dry-run` on a throwaway delivery ticket holding no link, with a body naming its epic after a closing keyword | live | the refusal, naming the phrase, the key and the head; no pull request created, no link written |
| the head accepted | the same ticket, a body carrying `Closes <its own key>` | live | the dry run prints the plan and creates nothing; the keyword is not refused |
| the bare mention unchanged | the same ticket, a body whose only key is a bare `<key>` mention | live | the plan prints; the scan is silent |
| the receipt | shared `## Handoffs` rendered into a role brief at the released head | live | the clause, and no other carrier states the shape |
| the narrowed pattern | the suite at the merged head | pinned | a case-sensitive, a colon-less and a single-family copy each fail the epic-key row |

No row here creates a pull request: the create is pinned at the merged head, and the verification on
the general seat opens none.

## Out of Scope

- **Live state.** This page publishes a set. It reconciles nothing, writes no position and moves no
  ticket but the one its own run claims.
- **Iteration 1's and iteration 2's merged pages.** Their tables are the record of what was promised
  then; MIR-663's page and MIR-641's keep their text, and this page is the next decision.
- **The two prohibitions ADR-0018 already carries** — one PR per ticket, the read before the move.
  They hold and are read here, not restated.
- **A scanner anywhere but `planPr`.** `just route`, `just promote`, `just close`, `just audit` and
  the platform double read no body; a second reader would be a second home for the same rule.

## Proposed breakdown

Stage 11 is this page, written here and merged as this pull request. Stage 12 is the one delivery
child the page needs; stages 13 and 14 are the closing pair this epic already published, and they are
re-stated here only so the set reads in one place. Every child is `backlog` with its planned owner;
`Blocked by` is empty and the stage barrier is the only wait.

| stage | ticket | owner | delivers | check |
| --- | --- | --- | --- | --- |
| 11 | MIR-669 — Spec: the closing keyword names the right ticket | planner | this page, its README row and the published set | this pull request merged on `MIR-640` |
| 12 | MIR-675 — Pr: the body closes only its own ticket | implementer | `closingReferences`/`readBody` and `CLOSING` in `scripts/pr.js`, `planPr`'s body refusal with its docstring and usage, shared `## Handoffs`' receipt clause, ADR-0018's amendment, `tests/parity.test.js`'s four rows and narrowed patterns, `tests/contracts.test.js`'s phrase pin | `just test`; a dry run of a body naming the epic after `close` refused, of the head's own key accepted; a case-sensitive and a colon-less copy each failing the epic's row |
| 13 | MIR-667 — Release: the close the runtime delivers | release | the catalogue squashed onto `main`, the workspace reconciled | `just sync --dry-run` empty at the released head |
| 14 | MIR-668 — Verify the close the runtime delivers | general | iteration 2's live set on the released catalogue, this page's rows among them | a verdict at `in_review` on the general seat |

One delivery child, not two, though the recipe and the sentence are disjoint files. The pair is one
decision: the refusal is what the sentence prevents, the ADR's amendment states both halves in one
paragraph, and a reviewer would have to hold two pull requests to check that what the recipe refuses
is what the sentence forbids. One review pass reads it as one thing, and the stage barrier spends one
wait instead of two.

### Stage 12 — the delivery child's carriers

`scripts/pr.js` — the exported `CLOSING`, `closingReferences`, `readBody`, the docstring's body
refusal, the usage's sentence and `planPr`'s call; `shared/instructions.md` — the receipt clause in
`## Handoffs`; `docs/adr/0018-the-pr-names-and-proves-its-ticket.md` — the amendment; `tests/parity.test.js`
— the four rows, the head and the bare mention, the message's facts, the three narrowed copies;
`tests/contracts.test.js` — the phrase pin, its deletion and the second-copy scan.

## Further notes

Facts measured while writing this page, so the next run reads them rather than re-deriving them.

**The incident, in four timestamps.** #173 merged `2026-12-13T14:59:30Z` (`1f4a31e`); MIR-640 and
MIR-636 completed at `14:59:32Z` with `source: pr_automation` and `pull_requests: #173`; the repair
began `15:22:59Z` and finished `15:23:11Z`; this ticket was created at `16:59:32Z`, and not by a
close run — MIR-666 was promoted at `17:12:25Z`, thirteen minutes later. The body's two receipts are
its lines 32 and 33.

**The prevalence, counted.** Nine pull requests on this epic (#166 spec, #167 route, #168 close, #169
`just ticket`, #170 `just pr`, #171 release, #172 spec, #173 close, #174 measure): one body carries
`close <key>` and it carries two of them. Every other body names keys — as mentions, as
Consequences, as evidence of the ticket — and none is refused by this page's rule. #171 is the one to
read: the same author, the same handoff, the same body shape, landing on `main` at `a659a1e`.

**The title vector is already guarded, and that is why the hole was the body.** `composeTitle`
refuses any key of the ticket's prefix in the subject, so `feat(close): close MIR-640, MIR-665` never
reaches GitHub; `planPr` refuses a parenthesis-number; the head is the ticket's key by construction. The body had no
reader.

**The close's own line is safe, by shape.** `close: stage 8 → stage 9 · MIR-665` puts a stage where a
key would have to be, and `close: none → stage 2 · MIR-648` puts `none`. A page that refuses
keyword-adjacent keys must say so, or the next reader wonders whether the close recipe's own render
trips it.

**The commit-subject field, measured and not decided.** A squash commit's message is composed by
GitHub from the pull request's title and, by repository default, its commits' subjects; a closing
keyword in a commit that lands on the default branch closes the issue it names. `scripts/pr.js`
composes the title and reads `origin/<head>` for existence, never the commits' subjects, so a run's
local subject — `fix(pr): close MIR-640, MIR-669` is the shape a hurried run types, and shared
`## Delivery` permits a bare key in a subject — is a fourth field with the same defect and no reader.
It is out of this ticket's scope (Non-goals) and it is a finding on MIR-640: the next iteration's
spec decides whether `planPr` reads `origin/<base>..origin/<head>`'s subjects with the same pattern,
and the answer is a decision, not a sentence here.

**The two per-ticket auto-complete disables are operator state.** MIR-640's and MIR-636's timelines
carry `pr_auto_complete_changed {"disabled": true}` at `15:23:06Z` and `15:23:07Z`. This page does not
touch them: the setting is the owner's, the feature stays workspace-wide, and the repair's state is
recorded here only so the next run does not read a disabled epic as a mystery.
