# Benchmarks

CodeDNA, JPlag and Dolos on the same public datasets, December 2026. Scripts are in `bench/`; raw scores are in `bench/results/final/`.

## Summary

| | |
|---|---|
| **Works well** | Real contest code (AUC 0.956) and direct translations between languages (AUC 0.987 against unrelated programs) |
| **Works poorly** | Tiny programs solving the same task. At the tuned threshold **108 of 208 innocent pairs (52%) are flagged** in the Java/C++ set. On contest code it is 24 of 495 (5%) |
| **Unsolved, for every tool** | Heavy restructuring (IR-Plag L4 to L6): near or below guessing |

A score is a reason to look, never a finding. For short assignments, use the rank within the class and the matching regions, not the number alone.

## Setup

| Tool | Version | How it was run |
|---|---|---|
| CodeDNA | this repository | `compare()` on each pair |
| JPlag | 6.3.0 | Once per problem group, defaults; again with `--normalize --match-merging`. Mixed-language groups use its alpha `multi` mode |
| Dolos | 2.10.0 | Once per problem group, inside WSL Ubuntu. Mixed-language groups run without a fixed language |

| Dataset | Pairs scored | Copies | What the innocent pairs are | Seen during development? |
|---|---|---|---|---|
| ConPlag raw, template-free | 681 held out (230 more for training) | 186 | Java contest solutions to the same problem | Held-out pairs never used for tuning, but earlier results were seen |
| IR-Plag | 460 | 355 | Independent solutions to the same tiny task | Yes: it exposed bugs that were then fixed |
| Cross-language (Java/C++) | 918 | 710 | The same, machine-translated by the authors of a JPlag thesis | Yes |
| **XLCoST** | 3,982 | 1,991 | **Different programs** of similar length, in the same two languages | **No: scored only after the engine was frozen** |

- Each tool gets one threshold, the best F1 on ConPlag's training pairs.
- **AUC** is the chance that a copy outscores an innocent pair: 0.5 is guessing, 1.0 is perfect.
- On IR-Plag and Java/C++, 77% of pairs are copies, so flagging everything already gives F1 0.87. F1 is not reported there.

## Accuracy (AUC)

| Dataset | CodeDNA | JPlag | JPlag tuned | Dolos |
|---|---|---|---|---|
| ConPlag raw | **0.903** | 0.860 | 0.850 | 0.833 |
| ConPlag template-free | **0.956** | 0.928 | 0.905 | 0.908 |
| IR-Plag | 0.706 | 0.556 | 0.521 | 0.670 |
| Cross-language Java/C++, same task | **0.659** | 0.500 | 0.500 | 0.500 |
| XLCoST, 5 languages, different programs | **0.987** | 0.508 | 0.508 | 0.500 |

Bold: the 95% interval of the lead excludes zero against every other tool. **On IR-Plag, CodeDNA and Dolos are not clearly different.**

| AUC lead (95% CI, paired bootstrap) | vs JPlag | vs Dolos |
|---|---|---|
| ConPlag raw | +0.044 (+0.022 to +0.067) | +0.070 (+0.048 to +0.091) |
| ConPlag template-free | +0.028 (+0.007 to +0.050) | +0.048 (+0.029 to +0.069) |
| IR-Plag | +0.150 (+0.097 to +0.202) | +0.036 (**-0.009** to +0.080) |
| Cross-language Java/C++ | +0.159 (+0.116 to +0.204) | +0.159 (+0.116 to +0.204) |
| XLCoST | +0.480 (+0.474 to +0.485) | +0.487 (+0.483 to +0.491) |

The bootstrap treats pairs as independent, although some share a file, so the true intervals are somewhat wider.

### At each tool's threshold

| | CodeDNA | JPlag | Dolos |
|---|---|---|---|
| ConPlag template-free: precision / recall / F1 | 0.86 / 0.78 / **0.82** | 0.84 / 0.72 / 0.77 | 0.78 / 0.72 / 0.75 |
| XLCoST: translations caught | **1,672 of 1,991 (84%)** | 43 (2%) | 0 |
| XLCoST: unrelated pairs flagged | 1 of 1,991 | 3 | 0 |

### Reading the two cross-language results together
- **0.987** answers "is this a translation, or an unrelated program?"
- **0.659** answers "is this a translation, or another student's own solution to the same tiny task?" This is the harder classroom question.

JPlag and Dolos are designed to compare files within one language, so these rows show a missing feature, not poor quality.

