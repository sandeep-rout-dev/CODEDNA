"""Compare two programs with three detectors and combine them into one explained score.

| Signal       | Detector               | Strength                                   |
|--------------|------------------------|--------------------------------------------|
| tiling       | Greedy String Tiling   | exact matching regions, in order           |
| structure    | subtree hashing        | survives statements being moved            |
| fingerprints | winnowed k-grams       | cheap; mainly used to choose pairs to check |

Each signal is a Dice score in [0, 1]: 2 x shared / (size of a + size of b).
"""

from dataclasses import dataclass, replace

from .fingerprint import K, W, rolling_hashes, token_ids, winnow
from .subtree import MIN_SIZE, index_tree, match_trees
from .tiling import greedy_string_tiling

MIN_MATCH = 12  # shortest token run that counts as a shared region (about 3 statements)

# Provisional, hand-set weights: order-preserving and reorder-proof evidence count
# equally; fingerprints add little that tiling has not already seen. Phase 6 checks
# them on held-out data, and they change only if that data supports it.
WEIGHTS = {"tiling": 0.45, "structure": 0.45, "fingerprints": 0.10}


@dataclass(frozen=True, slots=True)
class Region:
    """A matching region, as 1-based inclusive line ranges in each file."""

    kind: str  # "sequence" (from tiling) or "structure" (from subtree matching)
    a_lines: tuple
    b_lines: tuple
    size: int  # tokens for a sequence, IR nodes for a structure


@dataclass(frozen=True)
class Comparison:
    score: float
    signals: dict
    weights: dict
    regions: list
    shared_tokens: int  # tokens inside sequence regions, in the first file


@dataclass(frozen=True, eq=False)
class Prepared:
    """Everything about one program that comparisons reuse."""

    program: object
    ids: list
    kgrams: list  # hash of every k-gram, by start position
    fingerprints: frozenset  # the winnowed subset, used for indexing
    tree: object

    @property
    def tokens(self):
        return self.program.tokens


@dataclass(frozen=True)
class Common:
    """Patterns shared by most of a class: weak evidence, so ignored."""

    kgrams: frozenset = frozenset()
    subtrees: frozenset = frozenset()


NOTHING_COMMON = Common()


def prepare(program):
    ids = token_ids(t.kind for t in program.tokens)
    kgrams = rolling_hashes(ids, K)
    chosen = frozenset(f.hash for f in winnow(kgrams, W))
    return Prepared(program, ids, kgrams, chosen, index_tree(program.root))


def compare(a, b, common=NOTHING_COMMON):
    """Score a pair. The result does not depend on argument order."""
    if _order_key(a) > _order_key(b):
        return _swapped(_compare(b, a, common))
    return _compare(a, b, common)


def _order_key(p):
    return (len(p.ids), p.ids, [e.hash for e in p.tree.entries])


def _swapped(c):
    regions = [replace(r, a_lines=r.b_lines, b_lines=r.a_lines) for r in c.regions]
    return replace(c, regions=regions)


def _dice(shared, size_a, size_b):
    return 2 * shared / (size_a + size_b) if size_a + size_b else 0.0


def _common_positions(p, common):
    marked = bytearray(len(p.ids))
    for i, h in enumerate(p.kgrams):
        if h in common.kgrams:
            marked[i : i + K] = b"\x01" * K
    return marked


def _lines(tokens, start, end):
    window = tokens[start:end]
    return min(t.start_line for t in window), max(t.end_line for t in window)


def _compare(a, b, common):
    tiles = greedy_string_tiling(
        a.ids, b.ids, MIN_MATCH, _common_positions(a, common), _common_positions(b, common)
    )
    shared = sum(t.length for t in tiles)

    fa, fb = a.fingerprints - common.kgrams, b.fingerprints - common.kgrams
    pairs = match_trees(a.tree, b.tree, MIN_SIZE, common.subtrees)
    matched_nodes = sum(x.size for x, _ in pairs)

    signals = {
        "tiling": _dice(shared, len(a.ids), len(b.ids)),
        "structure": _dice(matched_nodes, a.tree.total, b.tree.total),
        "fingerprints": _dice(len(fa & fb), len(fa), len(fb)),
    }
    score = min(1.0, sum(WEIGHTS[k] * v for k, v in signals.items()))

    regions = [
        Region(
            "sequence",
            _lines(a.tokens, t.a, t.a + t.length),
            _lines(b.tokens, t.b, t.b + t.length),
            t.length,
        )
        for t in tiles
    ] + [
        Region(
            "structure",
            (x.node.start_line, x.node.end_line),
            (y.node.start_line, y.node.end_line),
            x.size,
        )
        for x, y in pairs
    ]
    regions.sort(key=lambda r: (-r.size, r.kind, r.a_lines, r.b_lines))
    return Comparison(score, signals, dict(WEIGHTS), regions, shared)
