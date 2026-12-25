# Design It Twice

When the user wants to explore alternative interfaces for a chosen deepening candidate, use this
parallel sub-agent pattern.
It is based on "Design It Twice" (Ousterhout): your first idea is unlikely to be the best.

It uses the vocabulary in [SKILL.md](SKILL.md): **module**, **interface**, **seam**, **adapter**,
**leverage**.

## Process

### 1. Frame the problem space

Before spawning sub-agents, write a user-facing explanation of the problem space for the chosen
candidate.
Cover the constraints any new interface would need to satisfy.
List the dependencies it would rely on, and which category they fall into; see
[DEEPENING.md](DEEPENING.md).
Add a rough illustrative code sketch to ground the constraints.
It is not a proposal, just a way to make the constraints concrete.

Show this to the user, then immediately proceed to step 2.
The user reads and thinks while the sub-agents work in parallel.

### 2. Spawn sub-agents

Spawn 3 or more sub-agents in parallel, each with a fresh context window.
Each must produce a **radically different** interface for the deepened module.

Prompt each sub-agent with a separate technical brief.
Cover file paths, coupling details, dependency category from [DEEPENING.md](DEEPENING.md) and what
sits behind the seam.
The brief is independent of the user-facing problem-space explanation in step 1.
Give each agent a different design constraint:

- Agent 1: "Minimize the interface: aim for 1 to 3 entry points max. Maximize leverage per entry
  point."
- Agent 2: "Maximize flexibility: support many use cases and extension."
- Agent 3: "Optimize for the most common caller: make the default case trivial."
- Agent 4 (if applicable): "Design around ports and adapters for cross-seam dependencies."

Include both [SKILL.md](SKILL.md) vocabulary and the target repository's `AGENTS.md`
`## Vocabulary` in the brief.
Then each agent names things consistently with the architecture language and the project's domain
language.

Each sub-agent outputs:

1. Interface: types, methods, params, plus invariants, ordering and error modes.
2. Usage example showing how callers use it.
3. What the implementation hides behind the seam.
4. Dependency strategy and adapters; see [DEEPENING.md](DEEPENING.md).
5. Trade-offs: where leverage is high and where it is thin.

### 3. Present and compare

Present designs sequentially so the user can absorb each one, then compare them in prose.
Contrast by **depth** (leverage at the interface), **locality** (where change concentrates) and
**seam placement**.

After comparing, give your own recommendation: which design you think is strongest and why.
If elements from different designs would combine well, propose a hybrid.
Be opinionated: the user wants a strong read, not a menu.
