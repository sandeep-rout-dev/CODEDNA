# Benchmarks

CodeDNA, JPlag and Dolos on the same public datasets, December 2026. Scripts are in `bench/`; raw scores are in `bench/results/final/`.

## Summary

| | |
|---|---|
| **Works well** | Real contest code (AUC 0.958) and direct translations between languages (AUC 0.992 against unrelated programs) |
| **Improved, still limited** | Tiny programs solving the same task. The score alone flags 42% to 48% of honest pairs. Judged against the class, that falls to **9%** (Java) and **15%** (Java and C++), but only about **half** of the hidden copies are then flagged |
| **Mostly unsolved** | Rewritten logic (IR-Plag L5 and L6), for every tool |

A score is a reason to look, never a finding. `BatchResult.to_review()` lists the pairs that are both similar and unusual for their class.

## Setup

| Tool | Version | How it was run |
|---|---|---|
| CodeDNA | this repository | `compare()` on each pair |
| JPlag | 6.3.0 | Once per problem group, defaults; again with `--normalize --match-merging`. Mixed-language groups use its alpha `multi` mode |
| Dolos | 2.10.0 | Once per problem group, inside WSL Ubuntu. Mixed-language groups run without a fixed language |

| Dataset | Pairs scored | Copies | What the innocent pairs are | Seen during development? |
|---|---|---|---|---|
| ConPlag raw, template-free | 681 held out (230 more for training) | 186 | Java contest solutions to the same problem | Held-out pairs never used for tuning, but earlier results were seen |
| IR-Plag | 460 | 355 | Independent solutions to the same tiny task | Cases 1, 3, 5 and 7 yes; **cases 2, 4 and 6 held out** |
| Cross-language (Java/C++) | 918 | 710 | The same, machine-translated by the authors of a JPlag thesis | Same split |
| **XLCoST** | 3,982 | 1,991 | **Different programs** of similar length, in the same two languages | **No: never used for a choice**; scored twice |

- Each tool gets one threshold, the best F1 on ConPlag's training pairs.
- **AUC** is the chance that a copy outscores an innocent pair: 0.5 is guessing, 1.0 is perfect.
- On IR-Plag and Java/C++, 77% of pairs are copies, so flagging everything already gives F1 0.87. F1 is not reported there.

## Accuracy (AUC)

| Dataset | CodeDNA | JPlag | JPlag tuned | Dolos |
|---|---|---|---|---|
| ConPlag raw | **0.901** | 0.860 | 0.850 | 0.833 |
| ConPlag template-free | **0.958** | 0.928 | 0.905 | 0.908 |
| IR-Plag | **0.787** | 0.556 | 0.521 | 0.670 |
| Cross-language Java/C++, same task | **0.735** | 0.500 | 0.500 | 0.500 |
| XLCoST, 5 languages, different programs | **0.992** | 0.508 | 0.508 | 0.500 |

Bold: the 95% interval of the lead excludes zero against every other tool.

| AUC lead (95% CI, paired bootstrap) | vs JPlag | vs Dolos |
|---|---|---|
| ConPlag raw | +0.042 (+0.021 to +0.065) | +0.068 (+0.046 to +0.090) |
| ConPlag template-free | +0.030 (+0.007 to +0.052) | +0.050 (+0.030 to +0.072) |
| IR-Plag | +0.231 (+0.178 to +0.285) | +0.117 (+0.072 to +0.162) |
| Cross-language Java/C++ | +0.235 (+0.196 to +0.275) | +0.235 (+0.196 to +0.275) |
| XLCoST | +0.485 (+0.480 to +0.489) | +0.492 (+0.490 to +0.495) |

The bootstrap treats pairs as independent, although some share a file, so the true intervals are somewhat wider. Four of the seven IR-Plag tasks were used for development; the fairer view is next.

### C# and PHP
Added on 29 December 2026. XLCoST also holds C# and PHP programs, which nothing had used before. The same kind of test, 5,584 pairs, run once after the rules for these languages were finished:

| Pairs with | Pairs | AUC | Translations caught | Unrelated pairs flagged |
|---|---|---|---|---|
| C# | 3,098 | **0.992** | 1,369 of 1,549 (88%) | 3 of 1,549 |
| PHP | 3,086 | **0.991** | 1,415 of 1,543 (92%) | 2 of 1,543 |
| Either | 5,584 | **0.992** | 2,510 of 2,792 (90%) | 4 of 2,792 |

The threshold is the one chosen on ConPlag. JPlag and Dolos were not run here. In 1,127 of these pairs at least one file has a syntax error, because the dataset lost some characters, such as `||`. As in the table above, the unrelated pairs are easy.

**TypeScript, Go and Kotlin have not been measured:** no public set of translated programs was found. TypeScript without its types gives the same DNA as JavaScript, which a test checks.

### Essays
Measured on 30 December 2026 with `bench/text.py` and `bench/answers.py`. The three settings (runs of 3 words, gaps of at most 12, passages of at least 12 words in common) were chosen on practice data and then used once on the rest.

