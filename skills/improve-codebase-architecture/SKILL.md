---
name: improve-codebase-architecture
description: Scan a codebase for deepening opportunities, present them as a visual HTML report, then grill through whichever one you pick.
---

# Improve Codebase Architecture

Surface architectural friction and propose **deepening opportunities**: refactors that turn shallow
modules into deep ones.
The aim is testability and AI-navigability.

This command is informed by the project's domain model and built on a shared design vocabulary.
Call the Skill tool with "codebase-design" for the architecture vocabulary.
That covers **module**, **interface**, **depth**, **seam**, **adapter**, **leverage** and
**locality**.
It also covers the principles: the deletion test, "the interface is the test surface", and "one
adapter equals a hypothetical seam, two equal a real one".
Use these terms exactly in every suggestion.
Do not drift into "component," "service," "API" or "boundary."

The domain language in the target repository's `AGENTS.md` `## Vocabulary` gives names to good
seams.
Choices recorded in `AGENTS.md` or the repo's docs are decisions this command should not re-litigate.

## Process

### 1. Explore

**Scope before you scan: YAGNI.** Deepening a module pays off by making future changes easier.
Put extra weight on the parts of the codebase that have recently changed.
Decide where to look before you look.

- If the user named a direction, such as a module, subsystem or pain point, take it and skip the
  inference below.
- Otherwise, walk back a good stretch of the commit history with `git log --oneline`.
  Find the codebase's hot spots, the files and areas that keep coming up, and let those paths pull
  your attention first.
  If the changes are scattered with no clear hot spot, widen the net.

Read the target repository's `AGENTS.md`, its `## Vocabulary` and rules, first.
Then spawn a sub-agent to walk the codebase.
Do not follow rigid heuristics; explore organically and note where you experience friction:

- Where does understanding one concept require bouncing between many small modules?
- Where are modules **shallow**, with an interface nearly as complex as the implementation?
- Where have pure functions been extracted just for testability, while the real bugs hide in how
  they are called (no **locality**)?
- Where do tightly-coupled modules leak across their seams?
- Which parts of the codebase are untested, or hard to test through their current interface?

Apply the **deletion test** to anything you suspect is shallow: would deleting it concentrate
complexity, or just move it?
A "yes, concentrates" answer is the signal you want.

### 2. Present candidates as an HTML report

Write a self-contained HTML file to the OS temp directory so nothing lands in the repo.
Resolve the temp dir from `$TMPDIR`, falling back to `/tmp` or `%TEMP%` on Windows.
Write to `<tmpdir>/architecture-review-<timestamp>.html` so each run gets a fresh file.
Open it for the user with `xdg-open <path>` on Linux, `open <path>` on macOS or `start <path>` on
Windows, and tell them the absolute path.

The report uses **Tailwind via CDN** for layout and styling.
It uses **Mermaid via CDN** for diagrams where a graph, flow or sequence reliably communicates the
structure.
Mix Mermaid with hand-crafted CSS and SVG visuals.
Use Mermaid when relationships are graph-shaped, such as call graphs, dependencies and sequences.
Use hand-built divs and SVG when you want something more editorial, such as mass diagrams,
cross-sections and collapse animations.
Each candidate gets a **before and after visualization**. Be visual.

For each candidate, render a card with:

- **Files**: which files and modules are involved.
- **Problem**: why the current architecture is causing friction.
- **Solution**: a plain English description of what would change.
- **Benefits**: explained in terms of locality and leverage, and how tests would improve.
- **Before and after diagram**: side by side and custom-drawn, illustrating the shallowness and the
  deepening.
- **Recommendation strength**: one of `Strong`, `Worth exploring` or `Speculative`, rendered as a
  badge.

End the report with a **Top recommendation** section: which candidate you would tackle first and
why.

Use the target repository's `AGENTS.md` `## Vocabulary` for the domain, and the
`/codebase-design` vocabulary for the architecture.
If its vocabulary defines "Order," talk about "the Order intake module," not "the FooBarHandler," and
not "the Order service."

**Recorded-choice conflicts:** only surface a candidate that contradicts a recorded choice when the
friction is real enough to warrant revisiting that choice.
Mark it clearly in the card, for example with a warning callout:
_"contradicts the recorded choice on X, but worth reopening because…"_.
Do not list every theoretical refactor a recorded choice forbids.

See [HTML-REPORT.md](HTML-REPORT.md) for the full HTML scaffold, diagram patterns and styling
guidance.

Do not propose interfaces yet.
After the file is written, ask the user: "Which of these would you like to explore?"

### 3. Grilling loop

Once the user picks a candidate, call the Skill tool with "grilling" to walk the decision tree:
constraints, dependencies, the shape of the deepened module, what sits behind the seam and what
tests survive.

Side effects happen inline as decisions crystallize.
Call the Skill tool with "domain-modeling" to keep the domain model current as you go.

- When you name a deepened module after a concept not in the target repo's `AGENTS.md` vocabulary,
  add the term to its `## Vocabulary` section. Create the section, and `AGENTS.md` if the repo has
  none, when the term is settled.
- When you sharpen a fuzzy term during the conversation, update the target repo's `AGENTS.md` right
  there.
- When the user rejects a candidate with a load-bearing reason, offer to record it in the target
  repo's `AGENTS.md` or its established decisions record. Ask: _"Want me to record this decision so
  future architecture reviews don't re-suggest it?"_
  Offer only when a future explorer would need the reason to avoid re-suggesting the same thing.
  Skip ephemeral reasons such as "not worth it right now" and obvious ones.
- When you want to explore alternative interfaces for the deepened module, call the Skill tool with
  "codebase-design" and use its design-it-twice parallel sub-agent pattern.
