"""Rolling hash and winnowing."""

from hypothesis import given
from hypothesis import strategies as st

from codedna.fingerprint import MOD, fingerprints, rolling_hashes, winnow

seqs = st.lists(st.integers(0, 5), max_size=60)


def direct_hash(window):
    from codedna.fingerprint import BASE

    h = 0
    for x in window:
        h = (h * BASE + x) % MOD
    return h


@given(seq=seqs, k=st.integers(1, 8))
def test_rolling_hash_equals_direct_hash(seq, k):
    expected = [direct_hash(seq[i : i + k]) for i in range(len(seq) - k + 1)]
    assert rolling_hashes(seq, k) == expected


def test_too_short_sequence_has_no_kgrams():
    assert rolling_hashes([1, 2], 3) == []


def brute_winnow(hashes, w):
    """The textbook definition: in every window pick the rightmost minimum."""
    if not hashes:
        return []
    w = min(w, len(hashes))
    picked, last = [], -1
    for start in range(len(hashes) - w + 1):
        window = hashes[start : start + w]
        best = start + max(i for i, h in enumerate(window) if h == min(window))
        if best != last:
            picked.append((hashes[best], best))
            last = best
    return picked


@given(hashes=st.lists(st.integers(0, 6), max_size=50), w=st.integers(1, 8))
def test_winnowing_matches_its_definition(hashes, w):
    assert [(f.hash, f.position) for f in winnow(hashes, w)] == brute_winnow(hashes, w)


@given(
    a=st.lists(st.sampled_from("ABCDEFG"), max_size=30),
    b=st.lists(st.sampled_from("ABCDEFG"), max_size=30),
    shared=st.lists(st.sampled_from("ABCDEFG"), min_size=19, max_size=40),
    cut_a=st.integers(0, 30),
    cut_b=st.integers(0, 30),
)
def test_shared_run_of_guarantee_length_always_shares_a_fingerprint(a, b, shared, cut_a, cut_b):
    """Winnowing's promise: any run of w + k - 1 = 19 tokens is never missed."""
    left = a[:cut_a] + shared + a[cut_a:]
    right = b[:cut_b] + shared + b[cut_b:]
    hashes = {f.hash for f in fingerprints(left, k=12, w=8)}
    assert hashes & {f.hash for f in fingerprints(right, k=12, w=8)}


def test_winnowing_keeps_far_fewer_hashes_than_kgrams():
    kinds = ["VAR", "ADD", "LIT", "ASSIGN", "CALL", "LOOP", "IF", "{", "}"] * 40
    kinds = kinds[::3] + kinds[1::2]
    assert len(fingerprints(kinds, k=12, w=8)) < len(kinds) / 2
