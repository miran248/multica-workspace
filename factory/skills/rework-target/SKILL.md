---
name: rework-target
description: "Use for an extreme target such as 'make this 100x faster', 'delete half the codebase' or 'turn every fixed bug into a property test': formalize a measurable target and baseline measurement, then design at the level the target needs. The rework skill tidies code already being touched from evidence; rework-target starts from an imposed extreme target."
---

Use this skill when the request imposes an extreme target.
The target decides the scope, so an extreme target may touch little existing design.
The `rework` skill tidies code already being touched from evidence; this skill starts from an imposed target.
Prefer deletion-first or architecture-level design when the target requires it.
Leave verification depth to `plan`; an extreme target does not change `risk`, `verify` or `merge` by itself.

## Method

The method moves from baseline measurement to proof in five ordered steps.
When the target repository needs a property-testing library, the plan names it as a target-repo change with a justification.
Do not add a property-testing library to the factory repository.

1. Measure the baseline first with a reproducible workload, command and conditions.
2. State the constraints and assumptions that keep the current approach local, and name which ones can be dropped.
3. Design at the level the target demands: algorithm, architecture, data model, dependency change or deletion-first rework, not incremental optimization.
4. Prove the target with the highest-fidelity check available. Prove it with a benchmark threshold under a named `quality bar`, all repository checks green after deletion, or property-based tests for an invariant class.
5. When the target cannot be reached, report the gap, the evidence and the human decision needed instead of lowering the target.

## Unreachable targets

Report the gap, the evidence and the human decision needed in the ticket body.
Never lower the target on your own.
Use the shared brief's waiting rule with `just route <ticket> wait` to reach `human_reply` when the run pauses for that decision.
Escalate to `human_triage` when the run cannot continue.
In chat with no ticket, state the gap and raise the decision needed as a `grilling` round under the shared brief's asking rule without routing, and use the `idea` skill when a formal change reply is wanted.

## Worked examples

### Speed multiple

Target: make the report list 100x faster on the sample fixture.

Baseline: run `npm run bench:reports -- --fixture sample` on the 4-core Linux CI runner with Node 22 and record the median of five runs.

Constraints: the output schema and sort order stay unchanged; the in-memory cache can be dropped.

Design: replace per-row queries with one batch query, or change the index when the target demands it.

Check: prove a median under 2 ms against the 200 ms baseline on that runner and keep `npm test` green.

Gap: when the threshold is unreachable, report the measured speedup and the human decision needed.

### Removal percentage

Target: delete half the codebase.

Baseline: record the current tracked line count with `git ls-files -z | xargs -0 wc -l` and the full `npm test` result.

Constraints: public commands and documented behaviour stay intact; internal functions and legacy paths can be dropped.

Design: delete unused code and duplicate sections first, then collapse modules behind the remaining interfaces.

Check: the line count drops by at least 50 percent and all repository checks are green after deletion.

Gap: when required behaviour blocks the removal, report the remaining surface and the human decision needed.

### Fixed-bug class

Target: turn every fixed bug in the date parser into a property test.

Baseline: list the fixed bug reports and run the current parser tests to record the starting suite.

Constraints: keep the public parser API unchanged; name a target-repo property-testing library in the plan when needed.

Design: extract the parser invariants, then replace scattered example-only cases at the chosen seam.

Check: add property-based tests for the invariant class, and map every listed bug to a property test that fails on the pre-fix code or name the bug in the gap report.

Gap: when some bugs do not fit one invariant, report them and the human decision needed.
