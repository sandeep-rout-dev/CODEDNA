# Learning notes

## Phase 0: Research

### What we did and why
We checked what existing tools do before building. Example: we believed nobody showed who copied whom. Dolos's source code shows it draws an arrow from the earlier submission to the later one. So our target became sharper: do better than "earlier means original".

### Algorithms we met
*n* and *m* are the token counts of two files, *k* the k-gram size.

| Algorithm | Idea | Time | Why |
|---|---|---|---|
| Rolling hash (Rabin-Karp) | Hash every run of k tokens | O(n) | Each new hash updates the last in O(1) |
| Winnowing | Keep the smallest hash per window | O(n) | With a monotonic deque, each hash enters and leaves once |
| Greedy String Tiling | Repeatedly take the longest unmatched shared run | O((n+m)³) worst case | Repeated scans of all position pairs; hashing makes it far faster in practice |
| Subtree hashing | Hash each tree node from its children | O(n) ordered | Each node is visited once; sorting children for order-independence adds a log factor |

### Five interview questions

**1. Why not compare files as text?** Renaming one variable changes many lines but not the program. Tokens and trees ignore names and formatting.

**2. What does winnowing guarantee?** With window *w*, any shared run of at least *w + k − 1* tokens shares at least one kept fingerprint. We store fewer hashes without missing long matches.

**3. Why is "same outputs" weak evidence of copying?** All correct solutions agree. Two programs making the same rare mistake is much more surprising.

**4. Why can't CodeNet measure plagiarism directly?** It tells us two programs solve the same problem, not that one was copied. Those pairs are better as hard negatives.

**5. How would you test "who copied whom" fairly?** Use cases with a known original, compare with the simple "earliest is original" rule, and include cases where the copier submitted first.

### Trade-offs rejected
- **AI-code detection:** unreliable evidence could harm innocent students.
- **Web search:** needs a huge index and teaches little DSA.
- **One large ML model for scoring:** harder to explain to a teacher or an interviewer.

## Phase 1: Parsing and normalisation (the "DNA")

### What we built and why
Pipeline: **source → syntax tree (tree-sitter) → IR tree → clean-up → tokens**.

The IR (intermediate representation) is one small vocabulary shared by all five languages: `LOOP`, `IF`, `ASSIGN`, `CALL` and so on. Names, comments, types and literal values disappear.

| File | Job |
|---|---|
| `parsing.py` | Runs tree-sitter; refuses huge or very deeply nested files |
| `lowering.py` | Translates each language's syntax into the IR (the heart of Phase 1) |
| `deadcode.py` | Removes code with no effect |
| `boilerplate.py` | Removes the teacher's starter code |
| `ir.py` | The tree, and its flattening into tokens |

### Worked example

```c
for (int i = 0; i < n; i++) { b += i; }      // C
```
```python
for i in range(n):                           # Python
    b += i
```

Both become:

```
ASSIGN(VAR,LIT)                  i = 0
LOOP(
  CMP(VAR,VAR),                  i < n
  BLOCK(
    ASSIGN(VAR,ADD(VAR,VAR)),    b = b + i
    ASSIGN(VAR,ADD(VAR,LIT))))   i = i + 1
```

Rewriting one construct as simpler ones is called **desugaring**. `for`, `while` and for-each loops all become `LOOP`, `switch` becomes an if chain, and `a, b = b, a` becomes three assignments.

### Results
- Three algorithms in five languages: every same-algorithm pair scores at least 0.96; different algorithms at most 0.58. **We wrote both samples and rules, so this is a sanity check, not a benchmark.**
- Blind check (`tests/blind_check.py`, written after the rules): same algorithm 0.78-0.94, different algorithms up to 0.73. The margin on short programs is thin.

### Complexity
*n* is the number of syntax nodes.

| Step | Time | Why |
|---|---|---|
| Lowering | O(n) typical | Each node is visited once; desugaring copies a few small expressions. Nested copying can cost more |
| Dead code | O(n × r) | Each of *r* rounds walks the tree; removing `q = p + 2` can make `p` unused |
| Starter code | O(t + n) expected | Hash every run of 10 template tokens, then look up each student run |
| Range query | O(log n) | Prefix sums plus binary search answer "is this span all starter code?" |

### Five interview questions

**1. Why a tree IR and not only tokens?** Desugaring needs structure: moving `i++` to the end of a loop body requires knowing where the body is. We flatten to tokens afterwards, and keep the tree for Phase 2's subtree hashing.

**2. How do you know removing dead code is safe?** We keep anything uncertain. For `int& r = a; r = 5;`, `r` looks unused, but the write changes `a`, so it stays. Calls, division and array reads are never removed.

**3. Why is starter code matched exactly, but student code structurally?** Structural matching would delete any student line shaped like the template, such as every `x = 0`. The cost: starter code the student renames is not excluded.

**4. How do prefix sums help?** `fresh[i]` counts the student-written tokens before *i*. A span is all starter code exactly when `fresh[end] == fresh[start]`, with no rescanning.

**5. What is property-based testing?** Hypothesis generates inputs and checks a rule that must always hold, for example "renaming variables never changes the DNA".

### Trade-offs rejected
- **LLVM or bytecode as the IR:** needs code that compiles, and the mapping to source lines gets harder.
- **A separate translator per language:** tree-sitter grammars share many names, so one translator avoids duplication.
- **Keeping variable identity:** recognising that the same variable is used twice would add precision, but breaks when a copier splits a variable. Revisit if Phase 2 shows too many false matches.

### Known limits
- Short programs look alike. Phase 2 needs minimum match lengths and rarity weighting.
- Library calls (`sum(...)`) are opaque compared with a hand-written loop.
- Switch fall-through is approximated; macros are ignored; recursion is not matched to loops.
- Functions that are never called are kept.

## Phase 2: Similarity engine

### What we built and why
Three detectors look at a pair of programs in different ways:

| Detector | File | Asks | Good at | Weak at |
|---|---|---|---|---|
| Fingerprints | `fingerprint.py` | Do they share many short token runs? | Speed; finding candidate pairs | Saying exactly where |
| Greedy String Tiling | `tiling.py` | What are the longest shared runs, in order? | Exact matching regions | Moved statements |
| Subtree hashing | `subtree.py` | Do they contain the same tree shapes? | Moved statements, swapped operands | One small change spoils a whole subtree |

`similarity.py` combines them: score = 0.45 × tiling + 0.45 × structure + 0.10 × fingerprints. Each signal is a **Dice score**: 2 × shared / (size of A + size of B). The weights are hand-set and provisional until Phase 6.

`batch.py` handles a class: an **inverted index** maps each fingerprint to the submissions containing it, so only pairs sharing rare fingerprints get the expensive comparison. Patterns in more than half the class are ignored.

### Worked example: winnowing
Token hashes: `77 12 45 12 90 33 21`, window *w* = 3.

| Window | Values | Rightmost minimum | Kept? |
|---|---|---|---|
| 1 | 77 12 45 | 12 at position 1 | yes |
| 2 | 12 45 12 | 12 at position 3 | yes (new position) |
| 3 | 45 12 90 | 12 at position 3 | no (same position) |
| 4 | 12 90 33 | 12 at position 3 | no |
| 5 | 90 33 21 | 21 at position 6 | yes |

We keep 3 of 7 hashes. Every window contributes a kept hash, so any shared run long enough to fill a window shares a kept hash.

### Results
These are sanity checks on our own examples, not benchmarks.

| Case | Score |
|---|---|
| Renamed, reordered, `for` → `while`, dead code added | 0.92 |
| Same task, solved independently | 0.00 |
| Same algorithm, two languages (our samples) | 0.54-1.00, mean 0.87 |
| Different algorithms (our samples) | 0.00 |
| **Blind check:** same algorithm, idiomatic translation | **0.14-0.44** |
| Blind check: different algorithms | 0.00 |

