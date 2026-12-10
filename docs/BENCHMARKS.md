# Benchmarks

CodeDNA, JPlag and Dolos were run on the same public datasets, December 2026. Every number below can be reproduced with the scripts in `bench/`. The raw scores are in `bench/results/final/`.

## Setup

| Tool | Version | How it was run |
|---|---|---|
| CodeDNA | this repository | `compare()` on each pair |
| JPlag | 6.3.0 (official jar) | Once per problem, defaults; again with `--normalize --match-merging` |
| Dolos | 2.10.0 (official CLI, Node 22) | Once per problem, inside WSL Ubuntu: its parsers don't build on Windows without Visual Studio |

| Dataset | Pairs | Plagiarised | What it is | Licence |
|---|---|---|---|---|
| ConPlag raw | 911 (681 held out) | 251 | Real Codeforces Java submissions, labelled by hand | CC BY 4.0 |
| ConPlag template-free | 911 (681 held out) | 251 | The same, with contest templates removed | CC BY 4.0 |
| IR-Plag | 460 | 355 | 7 small Java tasks; disguised copies at levels L1 (comments) to L6 (logic rewritten), plus independent solutions | Apache-2.0 |
| Cross-language | 918 | 710 | IR-Plag with the original, or all other files, machine-translated from Java to C++ by the authors of a JPlag thesis | CC BY 4.0 |

**Fairness rules**

- **One threshold per tool**, chosen to maximise F1 on ConPlag's 230 training pairs, then applied unchanged to every other set. Each tool gets its own best threshold.
- **Results come from pairs never used to choose a threshold.**
- **AUC is the main metric.** It is the chance that a plagiarised pair outscores an innocent one: 0.5 is guessing, 1.0 is perfect. It doesn't depend on any threshold.
- **On IR-Plag and cross-language, F1 and average precision are misleading.** 77% of pairs are plagiarised, so flagging everything gets F1 0.87 and AP 0.77, so those columns are omitted below.

## Results (AUC)

| Dataset | CodeDNA | JPlag | JPlag (normalize + merging) | Dolos |
|---|---|---|---|---|
| ConPlag raw | **0.891** | 0.860 | 0.850 | 0.833 |
| ConPlag template-free | **0.955** | 0.928 | 0.905 | 0.908 |
| IR-Plag | **0.710** | 0.556 | 0.521 | 0.670 |
| Cross-language Java↔C++ | **0.651** | 0.500 | 0.500 | 0.500 |

ConPlag, held-out pairs at each tool's training threshold:

| ConPlag template-free | Precision | Recall | F1 |
|---|---|---|---|
| CodeDNA | 0.78 | **0.83** | **0.80** |
| JPlag | **0.84** | 0.72 | 0.77 |
| JPlag (normalize + merging) | 0.72 | 0.73 | 0.73 |
| Dolos | 0.78 | 0.72 | 0.75 |

### Is the lead more than luck?
A paired bootstrap resamples the pairs 2,000 times and scores both tools on each resample (`bench/confidence.py`). Each cell is the AUC difference, CodeDNA minus the other tool, with its 95% confidence interval.

| Dataset | vs JPlag | vs JPlag tuned | vs Dolos |
|---|---|---|---|
| ConPlag raw | +0.032 (+0.010 to +0.055) | +0.041 (+0.019 to +0.066) | +0.058 (+0.039 to +0.078) |
| ConPlag template-free | +0.027 (+0.006 to +0.049) | +0.050 (+0.028 to +0.075) | +0.048 (+0.028 to +0.068) |
| IR-Plag | +0.154 (+0.099 to +0.206) | +0.189 (+0.132 to +0.243) | +0.039 (**−0.006** to +0.084) |
| Cross-language | +0.151 (+0.107 to +0.196) | +0.151 (+0.107 to +0.196) | +0.151 (+0.107 to +0.196) |

Every interval excludes zero except **CodeDNA vs Dolos on IR-Plag**: there the two are not clearly different.

### By disguise level (IR-Plag, AUC)

| Level | What changed | CodeDNA | JPlag | Dolos |
|---|---|---|---|---|
| L1 | Comments, layout | 0.95 | 0.91 | **0.97** |
| L2 | Names | 0.92 | 0.89 | **0.94** |
| L3 | Declarations moved | **0.85** | 0.54 | 0.76 |
| L4 | Methods reordered | **0.60** | 0.38 | 0.55 |
| L5 | Statements reordered | **0.56** | 0.33 | 0.44 |
| L6 | Control flow rewritten | **0.41** | 0.32 | 0.39 |

From L4 onwards **every tool is near or below guessing**. That's the hardest open problem, as the ICSE 2026 refactoring paper also reports.

### Cross-language by level (AUC)
CodeDNA scores 0.86, 0.84, 0.79, 0.55, 0.51 and 0.39 for L1 to L6. JPlag and Dolos give 0.50 at every level: they score every Java↔C++ pair 0. JPlag's alpha `multi` mode and Dolos without a fixed language both run without errors but find no matches.

