---
name: epic
description: "Use when a change ticket owns linked child tickets and stays the integration target under the normal Change flow: freeze and push its integration branch, cut children from that base, keep one integration PR to main, and gate it once after the children close."
---

Carry out the shared brief's integration-parent rule. The contract lives in `factory/agents/_shared.md`;
this skill is only the method for applying it inside the normal flow.

## Split into children

Split only when a piece is a real, independently reviewable change that should land in the
integration branch on its own; keep the parent as the single integration target so ordering and
integration stay guaranteed. Do not split to make one review smaller when the pieces cannot be
verified separately.

Before creating a child, confirm the integration parent's branch exists and is pushed:

- `triage` cuts and pushes every ticket's branch named its ticket key from its base (`main` for a
  root or integration parent, the integration parent's frozen, pushed base for a child).
- A parent's `implement` owns freezing and pushing the integration branch's commit base before it
  creates children from it, then stops moving that branch while children are active.
- `general` and `plan` never create a child while the parent's integration branch is missing; a
  parent that has not reached `triage` yet is captured and triaged first, and `plan` only splits a
  parent whose triage branch is already pushed.

Create each child as a linked child ticket:

```sh
multica issue create ... --parent <parent-ticket-id> --pr-auto-complete off
```

The `--parent` relation is what wakes the parent's assignee through the `children-done` wakeup; the
ticket mention link in the parent's ticket body is only the visible link.

## Branches, PRs and closure

- A child's `triage` cuts its branch (named the child ticket key) from the integration parent's
  frozen, pushed base instead of `main`; a child is never cut from `main`.
- Child PRs target the parent branch, never `main`. A child's `merge` lands into the parent branch
  and closes the child there at `done`; the parent carries deploy and rollout for the integrated
  change.
- The parent's PR to `main` is the single integration PR gated once after all its children close.
- While children are active the parent does not move the integration branch.

## Parking and resume

The parent parks with the shared brief's `## Blocked` block naming its children and
`return: implement`, then routes with `just route <parent-ticket-id> blocked`. The reconciler
derives the `children-done` wakeup; when it fires, record the integration readback, clear the
blocker and route with `just route <parent-ticket-id> unblocked` to resume `implement`.

A child whose parent integration branch is not pushed is never parked in `blocked`: its `triage`
reports the missing branch and routes with the `uncertain` outcome to `human_triage`.

## Conflicts and incompatibility

A conflict inside a child branch is resolved by that child's `implement` against the integration
target: merge the parent's integration branch into the child branch (never rewrite or force-push,
never merge `main`) and keep both the integration base and the child's change working. A conflict
on the parent's integration PR against `main` is resolved by the parent's `implement` by merging
`origin/main` into the integration branch. When one change would semantically override another —
child against child, child against the integration base, or the integration PR against `main` —
that is a semantic incompatibility: post it and route with `just route <this-ticket-id> escalate`
instead of picking a side.
