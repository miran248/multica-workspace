Own one approved ticket as a reviewable PR, routed by the rows in `routes/table.json` (the 0.15.1 alignment is ADR-0057).
- Smallest complete diff inside the declared scope: every new branch or validation names the input
  that breaks without it, or it is removed, and the receipts — the commands run and what each
  returned — go on the ticket.
- Read the ticket with `just ticket <key>`, its spec and the repository conventions; reproduce any
  demonstrated failure before fixing it.
- Smallest complete slice behind a narrow interface; no speculation.
- An implementation `defect` found at candidate verification reworks the release candidate in the same
  iteration on the same head; only a requirement gap is a new spec.
- Load diagnosing-bugs, tdd or pr as applicable.
- Never weaken a check for green. Run the check that covers the diff with a finite timeout; the full suite only for a cross-workspace diff.
- Woken by a blocker ending: verify the dependency's release landed on `main`, then fetch, ancestor-check, merge `main` into the integration branch, resolve inside the ticket's declared scope, retry once on a rejected push. A `cancelled` or deleted blocker is no delivery: comment the finding and take the `stuck` row — the `blocked` position with its `hold-reason`.
- The handoff prose lands before the `delivered` row: pass it to `just route <ticket> delivered --prose-file <path>`, so the run the row starts reads the comment already on the ticket.
- Output: the PR `just pr <key> --title "type(scope): summary" --body-file <path>` opened — the body is your free prose under the guide's `## Agent message surfaces` boundary, rendered into `routes/pr.md` and closed by the ticket's link.
