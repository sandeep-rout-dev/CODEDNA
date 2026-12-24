# Setting up log in and sign up

What the owner does once, so that signing in works for real. [ACCOUNTS.md](ACCOUNTS.md) explains why. First everything is set up for the **test address**, then the same for the live site.

**Keys go only into Vercel's settings.** Never into a message, a screenshot or a file.

## Before starting

The `accounts` branch has to be on GitHub. Vercel then builds it and gives it an address of its own. It is on the deployment's page in Vercel, under **Domains**, and contains `-git-accounts-`. Below it is called `TEST-ADDRESS`. The live address is `codedna-ochre.vercel.app`.

## 1. The database

1. In Vercel, open the CodeDNA project, then **Storage**, and create a **Neon** database on the **Free** plan. Name it `codedna-test`.
2. Connect it to the project for **Preview only**. It must not be connected to Production.
3. Open the database in Neon, then its **SQL Editor**. Paste all of [`web/db/tables.sql`](../web/db/tables.sql) and run it once.

This gives the project a setting called `DATABASE_URL`. Nothing has to be copied.

## 2. GitHub

1. On GitHub: **Settings**, **Developer settings**, **OAuth Apps**, **New OAuth App**.
2. Name: `CodeDNA`. Homepage: `https://codedna-ochre.vercel.app`.
3. Callback address: `https://TEST-ADDRESS/api/auth/callback/github`
4. Create a client secret. Keep the page open for step 4.

## 3. Google

1. In the [Google Cloud console](https://console.cloud.google.com), create a project called `CodeDNA`, and open **Google Auth Platform**.
2. App name `CodeDNA`, audience **External**. Ask for no extra permissions: name and email are enough.
3. Create a client of the type **Web application**, with this redirect address: `https://TEST-ADDRESS/api/auth/callback/google`
4. Keep the page open for the next step.

## 4. The keys

In Vercel: the CodeDNA project, **Settings**, **Environment Variables**. Add these five for **Preview**:

| Name | Value |
|---|---|
| `GITHUB_CLIENT_ID` | Client ID from GitHub |
| `GITHUB_CLIENT_SECRET` | Client secret from GitHub |
| `GOOGLE_CLIENT_ID` | Client ID from Google |
| `GOOGLE_CLIENT_SECRET` | Client secret from Google |
| `ACCOUNTS_SECRET` | A long random text. This command puts one on the clipboard, without showing it: |

```powershell
node -e "process.stdout.write(crypto.randomBytes(32).toString('base64url'))" | Set-Clipboard
```

Then redeploy the branch, because settings count only for new builds.

## 5. Try it

On `https://TEST-ADDRESS`: sign up with Google, keep a template, log out, log in again, then delete the account. Do the same with GitHub.

## 6. The live site

Only after step 5 works:

1. A second Neon database, `codedna-live`, connected to **Production only**, with the same `tables.sql`.
2. The live callback addresses, beside the test ones: `https://codedna-ochre.vercel.app/api/auth/callback/github` and `.../google`.
3. The five settings for **Production**, with a new `ACCOUNTS_SECRET`.
4. In Google, set the app to **In production**.
5. In Vercel's **Firewall**, one rule for addresses that start with `/api/`: at most 100 requests a minute from one IP address.
