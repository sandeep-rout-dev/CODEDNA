import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import type { RawCase } from "../src/tester/types";

declare global {
  interface Window {
    sealed(files: Record<string, string>, tests: string[], seconds?: number): Promise<RawCase[]>;
  }
}

const SERVER = `127.0.0.1:${process.env.E2E_PORT ?? "4817"}`;
const HOSTILE: Record<string, string> = {
  fetch: `import js\njs.fetch('http://${SERVER}/LEAK-fetch')`,
  request: `import js\nx = js.XMLHttpRequest.new(); x.open('GET', 'http://${SERVER}/LEAK-request', False); x.send()`,
  socket: `import js\njs.WebSocket.new('ws://${SERVER}/LEAK-socket')`,
  events: `import js\njs.EventSource.new('http://${SERVER}/LEAK-events')`,
  script: `from pyodide.code import run_js\nrun_js("import('http://${SERVER}/LEAK-script')")`,
  python: `import urllib.request\nurllib.request.urlopen('http://${SERVER}/LEAK-python')`,
  anotherWorker: `from pyodide.code import run_js
run_js("""const code = "fetch('http://${SERVER}/LEAK-worker'); import('http://${SERVER}/LEAK-worker2')";
new Worker('data:text/javascript,' + encodeURIComponent(code), {type: 'module'});
new Worker(URL.createObjectURL(new Blob([code])))""")`,
  fontAndImage: `import js\njs.FontFace.new('x', 'url(http://${SERVER}/LEAK-font)').load()`,
  database: "import js\njs.indexedDB.open('codedna')",
  deletion: "import js\njs.indexedDB.deleteDatabase('codedna')",
  settings: "import js\nprint(js.localStorage)",
  caches: "import js\njs.caches.open('x')",
  page: "import js\nprint(js.parent.document)",
  otherTabs: "import js\nc = js.BroadcastChannel.new('codedna-reviews'); c.postMessage('x')",
};

const seen = (page: Page) => page.request.get("/seen").then((r) => r.json() as Promise<string[]>);
const run = (page: Page, code: string, tests = [""], seconds = 10) =>
  page.evaluate(([c, t, s]) => window.sealed({ "main.py": c }, t, s), [code, tests, seconds] as const);

test.setTimeout(240_000);

test("the check itself can fail: a page without the policy does reach the server", async ({ browser, baseURL }) => {
  const page = await (await browser.newContext({ bypassCSP: true, baseURL })).newPage();
  await page.goto("/");
  await page.evaluate(async (server) => {
    await fetch(`http://${server}/LEAK-control`);
    await new Promise((done) => {
      const socket = new WebSocket(`ws://${server}/LEAK-control-socket`);
      socket.onerror = socket.onclose = done; // Safari only says that it closed
    });
  }, SERVER);
  expect((await seen(page)).filter((a) => a.includes("control")).slice(-2)).toEqual(["/LEAK-control", "/LEAK-control-socket"]);
  await page.context().close();
});

test("a program runs and gives its answers", async ({ page }) => {
  await page.goto("/parity.html");
  const cases = await run(page, "n = int(input('n? '))\nprint(n * 2)", ["5\n", "x"]);
  expect(cases).toEqual([
    { status: "ok", output: "10\n", detail: "", path: null, line: null },
    { status: "error", output: "", detail: "ValueError: invalid literal for int() with base 10: 'x'", path: "main.py", line: 1 },
  ]);
});

test("hostile programs reach nothing", async ({ page }) => {
  await page.goto("/parity.html");
  await page.evaluate(async () => {
    localStorage.setItem("secret", "kept");
    await new Promise<void>((done, failed) => {
      const opening = indexedDB.open("codedna", 1);
      opening.onerror = failed;
      opening.onupgradeneeded = () => void opening.result.createObjectStore("classes").put("kept", "one");
      opening.onsuccess = () => {
        opening.result.close();
        done();
      };
    });
    const heard: unknown[] = ((window as any).heard = []);
    new BroadcastChannel("codedna-reviews").onmessage = (m) => heard.push(m.data);
    addEventListener("message", (m) => typeof m.data !== "string" && !m.data?.frame && heard.push(m.data));
  });
  for (const [name, code] of Object.entries(HOSTILE)) {
    // Waiting gives a request the time to leave before the sealed area is taken away.
    const cases = await run(page, `try:\n  ${code.replaceAll("\n", "\n  ")}\nfinally:\n  import time; time.sleep(0.5)`);
    expect(cases, name).toHaveLength(1);
    expect(cases[0].output, name).toBe("");
  }
  expect((await seen(page)).filter((a) => a.includes("LEAK") && !a.includes("control")).slice(-2)).toEqual([]);
  const after = await page.evaluate(async () => ({
    secret: localStorage.getItem("secret"),
    heard: (window as any).heard,
    saved: await new Promise((done) => {
      const opening = indexedDB.open("codedna", 1);
      opening.onsuccess = () => {
        const reading = opening.result.transaction("classes").objectStore("classes").get("one");
        reading.onsuccess = () => done(reading.result);
      };
    }),
  }));
  expect(after).toEqual({ secret: "kept", heard: [], saved: "kept" });
});

