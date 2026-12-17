// Serves a built site with the real security headers from vercel.json, so that tests and
// local previews run under the same rules as the published site.
//   node scripts/serve.mjs dist 4817
import { createReadStream, readFileSync, statSync } from "node:fs";
import { createServer } from "node:http";
import { extname, join, normalize, resolve } from "node:path";

const [folder = "dist", port = "4817"] = process.argv.slice(2);
const root = resolve(folder);
const rules = JSON.parse(readFileSync(new URL("../vercel.json", import.meta.url))).headers;
const TYPES = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".mjs": "text/javascript",
  ".css": "text/css", ".json": "application/json", ".wasm": "application/wasm",
  ".svg": "image/svg+xml", ".zip": "application/zip", ".txt": "text/plain; charset=utf-8",
};

const seen = []; // every address asked for, so that tests can check what left the browser

const server = createServer((request, response) => {
  const path = decodeURIComponent(new URL(request.url, "http://localhost").pathname);
  if (path === "/seen") {
    response.writeHead(200, { "Content-Type": "application/json" }).end(JSON.stringify(seen));
    return;
  }
  seen.push(request.url);
  const file = join(root, normalize(path.endsWith("/") ? `${path}index.html` : path));
  for (const rule of rules)
    if (new RegExp(`^${rule.source}$`).test(path))
      for (const { key, value } of rule.headers) response.setHeader(key, value);
  let size;
  try {
    const info = statSync(file);
    if (!file.startsWith(root) || !info.isFile()) throw new Error("not a file");
    size = info.size;
  } catch {
    response.writeHead(404).end("Not found");
    return;
  }
  response.writeHead(200, {
    "Content-Type": TYPES[extname(file)] ?? "application/octet-stream",
    "Content-Length": size,
  });
  if (request.method === "HEAD") response.end();
  else createReadStream(file).pipe(response);
});
server.on("upgrade", (request, socket) => {
  seen.push(request.url);
  socket.destroy();
});
server.listen(Number(port), "127.0.0.1", () => console.log(`http://127.0.0.1:${port}`));
