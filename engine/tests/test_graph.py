"""The copy graph: edges above a threshold, rings and their likely source."""

from fixtures import DISGUISED, INDEPENDENT, ORIGINAL, SECOND, UNRELATED, at

from codedna import Submission, analyse_batch
from codedna.graph import build_graph


def batch():
    return analyse_batch([
        Submission("ana.py", ORIGINAL, submitted_at=at(0)),
        Submission("ben.py", DISGUISED, submitted_at=at(2)),
        Submission("cy.py", SECOND, submitted_at=at(3)),
        Submission("dee.py", INDEPENDENT, submitted_at=at(1)),
        Submission("eve.py", UNRELATED, submitted_at=at(4)),
    ])  # fmt: skip


def test_every_analysed_submission_is_a_node():
    graph = build_graph(batch(), threshold=0.5)
    assert {n.name for n in graph.nodes} == {"ana.py", "ben.py", "cy.py", "dee.py", "eve.py"}


def test_the_three_related_files_form_one_ring():
    graph = build_graph(batch(), threshold=0.5)
    assert [set(r.members) for r in graph.rings] == [{"ana.py", "ben.py", "cy.py"}]


def test_raising_the_threshold_removes_weaker_edges():
    result = batch()
    low, high = build_graph(result, threshold=0.3), build_graph(result, threshold=0.99)
    assert len(high.edges) < len(low.edges)


def test_the_original_is_the_ring_s_likely_source():
    ring = build_graph(batch(), threshold=0.5).rings[0]
    assert ring.source == "ana.py" and ring.source_probability > 0.5
    assert len(ring.tree) == 2


def test_edges_carry_a_class_percentile_and_direction():
    graph = build_graph(batch(), threshold=0.5)
    edge = next(e for e in graph.edges if {e.a, e.b} == {"ana.py", "ben.py"})
    assert edge.percentile >= 0.7  # the ring's 3 pairs are the top 3 of the class's 10
    assert edge.direction.source == "ana.py"


def test_ring_members_are_labelled_on_their_nodes():
    graph = build_graph(batch(), threshold=0.5)
    ring_of = {n.name: n.ring for n in graph.nodes}
    assert ring_of["ana.py"] == ring_of["ben.py"] == 0 and ring_of["eve.py"] is None


def test_conflicting_evidence_leaves_the_ring_source_undetermined():
    """The original is submitted last; one copy is earlier and only lightly disguised."""
    result = analyse_batch([
        Submission("ana.py", ORIGINAL, submitted_at=at(5)),
        Submission("ben.py", DISGUISED, submitted_at=at(0)),
        Submission("cy.py", SECOND, submitted_at=at(2)),
        Submission("eve.py", UNRELATED, submitted_at=at(4)),
    ])  # fmt: skip
    ring = build_graph(result, threshold=0.5).rings[0]
    assert ring.source is None and ring.source_probability < 0.6
