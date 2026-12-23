# CodeDNA website as a tool suite: design (Phase 5, second pass)

**The look described here was replaced on 2026-12-23: see [DESIGN.md](DESIGN.md).** The tools, the stack and the rest still hold.

**Status:** direction B ("Sequencer") picked on 2026-12-18. Wireframes and both design systems:
the design canvas "CodeDNA website: two design directions". Copy Graph arrows and the stack below
follow the recommendations given with that pick. Built on the `tool-suite` branch; plan in [TOOL_SUITE_PLAN.md](TOOL_SUITE_PLAN.md).

## Why

The brief (Phase 5) asks for a website that feels as smooth and organised as Grammarly's tool
pages: a row of tool tabs with icons, a big headline, and a two-panel workspace with input on the
left and a result on the right, with a score gauge and a coloured legend. The first website was
built as one teacher workflow (upload a class, review it). It works, and everything it does stays,
but it is not the tool suite the brief describes.

## Goals

- Seven tools, each with its own page and the same two-panel layout:
  Similarity Check, Cross-Language Check, Batch Check, Copy Graph, Code Tester, Explain Match,
  Templates.
- A landing page with a live demo, an animated "DNA" pipeline, real benchmark numbers and a FAQ.
- Docs, About and Privacy pages; Benchmarks restyled with charts; the PDF report restyled.
- Direction B's look, dark first with a light theme, purposeful motion that respects reduced
  motion, Lighthouse 95+ on the landing page.

### Not changing
- The engine, its scores and the review list. Privacy: nothing leaves the browser.
- Every existing feature: saved classes, marks and notes, backups, the sample class, the Code
  Tester's sealed area, reports. Old addresses (`#/new`, `#/class/...`) keep working.
- Wording rules: evidence, not verdicts; the banned words; no estimated source of a group.

### It has failed if
- A page looks like a student project, or like a copy of Grammarly.
- Anything that works on the live site today stops working, or any student data is sent anywhere.
- A score is shown as an alarm (red), or an arrow says who copied whom.

## Approaches

| | Trade-off | Outcome |
|---|---|---|
| A. Restyle the current pages only | Quick; still one workflow, no tool pages, no two-file check | Rejected: not what the brief asks |
| **B. New shell and tool pages over the same engine and store** | Larger; every current feature is reused inside the tools | **Chosen** |
| C. Rewrite in Next.js | Matches the brief's suggested stack; the site has no server, so Next adds nothing and risks the strict security policy | Rejected |

## Decisions

**Look (direction B).** Tokens from the design canvas: page `#0B0F14`, panel `#131A22`, raised
`#1A232D`, ink `#E8EEF3`, muted `#93A1AE`, line `#253141`; signals: structure violet `#9D8CFF`,
token order cyan `#45C6E6`, behaviour amber `#F2A33A` (light theme: `#5B47D6`, `#0A7A96`,
`#A85F00` on `#F4F6F8`). Space Grotesk for headings, Inter for text, IBM Plex Mono for code, all
served from the site. Pills for tabs and buttons, 16 px panel corners, depth from panel shades.
No red for scores. Dark is the default; the toggle remembers the choice; the system setting is
used until then.

**Stack.** Keep React 19 and Vite. Add Tailwind CSS (v4, build-time only), Framer Motion for
motion (`MotionConfig reducedMotion="user"`), CodeMirror 6 for code (small, and works under the
site's security policy; Monaco was rejected: several MB and harder to fit that policy),
Cytoscape.js for the Copy Graph, and fonts from `@fontsource` packages.

**Gauge.** Three rings: structure (outer), token order (middle), behaviour (inner, only when it
was tested). The number in the middle is the engine's score. The engine's `structure` signal is
"Structure"; its `tiling` and `fingerprints` signals together are "Token order" (their weighted
mean). Behaviour is "same output on N of M inputs".

**Copy Graph arrows.** Groups come from the engine as now. An arrow points from the earlier to the
later submission only when both submission times are known, and is labelled "submitted earlier".
No estimate of who copied whom (decision 22).

**Two-file tools.** Similarity and Cross-Language Check compare two programs as a class of two,
through a new engine call that also returns the signals. Pasted code needs its language: detected
from the text where clear, and always shown in a menu the person can change. Cross-Language Check
requires two different languages and links matching blocks across both files.

**Behaviour.** For two Python programs, "Test behaviour" makes inputs from a description (as the
Code Tester does) or uses typed ones, runs both in the sealed area and counts equal outputs. Other
languages say plainly that only Python can run in the browser.

**Batch Check** is today's class flow (zip or folder, names, times, starter code, compare) and its
results, restyled, plus a class heatmap and filters. Saved classes appear here. A class's other
views (Copy Graph, Code Tester, Explain Match) open with that class chosen.

**Templates.** Starter files are saved in the browser (a new store) and offered by Batch Check.
A preview shows which lines of one submission they remove.

**Landing page.** Hero with "Try the live demo" and "Check a class"; the live demo is the
Similarity Check with two sample programs; "How it works" animates one program through code,
syntax tree, neutral tokens, fingerprints and score; the three benchmark claims from
`BENCHMARKS.md` with their conditions; tool cards; FAQ; the privacy promise.

**Routes.** `#/` landing; `#/tools/similarity`, `/cross-language`, `/batch`, `/graph`, `/tester`,
`/explain`, `/templates`; `#/benchmarks`, `#/docs`, `#/about`, `#/privacy`. Class pages keep
their addresses and become Batch Check's results. `#/new` opens Batch Check.

## Left to the builder
Exact spacing and motion timings within the design system's rules; empty, loading and error
states for every tool, following the wireframes' notes; chart style on the Benchmarks page.
