"""Compare two programs with three detectors and combine them into one explained score.

| Signal       | Detector               | Strength                                   |
|--------------|------------------------|--------------------------------------------|
| tiling       | Greedy String Tiling   | exact matching regions, in order           |
| structure    | subtree hashing        | survives statements being moved            |
| shapes       | depth-limited subtrees | fuzzy: one small change spoils few shapes  |
| fingerprints | winnowed k-grams       | cheap; mainly used to choose pairs to check |

Each signal is a Dice score in [0, 1]: 2 x shared / (size of a + size of b).
"""

from dataclasses import dataclass, field, replace
from itertools import pairwise

from .fingerprint import K, W, rolling_hashes, token_ids, winnow
from .ir import flatten
from .subtree import (
    MIN_SIZE,
    evidence_nodes,
    index_tree,
    match_trees,
    shape_bag,
    shape_similarity,
)
from .tiling import greedy_string_tiling

MIN_MATCH = 12  # shortest token run that counts as a shared region (about 3 statements)
MIN_MATCH_FLOOR = 3  # ...but short programs may use runs this short

# Weights chosen on ConPlag's training pairs only (bench/fit_weights.py): every weighting
# in steps of 0.05 was scored by AUC, and the most balanced one within 0.005 of the best
# was kept (training AUC 0.933; the old hand-set weights scored 0.905). `shapes` earned
# no weight on that data, so it is reported as evidence but does not move the score.
WEIGHTS = {"tiling": 0.15, "structure": 0.50, "shapes": 0.0, "fingerprints": 0.35}


@dataclass(frozen=True, slots=True)
class Region:
    """A matching region, as 1-based inclusive line ranges in each file."""

    kind: str  # "sequence" (from tiling) or "structure" (from subtree matching)
    a_lines: tuple
    b_lines: tuple
    size: int  # tokens for a sequence, IR nodes for a structure
    # The lines in between that really hold matching code. Neighbouring tokens can be far
    # apart in the file (functions come first, starter code is removed), so the range above
    # may contain code that matches nothing.
    a_spans: tuple = ()
    b_spans: tuple = ()


# Shared message text and comments can only add to a score, never lower it: people who
# copy rarely change them, while different wording proves nothing. Strengths were chosen
# on development data (bench/dev_eval.py). The damping keeps a few shared words harmless.
TEXT_STRENGTH = {"messages": 0.10, "comments": 0.25}
TEXT_DAMPING = 6


@dataclass(frozen=True)
class Comparison:
    score: float  # structural score plus the text boost
    signals: dict
    weights: dict
    regions: list
    shared_tokens: int  # tokens inside sequence regions, in the first file
    coverage: tuple = (0.0, 0.0)  # share of each file inside sequence regions
    structural: float = 0.0  # the weighted signals alone
    text: dict = field(default_factory=dict)  # overlap of message text and of comments
    expanded: bool = False  # the match was found with helper functions expanded


@dataclass(frozen=True, eq=False)
class Prepared:
    """Everything about one program that comparisons reuse."""

    program: object
    ids: list
    kgrams: list  # hash of every k-gram, by start position
    fingerprints: frozenset  # the winnowed subset, used for indexing
    tree: object
    shapes: object = None  # Counter of depth-limited subtree shapes
    tokens: list = field(default_factory=list)
    expanded: object = None  # Prepared for the view with helpers expanded, if different


@dataclass(frozen=True)
class Common:
    """Patterns shared by most of a class: weak evidence, so ignored."""

    kgrams: frozenset = frozenset()
    subtrees: frozenset = frozenset()


NOTHING_COMMON = Common()


def prepare(program):
    view = _view(program, program.root, program.tokens)
    if program.expanded is None:
        return view
    return replace(view, expanded=_view(program, program.expanded, flatten(program.expanded)))


def _view(program, root, tokens):
    ids = token_ids(t.kind for t in tokens)
    kgrams = rolling_hashes(ids, K)
    chosen = frozenset(f.hash for f in winnow(kgrams, W))
    if not chosen and ids:  # shorter than one k-gram: one hash of the whole program
        chosen = frozenset(rolling_hashes(ids, len(ids)))
    tree = index_tree(root)
    return Prepared(program, ids, kgrams, chosen, tree, shape_bag(tree), tokens)


def compare(a, b, common=NOTHING_COMMON):
    """Score a pair. The result does not depend on argument order.

    Programs are compared as written and, if either has helper functions that can be
    expanded, with those expanded too; the stronger match counts.
    """
    best = _ordered(a, b, common)
    if (a.expanded or b.expanded) and best.score < 1:
        other = _ordered(a.expanded or a, b.expanded or b, common)
        if other.score > best.score:
            best = replace(other, expanded=True)
    text = {"messages": _text_overlap(a.program.messages, b.program.messages),
            "comments": _text_overlap(a.program.comments, b.program.comments)}  # fmt: skip
    left = 1 - best.score
    for kind, overlap in text.items():
        left *= 1 - TEXT_STRENGTH[kind] * overlap
    return replace(best, structural=best.score, score=1 - left if left < 1 else 0.0, text=text)


