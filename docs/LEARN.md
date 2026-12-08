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
