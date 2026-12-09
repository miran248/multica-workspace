# 0038 — The goal is a declared budget, never a gate

- Status: Accepted, 2026-12-09 (approved in this epic's spec merge)
- Supersedes: nothing — it states the goal the catalogue never carried.

## Context

The catalogue states what a seat must not skip: gates, checks, required sections, one squash, one
open PR. It states nothing about how much a seat should do, and every seat therefore optimises its
own column: a spec grows a design essay for a one-paragraph change, a delivery grows scope nobody
asked for, a review adds a style nit that costs a round trip, a release carries an opportunistic
fix, and an epic grows children that could have been one.

The catalogue also has a measured history with the alternative. It carried byte and word caps on
its own contracts, deleted them, and has a test that keeps them deleted. The reason is unchanged: a
cap makes a seat write shorter, not smaller, and a count invites a seat to spend the budget rather
than to question the work. A length gate cannot see that two of the five sections earned their
place and three did not.

So the goal cannot be a number and cannot be a gate. It has to be something a *reader* checks
against a *diff*: a declaration made before the work, narrow enough to be falsified.

## Decision

The goal is **the fewest steps that still meet the done line**. It is structural, and it is
carried by two declarations made before the diff:

- **`## Touch` on the ticket** — the paths this ticket may change. A diff outside the list is a
  finding.
- **`## Non-goals` in the spec** — what the slice deliberately does not do, each with the reason.
  A diff that crosses one is a finding.

Four rules bind it, and each rules out a different failure:

1. **The goal binds the work, never the workflow.** No seat saves a step by skipping a gate, a
   check or a required section: the smallest change that meets the done line is still a change that
   is reviewed, released and verified.
2. **Size is judged in files cited, never in a number.** A reviewer asking "is this too big" reads
   the budget, not a count of bytes.
3. **A breach is a finding, not a block.** The review records it; the merge stays the decision of
   the seat the exit rule points at.
4. **A re-forecast before the diff is always allowed.** Narrowing the declared budget as the slice
   is learned is the goal working, not a renegotiation — and it is why the declaration is made
   before the work.

The clause lives once, as `## Goal` in `shared/instructions.md`, and arrives as five different jobs
through five seat clauses plus the human lane's `awaiting_merge` text.

## Consequences

- A reviewer has a question to ask that is not a taste argument: what is the smallest change that
  meets the done line, and is this diff nearer to it.
- A planner declares scope before publishing, so a same-stage sibling's budget is comparable to its
  own — which is what makes two parallel children safe on one integration branch.
- An addition has to name what it buys, which is the one thing a seat cannot do from memory.
- Nothing enforces the goal mechanically, so a missed breach is a review finding and not a
  platform failure. That is the same shape as the freeze in ADR-0019, and for the same reason: the
  judgement is about a codebase, not about a field the platform stores.
- The caps stay deleted. A future slice that wants a numeric budget has to argue against this
  record, not merely add a field.
