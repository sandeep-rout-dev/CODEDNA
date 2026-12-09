"""Subtree hashing: structure that survives reordering."""

from codedna import normalise
from codedna.subtree import index_tree, match_trees


def tree(src, lang="python"):
    return index_tree(normalise(src, lang).root)


def coverage(a, b, **kw):
    pairs = match_trees(tree(a), tree(b), **kw)
    return sum(x.size for x, _ in pairs)


def test_identical_code_matches_completely():
    src = "def f(a):\n    b = a * 2\n    c = b + g(a)\n    return c\n"
    t = tree(src)
    assert coverage(src, src, min_size=1) == t.total


def test_swapped_independent_statements_still_match_completely():
    a = "def f(p, q):\n    x = g(p) * 2\n    y = h(q) + 1\n    return x + y\n"
    b = "def f(p, q):\n    y = h(q) + 1\n    x = g(p) * 2\n    return x + y\n"
    assert coverage(a, b, min_size=1) == tree(a).total


def test_operands_of_commutative_operators_may_swap():
    assert coverage("x = g(a) + h(b) * 2\n", "x = 2 * h(b) + g(a)\n", min_size=1) == tree(
        "x = g(a) + h(b) * 2\n").total


def test_order_matters_for_non_commutative_operators():
    a, b = "x = g(a, c) - h(b)\n", "x = h(b) - g(a, c)\n"  # operands differ in shape
    assert coverage(a, b, min_size=1) < tree(a).total


def test_small_subtrees_are_ignored():
    assert coverage("x = 1\n", "y = 2\n", min_size=8) == 0


def test_each_node_is_matched_at_most_once():
    a = "def f(n):\n    g(n + 1)\n    g(n + 1)\n"
    b = "def h(n):\n    g(n + 1)\n"
    pairs = match_trees(tree(a), tree(b), min_size=1)
    assert len({id(y) for _, y in pairs}) == len(pairs)
    assert sum(x.size for x, _ in pairs) < tree(a).total


def test_ignored_hashes_are_not_matched():
    a = "def f(a):\n    total = g(a) * 2 + h(a)\n    return total\n"
    ta, tb = tree(a), tree(a)
    everything = {e.hash for e in ta.entries}
    assert match_trees(ta, tb, min_size=1, ignore=everything) == []
