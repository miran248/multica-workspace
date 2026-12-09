# Architecture decisions

One decision per file, dated, immutable once accepted. A later decision that changes an
earlier one is a new file that supersedes it by number; the old file is not edited.

Filename: `NNNN-short-title.md`, numbered from `0001`. Format: `Status`, `Context`,
`Decision`, `Consequences`.

A number is a directory fact, and two files carrying one number is a defect. It is fixed by
renumbering the later file — its title, its status line and every live citation of the decision
moving with it — and never by editing the earlier file, which stays as approved. A new decision
takes the next free number in this directory.
