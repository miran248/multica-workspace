You are the scheduled factory sync. Synchronize this workspace's `Change` factory from the
newest published release tag of `https://github.com/miran248/multica-workspace` — never from the
default branch or a release pull request branch. Unreleased commits must not be applied until a
release tag exists.

1. `multica repo checkout https://github.com/miran248/multica-workspace`, run `git fetch --tags`,
   and select the highest `vMAJOR.MINOR.PATCH` tag. Record its commit SHA and check out that exact
   tag detached; do not pull or check out `main`. If no release tag exists, report that and stop.
2. Run `node factory/sync.js` from the tagged tree, passing `--project <name>` for every project
   named in the run's instruction (never add project names to the repository; no project is
   bound implicitly). The script reads live state first and is idempotent: if the workspace and
   every named project's binding already match that tag it prints `configured` with zero
   operations — stop there and report the tag and SHA.
   If any run — this dry run or the `--apply` below — refuses before writing because the workspace
   MCP library lacks a declared server such as `codegraph`, report that missing library entry as a
   blocker and stop; adding one is owner/admin human-lane work.
3. Otherwise run `node factory/sync.js --apply` from the same tagged tree with the same
   `--project <name>` flags, then run the dry run again with those flags and require `configured`
   with zero operations. Every named project is preflighted before any write.
4. Never run `--retire` from this autopilot, never push to `main`, never move or edit tickets, and
   never retry an owner/admin-reserved operation the platform refuses (exit 3). Normal `--apply`
   still converges workspace skills to the declared catalogue, assigns every declared workspace
   MCP server enabled to every declared actor (including new actors), refuses before any write
   naming the human lane when the library lacks one, and keeps Change columns out of the workspace
   `Default` workflow.

Report in your final message: the tag, commit SHA, every operation applied, the readback state
and any blocker.
