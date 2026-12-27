---
name: integration-parent
description: "Use when a change ticket owns linked child tickets and stays the integration target under the normal Change flow: follow the shared integration-parent rule, split into children, and carry out the parent's waiting, resume and conflict steps."
---

Carry out the shared brief's integration-parent rule in the normal Change flow.
The contract lives only in `factory/agents/_shared.md`.
That contract covers the parent and child branch topology, PR bases, closure, the linked child
wait and the `flow.js` guard.
This skill is the operational method for the steps that are not in that contract.

## When and how to split

Split only when a piece is a real, independently reviewable change that should land in the
integration branch on its own.
Do not split to make one review smaller when the pieces cannot be verified separately.
Confirm the shared rule's pushed-parent-branch precondition before creating any child.
Arrange the parent's branch through the owner the rule names rather than cutting from `main`.
Then create each child as a linked child ticket:

```sh
multica issue create ... --parent <parent-ticket-id> --pr-auto-complete off
```

Link the child in the parent's ticket body with the ticket mention form for visibility only.
The `--parent` relation drives the platform's native sub-issue wakeup.
Do not add `--blocked-by` for the integration parent.

## Carry out the flow

- Cut and target each ticket's branch and PR against the base the shared rule assigns to that
  ticket; never assume `main` for a child.
- For a parent with children, leave it in its current column and assignee with a `## Blocked` wait
  marker naming the children; do not route.
  When the platform's native sub-issue wakeup starts the current column actor after the last child
  closes, check that every child is terminal, record the integration readback, clear the wait marker
  and resume the current column's work in place, with no status route.
- If a child's parent branch is missing, leave no wait marker on the child and do not wait on the relation.
  Report the missing branch in a comment and route with `just route <this-ticket-id> uncertain`.
- On a conflict, merge the current base into the branch and never rewrite or force-push.
  Keep the base and the ticket's change working.
  When one change would semantically override another, post the incompatibility.
  Then route with `just route <this-ticket-id> escalate` instead of picking a side.
