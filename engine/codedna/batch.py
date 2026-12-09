"""Compare a whole class without comparing every pair in full.

1. Normalise and prepare each submission once.
2. Find patterns most of the class shares; they are ignored as weak evidence.
3. Build an inverted index: fingerprint -> submissions containing it.
4. Only pairs sharing at least `min_shared` rare fingerprints get the full comparison.
"""

import time
from collections import Counter, defaultdict
from dataclasses import dataclass
from datetime import datetime
from itertools import combinations

from .direction import Profile
from .parsing import SourceError, detect_language
from .pipeline import normalise
from .similarity import NOTHING_COMMON, Common, compare, prepare
from .subtree import MIN_SIZE


@dataclass(frozen=True)
class Submission:
    name: str
    source: str
    language: str | None = None  # detected from the file name when missing
    submitted_at: datetime | None = None


@dataclass(frozen=True)
class Pair:
    a: str
    b: str
    comparison: object


@dataclass
class BatchResult:
    pairs: list  # highest score first
    failed: dict  # submission name -> reason it could not be analysed
    total_pairs: int  # pairs among the analysed submissions
    compared: int  # pairs that got the full comparison
    common: Common
    seconds: float
    profiles: dict  # name -> direction.Profile, for graphs and explanations


def analyse_batch(
    submissions, templates=None, min_shared=3, common_fraction=0.5, min_class_size=10
):
    """`templates` maps a language to the starter-code sources for that language.

    Rarity filtering needs `min_class_size` submissions: in a smaller class, "more than
    half the class" can simply be one group of related submissions.
    """
    started = time.perf_counter()
    templates = templates or {}
    prepared, failed, profiles = [], {}, {}
    for sub in submissions:
        language = sub.language or detect_language(sub.name)
        if language is None:
            failed[sub.name] = "Unknown file type"
            continue
        try:
            program = normalise(sub.source, language, templates.get(language, ()))
        except SourceError as error:
            failed[sub.name] = str(error)
            continue
        prepared.append((sub.name, prepare(program)))
        profiles[sub.name] = Profile(sub.name, language, sub.submitted_at, prepared[-1][1])

    common = _find_common(
        [p for _, p in prepared], common_fraction, min_class_size
    )

    index = defaultdict(list)
    for doc, (_, p) in enumerate(prepared):
        for h in p.fingerprints - common.kgrams:
            index[h].append(doc)
    shared = Counter()
    for docs in index.values():
        for pair in combinations(docs, 2):
            shared[pair] += 1

    pairs = [
        Pair(prepared[i][0], prepared[j][0], compare(prepared[i][1], prepared[j][1], common))
        for (i, j), count in shared.items()
        if count >= min_shared
    ]
    pairs.sort(key=lambda p: (-p.comparison.score, p.a, p.b))
    n = len(prepared)
    return BatchResult(
        pairs, failed, n * (n - 1) // 2, len(pairs), common, time.perf_counter() - started, profiles
    )


def _find_common(prepared, fraction, min_class_size):
    """Patterns appearing in more than `fraction` of submissions (in classes big enough)."""
    if len(prepared) < min_class_size:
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