**PAN 2013 text alignment, test half:** 5,185 pairs of web texts. Recall is the share of the copied characters that were marked; precision is the share of the marked characters that were copied.

| What was done to the copied passages | Pairs | Recall | Precision |
|---|---|---|---|
| Nothing was copied | 1,000 | – | none marked |
| Copied as they are | 1,000 | **0.99** | 0.99 |
| Shuffled and reworded by a machine | 1,000 | 0.52 | 1.00 |
| Translated there and back | 1,000 | 0.47 | 1.00 |
| Summed up | 1,185 | 0.25 | 0.99 |

**Clough and Stevenson's short answers, questions d and e:** students' answers of 200 to 300 words, against the article they were told to use, and honest answers to the same question against each other.

| Answers | Number | AUC against honest pairs | Score of 0.30 or more |
|---|---|---|---|
| Copied | 9 | 0.994 | 8 |
| Lightly revised | 9 | 0.914 | 7 |
| Heavily revised | 7 | 0.881 | 4 |
| Honest pairs on one question | 36 | – | 1 (highest 0.32) |

This second set is small: one answer more or less changes a number a lot. No other tool was run on either set. Whole classes of real essays have not been measured, and neither has any language but English.

### Tiny tasks: held-out cases only
Average AUC within each assignment, on cases 2, 4 and 6, which no engine choice was based on:

| | Before this round | CodeDNA now | JPlag | Dolos |
|---|---|---|---|---|
| IR-Plag | 0.598 | **0.736** | 0.482 | 0.667 |
| Java/C++ | 0.500 | **0.637** | 0.500 | 0.500 |

That is only three tasks, so treat the gap to Dolos as a hint, not a result.

### One copy hidden in an honest class
The teacher's question (`bench/hidden_copy.py`): the original, its independent solutions and one copy make a class of about 16. Held-out cases again. "Standout" also asks how far a pair rises above its files' usual score.

| Held-out classes | Copy in top 3 | Copy flagged | Honest pairs flagged |
|---|---|---|---|
| IR-Plag, CodeDNA before, score only | 12% | 70% | 37% |
| IR-Plag, CodeDNA now, score only | 18% | 87% | 42% |
| **IR-Plag, CodeDNA now, standout** | **40%** | 48% | **9%** |
| IR-Plag, Dolos + our standout rule | 38% | 36% | 3% |
| IR-Plag, JPlag + our standout rule | 18% | 23% | 7% |
| Java/C++, CodeDNA before, score only | 6% | 70% | 43% |
| **Java/C++, CodeDNA now, standout** | **21%** | 47% | **15%** |
| Java/C++, JPlag or Dolos | 0% | 0% | 4% to 9% with standout |

- The standout rule trades misses for far fewer false flags. It helps every tool, so it isn't CodeDNA's advantage alone.
- Dolos is as good here for light disguises (L1 and L2: 96% and 77% in the top 3, against 69% and 62%). CodeDNA is better when functions are changed (L4: 41% against 7%).
- Independent solution 15 is left out, because the dataset's maintainers report that 13 and 15 look copied from each other.

### At each tool's threshold

| | CodeDNA | JPlag | Dolos |
|---|---|---|---|
| ConPlag template-free: precision / recall / F1 | 0.83 / 0.84 / **0.84** | 0.84 / 0.72 / 0.77 | 0.78 / 0.72 / 0.75 |
| XLCoST: translations caught | **1,716 of 1,991 (86%)** | 43 (2%) | 0 |
| XLCoST: unrelated pairs flagged | 1 of 1,991 | 3 | 0 |

### Reading the two cross-language results together
- **0.992** answers "is this a translation, or an unrelated program?"
- **0.735** answers "is this a translation, or another student's own solution to the same tiny task?" This is the harder classroom question.

JPlag and Dolos are designed to compare files within one language, so these rows show a missing feature, not poor quality.

### What the disguise levels mean
IR-Plag uses the Faidhi and Robinson levels: L1 comments and layout, L2 names, L3 declarations, L4 functions split or merged, L5 equivalent statements, L6 decision logic. **An earlier version of this page mislabelled L4 to L6** as reordering. It also pooled all assignments into one AUC per level, which understated every tool, because each task has its own normal level of similarity.

## What changed, and what it was worth
Choices were made with `bench/dev_eval.py` and `bench/hidden_copy.py --cases dev`, which read only ConPlag's training pairs and IR-Plag cases 1, 3, 5 and 7.

| Change | Effect on development data | Kept? |
|---|---|---|
| Compare with helper functions expanded, and keep the stronger match | IR-Plag 0.811 to 0.836, Java/C++ 0.758 to 0.772 | Yes |
| Shared message text and comments add a small boost | IR-Plag up to 0.855 | Yes |
| Standout: score above the two files' class average | Copy in top 3: 28% to 54% | Yes |
| Fold variables used only once | Worse on all four sets | Only in thorough mode |
| Shared variable names | Worse: honest students choose the same names | No |
| Shared constants | Better on tiny tasks, 0.025 worse on contest code | No |
| Weighting patterns by rarity in the class | No better than standout | No |

