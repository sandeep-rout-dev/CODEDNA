# CodeDNA: Phase 0 research and gap analysis

Researched December 2026. No code has been written, and no tool has been run yet.

**Evidence grades**

- **[P]** Read in a primary source (official page, paper abstract or source code).
- **[S]** From a search summary; the source itself was not opened. Re-check before quoting publicly.
- **[V]** The vendor's own claim, not independently confirmed.
- **?** Not established. It does *not* mean "no".

## 1. Main findings

1. **Cross-language detection is not an empty gap.** Codequiry says mixed-language uploads produce cross-language pairs, and that comparing files is free for up to 20 submissions [V: [1], [2]]. A JPlag-based bachelor's thesis [P: [3]] and several papers also exist. What we did not find is an open tool with a published, reproducible cross-language benchmark.
2. **Copy direction is only partly a gap.** Dolos already draws directed edges when both files have timestamps, always from earlier to later [P: [4]]. It also has a cluster timeline that its authors say helps track the original author [P: [5]]. We found no surveyed tool that adds code evidence or a confidence level.
3. **"Same outputs" is weak evidence in a classroom.** Every correct solution gives the same outputs. Shared *wrong* outputs, especially rare ones, are the useful signal. This changes Phase 4.
4. **Two programs that solve the same task are not necessarily plagiarism.** CodeNet-style data labels "same problem", so using it as "copied" would inflate our results. Independent solutions to the same problem must be our hard negatives.
5. **Rewriting is the demonstrated weak spot.** An ICSE 2026 paper says current education tools resist basic disguises but struggle with behaviour-preserving restructuring [P: [6]]. Another study finds performance drops from plagiarism level 4 onward [P: [7]].

## 2. Competitor teardown

### MOSS
- **Algorithm:** k-gram fingerprints with winnowing [S].
- **Languages:** about 25 [P: [8]]. Cross-language: no support found.
- **Obfuscation:** handles renaming and formatting; inserting or reordering statements breaks fingerprints (follows from the algorithm; to be measured).
- **Direction, clusters, timeline:** none found. **Web or AI checks:** none found.
- **UX:** submission script plus an HTML results link; base files exclude starter code [S].
- **Price and privacy:** free for non-commercial use. Code goes to Stanford's server, and results are typically deleted after 14 days [P: [8]].

### JPlag (v6.3.0, GPL-3.0)
- **Algorithm:** Greedy String Tiling over tokens.
- **Languages:** about 20 modules, plus a `multi` module marked alpha [P: [9]]. Whether `multi` matches *across* languages is **?**; test it in Phase 6.
- **Obfuscation:** `--normalize` (Java and C++) against insertion and reordering; `--match-merging`; `--frequency` highlights rare matches [P: [9]].
- **Clusters:** yes, agglomerative or spectral [P: [9]]. **Direction:** none found.
- **UX:** command line plus report viewer; base code exclusion.
- **Price and privacy:** free; similarities are computed locally [P: [9]].
- **Benchmark rule:** test it both with defaults and with these defences on, or our comparison is unfair.

### Dolos (v2.10.0, MIT)
- **Algorithm:** tree-sitter, Rabin-Karp k-grams, winnowing, fingerprint index [P: [10]]. This is very close to our planned baseline, so that part alone is not a differentiator.
- **Languages:** many, but all files in an analysis must share one language [P: [5]].
- **Direction:** timestamp only. **Clusters, graph, timeline, heatmap:** yes [P: [4], [5]].
- **UX:** web app with ZIP upload, optional CSV metadata and side-by-side pairs. The strongest free UX we must beat.
- **Privacy:** hosted uploads are stored server-side under a secret key; self-hosting is available [P: [5]].

### Codequiry (commercial)
- **Algorithm:** proprietary; says its Zeus engine uses learned models [V: [11]].
- **Languages:** 65+, cross-language claimed [V: [2]].
- **Obfuscation:** its own test reports 38% similarity for reworked code and 15% for a heavy rewrite, with Dolos and JPlag at 0% [V: [12]]. The test is tiny: one original, four copies and two controls.
- **Direction:** none found. **Web and AI checks:** yes [V].
- **UX:** web upload, ranked pairs, side-by-side view. Its wording is also "the checker finds, a person decides", so *evidence, not verdicts* is good practice but not unique.
- **Price:** sources conflict ($28 and $99 monthly plans, and a credit model) [S].

### Copyleaks
- **Algorithm:** proprietary. Claims to find exact, similar and paraphrased code [V: [13]].
- **Cross-language:** marketing is vague; **?**. **Direction, clusters:** **?**.
- **AI code:** marketing and its developer docs conflict [S].
- **UX:** general document-scanning product with an API. **Price and retention:** **?**.

### Gradescope Code Similarity (owned by Turnitin)
- **Algorithm:** **?**. Compares one selected language per report [S].
- **Direction, clusters:** **?**. Starter code exclusion: yes [S].
- **UX:** its advantage is living inside the grading workflow. **Price:** needs an institutional licence [S].