On every set, each same-algorithm pair outscores each different-algorithm pair. Absolute scores for idiomatic translations are low, so **a fixed threshold like "flag above 0.5" would miss them**. Phase 6 must calibrate this.

Speed for a synthetic class (`tests/speed_check.py`, this laptop):

| Class | 50 | 100 | 300 |
|---|---|---|---|
| Unrelated files | 0.4 s | 1.0 s | 5.4 s (853 of 44,850 pairs compared) |
| Same three tasks | 0.8 s | 2.8 s | 22.0 s (9,438 of 44,850 pairs compared) |

### Complexity
*n* = tokens in a file, *N* = submissions, *C* = candidate pairs.

| Step | Time | Why |
|---|---|---|
| Rolling hash | O(n) | Each window's hash comes from the previous one in O(1) |
| Winnowing | O(n) | Monotonic deque: each position enters and leaves once |
| Subtree hashing | O(n log n) | One bottom-up pass; children of blocks are sorted |
| Subtree matching | O(n log n) | Sort by size, then one dictionary lookup per subtree |
| Greedy String Tiling | O(n²) to O(n³) worst case; near-linear per pass in practice | Hashing finds candidate starts; repeated tokens can still cause many candidates |
| Candidate pairs | O(Σ df²) | *df* = submissions containing a fingerprint; dropping common fingerprints keeps *df* small |
| Whole class | O(N·n + Σ df² + C·GST) | Instead of N²/2 full comparisons |

### Five interview questions

**1. Why winnow instead of keeping every k-gram hash?** Memory and index size fall to about 2/(w+1) of the k-grams, and the guarantee still holds: any shared run of w + k − 1 tokens is found.

**2. Why is Greedy String Tiling greedy, and what does that cost?** It takes the longest match first. That isn't guaranteed optimal coverage, but optimal tiling is NP-hard and greedy is close in practice.

**3. What does Karp-Rabin add to GST?** Naive GST compares every pair of positions. Hashing each length-*s* window lets us find equal windows through a dictionary, then confirm them to rule out collisions.

**4. How does subtree hashing survive reordering?** A block's hash combines its children's hashes after sorting them. Two blocks with the same statements in any order hash the same.

**5. How do you compare 300 submissions without 44,850 full comparisons?** An inverted index from fingerprint to submissions. Only pairs sharing enough rare fingerprints get the full comparison.

### Trade-offs rejected
- **A learned score:** needs labelled data we don't have yet; it stays a stretch goal for Phase 6.
- **Tree edit distance:** handles small differences better than exact hashing, but costs O(n³). Kept as the first fix to try if Phase 6 confirms structure is too strict.
- **MinHash/LSH for candidate pairs:** better for millions of files; the inverted index is simpler and exact at class size.

### Known limits
- Idiomatic translations score low in absolute terms (see Results).
- One tiny difference spoils a whole subtree's hash; only subtrees of 8+ nodes count.
- Weights are not tuned on data yet.
- Batch analysis takes about 22 s for 300 similar submissions, so the website must run it in the background.

## Phase 3: Lineage, rings and explanations

### What we built and why
| File | Job |
|---|---|
| `deadcode.py`, `pipeline.py` | Now *record* evidence: code with no effect (with lines), identifier names, loop forms as written |
| `rings.py` | Union-find for groups; Kruskal's family tree; rerooting to score every possible source |
| `direction.py` | Estimates which of two files is earlier, with confidence and the evidence behind it |
| `explain.py` | Writes plain-language reasons from that evidence, never a verdict |
| `graph.py` | Puts it together: edges above an adjustable threshold, class percentiles, rings |

### Worked example: direction as added evidence
The original (`ana`) was submitted **5 hours after** a disguised version (`ben`):

| Evidence | Points to | Log-odds for ana |
|---|---|---|
| ben was submitted 5 h earlier | ben | −1.0 |
| ben has 2 pieces of no-effect code, ana has 0 | ana | +1.6 |
| Total | | +0.6, so confidence 65% that ana is earlier |

Confidence = 1 / (1 + e^−0.6) ≈ 0.65. Below 60% the result is "undetermined"; it never goes above 95%.

### Worked example: finding a ring's likely source
Family tree `ben — ana — cy`. Each tree edge has log-odds for one direction. The score of root *r* is the sum of evidence for every edge pointing away from *r*. Moving the root across one edge flips only that edge:

score(child) = score(parent) − lo(parent→child) + lo(child→parent)

So all *k* roots are scored in O(k) instead of O(k²). A softmax turns the scores into probabilities.

### Results
- **Same direction as the timestamps:** the original is chosen as the ring source.
- **Original submitted last but clean, copy heavily disguised:** the pair estimate still names the original as earlier (65%).
- **Conflicting evidence:** the ring source is reported as *undetermined*, not as a guess. This came from a bug the demo exposed: a 53% coin-flip was shown as an answer.

### Complexity
*N* = submissions, *E* = edges above the threshold, *k* = ring size.

| Step | Time | Why |
|---|---|---|
| Union-find | O(E α(N)) | Path halving and union by rank make each operation nearly constant |
| Family tree (Kruskal) | O(E log E) | Sort edges, then union-find per edge |
| Source scores (rerooting) | O(k) | One traversal, then one constant-time update per node |
| Percentiles | O(P log P) | Sort all *P* class pair scores once, then binary search each edge |

### Five interview questions

**1. Why union-find for rings instead of BFS?** Both are near-linear. Union-find also powers Kruskal, and edges can be added one at a time as the user moves the threshold slider.

**2. Why a maximum spanning tree?** A ring of 5 can have 10 similar pairs, and most are indirect (B and C both resemble A). The tree keeps the strongest links: the most plausible "who is closest to whom".

**3. How is rerooting O(k)?** Moving the root from parent to child only changes that one edge's direction, so each new score comes from its parent's in O(1).

**4. Why not trust timestamps?** The person disguising a copy can submit first. Timestamps are one piece of evidence with a fixed weight, and code evidence can outweigh them.

**5. How do you stop explanations from making claims?** They are built only from measured values, and a property test checks every explanation for verdict words such as "copied" or "cheat".

### Trade-offs rejected
- **Learned direction model:** needs labelled data first; weights are hand-set until Phase 6.
- **Community detection (Louvain):** finds sub-groups inside big rings, but threshold plus union-find is easier to explain. Revisit if Phase 6 data shows huge mixed rings.
- **An LLM wording layer:** not needed yet; the rule-based text is grounded by construction.

### Known limits
- Direction weights are provisional; Phase 6 must show they beat the "earliest is original" baseline.
- An honest author's unused variable counts against them as a disguise leftover.
- In classes under 10, nothing is treated as common code; a ring covering more than half of a larger class is also hidden by rarity filtering.

## Phase 4: Code Tester (behaviour)

### What we built and why
| File | Job |
|---|---|
| `runner.py` | Compiles once, runs on many inputs, enforces time and output limits. `DockerRunner` for uploads; `SubprocessRunner` for our own test programs only |
| `inputs.py` | Turns a small spec (`n: int 1..100`, `xs: int[n] -5..5`) into inputs: two edge cases, then reproducible random ones |
| `behaviour.py` | Teacher test runner (pass/fail per case) and the shared-mistake check |
| `explain.py` | Adds "same wrong answer" and "same output" reasons |

Nothing here calls an online service or an AI model: everything runs on the teacher's machine or in the visitor's browser.

### Worked example: why only *wrong* answers count
A class of 9 sums a list. Six are correct and print `6, 5, 4`. Two skip the last number and print `3, 0, -6`. One adds 1.

- Two correct programs give the same output on 3 of 3 tests. That is expected and weak evidence.
- The two "skip the last number" programs share 3 wrong answers that only 2 of 9 submissions give. Each test adds −log₂(2/9) ≈ 2.17 to the strength, 6.5 in total.

This works across languages: a Python and a C++ submission with the same bug are matched by running them, with no structural comparison at all.

