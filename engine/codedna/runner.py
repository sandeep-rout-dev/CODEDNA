"""Run submissions on many inputs, with time, output and (in Docker) resource limits.

Two runners share one interface, `run_many(source, language, inputs) -> [RunResult]`:

- `DockerRunner` is for students' code. Each submission gets a throw-away container
  with no network, a read-only filesystem, capped memory and processes, no Linux
  capabilities and an unprivileged user. See docs/SECURITY.md.
- `SubprocessRunner` runs directly on this machine with time and output limits only.
  It cannot stop file or network access, so it refuses to run unless the caller marks
  the code as trusted: our own test programs, never uploads.
"""

import os
import re
import shutil
import subprocess
import sys
import tempfile
import threading
import time
from dataclasses import dataclass, replace
from pathlib import Path

EXE = "main.exe" if os.name == "nt" else "main"
STDERR_BYTES = 8_000


@dataclass(frozen=True)
class Limits:
    seconds: float = 2.0  # per run, wall clock
    memory_mb: int = 256
    output_bytes: int = 64_000
    compile_seconds: float = 30.0


@dataclass(frozen=True)
class RunResult:
    status: str  # ok | runtime_error | timeout | output_limit | compile_error
    stdout: str
    stderr: str
    exit_code: int | None
    seconds: float


class UntrustedCodeError(RuntimeError):
    """Raised when unisolated execution is requested for code that is not ours."""


def java_class(source):
    found = re.search(r"public\s+(?:(?:final|abstract)\s+)*class\s+(\w+)", source)
    found = found or re.search(r"\bclass\s+(\w+)", source)
    return found.group(1) if found else "Main"


def file_name(language, source):
    return {"python": "main.py", "javascript": "main.js", "c": "main.c", "cpp": "main.cpp",
            "java": f"{java_class(source)}.java"}[language]  # fmt: skip


def commands(language, source, memory_mb, local=True):
    """(compile command or None, run command) for one language."""
    exe = EXE if local else "main"
    run_exe = [f"./{exe}"]  # made absolute before a local run (see SubprocessRunner)
    name = file_name(language, source)
    python = sys.executable if local else "python3"
    return {
        "python": (None, [python, "-I", name]),
        "javascript": (None, ["node", f"--max-old-space-size={memory_mb}", name]),
        "c": (["gcc", "-O2", "-std=c11", name, "-o", exe, "-lm"], run_exe),
        "cpp": (["g++", "-O2", "-std=c++14", name, "-o", exe], run_exe),
        "java": (["javac", "-encoding", "UTF-8", name],
                 ["java", f"-Xmx{memory_mb}m", "-cp", ".", java_class(source)]),
    }[language]  # fmt: skip


def toolchain_missing(language):
    compile_cmd, run_cmd = commands(language, "", 64)
    tool = (compile_cmd or run_cmd)[0]
    return tool != sys.executable and shutil.which(tool) is None


def execute(argv, cwd, stdin_text, seconds, output_bytes, env):
    """Run one process, enforcing a wall-clock limit and an output limit."""
    started = time.perf_counter()
    flags = getattr(subprocess, "CREATE_NO_WINDOW", 0)
    try:
        proc = subprocess.Popen(argv, cwd=cwd, env=env, stdin=subprocess.PIPE,
                                stdout=subprocess.PIPE, stderr=subprocess.PIPE,
                                creationflags=flags)  # fmt: skip
    except OSError as error:
        return RunResult("runtime_error", "", str(error), None, 0.0)
    out, err, flooded = bytearray(), bytearray(), threading.Event()

    def pump(stream, buffer, cap, kill_on_overflow):
        while chunk := stream.read(8192):
            if len(buffer) < cap + 1:
                buffer.extend(chunk[: cap + 1 - len(buffer)])
            if len(buffer) > cap and kill_on_overflow and not flooded.is_set():
                flooded.set()
                proc.kill()

    def feed():
        try:
            proc.stdin.write(stdin_text.encode())
            proc.stdin.close()
        except OSError:
            pass  # the program exited without reading its input

    threads = [
        threading.Thread(target=pump, args=(proc.stdout, out, output_bytes, True), daemon=True),
        threading.Thread(target=pump, args=(proc.stderr, err, STDERR_BYTES, False), daemon=True),
        threading.Thread(target=feed, daemon=True),
    ]
    for t in threads:
        t.start()
    timed_out = False
    try:
        proc.wait(timeout=seconds)
    except subprocess.TimeoutExpired:
        timed_out = True
        proc.kill()
        proc.wait()
    for t in threads:
        t.join(timeout=5)

    if flooded.is_set():
        status = "output_limit"
    elif timed_out:
        status = "timeout"
    elif proc.returncode != 0:
        status = "runtime_error"
    else:
        status = "ok"
    return RunResult(
        status,
        bytes(out[:output_bytes]).decode("utf8", "replace"),
        bytes(err[:STDERR_BYTES]).decode("utf8", "replace"),
        None if timed_out else proc.returncode,
        time.perf_counter() - started,
    )


