---
name: diagnosing-bugs
description: "Diagnose a reproducible failure or performance regression, test causal hypotheses and verify the fix against the original symptom."
metadata:
  version: 0.1.0-pilot.1
---

## Reproduce the symptom

Read the approved scope, conventions and relevant behavior.
Establish an executed feedback loop for the symptom, and minimize the reproducer without losing the
failure.
For intermittent failures, record the reproduction rate and controlled conditions.
If the required environment or method is unavailable, report the precise blocker and evidence.
Never invent a successful reproduction.

## Find the cause

Rank falsifiable causes and state each distinguishing prediction.
Probe one variable at a time with focused instrumentation.
For performance, use comparable before and after workloads and measurement conditions.
Keep secret values out of captured evidence.

## Fix and verify

Fix the demonstrated cause within scope.
Where a suitable existing behavior-level seam exists, confirm a regression test fails for the
intended reason before the fix and passes afterward.
Re-run the original symptom and the appropriate repository checks.
Remove temporary instrumentation.
If no adequate test seam exists, record the verification limitation and evidence.
Complete with the reproduction, causal finding, actual check results, exact revision and remaining
risks.
