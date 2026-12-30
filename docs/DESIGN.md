# CodeDNA website: names change, DNA doesn't

**Status:** a light, colourful look came first, on 2026-12-23. It was clear, but much like other sites, so
it was redrawn on 2026-12-24 and again on 2026-12-25. What follows was built on the `premium` branch.
It replaces the look described in [TOOL_SUITE.md](TOOL_SUITE.md); the tools, the
engine and the privacy rules there stay as they are.

## The idea

**Names change. DNA doesn't.** That is what the engine does, so it is also what the site shows. On the
first screen a small program is written again in another language and with another name in it, and the
colour of the whole page changes with it. Only the DNA that winds through the headline stays the same.
A visitor can put their own name in the code. It is all true: the engine reads the same 14 tokens in
all five languages, whatever the name is, and a script checks that whenever the page's facts are made.

## Goals

- Someone who has never heard of code similarity understands it within seconds, by playing with it.
- Light first, with many colours. Two more themes, dark and glow, are a press away and are remembered.
- Every page belongs to the same world: its own bright colour, large words, and a strand of DNA.
- Every page, state and size gets the same care: empty, loading, error, dark, phone, print.

### Not changing
- The engine, its scores, the wording rules (evidence, never a verdict) and every existing feature.
- What leaves the browser: nothing. A name typed on the front page stays there too.

### It has failed if
- It looks like a copy of another site. CodeDNA keeps its own name, logo, colours, words and pictures.
- It invents customers, reviews, awards or numbers. Everything shown of the engine is real.
- Movement can't be stopped, text is hard to read, or the front page gets slow.

## Approaches

| | Trade-off | Outcome |
|---|---|---|
| Fix the first, dark design | Least work; heavy, and hard to read in a video or on a projector | Rejected |
| Light first, a colour for each tool, on white pages | Clear and friendly, but much like other sites | Approved on 2026-12-23, then outgrown |
| White pages with DNA beside the headline, buttons like keys, a third theme | Livelier; the first screen was still a picture to look at, not a thing to use | Its keys, switches and themes were kept |
| **Whole pages of bright colour, giant words with the DNA through them, and the visitor's own name in the code** | The most to draw, and the most to keep readable | **Chosen** |

## Colours

**Seven worlds.** Every tool, page and language has a bright colour that fills whole parts of the page,
with ink on it. `<html data-world>` says which one the visitor is in.

| World | Colour | Where |
|---|---|---|
| violet | `#A18BFF` | Cross-Language Check, Docs, the account, C++ |
| blue | `#58B4FF` | Similarity Check, Benchmarks, C |
| teal | `#37D3DD` | Batch Check and a class |
| pink | `#FF86C0` | Copy Graph, About |
| green | `#34DD9A` | Code Tester, Privacy, Python |
| amber | `#FFD23F` | Explain Match and a pair, JavaScript |
| coral | `#FF7D5C` | Templates, Java |

| Use | Light | Dark | Glow |
|---|---|---|---|
| Page, panel | `#FFFFFF` | `#0C0A14`, `#171424` | `#1C0B2B`, `#2B1341` |
| Text, quiet text | ink `#160A33`, `#574D70` | `#F1EEF9`, `#AEA6C4` | `#FBF1F3`, `#CDB9D3` |
| A world | its bright colour, ink on it | a deep colour of its own, large words in the bright one | the same, a little warmer |
| Main button | ink, white words, a violet edge | white, ink words | coral, plum words |

A world marks a place and never carries a meaning by itself. **Colours with a meaning, the same
everywhere:** structure is violet, token order is teal and behaviour is amber, in all three themes. A score is
never red: it is a reason to look, not an alarm.

**The steps of a strand** show the kinds of tokens: setting a value violet, a number orange, a loop blue,
a comparison pink, adding green, brackets ink. **A name is white:** the score counts that there is one, but
not which.

Text has a contrast of at least 4.5 to 1 in every theme; the browser tests check every page.

## Type

Headings are set in **CodeDNA Display**: our own cut of Hubot Sans, by GitHub, very heavy and narrow.
Hubot Sans writes every zero with a stroke through it, which is hard to read in a score, so our cut has a
plain one, and only the widths and weights that are used. Its licence asks for another name then. Text is
set in Inter and code in IBM Plex Mono. All are free to use and served by the site itself.

