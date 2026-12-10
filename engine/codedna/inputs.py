"""Generate program inputs from a small specification, one field per line:

    n: int 1..100          an integer
    xs: int[n] -1000..1000 n integers on one line (n must be defined above)
    name: word 1..10       lowercase letters, length 1 to 10

The first two inputs are edge cases (every field at its minimum, then its maximum); the
rest are random but reproducible from the seed.
"""

import random
import re
import string
from dataclasses import dataclass

MAX_ABS = 10**9
MAX_ITEMS = 100_000
LINE = re.compile(r"^(\w+)\s*:\s*(int|word)(?:\[(\w+)\])?\s+(-?\d+)\s*\.\.\s*(-?\d+)$")


class SpecError(ValueError):
    """The specification is invalid; the message is safe to show to a user."""


@dataclass(frozen=True)
class Field:
    name: str
    kind: str  # "int" or "word"
    count: str | None  # name of the field holding the length, for int[n]
    low: int
    high: int


def parse_spec(text):
    fields, seen = [], {}
    for number, raw in enumerate(text.strip().splitlines(), 1):
        line = raw.strip()
        if not line:
            continue
        match = LINE.match(line)
        if not match:
            raise SpecError(f"Line {number}: expected 'name: int 1..10', 'name: int[n] 1..10' "
                            "or 'name: word 1..10'")  # fmt: skip
        name, kind, count, low, high = match.groups()
        low, high = int(low), int(high)
        if name in seen:
            raise SpecError(f"Line {number}: '{name}' is defined twice")
        if low > high:
            raise SpecError(f"Line {number}: {low}..{high} is empty")
        if max(abs(low), abs(high)) > MAX_ABS:
            raise SpecError(f"Line {number}: values must stay within ±{MAX_ABS}")
        if kind == "word" and (low < 0 or high > 1000 or count):
            raise SpecError(f"Line {number}: a word's length must be between 0 and 1000")
        if count is not None:
            size = seen.get(count)
            if size is None or size.kind != "int" or size.count is not None:
                raise SpecError(f"Line {number}: '{count}' must be a single int defined above")
            if size.low < 0:
                raise SpecError(f"Line {number}: '{count}' cannot be negative")
            if size.high > MAX_ITEMS:
                raise SpecError(f"Line {number}: '{count}' allows too large an input "
                                f"(at most {MAX_ITEMS:,} items)")  # fmt: skip
        field = Field(name, kind, count, low, high)
        fields.append(field)
        seen[name] = field
    if not fields:
        raise SpecError("The specification is empty")
    return fields


def _render(fields, pick):
    values, lines = {}, []
    for f in fields:
        if f.kind == "word":
            size = pick(f.low, f.high)
            lines.append("".join(pick.letter() for _ in range(size)))
        elif f.count is None:
            values[f.name] = pick(f.low, f.high)
            lines.append(str(values[f.name]))
        else:
            lines.append(" ".join(str(pick(f.low, f.high)) for _ in range(values[f.count])))
    return "\n".join(lines) + "\n"


class _Edge:
    def __init__(self, highest):
        self.highest = highest

    def __call__(self, low, high):
        return high if self.highest else low

    def letter(self):
        return "z" if self.highest else "a"


class _Random:
    def __init__(self, seed):
        self.rng = random.Random(seed)

    def __call__(self, low, high):
        return self.rng.randint(low, high)

    def letter(self):
        return self.rng.choice(string.ascii_lowercase)


def generate(spec, count, seed=0):
    fields = parse_spec(spec)
    pickers = [_Edge(False), _Edge(True)][:count]
    rng = _Random(seed)
    pickers += [rng] * (count - len(pickers))
    return [_render(fields, p) for p in pickers]
