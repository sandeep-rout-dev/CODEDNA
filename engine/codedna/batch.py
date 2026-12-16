"""Compare a whole class.

1. Normalise and prepare each submission once.
2. Optionally (`common_fraction`), ignore patterns most of the class shares. Off by default:
   on all three benchmark datasets it lowered accuracy, because it cannot tell code
   everyone was given from code everyone copied. Starter files (`templates`) are exact.
3. If the class has at most `max_full_pairs` pairs, compare every pair in full.
4. Otherwise build an inverted index (fingerprint -> submissions containing it) and only
   compare pairs sharing at least `min_shared` rare fingerprints.

Benchmark note: with the index alone (and 3 shared fingerprints required) 81% of IR-Plag's
plagiarised pairs were never compared, so full comparison is the default at class size.
"""

import os
import time
from bisect import bisect_left
from collections import Counter, defaultdict
from concurrent.futures import ProcessPoolExecutor
from dataclasses import dataclass, replace
from datetime import datetime
from itertools import combinations

from .direction import Profile
from .parsing import SourceError, detect_language
from .pipeline import normalise, normalise_many
from .similarity import NOTHING_COMMON, Common, compare, prepare
from .subtree import MIN_SIZE


@dataclass(frozen=True)
class Submission:
    name: str
    source: str | dict  # one file's text, or {file name: text} for a multi-file project
    language: str | None = None  # detected from the file name(s) when missing
    submitted_at: datetime | None = None


@dataclass(frozen=True)
class Pair:
    a: str
    b: str
    comparison: object
    standout: float | None = None  # score above what these files usually score in the class


@dataclass
class BatchResult:
    pairs: list  # the pair that stands out most first (highest score first in small groups)
    failed: dict  # submission name -> reason it could not be analysed
    total_pairs: int  # pairs among the analysed submissions
    compared: int  # pairs that got the full comparison
    common: Common
    seconds: float
    profiles: dict  # name -> direction.Profile, for graphs and explanations
    method: str = "all pairs"  # or "fingerprint index"

    def to_review(self):
        """Pairs worth a person's time: a real score that is also unusual for this class.

        On small tasks most honest answers look alike, so a raw score flags about half of
        them. In groups too small to have a "usual", the score alone decides.
        """
        return [p for p in self.pairs if p.comparison.score >= REVIEW_SCORE
                and (p.standout is None or p.standout >= REVIEW_STANDOUT)]  # fmt: skip

    def percentile(self, score):
        """Share of all pairs in this class (compared or not) that score lower."""
        if not hasattr(self, "_sorted"):
            uncompared = self.total_pairs - self.compared
            self._sorted = sorted([0.0] * uncompared + [p.comparison.score for p in self.pairs])
        return bisect_left(self._sorted, score) / max(1, len(self._sorted))


MAX_FULL_PAIRS = 50_000  # about 316 submissions; roughly a minute on a laptop
DEFAULT_MIN_SHARED = 1
MIN_STANDOUT_CLASS = 5  # fewer submissions than this have no "usual" score
# Chosen on development data only (bench/hidden_copy.py --cases dev).
REVIEW_STANDOUT = 0.30
REVIEW_SCORE = 0.30


def analyse_batch(
    submissions, templates=None, min_shared=DEFAULT_MIN_SHARED, common_fraction=None,
    min_class_size=10, max_full_pairs=MAX_FULL_PAIRS, workers=None, parallel_from=2_000,
    thorough=False,
):
    """`templates` maps a language to the starter-code sources for that language.

    Rarity filtering needs `min_class_size` submissions: in a smaller class, "more than
    half the class" can simply be one group of related submissions.
    """
    started = time.perf_counter()
    prepared, failed, profiles = [], {}, {}
    starter = [(src, lang) for lang, sources in (templates or {}).items() for src in sources]
    for sub in submissions:
        try:
            program, profiles[sub.name] = prepare_submission(sub, starter, thorough)
        except ValueError as error:  # SourceError included
            failed[sub.name] = str(error)
            continue
        prepared.append((sub.name, program))

    programs = [p for _, p in prepared]
    common = _find_common(programs, common_fraction, min_class_size)
    method, chosen = choose_pairs(programs, common, min_shared, max_full_pairs)
    comparisons = _compare_all(programs, chosen, common, workers, parallel_from)
    return finish(prepared, failed, profiles, chosen, comparisons, common, method,
                  time.perf_counter() - started)  # fmt: skip


