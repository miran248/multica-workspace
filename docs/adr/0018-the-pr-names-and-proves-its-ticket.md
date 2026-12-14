# 0018 — The PR names and proves its ticket

- Status: Accepted, 2026-11-21 (approved in the MIR-264 spec review)
- Amended: 2026-12-13, MIR-675 — the Context gains the measured instance of a body completing two
  other tickets, the Decision gains the body refusal that reads the field the Context names, and
  the Consequences bullet that read "a PR can complete only the ticket it names" is rewritten to
  the claim the live surface holds; approved by the merge of
  [the spec](../specs/the-closing-keyword-names-the-right-ticket.md) into `MIR-640`.
- Amended: 2026-12-14, MIR-775 — a dated section records the 0.15.1 re-measure of the container
  close on a branch merge and the workaround that stays; approved by the merge of
  [the spec](../specs/platform-alignment-0-15-1.md) into `MIR-766`.
- Supersedes: nothing

## Context

The handoff is the linked pull request plus the status move. The platform links a PR to an issue
when its title or branch contains a routable key, or when the body puts a key after a closing
keyword; a bare body mention links nothing. A wrong key is worse than no key: a spec PR titled
and branched with the epic's key links to the epic, so the merge completes the epic and leaves
the spec child in `spec_progress` with no pull request. The step already said "linked to this
ticket only", but a step instruction is prose, and nothing proved the link.

PR #2 in the `multica-sandbox` repository is the instance: its title and branch carried the
epic's key, the merge auto-completed the epic, and the spec child it should have delivered stayed
unlinked at `spec_progress`.

The body field the sentence above names was the one that fired next, and nothing read it. Pull
request #173 — head `MIR-665`, base `MIR-640` — merged at `2026-12-13T14:59:30Z`. Its body carried
two receipts, `just close MIR-640 --dry-run` and `just close MIR-636 --dry-run`, written to prove
that the close recipe had been exercised. Two seconds later the platform's own completion moved
both epics to `done` (`source: pr_automation`): MIR-640, the epic the pull request targeted and
whose delivery was five stages short of its closing pair, and MIR-636, a `backlog` epic of another
programme that had not started. Neither was #173's ticket. The repair was six writes and no record.

## Decision

A pull request's title and head branch carry the delivering ticket's key only — the spec child's
for the spec PR, the ticket's own for a delivery PR, the release child's for the release PR —
never the epic's. The spec child's title does not repeat the epic key.

After a run opens a PR it reads the ticket's links with
`multica issue pull-requests <ticket>` and moves only when the PR is listed. An empty list is the
operator's fix — the title/branch key, a URL relink with `multica issue pull-requests link`, or
the repository integration — and moves the ticket to `blocked`; a started lane is never left
holding an unlinked PR.

The key rule lives once in shared `## Delivery`; the read-back lives once in shared `## Handoffs`.
Every PR-opening step inherits both because every role renders shared; no role, skill or column
instruction restates either.

The body is the third field this Context names, and it is now read: `just pr` refuses a rendered
body whose closing keyword is followed by a key that is not the head's own, and it names the
phrase, the key and the head. That refusal sits with the recipe's other refusals, after the render
that produces the bytes and before the branch read and the create, so a body that cannot pass
costs no call of any kind and completes nothing. The head's own key after a keyword stays — the
platform then completes the delivering ticket, which is the feature this handoff wants — and a
bare mention still links nothing. What a body writes beside a keyword is a receipt, and the shape
that keeps one out of that field is shared `## Handoffs`' clause, cited here rather than restated.

## Consequences

- The platform's link table is the truth a step reads: a wrong key is caught before the move,
  not after the merge.
- A PR can complete only the ticket the recipe proved it names: the key the title carries, the
  head branch, and a key after a closing keyword that is the same key. An epic's key in a title, a
  branch or a body's closing keyword cannot auto-complete the epic.
- An empty read is a visible blocker with an operator instruction, not a silent started lane.
- Two rules, one carrier each; a second copy in a role, skill or column is a defect.
- The platform's link trigger and link table stay live facts; the suite pins the contract text
  and cannot prove either.

## Amendment, 2026-12-14

Multica 0.15.1 was measured on the container close MIR-649 recorded. On throwaway objects, a pull
request merging into an epic's integration branch still moved the container `done` with `source:
pr_automation` — both with a plain body (PR #206) and with a body naming another ticket after a
closing keyword (PR #207); the named ticket also moved `done`, and the keyword did not prevent the
container close. The finding is recorded on the epic `MIR-766`, and
[ADR-0057](0057-the-alignment-with-multica-0-15-1.md) records the alignment it belongs to.

The workaround this record decided therefore stays exactly as stated above and nothing is relaxed:
the epic's key never appears in a pull request title or head, `just pr`'s body scan still refuses a
closing keyword followed by any key that is not the head's, only the release merges into `main`, and
auto-complete remains operator state; no owner or admin setting is changed by a run. The title and
head rule, the link read-back, the body refusal and every consequence above stand as written.
