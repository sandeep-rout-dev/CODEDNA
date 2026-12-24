# Log in and sign up: plan

**Status:** approved on 24 December 2026, and being built on the `accounts` branch. The live site keeps **Start free** until the last step.

## Why

1. **For teachers:** starter-code templates saved on one computer can be used on another.
2. **For the project:** it gains a server, a database and secure sign-in, which it doesn't have today.
3. **For the site:** the **Log in** and **Sign up free** buttons are already designed. Decision 71 keeps them hidden until they really work.

## Goals

- **Log in** and **Sign up free** work with Google and with GitHub.
- A signed-in teacher can keep chosen templates in the account, and use them on any computer.
- They can log out, download what is stored, and delete the account with everything in it.
- Every tool works without an account, exactly as now.

### Not in this version
- **Email links.** Sending email needs a domain of our own. The email box leaves the sign-up window until then.
- Passwords. There are none to forget or to leak.
- Classes, results, notes or tests in the account. They stay in the browser.
- Sharing between teachers, school accounts, payments.
- The dark or light choice. It is one click, so it stays in the browser.

### It has failed if
- A student's program reaches the server without the teacher having put it in a template and pressed **Keep in my account**.
- A tool stops working because the server or the database is down.
- Someone who never signs in is asked for anything, or gets a cookie.
- Deleting an account leaves something behind in the database.

## What the teacher sees

**Signing in**
1. They press **Sign up free** or **Log in**. The window offers Google, GitHub and **Continue without an account**.
2. Google or GitHub asks them to confirm, then brings them back to the page they were on.
3. The two buttons become a round button with their first letter. It opens a small menu: **Account**, **Log out**.

Signing in leaves the page for a moment. If pasted programs would be lost, the window says so first.

**Templates page.** Each template gets a **Keep in my account** button. Nothing is copied by itself, and the copy in this browser stays. Templates from the account are marked, and appear on every computer where the teacher is signed in.

**Account page**

```
 Account
 Asha Rao · asha@school.edu · signed in with Google

 Templates in your account                     3 of 20
   Week 4 starter      2 files
   ...
   Rename or remove them on the Templates page

 [Download my data]   [Log out]   [Delete my account]
```

**When something goes wrong**

| What happened | What it says |
|---|---|
| They cancelled at Google or GitHub | "You weren't signed in. Every tool works without an account." |
| The email already belongs to an account made the other way | "This email already has an account here. Try the other button." |
| The server or database can't be reached | "Signing in isn't working right now. Every tool still works." |
| The account is full | "Your account holds 20 templates. Remove one first." |

## Approaches

| | A. Sign-in library on our own server | B. Hosted login service | C. Our own sign-in code |
|---|---|---|---|
| Example | Better Auth, with Postgres | Clerk, Auth0 | None |
| Who holds names and emails | Our database only | Another company too | Our database only |
| Security policy | Stays as strict as now | Usually has to allow the company's address | Stays as strict as now |
| Risk | The library needs updates | Its price and rules can change | One mistake opens every account |

**Chosen: A** *(proposed)*. Sign-in is easy to get slightly wrong, so C is out. B weakens the site's best promise.

## How it works

```
 Browser                              Vercel                       Neon
 CodeDNA page  -- /api/... -------->  one server function  ----->  Postgres database
 (engine, classes, results:           (sign-in, account,           (people, sessions,
  never sent)                          templates)                   templates)
```

