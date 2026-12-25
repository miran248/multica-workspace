---
name: codebase-design
description: Shared vocabulary for designing deep modules. Use when the user wants to design or improve a module's interface, find deepening opportunities, decide where a seam goes, make code more testable or AI-navigable, or when another skill needs the deep-module vocabulary.
---

# Codebase Design

Design **deep modules**: a lot of behavior behind a small interface, placed at a clean seam, and
testable through that interface.
Use this language and these principles wherever code is designed or restructured.
The aim is leverage for callers, locality for maintainers and testability for everyone.

## Glossary

Use these terms exactly.
Do not substitute "component," "service," "API" or "boundary."
Consistent language is the whole point.

**Module**: anything with an interface and an implementation.
It is deliberately scale-agnostic: a function, class, package or tier-spanning slice.
_Avoid_: unit, component, service.

**Interface**: everything a caller must know to use the module correctly.
That includes the type signature, invariants, ordering constraints, error modes, required
configuration and performance characteristics.
_Avoid_: API, signature, because they refer only to the type-level surface.

**Implementation**: what is inside a module, its body of code.
It is distinct from **Adapter**: a thing can be a small adapter with a large implementation (a
Postgres repo) or a large adapter with a small implementation (an in-memory fake).
Reach for "adapter" when the seam is the topic; use "implementation" otherwise.

**Depth**: leverage at the interface.
It is the amount of behavior a caller or test can exercise per unit of interface they must learn.
A module is **deep** when a large amount of behavior sits behind a small interface.
It is **shallow** when the interface is nearly as complex as the implementation.

**Seam** _(Michael Feathers)_: a place where you can alter behavior without editing in that place.
It is the location where a module's interface lives.
Where to put the seam is its own design decision, distinct from what goes behind it.
_Avoid_: boundary, which is overloaded with DDD's bounded context.

**Adapter**: a concrete thing that satisfies an interface at a seam.
It describes the slot it fills, not the substance inside.

**Leverage**: what callers get from depth.
It is more capability per unit of interface they learn.
One implementation pays back across N call sites and M tests.

**Locality**: what maintainers get from depth.
Change, bugs, knowledge and verification concentrate in one place rather than spreading across
callers.
Fix once, fixed everywhere.

## Deep vs shallow

**Deep module** means a small interface plus lots of implementation:

```
┌─────────────────────┐
│   Small Interface   │  ← Few methods, simple params
├─────────────────────┤
│                     │
│  Deep Implementation│  ← Complex logic hidden
│                     │
└─────────────────────┘
```

**Shallow module** means a large interface plus little implementation; avoid it:

```
┌─────────────────────────────────┐
│       Large Interface           │  ← Many methods, complex params
├─────────────────────────────────┤
│  Thin Implementation            │  ← Just passes through
└─────────────────────────────────┘
```

When designing an interface, ask:

- Can I reduce the number of methods?
- Can I simplify the parameters?
- Can I hide more complexity inside?

## Principles

- **Depth is a property of the interface, not the implementation.** A deep module can be composed
  internally of small, mockable, swappable parts; they just are not part of the interface. A module
  can have **internal seams** that are private to its implementation and used by its own tests. It
  also has an **external seam** at its interface.
- **The deletion test.** Imagine deleting the module. If complexity vanishes, it was a pass-through.
  If complexity reappears across N callers, it was earning its keep.
- **The interface is the test surface.** Callers and tests cross the same seam. If you want to test
  past the interface, the module is probably the wrong shape.
- **One adapter means a hypothetical seam. Two adapters means a real one.** Do not introduce a seam
  unless something actually varies across it.

## Designing for testability

Good interfaces make testing natural:

1. **Accept dependencies, don't create them.**

   ```typescript
   // Testable
   function processOrder(order, paymentGateway) {}

   // Hard to test
   function processOrder(order) {
     const gateway = new StripeGateway();
   }
   ```

2. **Return results, don't produce side effects.**

   ```typescript
   // Testable
   function calculateDiscount(cart): Discount {}

   // Hard to test
   function applyDiscount(cart): void {
     cart.total -= discount;
   }
   ```

3. **Keep the surface area small.** Fewer methods need fewer tests. Fewer params mean simpler test
   setup.

## Relationships

- A **Module** has exactly one **Interface**, the surface it presents to callers and tests.
- **Depth** is a property of a **Module**, measured against its **Interface**.
- A **Seam** is where a **Module**'s **Interface** lives.
- An **Adapter** sits at a **Seam** and satisfies the **Interface**.
- **Depth** produces **Leverage** for callers and **Locality** for maintainers.

## Rejected framings

- **Depth as ratio of implementation lines to interface lines** (Ousterhout) rewards padding the
  implementation. We use depth as leverage instead.
- **"Interface" as the TypeScript `interface` keyword or a class's public methods** is too narrow.
  Here, interface includes every fact a caller must know.
- **"Boundary"** is overloaded with DDD's bounded context. Say **seam** or **interface**.

## Going deeper

- To deepen a cluster given its dependencies, see [DEEPENING.md](DEEPENING.md): dependency
  categories, seam discipline and replace-don't-layer testing.
- To explore alternative interfaces, see [DESIGN-IT-TWICE.md](DESIGN-IT-TWICE.md): spin up parallel
  sub-agents to design the interface several radically different ways, then compare on depth,
  locality and seam placement.
