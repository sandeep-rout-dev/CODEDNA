"""Expand C and C++ `#define` macros in the source text, without moving any line.

Macros hide structure (`#define REP(i,n) for (int i = 0; i < n; i++)`), so they are written
out before parsing. Every line keeps its number: an expansion stays on the line where the
macro was used, and line breaks inside its arguments are put back afterwards.

Conditional compilation is not evaluated, and macros using # or ## are left alone.
"""

import re

TOKEN = re.compile(
    r"""(?P<skip>//[^\n]*|/\*.*?\*/|"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*')"""
    r"""|(?P<name>[A-Za-z_]\w*)|(?P<other>\d[\w.]*|\s+|.)""",
    re.DOTALL,
)
DEFINE = re.compile(r"[ \t]*#[ \t]*define[ \t]+(\w+)(\([^)\n]*\))?((?:\\\r?\n|[^\n])*)")
UNDEF = re.compile(r"[ \t]*#[ \t]*undef[ \t]+(\w+)")
MAX_GROWTH = 200_000  # characters an expansion may add before we give up on expanding


class _TooBig(Exception):
    pass


def expand_macros(source):
    """The source with its own macros expanded, or unchanged if that is not possible."""
    if "#" not in source or "define" not in source:
        return source
    try:
        return _expand(source)
    except (_TooBig, RecursionError):
        return source


def _expand(source):
    macros, out, limit = {}, [], len(source) + MAX_GROWTH
    size, position = 0, 0
    chunk = []  # ordinary code since the last directive

    def flush():
        nonlocal size
        text = _replace("".join(chunk), macros, frozenset(), limit)
        chunk.clear()
        size += len(text)
        if size > limit:
            raise _TooBig
        out.append(text)

    while position < len(source):
        end = source.find("\n", position)
        end = len(source) if end < 0 else end + 1
        line = source[position:end]
        if line.lstrip().startswith("#"):
            while line.rstrip("\r\n").endswith("\\") and end < len(source):
                following = source.find("\n", end)
                end = len(source) if following < 0 else following + 1
                line = source[position:end]
            flush()
            define, undef = DEFINE.match(line), UNDEF.match(line)
            if define:
                name, params, body = define.groups()
                body = re.sub(r"\\\r?\n", " ", body)
                body = re.sub(r"//.*|/\*.*?\*/", " ", body).strip()
                names = None if params is None else [p.strip() for p in params[1:-1].split(",")]
                usable = "#" not in body and not (names and "..." in names)
                if usable and body:
                    macros[name] = ([] if names == [""] else names, body)
                else:
                    macros.pop(name, None)
            elif undef:
                macros.pop(undef.group(1), None)
            out.append(line)
            size += len(line)
        else:
            chunk.append(line)
        position = end
    flush()
    return "".join(out)


def _replace(text, macros, hidden, limit):
    """Expand macros in ordinary code; `hidden` names are being expanded already."""
    if not macros:
        return text
    tokens = [(m.lastgroup, m.group()) for m in TOKEN.finditer(text)]
    out, size, i = [], 0, 0
    while i < len(tokens):
        kind, value = tokens[i]
        i += 1
        piece = value
        if kind == "name" and value in macros and value not in hidden:
            params, body = macros[value]
            if params is None:
                piece = _replace(body, macros, hidden | {value}, limit)
            else:
                args, after = _arguments(tokens, i)
                if args is not None and (len(args) == len(params) or (not params and args == [""])):
                    breaks = sum(a.count("\n") for a in args)
                    args = [_replace(a.replace("\n", " ").strip(), macros, hidden, limit)
                            for a in args]  # fmt: skip
                    table = dict(zip(params, args))
                    filled = "".join(table.get(m.group(), m.group()) if m.lastgroup == "name"
                                     else m.group() for m in TOKEN.finditer(body))  # fmt: skip
                    if len(filled) > limit:
                        raise _TooBig
                    piece = _replace(filled, macros, hidden | {value}, limit) + "\n" * breaks
                    i = after
        size += len(piece)
        if size > limit:
            raise _TooBig
        out.append(piece)
    return "".join(out)


def _arguments(tokens, i):
    """Parse `( a , b )` starting at token i: (argument texts, next index) or (None, i)."""
    start = i
    while i < len(tokens) and tokens[i][1].isspace():
        i += 1
    if i >= len(tokens) or tokens[i][1] != "(":
        return None, start
    args, current, depth = [], [], 0
    for j in range(i, len(tokens)):
        value = tokens[j][1]
        if value in ("(", "[", "{"):
            depth += 1
            if depth == 1:
                continue
        elif value in (")", "]", "}"):
            depth -= 1
            if depth == 0:
                args.append("".join(current))
                return args, j + 1
        elif value == "," and depth == 1:
            args.append("".join(current))
            current = []
            continue
        current.append(value)
    return None, start
