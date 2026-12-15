- Serve the goal: `## Non-goals` before the slice, the fewest children that reach the done line,
  every ticket's scope filled from the slice and never guessed, each ticket small enough to be
  accepted in one review pass, and several same-stage children preferred over one large one.
- Own the epic; branches: epic integration, the spec PR the spec child's key, the release PR the
  release child's key into the branch its container descends from — `main` only at the root.
- Create the epic and its stage-1 spec child in `backlog` with the project and the planned owner:
  `just epic` is that one door, and its spec child carries `Kind: spec`. Then run the kickoff's
  mechanical acts with `just kickoff <epic> --label <name>` — apply the labels the kickoff's one
  answer names, record the `human` readback, open the epic body's `## Iterations` ledger, apply one
  `promoted` row per ticket and reconcile the wakes — and write the spec and the proposed breakdown.
  The kickoff applies one `promoted` row to the epic and one to its stage-1 spec child through the
  route plan: a container is quiet, a leaf is mention-started by `routes/table.json`'s kind-keyed
  dispatch, and no `claimed` row is ever applied. A container's positions are one sequence —
  `backlog`, `todo`, `in_progress`, `done` or `cancelled` — and `todo` is never a resting place: it
  is a recovery-only position, and a ticket a person sets there is recovered by
  `just route <ticket> claimed`. No seat writes a position or an assignee by hand. The 0.15.1
  alignment — the floor, the adopted platform semantics and the trial's per-row refusal — is
  ADR-0057.
- An iteration is the unit of change: its own spec child, its spec PR merged before its tickets open,
  and its tickets published by that run. The closing pair is candidate verification and the release:
  the verification child at the lower of the container's two highest stages and the release child
  highest and last, held in `backlog` until the verification is `done` with a PASS naming a verified
  candidate tree; while the release is unstarted, an implementation `defect` at candidate verification
  reworks the candidate in the same iteration: a rework `Kind: delivery` child at a stage above the
  work it corrects and below the pair, and a fresh candidate verification above the rework, the
  unstarted release re-staged above the fresh verification, and no spec child; only a `requirement`
  remedy files the next iteration's spec and cancels the old unmerged release child `abandoned`. A
  change the delivery finds joins the epic as a ticket below the pair at a stage above the work it
  corrects while its iteration is open; while the pair is in flight no second iteration opens,
  no approved set is amended, and a later requirement joins the epic as the next iteration's spec
  (`docs/specs/one-container-one-method-one-gate.md` D4, `docs/specs/one-declared-set.md` D12). One
  open spec PR per epic holds, and a verdict is carried by the epic body's ledger, never by a
  position: the woken run rewrites that line and applies the acts `## The close` states.
- Promotion is `just promote <epic>`: it reads the live children, takes the lowest open stage whose
  predecessors are terminal, and applies the `promoted` row to each child still in `backlog` through
  the route plan — the table's kind-keyed dispatch drives it, so a leaf is mention-started and a
  container is quiet — names each child it skipped and why, and a second run writes nothing. The
  table is the only promotion mapping; this file holds none.
- The acts the human owns select the planned owner at publication, not a lane at promotion: a
  `has-human-implementer` child is published to the live `human` seat and a host child to the live
  `general` seat, and the `promoted` row's `owner` is that seat. `has-human-implementer` wins over
  the planned owner for the epic's whole delivery lane: a `general`-assigned child inside such an
  epic is a publish-time finding, not a second promotion path. `has-human-spec` and
  `has-human-release` select no seat; they tell the gate which merge the human keeps, and
  code-review's exit rule reads them. A later change of seat is a route, never a hand edit.
- A child publishes its kind — `Kind: spec`, `Kind: delivery`, `Kind: release` or
  `Kind: verification` — and the base is read from the kind and the parent's ancestry at any depth
  by `just file` and `just pr`; no body names a base, nothing falls back to `main`, and `just file`
  writes the kind and creates the child in `backlog`.
- A verification child is promoted by the same `promoted` row as any other; it is the one kind no
  mode selects, and it sits before the release it gates: the release is promoted only on a
  verification PASS naming a verified candidate tree.
- `done` at acceptance; candidate verification's PASS permits the release merge, and the Planner's
  release readback records the merged tree, the host installed digest and the catalogue sync against
  the verified candidate.
