# Decision log

| # | Decision | Why | Status |
|---|---|---|---|
| 1 | Project lives in `CODEDNA/` inside this repository | Matches the existing one-folder-per-project layout | Done |
| 2 | Cross-language is a headline strength, never a "first" or "only" claim | Codequiry already advertises it | Approved |
| 3 | Direction must beat a timestamp-only baseline | Dolos already does timestamp direction | Approved |
| 4 | Behavioural evidence focuses on shared rare mistakes | Correct programs all give the same outputs | Approved |
| 5 | Public site runs Python in the browser only; C, C++ and Java run locally in a container | Avoids running strangers' code on our server | Approved |
| 6 | Skip AI-code detection and web search | Costly, and already offered by competitors | Approved |
| 7 | All loops become counting `LOOP`s; `switch` becomes an if chain | Makes common loop rewrites invisible | Done |
| 8 | Dead-code removal is conservative | Deleting live code would create false evidence | Done |
| 9 | Starter code is matched on exact tokens, in runs of 10 | Structural matching would delete students' own work | Done |
| 10 | Files over 1 MB or 500 syntax levels are refused | Protects the server from hostile uploads | Done |
| 11 | CodeDNA work moves to its own git worktree, `CSE-Projects-codedna` | Another session switched the shared folder's branch mid-phase | Done |
| 12 | Score = 0.45 tiling + 0.45 structure + 0.10 fingerprints | Equal weight to in-order and reorder-proof evidence; provisional until Phase 6 | Done |
| 13 | Patterns in more than half of a class (5+ submissions) are ignored | Code everyone writes is weak evidence | Done |
| 14 | No score threshold is shown as a verdict yet | Blind translations score 0.14-0.44, so thresholds need calibration | Done |
| 15 | Direction = timestamps (1.0) + no-effect code (0.8 each, ±3) + extra material; confidence capped at 95%, undetermined below 60% | Code evidence can outweigh a misleading timestamp | Done |
| 16 | Ring source uses the same 60% bar as a single pair | A 53% coin-flip was shown as an answer | Done |
| 17 | Rarity filtering needs at least 10 submissions | In a class of 5, one ring of 3 was treated as "common code" and erased | Done |
| 18 | Explanations are rule-based and checked against a list of banned verdict words | Evidence, not verdicts | Done |
| 19 | Uploads run only in `DockerRunner` (no network, read-only, capped memory and processes, unprivileged); the local runner needs `trusted=True` | A timeout alone doesn't stop file, network or fork-bomb abuse | Done |
| 20 | Behaviour evidence counts only shared *wrong* answers, weighted by −log₂ of their share of the class | Every correct solution gives the same output | Done |
| 21 | Without teacher answers, a majority answer is used only in classes of 5+ | A pair in a tiny class would define "correct" by itself | Done |
| 22 | Direction is shown as a submission timeline plus observed evidence, not a "who copied" estimate | Benchmark: it matched "earliest is original" exactly (Phase 0 rule) | Done |
| 23 | Dropped the "later version has more unmatched code" direction signal | True for only 39% of 355 IR-Plag pairs | Done |
| 24 | Short programs: size-scaled minimum matches; a signal that can't apply is left out | Identical short programs scored 0 | Done |
| 25 | Classes up to 50,000 pairs are compared in full; above that the index needs one shared fingerprint | The index skipped 81% of IR-Plag's plagiarised pairs | Done |
| 26 | Common-code filter is off by default (opt-in); starter files are the exact way to exclude code | It lowered AUC on all three datasets | Done |
| 27 | Thresholds are chosen on ConPlag's training split only; AUC is the headline metric | No tool sees its test answers; AUC needs no threshold | Done |
| 28 | Score weights are 0.15 tiling, 0.50 structure, 0.35 fingerprints, 0 shapes | Fitted on ConPlag training pairs; most balanced within 0.005 AUC of the best. Replaces decision 12 | Done |
| 29 | Writing `sum`/`max`/`min` out as loops is opt-in | It made an independent solution score 0.72; false accusations are worse than misses | Done |
| 30 | Large pieces of starter code (20+ nodes) are also removed by shape | Catches renamed starter code and starter code in another language | Done |
| 31 | Function assignments support Python and JavaScript only | Other languages need parameter types to build a harness | Done |
| 32 | XLCoST is the unseen test set and must not be used for tuning | Keeps one honest check of cross-language claims | Done |
| 33 | Compare programs as written and with helper functions expanded; the stronger match counts | Better than either alone on development data | Done |
| 34 | Folding throwaway variables and unrolling recursion run only in thorough mode | Folding lowered accuracy on all four development sets | Done |
| 35 | Matching message text (0.10) and comments (0.25) can add to a score, never lower it; names and constants are not used | Honest students pick the same names; constants hurt on contest code | Done |
| 36 | Classes of 5 or more are ranked by standout, and the review list needs score and standout of at least 0.30 | Held-out false flags fell from 42% to 9%, at the cost of missing about half of the copies | Done |
| 37 | Function assignments cover all five languages; types come from the student's signature. Replaces decision 31 | The teacher only supplies arguments and expected results | Done |
| 38 | IR-Plag cases 2, 4 and 6 are held out from all engine choices | A fair check for tiny tasks | Done |
| 39 | The website compares and runs everything in the browser. Since decision 75, one small server handles optional accounts, and only those | Student code never leaves the teacher's computer, and there is no student data to protect | Done |
| 40 | The Code Tester waits for the website's second release | It covers only Python in a browser and needs its own pages; teachers get a complete tool sooner | Done |
| 41 | Scoring, ranking, groups and reasons stay in Python; the browser gets syntax trees from web-tree-sitter | One source of truth. A test compares the browser's whole result with the normal engine's | Done |
| 42 | Saved classes and backup files hold plain data, never Python objects | Opening someone else's file must not be able to run code | Done |
| 43 | The website shows submission times but no estimated source of a group, nor the hint about no-effect code | Follows decision 22; no benchmark supports either | Done |
| 44 | The sample class keeps one honest pair that is listed for review | It shows why a person has to judge | Done |
| 45 | Only lines that really match are coloured, not the lines between them or starter code | On 162 real pairs, 39% of the coloured lines did not match anything | Done |
| 46 | In a browser, code nested deeper than 410 levels is refused (500 elsewhere) | Chromium's stack overflowed between 400 and 440 levels | Done |
| 47 | Each student's program runs in a new Python, in a hidden sealed frame with no connections | One program must not change another's result or reach saved classes; costs about a minute per 60 students | Done |
| 48 | Judging, shared mistakes and all wording happen in the trusted engine; only plain data leaves the sealed area | Hostile output can't change what the teacher is told about anyone else | Done |
| 49 | A shared wrong answer is listed when no more than a quarter of the programs that ran gave it | Common mistakes say little; the count is always shown | Done |
| 50 | Without an expected answer, the answer more than half of at least 5 programs gave is used; otherwise nothing is called wrong | A class can't be judged against a guess | Done |
| 51 | Tests never change scores, ranking or the review list; a shared mistake appears only as a reason | One misunderstanding can cause the same mistake | Done |
| 52 | Decimal differences are an absolute amount (0.01 by default) and whole numbers must be equal | A relative rule passed 1005 for 1000 | Done |
| 53 | The sample class has eight Python students, two of whom share one rare mistake | With five, two can't be "a quarter or fewer" | Done |
| 54 | A test run belongs to the whole site, not the class page: the teacher can open pairs meanwhile, and only Stop or closing the tab ends it early | Following a pair link used to throw the run away; one run goes at a time | Done |
| 55 | Typed tests and their results are saved apart (database version 3) | Typing used to rewrite all results on every key | Done |
| 56 | The website is a suite of seven tools with one two-panel layout, over the same engine and store | The brief asks for it; the class workflow stays, as Batch Check and Explain Match | Done |
| 57 | Direction B, "Sequencer": dark first, one colour per signal, no red for scores | Picked from two directions; a score is a reason to look, not an alarm | Done |
| 58 | React and Vite stay, with Tailwind, Framer Motion, CodeMirror 6 and Cytoscape.js. Not Next.js or Monaco | The site has no server; Monaco is several megabytes and harder to fit the security policy | Done |
| 59 | Each code editor lives in a shadow root | There CodeMirror uses constructed stylesheets; elsewhere it adds `<style>` elements, which the policy blocks | Done |
| 60 | The score is shown with its parts: structure, and token order (tiling and fingerprints by their weights) | The parts were always measured; seeing them explains the number. Classes saved earlier show the score alone | Done |
| 61 | Copy Graph arrows run from the earlier submission to the later one, and say only that | Decision 22: no estimate of a source beat the submission times | Done |
| 62 | Two Python programs can be run on the same inputs. Answers whose numbers match but whose words differ are shown apart, and count as the same only if the person says so | "3 is odd" and "3 is even" have the same number; ignoring words by default called them equal | Done |
| 63 | Two failures on the same input are not agreement; if every input fails, no behaviour result is given | They agree about nothing: the inputs don't fit | Done |
| 64 | Starter code can be saved as a template (database version 4), with a preview of the lines it removes | The same starter is used for several classes | Done |
| 65 | What the landing page shows of the engine is generated by a script and checked by a test | Nothing on it is made up | Done |
| 66 | What shared comments and messages add to a score is shown beside its parts | Three shared comment lines can lift a score by 0.2, which the rings alone couldn't explain | Done |
| 67 | Tab leaves the code editor instead of indenting | Keyboard users could not get out of it | Done |
| 68 | The sealed area loads Python's loader from a `data:` address, not `blob:`, and the browser tests also run in WebKit | Safari's engine refuses `blob:` in a frame without an origin, so the Code Tester did not start there | Done |
| 69 | The site is light first and colourful: one colour for each tool, besides the three that mark the parts of a score. Dark stays one press away. Replaces "dark first" in decision 57 | Picked from moving samples for a worldwide launch; light also reads better in a video and on a projector. See DESIGN.md | Done |
| 70 | Headings are set in Figtree instead of Space Grotesk | Rounder and friendlier at large sizes, and free to use | Done |
| 71 | Signing up and logging in are designed, but the published site doesn't offer them until they really work | A button that does nothing costs trust. They work since decision 75, and went live on 24 December 2026 with the Privacy page's new part | Done |
| 72 | The front page's comparison is a picture made from real results; when it is used, the tool itself takes its place | The page opens fast, and nothing on it is made up | Done |
| 73 | The examples under "One idea, many languages" are checked by the engine whenever the page's facts are written | The first draft had a C loop in the row, and the engine does not read that one like the others: C has to pass the length along | Done |
| 74 | Tailwind CSS is gone. The site's styles are its own, in `web/src/styles/`. Replaces that part of decision 58 | No page used it any more, and its ready-made class names had twice changed the look of ours | Done |
| 75 | Accounts run on one small server function with the Better Auth library and Postgres; only Google and GitHub, no passwords. See ACCOUNTS.md | A hosted login service would hold people's names and loosen the security policy; our own sign-in code would be the riskiest part of the site | Done |
| 76 | An account holds only the templates a teacher chooses to keep there, as copies. Classes, results and notes stay in the browser | Students' code must never reach the server, and the tools must work when the server doesn't | Done |
| 77 | A browser asks the server who is signed in only after someone has signed in there | Visitors without an account send nothing, as before | Done |
| 78 | The Privacy page gives the project's GitHub page as the contact, not an email address | A private address on a public page draws spam. People can download and delete their own data without writing to anyone | Done |
| 79 | Every page got a bolder look: DNA that can be spun, buttons that go down like keys, switches, and a band of each tool's colour behind its title. Builds on decision 69 | The first redesign was clear, but much like other sites. Of three working samples this one kept the light, colourful character. See DESIGN.md | Done |
| 80 | A third theme, glow, stands beside light and dark | It came out of the second sample. Light stays the first thing a visitor sees | Done |
| 81 | The site is built around one sentence, "Names change. DNA doesn't.": pages filled with bright colour, giant words with the DNA through them, and a small program that can be written with any name and in five languages. Goes beyond decisions 69 and 79 | It shows what the engine does instead of describing it, and every part of it is checked by the engine | Done |
| 82 | Headings are set in our own cut of Hubot Sans, called CodeDNA Display. Replaces decision 70 | Heavy, narrow letters can be very large and stay readable with the strand between them. The cut has a plain zero and is over a quarter smaller; its licence allows that under another name | Done |
| 83 | The front page explains the engine by scrolling, with the visitor's own code. The five steps with the engine's raw output moved to Docs | A tree that grows out of your own code is easier to follow than a list of tokens, and whoever wants the list still finds it | Done |
| 84 | The strand is drawn on a plain canvas, not with a 3D library | A library would weigh about as much as the rest of the page, and shaded lines look the same in every browser | Done |
| 85 | Parts of the front page that are still far below are left out of the first layout | The page starts three times lighter on a slow phone | Done |
| 86 | "Try a sample class" is in the menu on a phone too | It was only in the wide menu | Done |
| 87 | CodeDNA grows in four steps: stronger code checking, text tools, grading tools, then two online extras. See ALL_IN_ONE.md | One app for what teachers now need several for; each step is approved and published before the next | Step 1 done |
| 88 | Searching public GitHub code and AI rewriting may be added, off until used, asking every time and showing exactly what is sent. Changes decision 6 for web search; AI-code detection stays out | The user's choice of 29 December 2026. Everything else keeps sending nothing | Approved |
| 89 | C#, TypeScript, Go, PHP and Kotlin are translated into the syntax the engine already reads, before anything else happens | The first five languages never pass through the new code, so their scores can't change: 780 pairs are compared to the last digit | Done |
| 90 | TypeScript, Go and Kotlin say "New: accuracy not measured yet" | No public set of translated programs was found for them. C# and PHP were measured: AUC 0.992 | Done |
| 91 | A new language's parser is downloaded only when a program needs it | Together they weigh 14 MB before compression | Done |
| 92 | Matches with earlier classes get a list of their own, by the same rule as the review list, with the usual score taken over each earlier class apart | A class that did another task would otherwise make honest pairs look unusual. On 200 real programs, split in two, 4.7% of pairs were listed, against 4.1% within one half | Done |
| 93 | A class keeps copies of only the earlier submissions that matched | Its reports must still open when the earlier class is deleted, without keeping everybody's work twice. The Privacy page says so | Done |
| 94 | If the engine doesn't load, it is started once more from files that are checked against their known sizes, each asked for up to three times. The first start stays as it was | On the live site a test browser got engine files that ended early. Pyodide only logs that and waits for ever, so the page would have said "Loading" without end | Done |
| 95 | Essays are compared by the passages of equal words they share, and give the same kind of result as programs | Ranking, heatmap, groups, marks, reports, earlier classes and the spreadsheet work for them without being written twice. See TEXT_TOOLS.md | Done |
| 96 | Passages in quotation marks are shown but don't count, and a list of references is left out | Quoting is what students should do. Either text's marks are enough, because the source itself has none | Done |
| 97 | Look-alike letters and invisible characters are put right before comparing, and counted as a fact | They would hide a match. Some keyboards and PDF files make them by themselves, so nothing is concluded from them | Done |
| 98 | Word files are read by our own small reader, PDF files by Mozilla's pdf.js | Word's format is a zip that the site could open already; PDF is far too large a format to read ourselves | Done |
| 99 | The Writing Check uses Harper, in a worker, downloaded when the tool is first opened | It is the free checker that works without a server and knows Indian English. 16 of 18 typical mistakes were found | Done |
| 100 | Unknown words with a capital inside a sentence are listed as names, not as mistakes | Seven of eight false alarms in a correct text were Indian names, places and dishes | Done |
| 101 | The tools stand in two groups, Code and Writing; Batch Check is among the tabs of both | It takes programs and essays | Done |
| 102 | Marks live in a tab of each class, saved apart from the students' work, one record for each student | Typing never rewrites a class, and two tabs can mark different students. See GRADING.md | Done |
| 103 | A similarity score is never part of a mark | A likeness is a reason to look, not a fault | Done |
| 104 | Only tests whose answer the teacher wrote give points, and a program that was not run gets no mark instead of 0 | The answer that most students gave can be wrong, and a 0 must be somebody's decision | Done |
| 105 | CodeDNA fills in the file that Moodle or Canvas gave out, and changes no other character of it. Students are found by number or by exactly the same name; the rest is asked | A mark on the wrong student is the worst mistake this could make | Done |
| 106 | Loose files named as Canvas names them are put together for each student | Somebody who handed in two files was counted as two students | Done |
| 107 | Find on GitHub opens GitHub's own search page with the chosen lines. Our server is not involved | Free, no key to protect, students' code never passes through our server, and GitHub's page has the newer, exact search. See ONLINE_EXTRAS.md | Done |
| 108 | Lines that may hold a name, an email address or a long number are pointed out and never ticked in advance | It can miss some, so the window always shows exactly what is sent | Done |
| 109 | Clearer wording comes from an AI through our server and Vercel's AI Gateway, paid from prepaid credit with $5 a month at most | The user's choice of 30 December 2026. Prepaid credit is what allows requiring that the text isn't kept | Built, off until its key exists |
| 110 | Only the company that the window names may answer, although the gateway could use others | "Who gets it" must be true every time, even if a request then fails | Done |
| 111 | The AI gets sentences and must give back the same number, which are offered one by one | Each change can be judged alone, and an answer that doesn't fit is thrown away | Done |
| 112 | The dock effect and the light round a button were written again instead of taken over | The originals need Tailwind and three more packages, put styles into the page that the security policy refuses, and hide the tools' names. See DESIGN.md | Done |
| 113 | A missing file under /assets or /vendor is answered by `web/api/missing.ts` with `no-store` | Vercel's one-year rule for those folders also covered "not found". Seconds after publishing on 30 December 2026 a browser got the page before its stylesheet, and would have kept that gap | Done |
| 114 | JavaScript and TypeScript run in QuickJS inside the sealed area, not in the browser's own engine | It ends memory and recursion cleanly, gives a program nothing of the browser, and does the same in every browser. See MORE_LANGUAGES.md | Done |
| 115 | What a program needs and the site doesn't have (a package, a web page, the internet) counts as neither right nor wrong, and gives no mark | It isn't the student's mistake. For Python a missing module still counts as before, so that old results don't change | Done |
| 116 | Input asked for with readline waits for the question, where Node drops lines that come too early | Programs are written for a person at a keyboard, who waits | Done |
| 117 | Java was not run at first | Tried on 2026-12-31 with TeaVM's ready-made files: `Scanner`, `getMessage()` and `System.exit()` were missing. Replaced by 122 | Replaced |
| 118 | C and C++ are compiled in the browser by Clang, in a sealed area of its own that serves the whole class | Student code stays on the computer. Starting a compiler for every student would take longer than compiling. See MORE_LANGUAGES.md | Done |
| 119 | Programs in C and C++ are compiled without optimising | An optimiser may remove a division by zero or an endless loop, and hide the mistake that a test should show | Done |
| 120 | A thrown C++ exception ends the program with "can't be run here" | The compiler's library has none. The page must not call it a crash | Done |
| 121 | "Did not compile" counts as not passed, unless the program needs something that only another system has, such as windows.h | A program that doesn't compile doesn't work; one written for Windows may | Done |
| 122 | Java is compiled in the browser by its own compiler and TeaVM, built from source with our corrections | The newest source has nearly the whole library. 304 of 304 public programs do the same as with real Java. See MORE_LANGUAGES.md | Done |
| 123 | The built Java files are kept in the repository, with a script that makes them | Vercel has no JDK, and a build takes minutes and 2 GB | Done |
| 124 | If a program prints an error text that Java words differently, it isn't judged | Java's words change between versions, and a right program must not fail for them | Done |
| 125 | The site offers the source of the OpenJDK parts as a download | Their licence, the GPL, asks for it | Done |
