---
name: epic
description: "Use when a change ticket owns linked child tickets and stays the integration target under the normal Change flow: freeze and push its integration branch, cut children from that base, keep one integration PR to main, and gate it once after the children close."
---

An integration parent is a normal change ticket that owns linked child change tickets and remains
their integration target. It uses the same columns, actors and fields as any other ticket: there
is no separate column, actor or second flow. The shared brief's integration-parent rule is the
contract; this skill is the method for carrying it out.

## When to split into children

Split only when a piece is a real, independently reviewable change that should land in the
integration branch on its own; keep the parent as the single integration target so ordering and
integration stay guaranteed. Do not split to make one review smaller when the pieces cannot be
verified separately.

Create each child as a linked child ticket:

```sh
multica issue create ... --parent <parent-ticket-id> --pr-auto-complete off
```

Name the child in the parent's ticket body with the ticket mention link so the parent's assignee
is woken when the child closes. Do not create a standalone root ticket for a piece of an active
ticket.

## Branch and pull-request topology

- The integration parent's ticket branch (named its ticket key) is the integration branch, and
  its pushed commit is the integration target. Before the first child is cut, the parent's
  `implement` commits any base the children need and pushes the integration branch as the parent's
  frozen, pushed base while any child is active. The parent stops moving the integration branch
  while children are active; only child merges advance it.
- `triage` cuts a child ticket's branch (named the child ticket key) from the parent's frozen,
  pushed base — the integration target — instead of `main`. A child is never cut from `main`.
- Child PRs target the parent branch (the integration branch), never `main`.
- A child's `merge` lands into the parent branch and closes the child there at `done`; the parent
  carries deploy and rollout for the integrated change.
- The parent's PR to `main` is the single integration PR: `review`, `verify` and `merge` gate that
  one PR once after all its children close; children still run the normal flow against the
  integration branch.

## Parking the parent

While any child is open, the parent's `implement` stops moving the integration branch, writes the
shared brief's `## Blocked` block naming its children and `return: implement` (or the column it
was in), and routes with `just route <parent-ticket-id> blocked`. The wakeup reconciler derives
the `children-done` wakeup from the live child links. `flow.js` refuses the parent advancing to
`review` or `merge` while any child is open. The `children-done` wakeup wakes the parent's
assignee after the last child closes; record the integration readback, remove the blocker, and
route with `just route <parent-ticket-id> unblocked` to resume `implement`.

## Conflicts and incompatibility

A conflict inside a child branch is resolved by that child's `implement` against the integration
target: merge the parent's integration branch into the child branch (never rewrite or force-push,
never merge `main`) and keep both the integration base and the child's change working. A conflict
on the parent's integration PR against `main` is resolved by the parent's `implement` by merging
`origin/main` into the integration branch. When meeting one change would semantically override
another — child against child, child against the integration base, or the integration PR against
`main` — that is a semantic incompatibility: post it and route with `just route <this-ticket-id>
escalate` instead of picking a side.
