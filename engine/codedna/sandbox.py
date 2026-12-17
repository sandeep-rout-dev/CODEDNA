"""The driver: runs one student's program on every test and reports what it did.

It runs inside the website's sealed area, in a Python of its own for each student, so it
uses the standard library only. A hostile program can change anything here; the page treats
every report as untrusted and measures time itself.

Run as `python -I sandbox.py`, it reads one request from standard input and prints a report
per line. That form is for tests only: outside the sealed area nothing holds a program back.
"""

import ast
import builtins
import gc
import importlib
import io
import json
import os
import random
import shutil
import sys
import tempfile
import types

# Modules that a student's file of the same name can't replace, as in normal Python, where
# they are loaded before the program starts.
CORE = {
    "abc", "builtins", "codecs", "encodings", "errno", "genericpath", "io", "marshal",
    "ntpath", "os", "posix", "posixpath", "site", "stat", "sys", "time", "zipimport",
}  # fmt: skip
MAX_DETAIL = 500
RETURNED_NOTHING = "returned nothing"
PRINTED_INSTEAD = "printed instead of returned: "


def run(request, report):
    """Run every test in the request (JSON). Calls `report` with {"start": i} before test i
    and {"case": i, ...} after it. Stops early when memory or the output limit runs out."""
    asked = json.loads(request)
    folder, home = os.path.realpath(tempfile.mkdtemp()), os.getcwd()
    loaded, recursion = dict(sys.modules), sys.getrecursionlimit()
    path, argv = list(sys.path), list(sys.argv)
    kept = [(builtins, "input", builtins.input), (builtins, "open", builtins.open),
            (io, "open", io.open), (os, "_exit", os._exit),
            (sys, "stdin", sys.stdin), (sys, "stdout", sys.stdout),
            (sys, "stderr", sys.stderr)]  # fmt: skip
    sys.dont_write_bytecode = True
    try:
        for i, test in enumerate(asked["tests"]):
            report(json.dumps({"start": i}))
            case = _Case(i, folder, asked["outputLimit"], report)
            _fresh_files(folder, asked["files"])
            _fresh_modules(folder, loaded)
            start = os.path.join(folder, *asked["main"].split("/"))
            sys.path[:] = [os.path.dirname(start), folder, *path]
            sys.argv[:] = [start]
            os.chdir(os.path.dirname(start))
            random.seed(0)
            try:
                if asked["kind"] == "function":
                    _call(case, start, test)
                else:
                    _program(case, start, test)
            except BaseException as error:  # noqa: BLE001 - whatever a student raises
                case.failed(error)
            finally:
                for module, name, value in kept:
                    setattr(module, name, value)
                sys.setrecursionlimit(recursion)
                os.chdir(home)
            case.send()
            if case.status in ("memory", "output_limit"):
                break
            gc.collect()
    finally:
        sys.path[:], sys.argv[:] = path, argv
        _fresh_modules(folder, loaded)
        shutil.rmtree(folder, ignore_errors=True)


def _fresh_files(folder, files):
    for name in os.listdir(folder):
        there = os.path.join(folder, name)
        if os.path.isdir(there):
            shutil.rmtree(there, ignore_errors=True)
        else:
            os.remove(there)
    for file in files:
        there = os.path.realpath(os.path.join(folder, *file["path"].split("/")))
        if there.startswith(folder + os.sep):
            os.makedirs(os.path.dirname(there), exist_ok=True)
            with open(there, "w", encoding="utf-8", errors="replace", newline="") as out:
                out.write(file["text"])


def _fresh_modules(folder, loaded):
    """Forget the student's modules, and let their files win over the standard library."""
    own = {name.partition(".")[0] for _, folders, files in os.walk(folder)
           for name in folders + files if name.endswith(".py") or name in folders}  # fmt: skip
    for name in list(sys.modules):
        root = name.partition(".")[0]
        if root in own and root not in CORE:
            del sys.modules[name]
        elif name in loaded:
            sys.modules[name] = loaded[name]
    importlib.invalidate_caches()


class _TooMuchOutput(BaseException):
    pass


class _Case:
    """What one test did."""

    def __init__(self, number, folder, limit, report):
        self.number, self.folder, self.limit, self.report = number, folder, limit, report
        self.status, self.output, self.detail, self.path, self.line = "ok", "", "", None, None
        self.sent = False

    def send(self):
        if not self.sent:
            self.sent = True
            self.report(json.dumps({
                "case": self.number, "status": self.status, "output": self.output,
                "detail": self.detail, "path": self.path, "line": self.line,
            }))  # fmt: skip

    def too_much(self, output):
        """Sent at once: a program that catches every exception would never get back here."""
        self.status, self.output = "output_limit", output[: self.limit]
        self.send()
        raise _TooMuchOutput

    def failed(self, error):
        if isinstance(error, _TooMuchOutput):
            return
        self.path, self.line = _where(error, self.folder)
        self.detail = _describe(error)
        if isinstance(error, MemoryError):
            self.status, self.detail, self.path, self.line = "memory", "", None, None
        elif isinstance(error, EOFError):
            self.status = "more_input"
        elif isinstance(error, ModuleNotFoundError) and error.name:
            self.status, self.detail = "missing_module", str(error.name).partition(".")[0]
        else:
            self.status = "error"


