"""Union-find, family trees (maximum spanning trees) and the likely source."""

from itertools import combinations

import pytest
from hypothesis import given
from hypothesis import strategies as st

from codedna.rings import UnionFind, family_tree, likely_source, source_scores

edge_lists = st.lists(
    st.tuples(st.integers(0, 7), st.integers(0, 7), st.floats(0.01, 1)), max_size=20
)


def components_by_search(n, edges):
    neighbours = {i: set() for i in range(n)}
    for a, b, _ in edges:
        neighbours[a].add(b)
        neighbours[b].add(a)
    seen, groups = set(), []
    for start in range(n):
        if start in seen:
            continue
        stack, group = [start], set()
        while stack:
            x = stack.pop()
            if x not in group:
                group.add(x)
                stack.extend(neighbours[x])
        seen |= group
        groups.append(frozenset(group))
    return set(groups)


@given(edges=edge_lists)
def test_union_find_agrees_with_graph_search(edges):
    uf = UnionFind(range(8))
    for a, b, _ in edges:
        uf.union(a, b)
    assert set(map(frozenset, uf.groups())) == components_by_search(8, edges)


def test_union_reports_whether_it_joined_two_groups():
    uf = UnionFind("abc")
    assert uf.union("a", "b") and not uf.union("b", "a")
    assert uf.find("a") == uf.find("b") != uf.find("c")


def test_family_tree_keeps_the_strongest_links():
    edges = [("A", "B", 0.9), ("A", "C", 0.85), ("B", "C", 0.6)]
    assert sorted(family_tree(edges)) == [("A", "B", 0.9), ("A", "C", 0.85)]


def spanning_trees(nodes, edges):
    for subset in combinations(edges, len(nodes) - 1):
        uf = UnionFind(nodes)
        if all(uf.union(a, b) for a, b, _ in subset):
            yield subset


@given(edges=st.lists(st.tuples(st.integers(0, 4), st.integers(0, 4), st.floats(0.01, 1)),
                      min_size=1, max_size=8))  # fmt: skip
def test_family_tree_is_a_maximum_spanning_tree(edges):
    edges = [(a, b, w) for a, b, w in edges if a != b]
    if not edges:
        return
    nodes = sorted({x for a, b, _ in edges for x in (a, b)})
    if len(components_by_search(max(nodes) + 1, edges) - {frozenset([i]) for i in range(5)}) != 1:
        return  # only connected rings have one tree
    tree = family_tree(edges)
    assert len(tree) == len(nodes) - 1
    best = max(sum(w for *_, w in t) for t in spanning_trees(nodes, edges))
    assert sum(w for *_, w in tree) == pytest.approx(best)


def brute_source_scores(tree, log_odds):
    """For each root, add the evidence for every edge pointing away from it."""
    nodes = {x for a, b, _ in tree for x in (a, b)}
    adjacency = {n: [] for n in nodes}
    for a, b, _ in tree:
        adjacency[a].append(b)
        adjacency[b].append(a)
    scores = {}
    for root in nodes:
        total, stack, seen = 0.0, [root], {root}
        while stack:
            parent = stack.pop()
            for child in adjacency[parent]:
                if child not in seen:
                    seen.add(child)
                    total += log_odds(parent, child)
                    stack.append(child)
        scores[root] = total
    return scores


@given(parents=st.lists(st.integers(0, 10), min_size=1, max_size=10),
       weights=st.lists(st.floats(-3, 3), min_size=11, max_size=11))  # fmt: skip
def test_rerooting_matches_brute_force(parents, weights):
    tree = [(min(i, p % (i + 1)), i + 1, 1.0) for i, p in enumerate(parents)]
    table = {}
    for (a, b, _), w in zip(tree, weights):
        table[a, b], table[b, a] = w, -w

    def log_odds(x, y):
        return table[x, y]

    fast = source_scores(tree, log_odds)
    slow = brute_source_scores(tree, log_odds)
    assert fast.keys() == slow.keys()
    assert all(fast[k] == pytest.approx(slow[k]) for k in fast)


def test_hub_of_a_star_is_the_likely_source():
    tree = [("A", "B", 0.9), ("A", "C", 0.9), ("A", "D", 0.9)]

    def log_odds(x, y):  # every pair's own evidence mildly favours A as the source
        return {"A": 1.0}.get(x, 0.0) - {"A": 1.0}.get(y, 0.0)

    source, probability = likely_source(tree, log_odds)
    assert source == "A" and 0.5 < probability < 1


def test_single_member_ring_has_no_source():
    assert likely_source([], lambda x, y: 0.0) == (None, 0.0)
