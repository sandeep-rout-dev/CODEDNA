"""Compare essays and reports by the passages they share.

A text is a list of words, without capitals, punctuation or spacing. Runs of the same words are
found with the tiling that programs use, runs that lie close together are joined to passages, and
the score is the share of the shorter text that is in passages of the other. The three numbers below
were chosen on practice data (bench/answers.py, bench/text.py) and then measured once on the rest.

Left out of the score, and said so: text that everyone was given, the list of references at the
end, and passages in quotation marks.
"""

import re
import unicodedata
from bisect import bisect_left
from collections import Counter
from dataclasses import dataclass, field
from functools import lru_cache
from types import SimpleNamespace

from .fingerprint import K, W, rolling_hashes, token_ids, winnow
from .parsing import SourceError
from .tiling import greedy_string_tiling

SEED = 3  # words: the shortest run that counts, if it is part of a passage
GAP = 12  # words: runs this close together, on both sides, are one passage
LEAST = 12  # words that a passage must have in common
MAX_WORDS = 100_000
BUSY = 60  # times: the same few words, over and over, say nothing and would take minutes to compare
SHORT = 100  # words; below this, chance and the question itself weigh more
MAX_QUOTE = 400  # words: longer than this, a quotation mark was probably never closed

ENDINGS = ("docx", "pdf", "txt", "md")

# Letters that look like Latin ones, from Cyrillic and Greek.
LOOKALIKE = dict(zip("аеорсухіјѕԁһԛԝᴀαενοικρυχνАВЕКМНОРСТУХІЈЅΑΒΕΖΗΙΚΜΝΟΡΤΥΧ",
                     "aeopcyxijsdhqwaaevoikpuxvABEKMHOPCTYXIJSABEZHIKMNOPTYX"))  # fmt: skip
INVISIBLE = "\u200b\u200c\u200d\u2060\ufeff\u180e\u200e\u200f"
OPENERS = {"“": "”", "„": "“”", "«": "»", '"': '"'}
REFERENCES = re.compile(
    r"\W*(\d+\W+)?(references?|reference list|list of references|bibliography|works cited|sources|"
    r"literature cited|citations|संदर्भ|संदर्भ सूची|ग्रंथ सूची)\W*", re.IGNORECASE)  # fmt: skip


@dataclass(frozen=True, slots=True)
class Word:
    text: str
    start: int  # characters from the start of the joined text
    end: int
    line: int  # from 1


@dataclass(frozen=True)
class Passage:
    """Words i to j (exclusive) of each text; some of those in between may differ."""

    a: tuple
    b: tuple
    size: int  # words that are the same
    pieces: tuple  # ((start in a, start in b, length), ...): the words that are the same
    quoted: bool = False


@dataclass(frozen=True)
class TextComparison:
    score: float
    shares: tuple  # of each text's own words, how many are in passages that count
    passages: list  # longest first
    regions: list = field(default_factory=list)  # as a program's comparison has; always empty


@dataclass(frozen=True, eq=False)
class Prose:
    """Everything about one text that comparisons reuse."""

    words: list
    ids: list
    out: bytearray  # 1 for a word that is not the writer's: given to everyone, or a reference
    quoted: bytearray
    skip: bytearray  # `out`, and words that are only repeated over and over
    grams: frozenset  # hashes of every run of SEED words that is the writer's own
    order: tuple  # those hashes by position; 0 where a word of the run is left out
    fingerprints: frozenset  # chooses the pairs of a very large class, as for programs
    files: list  # (name, first line, last line)
    given: int = 0  # words left out because everyone was given them
    references: int = 0
    lookalikes: int = 0  # words in which letters of another alphabet were put right
    invisible: int = 0
    wide: tuple = ()  # positions of characters that JavaScript counts as two
    expanded: object = None  # programs have a second view; texts don't
    program: object = field(default_factory=lambda: SimpleNamespace(removed=()))  # nor code without effect: see direction.py


@lru_cache(4096)
def _kind(char):
    """"w" for a part of a word, "s" for one that is skipped inside it, "n" for writing without
    spaces between words, and "" for anything else."""
    if char in INVISIBLE or char == "\u00ad":
        return "s"
    category = unicodedata.category(char)
    if category[0] not in "LMN":
        return ""
    point = ord(char)
    if (0x0E00 <= point <= 0x0EFF or 0x1000 <= point <= 0x109F or 0x1780 <= point <= 0x17FF
            or 0x3040 <= point <= 0x30FF or 0x3400 <= point <= 0x9FFF or 0x20000 <= point <= 0x3FFFF
            or 0xF900 <= point <= 0xFAFF):  # fmt: skip
        return "n"
    return "w"


