# Security review: running submitted code

The Code Tester runs code that strangers upload. This page explains how that is contained and what is still open.

## Threats

| # | Threat | Example |
|---|---|---|
| T1 | Use too much CPU or time | `while True: pass` |
| T2 | Use too much memory | allocate 10 GB |
| T3 | Flood output | print forever, filling the server's memory |
| T4 | Fork bomb | start processes until the machine stalls |
| T5 | Read or change files | read other uploads, secrets or the engine's code |
| T6 | Use the network | attack other machines, send data out, mine cryptocurrency |
| T7 | Escape the sandbox | exploit the kernel or container runtime |
| T8 | Steal secrets from the environment | read API keys from environment variables |
| T10 | Hang the analysis itself, without running | 60 nested list comprehensions doubled the work at every level; now bounded by a step limit, a nesting limit and a cap on how far helpers and macros expand |
| T9 | Leave things behind | files or processes that outlive the run |

## Where code runs

| Runner | Used for | Isolation |
|---|---|---|
| In the visitor's browser (Pyodide, Phase 5) | Python on the public website | The browser's WebAssembly sandbox; the code never reaches our server |
| `DockerRunner` | C, C++, Java and JavaScript (and Python) on a machine the teacher controls | Throw-away locked-down container |
| `SubprocessRunner` | Our own test programs only | **None beyond limits.** It refuses to run unless the caller passes `trusted=True` |

The public server never runs uploaded code (decision 5).

## Controls in `DockerRunner`

| Control | Setting | Stops |
|---|---|---|
| Time limit | `timeout -s KILL` inside the container, plus a host-side limit 5 s longer | T1 |
| Memory | `--memory` and `--memory-swap` set equal (256 MB default) | T2 |
| CPU | `--cpus 1` | T1 |
| Output | Reading stops at 64 KB and the process is killed; stderr kept to 8 KB | T3 |
| Processes | `--pids-limit 64` | T4 |
| Filesystem | `--read-only` root; source mounted read-only; writable 64 MB `/work` and a no-exec 16 MB `/tmp` | T5, T9 |
| Network | `--network none` | T6 |
| Privileges | `--user 65534:65534` (nobody), `--cap-drop ALL`, `no-new-privileges` | T7 |
| Environment | Only the variables the image sets; nothing from the host | T8 |
| Clean-up | `--rm`, a maximum lifetime (`sleep 300`), and `docker rm -f` in a `finally` block | T9 |

`SubprocessRunner` also starts programs with a minimal environment: only `PATH` and a few Windows variables, with temp and home pointing at a throw-away folder. A test checks that a secret set in the parent environment is invisible.

## What is not covered yet

1. **`DockerRunner` has not run here.** Docker is not installed on the development laptop. Its command line is unit-tested (network off, read-only, capabilities dropped and so on), and an end-to-end test runs automatically wherever Docker exists. It must pass before any deployment runs uploads.
2. **Containers share the host kernel.** A kernel exploit could escape (T7). For a public multi-user service, gVisor (`--runtime runsc`) or microVMs (Firecracker) add a stronger boundary. Recommended before any public server-side execution.
3. **Compilation runs untrusted input too.** Compilers have had bugs; compiling happens inside the same container under the same limits, with a 30 s timeout.
4. **Resource exhaustion across many jobs.** One container per submission is limited, but a queue needs its own cap on concurrent containers (Phase 5 job queue).
5. **Judge0-style lessons.** Judge0's CVE-2024-28185 escape came from a symlink in a writable sandbox directory touched by a privileged process. We never run privileged code against `/work`: the host only reads stdout and stderr through `docker exec`.

## Rules for contributors

- Never call `SubprocessRunner(trusted=True)` on anything a user uploaded.
- Any new language must run under the same `DockerRunner` flags.
- Keep limits in `Limits`; don't hard-code bigger values elsewhere.
