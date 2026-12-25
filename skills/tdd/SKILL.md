---
name: tdd
description: "Implement substantive approved behavior or regression coverage through small behavior-level red/green cycles, or honor an explicit test-first request."
metadata:
  version: 0.1.0-pilot.1
---

## Choose the test seam

Read the approved behavior and existing public test surfaces.
Choose a relevant existing seam within approved scope.
A material design change is a scope decision; a routine test choice is not a new approval gate.
Derive expected results from independently specified behavior, not from the implementation under
test.
Use property-based tests on a recurring invariant or fixed-bug class under the shared brief's
guardrails and check evidence rule.

## Run red and green cycles

Work one behavior at a time.
Write its test, execute it and confirm it fails for the intended missing behavior.
Implement the smallest complete change, then execute to green.
Repeat with the next meaningful case.
Avoid tests of private implementation details, tautological expected values and bulk speculative
test scaffolding.
Use real internal collaborators and substitute external boundaries when appropriate.

## Refactor and report

Refactor within approved scope only.
Protect every refactor with behavior checks.
Run the repository's required checks and report the actual red and green evidence and any
verification gaps.
Finish when accepted behavior is implemented with meaningful tests.
This method is not required for routine edits that lack test-worthy behavior.
