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
| In the visitor's browser | The website's Code Tester: Python in Pyodide, JavaScript and TypeScript in QuickJS, C and C++ as WebAssembly | A new Python, JavaScript engine or worker for each student, in a sealed frame with no connections (below); the code never reaches our server |
| `DockerRunner` | C, C++, Java and JavaScript (and Python) on a machine the teacher controls | Throw-away locked-down container |
| `SubprocessRunner` | Our own test programs only | **None beyond limits.** It refuses to run unless the caller passes `trusted=True` |

The public server never runs uploaded code (decision 5). The website runs programs only in the teacher's own browser, and only when the teacher presses **Run tests**.

## The website

The website reads submitted code inside the visitor's browser. It runs it only in the Code Tester, in the sealed area described below.

| Threat | Control |
|---|---|
| Student code or names leave the computer | Nothing in the comparison calls a server, and the Content-Security-Policy blocks every other address, for the page and its workers. A test puts markers in names, files, code and notes and checks every request, also for someone who is logged in |
| Submitted code or names act as part of the page | Shown as text only. The policy also blocks inline scripts |
| A hostile zip | Unpacked size is counted as it unpacks, not read from the zip: 200 MB and 20,000 files at most. Paths are cleaned. The analysis has its own limits (T10) |
| A hostile Word or PDF file | At most 50 MB unpacked and 500 pages. Word's XML is refused if it defines entities, and read without recursion; pdf.js works in its own worker, under a policy that forbids it to run code from the file. Only plain text comes out, and it is shown as text |
| A text made to keep the engine busy | At most 100,000 words. The same few words repeated more than 60 times are not compared |
| A name that is a spreadsheet formula | In an exported spreadsheet, a name or note that begins like a formula gets a `'` in front, so that Excel shows it instead of running it |
| Marks for Moodle or Canvas | Made in the browser and carried over by the teacher. No `'` is added there, because it would become part of a comment; `<`, `>` and `&` in comments for Moodle are escaped, because Moodle shows them as HTML |
| Student code leaving through Find on GitHub | Only chosen lines, shown in full first, by a button that opens GitHub in a new tab. It is not a link, because browsers may load those early. `connect-src` stays `'self'`, and no referrer is sent |
| A passage sent for clearer wording | Shown in full first, by a button, signed in, from this site only. The server passes it to one named company, requires that it isn't kept or used for training, and stores and logs neither it nor the answer |
| Somebody running up the AI's cost | An account, 20 a day, 500 words, a monthly budget on the key, and prepaid credit that isn't refilled |
| Orders hidden in a passage | It is sent as data, and an answer counts only if it has the same number of sentences of a fitting length. It is shown as plain text, and changes nothing until **Use** is pressed |
| A hostile backup file | Plain data only. Every field is checked and copied, unknown fields are dropped, and nothing in it is ever unpickled |
| Someone else uses the same browser | Not prevented: saved classes are open to anyone using that browser profile. The site says so and offers Delete |

### Accounts

One server function (`web/api/index.ts`) handles logging in with Google or GitHub, and the templates people keep. [ACCOUNTS.md](ACCOUNTS.md) has the reasons.

| Threat | Control |
|---|---|
| Student code reaches the server | It accepts only a template, in one exact form, and only when the teacher presses **Keep in my account**. It can't tell whose code a template holds, so the Privacy page asks for starter code only |
| One person reads another's templates | Every query is limited to the logged-in person, and a test tries it with two |
| Another site acts for someone who is logged in | Requests that change something must come from our own address. The cookie is `HttpOnly`, `Secure` and `SameSite=Lax`, and the way back after logging in is fixed |
| An account is taken over through a matching email | Google and GitHub logins with the same email are never joined |
| The database leaks | It holds names, emails and templates. No passwords, IP addresses, browser details or keys of Google or GitHub. A session's code is useless without the server's own secret |
| Someone fills it or floods it | 20 templates of 200 KB for each account, and a limit at the host's firewall of 100 requests a minute from one address |

The engine's steps pass pickles between workers of the same run. `codedna.web` must never be given bytes from a file or a saved class.

The policy needs `'wasm-unsafe-eval'` for Python and the parsers. Ordinary `eval` stays blocked.

## The Code Tester's sealed area

Students' programs run only after the teacher presses **Run tests**, each in a new Python or JavaScript engine of its own (decision 47). JavaScript doesn't run in the browser's own engine but in QuickJS, which is compiled to WebAssembly and sits inside the same seal: a program there sees neither the worker nor the frame. C and C++ are compiled by Clang, and Java by its own compiler and TeaVM, each in a sealed area of its own, which only reads programs and never runs one, so one compiler serves a class. The page hands the compiled bytes on and never runs them. A compiled program reaches only its own memory and a few functions of ours that read the input and take the output.

| Layer | What it does |
|---|---|
| Hidden frame with `sandbox="allow-scripts"` | The browser treats it as another website with no origin: it can't read the site's database, settings, caches or other tabs |
| Its own security policy (`/vendor/<version>/runner.html`) | `connect-src 'none'`, no frames, scripts only from the page itself and from text it was handed (`data:`, because Safari refuses `blob:` in a frame without an origin; neither can fetch anything); set both as a header and in the page, so the development server is sealed too |
| Python's files handed over as bytes | The frame never needs to download anything, so it may contact nothing |
| A worker inside the frame | Can be ended from outside at once: endless loops are stopped after the time limit |
| Memory capped at 512 MB | A patched copy of Pyodide's loader; running out ends that program only |
| Everything that comes out is checked | JSON text only, at most 300 messages of 512,000 characters (twice what an honest program needs), in the right order; outputs cut to 64,000 characters, shown as text with invisible characters marked |
| Judging happens outside | The trusted engine worker judges plain data; the sealed area never sees expected answers or other students |

**Tried against it** (`web/e2e/seal.spec.ts`, Chromium, Firefox and WebKit): `fetch`, `XMLHttpRequest`, WebSocket, EventSource, importing a script, `urllib`, starting another worker, loading a font, opening and deleting the site's database, `localStorage`, `caches`, reaching the parent page, and messaging other tabs. The test server received nothing. A positive control shows the same requests do arrive from a page without the policy. Forged messages can change only that program's own result. Endless loops, huge output, deep recursion and running out of memory each affect only their own program. A frame blocked by an extension is reported within seconds.

**Not covered:**
- A program can notice it is being tested and print the expected answers it guesses. Results show what programs did on these inputs, nothing more.
- A program can use the computer's processor for its time limit, and up to 4 run at once.
- Browser bugs that break out of the sandbox are the browser maker's to fix; keep the browser up to date.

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