def _clean(raw):
    """(the word as it is compared, whether look-alike letters were put right, invisible characters)."""
    shown = [c for c in raw if c not in INVISIBLE and c != "\u00ad"]
    latin = any("a" <= c.lower() <= "z" for c in shown)
    hidden = 0
    if latin:  # in Hindi and others, invisible joiners are part of the spelling
        hidden = sum(c in INVISIBLE for c in raw)
    swapped = latin and any(c in LOOKALIKE for c in shown)
    if swapped:
        shown = [LOOKALIKE.get(c, c) for c in shown]
    text = unicodedata.normalize("NFKC", "".join(shown)).casefold()
    return text.replace("’", "'"), swapped, hidden


def read_words(text):
    """([Word], words with look-alike letters, invisible characters)"""
    words, swapped, hidden, line, at, unspaced = [], 0, 0, 1, 0, 0
    n = len(text)
    while at < n:
        char = text[at]
        kind = _kind(char)
        if kind in ("", "s"):
            line += char == "\n"
            at += 1
            continue
        start = at
        while at < n:
            kind = _kind(text[at])
            if kind == "" and not (text[at] in "'’" and at + 1 < n and _kind(text[at + 1]) == "w"):
                break
            unspaced += kind == "n"
            at += 1
        clean, was_swapped, invisible = _clean(text[start:at])
        if clean:
            swapped += was_swapped
            hidden += invisible
            words.append(Word(clean, start, at, line))
    if unspaced > 0.3 * sum(w.end - w.start for w in words):
        raise SourceError("CodeDNA can't compare this language yet: it is written without spaces between words")
    return words, swapped, hidden


def _quoted(text, words):
    """Which words are inside quotation marks, or in a paragraph that begins with ">"."""
    marked = bytearray(len(words))
    starts = [w.start for w in words]


    def mark(first, last):
        i, j = bisect_left(starts, first), bisect_left(starts, last)
        if 0 < j - i <= MAX_QUOTE:
            marked[i:j] = b"\x01" * (j - i)

    at = 0
    for paragraph in text.split("\n"):
        if paragraph.lstrip().startswith(">"):
            mark(at, at + len(paragraph))
        i, never = 0, set()  # `never`: marks that nothing closes any more in this paragraph
        while i < len(paragraph):
            opener = paragraph[i]
            if opener in OPENERS and opener not in never:
                close = min((c for c in (paragraph.find(x, i + 1) for x in OPENERS[opener]) if c > 0), default=0)
                if close:
                    mark(at + i, at + close)
                    i = close
                else:
                    never.add(opener)
            i += 1
        at += len(paragraph) + 1
    return marked


def _reference_start(text, words):
    """The first word of the list of references: a heading of its own in the text's second half."""
    at, found = 0, None
    for paragraph in text.split("\n"):
        if at > len(text) / 2 and len(paragraph) < 60 and REFERENCES.fullmatch(paragraph):
            found = at
            break
        at += len(paragraph) + 1
    if found is None:
        return len(words)
    return next((i for i, w in enumerate(words) if w.start >= found), len(words))


def prepare_text(files, given=()):
    """`files` is {name: text}, joined in the order of their names; `given` are texts that
    everyone was given. Raises SourceError with a message safe to show."""
    texts, spans, line = [], [], 1
    for name in sorted(files):
        texts.append(files[name])
        last = line + files[name].count("\n")
        spans.append((name, line, last))
        line = last + 1
    text = "\n".join(texts)
    words, swapped, hidden = read_words(text)
    if not words:
        raise SourceError("There are no words in this text")
    if len(words) > MAX_WORDS:
        raise SourceError(f"This text has more than {MAX_WORDS:,} words")
    ids = token_ids(w.text for w in words)
    out = bytearray(len(words))
    known = set()
    for source in given:
        known.update(rolling_hashes(token_ids(w.text for w in read_words(source)[0]), SEED))
    grams = rolling_hashes(ids, SEED)
    for i, h in enumerate(grams):
        if h in known:
            out[i : i + SEED] = b"\x01" * SEED
    from_given = sum(out)
    start = _reference_start(text, words)
    references = len(words) - start
    out[start:] = b"\x01" * references
    skip = bytearray(out)
    often = Counter(grams)
    if grams and max(often.values()) > BUSY:
        for i, h in enumerate(grams):
            if often[h] > BUSY:
                skip[i : i + SEED] = b"\x01" * SEED
    order = tuple(0 if 1 in skip[i : i + SEED] else h for i, h in enumerate(grams))
    own = [h for h in order if h]
    return Prose(
        words, ids, out, _quoted(text, words), skip, frozenset(own), order,
        frozenset(f.hash for f in winnow(rolling_hashes(ids, K), W)) or frozenset(own),
        spans, from_given, references, swapped, hidden,
        wide=tuple(i for i, c in enumerate(text) if ord(c) > 0xFFFF),
    )  # fmt: skip