def _compile_failed(result, count):
    failed = replace(result, status="compile_error")
    return [failed] * count


class SubprocessRunner:
    """Local execution for trusted code only (development and tests)."""

    def __init__(self, trusted=False, limits=Limits()):
        self.trusted = trusted
        self.limits = limits

    def _env(self, workdir):
        keep = ("PATH", "SYSTEMROOT", "WINDIR", "COMSPEC", "PATHEXT")
        env = {k: os.environ[k] for k in keep if k in os.environ}
        env.update(TEMP=workdir, TMP=workdir, HOME=workdir, USERPROFILE=workdir)
        return env

    def run_many(self, source, language, inputs):
        if not self.trusted:
            raise UntrustedCodeError(
                "SubprocessRunner does not isolate code; use DockerRunner for submissions"
            )
        if language not in ("python", "javascript", "c", "cpp", "java"):
            raise ValueError(f"Unsupported language: {language}")
        limits = self.limits
        compile_cmd, run_cmd = commands(language, source, limits.memory_mb)
        with tempfile.TemporaryDirectory(prefix="codedna-run-") as workdir:
            if run_cmd[0].startswith("./"):  # Windows resolves relative programs elsewhere
                run_cmd = [str(Path(workdir, run_cmd[0][2:])), *run_cmd[1:]]
            Path(workdir, file_name(language, source)).write_text(source, encoding="utf8")
            env = self._env(workdir)
            if compile_cmd:
                built = execute(compile_cmd, workdir, "", limits.compile_seconds,
                                limits.output_bytes, env)  # fmt: skip
                if built.status != "ok":
                    return _compile_failed(built, len(inputs))
            return [
                execute(run_cmd, workdir, text, limits.seconds, limits.output_bytes, env)
                for text in inputs
            ]


IMAGES = {
    "python": "python:3.12-slim", "javascript": "node:20-slim", "c": "gcc:13",
    "cpp": "gcc:13", "java": "eclipse-temurin:21-jdk",
}  # fmt: skip


class DockerRunner:
    """One locked-down, throw-away container per submission."""

    def __init__(self, limits=Limits(), docker="docker", lifetime_seconds=300):
        self.limits = limits
        self.docker = docker
        self.lifetime = lifetime_seconds

    def start_command(self, language, source_dir):
        m = self.limits.memory_mb
        return [
            self.docker, "run", "--detach", "--rm",
            "--network", "none",
            "--read-only",
            "--tmpfs", "/work:rw,exec,size=64m,uid=65534,gid=65534",
            "--tmpfs", "/tmp:rw,noexec,size=16m",
            "--memory", f"{m}m", "--memory-swap", f"{m}m",
            "--cpus", "1",
            "--pids-limit", "64",
            "--cap-drop", "ALL",
            "--security-opt", "no-new-privileges",
            "--user", "65534:65534",
            "--volume", f"{source_dir}:/src:ro",
            "--workdir", "/work",
            IMAGES[language], "sleep", str(self.lifetime),
        ]  # fmt: skip

    def _exec(self, container, argv, stdin_text, seconds):
        limited = ["timeout", "-s", "KILL", f"{seconds}s", *argv]
        command = [self.docker, "exec", "-i", container, *limited]
        result = execute(command, None, stdin_text, seconds + 5, self.limits.output_bytes,
                         {k: v for k, v in os.environ.items() if k in ("PATH", "SYSTEMROOT")})
        if result.status == "runtime_error" and result.exit_code in (124, 137):
            return replace(result, status="timeout")
        return result

    def run_many(self, source, language, inputs):
        if language not in IMAGES:
            raise ValueError(f"Unsupported language: {language}")
        compile_cmd, run_cmd = commands(language, source, self.limits.memory_mb, local=False)
        with tempfile.TemporaryDirectory(prefix="codedna-src-") as source_dir:
            Path(source_dir, file_name(language, source)).write_text(source, encoding="utf8")
            started = subprocess.run(self.start_command(language, source_dir), check=False,
                                     capture_output=True, text=True, timeout=120)  # fmt: skip
            if started.returncode != 0:
                raise RuntimeError(f"Could not start sandbox: {started.stderr.strip()}")
            container = started.stdout.strip()
            try:
                self._exec(container, ["cp", "-r", "/src/.", "/work/"], "", 10)
                if compile_cmd:
                    built = self._exec(container, compile_cmd, "", self.limits.compile_seconds)
                    if built.status != "ok":
                        return _compile_failed(built, len(inputs))
                return [self._exec(container, run_cmd, t, self.limits.seconds) for t in inputs]
            finally:
                subprocess.run([self.docker, "rm", "-f", container], check=False,
                               capture_output=True, timeout=60)  # fmt: skip