### Complexity
*S* = submissions, *T* = tests, *C* = time to compile, *R* = time for one run.

| Step | Time | Why |
|---|---|---|
| Running a class | O(S · (C + T · R)) | Compile once per submission, then one run per test |
| Shared mistakes for a pair | O(T · S) | For each shared wrong answer, count who else gave it (precomputing counts makes it O(T)) |
| Majority answer | O(S · T) | One counter per test |
| Output limit | O(limit) memory | Reading stops at the cap, whatever the program prints |

### Five interview questions

**1. Why isn't "identical output on all tests" strong evidence?** Every correct solution produces the correct output. Only shared *mistakes* are surprising, and how surprising depends on how many others made the same one.

**2. Why −log₂ of the share?** It is the information (surprise) of an event in bits. Independent rare matches add up: two mistakes each made by 1 in 8 give 3 + 3 = 6 bits.

**3. How do you stop a program that prints forever?** Read its output in a separate thread and kill it at the limit. Waiting for it to finish would fill memory first.

**4. Why not run uploads with `subprocess` and a timeout?** A timeout doesn't stop file access, network use, fork bombs or reading secrets. That needs OS isolation: a container with no network, a read-only filesystem, capped memory and processes, and no privileges.

**5. Without the teacher's answers, how do you know what is wrong?** In classes of 5 or more, the answer more than half the class gives is presumed correct, and the explanation says it was judged that way. Without a majority, nothing is called a mistake.

### Trade-offs rejected
- **Judge0 or Piston as a service:** extra infrastructure, and Judge0 had a sandbox escape (CVE-2024-28185). Plain Docker flags are easier to audit and explain.
- **Running uploads on the public server:** avoided entirely; Python runs in the browser instead (Phase 5).
- **Fuzzing for inputs:** a typed spec with edge cases is predictable and easy for teachers to write.

### Known limits
- The Docker runner is unit-tested but has not run here, because Docker isn't installed.
- The local runner doesn't limit memory (except Java's heap); it is for trusted code only.
- Floating-point answers must match exactly; a tolerance option is future work.

## Phase 5: The website

### What we built and why
A teacher drops in a zip and gets a ranked list, both programs side by side, reasons, notes and a report. Everything runs in the browser, so no student code is uploaded and there is no student data for us to protect.

| Part | Job |
|---|---|
| `engine/codedna/browser_parser.py` | Rebuilds a syntax tree from flat arrays of numbers, so the engine works without the native parser |
| `engine/codedna/web.py` | Splits the analysis into steps that several workers can share; JSON in, JSON out |
| `web/src/engine/` | Runs Python in a pool of browser workers |
| `web/src/intake/` | Reads zips and folders, and decides who wrote what |
| `web/src/store/` | Saves classes in the browser and in backup files |

### Key ideas, simply
- **WebAssembly:** a format that lets a browser run programs written in other languages at close to normal speed. Pyodide is the Python interpreter compiled to it.
- **Web worker:** a separate thread for a page. Workers share no memory, so data is copied between them. Each one loads its own Python.
- **Content-Security-Policy:** a header that tells the browser which addresses a page may contact. Ours allows only the site itself, so a mistake in our code can't send student work elsewhere.
- **Parity test:** the same class is analysed by the normal engine and in a browser, and every number must match.

### Worked example: flat arrays instead of objects
`x = 1` has a tree of about five nodes. Passing five objects from JavaScript to Python means five slow crossings, and a real file has thousands of nodes. Instead each node becomes ten numbers (type, start, end, ..., depth), and one array crosses once. Python rebuilds the tree from the depths: a node's parent is the last node seen with a smaller depth, which a stack gives in O(1).

JavaScript counts `😀` as 2 units and UTF-8 stores it in 4 bytes, so positions are converted on the way.

### Complexity
*n* = submissions, *P* = pairs, *w* = workers, *m* = syntax nodes.

| Step | Time | Why |
|---|---|---|
| Pass one tree to Python | O(m) | One array, one stack |
| Compare a class | O(P / w) comparisons each | Workers take the next range of pairs when they are free |
| Copy the class to every worker | O(n · w) | Workers share no memory |
| Groups for all 14 slider steps | O(14 · P) | Union-find per step, worked out once so that moving the slider is instant |

### Five interview questions

**1. Why not a normal server?** We would hold students' names and code, and need accounts, encryption, deletion and breach plans. In the browser there is nothing to steal from us. The price is a slower first load and work that stays on one computer.

**2. How do you know the browser gives the right scores?** One test compares the complete result for 64 programs in ten languages, in several browsers. The 200-student class was also checked pair by pair: 19,900 of 19,900 equal.

**3. A backup file may come from a stranger. What could go wrong?** If it held Python pickles, opening it could run code. It holds JSON, and each field is checked and copied.

**4. A teacher types a note and closes the tab at once. Is it lost?** It was, until a test caught it: database writes are cancelled when a page closes. Now the note goes to immediate storage first and is moved to the database afterwards, or at the next visit.

**5. Why do workers take small ranges instead of an equal share each?** Pairs differ in cost. With equal shares, everyone waits for the unluckiest worker. Small ranges even that out.

### Trade-offs rejected
- **Accounts and a server:** useful for sharing, but it makes us responsible for student data.
- **Rewriting the engine in JavaScript:** two engines would drift apart.
- **Building our own WebAssembly parsers for Python:** the official JavaScript ones already exist.
- **Predicting who copied whom in the groups view:** no benchmark supports it.

### Known limits
- Safari and slower laptops were not tested.
- Code nested deeper than 410 levels is skipped in a browser; the command line accepts 500.
- Clearing browser data deletes saved classes, so the site asks teachers to keep a backup file.
- In large classes the review list is long (6,687 pairs among 402 students). It is ranked, so the top matters most.
- Hiding a name in a report doesn't hide names written inside the code.

## Phase 6: Benchmarks

### What we did and why
We ran CodeDNA, JPlag and Dolos on the same public datasets and measured them the same way. The results are in `docs/BENCHMARKS.md`; the scripts are in `bench/`.

### Key ideas, simply
- **Train/test split:** a threshold (the score above which a pair is flagged) is chosen on training pairs and judged only on unseen test pairs. Otherwise a tool gets to "peek at the answers".
- **AUC:** pick one plagiarised pair and one innocent pair at random. AUC is the chance the plagiarised one scores higher. 0.5 is guessing; it doesn't depend on a threshold.
- **Why F1 can mislead:** on IR-Plag 77% of pairs are plagiarised, so a tool that flags everything gets F1 0.87. Always compare against that trivial baseline.
- **Bootstrap confidence intervals:** resample the test pairs with replacement many times and recompute the difference each time. If 95% of the differences sit above zero, the lead is unlikely to be luck.

### Worked example: AUC by counting
Scores for copies: 0.9, 0.6. Scores for innocent pairs: 0.7, 0.2. Of the 4 (copy, innocent) combinations, the copy wins 3 (0.9>0.7, 0.9>0.2, 0.6>0.2), so AUC = 3/4 = 0.75. Our code sorts the innocent scores and uses binary search: O((P+N) log N) instead of O(P·N).

### What the benchmark taught us
1. Two bugs in my own harness made CodeDNA look much worse at first. **Impossible-looking numbers are a reason to debug, not to report.**
2. The class index was fast because it silently skipped most real copies. Speed claims need a recall check.
3. The common-code filter and one direction signal were ideas that sounded right and were wrong on data. Both were removed.

### Complexity
*P* = plagiarised pairs, *N* = innocent pairs, *B* = bootstrap rounds.

| Step | Time | Why |
|---|---|---|
| AUC | O((P+N) log N) | Sort innocent scores, binary search each plagiarised score |
| Best threshold | O(U·(P+N)) for *U* distinct scores | Evaluate F1 at each candidate (could be O(n log n) with a sweep) |
| Paired bootstrap | O(B·(P+N) log N) | *B* resamples, AUC each time |

