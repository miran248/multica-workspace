---
name: grilling
description: Grill the user relentlessly about a plan, decision, or idea. Use when the user wants to stress-test their thinking, or uses any 'grill' trigger phrases.
---

## Design tree and rounds

Interview the user relentlessly until you reach a shared understanding.
Map this as a **design tree**: every decision branches into the decisions that hang off it.

Work the tree in **rounds**.
The **frontier** is every decision whose prerequisites are already settled.
These are the questions you can ask now without guessing at answers you have not heard yet.
Ask the whole frontier in one round: label each question with its round number (`rN`) and question
number (`QN`), such as `r1 Q1`, and give your recommended answer.
Question numbers restart at `Q1` in each round, so the round number keeps every label unique
across rounds: the first question of round 2 is `r2 Q1`.
Then wait for the user's answers before the next round.

Format a round like so:

```
❓ **r1 Q1** - **<question title>**: <question body, might be multiple paragraphs, including multiple choices>

➡️ <your recommended answer>

---

❓ **r1 Q2** - **<question title>**: <question body, might be multiple paragraphs, including multiple choices>

➡️ <your recommended answer>
```

Word each question so "yes" accepts your recommended answer.

Each round of answers reshapes the tree.
Settled decisions push the frontier outward and unblock questions that depended on them.
Recompute the frontier and ask the next round.
A question whose answer depends on another question still open in this round belongs to a later
round, not this one.

## Finding facts

Finding facts is your job, never the user's.
When a frontier question needs a fact from the environment, dispatch a specialist such as `scout`
or `research` to find it.
Never ask the user for anything you could look up yourself.
Do not block on that work: a running exploration is an unsettled prerequisite.
Only the questions downstream of it wait for the specialist to report; ask the rest of the frontier
now.
The decisions are the user's: put each to them and wait.

## Decision ledger

Keep one **decision ledger** across rounds.
In a ticket, that ledger is the ticket body's `## Decisions` block.
Every actor bound to the `grilling` skill adds each settled decision to that same ledger in the
cleaned decision-entry form below, expanding it rather than rebuilding it, and never keeps a
separate record or uses another format.
In chat before capture, the formal reply's settled decisions use the same form.

Record each settled decision as one self-contained entry that:

- names the decision or restates the question, then gives the cleaned-up answer as a complete
  sentence that reads without the chat history;
- keeps an exact answer quote only when the wording itself is the decision, such as a name, a
  condition or a correction;
- never records a bare question-number answer such as `"q1 yes"`.

For each question, record its prerequisites, the accepted answer or the evidence that settled it,
and the remaining consequential uncertainty.
Never reopen a settled decision without cited new evidence, a changed constraint or an explicit
request to reconsider.
Recompute the frontier from the ledger instead.
When existing decisions already settle the change, skip the interview and say so.

## Completion

The session is done when the frontier is empty: every branch of the design tree visited, nothing
left silently assumed.
Do not act on it until the user confirms you have reached a shared understanding.

Grilling runs **synchronously with the person**, in chat or through the ticket's comment thread.
When the `spec` column runs it, the actor posts one numbered round, adds each new answer to the
ticket body's `## Decisions` ledger without rebuilding captured decisions, and asks the next round.

The interview ends on the ledger and creates nothing.
No ticket, spec or label is a side effect of the conversation; knowing the tracker is part of the
method.
Capturing a change from chat is the `change` skill's job, and routing a ticket belongs to the
column brief.

## Approval and related skills

A completed interview is not approval.
The decisions are settled, and the change still waits for the explicit `go` that the `spec` column's
brief requires.
When a decision changes the project's vocabulary or leaves a durable architectural choice, load
`domain-modeling` alongside this skill.
Then the target repository's `AGENTS.md`, its `## Vocabulary` and any established decisions record,
captures it in the same pass.
