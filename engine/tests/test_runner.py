"""Running submissions with limits. Only our own programs are run here (trusted)."""

import shutil
import time

import pytest
from programs import BROKEN_C, CRASH, FLOOD, FOREVER, INPUTS, SUM

from codedna.runner import (
    DockerRunner,
    Limits,
    SubprocessRunner,
    UntrustedCodeError,
    toolchain_missing,
)

FAST = Limits(seconds=2, output_bytes=10_000)


def runner():
    return SubprocessRunner(trusted=True, limits=FAST)


@pytest.mark.parametrize("language", list(SUM))
def test_each_language_compiles_once_and_answers_every_input(language):
    if toolchain_missing(language):
        pytest.skip(f"{language} toolchain not installed")
    results = runner().run_many(SUM[language], language, INPUTS)
    assert [(r.status, r.stdout.strip()) for r in results] == [("ok", "6"), ("ok", "5"), ("ok", "4")]


def test_untrusted_code_is_refused_by_the_local_runner():
    with pytest.raises(UntrustedCodeError):
        SubprocessRunner().run_many(SUM["python"], "python", INPUTS)


def test_infinite_loop_times_out_quickly():
    start = time.perf_counter()
    (result,) = SubprocessRunner(trusted=True, limits=Limits(seconds=1)).run_many(
        FOREVER, "python", [""])
    assert result.status == "timeout" and time.perf_counter() - start < 5


def test_output_flood_is_cut_off():
    (result,) = runner().run_many(FLOOD, "python", [""])
    assert result.status == "output_limit" and len(result.stdout) <= FAST.output_bytes


def test_runtime_error_is_reported():
    (result,) = runner().run_many(CRASH, "python", [""])
    assert result.status == "runtime_error" and "IndexError" in result.stderr


@pytest.mark.skipif(shutil.which("gcc") is None, reason="gcc not installed")
def test_compile_error_is_reported_for_every_input():
    results = runner().run_many(BROKEN_C, "c", INPUTS)
    assert {r.status for r in results} == {"compile_error"} and results[0].stderr


def test_program_cannot_see_the_parent_environment():
    import os

    os.environ["CODEDNA_SECRET_FOR_TEST"] = "hunter2"
    try:
        (result,) = runner().run_many(
            "import os\nprint(os.environ.get('CODEDNA_SECRET_FOR_TEST'))\n", "python", [""])
    finally:
        del os.environ["CODEDNA_SECRET_FOR_TEST"]
    assert result.stdout.strip() == "None"


def test_unknown_language_is_refused():
    with pytest.raises(ValueError):
        runner().run_many("x", "cobol", [""])


def test_docker_command_locks_the_container_down():
    command = DockerRunner(limits=Limits(memory_mb=128)).start_command("python", "/tmp/src")
    text = " ".join(command)
    for required in ("--network none", "--read-only", "--cap-drop ALL", "--memory 128m",
                     "--pids-limit", "no-new-privileges", "--user"):
        assert required in text
    assert ":ro" in text  # source mounted read-only


@pytest.mark.skipif(shutil.which("docker") is None, reason="Docker not installed")
def test_docker_runner_end_to_end():
    results = DockerRunner(limits=FAST).run_many(SUM["python"], "python", INPUTS)
    assert [r.stdout.strip() for r in results] == ["6", "5", "4"]