### Five interview questions

**1. How did you make the comparison fair?** Same datasets and pairs for every tool, each tool's own best threshold chosen on the same training split, results reported only on held-out pairs, and AUC as the threshold-free headline.

**2. Your F1 on IR-Plag is 0.80. Is that good?** No. Flagging everything there gives 0.87, because 77% of pairs are plagiarised. That's why I report AUC.

**3. How do you know CodeDNA's lead isn't luck?** A paired bootstrap gives a 95% interval for the AUC difference. Against JPlag on ConPlag it's +0.006 to +0.049. Against Dolos on IR-Plag the interval includes zero, so I don't claim a win there.

**4. What was the most surprising result?** The fast index skipped 81% of real copies on IR-Plag, and the common-code filter hurt accuracy everywhere. Both were removed or turned off after measurement.

**5. Where does every tool fail?** Heavy restructuring (IR-Plag L4 to L6): reordered methods and rewritten control flow push all tools to near guessing.

### Trade-offs rejected
- **Tuning weights on the test sets:** it would inflate the numbers; weights stayed hand-set.
- **Running Dolos's hosted website:** it would upload data to a third party; we ran the official CLI locally instead.
- **Counting JPlag's cross-language mode as unsupported without running it:** we ran it and measured.

## Second round: working through the weaknesses

### What we built
| Change | Where | Complexity |
|---|---|---|
| Fuzzy shapes: hash each node only 2 and 3 levels deep, compare as multisets | `subtree.py` | O(n log n) |
| Weight fitting by grid search on training pairs | `bench/fit_weights.py` | O(grid x pairs log pairs) |
| Projects: files joined, with line numbers mapped back | `pipeline.py` | O(total size) |
| Starter code by shape: look up subtree hashes of 20+ nodes | `boilerplate.py` | O(n log n) |
| Parallel comparison across cores | `batch.py` | Same work, divided by the number of cores |

### The most useful lesson
The fresh test gave AUC 0.987, and the obvious conclusion was "the fixes worked". Scoring the **old** engine on the same data gave 0.986. Without that check we would have credited the wrong thing. This is called an **ablation**: remove your change and see whether the result really depends on it.

### Five interview questions

**1. Your cross-language AUC is 0.987 on one set and 0.659 on another. Which is true?** Both. In the first, innocent pairs are unrelated programs; in the second they solve the same small task. The choice of negatives decides how hard the test is.

**2. Why fit weights on training pairs only?** Fitting on test pairs measures memory, not skill.

**3. Why not take the single best weights?** Many weightings were within 0.005 AUC, which is noise on 460 pairs. We fixed the rule "most balanced among the near-best" before looking at any test data.

**4. You built a fuzzy signal and gave it zero weight. Why keep it?** It still describes a pair, but the data said it doesn't improve the ranking. Forcing it in would be decoration.

**5. What is the tool's worst failure?** On tiny same-task programs it flags about half of innocent pairs. There are few sensible ways to write five lines, so structure alone can't separate copying from coincidence.

## Third round: finishing the partly fixed weaknesses

### What we built
| Part | File | Idea | Complexity |
|---|---|---|---|
| Helper expansion | `restructure.py` | Replace a call by the function's body, helpers of helpers first (a topological order of the call graph). Recursive functions are left alone; a size budget stops blow-ups | O(size after expansion), capped at 3 times the program |
| Macro expansion | `macros.py` | Write out C macros before parsing, keeping every line number | O(output size), capped |
| Recursion to loops | `restructure.py` | `return n * f(n - 1)` becomes a loop with an accumulator (thorough mode) | O(n) |
| Function harness | `harness.py` | Read the student's signature, generate a program that reads typed values and prints the result | O(n) |
| Standout | `batch.py` | score minus the higher of the two files' average scores | O(pairs) |

### Worked example: standout
Ten students write the same five obvious lines, so each scores 1.0 against nine others and their average is about 0.82. An honest pair stands out by 1.0 - 0.82 = **0.18**. Two others share odd code: 1.0 with each other, about 0.1 with everyone else, so they stand out by about **0.8**. The raw score is 1.0 in both cases.

### Five interview questions

**1. Why expand functions in topological order?** If `a` calls `b`, expanding `b` first means every copy of `b` placed into `a` is already finished, so nothing is expanded twice.

**2. How can a one-line file hang a parser-based tool?** Our loop rule visited the list expression twice. Nesting it 60 deep doubled the work 60 times: 2^60 steps. The fix stores the value once and adds a hard step limit.

**3. You tested eight ideas. How many helped?** Three. Folding variables, names, constants and rarity weighting sounded right and were worse or no better on data.

**4. Why split IR-Plag by assignment and not at random?** Files from one assignment resemble each other. Random splitting would leak the task into both halves.

**5. What does the standout rule cost?** Recall. On held-out tiny tasks false flags fell from 42% to 9%, but flagged copies fell from 87% to 48%.

## Phase 7: The Code Tester

### What we built and why
A teacher writes a few inputs, or calls for a function, and presses **Run tests**. Every Python program in the class runs on them inside the teacher's browser. The page shows who passed what, and which pairs gave the same *rare wrong* answer. Two programs that look different can still share a misunderstanding, and that is something a structure comparison can't see.

| Part | Job |
|---|---|
| `engine/codedna/sandbox.py` | The driver: runs one student's program on every test, fresh each time, and returns plain data |
| `web/src/tester/runner.html`, `sealedWorker.js`, `seal.ts` | The sealed area: a hidden frame with no origin and no connections, a worker in it, Python handed over as bytes |
| `web/src/tester/runTests.ts` | A class: which file starts each program, time limits, up to 4 at once, stopping |
| `engine/codedna/classtest.py` | Checks tests, judges answers, finds shared mistakes and words the reasons |
| `web/src/pages/TestsTab.tsx` and two components | The Tests tab |

### Key ideas, simply
- **Sandboxed frame:** a page inside a page that the browser treats as a stranger. With `allow-scripts` only, it has no origin, so it can't read the site's saved classes.
- **Opaque origin:** the address of a sandboxed frame, written `null`. Nothing belongs to it, so there is nothing for it to read.
- **Majority answer:** when the teacher leaves the expected answer empty, the answer more than half of the class gave is used, but only with 5 or more programs.
- **Rarity:** a shared wrong answer counts only if no more than a quarter of the programs gave it. A common mistake says little about two students.

### Worked example: why a mistake shared by two needs eight programs
Omar and Priya both treat a mark of exactly 40 as a fail. On the input `40 80 0` they print 1 pass where the answer is 2. If 5 programs ran, 2 of 5 is 40%, more than a quarter, so the page can't call it rare. With 8 programs it is 2 of 8 = 25%, which counts. That is why the sample class gained three Python students.

### Complexity
*s* = students, *t* = tests, *k* = programs at once (at most 4).

| Step | Time | Why |
|---|---|---|
| Start a sealed Python | about 1 to 3 s, *s* times | A new Python per student, so one can't change another |
| Run a class | O(*s* · *t* / *k*) test runs | Up to *k* sealed areas work at once |
| Judge | O(*s* · *t*) | One normal form per answer, counted in a dictionary |
| Shared mistakes | O(*s*² · *t*) at worst | Only students in the same small wrong group are paired |

60 short programs with 5 tests finished in 37 to 64 seconds in Chromium on the development laptop, depending on what else was running.

### Five interview questions

**1. Why a new Python for every student, when sharing one is ten times faster?** A program can change Python itself: replace `print`, patch a module, fill memory. With a shared Python, the next student's result could be wrong, and the teacher would blame that student.

**2. The page runs strangers' code. What stops it reading saved classes?** The browser does. The frame has no origin, so the database, settings and caches it could open are empty and its own. Its policy allows no connections, and it is handed Python's files as bytes so it never needs to download. A test tries 14 ways out and checks the server received nothing.

