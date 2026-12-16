# CodeDNA website

Compares a class's programs entirely inside the visitor's browser. The design is in [`docs/WEBSITE.md`](../docs/WEBSITE.md).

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
npx playwright install chromium firefox
npm run e2e                          # real browsers: scores, journey, privacy, accessibility
```

Set `CODEDNA_BENCH_DATA` to the benchmark data folder to include the timing test.

## Where things are

| Folder | What it does |
|---|---|
| `src/engine/` | Everything that talks to Python: the worker, the pool of workers, the result types |
| `src/intake/` | Zips, folders and files to submissions; submission times |
| `src/store/` | Saved classes (IndexedDB) and `.codedna` backup files |
| `src/pages/`, `src/components/` | The pages |
| `sample/` | The invented sample class |
| `scripts/` | Copies the engine and parsers into the site; builds the sample and the score test |

Scoring, ranking, grouping and the wording of reasons live in `engine/codedna/`, never here.

## After changing the engine

```bash
python web/scripts/build_parity.py   # expected scores for the browser test
python web/scripts/build_sample.py   # the sample class
```

If scores change, raise `__version__` in `engine/codedna/__init__.py` (and in `pyproject.toml` and `src/engine/version.ts`), so that saved classes offer to compare again.

## Publishing

`vercel.json` holds the build command and the security headers. The Content-Security-Policy is what stops the page from sending data anywhere: on another host, set the same headers.