def _text_overlap(a, b):
    shared = sum((a & b).values())
    return 2 * shared / (a.total() + b.total() + TEXT_DAMPING)


def _ordered(a, b, common):
    if _order_key(a) > _order_key(b):
        return _swapped(_compare(b, a, common))
    return _compare(a, b, common)


def _order_key(p):
    return (len(p.ids), p.ids, [e.hash for e in p.tree.entries])


def _swapped(c):
    regions = [replace(r, a_lines=r.b_lines, b_lines=r.a_lines, a_spans=r.b_spans, b_spans=r.a_spans)
               for r in c.regions]  # fmt: skip
    return replace(c, regions=regions, coverage=c.coverage[::-1])


def _dice(shared, size_a, size_b):
    return 2 * shared / (size_a + size_b) if size_a + size_b else 0.0


def _common_positions(p, common):
    marked = bytearray(len(p.ids))
    for i, h in enumerate(p.kgrams):
        if h in common.kgrams:
            marked[i : i + K] = b"\x01" * K
    return marked


def _spans(tokens, start, end):
    """The lines where the tokens start, as ranges. A loop or function token covers its whole
    body, so only its first line counts; what is inside has tokens of its own."""
    spans = []
    for line in sorted({t.start_line for t in tokens[start:end]}):
        if spans and spans[-1][1] == line - 1:
            spans[-1][1] = line
        else:
            spans.append([line, line])
    return tuple(map(tuple, spans))


def _sequence(a, b, i, j, n):
    here, there = _spans(a, i, i + n), _spans(b, j, j + n)
    return Region("sequence", (here[0][0], here[-1][1]), (there[0][0], there[-1][1]), n, here, there)


def _pieces(a, b, tile):
    """Split a tile where either side moves into or out of an expanded helper function.

    The tokens there are neighbours only after expansion; in the file they can be far apart.
    """
    cuts = [0] + [k for k in range(1, tile.length)
                  if a[tile.a + k].unit != a[tile.a + k - 1].unit
                  or b[tile.b + k].unit != b[tile.b + k - 1].unit] + [tile.length]  # fmt: skip
    pieces = [(tile.a + s, tile.b + s, e - s) for s, e in pairwise(cuts)]
    return [p for p in pieces if p[2] >= MIN_MATCH_FLOOR] or [max(pieces, key=lambda p: p[2])]


def min_match(a, b):
    """Shortest shared run that counts: 12 tokens, scaled down (to 3) for short programs.

    A fixed 12 would make two identical 5-token programs share nothing.
    """
    shorter = min(len(a.ids), len(b.ids))
    return max(1, min(shorter, max(MIN_MATCH_FLOOR, min(MIN_MATCH, shorter // 2))))


def _compare(a, b, common):
    if not a.ids or not b.ids:
        return Comparison(0.0, dict.fromkeys(WEIGHTS, 0.0), dict(WEIGHTS), [], 0)
    tiles = greedy_string_tiling(
        a.ids, b.ids, min_match(a, b), _common_positions(a, common), _common_positions(b, common)
    )
    shared = sum(t.length for t in tiles)

    fa, fb = a.fingerprints - common.kgrams, b.fingerprints - common.kgrams
    pairs = match_trees(a.tree, b.tree, MIN_SIZE, common.subtrees)
    matched_nodes = sum(x.size for x, _ in pairs)
    eligible_a, eligible_b = evidence_nodes(a.tree, MIN_SIZE), evidence_nodes(b.tree, MIN_SIZE)

    signals = {
        "tiling": _dice(shared, len(a.ids), len(b.ids)),
        "structure": _dice(matched_nodes, eligible_a, eligible_b),
        "shapes": shape_similarity(a.shapes, b.shapes),
        "fingerprints": _dice(len(fa & fb), len(fa), len(fb)),
    }
    # A signal is left out when neither program is big enough for it to say anything:
    # no subtree of MIN_SIZE nodes, or no fingerprint. The other weights are rescaled.
    applicable = {"tiling": True, "structure": bool(eligible_a or eligible_b),
                  "shapes": bool(a.shapes or b.shapes), "fingerprints": bool(fa or fb)}  # fmt: skip
    total = sum(WEIGHTS[k] for k, ok in applicable.items() if ok)  # tiling always applies
    weights = {k: (WEIGHTS[k] / total if applicable[k] else 0.0) for k in WEIGHTS}
    score = min(1.0, sum(weights[k] * v for k, v in signals.items()))

    regions = [
        _sequence(a.tokens, b.tokens, i, j, n)
        for t in tiles
        for i, j, n in _pieces(a.tokens, b.tokens, t)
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
    coverage = (shared / len(a.ids), shared / len(b.ids))
    return Comparison(score, signals, weights, regions, shared, coverage)
