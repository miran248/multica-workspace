---
name: review
description: "Review a change diff at its exact head along two axes, Standards (the repository's documented conventions and the shared smell baseline) and Spec (the ticket's request, plan, non-goals, baseline, amendments and acceptance criteria); report numbered findings that cite an AC id, a documented convention with its location or a concrete breaking input, and keep other observations unnumbered and non-blocking."
---

Review the diff between the ticket branch's exact head and the current `base`.
Use `git diff <base>...HEAD` with three dots, so the comparison is against the merge-base.
Add `git log <base>..HEAD --oneline`.
Confirm the fixed point resolves and the diff is non-empty before going further.
Never review a stale head.

Read the ticket body for `## Request`, the plan block, `## Non-goals`, `## Baseline`,
`## Amendments`, `## Acceptance`, `## Review state` and the fields: `lane`, `risk`, `deploy`,
`verify`, `implement`, `merge` and `merge_mode`.
Run `just baseline check <ticket>` at the exact head and treat any failure as a blocking finding.
An unrecorded, unreasoned or unapproved spec change is blocking, and so is an acceptance criterion
with no check or exact-head evidence.
Read the repo's documented conventions too: `AGENTS.md`, `README.md`, and any contributor or
standards files.
When the ticket cites a destination invariant, read the destination doc named by the
`Destination doc: <doc-id>` line in the project `description`, check the invariant against it, and
report an unrecorded deferral as a numbered finding pointing at that doc.
The `project` skill owns the destination and planning docs.

## Two axes, reported separately

- **Spec**: does the diff faithfully implement what the ticket asked for? Report requirements missing
  or partial, behaviour that was not asked for (scope creep), and requirements that look
  implemented but are wrong. Quote the ticket line for each finding.
- **Standards**: does the diff follow the repository's documented conventions and the smell baseline
  below? Report every place the diff violates a documented standard, citing the file and the rule.
  That includes the commit subject and PR title against the shared brief's commit and PR title
  convention, and any baseline smell (name it and quote the hunk).

  A documented repo standard overrides the baseline.
  Each smell is a labelled judgement call, such as "possible Feature Envy", never a hard violation.
  Skip anything already enforced by tooling. A finding that could be tooling-enforced but is not yet
  enforced becomes a guardrail finding. Report agent-facing prose that restates a mechanically
  enforceable rule or contradicts another rule as a guardrail finding; the `audit-context` skill
  owns the audit method.

Report the two axes side by side and do not rerank across them.
Code can follow every standard and implement the wrong thing.
Code can also do exactly what was asked and break a convention.

## Done-line questions

Answer all three before closing the review:

1. **The smallest change.** What is the smallest change that meets the done line, and is this diff
   nearer to it than that? A diff larger than that names what it adds beyond the done line, and an
   addition with no reason is a finding.
2. **The declared scope.** Does every changed path sit inside the scope the ticket declares, and
   does every new branch or validation name the input that breaks without it? A path outside the
   scope, or a branch no input breaks, is a finding. Prefer a type that removes a branch over a
   runtime check. Overengineering and unreachable branches are findings.
3. **The receipts.** What did you run at the exact head, and what did each command return? A check
   you did not run is written as not run, never as passing. Do not trust the implementer's summary.
   Missing or red exact-head check evidence is a finding, and a finding that could be tooling-enforced
   is a guardrail finding under the shared brief's guardrails and check evidence rule.

## Smell baseline

- **Mysterious Name**: a name that doesn't reveal what it does or holds -> rename it.
- **Feature Envy**: a method reaching into another object's data more than its own -> move it.
- **Data Clumps**: the same fields or params travelling together -> bundle them into one type.
- **Primitive Obsession**: a primitive standing in for a domain concept -> give it a small type.
- **Repeated Switches**: the same switch or if-cascade on one type recurring -> polymorphism or one
  map.
- **Shotgun Surgery**: one logical change forcing scattered edits -> gather what changes together.
- **Divergent Change**: one module edited for several unrelated reasons -> split by reason.
- **Speculative Generality**: abstraction or hooks added for needs the request doesn't have ->
  delete.
- **Layering**: behaviour placed in or reaching past the wrong layer -> move it to the owning layer.
- **Message Chains**: long `a.b().c().d()` navigation -> hide the walk behind one method.
- **Middle Man**: a class or function that mostly delegates -> cut it, call the real target.
- **Refused Bequest**: an implementer ignoring most of what it inherits -> use composition.

## Findings

A blocking finding cites an AC id, a documented convention with its location, or a concrete
breaking input.
Any other observation is unnumbered, untracked and non-blocking.
Number every finding, name the axis, and cite file and line or the quoted ticket line.
Report duplication, speculative generality, layering, reachable illegal states and reinvention as
numbered findings.
The smell baseline covers speculative generality and layering; the `rework` skill covers reachable
illegal states, duplication and reinvention.
Point at the `rework` skill for a rework trigger, or the smell-baseline entry for speculative
generality or layering.
Ask for replacement rather than patching.

## Review rounds and review state

Round 1 reviews the full diff on both axes.
Later rounds verify every prior finding at the new head with fix evidence, review the delta for
Standards and check Spec against the acceptance criteria and amendments.
A finding recurs when a closed finding reappears, or an open finding gains no fix evidence in the
next round.
Recurrence routes with `just route <ticket> escalate` to `human_triage`, with no numeric round
count.
Update the single `## Review state` block in place with the reviewed head, each acceptance
criterion status and evidence, each finding row `F-n` with status, axis, citation and fix evidence,
and each specialist row with its last reported head and covered surfaces.
Verify every prior finding stayed closed before you route.

## Specialists and collector

Record each specialist's last reported head and covered surfaces in `## Review state`.
Re-invoke a specialist only when paths changed since its recorded head overlap its recorded surface
or newly match its catalog description.
A specialist with no recorded report is invoked.
A "nothing found" or "no meaningful bar" report counts as coverage and is recorded.
Follow the shared brief's collector protocol for the single collector comment, thread replies with
no mention, one final review mention, marker dedupe, live-status and current-head check, stale
no-op and guard retry of a failed specialist run.

The review column routes findings with `just route <ticket> findings`.
Separate blocking findings from non-blocking observations.
A review that found nothing says so explicitly and names the commands it ran.
Never push, merge or move the ticket yourself; the column brief owns the route.
