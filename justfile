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

# Run the offline factory sync, MCP assignment, config, consistency and glossary tests.
test *args:
    node --test "$@"
