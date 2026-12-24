# CodeDNA website

Seven tools for comparing programs, entirely inside the visitor's browser. How it looks is in [`docs/DESIGN.md`](../docs/DESIGN.md); how it works is in [`docs/TOOL_SUITE.md`](../docs/TOOL_SUITE.md) and [`docs/WEBSITE.md`](../docs/WEBSITE.md).

## Run it

Needs Node.js 22 or later.

```bash
cd web
npm install
npm run dev                          # development
npm run build && npm run serve       # the finished site, with its real security headers
```

## Test it

```bash
npm test                             # unit and page tests
npx playwright install chromium firefox webkit
npm run e2e                          # real browsers: scores, journey, privacy, accessibility
```

The Chrome and Edge installed on the computer are tested only when asked for: `INSTALLED=1 npx playwright test --project=edge`.

Two parts can run side by side on two ports: `E2E_PORT=4819 npx playwright test tools --project=firefox`.

Set `CODEDNA_BENCH_DATA` to the benchmark data folder to include the timing test.

## Where things are

| Folder | What it does |
|---|---|
| `src/engine/` | Everything that talks to Python: the worker, the pool of workers, the result types |
| `src/intake/` | Zips, folders and files to submissions; submission times |
| `src/store/` | Saved classes (IndexedDB) and `.codedna` backup files |
| `src/tools/` | One page per tool |
| `src/ui/` | What the tools share: shell, themes, score rings, code editor, heatmap, graph |
| `src/tester/` | The Code Tester and its sealed area |
| `src/pages/`, `src/components/` | The front page, class pages, pairs, reports and text pages; the header, the footer and the account window |
| `src/styles/` | One file for each area. `tokens.css` holds the colours of the three themes |
| `sample/` | The invented sample class |
| `scripts/` | Copies the engine and parsers into the site; builds the sample and the score test |

Scoring, ranking, grouping and the wording of reasons live in `engine/codedna/`, never here.

## After changing the engine

```bash
python web/scripts/build_parity.py   # expected scores for the browser test
python web/scripts/build_sample.py   # the sample class
python web/scripts/build_landing.py  # what the front page shows of the engine
```

If scores change, raise `__version__` in `engine/codedna/__init__.py` (and in `pyproject.toml` and `src/engine/version.ts`), so that saved classes offer to compare again.

## After changing the look

```bash
npm run build && node scripts/build_social.mjs   # the picture shown when someone shares the address, and the phone icon
npm run build && node scripts/record-demo.mjs    # the tour in the README; needs ffmpeg
python scripts/build_font.py                     # the font of the headings; needs fonttools and brotli
```

## Signing up and logging in

The published site has them since 24 December 2026, with a database and keys of its own: see [ACCOUNTS.md](../docs/ACCOUNTS.md). In development and in the tests, invented people stand in for Google and GitHub. `__ACCOUNTS__` in `vite.config.ts` can hide the buttons everywhere.

## Publishing

`vercel.json` holds the build command and the security headers. The Content-Security-Policy is what stops the page from sending data anywhere: on another host, set the same headers.
