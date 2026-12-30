# Step 4: online extras (design)

**Status:** 4a approved on 2026-12-30 and built. 4b approved on the same day, with prepaid credit and $5 a
month, and built with a pretend AI. It stays hidden until the owner follows [WORDING_SETUP.md](WORDING_SETUP.md). Written 2026-12-30. The whole plan is in
[ALL_IN_ONE.md](ALL_IN_ONE.md). Prices, plans and limits were read on that day and can change.

Two extras that can't work inside the browser alone. They are independent, so they go live one after the other:

- **4a. Find on GitHub:** do a few chosen lines also appear in public code? Costs nothing.
- **4b. Clearer wording:** an AI suggests clearer sentences for a person's own text. Costs a little per use.

## Rules for both (decided 2026-12-29)

- Off until used. **Every time**, a window shows the exact text and who gets it. There is no "don't ask again".
- Closing the window sends nothing. Every other tool works as before and sends nothing.
- The Privacy page, SECURITY.md and every "nothing is uploaded" sentence change in the same release.

## It has failed if

- Anything is sent that the window didn't show, or without a press on its button.
- A student's name goes along unnoticed.
- "Nothing found" is read as "this is the student's own work".
- The AI costs more than the limit that was agreed.
- A tool stops working because GitHub or the AI can't be reached.

---

## 4a. Find on GitHub

### What the teacher sees

On a student's work, in a pair and in the Marks tab: **Find on GitHub**.

```
  Look for these lines in public code on GitHub?

  [x] while abs(guess * guess - n) > 0.00001:
  [x] parts = [p.strip() for p in raw.split(";") if p]
  [ ] print("Enter marks for Asha:")        ! holds the student's name

  GitHub gets the ticked lines, and sees that you searched for them.
  They also stay in this browser's history. CodeDNA's server gets nothing.

                    [ Cancel ]   [ Open GitHub's search ]
```

GitHub opens in a new tab with the search filled in. The teacher needs a GitHub account and looks at the results there.

### How it works

- **Lines are suggested in the browser:** unusual ones first. Lines from the starter code, lines that many in the
  class share, comments and very short lines are left out. The teacher can choose others, at most 3 at a time.
- **A line that holds the student's name is not ticked**, and says why.
- Each line is searched for exactly, and several lines must be in the same file. GitHub allows 1,000 characters.
- It is an ordinary link. The security policy stays as it is, and no address of the page is passed on.

### Approaches considered

| | Trade-off | Outcome |
|---|---|---|
| **A. Open GitHub's own search page** | Free, no server, no key. GitHub's newer search with exact lines. The results are on GitHub, not here | **Recommended** |
| B. Our server asks GitHub | Results shown here, but students' code passes through our server, everyone shares 10 searches a minute, and that service still uses GitHub's older search | Not chosen |
| C. Our own copy of public code | Private, but far too large | Not chosen |

### Honest limits, shown on the page

- Only exact lines are found. If the names were changed, nothing is.
- GitHub searches many public projects, not all of them, and only their main version.
- A common line is in thousands of files and says nothing. In a trial, a usual binary search had 20,704 hits.
- **Nothing found doesn't mean original, and something found doesn't mean copied.** Both may come from one textbook.

---

## 4b. Clearer wording

### What the person sees

In the **Writing Check**, for a passage they select: **Suggest clearer wording**.

```
  Send this passage to an AI?                                   212 words

  "The dam which was build in 1957 it is very important for the ..."

  It goes through CodeDNA's server to <company>, which says it doesn't keep it or train on it.
  CodeDNA doesn't keep it either. Leave out names and anything private.
  You have 20 suggestions left today.

                    [ Cancel ]   [ Send this passage ]
```

The answer comes sentence by sentence, old beside new, each with **Use** and **Keep mine**. Nothing in the text
changes by itself.

- It is asked to keep the meaning, add no facts and stay close to the person's own style.
- **Handing in:** the page says "Many courses don't allow AI help. Check your course's rules first."
- It is offered only in the Writing Check, never on a student's work in a class.
- At most 500 words at a time.

### What it costs, and how it is stopped

The site is on Vercel's free plan. Vercel's AI Gateway passes requests on to AI companies at their own prices.

A small, fast model costs about $0.10 per million word pieces sent and $0.50 per million returned. 500 words cost
about **$0.0005**, so **$5 is roughly 10,000 suggestions**. A stronger model can cost 10 to 30 times as much.

| | Free credit | **Prepaid credit (recommended)** |
|---|---|---|
| Cost | $0; $5 of use a month is included | You buy an amount once, for example $10 |
| Can cost more than planned | No, it stops | No, if automatic refilling stays **off** |
| "The company doesn't keep the text" | **Can't be required** | Can be required for every request |
| "Not used for training" | Can be required | Can be required |
| Models | Only some | All |

Prepaid is recommended because of the promise in the third row, not because of the models. Once credit is bought,
the free $5 a month ends.

**Four brakes, each working alone:**
1. An account is needed (the login exists already).
2. 20 suggestions a day for each account, and 500 words for each.
3. A monthly limit on the key, recommended **$5**. Vercel then refuses. The request that crosses it can still finish,
   so it can go over by less than a cent.
4. Prepaid credit without automatic refilling.

When a limit is reached the page says "No more suggestions today" or "this month". The spelling and grammar check
goes on working, because it never needs the internet.

### How it works

- One new address on the server that exists, `/api/wording`: signed in, from this site only, counted, then passed on.
- **Kept:** how many suggestions an account used today. **Never kept or logged:** the passage and the answer.
- Every request requires "not kept" and "not used for training". If no company offers both, it fails and says so.
  These are the companies' own statements, passed on by Vercel, and the Privacy page will say that.
- The passage is treated as text to improve, never as instructions, and the answer is shown as plain text.
- The model is chosen by a test: 40 passages with typical mistakes, judged on meaning kept, facts added and
  mistakes left. The cheapest one that passes is used, and the result goes on the Benchmarks page.

### Approaches considered

| | Trade-off | Outcome |
|---|---|---|
| **A. Our server and Vercel's AI Gateway** | Works in every browser; one bill with a limit; the key stays on the server | **Recommended** |
| B. The AI inside Chrome | Private and free, but Google's pages still describe it as a trial, only for computers with 22 GB free, not for phones or other browsers | Not chosen; look again later |
| C. Each person brings their own key | Costs the project nothing, but few people have one, and a key in a web page can be stolen | Not chosen |

---

## Checks before each goes live

- Nothing leaves before the button is pressed, and then exactly the text in the window: checked by recording every request.
- 4a: names, starter code, quotes, backslashes and Hindi in the lines; real searches with public example code only.
- 4b: signed out, too long, limit reached, credit used up, the AI slow, silent or answering nonsense, and passages that
  try to give it orders. No passage in the server's logs. Tests use a pretend AI, so they cost nothing.
- Three themes, narrow windows, keyboard, the wording test, and every sentence on the site about sending.

## What only the user can do

- **4a:** nothing.
- **4b:** decide the limit, buy the credit in Vercel (automatic refilling off), and make the key with its monthly limit.
  Vercel's free plan is for personal, non-commercial use, so charging visitors would need a paid plan.

## Order of work

1. 4a, then approval to publish
2. 4b: the model test, the server, the page, then approval to publish
