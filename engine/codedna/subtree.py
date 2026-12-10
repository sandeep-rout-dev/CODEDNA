"""Subtree hashing: find shared structure even when statements are moved around.

Every IR subtree gets a hash built from its children's hashes (a Merkle-style hash).
Inside a block, and for operators like + and ==, children are sorted before combining,
so `x = 1; y = 2` and `y = 2; x = 1` hash identically. Equal hashes mean equal shape.
"""

from collections import Counter, defaultdict
from dataclasses import dataclass

from .fingerprint import BASE, MOD, token_id

UNORDERED = {"BLOCK", "PROGRAM"}
COMMUTATIVE = {"ADD", "MUL", "EQ", "LOGIC", "BIT"}
MIN_SIZE = 8  # smaller subtrees, like `x = 0`, are too common to be evidence


@dataclass(slots=True)
class Entry:
    node: object
    hash: int
    size: int  # number of nodes in this subtree
    order: int  # pre-order number; the subtree spans order .. order + size - 1


@dataclass(slots=True)
class TreeIndex:
    entries: list  # in pre-order; entries[0] is the root
    total: int  # nodes counted for coverage (everything except the root)


def index_tree(root):
    """Hash and number every node in O(n log n) (the log is for sorting children)."""
    entries = []
    stack = [(root, False)]
    while stack:
        node, done = stack.pop()
        if not done:
            entries.append(Entry(node, 0, 1, len(entries)))
            stack.append((node, True))
            stack.extend((c, False) for c in reversed(node.children))
    by_node = {id(e.node): e for e in entries}
    for entry in reversed(entries):  # children before parents
        children = [by_node[id(c)] for c in entry.node.children]
        hashes = [c.hash for c in children]
        if entry.node.kind in UNORDERED or entry.node.kind in COMMUTATIVE:
            hashes.sort()
        h = token_id(entry.node.kind)
        for child in hashes:
            h = (h * BASE + child + 1) % MOD
        entry.hash = h
        entry.size = 1 + sum(c.size for c in children)
    return TreeIndex(entries, max(0, len(entries) - 1))


def match_trees(a, b, min_size=MIN_SIZE, ignore=frozenset()):
    """Pair up equal subtrees, biggest first; each node is used at most once.

    Returns (entry in a, entry in b) pairs; the root is excluded, as from `total`. Hashes in `ignore` (patterns most of the
    class shares) are never matched.
    """
    candidates = defaultdict(list)
    for entry in b.entries[1:]:  # never the whole-file root
        if entry.size >= min_size and entry.hash not in ignore:
            candidates[entry.hash].append(entry)
    used_a, used_b = bytearray(len(a.entries)), bytearray(len(b.entries))
    pairs = []
    for x in sorted(a.entries[1:], key=lambda e: (-e.size, e.order)):
        if x.size < min_size or used_a[x.order] or x.hash not in candidates:
            continue  # too small, or inside a subtree that already matched
        y = next((e for e in candidates[x.hash] if not used_b[e.order]), None)
        if y is None:
            continue
        used_a[x.order : x.order + x.size] = b"\x01" * x.size
        used_b[y.order : y.order + y.size] = b"\x01" * y.size
        pairs.append((x, y))
    return pairs


def evidence_nodes(tree, min_size=MIN_SIZE):
    """Nodes that lie inside some subtree of at least `min_size` nodes (the root excluded).

    Only these can ever be matched, so the structure signal is measured against them:
    a program compared with itself then always scores 1.0.
    """
    count, covered_until = 0, 0
    for entry in tree.entries[1:]:  # pre-order: a subtree is a contiguous run
        if entry.order < covered_until:
            count += 1
        elif entry.size >= min_size:
            covered_until = entry.order + entry.size
            count += 1
    return count



SHAPE_DEPTHS = (2, 3)  # how many levels below a node its shape looks


def shape_bag(tree):
    """The multiset of every node's depth-limited shape (DECKARD-style).

    A node's shape at depth d hashes its kind and its children's shapes at depth d - 1,
    so a change deep inside a function alters only the few shapes within d levels of it.
    """
    deepest = max(SHAPE_DEPTHS)
    by_node, bag = {}, Counter()
    for entry in reversed(tree.entries[1:]):  # children before parents; root excluded
        node = entry.node
        children = [by_node[id(c)] for c in node.children]
        hashes = [token_id(node.kind)]
        for depth in range(1, deepest + 1):
            below = [c[depth - 1] for c in children]
            if node.kind in UNORDERED or node.kind in COMMUTATIVE:
                below.sort()
            h = token_id(node.kind)
            for child in below:
                h = (h * BASE + child + 1) % MOD
            hashes.append((h * 31 + depth) % MOD)
        by_node[id(node)] = hashes
        if node.children:
            for depth in SHAPE_DEPTHS:
                bag[hashes[depth]] += 1
    return bag


def shape_similarity(a, b):
    """Dice coefficient of two multisets: 2 x shared / (size a + size b)."""
    total = sum(a.values()) + sum(b.values())
    if not total:
        return 0.0
    shared = sum(min(count, b[h]) for h, count in a.items() if h in b)
    return 2 * shared / total
