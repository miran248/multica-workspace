---
name: rework-target
description: "Use for an extreme target such as 'make this 100x faster', 'delete half the codebase' or 'turn every fixed bug into a property test': formalize a measurable target and baseline measurement, then design at the level the target needs. The rework skill tidies code already being touched from evidence; rework-target starts from an imposed extreme target."
---

Use this skill when the request imposes an extreme target.
The target decides the scope, so a stretch ask may touch little existing design.
The `rework` skill tidies code already being touched from evidence; this skill starts from an imposed target.
Prefer deletion-first or architecture-level design when the target requires it.
Leave verification depth to `plan`; a stretch ask does not change `risk`, `verify` or `merge` by itself.

## Method

Follow these steps in order:

1. Measure the baseline first with a reproducible workload, command and conditions.
2. State the constraints and assumptions that keep the current approach local, and name which ones can be dropped.
3. Design at the level the target demands: algorithm, architecture, data model, dependency change or deletion-first rework, not incremental optimization.
4. Prove the target with the highest-fidelity check available. Use a benchmark threshold under a named `quality bar`, all repository checks green after deletion, or property-based tests for an invariant class.
5. When the target cannot be reached, report the gap, the evidence and the human decision needed instead of lowering the target.

When the target repository needs a property-testing library, the plan names it as a target-repo change with a justification.
Do not add a property-testing library to this repository.

## Unreachable targets

Report the gap, the evidence and the human decision needed in the ticket body.
Never lower the target on your own.
Use the shared brief's waiting rule with `just route <ticket> wait` to reach `human_reply` when the run pauses for that decision.
Escalate to `human_triage` when the run cannot continue.

## Worked examples

### Speed multiple

Target: make the report list 100x faster on the sample fixture.
Baseline: run `npm run bench:reports -- --fixture sample` on the named machine and record the median time.
Constraints: the output schema and sort order stay unchanged; the in-memory cache can be dropped.
Design: replace per-row queries with one batch query, or change the index when the target demands it.
Check: prove a 100x threshold against the baseline under the named quality bar and keep `npm test` green.
Gap: when the threshold is unreachable, report the measured speedup and the human decision needed.

### Removal percentage

Target: delete half the codebase.
Baseline: record the current line count with `wc -l .` and the full `npm test` result.
Constraints: public commands and documented behaviour stay intact; internal functions and legacy paths can be dropped.
Design: delete unused code and duplicate sections first, then collapse modules behind the remaining interfaces.
Check: the line count drops by at least 50 percent and all repository checks are green after deletion.
Gap: when required behaviour blocks the removal, report the remaining surface and the human decision needed.

### Fixed-bug class

Target: turn every fixed bug in the date parser into a property test.
Baseline: list the fixed bug reports and run the current parser tests to record the starting suite.
Constraints: keep the public parser API unchanged; name a target-repo property-testing library in the plan when needed.
Design: extract the parser invariants, then replace scattered example-only cases at the chosen seam.
Check: add property-based tests for the invariant class under the shared brief's guardrails and check evidence rule.
Gap: when some bugs do not fit one invariant, report them and the human decision needed.
