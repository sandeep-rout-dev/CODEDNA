# Setting up clearer wording

What the owner does once, so that the Writing Check can offer suggestions from an AI. [ONLINE_EXTRAS.md](ONLINE_EXTRAS.md) explains why. Until step 4 is done, nothing of it is on the site.

**The key goes only into Vercel's settings and, for the test in step 3, into one terminal window.** Never into a message, a screenshot or a file.

## 1. The credit

In Vercel: **AI Gateway**, then add credit, for example $10. **Leave automatic refilling off.** Buying credit ends the free $5 a month, and allows "the company doesn't keep the text", which every request asks for.

## 2. The key

In **AI Gateway**, **API keys**: create one called `codedna-wording` with a budget of **$5**, refreshed **monthly**. Copy it once.

## 3. Choose the AI

In a terminal of your own, with the key on the clipboard:

```powershell
$env:AI_GATEWAY_API_KEY = Get-Clipboard; Set-Location web; node ../bench/wording.mjs; Remove-Item Env:AI_GATEWAY_API_KEY
```

It costs a few cents and compares four small AIs. The result decides `WRITER` in `web/api/index.ts` and `COMPANY_ASKED` in `web/src/writing/clearer.ts`; a test keeps the two equal.

## 4. The live site

1. In Neon, open the **live** database, then its **SQL Editor**, and run this once. It is the last table of [`web/db/tables.sql`](../web/db/tables.sql):

   ```sql
   create table "wording" (
     "userId" text primary key references "user" ("id") on delete cascade,
     "day" date not null,
     "used" int not null
   );
   ```

2. In Vercel: the CodeDNA project, **Settings**, **Environment Variables**. Add `AI_GATEWAY_API_KEY` for **Production** only.
3. Redeploy, because settings count only for new builds.

**To switch it off again:** remove `AI_GATEWAY_API_KEY` and redeploy. The button, its text on the Privacy page and its address on the server are then gone.
