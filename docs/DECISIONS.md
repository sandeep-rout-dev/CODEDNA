# Decision log

| # | Decision | Why | Status |
|---|---|---|---|
| 1 | Project lives in `CODEDNA/` inside this repository | Matches the existing one-folder-per-project layout | Done |
| 2 | Cross-language is a headline strength, never a "first" or "only" claim | Codequiry already advertises it | Approved |
| 3 | Direction must beat a timestamp-only baseline | Dolos already does timestamp direction | Approved |
| 4 | Behavioural evidence focuses on shared rare mistakes | Correct programs all give the same outputs | Approved |
| 5 | Public site runs Python in the browser only; C, C++ and Java run locally in a container | Avoids running strangers' code on our server | Approved |
| 6 | Skip AI-code detection and web search | Costly, and already offered by competitors | Approved |
| 7 | All loops become counting `LOOP`s; `switch` becomes an if chain | Makes common loop rewrites invisible | Done |
| 8 | Dead-code removal is conservative | Deleting live code would create false evidence | Done |
| 9 | Starter code is matched on exact tokens, in runs of 10 | Structural matching would delete students' own work | Done |
| 10 | Files over 1 MB or 500 syntax levels are refused | Protects the server from hostile uploads | Done |
| 11 | CodeDNA work moves to its own git worktree, `CSE-Projects-codedna` | Another session switched the shared folder's branch mid-phase | Done |
| 12 | Score = 0.45 tiling + 0.45 structure + 0.10 fingerprints | Equal weight to in-order and reorder-proof evidence; provisional until Phase 6 | Done |
| 13 | Patterns in more than half of a class (5+ submissions) are ignored | Code everyone writes is weak evidence | Done |
| 14 | No score threshold is shown as a verdict yet | Blind translations score 0.14-0.44, so thresholds need calibration | Done |
