# 0050 — The record states the transition once, on the comment's first line

- Status: Accepted, 2026-12-11 (approved in the MIR-601 spec merge)
- Supersedes: [0048](0048-one-table-owns-every-transition.md)'s comment template only — the
  `## WHAT` / `## EVIDENCE` / `## NEXT` skeleton, the unpadded `status:` / `role:` / `reason:` /
  `from:` fence with its four-line, key-order, padding and empty-value rules, the `## INSTRUCTION`
  slot, and the clause that places the record's mention in `## NEXT`. Everything else in ADR-0048
  stands: the seven positions, `handler: none`, the assignee as the role carrier, one table owning
  every transition, the record as the starter, one mention, and `--no-start` on every write.

## Context

ADR-0048 made the record the row's evidence and its dispatch, and left it repeating itself. `just
route` defaults `--what` to the transition, defaults `--next` to a bullet restating the transition
and another naming the reason, then renders a four-key fence carrying the same pair
(`scripts/route.js:28`, `:160-190`, `:380-383`). The mention on the line below the fence already
names the role the `role:` key repeats:

```
## WHAT

promoted: backlog → todo.

## EVIDENCE

## NEXT

```route
status:todo
role:owner
reason:promoted
from:backlog/planner
```

@planner (mention://agent/…)
- Move to `todo` for `planner`.
- Reason: `promoted`.
```

One transition, stated four times: as prose, as bullets, as a fence and as a mention. A seat that
reads one has read all four, and the field a reader is most likely to correct — `role:` — is the one
the parser pins first. The fence's rules are also a small language of their own: exactly four lines,
in order, unpadded, non-empty. Nothing in the graph needed that language; it was the shape the
renderer happened to emit.

Two facts survive the ceremony, and both are load-bearing. The mention is what starts the run, and
`from` is the only field another row reads: `author` reads `delivered.from` and `previous` reads
`stuck.from` (`routes/table.json`), which is how a `fail` reaches the seat that delivered and a
`cleared` returns to the pair the ticket held before it was stuck.

## Decision

**The record is one line, and it is the comment's first line.**

```
**delivered** · `in_progress/implementer` → `in_review` · @reviewer (mention://agent/…)
```

The event, the pair the ticket held before the row, the pair the row writes, and the mention of the
seat the row resolved, written as the seat's chip — `(mention://agent/<id>)`, or
`(mention://member/<id>)` for the member seat. On a `none` row the separator and the mention are
absent and the line ends at the target status. A note may follow on the next line, at most 25 words,
and only to say what the line does not.

**`role` is deleted.** The mention is the role. The seat is resolved from the row before the line is
rendered and written into it, so a record cannot name a role it does not dispatch, and the assertion
compares the mention's identity with the resolved seat's identity instead of comparing a role name
with a role name.

**`from` stays, because a row reads it.** It is written `status/role`, or `none` when the ticket
held no seat. `author` and `previous` read it from the latest `delivered` and `stuck` records; with
it, a `fail` has a target and a `cleared` has a pair; without it, three rows have no seat to resolve.

**The fence and its language are deleted.** `FENCE_KEYS`, the four-line rule, the key order, the
padding rule and the empty-value rule go with the fence. `routes/comment.md` becomes `{{record}}`
and one optional `{{note}}`; the renderer composes the line, so the template cannot disagree with
the parser.

**The parser reads line one, and only line one.** A comment whose first line is not a record is not
a record, which is what makes a quoted record below prose inert: a quotation can no longer be
mistaken for a transition, and a ticket's history is the comments that begin with one. A first line
that begins as a record but is malformed is refused rather than skipped, so `author` and `previous`
cannot read past a record someone meant to post.

**The restating defaults are deleted.** `--what`, `--next` and `--instruction` go. `--note` is the
only prose input, and it is refused when it repeats the event token or the target token — a note
that restates the line is the defect, however short it is.

**One comment shape.** `routes/verdict.md` is not built. A verdict is the record line plus the prose
the reviewing seat writes; a finding keeps its one-line form, `P2 — file:line: trigger;
consequence; fix`. A template nothing enforces would be a second truth.

**The mention stays single, and its placement is the line.** Exactly one mention is allowed, on the
record line: a second mention, a mention of a seat the row did not resolve, or any mention on a
`none` row is still refused before anything is written.

## Consequences

- A record is one line a reader scans, and the row that produced it is the same row the line states.
  The record and the transition cannot drift apart, because there is nothing left in the record that
  is not the transition or the seat.
- A seat writes a route row with one argument it cannot restate wrongly, and a review writes prose
  above the record instead of inside it.
- `recordHistory` parses the first line of every comment, so a ticket's route history is exactly the
  comments that begin with a record. The fixtures change with it.
- The five briefs, the glossary's `record` entry and the guide's record passages name the line
  rather than the fence, and the pins that read the fence move to the line.
- The record's placement stops being an inference the recipe cannot express. A comment-triggered run
  refuses a top-level comment on 0.14.3, so the placement is a declared input of the row (MIR-598),
  and the line is posted where the row says it belongs.
- Reversibility: a fence can be re-declared by an ordinary spec, and the parser could carry both
  shapes for one release if a live ticket needed one. Nothing here stores state; the record is a
  comment, and a changed shape is a new spec.

## Alternatives rejected

- **Keep the fence and delete only the restating bullets.** The fence is the third copy of the same
  pair, and it is the one with a bespoke four-line grammar. Deleting the prose and keeping the
  grammar keeps the parser's ceremony and the duplicated field.
- **Keep `role:` and delete the mention's dispatch meaning.** The mention is what starts the run
  (ADR-0048, measured on 0.14.3); a role field would then be the only description of a seat that is
  already named one line below. A second carrier with no reader is the defect this record removes.
- **A verdict template.** Two comment templates would each need a parser, and the only difference
  between a verdict and a delivery record is the prose a seat writes below the line. A shape nothing
  enforces is a second truth.
- **Derive the event from the position change instead of writing it.** The position before the row
  is not stored anywhere else once the write lands, and `from` has to be written for `author` and
  `previous` anyway. The event is one token and it makes the row readable without the table.
