set positional-arguments
set shell := ["bash", "-cu"]

# Plan the Change factory convergence; writes nothing.
plan *args:
    node factory/sync.js "$@"

# Apply the Change factory declaration to the live workspace.
apply *args:
    node factory/sync.js --apply "$@"

# Show the retirement plan for the legacy Factory; writes nothing.
retire-plan *args:
    node factory/sync.js --retire "$@"

# Apply the retirement: rebind projects, delete the legacy workflow/autopilot/legacy skills/labels, archive its agents.
retire *args:
    node factory/sync.js --apply --retire "$@"

# Assign every declared workspace MCP server enabled to every actor (human-lane: human/owner credential).
# Targets all workspaces visible to `multica workspace list` by default; pass workspace names or IDs to select.
mcp-assign *args:
    node factory/mcp-assign.js "$@"

# Preview the workspace MCP assignment recipe; writes nothing.
mcp-assign-plan *args:
    node factory/mcp-assign.js --dry-run "$@"

# Route a ticket by outcome token from the route table and live fields, then reconcile wakeups.
route *args:
    node factory/flow.js route "$@"

# Validate and write one live fields-block key with a one-line reason in the ticket body.
field *args:
    node factory/flow.js field "$@"

# Capture or check the ticket's baseline digest chain, amendments and acceptance list.
baseline *args:
    node factory/flow.js baseline "$@"

# Reconcile the ticket's factory-owned wakeups from live ticket state.
wake *args:
    node factory/flow.js wake "$@"

# Alias for the guard row of the wakeup table (the ticket's persistent continuous failure guard).
guard *args:
    node factory/ops.js guard "$@"

# Post the canonical [factory-guard:<status key>] retry comment mentioning the ticket's agent assignee.
retry *args:
    node factory/ops.js retry "$@"

# Run the offline factory sync, MCP assignment, flow, ops, config, consistency and glossary tests.
test *args:
    node --test "$@"