def _describe(error):
    name = type(error).__name__
    try:
        text = str(error.msg) if isinstance(error, SyntaxError) else str(error)
    except BaseException:  # noqa: BLE001 - the student's own __str__
        text = ""
    return (f"{name}: {text}" if text else name)[:MAX_DETAIL]


def _where(error, folder):
    """The deepest line in the student's own files."""
    found, at = (None, None), error.__traceback__
    places = []
    while at:
        places.append((at.tb_frame.f_code.co_filename, at.tb_lineno))
        at = at.tb_next
    if isinstance(error, SyntaxError):
        places.append((error.filename, error.lineno))
    for file, line in places:
        if isinstance(file, str) and file.startswith(folder + os.sep) and line:
            found = (file[len(folder) + 1 :].replace(os.sep, "/"), line)
    return found


# ---- the two kinds of assignment ---------------------------------------------------


def _program(case, start, test):
    out = _connect(test, case)
    module = types.ModuleType("__main__")
    main, sys.modules["__main__"] = sys.modules.get("__main__"), module
    try:
        _execute(module, start)
    except SystemExit:
        pass
    finally:
        sys.modules["__main__"] = main
        case.output = case.output or out.text()


def _call(case, start, test):
    asked = ast.parse(test.strip(), mode="eval").body
    name = asked.func.id
    module = types.ModuleType("student_program")
    _connect("")
    problem = None
    try:
        _execute(module, start)
    except BaseException as error:  # noqa: BLE001 - it may still have defined the function
        problem = error
    function = module.__dict__.get(name)
    if not callable(function):
        if problem is not None and not isinstance(problem, SystemExit):
            raise problem
        case.status, case.detail = "missing_function", name
        return
    args = [ast.literal_eval(a) for a in asked.args]
    named = {k.arg: ast.literal_eval(k.value) for k in asked.keywords}
    before = [_shown(a) for a in args]
    out = _connect("", case)
    result = function(*args, **named)
    if result is None:
        printed = out.text().strip()
        first = next((i for i, a in enumerate(args) if isinstance(a, list)), None)
        changed = first is not None and _shown(args[first]) != before[first]
        if printed and not changed:
            case.detail = (PRINTED_INSTEAD + printed)[:MAX_DETAIL]
        elif first is not None:
            result, case.detail = args[first], RETURNED_NOTHING
    case.output = _shown(result)
    if len(case.output) > case.limit:
        case.too_much(case.output)


def _execute(module, start):
    with open(start, encoding="utf-8-sig") as file:
        source = file.read()
    module.__file__ = start
    exec(compile(source, start, "exec", dont_inherit=True), module.__dict__)  # noqa: S102 - this is the sealed area


def _shown(value):
    """A result the way a teacher would type it. Tuples count as lists, and the order of a
    set or dictionary doesn't matter."""
    kind = type(value)
    if kind in (list, tuple):
        return "[" + ", ".join(_shown(v) for v in value) + "]"
    if kind is dict:
        return "{" + ", ".join(sorted(f"{_shown(k)}: {_shown(v)}" for k, v in value.items())) + "}"
    if kind in (set, frozenset) and value:
        return "{" + ", ".join(sorted(_shown(v) for v in value)) + "}"
    return repr(value)


# ---- input and output --------------------------------------------------------------


def _connect(text, case=None):
    """Give the program its input and somewhere to print. Returns the output, which is
    dropped if no case is given."""
    stdin = io.TextIOWrapper(
        io.BytesIO(text.encode("utf-8", "replace")), encoding="utf-8", errors="replace"
    )
    sys.stdin, sys.stdout, sys.stderr = stdin, _Output(), _Output()
    if case:
        sys.stdout = _Output(case.limit, case.too_much)
    real = io.open

    def open(file, mode="r", *more, **named):
        if file in (0, "/dev/stdin") and not isinstance(file, bool):
            return stdin.buffer if "b" in mode else stdin
        return real(file, mode, *more, **named)

    def input(prompt="", /):
        """Like the real one, but the prompt isn't part of the answer."""
        line = sys.stdin.readline()
        if not line:
            raise EOFError("EOF when reading a line")
        return line.removesuffix("\n")

    builtins.input, builtins.open, os._exit = input, open, sys.exit
    for name in ("exit", "quit"):
        setattr(builtins, name, sys.exit)
    return sys.stdout


class _Output(io.TextIOBase):
    """Keeps what is printed, up to a limit. Without `full`, everything is dropped."""

    encoding, errors = "utf-8", "replace"

    def __init__(self, limit=0, full=None):
        self.limit, self.full, self.parts, self.size = limit, full, [], 0
        self.buffer = _Bytes(self)

    def write(self, text):
        if not isinstance(text, str):
            raise TypeError(f"write() argument must be str, not {type(text).__name__}")
        if self.full:
            if self.size + len(text) > self.limit:
                self.full(self.text() + text)
            self.parts.append(text)
            self.size += len(text)
        return len(text)

    def text(self):
        return "".join(self.parts)

    def writable(self):
        return True

    def reconfigure(self, **_):
        pass


class _Bytes(io.RawIOBase):
    """`sys.stdout.buffer`"""

    def __init__(self, output):
        self.output = output

    def write(self, data):
        self.output.write(bytes(data).decode("utf-8", "replace"))
        return len(data)

    def writable(self):
        return True


if __name__ == "__main__":
    answers = sys.stdout
    run(sys.stdin.buffer.read().decode(), lambda line: print(line, file=answers, flush=True))