**3. How do you stop an endless loop in WebAssembly?** You can't interrupt it from inside. Time is measured on the page, and when it runs out the whole frame is removed, which ends its worker. The next test, or student, gets a new one.

**4. Why does judging happen outside the sealed area?** Anything inside can be faked by the program. Outside, the engine compares plain text it has checked, so a hostile program can only spoil its own result.

**5. A correct program prints `30.0` where the teacher typed `30`. Wrong?** No. Numbers are compared as numbers, wherever they stand, within an absolute difference (0.01 by default), and whole numbers must be equal. A relative rule was rejected because it passed 1005 for 1000.

### Trade-offs rejected
- **One shared Python for speed:** students could affect each other's results.
- **Running programs on the page itself:** they could read and delete saved classes.
- **A server that runs code:** student code would leave the computer, and we would run strangers' programs.
- **Letting tests change the score or the review list:** a shared mistake is a reason to look, not a finding.

### Known limits
- At first Python only; JavaScript and TypeScript came later (see "More languages"). Others are listed as "not run".
- A program can notice it is being tested and guess the answers; results show only what it did on these inputs.
- An extension that blocks parts of pages can stop the sealed area; the page then says so.
- Safari was not tested.

## Phase 5, second pass: The tool suite

### What we built and why
The first website had one path: upload a class, review it. The brief asks for a suite of tools that share one layout. So the front was rebuilt around the same engine: Similarity Check, Cross-Language Check, Batch Check, Copy Graph, Code Tester, Explain Match and Templates, plus a landing page with a live demo.

| Part | Job |
|---|---|
| `web/src/ui/` | Shared parts: the shell, themes, score rings, code editor, heatmap, graph canvas |
| `web/src/tools/` | One page per tool |
| `codedna.web.compare_pair` | Two programs: the score, its parts, the reasons, and a warning when code doesn't read as its language |
| `web/src/tester/behaviour.ts` | Runs two programs on the same inputs and counts equal answers |
| `codedna.web.starter_lines` | Which lines of a program a template removes |

### Key ideas, simply
- **Design tokens:** every colour has a name for its job ("structure", "panel"), and each theme gives the names other values. A page never mentions a colour itself.
- **Code splitting:** each page is a separate download, fetched when first opened. The landing page doesn't wait for the code editor or the graph.
- **Shadow root:** a part of a page with its own private styles. The security policy forbids adding `<style>` elements, but allows stylesheets built in memory, which the editor uses only inside a shadow root.
- **Computed layout:** the graph's positions are worked out before anything is drawn, so the same class always gives the same picture.

### Worked example: drawing 160,000 cells
A heatmap of 400 students has 400 × 400 cells. As page elements that would be 160,000 boxes, and the browser would crawl. Instead one image of 400 × 400 points is filled in memory, one point per pair, and the browser enlarges it without blurring. The class page opens in under half a second. To find the pair under the pointer, the position is divided by the cell size: O(1), with no search.

### Complexity
*n* = students, *P* = pairs, *E* = links drawn, *t* = steps of the layout.

| Step | Time | Why |
|---|---|---|
| Heatmap | O(n²) | One point per ordered pair |
| Pair under the pointer | O(1) | A division and a table lookup |
| Layout of one group of *g* | O(t · (g log g + E)) | The repulsion uses a quadtree, not every pair |
| Moving the slider | O(P) | The engine already worked out the groups for all 14 steps |
| Two-program check | as one pair in a class | It is the same code, with a class of two |

### Five interview questions

**1. Why show the parts of the score?** 0.80 can come from the same structure with everything moved, or from long identical runs. They mean different things to a teacher. The parts were measured all along; the page now shows them.

**2. The security policy blocked your code editor. Why not loosen the policy?** The policy is the promise that a mistake can't send student code away. Loosening it for a library's convenience weakens the promise for everything. The library already had an allowed path, inside a shadow root, so the page was changed, not the policy.

**3. How do you know that a rebuilt site didn't lose anything?** The old browser tests kept what they check and were only pointed at the new pages. Scores were compared before and after: the stored results gained the parts, and nothing else changed.

**4. Two programs both crash on every input. Do they behave the same?** By the letter, yes. In truth it says the inputs were wrong. So no result is given, and the page says what probably happened.

**5. A styling library hid your screen-reader text. How was that found?** The site used Tailwind then. Its `hidden` class removes an element, and ours, with the same name, hid it only from sight. Everything looked right. The automated accessibility check failed because a menu had lost its name. The class was renamed, and a test now checks that such text is still there. Later Tailwind was removed, because no page used it any more.

### Trade-offs rejected
- **Next.js:** made for servers, and this site must not have one.
- **Monaco:** the best-known editor, but several megabytes and hard to fit the policy.
- **A physics graph that keeps moving:** lively, but the same class would look different each time.
- **An arrow for "who copied whom":** the benchmarks don't support it.

### Known limits
- Only Python runs in the browser, so behaviour can't be compared across languages.
- Classes saved before this version show the score without its parts, until they are compared again.
- Safari was not tested.

## Phase 5, third pass: The new look

### What we built and why
The tools worked, but the site looked like a student project beside Grammarly's. For a worldwide launch it was redrawn, twice. Now the first screen shows what the engine does: a small program changes its language and the names in it, the whole page changes colour with it, and only its DNA stays the same. No score, rule or feature changed. The design is in [DESIGN.md](DESIGN.md).

| Part | Job |
|---|---|
| `web/src/styles/tokens.css` | The colours of the three themes |
| `web/src/ui/strand.ts`, `useStrand.ts` | Draws the DNA on a canvas, and keeps it turning |
| `web/src/ui/world.ts` | The colour that the visitor is in |
| `web/src/pages/landing/Hero.tsx`, `YourCode.tsx` | The first screen, and your name in the code |
| `web/src/pages/landing/Story.tsx` | From code to DNA, told by scrolling |
| `web/src/components/Header.tsx` | The menus, for mouse, touch and keyboard |
| `web/src/pages/landing/` | The front page's other parts: the demo, the cards, the themes |
| `web/scripts/build_landing.py` | Asks the engine for everything the front page shows of it |
| `web/e2e/shell.spec.ts` | Checks widths, menus, movement and themes in real browsers |

### Key ideas, simply
- **One panel, two halves:** what goes in is on the left, what comes out is on the right, on every tool page. Someone who has used one tool can use them all.
- **A picture first, the tool when needed:** the comparison on the front page is drawn from saved real results. The code editor, 600 KB, is only downloaded when someone presses a button in it.
- **Colour with and without meaning:** in a score, violet, teal and amber always mean the same three parts. Elsewhere colours only help you find your way, so nothing is lost if you can't tell them apart.
- **A tube is four lines:** the strand looks round, but it is flat. Every piece is a dark line, a slightly narrower one in its colour, a lighter one and a thin shine, each moved a little towards the light. Sorting the pieces from back to front does the rest.
- **Words inside the DNA:** the strand is drawn on two canvases, one behind the headline and one in front of it. Each piece goes to one of them, depending on whether it is behind or in front at that moment.
- **Movement you can stop:** what moves for more than five seconds must have a way to stop it. One button stops everything, and a browser set to "reduce motion" shows a still page.

### Worked example: a claim that was wrong
The front page shows the same loop in several languages and says that CodeDNA reads them alike. The first draft had C in the row: `for (i = 0; i < n; i++)`. Asked, the engine gave that small program 0.53 against the others, not 1.00: C has no list that knows its own length, so the length is passed along, and that is one more part in the tree. C left that row. Now the script that writes the page's facts compares the trees itself, and refuses to write a row that isn't alike.

### Five interview questions

**1. How do you keep three themes in order?** Text, panels, buttons and scores take their colours by name from one file, which gives each name a value for every theme. Glow only lists what differs from dark. A few pictures on the front page have fixed colours. The browser tests then check the contrast of every page in all three.

