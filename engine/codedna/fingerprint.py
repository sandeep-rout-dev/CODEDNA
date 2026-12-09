"""k-gram fingerprints: a Rabin-Karp rolling hash, thinned out by winnowing.

Winnowing (Schleimer, Wilkerson and Aiken, 2003) slides a window over the k-gram hashes
and keeps the smallest hash in each window. Two files sharing a run of at least
w + k - 1 tokens are then guaranteed to share a kept fingerprint, yet only about
2 / (w + 1) of all hashes are stored.
"""

from collections import deque
from dataclasses import dataclass
from functools import cache
from zlib import crc32

MOD = (1 << 61) - 1  # a Mersenne prime: a large modulus keeps collisions rare
BASE = 1_000_003
K = 12  # tokens per k-gram, about three statements
W = 8  # window size, so any shared run of 19 tokens is detected


@dataclass(frozen=True, slots=True)
class Fingerprint:
    hash: int
    position: int  # index of the k-gram's first token


@cache
def token_id(kind: str) -> int:
    """A stable number for a token kind (Python's own hash() changes between runs)."""
    return crc32(kind.encode())


def token_ids(kinds):
    return [token_id(k) if isinstance(k, str) else k for k in kinds]


def rolling_hashes(values, k):
    """Hash of every window of k values, each computed in O(1) from the previous one."""
    if k <= 0 or len(values) < k:
        return []
    drop = pow(BASE, k - 1, MOD)  # weight of the value leaving the window
    h = 0
    for x in values[:k]:
        h = (h * BASE + x) % MOD
    out = [h]
    for i in range(k, len(values)):
        h = ((h - values[i - k] * drop) * BASE + values[i]) % MOD
        out.append(h)
    return out


def winnow(hashes, w):
    """Keep the rightmost minimum of every window of w hashes (each position once).

    A deque holds candidate positions with increasing hashes, so each position is pushed
    and popped at most once: O(n) overall.
    """
    if not hashes:
        return []
    w = max(1, min(w, len(hashes)))
    window, picked, last = deque(), [], -1
    for i, h in enumerate(hashes):
        while window and hashes[window[-1]] >= h:  # >= keeps the rightmost of equals
            window.pop()
        window.append(i)
        if window[0] <= i - w:
            window.popleft()
        if i >= w - 1 and window[0] != last:
            last = window[0]
            picked.append(Fingerprint(hashes[last], last))
    return picked


def fingerprints(kinds, k=K, w=W):
    return winnow(rolling_hashes(token_ids(kinds), k), w)
