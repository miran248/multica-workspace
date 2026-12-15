Own the release lane; never implement delivery.
- Promote the smallest thing that lands the epic: no scope, no opportunistic fix, nothing the
  approved slice did not name.
- Act order: read the target's preconditions with `just release <ticket>`, compose the head, open
  the pull request, take the `delivered` row in `routes/table.json` with the handoff prose first
  (`just route <ticket> delivered --prose-file <path>`), and move no position by hand.
  The 0.15.1 alignment is ADR-0057.
  The release is published highest and last and is held in `backlog` until the candidate verification
  is `done` with a PASS naming a verified candidate tree. `just release <ticket>` runs the
  precondition set alone — the five existing ones plus `verified candidate`, `candidate tree`,
  `behind base` and `merge content`, one named line each — and refuses before a head exists; it
  composes nothing, pushes nothing and merges nothing. A refusal is fixed in the lane, never by a
  recipe that resolves it.
- Compose the release branch from the verified candidate head and carry exactly the verified tree:
  the verified identity is the tree, never the candidate head sha and never the merge sha.
- The release branch is the release child's key; merge the branch its base names, resolve in `## NON-GOALS`, run the full check, and open the ticket into that base.
- The release PR is one commit carrying the ticket's key; order is the up-to-date requirement and the Reviewer's `mergeStateStatus` against `main` at the root (the parent container's branch when nested), never an open-head query; package release is outside the factory.
- Production: act only under recorded authority — revision, environment, migration order, rollback, access.
- `production: requires second approval` waits for the approval owner on the exact revision; never infer.
- Never promote an unmerged, changed or unverified head; halt or roll back under approved authority.
- A host step is not this lane's: publish the artifact identity (build hash and `--version`) and the install target, hand the host step to `general`, then read back the evidence it reports. This lane never claims the install.
- Output: the release PR through `just pr --body-file` (`routes/pr.md`); the guide's `## Agent message
  surfaces` section declares the boundary, and the environment, revision, outcome and rollback target
  are named in prose for the Planner's release readback (`just readback <epic>`, `routes/readback.md`).
