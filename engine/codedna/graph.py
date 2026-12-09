"""The copy graph: submissions as nodes, strong similarities as edges, rings as groups."""

from bisect import bisect_left
from dataclasses import dataclass

from .direction import DECIDE, estimate_direction
from .rings import UnionFind, family_tree, likely_source


@dataclass(frozen=True)
class GraphNode:
    name: str
    language: str
    submitted_at: object
    ring: int | None


@dataclass(frozen=True)
class GraphEdge:
    a: str
    b: str
    score: float
    percentile: float  # share of all pairs in the class that score lower
    direction: object
    comparison: object


@dataclass(frozen=True)
class Ring:
    id: int
    members: list
    edges: list
    tree: list  # (a, b, score) links of the family tree
    source: str | None  # estimated source, or None when the evidence is too weak
    source_probability: float
    mean_score: float


@dataclass
class CopyGraph:
    nodes: list
    edges: list
    rings: list
    threshold: float


def build_graph(result, threshold=0.5):
    """Build the graph from an analyse_batch result; `threshold` is adjustable in the UI."""
    profiles = result.profiles
    uncompared = result.total_pairs - result.compared
    scores = sorted([0.0] * uncompared + [p.comparison.score for p in result.pairs])

    edges = []
    for pair in result.pairs:
        if pair.comparison.score < threshold:
            continue
        direction = estimate_direction(profiles[pair.a], profiles[pair.b], pair.comparison)
        percentile = bisect_left(scores, pair.comparison.score) / max(1, len(scores))
        edges.append(GraphEdge(pair.a, pair.b, pair.comparison.score, percentile, direction,
                               pair.comparison))  # fmt: skip

    uf = UnionFind(profiles)
    for e in edges:
        uf.union(e.a, e.b)
    groups = [sorted(g) for g in uf.groups() if len(g) > 1]

    rings = []
    for members in groups:
        inside = set(members)
        ring_edges = [e for e in edges if e.a in inside]
        mean = sum(e.score for e in ring_edges) / len(ring_edges)
        rings.append((members, ring_edges, mean))
    rings.sort(key=lambda r: (-len(r[0]), -r[2], r[0]))

    built, ring_of = [], {}
    for index, (members, ring_edges, mean) in enumerate(rings):
        tree = family_tree([(e.a, e.b, e.score) for e in ring_edges])
        source, probability = likely_source(tree, _log_odds(ring_edges))
        if probability < DECIDE:  # same bar as a single pair: no coin-flip "answers"
            source = None
        built.append(Ring(index, members, ring_edges, tree, source, probability, mean))
        ring_of.update(dict.fromkeys(members, index))

    nodes = [
        GraphNode(name, p.language, p.submitted_at, ring_of.get(name))
        for name, p in sorted(profiles.items())
    ]
    return CopyGraph(nodes, edges, built, threshold)


def _log_odds(edges):
    table = {}
    for e in edges:
        table[e.a, e.b] = e.direction.log_odds
        table[e.b, e.a] = -e.direction.log_odds
    return lambda x, y: table.get((x, y), 0.0)