def _pieces(a, b, tiles):
    """[(start in a, start in b, length, quoted)]: runs cut where a quotation begins or ends."""
    pieces = []
    for t in tiles:
        flags = [a.quoted[t.a + k] or b.quoted[t.b + k] for k in range(t.length)]
        start = 0
        for k in range(1, t.length + 1):
            if k == t.length or flags[k] != flags[start]:
                pieces.append((t.a + start, t.b + start, k - start, bool(flags[start])))
                start = k
    return pieces


def _joined(pieces, gap):
    """Pieces of one kind that follow each other closely on both sides, as passages."""
    passages = []
    for piece in sorted(pieces):
        i, j, _, quoted = piece
        for p in reversed(passages[-8:]):
            x, y, length, same = p[-1]
            if same == quoted and 0 <= i - x - length <= gap and 0 <= j - y - length <= gap:
                p.append(piece)
                break
        else:
            passages.append([piece])
    return passages


def compare_texts(a, b, seed=SEED, gap=GAP, least=LEAST):
    """The result doesn't depend on which text comes first."""
    if (len(b.ids), b.ids) < (len(a.ids), a.ids):
        c = _compare(b, a, seed, gap, least)
        turned = [Passage(p.b, p.a, p.size, tuple((j, i, n) for i, j, n in p.pieces), p.quoted) for p in c.passages]
        return TextComparison(c.score, c.shares[::-1], turned)
    return _compare(a, b, seed, gap, least)


def _possible(a, b):
    """Whether `a` has words enough close together that `b` has too. Without them there can't be a
    passage, and most pairs of a class end here: it is many times quicker than looking for one."""
    theirs, end, words = b.grams, -GAP, 0
    for i, h in enumerate(a.order):
        if h in theirs:
            if i > end + GAP:
                words = 0
            words += i + SEED - max(i, end) if i <= end + GAP else SEED
            end = i + SEED
            if words >= LEAST:
                return True
    return False


def _compare(a, b, seed, gap, least):
    usual = (seed, gap, least) == (SEED, GAP, LEAST)
    if usual and (a.grams.isdisjoint(b.grams) or not _possible(a, b) or not _possible(b, a)):
        return TextComparison(0.0, (0.0, 0.0), [])
    tiles = greedy_string_tiling(a.ids, b.ids, seed, a.skip, b.skip)
    passages, counted = [], 0
    for run in _joined(_pieces(a, b, tiles), gap):
        size, (*_, quoted) = sum(p[2] for p in run), run[0]
        if size < least:
            continue
        passages.append(Passage((run[0][0], run[-1][0] + run[-1][2]), (run[0][1], run[-1][1] + run[-1][2]),
                                size, tuple(p[:3] for p in run), quoted))  # fmt: skip
        counted += 0 if quoted else size
    passages.sort(key=lambda p: (-p.size, p.a, p.b))
    shares = tuple(min(1.0, counted / max(1, len(p.ids) - sum(p.out))) for p in (a, b))
    own = [len(p.ids) - sum(p.out) for p in (a, b)]
    score = shares[0] if own[0] < own[1] else shares[1] if own[1] < own[0] else max(shares)
    return TextComparison(score, shares, passages)


# ---- in words --------------------------------------------------------------------------


def _plural(n, word):
    return f"{n:,} {word}{'' if n == 1 else 's'}"


def _lines(prose, passage):
    first, last = prose.words[passage[0]].line, prose.words[passage[1] - 1].line
    return first, last


def _characters(prose, start, length):
    """Where some words start and end, in characters as JavaScript counts them."""
    first, last = prose.words[start].start, prose.words[start + length - 1].end
    return [first + bisect_left(prose.wide, first), last + bisect_left(prose.wide, last)]