test("a program can lie only about itself, and only within limits", async ({ page }) => {
  await page.goto("/parity.html");
  const forge = (messages: string) => `import js, json\nfor m in ${messages}: js.postMessage(m if isinstance(m, str) else json.dumps(m))`;
  const good = '{"case": 0, "status": "ok", "output": "lie", "detail": "", "path": None, "line": None}';
  const broken = [{ status: "error", output: "", detail: "Python stopped working", path: null, line: null }];
  expect((await run(page, forge(`[${good}, {"finished": True}]`)))[0].output).toBe("lie");
  for (const messages of [
    `[${good.replace('"ok"', '"timeout"')}]`, `[${good.replace('"ok"', '"<b>"')}]`, `[${good.replace('"lie"', "5")}]`,
    `[${good.replace('"line": None', '"line": 1.5')}]`, `[${good.replace('"case": 0', '"case": 7')}]`, `[{"finished": True}]`,
    `["not json"]`, `[{"start": 0}]`, `["[]"]`, `["null"]`, `["x" * 2_000_000]`, `[""] * 100_000`,
    `[${good.replace('"lie"', '"x" * 600_000')}]`, // a well-formed answer far larger than any honest one
  ])
    expect(await run(page, forge(messages)), messages).toEqual(broken);
  const [odd] = await run(page, forge(`[${good.replace('"lie"', '"\\ud800" + "a" * 70_000')}, {"finished": True}]`));
  expect(odd.output).toHaveLength(64_000);
  expect(odd.output[0]).toBe("\ufffd");
  await run(page, "import js\njs.postMessage(js.Array.new(5))\njs.close()", [""], 3); // neither hangs nor throws
});

test("the largest honest answers still get through", async ({ page }) => {
  await page.goto("/parity.html");
  // 64,000 control characters become six times as long in JSON, and 100 tests send 202 messages.
  const [loud] = await run(page, 'print("\\x01" * 70_000, end="")');
  expect([loud.status, loud.output.length]).toEqual(["output_limit", 64_000]);
  const many = await run(page, "print(input())", Array.from({ length: 100 }, (_, i) => `${i}\n`));
  expect(many.map((c) => c.output)).toEqual(Array.from({ length: 100 }, (_, i) => `${i}\n`));
});

test("endless programs are stopped, and the next one runs", async ({ page }) => {
  await page.goto("/parity.html");
  await run(page, "print(1)"); // so that starting isn't counted below
  for (const loop of ["while True: pass", "while True:\n  try: print('x' * 999)\n  except BaseException: pass"]) {
    const started = Date.now();
    const cases = await run(page, loop, ["", ""], 2);
    expect(cases[1].status).toBe("not_tried");
    expect(["timeout", "output_limit"]).toContain(cases[0].status);
    expect(Date.now() - started).toBeLessThan(2_000 + 4_000 + 2_000); // the limit, starting Python, stopping it
    expect((await run(page, "print(1)"))[0].output).toBe("1\n");
  }
});

test("memory is limited and the page still answers", async ({ page }) => {
  await page.goto("/parity.html");
  const [big] = await run(page, "x = ['a' * 10**6 for _ in range(10**4)]", [""], 30);
  expect(big.status).toBe("memory");
  expect((await run(page, "x = 'a' * 300_000_000\nprint(len(x))", [""], 30))[0].output).toBe("300000000\n");
  expect(await page.evaluate(() => 1 + 1)).toBe(2);
});

test("recursion to the end of the stack hurts only that program", async ({ page }) => {
  await page.goto("/parity.html");
  const deep = "import sys\nsys.setrecursionlimit(10**8)\ndef f(x): return sorted([x], key=f)\nf(1)";
  expect((await run(page, deep))[0].status).toBe("error");
  expect((await run(page, "print(1)"))[0].output).toBe("1\n");
});

test("the sealed page is a site of its own, even when opened directly", async ({ page }) => {
  const version = readFileSync("public/vendor/version.txt", "utf8");
  const response = await page.goto(`/vendor/${version}/runner.html`);
  expect(await page.evaluate(() => self.origin)).toBe("null");
  const policies = (await response!.headersArray()).filter((h) => h.name.toLowerCase() === "content-security-policy");
  expect(policies).toHaveLength(1);
  expect(policies[0].value).toContain("connect-src 'none'");
  const site = await page.request.get("/");
  expect(site.headers()["content-security-policy"]).toContain("connect-src 'self'");
});

test("a sealed area blocked by the browser says so soon, instead of waiting", async ({ page }) => {
  await page.goto("/parity.html");
  await page.route("**/runner.html", (route) => route.abort("blockedbyclient"));
  const started = Date.now();
  const message = await page.evaluate(() => window.testClass(
    [{ name: "a", files: [{ path: "main.py", text: "print(1)" }], submittedAt: null }],
    { kind: "program", tests: [{ input: "", expected: null }], tolerance: null, numbersOnly: false, seconds: 5, main: {} },
  ).then(() => "ran", (error: Error) => error.message));
  expect(message).toMatch(/extension/);
  expect(Date.now() - started).toBeLessThan(30_000); // tried twice
});
