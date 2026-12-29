# Step 2: text tools (design)

**Status:** approved, built and published on 2026-12-30. The whole plan is in
[ALL_IN_ONE.md](ALL_IN_ONE.md).

## Why

A teacher who checks programs also gets essays and reports, and a student who writes them wants help with
the writing. Both now need other sites, which take the text to their own servers.

## Goals

- Compare two texts, or a whole class of essays, and see which passages match.
- Check spelling, grammar and readability.
- Read Word and PDF files, not only pasted text.
- **Nothing leaves the browser**, as with code.

## Not in step 2

- Searching the web for a source, or AI rewriting (step 4, only after a warning).
- Saying whether a person or an AI wrote a text (decision 6).
- Finding a text that was rewritten in other words, or translated. The page says so plainly.
- Reading scanned pages: a picture of text has no text in it.
- Old `.doc` files. The message says to save them as `.docx` or PDF.

## It has failed if

- Any text, name or file is sent anywhere.
- A quotation with its marks looks like an accusation.
- Honest essays on one question fill the review list, because they share its words.
- Correct Indian names and places are underlined as mistakes all over a text.
- The code tools change a score, or load more slowly.

## What people will see

The Tools menu gets two groups: **Code** (the seven tools of today) and **Writing** (two new ones).

### Text Similarity

```
  Text A  [ paste, or add a .docx, .pdf, .txt or .md file ]
  Text B  [ paste, or add a file                          ]
                                                   [ Compare ]

  Similarity 0.64
  71% of A is also in B     42% of B is also in A
  3 passages match          1 more is in quotation marks

  A: ... [1 the monsoon winds bring rain to the coast ] ...
  B: ... [1 the monsoon winds bring rain to the coast ] ...
```

Passages are numbered as well as coloured, and choosing one scrolls both sides to it, as with code.

### Batch Check, for essays too

- The same page takes a zip or folder of essays. If it holds documents and no programs, it switches to
  **Essays**; a switch at the top shows this and can change it.
- "Starter code" becomes "Text everyone was given": the question, or a reading. It is left out.
- Ranking, heatmap, groups, marks, notes, reports, earlier classes and the spreadsheet work as today.
- The Tests tab is not shown for essays.

### Writing Check

```
  [ paste, type, or add a file ]        412 words · 2 min to read · Fairly easy

  I recieved your letter.               Spelling   recieved → received   [Change] [Ignore]
    ~~~~~~~~                            Grammar    did not went → did not go
                                        Names?     Mahanadi, Odisha      [Add both]
  English: [ Indian v ]
```

- Five kinds of English: Indian, British, American, Australian, Canadian.
- Nothing is changed without a press, and Undo takes it back.
- A word with a capital inside a sentence that isn't in the dictionary is most likely a name. Those are
  listed together under **Names?**, not marked as mistakes. Words you add are remembered in this browser.
- The text is not kept: it is gone when you leave the page.
- English only. For another language the page says so, and Text Similarity still works.
- The checker is about 8 MB. It is downloaded the first time this tool is opened, never before.

## How it works

### Approaches considered

| | Trade-off | Outcome |
|---|---|---|
| **A. A text part in the present engine, giving the same kind of result as for code** | Needs its own way of reading words; pairs, heatmap, groups, reports, earlier classes and the spreadsheet then work unchanged | **Recommended** |
| B. A separate tool in the browser's own language | Quicker for two texts; all class features would be written twice | Not chosen |
| C. A small AI model that compares meaning | Finds rewritten text; 25 MB or more, slow on phones, and it can't show which words match, so a teacher could not check it | Not chosen; may return later as an extra |

For Writing Check: **Harper**, a free grammar checker that runs in the browser (Apache-2.0). The
alternatives were a dictionary alone, which finds no grammar mistakes, and LanguageTool, which needs a
server.

### Comparing texts

1. **Words.** Capitals, punctuation and spacing are dropped. Words are found in any script that puts
   spaces between them, so Hindi, Odia or Bengali work. Chinese, Japanese and Thai don't, and are refused
   with a clear message.
2. **Left out:** text everyone was given, and the list of references at the end.
3. **Matching passages:** runs of at least 3 words, found with the tiling that CodeDNA already has. Runs up
   to 12 words apart are joined, and a passage counts if at least 12 words match. *(The approved design
   said 6 and 3. On the practice data these settings found twice as much reworded text, and marked fewer
   honest pairs.)*
4. **Quotations.** A matching passage inside quotation marks is shown apart, and doesn't add to the score.
5. **The score** is the share of the shorter text that is in passages of the other. The page always shows
   both shares, because a short text inside a long one is a different thing from two equal ones.
6. **In a class,** pairs are ranked by how far they stand out, by the same rule as for code.
7. **Tricks.** Invisible characters and look-alike letters from another alphabet are put right before
   comparing, and the page states how many there were. It is a fact, not a verdict: some keyboards and
   PDF files make them by themselves.

The numbers were chosen on practice data and then fixed before the measurement.

### Reading files

| File | How |
|---|---|
| `.docx` | Unpacked in the browser like a zip. Paragraphs, tables and footnotes are read; deleted text of tracked changes is not |
| `.pdf` | With Mozilla's pdf.js (about 0.5 MB, downloaded when first needed). Lines are joined to paragraphs, words cut at a line's end are put together, and lines repeated on every page are dropped |
| `.txt`, `.md` | As today, in common encodings |

Limits: 50 MB for a file, 500 pages, 100,000 words. A file with a password, without text, or damaged is
listed with the reason, and the rest of the class goes on. Document files are untrusted: nothing in them
is run, no address in them is opened, and they are shown as text only.

## What has been tried already

A throwaway test on 30 December 2026:

- Harper found 16 of 18 typical mistakes, checked 2,900 words in 0.15 seconds, and knows Indian English.
- In 115 correct words it raised 8 false alarms. Seven were Indian names, places and dishes, which is why
  **Names?** exists.
- pdf.js read a PDF in Chrome and WebKit under the site's own security policy, without breaking it.
- Hindi from a PDF arrives with some vowel signs in the wrong place, which is common for PDF files. Two
  PDFs from the same program still match; for Hindi, a Word file is safer. The page says so.

## Measuring

- **Text Similarity:** PAN 2013, 5,000 test pairs with known copied passages, from exact copies to
  machine-made rewording. It is open to download but states no licence, so it is used on this computer
  only and never published. The practice half sets the two numbers above; the test half is used once.
- **Honest essays on one question** are the harder test. A copy of the best-known public set was found:
  95 short answers to 5 questions. Three questions were for practice, two for the measurement.
- **Writing Check:** no accuracy is claimed. The page says that it misses mistakes and can be wrong.

## Checks before it goes live

- Every code score stays the same, and the front page downloads nothing new.
- Essays: an exact copy, a copy with small changes, a quotation, a shared question, one text inside
  another, an empty file, two scripts, and hostile Word and PDF files.
- No request carries any text. No page breaks the security policy, in Chrome, Edge and WebKit.
- Three themes, a narrow window, the keyboard alone, and screen readers.
- The Privacy, Docs, Benchmarks and front pages say what is new, and what it can't do.

## Order of work

1. Reading Word and PDF files
2. Text Similarity for two texts, with its measurement
3. Essays in Batch Check
4. Writing Check
5. Full check, then approval to publish