## Shape and depth

Only menus and windows that open over the page have a soft shadow. Buttons, cards and panels stand on a flat edge in a darker shade of the
colour around them, and buttons go down when pressed. The page, tab or language that is open is the key
that is down. Anything that is on or off is a switch. Panels are never put inside panels.

Two effects were rebuilt from outside ideas in our own shapes and colours, without their code:
- **The tools swell towards the pointer**, like a dock (`web/src/ui/useDock.ts`). The names always stay, because a
  picture alone doesn't say what a tool does. Not on a touch screen, nor where the row is full.
- **One light runs round the main button of the front page** (`.beam`), and nowhere else: a light that is everywhere
  points at nothing. It stops with the page's pause button.

Both are left out for people who asked for less motion.

## Every screen and every reader

- From a phone 320 pixels wide to a 4K screen nothing is cut off. In windows wider than 1,920 and at
  least 960 pixels high everything grows with them.
- On a phone held sideways the story's picture stays beside the words instead of above them.
- In the high contrast mode of Windows the strand leaves the large words alone, and what is open, chosen or marked is
  drawn in the reader's own highlight colour.
- Names in any alphabet work: letters that join, as in Hindi and Arabic, stay together.

## Movement

- **The strand** turns, swells towards the mouse, and can be spun with a finger. On the first screen half of
  it passes in front of the headline and half behind it, with a thin gap around it so that the letters stay
  clear. Behind the title of every other page it turns when the page opens, and then rests.
- **Another language floods the first screen** with its colour, from the key that was pressed. Until someone
  uses it, it goes on by itself every four seconds.
- **From code to DNA** is told by scrolling: the names fall off the visitor's own code, what stays grows into
  the engine's tree, the tree becomes a row, and the row winds itself into DNA.
- **Another theme** spreads over the page from the button, where the browser can do it.
- The pages about new names, whole classes and privacy slide over each other on a large screen.
- Headings float in word by word, numbers run up, and a new page shifts in from its own side.
- One press of the pause button stops everything that keeps moving. With "reduce motion" switched on nothing
  moves at all: the story then shows each of its pictures at once, and languages change without a flood.

## Pages

**Frame.** A header in the colour of the page, clear at the very top so that the strand passes behind it.
Words on a title's band keep a little of its colour around every letter, so that the strand never touches them.
Its Tools menu, and the one menu on a phone, show every place as a key in its own colour. The footer is
dark in every theme and ends in the name, as wide as the window.

**Front page.** The first screen; a real comparison of two programs that can be changed; one idea in several
languages; from code to DNA; the seven tools; new names, whole classes and privacy; the measured results
with their conditions; the three themes; questions; one last button.

**Tool pages.** The tool tabs, the title on the tool's colour with a strand made from the title's own letters,
then the joined panel: what goes in on the left, the result on the right. On a phone the strand lies under
the title like a ribbon.

**Class pages.** The same panel for the list and its heatmap, a pair and its reasons, and the tests. A pair's
strand is made from its two names. Reports stay plain black on white when printed.

**Account.** A card with the person's letter, name and a strip of bands made from the name, beside the
templates that are kept and how much room is left.

**Text pages.** Docs, About, Privacy and Benchmarks: a title on the page's colour and a readable column. Docs
also shows one short program on its way through the engine, step by step.

## Accounts

The header has **Log in** and **Sign up free**, and a window with Google and GitHub. An email link would need a
domain of our own. Every tool works without an account.

They have been on the published site since 24 December 2026, with a database and keys of its own.
The Privacy page says what an account keeps.

## Speed

What is far below the first screen is left out of the first layout. Half a second later it is laid out, one part after the other. The strand is drawn only
while it can be seen. Together that keeps what a slow phone has to wait for at the start to about a tenth of a second.

## Checks before it goes live

- Unit tests, and the browser tests in Chrome, Edge, Chromium, Firefox and WebKit.
- No accessibility problem on any page, in every theme; the whole journey by keyboard.
- Lighthouse 95 or more on the front page.
- Every page looked at in every theme, on a laptop and on a phone.