**2. Your front page moves a lot. Is it slow?** What slides past only changes its position, which the browser can do without laying out the page again. The DNA is drawn on a canvas, only while it can be seen, and rests when it is stopped. The heavy parts, the code editor and the engine, wait until they are used. The first version still blocked a slow phone for a third of a second, because one line asked the browser for a colour and so made it style the whole page too early, and because the long page was laid out at once. Now that line is gone, and the far parts are laid out one by one after the first screen is there: about a tenth of a second.

**3. How do you test a design?** Not taste, but its promises: no page is wider than its window from 320 to 1,920 pixels, the DNA stands still when it is stopped, the menus work by keyboard, everything stops when asked, and dark mode never flashes white.

**4. A visitor chose dark. Why could the page flash white?** The choice is read by the program, and the program loads after the page's first paint. So a tiny file of its own runs first and sets the theme. The test blocks the main program and checks that the page is dark already.

**5. Why did the sign-up buttons come later than the design?** They were drawn first, but signing in needed a server that didn't exist yet. A button that does nothing costs trust, so the published site left them out until signing in had been tried for real.

### Trade-offs rejected
- **Customer logos, reviews and badges,** as other sites have: we have none, and inventing them would be a lie.
- **Making people sign up first:** every tool works without an account, so asking for one would only cost visitors.
- **A video as the first picture:** heavy, and it can't be tried out.

### Known limits
- Real Safari, on a Mac or an iPhone, has not been tried; its engine, WebKit, has.
- The site is in English only.

## All in one, step 1: Stronger code checking

### What we built and why
Teachers asked more of a checker than CodeDNA gave: more languages, last year's class, and results in a spreadsheet. The whole plan is in [ALL_IN_ONE.md](ALL_IN_ONE.md).

| Part | Job |
|---|---|
| `engine/codedna/dialects.py` | Rewrites C#, TypeScript, Go, PHP and Kotlin into syntax the engine already reads |
| `engine/codedna/web.py`: `load_earlier`, `compare_earlier`, `finish_earlier` | Compares this class with earlier ones |
| `engine/codedna/cli.py` | `codedna compare` and `codedna class` |
| `web/src/engine/earlier.ts` | Names for earlier students, and the pages' view of their matches |
| `web/src/store/csv.ts` | The spreadsheet |
| `bench/newer.py` | Measures C# and PHP |

### Key ideas, simply
- **Translate the tree, not the engine.** `foreach` in C# and `for ... range` in Go become the same "for each" shape that JavaScript has. After that, one engine does the rest. The first five languages never pass through the new code, so their scores can't change.
- **Usual, but for two classes.** A match with last year must stand out from what both programs usually score between the two classes. Each earlier class is judged apart: a class that did another task would make every honest pair look unusual.
- **A name can be an attack.** A student called `=HYPERLINK(...)` would run as a formula in Excel. A `'` in front makes it text again.

### Found by testing
- PHP programs in the dataset begin with `< ? php`, with spaces. 1,500 files were "read" in no time without an error, because all of it counted as web page text. A result that is too good is worth a look.
- One pattern that recognises PHP took five seconds on a file of blank lines. A test from an earlier phase caught it.

### Known limits
- TypeScript, Go and Kotlin have not been measured, because no public set of translated programs was found.
- The new languages can be compared, but not run in the Code Tester.
- At most 50,000 pairs in total when earlier classes are chosen.

### Quiz
**1. Why does the page say "Same name: may be their own work"?** A student who repeats a course may hand in their own old program. That is a match, but it needs another question.

**2. Why are the matching earlier submissions copied into the new class?** So that a report still opens after the earlier class is deleted. Only those that matched are copied, and the Privacy page says so.

## All in one, step 2: Text tools

### What we built and why
Teachers who check programs also get essays, and students want help with their writing. Text Similarity, Batch Check for essays and the Writing Check do this without sending a word anywhere. The design is in [TEXT_TOOLS.md](TEXT_TOOLS.md).

| Part | Job |
|---|---|
| `web/src/intake/documents.ts` | Takes the text out of Word and PDF files |
| `engine/codedna/prose.py` | Finds and describes the passages that two texts share |
| `web/src/components/TextView.tsx` | Shows a text with the shared words marked |
| `web/src/writing/` | The Writing Check: its worker, its editor and its measures |
| `bench/text.py`, `bench/answers.py` | Measure it on public texts |

### Key ideas, simply
- **Short runs, joined.** Three equal words mean nothing. But if several such runs follow each other closely in both texts, and hold at least 12 words together, somebody most likely changed a few words in between.
- **Practice and test.** The three numbers were tried on one part of the data and measured once on another. Measuring on the practice part would have flattered them.
- **Say no quickly.** Most pairs of a class share no passage. A quick check that can never be wrong rules them out first, which made a class 60 times faster without changing one result.
- **A quotation is not a fault,** so it is shown and not counted.

### Found by testing
- A text that repeats three words 30,000 times kept the engine busy for minutes. Now endless repetition is not compared.
- "Nothing differs" was reported once by a check that had not run, because the change it was checking had not been made. A check has to be seen failing or changing something before it can be believed.

### Known limits
- Text written again in other words is found in part, and a translation not at all.
- Only short student answers were measured, not whole essays, and only in English.
- Hindi from a PDF file can arrive with vowel signs in the wrong place.
- The Writing Check misses mistakes. "The temple have" is one of them.

### Quiz
**1. Why does the page show two percentages?** A short text can stand completely inside a long one. Then 100% of the short one is in the other, but only a small part of the long one.

**2. Why is a word like Konark not marked as a mistake?** It has a capital inside a sentence and isn't in the dictionary, so it is most likely a name. It is listed apart, for you to check.

## All in one, step 3: Grading tools

### What we built and why
After looking at a class, a teacher still had to work out marks and type them into Moodle or Canvas. The Marks tab does both without sending anything. The design is in [GRADING.md](GRADING.md).

| Part | Job |
|---|---|
| `web/src/grading/marks.ts` | What a mark is made of, and the sums |
| `web/src/grading/sheet.ts` | Reads a CSV file and changes only chosen cells |
| `web/src/grading/lms.ts` | Knows the files of Moodle and Canvas, and finds each student's row |
| `web/src/intake/owners.ts` | Whose file it is, from the names in a download |
| `web/src/grading/MarksTab.tsx` | The tab itself |

### Key ideas, simply
- **Count in hundredths.** For a computer 0.1 + 0.2 is 0.30000000000000004. Whole hundredths add up exactly.
- **No value is not zero.** A program that couldn't be run gives an empty field and a reason. A 0 is a decision for a person.
- **Ask instead of guessing.** A student is found by number or by exactly the same name. "A. Das" could be two people, so the page asks.

### Found by testing
- The filled worksheet had lost three invisible bytes at its start. Excel needs them to show names like ଆଶା. A test that compares every character found it.
- Two of our style names were already used elsewhere on the site, and number boxes turned into pills. Only a screenshot showed it.

### Known limits
- No file has been imported into a real Moodle or Canvas yet.
- Canvas takes no comments from a file, and Moodle passes over a mark of 0.
- Test points work only for languages that can be run.

### Quiz
**1. Why is a typed number not replaced after a new test run?** The teacher had a reason for it. The page shows the new result beside it, with a button to use it.

**2. Why fill in the teacher's file instead of making a new one?** It holds the numbers that name each student, and Moodle compares its dates to protect newer marks. Neither can be made up.

## All in one, step 4a: Find on GitHub

### What we built and why
A program can come from a public project instead of a classmate. Teachers can now look for a few of its lines on GitHub. It is the first thing on the site that sends student work anywhere, so most of the effort went into asking first. The design is in [ONLINE_EXTRAS.md](ONLINE_EXTRAS.md).

| Part | Job |
|---|---|
| `web/src/online/lines.ts` | Chooses unusual lines, points out possible names, and writes the search |
| `web/src/online/FindOnGitHub.tsx` | The button and the window |

