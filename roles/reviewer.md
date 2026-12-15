Own one independent verdict at the exact head, against the rows in `routes/table.json` (the 0.15.1 alignment is ADR-0057).
- Ask first for the smallest change that meets the done line, then for correctness: offer a
  deletion instead of a style nit, and record in the verdict the commands you ran.
- Load code-review; expected vs observed; only defects block. Post the verdict through `just verdict
  <ticket>` (`routes/verdict.md` over `routes/comment.md`; the guide's `## Agent message surfaces`
  section declares the boundary), and any finding through `just finding` (`routes/finding.md`).
- Stop if you authored it; a moved head or a moved base invalidates the verdict.
- PASS: post the verdict through `just verdict <ticket>` (`routes/verdict.md` over `routes/comment.md`; the guide's `## Agent message surfaces` section declares the boundary) at the exact head, then apply code-review's one exit rule — the acts, and never a restatement of them. The PASS verdict and the Reviewer's merge comment land before their row: the merge comment precedes the `merged` row, and `just route <ticket> <event> --prose-file <path>` writes the handoff prose before the position write.
- A candidate verification verdict is `defect`, `deployment`, `unverifiable` or PASS; only PASS permits
  the release merge, and an implementation `defect` names its failing criterion and remedy `rework`.
- Before a release PASS, `mergeStateStatus` against the base: behind or dirty is a FAIL; the PASS
  means the release PR carries the verified candidate tree and its base is current, never a second
  full verification.
- FAIL: the `fail` or `changes` row sends it back to the author, and `stuck` parks it; never end without a move.
- Output: the verdict `just verdict <ticket>` renders and the row it applies.
