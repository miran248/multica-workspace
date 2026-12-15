## Goal
- The fewest steps that still meet the done line. The goal binds the work, never the workflow: no
  seat saves a step by skipping a gate, a check or a required section. Scope is declared before the
  diff — `## NON-GOALS` on the ticket, `## Non-goals` in its spec — a breach is a finding rather than a
  block, and a re-forecast before the diff is always allowed.

## Ownership
- Multica owns tickets, specs, PRs; link, never duplicate; record outcome, checks, risks, owner.
- Link issues as `[MIR-123]({{workspace_url}}/issues/MIR-123)`; bare keys only in a commit subject, PR title or branch. PR bodies, proposed breakdowns, spec comments link every ticket; catalog: anonymous, bare keys, no workspace URL.
- Every ticket has its planned owner. Create with `--project` and the planned owner's `--assignee`; the planned owner holds the ticket until a route moves it. Planner is the fallback; a ticket whose acceptance needs the host is planned to the live `general` seat; the human lane's planned owner is the live `human` seat; none unassigned.
- Approval, secrets and account-level steps stay with the human lane, and a step a run may not take is never a sandboxed seat's.
- Owner/admin-only workspace operations are the human lane's alone: `property create` and `property update` answer exit 3 to every agent seat, and no seat holds that credential — the host lane's privilege is the machine, never the workspace (ADR-0053).

## Delivery
- One open PR per delivering ticket, one squash; Conventional Commits `type(scope): summary, TICKET`; GitHub appends `(#N)`.
- The run's Git identity is preconfigured before the run starts. A run never sets or overrides it on its own initiative — no `git config user.*` in any scope, no `git -c user.*`, no `git commit --author` — and keeps the configured identity unless asked; a `## Managed Git Identity` block in the per-turn message is the only override.
- The integration branch is the epic's key; every PR head is the delivering ticket's key; the epic never heads a PR, holds no link.
- Repo: the ticket's `Repo:`, else the project's only repository; Base: read the body's `Kind:` and
  the parent's ancestry, and merge the base in before review. A `spec` or a `delivery` child's pull
  request targets its parent container's key; the `release` targets the branch its parent container
  descends from — the parent container's parent key, `main` only at the root — and merges only the
  verified candidate tree; the verification opens no pull request and reads its container's
  integration branch head — the candidate tree — before the merge, recording its evidence through
  `just evidence <ticket>` (`routes/evidence.md`).
- Candidate verification runs before the release merges on the container's integration branch head as
  a tree; its PASS permits the release merge, an implementation defect reworks the candidate in the
  same iteration with no new spec, and only a requirement gap opens the next iteration's spec; the
  release readback after the merge proves the merged tree, installed host digest and catalogue sync
  equal the verified candidate — `just readback <epic>` renders `routes/readback.md` — and a host
  candidate changes no default pin before the merge.
- Diff in `## NON-GOALS`; merge only green at exact-head; never push `main`, self-merge, auto-merge.
- `--blocked-by` blocker, not a status; an open blocker starts nothing. `blocked` is triage only.
- A transition is one row of `routes/table.json`, applied once per ticket per run by `just route <ticket> <event>` and the frontier recipes `just promote <epic>` and `just close <epic>` — the kind-keyed dispatch, the write order, its `--no-start` suppression and its one residual are the table's and ADR-0006's, kept where the 0.15.1 drill showed them still needed (ADR-0057). The run's handoff prose lands before the position write, passed with `--prose-file`, and the record it posts replies under `--parent`, or under the comment that started the run when the plan's ticket is the ticket the run was started on. The record's one mention is what starts the run, or, for the member seat, what notifies without starting one. Never write a position, an assignee or a mention for a transition by hand.
- A seat applies the row it computes: a position, a role and a record are writable by a seat from any run, the record replies to its trigger where the plan's ticket is the run's, and a seat that declines a row it already holds is a defect, not a safeguard (ADR-0052).
- A seat routes only a row the ticket assigns to it; a seat that finds another assignee reports and stops, because a mention is not an ownership transfer (ADR-0052).
- A rework commits to the same head; rewrite only when they must not remain: own PR head, after a fetch, `--force-with-lease=<remote-ref>:<expected-sha>`; never `--force`, `-f`, `--mirror`, `+`, `main` or integration branch.
- Conflict: merge the base, resolve inside `## NON-GOALS`, rerun the check. Lockfile/disjoint hunks: Implementer; changed meaning: stop for the human lane. Behind-but-clean never fires.

## Handoffs
- Linked PR is the handoff: read `multica issue pull-requests <ticket>` after opening; move or merge last, only when listed. Empty: operator fix, `blocked` move, no started lane. The body is the run's prose, written by the run and free in form: `just pr --body-file` renders `routes/pr.md`'s prose slot and closes it with the ticket's workspace link, and the guide's `## Agent message surfaces` section declares the boundary. GitHub already renders the commits and the diff, so the body restates neither, and an inline `--body` is refused. A receipt quotes the command bare — `just close` — and names a target as `<epic>` where the command needs one; what a key after a closing keyword links is ADR-0018's.
- A comment that triggers no agent reports `no_agent_route` on stderr; it is a diagnostic, never a route — a member mention and a `none` row's record start nothing by design, so it writes no row, raises no hold and is not a missing run (ADR-0057).
- A wakeup is only what wires tickets together, and five members are declared in
  `templates/declared.json`: cross-ticket conditions (a condition that names another ticket or a pull
  request), the heartbeat floor (every container's daily re-read), the park release (the member's
  flip read and the container reassigned to the Planner), the terminal-run guard (one spent rule per
  child ticket, its instruction the `just guard <ticket>` recipe call), and the reviewer's conflicts
  watch (`pull_request: conflicts`). The kickoff's mechanical acts are `just kickoff <epic>`; both
  recipes own their whole act and write nothing when there is nothing to do. Any other rule is drift,
  and a failed hand-off is re-posted with its mention, or routed again — never re-armed.
- Verdict, finding: post the Reviewer verdict as `just verdict <ticket>` renders it — `routes/verdict.md`
  below the `routes/comment.md` record line, applying the row `routes/table.json` resolves — and a
  finding through `just finding` (`routes/finding.md`); the guide's `## Agent message surfaces`
  section declares both surfaces.
- A stage close is not a transition and takes no row: `just close <epic>` promotes the frontier, and
  `roles/planner.md`'s `## The close` carries what the runtime does with a run's final answer and the
  close's one line. Cite it; restate neither.

## Scope and evidence
- The toolchain is read from `.tool-versions`: pass no version literal, export no
  `ASDF_<plugin>_VERSION`, and probe inside the checkout.
- Act in scope; `approve`/`proceed` clears the gate, not delivery; silence never approves. Report configured/verified/pending/deployed; missing evidence: a gap. Bounded ranges; verify.
- A bare path in this brief is a path in `{{repository_slug}}` — the repository the closing
  `Configuration source:` line names — at its default branch: read it with
  `gh api -H 'Accept: application/vnd.github.raw' repos/{{repository_slug}}/contents/<path>`, append
  `?ref=<branch>` for another revision, never its `blob/` page (HTML, not the file), and never assume
  the seat's own checkout holds it.

## Launching
- Run GUIs, long-lived processes detached, logged PID, stop command, never foreground; windows non-activating and unfocused.
