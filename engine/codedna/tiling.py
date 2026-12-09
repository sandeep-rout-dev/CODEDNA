"""Greedy String Tiling (Wise, 1993), with Karp-Rabin hashing to find matches (RKR-GST).

A *tile* is a run of tokens shared by both files. Longer runs are taken first, and no
token may be in two tiles. Unlike fingerprints, the tiles mark exact matching regions.

Search length `s` starts high and shrinks, so long matches are tiled before short ones
can break them up. At each length the scan repeats until nothing new can be tiled,
which guarantees that no shared run of at least `min_length` unmarked tokens survives.
"""

from collections import defaultdict
from dataclasses import dataclass

from .fingerprint import rolling_hashes, token_ids

FIRST_SEARCH = 32


@dataclass(frozen=True, slots=True)
class Tile:
    a: int  # start in the first sequence
    b: int  # start in the second sequence
    length: int


def greedy_string_tiling(a, b, min_length, marked_a=None, marked_b=None):
    """Tile `a` and `b`; tokens already marked (shared boilerplate) are never used."""
    if min_length < 1:
        raise ValueError("min_length must be at least 1")
    a, b = token_ids(a), token_ids(b)
    ma = bytearray(len(a)) if marked_a is None else bytearray(map(bool, marked_a))
    mb = bytearray(len(b)) if marked_b is None else bytearray(map(bool, marked_b))
    tiles = []
    s = max(min_length, FIRST_SEARCH)
    while True:
        longest, matches = _scan(a, b, ma, mb, s)
        if longest > 2 * s:  # much longer matches exist: look for those first
            s = longest
            continue
        if _mark(matches, ma, mb, tiles):
            continue  # pieces of overlapping matches may still be long enough
        if s > 2 * min_length:
            s //= 2
        elif s > min_length:
            s = min_length
        else:
            return tiles


def _free_runs(marked):
    """runs[i] = number of consecutive unmarked tokens starting at i."""
    runs = [0] * (len(marked) + 1)
    for i in range(len(marked) - 1, -1, -1):
        runs[i] = 0 if marked[i] else runs[i + 1] + 1
    return runs


def _scan(a, b, ma, mb, s):
    """Find maximal matches of at least s unmarked tokens; return (longest, matches)."""
    runs_a, runs_b = _free_runs(ma), _free_runs(mb)
    starts = defaultdict(list)
    for j, h in enumerate(rolling_hashes(b, s)):
        if runs_b[j] >= s:
            starts[h].append(j)
    longest, matches = 0, []
    for i, h in enumerate(rolling_hashes(a, s)):
        if runs_a[i] < s or h not in starts:
            continue
        for j in starts[h]:
            if a[i : i + s] != b[j : j + s]:
                continue  # hash collision
            if i and j and not ma[i - 1] and not mb[j - 1] and a[i - 1] == b[j - 1]:
                continue  # part of a match that starts earlier, found from there
            length = s
            while length < min(runs_a[i], runs_b[j]) and a[i + length] == b[j + length]:
                length += 1
            matches.append((length, i, j))
            longest = max(longest, length)
    return longest, matches


def _mark(matches, ma, mb, tiles):
    """Tile matches longest first, skipping any that overlap an earlier tile."""
    added = False
    for length, i, j in sorted(matches, key=lambda m: (-m[0], m[1], m[2])):
        if any(ma[i : i + length]) or any(mb[j : j + length]):
            continue
        ma[i : i + length] = b"\x01" * length
        mb[j : j + length] = b"\x01" * length
        tiles.append(Tile(i, j, length))
        added = True
    return added
