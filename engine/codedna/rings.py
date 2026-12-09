"""Groups of related submissions, their family tree, and the most likely source.

- Union-find (disjoint sets) groups submissions joined by strong similarity edges.
- Kruskal's algorithm, reusing union-find, keeps each ring's strongest links as a tree:
  the most plausible "who is closest to whom" without cycles.
- Rerooting scores every member as the possible source in one O(k) pass.
"""

import math
from collections import defaultdict


class UnionFind:
    """Disjoint sets with path halving and union by rank: near-O(1) per operation."""

    def __init__(self, items=()):
        self.parent, self.rank = {}, {}
        for item in items:
            self.add(item)

    def add(self, item):
        if item not in self.parent:
            self.parent[item] = item
            self.rank[item] = 0

    def find(self, item):
        self.add(item)
        while self.parent[item] != item:
            self.parent[item] = self.parent[self.parent[item]]  # path halving
            item = self.parent[item]
        return item

    def union(self, a, b):
        """Join the groups of a and b; False if they were already one group."""
        ra, rb = self.find(a), self.find(b)
        if ra == rb:
            return False
        if self.rank[ra] < self.rank[rb]:
            ra, rb = rb, ra
        self.parent[rb] = ra
        if self.rank[ra] == self.rank[rb]:
            self.rank[ra] += 1
        return True

    def groups(self):
        found = defaultdict(list)
        for item in self.parent:
            found[self.find(item)].append(item)
        return list(found.values())


def family_tree(edges):
    """Maximum spanning tree of (a, b, weight) edges, by Kruskal's algorithm."""
    uf = UnionFind()
    ordered = sorted(edges, key=lambda e: (-e[2], str(e[0]), str(e[1])))
    return [(a, b, w) for a, b, w in ordered if uf.union(a, b)]


def source_scores(tree, log_odds):
    """For every node r: total evidence that r is the source, if edges point away from r.

    `log_odds(x, y)` is the evidence that x came before y (and log_odds(y, x) is its
    negative). Moving the root from parent p to child c flips one edge, so
    score(c) = score(p) - log_odds(p, c) + log_odds(c, p): O(k) for all k roots.
    """
    adjacency = defaultdict(list)
    for a, b, _ in tree:
        adjacency[a].append(b)
        adjacency[b].append(a)
    if not adjacency:
        return {}
    root = tree[0][0]
    order, parent = [root], {root: None}
    for node in order:  # breadth-first; `order` grows as we go
        for nxt in adjacency[node]:
            if nxt not in parent:
                parent[nxt] = node
                order.append(nxt)
    scores = {root: sum(log_odds(parent[n], n) for n in order[1:])}
    for node in order[1:]:
        p = parent[node]
        scores[node] = scores[p] - log_odds(p, node) + log_odds(node, p)
    return scores


def likely_source(tree, log_odds):
    """(most likely source, its probability), treating scores as log-likelihoods."""
    scores = source_scores(tree, log_odds)
    if not scores:
        return None, 0.0
    top = max(scores.values())
    weights = {n: math.exp(s - top) for n, s in scores.items()}  # softmax, overflow-safe
    best = max(weights, key=lambda n: (weights[n], str(n)))
    return best, weights[best] / sum(weights.values())
