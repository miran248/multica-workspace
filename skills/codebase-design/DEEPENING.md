# Deepening

How to deepen a cluster of shallow modules safely, given its dependencies.
This assumes the vocabulary in [SKILL.md](SKILL.md): **module**, **interface**, **seam**,
**adapter**.

## Dependency categories

When assessing a candidate for deepening, classify its dependencies.
The category determines how the deepened module is tested across its seam.

### 1. In-process

Pure computation, in-memory state and no I/O.
These are always deepenable: merge the modules and test through the new interface directly.
No adapter is needed.

### 2. Local-substitutable

These dependencies have local test stand-ins, such as PGLite for Postgres or an in-memory
filesystem.
They are deepenable if the stand-in exists.
Test the deepened module with the stand-in running in the test suite.
The seam is internal; the module's external interface has no port.

### 3. Remote but owned (Ports and Adapters)

These are your own services across a network boundary, such as microservices or internal APIs.
Define a **port** (interface) at the seam.
The deep module owns the logic, and the transport is injected as an **adapter**.
Tests use an in-memory adapter.
Production uses an HTTP, gRPC or queue adapter.

Recommendation shape: *"Define a port at the seam, implement an HTTP adapter for production and an
in-memory adapter for testing.
Then the logic sits in one deep module even though it is deployed across a network."*

### 4. True external (Mock)

These are third-party services you do not control, such as Stripe or Twilio.
The deepened module takes the external dependency as an injected port; tests provide a mock adapter.

## Seam discipline

- **One adapter means a hypothetical seam. Two adapters means a real one.** Do not introduce a port
  unless at least two adapters are justified, typically production and test. A single-adapter seam
  is just indirection.
- **Internal seams vs external seams.** A deep module can have internal seams that are private to
  its implementation and used by its own tests. It also has the external seam at its interface. Do
  not expose internal seams through the interface just because tests use them.

## Testing strategy: replace, don't layer

- Old unit tests on shallow modules become waste once tests at the deepened module's interface
  exist; delete them.
- Write new tests at the deepened module's interface. The **interface is the test surface**.
- Tests assert on observable outcomes through the interface, not internal state.
- Tests should survive internal refactors, because they describe behavior, not implementation. If a
  test must change when the implementation changes, it is testing past the interface.