### Turnitin
Its main product is text similarity. We did not establish any separate code features. **?**

### Academic work
- **EsaGst (2020):** semantic analysis plus Greedy String Tiling, evaluated on only 25 cases in five languages [S: [14]].
- **XPlag and others:** compare compiler intermediate code [S].
- **SLACC (ICSE 2020):** clusters functions by input/output behaviour; 94.1% precision for Java/Python clones [P: [15]]. These are *clones*, not plagiarism cases.
- **Direction in prose:** "Who's the Thief?" compares how typical a passage is of each document [S: [16]]. This idea transfers to code, as a hypothesis.

## 3. Gap matrix

Y = yes, P = partial, N = no, ? = not established, "nf" = none found. The last column is a **plan**, not a result.

| Feature | MOSS | JPlag | Dolos | Codequiry | Copyleaks | Gradescope | CodeDNA (plan) |
|---|---|---|---|---|---|---|---|
| Resists renaming and formatting | Y | Y | Y | Y [V] | Y [V] | ? | Y |
| Defence against reordering or dead code | nf | P (Java, C++) | nf | P [V] | ? | ? | Y |
| Cross-language pairs | nf | ? (alpha `multi`) | N | Y [V] | ? | N [S] | Y |
| Published cross-language benchmark | nf | P (thesis) | N | nf | nf | nf | **Y** |
| Clusters or rings | nf | Y | Y | ? | ? | ? | Y |
| Direction from timestamps | nf | nf | **Y** | nf | nf | ? | Y |
| Direction from code evidence, with confidence | nf | nf | nf | nf | nf | ? | **Y** |
| Behavioural or shared-bug evidence | nf | nf | nf | nf | nf | nf | **Y** |
| Plain-language reasons per pair | nf | nf | nf | ? | ? | ? | **Y** |
| Starter code exclusion | Y | Y | ? | Y [V] | ? | Y | Y |
| Web or AI source checks | nf | nf | nf | Y | Y | nf | N (skip) |
| Open source | N | Y | Y | N | N | N | Y |
| Can run locally | N | Y | Y | ? | ? | N | Y |

**Where everyone looks weak:** heavy restructuring, evidence for direction beyond timestamps, shared-mistake evidence, and reproducible cross-language numbers.

## 4. Datasets

| Dataset | Contents | Licence | Use | Watch out for |
|---|---|---|---|---|
| [IR-Plag][17] | 467 Java files, 7 tasks, originals plus plagiarism levels 1-6 | Apache-2.0 (repo) [P] | Obfuscation; direction, as originals are known | Maintainers note some suspicious "non-plagiarised" files |
| [ConPlag][18] | 911 labelled Java pairs (251 plagiarised) | CC BY 4.0 [P] | Same-language accuracy | Candidates were pre-filtered by existing tools, so it is biased toward what they find |
| [PROGpedia][19] | Student submissions to 16 exercises in C, C++, Java and Python, with timestamps | CC BY 4.0 [P] | Hard negatives, class-size speed tests, translation seeds | No plagiarism labels |
| [JPlag thesis package][3] | Cross-language evaluation data | CC BY 4.0 [P] | Closest existing cross-language test | Not yet opened |
| [XLCoST][20] | Parallel programs in 7 languages | Repo Apache-2.0 [P]; a mirror says CC BY-SA [S] | Cross-language positives | Built from GeeksforGeeks; check rights, don't redistribute |
| [Project CodeNet][21] | 13.9M submissions, 4,053 problems | Repo Apache-2.0 [P]; check data terms | Hard negatives, scale | Same problem does not mean copied |
| SOCO 2014 | 259 Java and 79 C training files | Not checked | Extra same-language test | Labels run both ways, so unusable for direction |

**Missing:** we found no large public set of labelled cross-language *plagiarism*. We will build a small one:

- **Positives:** PROGpedia programs translated between languages, checked by tests and by hand.
- **Hard negatives:** independent solutions to the same problem.
- **Splits:** by problem, so tuning never sees test problems.
- **Direction:** includes cases where the copier submits *first*. Otherwise timestamps alone would score 100% and the test would prove nothing.

## 5. Differentiator shortlist