### By disguise level (IR-Plag, AUC)

| Level | Change | CodeDNA | JPlag | Dolos |
|---|---|---|---|---|
| L1 | Comments, layout | 0.95 | 0.91 | **0.97** |
| L2 | Names | 0.91 | 0.89 | **0.94** |
| L3 | Declarations moved | **0.85** | 0.54 | 0.76 |
| L4 | Methods reordered | 0.59 | 0.38 | 0.55 |
| L5 | Statements reordered | 0.56 | 0.33 | 0.44 |
| L6 | Control flow rewritten | 0.41 | 0.32 | 0.39 |

## Did the second round of fixes improve accuracy?
**Barely.** The engine before it (commit `9cec1ae`) compared with now:

| Dataset | Before | After |
|---|---|---|
| ConPlag raw | 0.891 | 0.903 |
| ConPlag template-free | 0.955 | 0.956 |
| IR-Plag | 0.710 | 0.706 |
| Cross-language Java/C++ | 0.651 | 0.659 |
| XLCoST | 0.986 | 0.987 |

- **Fuzzy shape signal:** earned no weight on the training data. It is reported but doesn't affect the score.
- **Weights fitted on training pairs:** a small gain on ConPlag.
- **Library idioms:** a small gain on JavaScript pairs at most.
- **Writing `sum`/`max`/`min` out as loops** is off by default: in our own test it raised an independent solution to 0.72.

The strong XLCoST result comes from the shared representation built at the start, not from this round. What this round did add is capability: multi-file projects, better starter-code removal, function assignments, decimal tolerance and parallel runs.

## Speed
PROGpedia problem 34, real student submissions, 16 logical cores, single runs including start-up.

| Class | Pairs | CodeDNA | JPlag | Dolos |
|---|---|---|---|---|
| 50 Java | 1,225 | **0.3 s** | 3.6 s | 6.5 s (cold start) |
| 100 Java | 4,950 | 3.7 s | 4.0 s | **0.8 s** |
| 200 Java | 19,900 | 4.1 s | 5.4 s | **1.2 s** |
| 300 Java + C/C++ | 44,850 | 8.2 s | one language per run | one language per run |
| 402 Java + C/C++ | 80,601 (71,028 compared) | 10.7 s | one language per run | one language per run |

**Dolos is the fastest at 100 to 200 students.** CodeDNA now uses all cores. Timings from different days aren't comparable: JPlag itself ran about 2.5 times faster in this session than in the previous one.

In class mode, all 1,316 labelled copies in IR-Plag, Java/C++ and ConPlag are compared; none are skipped.

## Who copied from whom
Without timestamps the estimate is undetermined for 353 of 355 IR-Plag pairs. With timestamps it repeats them: right when the original was submitted first, wrong when the copy was. **This is no better than "earliest is original"**, so the interface will show a timeline and the evidence, not an estimate.

## Limits
- **XLCoST's innocent pairs are easy.** Its translations are also close to line by line, and its tokeniser dropped some characters: 11% of files have a syntax error, for every tool alike.
- **IR-Plag is tiny** (7 tasks), and the Java/C++ set is derived from it.
- **ConPlag is contest code**, not coursework.
- **AI-rewritten code was not tested.** No such dataset was used, so no claim is made.
- **The uploads sandbox has not been run**; see `SECURITY.md`.

## Claims this supports
1. On 681 held-out pairs of real contest code, AUC **0.956** against JPlag's 0.928 and Dolos's 0.908.
2. Caught **84% of 1,991 cross-language translations** with 1 false flag among 1,991 unrelated pairs, across C, C++, Java, Python and JavaScript. Always say *unrelated* pairs.
3. Analyses 402 mixed-language submissions (80,601 pairs) in about **11 seconds** on a 16-thread laptop.

## Reproduce
```
python bench/fit_weights.py  --data <folder>
python bench/run.py          --data <folder> --out bench/results/final
python bench/confidence.py   bench/results/final/results.json
python bench/direction.py    --data <folder>
python bench/index_recall.py --data <folder>
python bench/speed.py        --data <folder>
```
Data: IR-Plag (GitHub oscarkarnalim/sourcecodeplagiarismdataset); ConPlag, PROGpedia and the Java/C++ set (Zenodo 7332790, 7449056, 15039527); XLCoST (GitHub reddy-lab-code-research/XLCoST). `run.py` saves competitor scores per dataset and resumes after an interruption.
