// The accounts server for this computer: a small Postgres in memory, and a page that stands in
// for Google and GitHub, with invented people. Used by `npm run dev` and the tests. It is not
// part of the published site, and nothing in it contacts anyone.
import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { PGLiteSocketServer } from "@electric-sql/pglite-socket";
import pg from "pg";
import { accounts } from "../api/index.ts";

export const PEOPLE = {
  asha: { name: "Asha Rao", email: "asha@school.test" },
  bilal: { name: "Bilal Khan", email: "bilal@school.test" },
};

/** `site` is the address the pages are served from. */
export async function standIn(site) {
  const db = await PGlite.create();
  await db.exec(readFileSync(new URL("../db/tables.sql", import.meta.url), "utf8"));
  const socket = new PGLiteSocketServer({ db, port: 0, host: "127.0.0.1" });
  await socket.start();
  const pool = new pg.Pool({ connectionString: `postgres://postgres:postgres@${socket.getServerConn()}/postgres`, max: 1 });
  let broken = false;

  // The library asks Google or GitHub to turn the code into a key. Here the code is the key.
  const fetchForReal = globalThis.fetch;
  globalThis.fetch = async (address, init) => {
    const url = String(address?.url ?? address);
    if (!/^https:\/\/(github\.com\/login\/oauth\/access_token|oauth2\.googleapis\.com\/token)/.test(url)) return fetchForReal(address, init);
    const code = new URLSearchParams(String(init?.body ?? "")).get("code");
    return Response.json({ access_token: code, refresh_token: "REFRESHKEY", token_type: "bearer", scope: "user:email" });
  };
  // The AI that suggests clearer wording: a pretend one, which knows a few words and some ways to go wrong.
  const passedOn = []; // what it was sent, for the tests
  const pretendAI = async (address, init) => {
    const body = JSON.parse(init.body);
    passedOn.push({ address, key: init.headers.authorization, body });
    const { sentences } = JSON.parse(body.messages.at(-1).content);
    const text = sentences.join(" ");
    if (text.includes("CREDITGONE")) return new Response("{}", { status: 402 });
    if (text.includes("AIDOWN")) return new Response("SECRET details", { status: 500 });
    if (text.includes("AISILENT")) throw new DOMException("too slow", "TimeoutError");
    const better = sentences.map((s) => s.replace(/\bbuild in\b/, "built in").replace("it is very important", "is very important").replace("We was", "We were"));
    const said = text.includes("NONSENSE") ? "Sure! Here you go." : JSON.stringify({ sentences: text.includes("TOOFEW") ? better.slice(1) : better });
    return Response.json({ choices: [{ message: { content: said } }] });
  };
  const provider = (name) => ({
    clientId: `stand-in-${name}`, clientSecret: "stand-in",
    authorizationEndpoint: `${site}/stand-in/${name}`,
    getUserInfo: async ({ accessToken }) => {
      const id = `${name}-${accessToken}`;
      return { user: { ...PEOPLE[accessToken], id, emailVerified: true, image: "https://pictures.test/face.png" }, data: { id, sub: id } };
    },
  });
  const answer = accounts({ pool, site, secret: "only-for-this-computer-Zr1mXv7LkP0sYt4WnB6d", google: provider("google"), github: provider("github"),
    writer: { key: "PRETENDKEY", fetch: pretendAI } });

  /** The page where a visitor would choose an account at Google or GitHub. */
  const choose = (url) => {
    const back = (more) => `/api/auth/callback/${url.pathname.split("/")[2]}?${new URLSearchParams({ state: url.searchParams.get("state") ?? "", ...more })}`;
    const link = (href, text) => `<p><a href="${href.replaceAll("&", "&amp;")}">${text}</a></p>`;
    return new Response(`<!doctype html><html lang="en"><title>Stand-in</title><h1>Stand-in for ${url.pathname.endsWith("github") ? "GitHub" : "Google"}</h1>` +
      Object.entries(PEOPLE).map(([code, { name }]) => link(back({ code }), name)).join("") + link(back({ error: "access_denied" }), "Cancel"),
      { headers: { "content-type": "text/html; charset=utf-8" } });
  };

  return {
    pool, passedOn,
    /** For tests: whether the server answers at all. */
    set broken(now) { broken = now; },
    /** The answer to a request, or null if it is not for this server. */
    async answer(request) {
      const url = new URL(request.url);
      if (/^\/stand-in\/(google|github)$/.test(url.pathname)) return choose(url);
      if (!url.pathname.startsWith("/api/")) return null;
      return broken ? new Response("", { status: 500 }) : answer(request);
    },
    async stop() {
      globalThis.fetch = fetchForReal;
      await pool.end();
      await socket.stop();
      await db.close();
    },
  };
}

/** Answer a request of Node's own server. Returns whether it was for this server. */
export async function handle(server, site, request, response) {
  if (!/^\/(api|stand-in)\//.test(request.url)) return false;
  const parts = [];
  for await (const part of request) parts.push(part);
  const answer = await server.answer(new Request(new URL(request.url, site), {
    method: request.method,
    headers: Object.entries(request.headers).flatMap(([name, value]) => [value].flat().map((v) => [name, v])),
    body: parts.length ? Buffer.concat(parts) : undefined,
  }));
  response.statusCode = answer.status;
  for (const [name, value] of answer.headers) if (name !== "set-cookie") response.setHeader(name, value);
  if (answer.headers.getSetCookie().length) response.setHeader("set-cookie", answer.headers.getSetCookie());
  response.end(Buffer.from(await answer.arrayBuffer()));
  return true;
}