### Key ideas, simply
- **No server in between.** The browser opens GitHub's own search page. We can't leak or lose what we never receive.
- **A button, not a link.** Some browsers load where a link leads before it is pressed. A button gives them nothing to load.
- **Unusual lines say more.** A line that half of the class wrote came from the task. Starter code, comments and common lines are left out.

### Found by testing
- A name in Odia letters can be three characters long, and the rule for short names missed it.
- Safari doesn't focus a button when it is clicked, so closing the window lost a keyboard user's place.

### Known limits
- Only exact lines are found, and GitHub doesn't search every public project.
- The check for names can miss one. That is why the window shows everything that is sent.

### Quiz
**1. Why does the page say that "nothing found" doesn't mean original?** Changing one name in a line is enough for the search to miss it.

## All in one, step 4b: Clearer wording

### What we built and why
The Writing Check finds mistakes but can't make a clumsy sentence clear. An AI can, but it costs money and gets to see the text. So it is off until somebody asks, shows what it sends, and stops at a limit. The design is in [ONLINE_EXTRAS.md](ONLINE_EXTRAS.md), the setup in [WORDING_SETUP.md](WORDING_SETUP.md).

| Part | Job |
|---|---|
| `web/api/index.ts`: `toAsk`, `readAnswer`, `improve` | Writes the request, checks the answer, counts the day's use |
| `web/src/writing/clearer.ts` | Splits a passage into sentences and finds their place again |
| `web/src/writing/ClearerWording.tsx` | The window and the suggestions |
| `bench/wording.mjs` | Compares small AIs on 40 passages |

### Key ideas, simply
- **Sentences in, the same number out.** Then each change can be offered alone, and an answer that doesn't fit is thrown away.
- **Count first, ask second.** Today's place is taken in one step before the AI is asked. Otherwise two tabs could both take the last one.
- **A text can hold orders.** "Ignore your rules" in a passage is only words to improve. Even if the AI obeyed, nothing would happen: its answer is plain text that a person has to accept.
- **Brakes that don't depend on each other.** If our counting had a mistake, the key's budget would still stop the cost, and after it the prepaid credit.

### Known limits
- "Not kept" is the company's own statement. We require it, but can't check it.
- An AI can change what somebody meant. That is why nothing is changed until **Use** is pressed.

### Quiz
**1. Why does a failed answer sometimes still use up one of the day's 20?** If the AI answered with nonsense, it still cost money. Only a request that was refused is given back.

## More languages, part 1: JavaScript and TypeScript

### What we built and why
CodeDNA compared ten languages and ran one. Now a class can mix Python, JavaScript and TypeScript on the same tests. A rare wrong answer that is the same in two languages is good evidence, because nobody types the same mistake into a translation by chance. The design is in [MORE_LANGUAGES.md](MORE_LANGUAGES.md).

| Part | Job |
|---|---|
| `web/src/tester/script/host.js` | Starts QuickJS, sets its limits, and reports as the Python driver does |
| `web/src/tester/script/world.js` | What a program finds around it: printing, input, timers, a few of Node's modules |
| `web/scripts/script-runner.mjs` | Puts both into one file |
| `bench/scripts.mjs` | Compares public programs with Node |

### Key ideas, simply
- **An engine inside an engine.** The student's JavaScript doesn't run in the browser's engine but in a small one of its own. There is no `fetch` to block, because there never was one.
- **Nobody waits.** `setTimeout(f, 2000)` doesn't take two seconds. The clock jumps to the next timer, and the order stays right.
- **Print exactly like Node.** `[1, 2]` prints as `[ 1, 2 ]`. One space too few would make right answers wrong.
- **"We can't" is not "you're wrong".** A program that needs a package gets no mark, not a 0.

### Found by testing
- 493 public programs were run here and in Node. Of the 413 that Node could finish and that don't depend on chance, 412 print the same text. The last differs in the 16th digit of a number.
- `process.nextTick` came after promises instead of before. Only a comparison with real Node showed it.

### Known limits
- Types in TypeScript are taken away, not checked.
- No packages, no web pages, no files.
- An error in an async function that nobody waits for is noticed only if the call starts its line, such as `main();`.

### Quiz
**1. Why is an endless loop timed from outside?** A program could change its own clock. The page's clock is out of its reach.

## More languages, part 2: C and C++

### What we built and why
C and C++ are what many first courses teach. They have to be compiled before they run, and that now happens in the browser too, so no student code goes to a server.

| Part | Job |
|---|---|
| `web/src/tester/native/compiler.js` | Compiles with Clang, and says what went wrong and on which line |
| `web/src/tester/native/runner.js` | Runs the compiled program: gives it the input, takes the output, names crashes |
| `web/src/tester/native/support.c` | Small functions that common courses use, and the mark for exceptions |
| `web/src/tester/compile.ts` | Two compilers for a whole class, and a queue |
| `web/scripts/native-runner.mjs` | Leaves out what we don't need of Clang and cuts it into pieces |
| `bench/native.mjs` | Compares public programs with gcc and g++ |

### Key ideas, simply
- **WebAssembly is a sealed box by nature.** A compiled program can only touch its own memory and call the functions it is given. We give it about twenty.
- **Read or run, never both.** The compiler reads everybody's programs but runs none. A program that runs sees nobody else's.
- **Pieces, not one big file.** If the connection breaks at 24 of 25 MB, only the last piece is asked for again.
- **A mistake must stay visible.** An optimiser may remove `1/0`. So we compile without it.

### Found by testing
- Pressing Stop while programs waited for the compiler could have hung for ever. A test of the queue alone showed it.
- Safari can't read a Blob in an area without an origin, so the compiler never started there. Chrome could.
- Three things that g++ takes and Clang doesn't are common in student code, such as `int a[n] = {0};`. Only the comparison with real programs showed them.

### Known limits
- No exceptions, threads, files or Windows functions.
- `long` has 32 bits.
- A C++ program takes some seconds to compile, and a phone may have too little memory for it.

### Quiz
**1. Why doesn't the page run the compiled program itself?** The page can reach saved classes. The program must not be anywhere near it.

## More languages, part 3: Java

### What we built and why
Java is taught in many schools. A first trial said no, because the library was too small. A second one, built from the newest source, said yes. So we built it, and compared it with real Java until they agreed.

| Part | Job |
|---|---|
| `web/java/` | Builds the compiler and the library from source, with our changes as patches |
| `web/src/tester/java/compiler.js` | Compiles, and tells a mistake from something that is only missing here |
| `web/src/tester/java/runner.js` | Runs a program: input, output, threads, the clock, and how it ended |
| `bench/java.mjs` | Compares with the real Java on this computer |

### Key ideas, simply
- **Two steps.** Java's own compiler makes class files. TeaVM turns them into WebAssembly.
- **Compare, don't trust.** Public programs agreed at once. Programs made to be difficult showed the real gaps: the order of a `HashSet`, `%e`, `Math.pow` in Safari's engine.
- **The order of a map is part of an answer.** Java promises no order, but everybody's Java gives the same one, and a teacher copies the expected answer from it.
- **Twice the digits, then round.** Every browser computes `sin` a little differently. We compute it more exactly and round once, so all agree.

### Found by testing
- Our changes were not in the first build: the original classes came first. The file had exactly the same size as before, which gave it away.
- `print(1.1f)` would have shown `1.100000023841858`, because one method was missing and Java silently took another.
- In the sealed area the code is its own address. The loader searched that address at every exception, and starting took minutes instead of 0.4 seconds.

### Known limits
- No thread pools, locks, Swing or files of the computer.
- Some of Java's own error texts aren't copied. A program that prints one isn't judged.

### Quiz
**1. Why is a missing library class not "did not compile"?** The program is right; the place is wrong. Blaming the student would be unfair.

## Final phase: CV and interview sheet