## Speed (real classes, PROGpedia problem 34)

Whole-class analysis of real accepted submissions on this laptop (`bench/speed.py`). Times include parsing and, for JPlag and Dolos, starting the JVM, Node or WSL.

| Class | Pairs | CodeDNA | JPlag | Dolos |
|---|---|---|---|---|
| 50 Java | 1,225 | **1.0 s** | 27.9 s* | 11.6 s* |
| 100 Java | 4,950 | 3.3 s | 11.4 s | **2.1 s** |
| 200 Java | 19,900 | 12.5 s | 13.3 s | **9.5 s** |
| 300 Java + C/C++ | 44,850 | 42.8 s | not possible (one language per run) | not possible |
| 402 Java + C/C++ | 80,601 (71,553 compared via the index) | 73.4 s | not possible | not possible |

\* The first run of each tool includes a cold start; single runs on a laptop are noisy.

**Speed is comparable, not better.** CodeDNA is pure Python and compares every pair at class size, which is the price of finding 100% of the labelled copies (finding 2). An earlier version timed 200 students at 1.3 s by skipping 94% of pairs, but that version missed most real copies, so the faster number isn't claimed.

## Who copied from whom
On the 355 IR-Plag pairs (and 710 cross-language pairs) where the original is known (`bench/direction.py`):

| Situation | CodeDNA's estimate |
|---|---|
| No timestamps | Undetermined for 353 of 355 (2 decided, both right) |
| Original submitted first | Right 355 of 355 |
| Copy submitted first | Wrong 353 of 355, undetermined 2 |

**This is no better than "earliest submission is the original".** The disguised copies in IR-Plag contain no dead code, so the only code-based signal almost never fires. A second signal, "the later version has more unmatched code", was true for only 39% of pairs and has been removed. Phase 0's rule applies: the interface should show the submission timeline and the observed evidence, not a "who copied" estimate (decision 22).

## Findings that changed the engine
1. **Short programs scored 0 even against themselves.** The minimum match sizes (12 tokens, 8-node subtrees) were larger than whole programs. Fixed with size-scaled minimums and an "a file against itself scores 1.0" test. IR-Plag AUC went from 0.667 to 0.710; ConPlag stayed at 0.955.
2. **The class index skipped most real copies.** With the index alone, only 19% of IR-Plag's and 12% of the cross-language set's plagiarised pairs were compared. Classes up to 50,000 pairs (about 316 students) are now compared in full; above that, one shared fingerprint is enough. Now 100% of labelled pairs are compared on all three sets.
3. **The common-code filter lowered accuracy everywhere.** In class mode, AUC with and without it: ConPlag 0.895 vs 0.955, IR-Plag 0.602 vs 0.710, cross-language 0.593 vs 0.651. It is now off by default.
4. **Two bugs in my own benchmark harness** (duplicate file ids that leaked cached results between files) made CodeDNA look far worse at first: IR-Plag AUC 0.41. They were found because the numbers looked impossible, then fixed with a test that every id maps to exactly one file. All tools were re-run afterwards.

## Limits of these numbers
- **IR-Plag is small** (7 tasks) and its programs are tiny: many are under 30 structural tokens.
- **The cross-language set is IR-Plag translated by a machine**, so it isn't independent of IR-Plag. Human translations may differ.
- **ConPlag is competitive-programming code**, not classroom assignments.
- **CodeDNA's size fix was made after seeing IR-Plag's baseline.** The fix follows a general rule with its own test, and it didn't change ConPlag, but IR-Plag isn't a fully blind test for that fix.
- **The weights (0.45/0.45/0.10) were not tuned** on these sets.
- **Dolos ran in WSL; JPlag ran on Windows.** Accuracy isn't affected, but start-up time differs between them.

## The three strongest honest numbers
1. **Real contest code (ConPlag, 681 held-out pairs):** AUC **0.955** vs JPlag 0.928 and Dolos 0.908. The lead over JPlag is +0.027 (95% CI +0.006 to +0.049).
2. **Java↔C++ copies (918 pairs):** AUC **0.651**, while JPlag and Dolos detect none (AUC 0.500). The lead is +0.151 (95% CI +0.107 to +0.196).
3. **Disguised copies (IR-Plag, 460 pairs):** AUC **0.710** vs JPlag's 0.556 (+0.154, CI +0.099 to +0.206). Level by level: 0.85 vs 0.54 when declarations are moved (L3), 0.56 vs 0.33 when statements are reordered (L5).

## Reproduce
```
python bench/run.py --data <folder with the datasets> --out bench/results/final
python bench/confidence.py bench/results/final/results.json
python bench/direction.py --data <folder>
python bench/index_recall.py --data <folder>
python bench/speed.py --data <folder>
```
Datasets: IR-Plag (GitHub oscarkarnalim/sourcecodeplagiarismdataset); ConPlag, PROGpedia and the cross-language package (Zenodo 7332790, 7449056, 15039527).
