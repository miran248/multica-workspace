# 0057 — The alignment with Multica 0.15.1

- Status: Accepted, 2026-12-14 (approved by the merge of
  [the alignment spec](../specs/platform-alignment-0-15-1.md) into `MIR-766`; delivered by MIR-775)
- Supersedes: nothing. Amends [0018](0018-the-pr-names-and-proves-its-ticket.md) by a dated section.
- Refines: the floor's carriers under [0043](0043-the-platform-floor-is-a-configuration-constant.md);
  the route table's ownership under [0048](0048-one-table-owns-every-transition.md); the record's
  write order under [0006](0006-comment-first-merge-last.md).

## Context

Multica 0.15.1 released on 2026-12-14 and moved several behaviours the Factory had worked around or
not yet tested: queued runs follow the issue's status and assignee, a workflow handoff coalesces its
run and a handoff racing a claim runs the entered step once (#12688, #12707), promotion out of
`backlog` reuses a waiting run (#12649), a comment that triggers no agent is reported as
`no_agent_route` (#12671), an abnormal ACP stop reason fails a run instead of reporting `completed`
(#12603), workflow steps can route by their instructions with `{{status:<key>}}` references
(#12670), and `multica project create --workflow` binds the workflow at creation (#12547). The
sandbox image still pins 0.14.3 ([MIR-768](https://multica.ai/miran248/issues/MIR-768)); the live
drills therefore ran on the host's 0.15.1 CLI.

The spec carried two open questions — whether platform step routing can replace any
`routes/table.json` row, and whether the pre-MIR-573 near-twenty-status graph (17 status keys over
19 steps, 14 custom) buys anything under 0.15.1 — and required the answer to rest on live evidence
rather than on the release notes. Two drills collected it on throwaway objects: the throwaway
handler workflow with a real agent handler, `route_by_instructions` and `{{status:<key>}}`
references (MIR-771), and the walk of the live Factory's rows, coalescing, stops and wakes (MIR-772).
This record states the alignment once; the carriers cite it and restate none of it.

## Decision

### The floor is 0.15.1

`templates/default.json`'s `platform.floor` is 0.15.1 and every prose carrier names it, moved in one
pull request by MIR-773 under [ADR-0043](0043-the-platform-floor-is-a-configuration-constant.md)'s
carrier rule; the resolver still derives the refusal from the declaration. Accepted records that
name 0.14.3 as the floor on their date stay as written. A workspace whose CLI or bound runtime reads
below 0.15.1 refuses before any plan or write until it is upgraded.

### The platform's 0.15.1 semantics, as the live walk read them

- **Queued runs.** A status or assign write with a waiting queued run returned `reason_code:
  coalesced` and printed `No new run started: a pending run on this issue already covers it.`; the
  waiting run was reused. A bare status write with no waiting run created a `direct` queued run, and
  a bare status write while a run was `running` created a second `direct` queued run — a running run
  does not cover a position write. A workflow handoff into a same-agent step while queued coalesced
  with the pending run; a handoff to a different agent, and a comment mention while a queued or
  running run existed, queued separate runs and did not coalesce. Backlog promotion with a waiting
  comment run created a second comment run and did not reuse it.
- **The rows re-proved live.** One throwaway ticket walked `promoted` → `claimed` → `delivered` →
  `pass` → `pass-nopr` through `just promote`/`just route`: `promoted` started one queued comment
  run, `claimed` started no new run, `delivered` started exactly one reviewer comment run, `pass`
  wrote the member mention and started no run, and `pass-nopr` wrote the record, the bare unassign
  and the bare position and started no run.
- **`no_agent_route`.** A comment that triggers no agent reports `no_agent_route: true` and the
  stderr line `This comment triggered no agent through mentions or squad routing. If a handoff was
  intended, check the link and any existing wakeup.` — observed for a no-mention comment, a member
  mention and a `none` row's record. No row, position, assignee or run changed. It is a diagnostic,
  never a route: a member mention and a `none` row's record start nothing by design, so it writes no
  row, raises no hold, is not read as a missing run and changes no position. The terminal-run guard's
  scope is unchanged, because a `no_agent_route` comment means no run exists to have ended. The rule
  is stated once in the shared contract.
- **Abnormal stop reasons.** A run failed on an abnormal ACP stop reason (`failed`, `error: pi RPC
  exited before agent_settled`, `failure_reason: agent_error.unknown`, a platform failure comment
  and `task_failed`) and a silent `completed` run that wrote no record are one missing-record case:
  `just audit` and the guard's missing-row read classify both, and the guard plans `stuck` with
  `needs-info` for both from the platform's run record, never from the ticket's position. The guard's
  note names the run and its stop reason, within the note's budget; both cases are fixtured by the
  iteration's code child. No event, row or wake purpose is added for a failed run; the rule is
  stated once in the Planner's contract.
- **Wake shapes.** The heartbeat floor, the park release and the terminal-run guard were created,
  re-read, updated in place and no-op reconciled on 0.15.1 with the declared shapes; the reviewer's
  conflicts watch (`condition: {type: pull_request, event: conflicts}`, continuous, `max_fires: 20`)
  was created, updated and re-read; a missing `--instruction` is refused (`instruction must contain
  1–12000 bytes`); a second rule for one purpose is refused before any write. No shape or required
  field changed, so `templates/declared.json` stays the one wake declaration unchanged, and `just
  wake`'s create/update/no-op path and `just audit`'s declared-set read keep agreeing.
- **Project binding.** `multica project create --workflow Factory` binds the workflow at creation,
  and `multica project workflow set` still works from a seat credential on 0.15.1 (dry-run and an
  actual switch, no 403). A new project is created with `--workflow Factory`; `just sync` still
  reconciles an existing project's binding, because an existing project has no create call to carry
  it. No recipe is created for the operator act.
- **Observability reads.** The run transcripts, full activity history, wakeup scan, CLI resolve-skip
  and batch/claim changes were checked against the Factory's own reads: none answers a fact `just
  ticket`, `just audit` or `just measure` already reads better, so none is adopted and no second
  read path, cache or comparison is added. Each call keeps its one method.
- **The container close on a branch merge.** The 0.15.1 walk re-measured the close MIR-649
  recorded and still saw the platform move a container `done` on a pull request merging into its
  integration branch, plain body and closing-keyword body alike; the finding is recorded on the
  epic, the pinned workaround stays, and [ADR-0018](0018-the-pr-names-and-proves-its-ticket.md)'s
  dated amendment carries the reading.

### Workarounds deleted or retained, each with its refused alternative

| step in `route.js` / `promote.js` | reading | decision |
| --- | --- | --- |
| `--no-start` on the position and assign writes, record last on a `mention` row | a bare position write while a run was running queued a second run; a comment mention beside a queued run queued another | retained |
| `claimed`'s suppressed writes | `claimed` produced no new run while the `promoted` record's queued run waited | retained |
| bare `--unassign` on a `none` row | `issue assign --unassign --no-start` is still refused: `--no-start cannot be used with --unassign`, and bare `--unassign` starts nothing | retained |
| revision re-read before the first write | a board-race guard, not a platform workaround | retained |
| same-seat assign suppression | a bare same-seat assign is a no-op on 0.15.1 | deleted — the one redundant step observed |
| `just promote`'s write path | backlog promotion with a waiting comment run created a second comment run and did not reuse it | retained |

*Refused:* dropping `--no-start` or the write order — on any `mention` row, and on `claimed`,
whose queued run is already live — because "the platform coalesces now". The drill showed a bare
write while a run is running starts a second queued run, and a comment mention does not coalesce
with a queued or running run; only a same-seat status write coalesced.
*Refused:* keeping every suppression untouched. A step the platform's own no-op already covers is
the second mechanism [ADR-0010](0010-a-rule-has-one-carrier-or-one-reader.md) forbids, so the
same-seat assign suppression is deleted by this iteration's code child.
*Refused:* removing the promotion's writes on #12649's release note. The drill did not observe a
waiting run reused on that path, so nothing there is deleted on a paper fact.
*Refused:* passing `--no-start` to a `none` row's unassign or relying on the flag pair. The CLI
still refuses `--unassign --no-start` before any write, and bare `--unassign` starts nothing.
*Refused:* dropping the revision re-read as a platform workaround. It is a board-race guard, not
a platform workaround, and it stays.

### Step routing: no row of `routes/table.json` moves

The trial answered the platform capability first. `route_by_instructions` works for choosing a
target status from rendered `` `key` (Status Name) `` references — a real agent handler moved its
throwaway issue to the referenced status — and on 0.15.1 a real agent handler step persists its
`instructions`, shows `route_by_instructions: true` and renders them in the handler's run prompt. On
0.14.3 the platform discarded `instructions` on a `handler: none` step; the Factory's own steps stay
`handler: none` with no `instructions`, so nothing there changes. The rendered brief contains the
status map and the step text, and it names statuses, not the Factory's twelve events.

A row could move only if all three conditions hold on a live trial: **C1** a step can be keyed on the
Factory's event vocabulary rather than a status entry alone, and the rendered brief distinguishes
the events without a second table; **C2** the row's resolved role survives without a second carrier
(`owner`, `author`, `previous`, `human`, `none`); **C3** the one record stays the transition's whole
write and its one mention starts exactly one intended run, with no duplicate or lost starter. If all
three hold for a row, the move is the next iteration's spec with its design; nothing moves here.

The per-row refusal, from the trial:

| row `(from, event) → (to, role)` | expressible | failing conditions |
| --- | --- | --- |
| backlog `promoted` → todo / owner / mention | no | C1 (status-keyed brief, no event), C2 (fixed handler, not ticket owner), C3 (no record or one-mention starter) |
| todo `claimed` → in_progress / owner / none | no | C1, C2 (owner not resolvable by handler), C3 (no record) |
| in_progress `delivered` → in_review / reviewer / mention | no | C1 (`in_review` also entered by pass/fail/changes/merge), C3 (handler assignment is not the record mention) |
| in_review `pass` → in_review / human / mention | no | C1 (`in_review` carries five events; self-transition has no event distinction), C2 (fixed member handler only), C3 |
| in_review `pass-nopr` → done / none / none | no | C1 (`done` shared by `pass-nopr`/`merged`/`accepted`), C3 |
| in_review `merged` → done / none / none | no | C1, C3 |
| in_review `fail` → in_progress / author / mention | no | C1 (`fail` vs `changes` same source and destination), C2 (author reads the `delivered` record's `from`), C3 |
| in_review `changes` → in_progress / author / mention | no | C1, C2, C3 |
| todo/in_progress/in_review `stuck` → blocked / planner / mention + property set | no | C1 (three source statuses, no event in the brief), C3 (no property set or record write) |
| blocked `cleared` → previous / previous / mention + property clear | no | C1, C2 (`previous` target and role read the `stuck` record's `from`), C3 |
| in_progress `accepted` → done / none / none | no | C1, C3 |
| backlog/todo/in_progress/in_review/blocked `abandoned` → cancelled / none / none | no | C1, C3 |

**What the trial showed positively:** a handler step with `route_by_instructions` can choose a target
status from rendered status references and move the ticket; instructions persist and render; a
same-agent handoff coalesces a queued run, while a comment mention and a different-agent handoff
queue separate runs. **What it did not:** receive the causing event, derive `owner`/`author`/
`previous`, write the Factory record or set or clear `hold-reason`. All twelve rows fail C1; the
rows that resolve a record-derived role or `none` fail C2; all fail C3. No row moves.

*Refused:* adding step handlers, `route_by_instructions` or `{{status:<key>}}` references to the
Factory workflow on the strength of the release notes — a second routing carrier before any
measurement, the drift class MIR-636 retired.
*Refused:* adopting `route_by_instructions` for one "obvious" row (promotion or the gate) while
keeping the table for the rest. A hybrid has two readers for one transition.

### The near-twenty-status option is refused

The seven built-in positions (`backlog`, `todo`, `in_progress`, `in_review`, `blocked`, `done`,
`cancelled`) and the assignee remain the one shape. Before MIR-573 the graph carried 17 status keys
over 19 steps, 14 of them custom, each naming a lane in the status; MIR-573 retired that graph
because a status cannot branch on a label and the conditional routes already had a run that reads
the ticket. On 0.15.1 a step handler binds a status to a fixed agent or squad handler, and
`route_by_instructions` reads `{{status:<key>}}` references — both status-keyed; neither branches on
the twelve events nor derives the table's roles. Restoring those statuses would add statuses,
handlers and status references without replacing one row, becoming a second routing vocabulary.

The condition that reopens it is named: **a trial showing a status-keyed step handler can replace at
least one row's dispatch without a second routing carrier.** No status is added in this iteration,
and no approved set is amended.

*Refused:* restoring the 17-key graph because it "names a lane in the status". The assignee and the
route table's role already say whose turn it is; the extra statuses duplicate that and add a second
place for a handler to disagree.

## Consequences

- `routes/table.json` remains the one route vocabulary, the record's one mention its starter on
  every `mention` row, and the seven positions plus the assignee its one shape; no step handler,
  `route_by_instructions` reference or custom status is a second carrier.
- The guide, the glossary, the shared contract, the role briefs and the skills cite this record and
  the route table and state none of its rules twice; each adopted rule lives once where its reader
  is: `no_agent_route` in shared `## Handoffs`, the abnormal-stop classification in the Planner's
  contract, the observability reading in the guide, `multica project create --workflow` in the apply
  guide, and the container-close reading in ADR-0018's dated amendment.
- The code child deletes the same-seat assign suppression, names the stop reason in the guard's
  `stuck` note, and fixtures a `failed` abnormal-stop run and a silent `completed` run; every other
  suppression, the write order and the revision re-read stay, and the promotion's writes stay.
- The new platform reads are not adopted, so `just ticket`, `just audit` and `just measure` keep
  their one method each and no second read exists to compare.
- Reversibility: the floor is one constant and its carriers; the routing decision reopens by the
  condition stated above through the next iteration's spec; the wake declaration and templates are
  unchanged data; the alignment is additive except for the one deleted suppression.