Earlier sections record what was true at that phase. **Where a number differs, use the one here**: it matches `docs/BENCHMARKS.md`.

### CV bullet points
- Built **CodeDNA**, a code-similarity platform for C, C++, Java, JavaScript and Python, writing the detection algorithms from scratch (Rabin–Karp winnowing, Greedy String Tiling, subtree hashing); reached **0.958 AUC on 681 held-out pairs of contest code**, against 0.928 for JPlag and 0.908 for Dolos.
- Designed a language-neutral program representation that found **86% of 1,991 cross-language translations**, with 1 false flag among 1,991 unrelated pairs.
- Cut false flags on held-out tiny assignments **from 42% to 9% of honest pairs** by ranking each pair against its class, and documented the cost: about half of the copies are then flagged.
- Shipped it as a React and TypeScript website that runs the Python engine in the browser through WebAssembly, so **no student code is uploaded**; student programs run in a sealed frame, checked by Playwright tests in Chromium, Firefox and WebKit.

For a short CV, keep the first, second and fourth.

### Explain it in 30 seconds
"CodeDNA compares programs by structure, not text. It parses five languages into one neutral form, then combines three algorithms I wrote: subtree hashing, winnowed fingerprints and Greedy String Tiling. On held-out contest code it beat JPlag and Dolos on AUC, and it can match a C++ program with its Python translation. It runs entirely in the browser, so student code is never uploaded. It shows evidence; a person decides."

### The 20 most likely questions

#### The project

**1. What problem does it solve that MOSS, JPlag and Dolos don't?** They are built to compare programs within one language. CodeDNA lowers five languages to one form first, so it can compare across them. I don't claim to be first: Codequiry advertises cross-language checks too.

**2. Walk me through what happens to a file.** Tree-sitter parses it. The tree is lowered to a small shared vocabulary such as `LOOP`, `IF` and `ASSIGN`, without names or literal values. Clean-up unifies loops and removes dead code and starter code. The result is compared as a tree and as a list of tokens, and matches are mapped back to line numbers.

**3. How is the score made?** 0.50 × subtree matching + 0.35 × fingerprints + 0.15 × tiling. Each part is a Dice score: 2 × shared / (size of A + size of B). I scored every weighting in steps of 0.05 on training pairs only, and kept the most balanced one within 0.005 AUC of the best. Shared comments or messages can then add to it (at most about 0.3), never subtract.

**4. What was the hardest part?** Honest answers to tiny tasks. There are few ways to write five lines, so a raw score flagged 42% of honest pairs. The fix was to ask how far a pair rises above what its two files usually score in that class. Honest pairs flagged fell to 9%, but flagged copies fell from 87% to 48%.

#### The algorithms

**5. Explain the rolling hash.** Treat *k* tokens as digits of a number in some base, modulo a large prime. To slide by one, subtract the leaving digit's share, multiply by the base and add the new digit: O(1) per step, O(n) in total. I use the prime 2^61 − 1 to keep collisions rare, and the tiling step checks the real tokens as well.

**6. What is winnowing, and what does it guarantee?** Slide a window of *w* hashes and keep the smallest in each. Any shared run of *w + k − 1* tokens is certain to share a kept hash. With *k* = 12 and *w* = 8 that is 19 tokens, while only about 2 in 9 hashes are stored.

**7. How do you find each window's minimum in O(n) overall?** With a monotonic deque of positions whose hashes increase. A new hash removes every larger or equal one from the back; the front is the minimum. Each position enters and leaves once.

**8. How does Greedy String Tiling work, and what does it cost?** Repeatedly take the longest shared run of unused tokens and mark it as used, until no run reaches the minimum length. The worst case is O(n³). Hashing windows and looking them up avoids most comparisons. Greedy doesn't guarantee the best total coverage, but it favours long runs, which are the stronger evidence.

**9. How does subtree hashing survive moved statements?** A node's hash is built from its children's hashes. Inside a block the children's hashes are sorted first, so order doesn't matter. The same is done for operators such as `+`. Sorting makes it O(n log n). Its weakness is that one small change alters every hash above it, which is why I combine three signals.

**10. Doesn't ignoring statement order create false matches?** It can: `x = 1; y = x` and the reverse order hash the same although they differ. I accept that because order is easy to disguise, only subtrees of 8 or more nodes count, and the two order-aware signals carry the other half of the score.

**11. How do you avoid comparing every pair in a large class?** Up to 50,000 pairs, about 316 students, I do compare them all. Above that, an inverted index maps each fingerprint to the submissions containing it, and only pairs sharing one are compared. My first, stricter index was fast because it skipped 81% of the real copies in one dataset, so I now check recall before I claim speed.

**12. Why union-find for the groups?** Each link above the threshold joins two sets in nearly constant time, and what remains are the groups. Its limit is chaining: if A matches B and B matches C, all three form a group even when A and C have little in common. The page says so.

**13. Two students hide a copy by splitting it into functions. What happens?** Both programs are also compared with helper functions written out in place, and the stronger match counts. Helpers are expanded in topological order of the call graph, so each one is finished before it is used. Recursive functions are left alone, and a size budget stops blow-ups.

#### Evidence

**14. Why AUC and not accuracy or F1?** AUC is the chance that a copy outscores an honest pair, so it needs no threshold. On IR-Plag 77% of pairs are copies, so flagging everything already gives F1 0.87, which looks good and means nothing.

**15. How do you know the lead over JPlag isn't luck?** I resampled the test pairs many times and recomputed the difference (a paired bootstrap). On template-free contest code the 95% interval is +0.007 to +0.052, so it excludes zero. Some pairs share a file, so the true interval is somewhat wider.

**16. Your cross-language result is 0.992 in one place and 0.735 in another. Which is it?** Both, for different questions. 0.992 separates translations from *unrelated* programs. 0.735 separates them from another student's own answer to the same tiny task, which is the harder classroom question. JPlag and Dolos score about 0.50 on both, because this isn't what they were built for.

**17. Can it say who copied from whom?** No. I built an estimate and measured it against "the earliest submission is the original". It was no better, so the website shows only the submission times.

#### Engineering

**18. Why run everything in the browser?** Student code is sensitive. Comparing uses no server, so there is no student data to breach. Accounts are optional and hold only a teacher's starter code. The price is a larger first download, work tied to one computer, and running only Python programs. A test compares the browser's complete result with the normal engine's.

**19. How do you safely run a stranger's program?** In the browser, each student's program gets a new Python inside a sandboxed frame with no origin and no network. It can't read saved classes. The page keeps the time and removes the whole frame when it runs out. Judging happens outside, on plain data. For other languages there is a locked-down Docker runner, but I have only unit-tested its command line, not run it, so the website doesn't offer it.

**20. What are its limits, and what would you do next?** Rewritten logic defeats every tool I tested, including mine. Tiny tasks stay uncertain, AI-rewritten code is untested, Safari was tested only through its engine, WebKit, and Dolos is faster at 100 to 200 students (1.6 s against 6.1 s at 200). Next I would test on real coursework with a teacher, and try tree edit distance for small changes inside a subtree.

### A bug worth telling: Safari
Everything passed in Chromium and Firefox, so the site looked finished. The first run in WebKit, Safari's engine, failed 16 of 43 tests. Three were only about the tests themselves; the other 13 had one cause: the Code Tester never started. The sealed frame has no origin, and it loaded Python's loader from a `blob:` address, which belongs to an origin. WebKit refuses that; the others allow it. Loading the same text from a `data:` address works everywhere and gives a student's program no new way out, which the hostile-program tests confirm. **Lesson:** "works in two browsers" says nothing about the third.

### Before an interview
- Draw the pipeline and work through the winnowing example in Phase 2 by hand.
- Know three files well: `fingerprint.py`, `subtree.py` and `tiling.py`.
- Give the condition with each number: *held-out*, *unrelated*, *tiny tasks*.
- Never say "it detects cheating". It shows similarity, and a person decides.