def prepare_submission(sub, starter, thorough=False):
    """(Prepared, Profile) for one submission; ValueError with a message safe to show if it
    cannot be analysed. `starter` is a list of (source, language) pairs."""
    try:
        if isinstance(sub.source, dict):
            program = normalise_many(sub.source, sub.language, starter, thorough)
        else:
            language = sub.language or detect_language(sub.name)
            if language is None:
                raise SourceError("Unknown file type")
            program = normalise(sub.source, language, starter, thorough)
        prepared = prepare(program)
    except RecursionError:
        raise SourceError("Code is too deeply nested to analyse") from None
    return prepared, Profile(sub.name, program.language, sub.submitted_at, prepared)


def choose_pairs(prepared, common, min_shared=DEFAULT_MIN_SHARED, max_full_pairs=MAX_FULL_PAIRS):
    """(method, list of index pairs to compare). The same input always gives the same list."""
    n = len(prepared)
    if n * (n - 1) // 2 <= max_full_pairs:
        return "all pairs", list(combinations(range(n), 2))
    return "fingerprint index", _candidates(prepared, common, min_shared)


def finish(prepared, failed, profiles, chosen, comparisons, common, method, seconds):
    """Rank the compared pairs. `prepared` holds (name, Prepared) in class order."""
    n = len(prepared)
    pairs = [Pair(prepared[i][0], prepared[j][0], c) for (i, j), c in zip(chosen, comparisons)]
    if n >= MIN_STANDOUT_CLASS:
        pairs = _with_standout(prepared, chosen, pairs)
    pairs.sort(key=lambda p: (-(p.standout or 0.0), -p.comparison.score, p.a, p.b))
    return BatchResult(
        pairs, failed, n * (n - 1) // 2, len(pairs), common, seconds, profiles, method
    )


def _with_standout(prepared, chosen, pairs):
    """Compare each score with the two files' own averages against the whole class.

    Pairs the index never compared count as 0. The higher average is used: a file that
    resembles everyone is weak evidence, however its partner looks.
    """
    totals = [0.0] * len(prepared)
    for (i, j), pair in zip(chosen, pairs):
        totals[i] += pair.comparison.score
        totals[j] += pair.comparison.score
    others = len(prepared) - 1
    return [replace(p, standout=p.comparison.score - max(totals[i], totals[j]) / others)
            for (i, j), p in zip(chosen, pairs)]  # fmt: skip


_WORK = {}


def _start_worker(programs, common):
    _WORK["programs"], _WORK["common"] = programs, common


def _compare_chunk(chunk):
    programs, common = _WORK["programs"], _WORK["common"]
    return [compare(programs[i], programs[j], common) for i, j in chunk]


def _compare_all(programs, chosen, common, workers, parallel_from):
    """Compare the chosen pairs, across CPU cores when there are enough of them.

    Each worker receives the prepared class once (at start-up), not once per pair.
    """
    workers = workers or os.cpu_count() or 1
    if workers <= 1 or len(chosen) < parallel_from:
        return [compare(programs[i], programs[j], common) for i, j in chosen]
    size = max(1, len(chosen) // (workers * 4))
    chunks = [chosen[k : k + size] for k in range(0, len(chosen), size)]
    with ProcessPoolExecutor(workers, initializer=_start_worker,
                             initargs=(programs, common)) as pool:  # fmt: skip
        return [c for part in pool.map(_compare_chunk, chunks) for c in part]


def _candidates(prepared, common, min_shared):
    """Pairs sharing at least `min_shared` rare fingerprints, via an inverted index."""
    index = defaultdict(list)
    for doc, p in enumerate(prepared):
        views = p.fingerprints | (p.expanded.fingerprints if p.expanded else frozenset())
        for h in views - common.kgrams:
            index[h].append(doc)
    shared = Counter()
    for docs in index.values():
        for pair in combinations(docs, 2):
            shared[pair] += 1

    def enough(i, j, count):
        # Short programs have few fingerprints, so they need fewer in common.
        sizes = (len(prepared[i].fingerprints), len(prepared[j].fingerprints))
        return count >= min(min_shared, *sizes)

    return sorted(pair for pair, count in shared.items() if enough(*pair, count))


def _find_common(prepared, fraction, min_class_size):
    """Patterns appearing in more than `fraction` of submissions (in classes big enough)."""
    if fraction is None or len(prepared) < min_class_size:
        return NOTHING_COMMON
    kgram_count, subtree_count = Counter(), Counter()
    for p in prepared:
        kgram_count.update(set(p.kgrams))
        subtree_count.update({e.hash for e in p.tree.entries if e.size >= MIN_SIZE})
    limit = fraction * len(prepared)
    return Common(
        frozenset(h for h, c in kgram_count.items() if c > limit),
        frozenset(h for h, c in subtree_count.items() if c > limit),
    )
