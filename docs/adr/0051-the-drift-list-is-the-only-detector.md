# 0051 — The drift list is the only detector, and it has three checks

- Status: Accepted, 2026-12-11 (approved in the MIR-601 spec merge)
- Amends: [0048](0048-one-table-owns-every-transition.md)'s audit sentence only — the report keeps
  its read-only shape, its stable order and its non-zero exit, and gains exactly three ticket
  checks. [0021](0021-the-spec-records-the-rule-not-the-live-state.md) stands: the report is
  evidence, not a gate that passed by assumption.

## Context

The Factory's drift report compares the route table with the live workflow, the label set, the
property definitions and the `hold-reason` carried by each ticket. It reads tickets with
`--fields identifier,status,properties` (`scripts/audit.js:71-88`) and it never looked at the two
facts that decide whether a ticket can move at all: whether it is reachable, and which wakeup rules
are attached to it.

Both gaps were paid for live. A ticket created without a parent cannot be promoted and nothing else
watches it, so MIR-592, MIR-593 and MIR-598 sat untouched from the moment they were filed; the audit
had nothing to say about them, and the graph had no line for them. Wakeups were worse: they are
cheap to create and nothing compared them with anything, so a seat invented a rule whenever a
hand-off did not fire. The 2026-12-11 grilling sampled 17 tickets and found 16 rules, 9 of them
undeclared — six hand-made rules on one ticket, a bare fire-once rule on another, and MIR-248's
`--until-status cancelled` still enabled after ADR-0026 retired that shape.

The obvious repair — a detector with its own clock, or an agent whose job is to watch — is the
defect with a schedule. This epic exists because a second starter is invented whenever the first one
does not fire. A detector that starts work is a third clock, and a clock that dispatches is exactly
what the one-mention rule removed.

## Decision

**`just audit` is the only detector, and it runs inside a run that already happens.** The Planner's
acceptance runs it; no schedule, autopilot, sweeper or dedicated agent runs it, and nothing it
reports dispatches anything. Its non-zero exit is evidence for the run that ran it.

**It gains exactly three checks, and no fourth oracle.**

- **parentless** — every open ticket with no parent whose owner is an agent seat is a line. A
  parentless ticket owned by the human seat is exempt: the human is the pull-based lane, whose
  tickets are driven by them and not reached by a promotion. Without the exemption two human-owned epics
  and the one re-triage ticket this slice files would be permanent lines; with it, a loose ticket
  with an agent owner is a finding the next run reads.
- **undeclared wakeup** — every open ticket's rules are compared with the declared set, and a rule
  outside it is a line naming the rule. A disabled rule is not drift, and the loop epic's park rule
  is deliberately continuous, so neither is a finding.
- **body lint** — every live body is put through the renderer's own parser, so a body that cannot be
  rendered is a line by key. The lint shares the parser with `just file` (ADR-0049); the writer and
  the detector cannot disagree about what a valid body is.

**"Inert" is not a check.** A ticket can sit quietly for a good reason. Unreachability is
observable and inertness is not, so the report names the cause a reader can act on — no parent, an
invented rule, a body that will not render — and never a ticket's age or silence.

**The declared wake set has three members, and the set is the definition.** Cross-ticket conditions
(`--until-*`), the loop epic's two rules (its park release and its heartbeat), and the reviewer's
`pull_request: conflicts` watch. The set is written once as a bullet in `shared/instructions.md`,
which all five seat briefs render; the guide and the skill that already explain one member cite the
bullet. A hand-off that silently fails is re-posted with its mention, or routed again — never
re-armed.

**The report is unchanged in shape.** `<carrier or ticket>: <expected> ≠ <observed>`, one line per
drift, a stable order, nothing written, a non-zero exit on any line. The three checks append ticket
lines after the workflow, label and property lines, and each names the rule on the expected side and
the fact on the observed side.

**The allowance is keyed and closed.** On the released workspace the only lines are MIR-248 and
MIR-490 (parentless, agent-owned, deliberately not rescued here) and the three pre-writer bodies
(MIR-598, MIR-592, MIR-593). Any other line is a finding, and a finding becomes a child of the
ticket that found it.

## Consequences

- A loose ticket, an invented clock and an unrenderable body are three lines on a report a run
  already reads, instead of three things a human notices later. The detection costs no new wakeup
  and dispatches nothing.
- The wake set's two copies — the shared bullet and the audit's declaration — are pinned to name the
  same three members, so the prose cannot drift from the detector.
- A rule the platform pauses is still not a line: the check compares declarations, not enablement.
- The body lint names the existing freestyle bodies until they are closed over. That boundary is
  dated and the allowance is keyed, so hiding a line means editing the report.
- The report writes nothing, so it cannot repair what it finds; a repair is a ticket, and a ticket
  created for a repair is created by `just file` (ADR-0049).
- Reversibility: the three checks can be deleted one at a time by an ordinary spec, and the declared
  set with them. What does not reverse is the report's role: a detector that starts work would be a
  new decision, not a reread of this one.

## Alternatives rejected

- **A daily audit autopilot or a watchdog agent.** A detector with its own clock can dispatch, and a
  clock that dispatches is the improvisation this epic removes. The audit's consumer is a run that
  already exists.
- **A fourth check for "inert" — a ticket with no comment, no pull request and no run.** Silence is
  legitimate: a `backlog` ticket is meant to be silent, and a blocked one waits on a person. The
  observable causes are the three checks; age and silence are symptoms.
- **No human-seat exemption, with the human's tickets named as allowance instead.** An exemption is
  a rule a later reader can apply; an allowance entry is a key someone has to remember to add. The
  human lane's shape does not change per ticket, so the rule should not either.
- **A wakeup inventory printed without a comparison.** A list is not drift; a rule outside a
  declared set is. Without the set, every rule looks equally intended, which is the state the
  grilling found.
