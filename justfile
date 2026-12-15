set positional-arguments
set shell := ["bash", "-cu"]

# Install the locked Node.js dependencies.
setup:
    npm ci

# Validate the catalog offline; no workspace or credentials required.
validate:
    node scripts/config.js

# Render docs/factory.md's graph and position table from the workflow file; --check writes nothing.
render-factory *args:
    node scripts/render-factory.js "$@"

test:
    node scripts/toolchain.js
    node --test

# Resolve one row of routes/table.json from a ticket's live status and apply it.
route *args:
    node scripts/route.js "$@"

# Promote a container's frontier stage: the lowest open work stage, the pair only once the work is terminal.
promote *args:
    node scripts/promote.js "$@"

# Close a stage: promote the frontier and print the one line the runtime delivers as its comment.
close *args:
    node scripts/close.js "$@"

# Print an epic's five numbers in one block: runs, tool calls, comments, prose characters and calls per run.
measure *args:
    node scripts/measure.js "$@"

# Answer where a ticket stands in one call: its state line, the latest record per event, the open link and, for a container, the frontier.
ticket *args:
    node scripts/ticket.js "$@"

# Open the ticket's pull request and read the link back in one call: the title, the head, the base and the body are the recipe's.
pr *args:
    node scripts/pr.js "$@"

# Print a verification ticket's candidate head, tree and recorded verdict; writes nothing.
verify *args:
    node scripts/verify.js "$@"

# Gate a release ticket's preconditions before a head exists; writes nothing.
release *args:
    node scripts/release.js "$@"

# Render the release readback and acceptance comment for an epic from the merged release, verified tree, host evidence and catalogue sync; writes nothing.
readback *args:
    node scripts/readback.js "$@"

# Render the shared five-field evidence block for a verification or host act, from the ticket read and the run's observations; writes nothing.
evidence *args:
    node scripts/evidence.js "$@"

# Render the Reviewer verdict through the one route executor and apply its row.
verdict *args:
    node scripts/verdict.js "$@"

# Render the one-line finding from its severity, file, line, trigger, consequence and fix.
finding *args:
    node scripts/finding.js "$@"

# Create a ticket: the only creator, with a required parent and stage and the budgets enforced.
file *args:
    node scripts/file.js "$@"

# Open a container and its stage-1 spec child: the door `file` has no twin for, and a rerun writes nothing.
epic *args:
    node scripts/epic.js "$@"

# Kick off an epic's mechanical acts in one idempotent call: labels, the human readback, the ledger row, the promoted rows and the wakes.
kickoff *args:
    node scripts/kickoff.js "$@"

# Run the terminal-run guard: the whole condition in one recipe; unmet writes and posts nothing.
guard *args:
    node scripts/guard.js "$@"

# Reconcile a container's wake rules: the heartbeat on every container, the park release on one that files child epics.
wake *args:
    node scripts/wake.js "$@"

# Report live drift against the route table, the catalog and the open tickets; writes nothing.
audit *args:
    node scripts/audit.js "$@"

# Reconcile this workspace with the catalog by name. Read-only over Git.
sync *args:
    node scripts/sync.js "$@"

# Install or refresh the scheduled sync for this workspace.
schedule *args:
    node scripts/schedule.js "$@"

# Render and execute the declared workspace property's create or update command under this shell's credentials.
property *args:
    node scripts/property.js "$@"
