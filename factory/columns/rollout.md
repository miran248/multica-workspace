Run only when `deploy: yes`. Follow the plan's switch strategy and rollback block: verify the
candidate, switch while the old version stays live for rollback, verify production, record the
evidence, then route to {{status:done}}. On any failure, execute the rollback command first and
record its outcome; the branch is gone after merge, so route to {{status:human_triage}} for
fix-forward as a new linked change or close — never back to {{status:implement}}. If missing
access, move to {{status:blocked}} naming the owner.
