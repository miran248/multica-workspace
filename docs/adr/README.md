# Architecture decisions

One decision per file, dated, immutable once accepted. A later decision that changes an
earlier one is a new file that supersedes it by number; the old file is not edited.

**The one exception: an amendment in place.** A record is amended where an approved spec names
the clause it changes and says why the change belongs in that record rather than in a successor
(the amendment's reason is in the spec, not here). An amendment keeps every section, keeps the
text whose history is the evidence, and adds one
`Amended: <date>, <ticket> — <clause>, approved by the merge of <spec>` line under `Status`. An
amendment not visible as that line is an edit, and an edit of an accepted record is a defect.

Filename: `NNNN-short-title.md`, numbered from `0001`. Format: `Status`, `Context`,
`Decision`, `Consequences`.

A number is a directory fact, and two files carrying one number is a defect. It is fixed by
renumbering the later file — its title, its status line and every live citation of the decision
moving with it — and never by editing the earlier file, which stays as approved. A new decision
takes the next free number in this directory.
