# CodeDNA website: the light, colourful look

**Status:** look approved on 2026-12-23 from a moving sample. Built on the `redesign` branch. It
replaces the look described in [TOOL_SUITE.md](TOOL_SUITE.md); the tools, the engine and the
privacy rules there stay as they are.

## Why

The tools worked, but the site looked like a student project beside Grammarly's: a drawing ran
behind the headline, every section was the same dark box, and trying a tool took several clicks.
CodeDNA is now meant for people all over the world, so the site has to look finished on the first
visit, on a laptop and on a phone.

## Goals

- A visitor sees two programs being compared before scrolling.
- Light first, with many colours. Dark stays one press away and is remembered.
- One joined panel on every tool page: code on the left, the score on the right.
- Every page, state and size gets the same care: empty, loading, error, dark, phone, print.

### Not changing
- The engine, its scores, the wording rules (evidence, never a verdict) and every existing feature.
- What leaves the browser: nothing. The security policy stays as strict as it is.

### It has failed if
- It looks like a copy of Grammarly. CodeDNA keeps its own name, logo, colours, words and pictures.
- It invents customers, reviews, awards or numbers. Everything shown of the engine is real.
- Movement can't be stopped, text is hard to read, or the front page gets slow.

## Approaches

| | Trade-off | Outcome |
|---|---|---|
| A. Fix the dark design | Least work; stays heavy, and hard to read in a video or on a projector | Rejected |
| B. Light first, one strong colour | Clean, but close to Grammarly's own look | First sample |
| **C. Light first, a colour for each tool** | More colours to keep in order; lively and its own | **Chosen** |

## Colours

| Use | Light | Dark |
|---|---|---|
| Page, panel | `#FFFFFF` | `#0B0F14`, `#131A22` |
| Text, quiet text | `#0E1620`, `#4D5B68` | `#E8EEF3`, `#A3B0BC` |
| Main button | violet to teal, `#5B47D6` to `#0A7A96`, white text | the same |
| Links and focus | `#4A37C0` | `#B8ADFF` |

**A colour for each tool:** Similarity blue, Cross-Language violet, Batch teal, Copy Graph pink,
Code Tester green, Explain amber, Templates coral. It marks the tool's icon, tab and card.
Elsewhere the same colours are decoration and never carry a meaning by themselves.

**Colours with a meaning, the same everywhere:** structure is violet, token order is teal and
behaviour is amber. A score is never red: it is a reason to look, not an alarm.

Text has a contrast of at least 4.5 to 1 in both themes; the browser tests check every page.

## Type

Figtree for headings (heavy, tight), Inter for text, IBM Plex Mono for code. All three are free to
use and served by the site itself.

## Shape and depth

Panels have 18 px corners, one thin border and one soft shadow. Buttons and fields have 10 px
corners. Panels are never put inside panels: parts of a panel are divided by a line.

## Movement

- Labels with bits of code float beside the headline, examples in several languages slide past, the
  score rings fill, and sections rise a little when they come into view.
- One press of the pause button stops everything that keeps moving.
- With "reduce motion" switched on, nothing moves at all.

## Pages

**Frame.** A header that stays at the top: logo, a Tools menu with all seven tools, the other pages,
the theme button, and the account buttons. On a phone the pages go into a menu. A footer with the
tools, the pages and the project's links.

**Front page.** Headline and a working comparison directly under it; one idea in several languages;
the seven tools as cards that slide; three things that matter (new names, whole classes, privacy);
how code becomes DNA, with the engine's real output; the measured results with their conditions;
questions; one last button.

**Tool pages.** The tool tabs, a centred title, then the joined panel. The result column shows the
level in words, the rings, their parts and the reasons. Before a comparison it shows the empty
rings, so that the visitor knows what to expect.

**Class pages.** The same joined panel for the list and its heatmap, a pair and its reasons, and the
tests. Reports stay plain black on white when printed.

**Text pages.** Docs, About, Privacy and Benchmarks: a centred title and a readable column.

## Accounts

The header has **Log in** and **Sign up free**, and a window with Google, GitHub or an email link.
Every tool works without an account.

The published site has no server that could sign anyone in yet. So these buttons show in development
and in the tests, and stay off the published site until signing in really works. Then the Privacy
page has to say what an account keeps.

## Checks before it goes live

- Unit tests, and the browser tests in Chrome, Edge, Chromium, Firefox and WebKit.
- No accessibility problem on any page, in both themes; the whole journey by keyboard.
- Lighthouse 95 or more on the front page.
- Every page looked at in both themes, on a laptop and on a phone.