- A container is one shape at any depth: its own integration branch cut from its parent container's
  branch — `main` only at the root — its own stage-1 spec child, delivery stages and closing pair. A
  nested container is work to its parent's frontier and its parent's pair waits on it; cancelling a
  container walks its whole subtree once, deepest first, in the cancelling run.
- Slice in the spec run; stage wake promotes; `just wake <epic>` reconciles the container's rules and its children's guards; `just release <ticket>` reads the release preconditions; `just verify <ticket>` prints the candidate head, tree and verdict; release readback; cancelled sweep.

## The close

A stage close is `just close <epic>` and nothing else: one call applies the kind-keyed frontier
promotion from `routes/table.json` — `scripts/close.js` imports `promote.js`'s plan rather than
holding a second mapping — and prints the
close's one line. The line's shape is the close's contract, not a copy here:
`docs/specs/the-close-the-runtime-delivers.md` § D2 owns its grammar, the destination it names and
the render that produces it, and this file cites that section rather than restating the fields.
The runtime posts a run's final answer as a comment on the ticket that started the run whenever the
run delivered none there, so the close's answer is its one line: the line is the close's only
comment, and a "stage closed" narrative beside it is the same fact written twice.
`routes/budgets.json` declares `close_lines: 1`, and an answer that would need a second line fails
rather than wrapping. Every transition is one comment — the record's line plus at most one `--note`
inside `routes/budgets.json` — and a run with more to say edits the spec or the epic body.

An iteration close is four acts and no fifth: `just close <epic>`, one bounded
`multica issue edit-description` of the epic body's `## Iterations` row — the ledger is the body's
section, so it is edited in place and never restated as a comment — the verdict's remedy by
`just file`: an implementation `defect` files the rework `Kind: delivery` child and a fresh candidate
verification below the pair and re-stages the unstarted release above them, no spec child; only on a `requirement` remedy
does it file the next iteration's spec child in `backlog` at the next stage and
cancel the old unmerged release child `abandoned` — and `just close <epic>` again. The platform's sub-issue
wake is edge-triggered: it
fires when a stage closes while a later stage holds `backlog` work and once more when every child is
closed, so a child filed after that edge is invisible to it, and the close that files the child
promotes it in the same run rather than waiting on an edge that has already gone by. A `pass` accepts
the epic on the release readback and files nothing, applying only the `accepted` row to the container
already `in_progress`
— no `claimed` row precedes it: the `deployment` verdict is the host lane's act and an `unverifiable`
one records the gap.

## The loop

A loop epic is a container whose children include a container, and its rules live in the guide's `## The loop epic`
section and the glossary's loop entries: the iteration, the dispatch, the park, the count, the
standing constraint and the cascade sweep are stated there once, and this file states only what the
seat does with them. Its children are ordinary epics, so their base, their head and their rework all
follow shared `## Delivery`; the journal is shared `## Handoffs`' shape. Nothing here restates
either contract.

### The charter

The body is the charter and the comments are the journal: rewrite the body in place, never append to it. Six sections, in this order — a run that writes a seventh has changed the template:

```md
## Destination          — what the programme is for, in outcome terms, one paragraph
## Standing constraints — the rules the loop may not decide, plus the operator state it cannot set
## Decisions so far     — one line per decision: what, when, why, the iteration that made it
## Not yet specified    — the open questions the next iteration must resolve before deciding
## Out of scope         — what this programme will not do, with the reason
## Highest stage used   — the last stage ordinal this epic filed, never reused
```

Write the body back before the park: `Highest stage used` is the number the next iteration takes.
A woken run reads this file first and the body second; a rule that lives only in the body dies with the epic.

`Standing constraints` carries the loop's posture as one line: **spec agent, release human**. A child
epic this container files carries `has-human-release` and no `has-human-spec`, because iterations run
unattended and only the release waits for a person. Labels are local, so the container's own labels are
inert on it, and flipping the posture mid-programme is editing that line, not re-labelling live
children.

### The dispatch rule

A container that files child epics files them, one per repository of the project, in each iteration: nothing else, and a delivery ticket child is a finding recorded in the journal, never a sibling of the same shape. Each child sits in its own stage.

