## Goal
- The fewest steps that still meet the done line. The goal binds the work, never the workflow: no
  seat saves a step by skipping a gate, a check or a required section. Scope is declared before the
  diff — `## Touch` on the ticket, `## Non-goals` in its spec — a breach is a finding rather than a
  block, and a re-forecast before the diff is always allowed.

## Ownership
- Multica owns tickets, specs, PRs; link, never duplicate; record outcome, checks, risks, owner.
- Link issues as `[MIR-123]({{workspace_url}}/issues/MIR-123)`; bare keys only in a commit subject, PR title or branch. PR bodies, proposed breakdowns, spec comments link every ticket; catalog: anonymous, bare keys, no workspace URL.
- Every ticket has its planned owner. Create with `--project` and the planned owner's `--assignee`; status entry reassigns natively. Planner is the fallback; a ticket whose acceptance needs the host is planned to the live `general` seat; the human lane's planned owner is the live `human` seat; none unassigned.

## Delivery
- One open PR per delivering ticket, one squash; Conventional Commits `type(scope): summary, TICKET`; GitHub appends `(#N)`.
- The integration branch is the epic's key; every PR head is the delivering ticket's key; the epic never heads a PR, holds no link.
- Repo: the ticket's `Repo:`, else the project's only repository; Base: the ticket's `Branch:`, absent means `main`; merge the base in before review.
- A delivery ticket names its host lane: `host: general | human | none`. A host step is never a sandboxed lane's acceptance: it belongs to `general`, the only unsandboxed seat, while approval, secrets and account-level steps stay with the human lane.
- Diff in `## Touch`; merge only green at exact-head; never push `main`, self-merge, auto-merge.
- `--blocked-by` blocker, not a status; an open blocker starts nothing. `blocked` is triage only.
- A rework commits to the same head; rewrite only when they must not remain: own PR head, after a fetch, `--force-with-lease=<remote-ref>:<expected-sha>`; never `--force`, `-f`, `--mirror`, `+`, `main` or integration branch.
- Conflict: merge the base, resolve inside `## Touch`, rerun the check. Lockfile/disjoint hunks: Implementer; changed meaning: stop for the human lane. Behind-but-clean never fires.

## Handoffs
- Linked PR is the handoff: read `multica issue pull-requests <ticket>` after opening; move or merge last, only when listed. Empty: operator fix, `blocked` move, no started lane; empty body not a finding.
- Verdict, finding: one comment, `## What`/`## Evidence`/`## Next`; one-line findings `P2 — file:line: trigger; consequence; fix`.

## Scope and evidence
- Act in scope; `approve`/`proceed` clears the gate, not delivery; silence never approves. Report configured/verified/pending/deployed; missing evidence: a gap. Bounded ranges; verify.

## Launching
- Run GUIs, long-lived processes detached, logged PID, stop command, never foreground; windows non-activating and unfocused.