All datasets, before and after this round: ConPlag raw 0.903 to 0.901, ConPlag template-free 0.956 to 0.958, IR-Plag 0.706 to 0.787, Java/C++ 0.659 to 0.735, XLCoST 0.987 to 0.992.

**What got worse:** on template-free ConPlag the threshold now flags 33 of 495 honest pairs instead of 24, while catching 157 of 186 copies instead of 145. Large classes also take nearly twice as long, because programs with helper functions are compared twice.

## Speed
PROGpedia problem 34, real student submissions, 16 logical cores, single runs including start-up.

| Class | Pairs | CodeDNA | JPlag | Dolos |
|---|---|---|---|---|
| 50 Java | 1,225 | **0.6 s** | 4.3 s | 8.1 s (cold start) |
| 100 Java | 4,950 | 4.9 s | 5.2 s | **1.7 s** |
| 200 Java | 19,900 | 6.1 s | 6.5 s | **1.6 s** |
| 300 Java + C/C++ | 44,850 | 13.9 s | one language per run | one language per run |
| 402 Java + C/C++ | 80,601 (71,028 compared) | 19.4 s | one language per run | one language per run |

**Dolos is the fastest at 100 to 200 students.** CodeDNA uses all cores. Timings from different days aren't comparable.

In class mode, all 1,316 labelled copies in IR-Plag, Java/C++ and ConPlag are compared; none are skipped.

## Landing page (Lighthouse)
**The site as it looks now, 25 December 2026:** performance 95, 98 and 98 in three mobile runs and 100 in three desktop runs; accessibility, best practices and SEO 100 in every run. This was the build to be published, served by the same laptop that measured it, with the live site's headers and compression. That leaves out the way to the real host, so the live site can score lower on mobile.

**The first redesign, 24 December 2026, replaced a day later:** 100 in performance, accessibility, best practices and SEO, in all three desktop and all three mobile runs. This was the build to be published, served by the same laptop that measured it, with the live site's headers and compression. That leaves out the way to the real host, so the live site can score lower on mobile.

**The live site before the redesign,** https://codedna-ochre.vercel.app, on 22 December 2026. Lighthouse 13.9.1 with its default mobile settings and its desktop preset, one run at a time from one laptop.

| | Desktop (3 runs) | Mobile (6 runs) |
|---|---|---|
| Performance | 100, 100, 100 | 98, **92**, 100, 99, 99, **92** |
| Accessibility | 100 | 100 |
| Best practices | 100 | 100 in five runs, 96 in the last |
| SEO | 100 | 100 |

- The target was 95 or more. Desktop met it in every run, mobile in four of six.
- In both runs that scored 92, the site's first reply took 4.6 to 4.8 s, against 0.4 to 0.7 s in the others. In the last run a font download was also cut off by a connection reset, which caused the 96.
- The laptop's connection is the likely cause, but this is not proven: 15 separate requests to the site all got a reply within 1.3 s.

## Who copied from whom
Without timestamps the estimate is undetermined for 353 of 355 IR-Plag pairs. With timestamps it repeats them: right when the original was submitted first, wrong when the copy was. **This is no better than "earliest is original"**, so the interface will show a timeline and the evidence, not an estimate.

## Limits
- **XLCoST's innocent pairs are easy.** Its translations are also close to line by line, and its tokeniser dropped some characters: 11% of files have a syntax error, for every tool alike.
- **IR-Plag is tiny** (7 tasks), and the Java/C++ set is derived from it.
- **ConPlag is contest code**, not coursework.
- **AI-rewritten code was not tested.** No such dataset was used, so no claim is made.
- **The uploads sandbox has not been run**; see `SECURITY.md`.

## Claims this supports
1. On 681 held-out pairs of real contest code, AUC **0.958** against JPlag's 0.928 and Dolos's 0.908.
2. Caught **86% of 1,991 cross-language translations** with 1 false flag among 1,991 unrelated pairs, across C, C++, Java, Python and JavaScript. Always say *unrelated* pairs.
3. On held-out tiny assignments, judging pairs against their class cut false flags from **42% to 9%** of honest pairs. Always add that about half of the copies are then flagged.

## Reproduce

C# and PHP: `python bench/newer.py --data <folder> --threshold 0.3331901566330632`.
```
python bench/fit_weights.py  --data <folder>
python bench/dev_eval.py     --data <folder>
python bench/hidden_copy.py  --data <folder> --cases test --tools codedna,jplag,dolos
python bench/run.py          --data <folder> --out bench/results/final
python bench/confidence.py   bench/results/final/results.json
python bench/direction.py    --data <folder>
python bench/index_recall.py --data <folder>
python bench/speed.py        --data <folder>
```
Data: IR-Plag (GitHub oscarkarnalim/sourcecodeplagiarismdataset); ConPlag, PROGpedia and the Java/C++ set (Zenodo 7332790, 7449056, 15039527); XLCoST (GitHub reddy-lab-code-research/XLCoST). `run.py` saves competitor scores per dataset and resumes after an interruption.
