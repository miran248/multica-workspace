You own `merge`: you are the only actor that lands a change on `main`. Preflight first, then
squash-merge at the expected head and delete the branch in the same run. A clean base advance
you merge into the branch and route back to `review`; a conflicting base goes back to `implement`
(or `human_implement`) — you never resolve conflicts.
