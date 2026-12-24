/**
 * The site's only server: signing in with Google or GitHub, and the templates people keep in
 * their account. Comparing and running programs never comes here; see docs/ACCOUNTS.md.
 *
 * It is one file, so that Vercel, the tests and the local stand-in all load it as it is.
 */
import { attachDatabasePool } from "@vercel/functions";
import { type BetterAuthOptions, betterAuth } from "better-auth";
import { Pool } from "pg";

export const MAX_TEMPLATES = 20;
export const MAX_BYTES = 200_000; // one template's files, as they are stored
const MAX_FILES = 100;

type Provider = "google" | "github";
export type Settings = {
  pool: Pool;
  /** The site's own address, such as https://codedna-ochre.vercel.app */
  site: string;
  secret: string;
  google: NonNullable<BetterAuthOptions["socialProviders"]>["google"];
  github: NonNullable<BetterAuthOptions["socialProviders"]>["github"];
};

const json = (body: unknown, status = 200) => Response.json(body, { status });
const problem = (says: string, status: number) => json({ problem: says }, status);

/** What the library may do. Everything else it offers, such as passwords, is not reachable. */
const SIGN_IN = new Set([
  "GET /api/auth/callback/google", "GET /api/auth/callback/github",
  "POST /api/auth/sign-out", "POST /api/auth/delete-user",
]);

export function options({ pool, site, secret, google, github }: Settings) {
  // The keys that Google and GitHub hand over would open the person's data there. They are never used, so never kept.
  const withoutKeys = async (account: object) => ({ data: {
    ...account, accessToken: null, refreshToken: null, idToken: null, accessTokenExpiresAt: null, refreshTokenExpiresAt: null, scope: null,
  } });
  const withoutPicture = async (user: object) => ({ data: { ...user, image: null } });
  return {
    database: pool,
    baseURL: site,
    basePath: "/api/auth",
    secret,
    telemetry: { enabled: false },
    logger: { disabled: true }, // its messages could name people
    socialProviders: { google, github },
    // Never join two sign-ins by themselves because their emails match.
    account: { encryptOAuthTokens: true, accountLinking: { disableImplicitLinking: true } },
    user: { deleteUser: { enabled: true } },
    rateLimit: { enabled: false }, // it counts by IP address, which is not kept: the host's firewall does this
    advanced: { ipAddress: { disableIpTracking: true } },
    onAPIError: { errorURL: `${site}/?account=no` },
    databaseHooks: {
      user: { create: { before: withoutPicture }, update: { before: withoutPicture } },
      session: { create: { before: async (session: object) => ({ data: { ...session, ipAddress: null, userAgent: null } }) } },
      account: { create: { before: withoutKeys }, update: { before: withoutKeys } },
    },
  } satisfies BetterAuthOptions;
}

type Template = { id: string; name: string; files: { path: string; text: string }[]; createdAt: string };
const words = (value: unknown, longest: number): value is string =>
  typeof value === "string" && value.trim() !== "" && value.length <= longest && !value.includes("\0") && value.isWellFormed();

/** A copy of exactly what a template is made of, or null. Unknown fields are not kept. */
export function readTemplate(value: unknown): Template | null {
  const { id, name, files, createdAt } = (value ?? {}) as Record<string, unknown>;
  if (!words(id, 60) || !words(name, 80) || !words(createdAt, 40) || Number.isNaN(Date.parse(createdAt))) return null;
  if (!Array.isArray(files) || !files.length || files.length > MAX_FILES) return null;
  const copies = files.map((file) => {
    const { path, text } = (file ?? {}) as Record<string, unknown>;
    return words(path, 300) && typeof text === "string" ? { path, text } : null;
  });
  if (copies.includes(null)) return null;
  return { id, name, files: copies as Template["files"], createdAt: new Date(createdAt).toISOString() };
}