- **Server:** one function in `web/api/`, on the site's own address. The security policy (`connect-src 'self'`) doesn't change.
- **Sign-in:** [Better Auth](https://better-auth.com) 1.7, with only Google and GitHub turned on.
- **Database:** [Neon](https://neon.com) Postgres, connected through Vercel. One for tests and one for the live site.
- **Visitors without an account:** the page never calls the server. It asks who is signed in only after a sign-in on that browser.

### What is stored

| Stored | Why |
|---|---|
| Name and email, from Google or GitHub | To show who is signed in, and to answer requests about the account |
| Google's or GitHub's number for the person | To recognise them next time |
| Sessions: a random code and an end date | To stay signed in for 7 days, longer while in use |
| Templates they chose to keep: name, files, date | The purpose of the account |

**Not stored:** IP address, browser details, profile picture, or the keys that Google and GitHub hand over. The library stores most of these by default, so each is switched off, and a test checks the database.

### Rules on the server

| Risk | Rule |
|---|---|
| Student code is sent by mistake | Only templates are accepted, and only in the expected form. The existing privacy tests stay, and run signed in too |
| Reading another person's templates | Every request looks only at the signed-in person's rows. A test tries it with two people |
| Another website acts for a signed-in teacher | Requests from other addresses are refused. The cookie is `HttpOnly`, `Secure` and `SameSite=Lax` |
| Taking over an account through a matching email | Google and GitHub accounts are never joined by themselves |
| Someone fills the database | 20 templates each, 200 KB per template |
| Too many requests | One Vercel firewall rule: 100 requests a minute from one address |
| Secret keys leak | They exist only in Vercel's settings, never in the code or the logs |

### Tried on 24 December 2026

A throwaway program ran the library with a small local Postgres and invented people. Google and GitHub themselves were not contacted.

- Signing in worked without Next.js, and returned to the page it started from.
- The database held no IP address, browser details, picture or provider keys.
- GitHub with the same email as a Google account was refused.
- Requests and return addresses from another website were refused.
- Deleting the account removed the person, the sessions, the link to Google and the template.

## The promise has to stay true

"There is no server" and "no accounts" stop being true. "Your students' code is never uploaded" stays true, because templates are the teacher's own starter code. These change in the same step that shows the buttons:

- **Privacy page:** a new part on accounts: what is stored, why, where, for how long, how to delete it, and whom to write to.
- **Front page:** the answers about uploading and about accounts, and the line "no server could receive the code".
- **Templates page:** "They are kept in this browser".
- **Documents:** README, SECURITY, LEARN, WEBSITE, and decisions 39 and 71.

Two things the Privacy page must say plainly: the database provider can restore up to 6 hours of history, so deleted data may survive there that long; and Vercel handles every visit, as it does now.

Privacy law differs between countries. Before accounts are promoted to schools, someone who knows the subject should read that page.

## What the owner sets up

Step by step in [ACCOUNTS_SETUP.md](ACCOUNTS_SETUP.md).

These need the owner's own accounts, in step 4. **Keys go only into Vercel's settings**, never into a message or a file.

1. **Database:** add Neon to the CodeDNA project in Vercel, on the free plan.
2. **GitHub:** register CodeDNA as an OAuth App.
3. **Google:** register CodeDNA in the Google Cloud console, asking only for name and email.
4. **Keys:** paste the keys from steps 2 and 3 into Vercel's settings, with one random secret.
5. **Contact:** the Privacy page links to the project's GitHub page, so no email address is shown.

## Cost

Nothing at the expected size. Checked on 24 December 2026:

| | Free each month | When it runs out |
|---|---|---|
| Vercel Hobby | 1,000,000 server calls, 4 hours of processor time | Vercel can pause the project, **including the site itself** |
| Neon Free | 1 GB, 100 compute hours, no card needed | Signing in stops until the next month; nothing is deleted |

- The Neon database sleeps after 5 minutes. The first sign-in after that takes slightly longer.
- [Vercel's terms](https://vercel.com/legal/terms) allow the free plan only for personal or non-commercial use. Charging money would need a paid plan.

## Order of work

Each step ends with its tests passing. Everything is built on an `accounts` branch, and `main` stays as it is until step 6.

| # | Step | Kind of work | Finished when |
|---|---|---|---|
| 1 | The server function, the tables and sign-in, on this computer with a stand-in for Google and GitHub | Building | Tests cover sign-in, log out, deletion, other websites and what is stored |
| 2 | Templates in the account | Building | Two people can't see each other's; limits hold; a student-code marker never arrives |
| 3 | The window, the menu, the Account page and the Templates buttons | Building | Works by keyboard, on phones, in light and dark, and with the server switched off |
| 4 | Database, GitHub, Google and keys | Owner's set-up | Signing in works for real on a private test address of the site |
| 5 | Full check on that test address | Owner's check | The owner has signed in both ways, kept a template, and deleted the account |
| 6 | New wording, the Privacy page, and the buttons on the live site | Building, once the owner approves | All tests pass in five browsers, and signing in works on the live site |

**To undo it:** one setting hides the buttons again. The tools never depend on the server.

**So far:** steps 1 to 3 are built, and step 4 is done for the test address. On 24 December 2026 logging in with Google and with GitHub, logging out and deleting an account were tried there with real accounts. The server is `web/api/index.ts`, its tables are in `web/db/tables.sql`, and `web/scripts/stand-in.mjs` stands in for Google and GitHub on a developer's computer. The buttons show there and on Vercel's test addresses, not on the live site.

## Not certain yet

- **Google's screen may show `codedna-ochre.vercel.app` instead of "CodeDNA".** Google shows a name and logo only after checking who owns the domain, and its pages don't say whether a free `vercel.app` address can pass. Signing in should work either way. A domain of our own would settle it, and would allow email links.
- **Vercel's routing.** Its pages don't say whether the function sees the original address when all `/api/` calls go to one file. Step 1 is written to allow for both, and step 4 shows which.
- **Private test address.** GitHub and Google must be given its exact address, so the branch keeps one name.

## Sources

[Vercel Hobby](https://vercel.com/docs/plans/hobby) · [Vercel fair use](https://vercel.com/docs/limits/fair-use-guidelines) · [Vercel rate limiting](https://vercel.com/docs/vercel-firewall/vercel-waf/rate-limiting) · [Neon plans](https://neon.com/docs/introduction/plans) · [Better Auth options](https://better-auth.com/docs/reference/options) · [Google app branding](https://support.google.com/cloud/answer/15549049) · [Google verification](https://support.google.com/cloud/answer/13463073) · [GitHub OAuth Apps](https://docs.github.com/en/apps/oauth-apps/building-oauth-apps/creating-an-oauth-app)
