// @vitest-environment node
import { readFileSync } from "node:fs";
import { expect, test } from "vitest";

const read = (path: string) => readFileSync(path, "utf8");
const SITE = "https://codedna-ochre.vercel.app/";

test("search engines may read the site, and are told its one address", () => {
  expect(read("public/robots.txt")).toContain(`Sitemap: ${SITE}sitemap.xml`);
  expect(read("public/robots.txt")).not.toContain("Disallow");
  expect(read("public/sitemap.xml")).toContain(`<loc>${SITE}</loc>`);
  expect(read("index.html")).toContain(`<link rel="canonical" href="${SITE}" />`);
  expect(read("index.html")).toMatch(/<meta name="google-site-verification" content="[\w-]{40,}" \/>/); // or Google forgets whose site it is
});

test("the front page has the same title before and after it starts", () => {
  const title = /<title>(.+)<\/title>/.exec(read("index.html"))![1];
  expect(title).toContain("code similarity checker");
  expect(read("src/App.tsx")).toContain(`return "${title}"`);
});
