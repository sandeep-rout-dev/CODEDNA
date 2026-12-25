// Records docs/img/demo.gif, the tour at the top of the README. Needs ffmpeg on the PATH.
//   npm run build && node scripts/record-demo.mjs
import { spawn, spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";

const PORT = "4831";
const web = fileURLToPath(new URL("..", import.meta.url));
const images = fileURLToPath(new URL("../../docs/img", import.meta.url));
const gif = join(images, "demo.gif");
mkdirSync(images, { recursive: true });

const server = spawn(process.execPath, ["scripts/serve.mjs", "dist", PORT], { cwd: web });
await new Promise((ready, failed) => {
  server.stdout.once("data", ready);
  server.once("exit", () => failed(new Error(`The site did not start: is port ${PORT} in use?`)));
});
const folder = mkdtempSync(join(tmpdir(), "codedna-demo-"));
const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  page.setDefaultTimeout(60_000);
  const wait = (ms) => page.waitForTimeout(ms);
  const show = (hash) => page.evaluate((h) => void (location.hash = h), hash);
  const button = (name) => page.getByRole("button", { name, exact: true });
  const result = page.getByRole("region", { name: "Result" }).getByRole("img", { name: /^Similarity \d/ });

  // The first downloads (engine, editor, graph) are waited out before recording.
  await page.goto(`http://127.0.0.1:${PORT}/`);
  await button("Compare two programs").click();
  await result.waitFor();
  await show("#/tools/graph");
  await page.getByRole("img", { name: /A graph of/ }).waitFor();
  await show("#/");
  await page.getByRole("heading", { level: 1, name: /^Names change/ }).waitFor();
  await button("Stop the movement").first().click(); // small things that never rest would make the file many times larger
  await page.evaluate(() => scrollTo(0, 0));
  await wait(1500);

  // Pictures are taken as fast as the page allows; each is shown for as long as it really lasted.
  const frames = [];
  let recording = true;
  const recorder = (async () => {
    while (recording) {
      const path = join(folder, `${String(frames.length).padStart(5, "0")}.png`).replaceAll("\\", "/");
      const at = Date.now();
      await page.screenshot({ path });
      frames.push({ path, at });
    }
  })();

  await wait(1000);
  await page.getByLabel("Put your name in the code").pressSequentially("Asha", { delay: 160 });
  await wait(700);
  await button("Python").click(); // the colour of the page changes, the DNA doesn't
  await wait(2200);
  await button("Compare two programs").click();
  await result.waitFor();
  await wait(2800);
  await page.getByRole("group", { name: "Matches in Program A" }).getByRole("button").first().evaluate((b) => b.click()); // a normal click would scroll the page
  await wait(1700);

  await show("#/class/sample");
  const map = page.getByRole("application", { name: /Class heatmap/ });
  await map.scrollIntoViewIfNeeded();
  await wait(900);
  const box = await map.locator("canvas").boundingBox();
  await page.mouse.move(box.x + box.width * 0.3, box.y + box.height * 0.6);
  await page.mouse.move(box.x + box.width * 0.9, box.y + box.height * 0.1, { steps: 12 });
  await wait(1200);

  await show("#/tools/graph");
  await page.getByRole("img", { name: /A graph of/ }).waitFor();
  await wait(2000);
  await page.getByRole("link", { name: "asha and bilal" }).first().click();
  await page.getByRole("heading", { name: "Why these two?" }).waitFor();
  await wait(2600);
  recording = false;
  await recorder;

  const end = Date.now();
  const list = frames.map(({ path, at }, i) =>
    `file '${path}'\nduration ${((frames[i + 1]?.at ?? end) - at) / 1000}`);
  const names = join(folder, "frames.txt");
  writeFileSync(names, [...list, `file '${frames.at(-1).path}'`].join("\n"));
  const made = spawnSync("ffmpeg", ["-y", "-v", "error", "-f", "concat", "-safe", "0", "-i", names, "-vf",
    "fps=10,scale=960:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=128:stats_mode=diff[p];"
    + "[b][p]paletteuse=dither=none:diff_mode=rectangle", gif], { stdio: "inherit" });
  if (made.status !== 0) throw new Error("ffmpeg could not make the GIF");
  console.log(`${gif}: ${frames.length} pictures, ${(statSync(gif).size / 1e6).toFixed(1)} MB`);
} finally {
  await browser.close();
  server.kill();
  rmSync(folder, { recursive: true, force: true });
}
