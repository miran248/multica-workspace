# 0037 — The operator read is recorded on the epic that owns the repository

- Status: Accepted, 2026-12-05 (approved in the MIR-458 spec merge)
- Supersedes: nothing

## Context

The apply guide states the operator state a Factory repository owes — four prerequisites, the CI
trigger shape, the deploy chain's two preconditions — and says plainly that the catalog cannot set
any of it and verifies none of it. What the guide did not have was a place for what a read found.
The one read that mattered lived in an epic's journal, and nothing stated the shape of a read or
where a read belongs, so the next operator and the next iteration had to re-derive both the
expected state and the last observed one. A repository that carried three of the four
prerequisites looked, from the guide alone, exactly like one that carried all four.

Two standing decisions bound where the read can go. This repository is anonymous by contract and a
test enforces it: no consumer workspace name, no live id, no absolute path. ADR-0021 decides the
adjacent question: an approved document records the rule, the named exceptions and the expected
snapshot, never live state, because a live value in a document approved once and executed later is
stale before it is executed. A dated row naming a repository, a project binding and a reader is
live state of the most perishable kind, so it can live in neither the guide nor a spec.

## Decision

A read of a repository's operator state is recorded as a **dated record on the epic that owns that
repository** — one record per read, in one shape: when, which repository, the four facts with the
values found, who applied the requirement and with which confirming read when it is present, the
project binding, and who read it.

- Records are **appended and never edited**. A later read is a new record, so the earlier one stays
  as evidence of what was true on its date, and the delta an acceptance cites is never erased.
- The **newest record is the baseline**. The expected state comes from the guide's tables, the last
  observed state from the newest record, and nothing is re-derived from a live query before the
  comparison.
- The record's home is **per repository**: a read of a repository is recorded on that repository's
  epic, so two slices about two repositories never edit one register.
- The **shape and the rules live in `docs/apply.md`**, beside the prerequisites, and the guide
  carries no live value: no repository name, no id, no date. The shape is a rule; the record is
  live state.
- A read that finds a prerequisite absent is an **operator delta**: the setting is named, the lane
  is `host: human`, and it is reported with the record. It is never a park, never a hold on a green
  merge, and never a write from a run. A later applied read is a new record, not a correction.
- The epic's **close-time readback** is a record in the same shape, so the next comparison has a
  baseline; whether the requirement was applied or reported as a delta, the epic is accepted on
  that record, and an applied one names who set it with the read that confirmed it.
- The record's **applier field is not decoration**: the acceptance requires the step recorded with
  the setting named, its lane and who applied it with the confirming read, and a shape that carried
  only *absent* or *present* would leave that clause without a carrier once the slice freezes.
- The catalog still **asserts and verifies nothing**: no script reads a repository setting, no
  sync step checks one, and no test double simulates branch protection.

## Consequences

- An operator finds the step and the read's shape in one file, and the record of a given repository
  in one place with its evidence and its acceptance.
- An unapplied prerequisite stops being invisible and stops being a reason to park: it is a
  recorded delta with a lane and a date, and the epic that read it is accepted on that record.
- The catalog stays anonymous and stays free of live state, so no adoption of it inherits another
  workspace's repository names, ids or history.
- Appending makes the comparison the only operation, so a register has no reconciliation write
  against a live-value line and no merge surface between slices.
- Two carriers of one requirement — branch protection and a branch ruleset — must be read as
  either, because a ruleset-governed branch answers 404 on the protection endpoint; a record names
  which carrier answered, and no reader mistakes that 404 for absence.
- A read taken after a slice has frozen needs no commit and breaks no freeze: the record is a
  comment on the ticket, so the freeze on the catalog (ADR-0019) still holds.
- A repository that is fully compliant and one that is not are distinguishable from the tracker
  alone, without the catalog gaining a verifier it cannot honestly run.
