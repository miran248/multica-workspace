# Factory drill

Two phases, one purpose: measure the Change factory against the old Factory and against an
external baseline without re-running the old factory. The driver lives here; nothing in this
directory writes unless `run.js --apply` is passed.

## Commands

```sh
# Phase A — manifest from the latest archived factory epics (no old-factory rerun)
node factory/drill/plan.js --source MIR-873 --source MIR-861 --limit 4
node factory/drill/run.js --manifest .local/drill/manifest.json --project <name>          # plan
node factory/drill/run.js --manifest .local/drill/manifest.json --project <name> --apply  # replay

# Phase B — manifest from a benchmark export (8 instances)
node factory/drill/plan.js --benchmark path/to/swe-rebench-8.json --limit 8
node factory/drill/run.js --manifest .local/drill/manifest.json --project <name> --apply
```

Generated manifests and results default to `.local/drill/` (gitignored). Neither script names a
private project or repository: the target project is passed at run time with `--project <name>`.

## Phase A — archived factory epics (4 tickets)

Take the delivery tickets of the latest factory epics that already ran under the old Factory; the
old-factory outcome is the archived record in Multica, so there is no second old-factory run and no
fairness gap — the baseline is literally that run.

- `MIR-873` (DSH runtime 0.3.0-rc.2) contributes 2 delivery tickets (`MIR-875`, `MIR-876`);
  `MIR-861` (preconfigured Git identity) adds `MIR-867`; `MIR-823` (property bootstrap) adds its
  delivery tickets. Pass enough `--source` epics to reach 4, or stop at what one epic gives.
- The manifest carries each ticket's original `## GOAL` + `## ACCEPTANCE` rewritten as one
  `## Request`, its `## NON-GOALS`, the repo, and the archived baseline: cycle time, runs,
  human touches, comments and token usage (from `issue timeline`, `issue runs`, `issue usage`,
  `issue pull-requests`).
- `run.js --apply` creates each replay ticket in the `triage` column of the target project and
  polls until it is `done`/`cancelled` (default timeout 180 minutes). When a ticket sits in a
  `human_*` column the driver waits: the scripted human stand-in acts, and every entry into a
  human column is counted in `human_touches`.

## Phase B — external calibration (8 cases)

**SWE-rebench, 8 instances** — stratified across repositories and difficulty. It fits this setup
better than the alternatives: it is continuously refreshed and decontaminated, and it reports
resolved rate *plus tokens and cost per problem*, which is the factory-economics axis the drill is
for. SWE-bench Verified is saturated and contamination-flagged (sanity check only); SWE-bench Pro
HARD-51 has more headroom but is harder and costlier than needed at n=8, and Terminal-Bench is a
host-seat benchmark, not the code-change flow. Treat n=8 as directional: it tells us whether the
factory lands cleanly and what it costs per resolved task, not a benchmark score.

The benchmark harness owns evaluation: the held-out tests are run by the SWE-rebench harness, not
by the factory's `verify` column. The manifest holds only the instance id, repo, base commit and
problem statement; `test_patch` is never placed in the ticket.

## Fairness rules (both phases)

- Same model and thinking level for every actor, same task text, same base commit, same sandbox
  image and same scripted-human policy across compared runs.
- The scripted human stand-in is deterministic and identical in both phases: it answers a spec
  recap with `go`, records the `## Human evidence` a `## Human request` asks for only when the
  request is a read-only check, and returns the ticket to its `return:` column. It **never** runs
  a host command, never handles secrets or owner/admin operations, and never approves a merge.
- Count "human input needed" separately from wall-clock: the stops where the scripted stand-in
  had to act are the ceremony difference the drill is pricing.

## Metrics per task

`status`, `cycle_seconds` (created → terminal), `runs` (agent executions), `human_touches`
(member-actor events plus entries into `human_*` columns), `human_columns` (which ones),
`comments`, `input_tokens`, `output_tokens`, linked pull requests, and for Phase A the delta
against the archived baseline. Phase B adds the harness's `resolved` boolean and cost per
resolved instance.