export function accounts(settings: Settings): (request: Request) => Promise<Response> {
  const { pool, site } = settings;
  const auth = betterAuth(options(settings));
  const rows = async (query: string, values: unknown[]) => (await pool.query(query, values)).rows;

  /** One transaction with the person's row locked, so that two tabs can't both take the last place. */
  async function keep(person: string, { id, name, files, createdAt }: Template): Promise<Response> {
    const text = JSON.stringify(files);
    if (Buffer.byteLength(text) > MAX_BYTES) return problem("too big", 413);
    const client = await pool.connect();
    try {
      await client.query("begin");
      await client.query('select 1 from "user" where "id" = $1 for update', [person]);
      const { rows: [{ others }] } = await client.query('select count(*)::int as others from "template" where "userId" = $1 and "id" <> $2', [person, id]);
      if (others < MAX_TEMPLATES)
        await client.query(`insert into "template" ("userId", "id", "name", "files", "createdAt") values ($1, $2, $3, $4, $5)
                            on conflict ("userId", "id") do update set "name" = excluded."name", "files" = excluded."files"`,
                           [person, id, name, text, createdAt]);
      await client.query("commit");
      return others < MAX_TEMPLATES ? json({ kept: id }) : problem("full", 409);
    } catch (error) {
      await client.query("rollback").catch(() => {});
      throw error;
    } finally {
      client.release();
    }
  }

  const templates = async (person: string) =>
    (await rows('select "id", "name", "files", "createdAt" from "template" where "userId" = $1 order by "createdAt" desc', [person]))
      .map((t) => ({ ...t, files: JSON.parse(t.files) }));

  async function answer(request: Request): Promise<Response> {
    const { pathname } = new URL(request.url);
    const asked = `${request.method} ${pathname}`;
    // A page of another site can't act for someone who is signed in here.
    if (request.method !== "GET" && request.headers.get("origin") !== site) return problem("another site", 403);
    if (asked === "POST /api/auth/sign-in/social") {
      // Only the company is the visitor's choice. The way back is always this site.
      const { provider } = (await request.json().catch(() => null)) ?? {};
      if (provider !== "google" && provider !== "github") return problem("no such sign-in", 400);
      const headers = new Headers(request.headers);
      headers.delete("content-length");
      return auth.handler(new Request(request.url, { method: "POST", headers, body: JSON.stringify({ provider, callbackURL: "/?account=in", errorCallbackURL: "/?account=no" }) }));
    }
    if (SIGN_IN.has(asked)) return auth.handler(request);

    const session = await auth.api.getSession({ headers: request.headers, returnHeaders: true });
    if (!session.response) return problem("signed out", 401);
    const { user } = session.response;
    const mine = async (): Promise<Response> => {
      if (asked === "GET /api/account") {
        const [link] = await rows('select "providerId" from "account" where "userId" = $1', [user.id]);
        return json({ name: user.name, email: user.email, with: link?.providerId as Provider });
      }
      if (asked === "GET /api/account/data") // everything that is stored about this person
        return json({
          person: { name: user.name, email: user.email, since: user.createdAt },
          signsInWith: await rows('select "providerId" as "with", "accountId" as "number", "createdAt" as "since" from "account" where "userId" = $1', [user.id]),
          sessions: await rows('select "createdAt" as "since", "expiresAt" as "until" from "session" where "userId" = $1 order by "createdAt"', [user.id]),
          templates: await templates(user.id),
        });
      if (asked === "GET /api/templates") return json({ templates: await templates(user.id), most: MAX_TEMPLATES });
      if (asked === "PUT /api/templates") {
        if (Number(request.headers.get("content-length") ?? 0) > MAX_BYTES * 3) return problem("too big", 413);
        const template = readTemplate(await request.json().catch(() => null));
        return template ? keep(user.id, template) : problem("not a template", 400);
      }
      const one = /^DELETE \/api\/templates\/([\w-]{1,60})$/.exec(asked)?.[1];
      if (one) {
        await rows('delete from "template" where "userId" = $1 and "id" = $2', [user.id, one]);
        return json({ removed: one });
      }
      return problem("no such address", 404);
    };
    const response = await mine();
    for (const cookie of session.headers.getSetCookie()) response.headers.append("set-cookie", cookie); // a session in use lasts longer
    return response;
  }

  return async (request) => {
    let response: Response;
    try {
      response = await answer(request);
    } catch (error) {
      console.error("accounts:", (error as { code?: string }).code ?? (error as Error).name); // never the message: it can hold what was typed
      response = problem("not working", 503);
    }
    const open = new Response(response.body, response); // some answers come with headers that can't be changed
    open.headers.set("cache-control", "no-store");
    return open;
  };
}

/** The settings of the published site, or null where they are missing. */
function fromEnvironment(env = process.env): Settings | null {
  const { DATABASE_URL, ACCOUNTS_SECRET, GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, GITHUB_CLIENT_ID, GITHUB_CLIENT_SECRET } = env;
  const host = env.VERCEL_ENV === "production" ? env.VERCEL_PROJECT_PRODUCTION_URL : env.VERCEL_BRANCH_URL;
  if (!host || !DATABASE_URL || !ACCOUNTS_SECRET || !GOOGLE_CLIENT_ID || !GOOGLE_CLIENT_SECRET || !GITHUB_CLIENT_ID || !GITHUB_CLIENT_SECRET) return null;
  const pool = new Pool({ connectionString: DATABASE_URL, max: 3, connectionTimeoutMillis: 10_000 });
  pool.on("error", () => {}); // the database closes connections that rest; the next request opens another
  attachDatabasePool(pool);
  return {
    pool, site: `https://${host}`, secret: ACCOUNTS_SECRET,
    google: { clientId: GOOGLE_CLIENT_ID, clientSecret: GOOGLE_CLIENT_SECRET, prompt: "select_account" },
    github: { clientId: GITHUB_CLIENT_ID, clientSecret: GITHUB_CLIENT_SECRET },
  };
}

/** vercel.json sends every /api/ address here, and also names it in `at`, in case only this file's own address arrives. */
export function asAsked(request: Request): Request {
  const url = new URL(request.url);
  const at = url.searchParams.get("at");
  if (at === null) return request;
  url.searchParams.delete("at");
  if (/^\/api(\/index)?\/?$/.test(url.pathname)) url.pathname = `/api/${at}`;
  return new Request(url, request);
}

let ready: ((request: Request) => Promise<Response>) | undefined;
export default {
  async fetch(request: Request): Promise<Response> {
    if (!ready) {
      const settings = fromEnvironment();
      if (!settings) return problem("not set up", 503);
      ready = accounts(settings);
    }
    return ready(asAsked(request));
  },
};