| # | Differentiator | Already exists? | Difficulty | CV value | Depends on | Verdict |
|---|---|---|---|---|---|---|
| 1 | Explainable cross-language matching on a shared IR, with public benchmark | Partly | High | Very high | Phases 1-2 | **Core** |
| 2 | Restructuring-resistant matching (tiling plus subtree hashing) | Partly | High | Very high | Phases 1-2 | **Core** |
| 3 | Direction from code evidence with confidence, compared against a timestamp-only baseline | Timestamp part: Dolos | High | Very high | Phase 3 data | **Core** |
| 4 | Assignment-aware rarity weighting: code most of the class wrote counts less | Partly (JPlag) | Medium | High | Fingerprint index | **Core** |
| 5 | Explain the match, generated from evidence | None found | Medium | High | 1, 2 | **Core** |
| 6 | Copy rings with graph | Yes | Low | Medium | 1, 2 | **Core** (expected, not unique) |
| 7 | Starter code exclusion | Yes | Low | Low | IR | **Core** (expected, not unique) |
| 8 | Shared-mistake evidence: two programs failing the same tests in the same rare way | None found | High | Very high | Sandbox | **Core for Python**, stretch for others |
| 9 | Teacher test runner | Yes (autograders) | Medium | Medium | Sandbox | Stretch |
| 10 | Learned score | Yes | Medium | Medium | Benchmark data | Stretch |
| 11 | AI-written code detection | Yes | High | Low | Unreliable signals | **Skip** |
| 12 | Web and GitHub search | Yes | High cost | Low | Huge index | **Skip** |

Rarity weighting also protects students: short assignments have few sensible solutions, so similarity is naturally high.

## 6. Feasibility and stack

- **Engine:** keep Python, FastAPI and tree-sitter. JPlag and Dolos are run as separate programs only for benchmarks.
- **Sandbox is the largest risk.** Judge0 had a CVSS 10.0 sandbox escape, then a bypass of its patch; both fixed in 1.13.1 [S: [22]]. Recommendation: run Python in the browser with Pyodide (WebAssembly) on the public site. C, C++ and Java run only in a locally hosted, isolated container. The public server then never runs a stranger's code.
- **Jobs:** start with an in-process worker; add Redis only if 300 submissions proves too slow.
- **This computer:** Java, Python and MinGW gcc were found. Node.js and Docker were not found on the shell's PATH. Node is needed for Dolos and the website.

### Kill criteria
- If cross-language F1 is not clearly above the same-language tools on held-out problems, we drop it as the headline.
- If direction does not beat the timestamp-only baseline, the UI shows the timeline only.

## 7. Pitch and positioning

> **CodeDNA shows teachers how two programs are related, even across languages, and the evidence behind every match.**

For programming teachers who need to review similar submissions fairly, CodeDNA is an open similarity tool that compares program structure across languages, estimates how copies spread and explains each match. Unlike closed commercial checkers, its algorithms and benchmarks can be inspected and rerun.

**Do not claim:** "first", "only", "the only cross-language tool" or "better than JPlag/Dolos". The first three are contradicted or unproven by this research; the last needs Phase 6.

## Sources

[1]: https://codequiry.com/blog/how-cross-language-code-plagiarism-detection-actually-works
[2]: https://codequiry.com/blog/can-a-python-submission-be-traced-back-to-a-java-repository
[3]: https://zenodo.org/records/15039527
[4]: https://github.com/dodona-edu/dolos/blob/main/web/src/composables/d3/graph/data.ts
[5]: https://arxiv.org/html/2402.10853v2
[6]: https://arxiv.org/abs/2510.25057
[7]: https://arxiv.org/abs/2604.25778
[8]: https://theory.stanford.edu/~aiken/moss/
[9]: https://github.com/jplag/JPlag
[10]: https://dolos.ugent.be/about/algorithm.html
[11]: https://codequiry.com/study
[12]: https://codequiry.com/engine-benchmarks
[13]: https://copyleaks.com/codeleaks/code-plagiarism-checker
[14]: https://dl.acm.org/doi/10.1145/3383583.3398594
[15]: https://arxiv.org/abs/2002.03039
[16]: https://www.researchgate.net/publication/221629213_Who's_the_Thief_Automatic_Detection_of_the_Direction_of_Plagiarism
[17]: https://github.com/oscarkarnalim/sourcecodeplagiarismdataset
[18]: https://zenodo.org/records/7332790
[19]: https://zenodo.org/records/7449056
[20]: https://github.com/reddy-lab-code-research/XLCoST
[21]: https://github.com/IBM/Project_CodeNet
[22]: https://nvd.nist.gov/vuln/detail/CVE-2024-28185

1. [Codequiry: how cross-language detection works][1]
2. [Codequiry: Python to Java match][2]
3. [JPlag cross-language thesis package][3]
4. [Dolos graph source code][4]
5. [Dolos paper][5]
6. [Refactoring attacks, ICSE 2026][6]
7. [Can Code Evaluation Metrics Detect Code Plagiarism?][7]
8. [MOSS][8]
9. [JPlag][9]
10. [Dolos algorithm][10]
11. [Codequiry: methods][11]
12. [Codequiry: engine benchmarks][12]
13. [Copyleaks code checker][13]
14. [EsaGst][14]
15. [SLACC][15]
16. [Who's the Thief?][16]
17. [IR-Plag][17]
18. [ConPlag][18]
19. [PROGpedia][19]
20. [XLCoST][20]
21. [Project CodeNet][21]
22. [CVE-2024-28185][22]

Zenodo blocked our direct requests, so its licences come from DataCite metadata. Gradescope's help page was also blocked.