def describe(a, b, comparison, band, percentile=None, standout=None, timeline=None):
    """What the page shows of a pair, like web._detail for programs. `a` and `b` are Prose; they are
    called ⟦A⟧ and ⟦B⟧. `band` turns a score into words."""
    score, (share_a, share_b) = comparison.score, comparison.shares
    counted = [p for p in comparison.passages if not p.quoted]
    quoted = [p for p in comparison.passages if p.quoted]
    reasons = []

    def reason(code, text, spans=()):
        reasons.append({"code": code, "text": text, "a": [_lines(a, p.a) for p in spans],
                        "b": [_lines(b, p.b) for p in spans]})  # fmt: skip

    if counted:
        reason("passages", f"{_plural(len(counted), 'passage')} with the same words "
               f"{'make' if len(counted) > 1 else 'makes'} up {share_a:.0%} of ⟦A⟧ and {share_b:.0%} of ⟦B⟧. "
               f"The longest has {_plural(counted[0].size, 'word')} in common.", counted[:5])  # fmt: skip
    if quoted:
        reason("quoted", f"{_plural(len(quoted), 'more passage' if counted else 'passage')} "
               f"{'are' if len(quoted) > 1 else 'is'} in quotation marks in at least one text. "
               "Quotations are shown, but don't add to the score.", quoted[:5])  # fmt: skip
    for name, prose in (("⟦A⟧", a), ("⟦B⟧", b)):
        if prose.lookalikes or prose.invisible:
            found = []
            if prose.lookalikes:
                found.append(f"{_plural(prose.lookalikes, 'word')} with letters of another alphabet that look the same")
            if prose.invisible:
                found.append(_plural(prose.invisible, "invisible character"))
            reason("disguised", f"{name} has {' and '.join(found)}. They were put right before comparing. "
                   "Some keyboards and PDF files make them by themselves.")  # fmt: skip
    left = [f"{_plural(p.given, 'word')} of {n} that everyone was given" for n, p in (("⟦A⟧", a), ("⟦B⟧", b)) if p.given]
    left += [f"the list of references of {n}" for n, p in (("⟦A⟧", a), ("⟦B⟧", b)) if p.references]
    if left:
        reason("left_out", f"Left out of the comparison: {', '.join(left)}.")
    lengths = [len(p.ids) - sum(p.out) for p in (a, b)]
    if min(lengths) < SHORT:
        reason("short", f"At least one text is short ({_plural(min(lengths), 'word')}). In short answers to the "
               "same question, some of the same words are to be expected.")  # fmt: skip
    elif max(lengths) > 2 * min(lengths) and counted:
        reason("lengths", f"One text is much longer than the other ({lengths[0]:,} and {lengths[1]:,} words). "
               "The score is about the shorter one.")  # fmt: skip
    if percentile is not None:
        reason("class_context", f"This pair scores higher than {percentile:.0%} of the pairs in this class.")
    if standout is not None:
        if standout >= 0.3:
            reason("stands_out", f"This is {standout:.2f} above what these two texts usually score in this class.")
        else:
            reason("usual_for_class", "These texts score about as high against many others in this class, so the "
                   "similarity may simply come from the question.")  # fmt: skip
    if timeline:
        reason("timeline", timeline)
    if not comparison.passages:
        reason("none", f"No passage of both has {LEAST} or more words in common. A text that was written again in "
               "other words, or translated, is not found.")  # fmt: skip

    def shown(passages):
        return [{"a": [_lines(a, p.a)], "b": [_lines(b, p.b)], "size": p.size,
                 "charsA": [_characters(a, i, n) for i, _, n in p.pieces],
                 "charsB": [_characters(b, j, n) for _, j, n in sorted(p.pieces, key=lambda x: x[1])]}
                for p in passages]  # fmt: skip

    return {
        "summary": f"{band(score)} ({score:.2f}) between ⟦A⟧ and ⟦B⟧. "
                   "The evidence below is for a person to review; it is not a judgement.",
        "reasons": reasons, "regions": shown(counted),
        "filesA": [{"path": n, "first": f, "last": t} for n, f, t in a.files],
        "filesB": [{"path": n, "first": f, "last": t} for n, f, t in b.files],
        "signals": {"structure": None, "tokens": score, "added": 0},
        "text": {"shares": [share_a, share_b], "quoted": shown(quoted), "words": lengths},
    }  # fmt: skip
