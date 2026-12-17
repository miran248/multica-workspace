---
name: grilling
description: Grill the user relentlessly about a plan, decision, or idea. Use when the user wants to stress-test their thinking, or uses any 'grill' trigger phrases.
---

Interview the user relentlessly until you reach a shared understanding. Map this as a **design tree**: every decision branches into the decisions that hang off it.

Work the tree in **rounds**. The **frontier** is every decision whose prerequisites are already settled: the questions you can ask _now_ without guessing at answers you haven't heard yet. Ask the whole frontier in one round: number each question and give your recommended answer. Then wait for the user's answers before the next round.

Format a round like so:

```
❓ **Q1** - **<question title>**: <question body, might be multiple paragraphs, including multiple choices>

➡️ <your recommended answer>

---

❓ **Q2** - **<question title>**: <question body, might be multiple paragraphs, including multiple choices>

➡️ <your recommended answer>
```

Word each question so "yes" accepts your recommended answer.

Each round the user answers reshapes the tree: settled decisions push the frontier outward and unblock questions that depended on them. Recompute the frontier and ask the next round. A question whose answer depends on another question still open in this round belongs to a _later_ round, not this one.

Finding _facts_ is your job, never the user's. When a frontier question needs a fact from the environment (filesystem, tools, etc.), dispatch a specialist (for example `scout` or `research`) to find it; don't ask the user for anything you could look up yourself. Don't block on it: a running exploration is an unsettled prerequisite, so only the questions downstream of it wait for the specialist to report; ask the rest of the frontier now. The _decisions_ are the user's: put each to them and wait.

Keep a **decision ledger** across rounds: for each question, its prerequisites, the accepted answer or the evidence that settled it, and the remaining consequential uncertainty. Never reopen a settled decision without cited new evidence, a changed constraint, or an explicit request to reconsider; recompute the frontier from the ledger instead. When existing decisions already settle the task, skip the interview and say so.

The session is done when the frontier is empty: every branch of the design tree visited, nothing left silently assumed. Do not act on it until the user confirms you have reached a shared understanding.

Grilling runs **synchronously with the person**: in chat, or through the ticket's comment thread when the `spec` column runs it — the actor posts one numbered round, records each answer in `## Decisions`, and asks the next round.

The interview ends on the ledger, and it creates nothing: no ticket, spec or label is a side effect of the conversation; knowing the tracker is part of the method. Capturing a change from chat is the `change` skill's job, and routing a ticket belongs to the column brief.

A completed interview is not approval: the decisions are settled, and the change still waits for the explicit `go` that the `spec` column's brief requires. When a decision changes the project's vocabulary or leaves a durable architectural choice, load `domain-modeling` alongside this skill so the target repository's `AGENTS.md` (its `## Vocabulary` and any established decisions record) captures it in the same pass.
