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

# Run the offline factory sync, config, consistency and glossary tests.
test *args:
    node --test "$@"