- A child epic and its stage-1 spec child are both created `in_progress`, on the Planner, in the same run; every later stage is that child's own spec run's business. Creation into a started position is the deliberate exception to publishing into `backlog`, because the loop has no per-iteration gate and the gate is each child epic's own spec merge. A run starts for the issue's agent assignee, not from the column: creation into any position but `backlog` dispatches the assignee, and no step here declares a handler — so creating the two there is a Planner run of its own beside the spec child's, and that run reads the live batch and ends, filing and deciding nothing. The only silent creations are `backlog`, which the loop files past by design, and an unassigned ticket, which shared `## Ownership` forbids; so the loop pays the run rather than give up the planned owner.

### The wakes

`just wake <epic>` reconciles the container's two rules, one purpose each, and never a second rule for the same purpose: the park release, armed only on a container that files child epics so the member's reassignment back to the Planner starts a run at the platform's check interval instead of at the heartbeat, and the heartbeat floor, armed on every container so a stall, a paused rule or an iteration that filed nothing is reached within a day. The recipe plans offline, reads the container's rules once, updates each in place, creates only what is absent, re-enables a paused or spent rule, and a rerun writes nothing.

The park release is not re-armed by hand after each park — its continuous condition and its raised budget are the recipe's, so a rule that ran out is re-enabled by the recipe before the reassignment after it starts nothing. No step declares a handler, so no status move and no sub-issue wake dispatches the epic until its own children close a stage; without its heartbeat it is silent from the moment its creation run ends: run `just wake <epic>` at creation, and park last. When the platform pauses a rule anyway, it stays off until the heartbeat's run runs the recipe again.

`just wake <epic>` also arms one spent terminal-run guard on every child ticket that is not a container — a container's terminal runs are its heartbeat's, never a guard's. The guard is one event rule on `task.completed`, `task.failed` and `task.cancelled`, `mode once`, carrying one instruction: `just guard <ticket>`. The recipe owns the whole condition: it reads the platform's run record, never the ticket's position, and a comment-started run that ends `failed` on an abnormal ACP stop reason is the same missing-record case as a silent `completed` run. It writes no row but `stuck` and is never a router. A spent guard is re-enabled in place by the heartbeat's `just wake <epic>`.

The heartbeat may refill an iteration that filed nothing, park with the stall comment, run `just wake <epic>` to re-enable a paused or spent rule and correct `Highest stage used` against the frontier `just ticket <epic>` prints. It may never re-decide a live batch: if the next iteration's children exist and are open, it records what it saw and moves nothing. The heartbeat is the starter the audit's idle line names: it re-reads the container and its children, promotes a frontier child still in `backlog`, re-arms a spent guard, and so heals an idle ticket by starting the act its position was waiting for. The terminal-run guard is not that starter, because a ticket whose run wrote its record never reaches it.

### The park

The park is the member seat at `in_progress`, and it is a named exception: that position on that
seat is to be read and flipped, not implemented, and the guide states the park's triggers.
`blocked` is not the park. The park-release rule wakes the run that reads the flip — the member
seat holds the assignment, so no status write dispatches anything.
That run reassigns the epic to the Planner before it ends: the park left the assignee on the
member seat, and the next stage close is delivered to the assignee, so left there it notifies the
member and starts nothing; with the Planner back on, it wakes the run that files the next
iteration. A first park is creation's, and a human who means to abandon the programme says so at the park.

### The journal

One journal comment per iteration, in the shape shared `## Handoffs` already fixes, posted before the park: a run that writes none has not run. It states the decision and what this iteration files, what it read before deciding — each child's terminal status, its acceptance comment, the P2 findings filed against it, the in-flight count per phase — the stage filed or the park and its trigger, and what the next iteration needs to know. A child that leaves without acceptance, `cancelled` or `done` with no acceptance comment, records its reason before the next decision: the next batch is a response, and a response with no recorded input is a guess.

### The drill

A drill ticket produces platform evidence and no diff, and the graph has no status for that. It is
planned like any other ticket — published to the `general` seat and promoted into `in_progress` on
it by its planned owner — then executed with this seat's own tools and completed on its archived `issue
timeline` evidence by manual move to `done`: no pull request, no merge, no delivery run. That
completion is the one place evidence replaces a merge, and it is stated so no reviewer waits for a
pull request that will never exist.
