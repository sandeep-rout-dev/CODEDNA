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
