// Makes public/social.png, the picture shown when someone shares the site's address, and the
// icon that phones use, from the finished front page and the logo.
//   npm run build && node scripts/build_social.mjs
import { spawn } from "node:child_process";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";

const PORT = "4832";
const web = fileURLToPath(new URL("..", import.meta.url));
const out = (name) => fileURLToPath(new URL(`../public/${name}`, import.meta.url));

const server = spawn(process.execPath, ["scripts/serve.mjs", process.argv[2] ?? "dist", PORT], { cwd: web });
await new Promise((ready, failed) => {
  server.stdout.once("data", ready);
  server.once("exit", () => failed(new Error(`The site did not start: is port ${PORT} in use?`)));
});
const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: 1500, height: 788 }, deviceScaleFactor: 0.8, reducedMotion: "reduce", bypassCSP: true });
  await page.goto(`http://127.0.0.1:${PORT}/`);
  await page.addStyleTag({ content: `
    .site-head { position: static; border: 0; background: none; }
    .site-head .row { justify-content: center; } .site-head .row > :not(.brand), .hero .big-buttons, .hero > .pause { display: none !important; }
    .site-head .brand { font-size: 2rem; } .site-head .brand img { width: 46px; height: 46px; }
    #root { background: var(--wash) 0 0 / 100% 788px no-repeat; } .hero { padding-top: 1.6rem; background: none; } .hero > .sub { margin-bottom: 2.4rem; }
    .floating :nth-child(2), .floating :nth-child(4), .floating :nth-child(8) { display: none; }
  ` });
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: out("social.png") }); // 1200 by 630
  await page.setViewportSize({ width: 225, height: 225 }); // 180 points at this scale
  await page.setContent(`<body style="margin:0">${readFileSync(out("icon.svg"), "utf8").replace("<svg", '<svg width="225" height="225"').replace('rx="7"', 'rx="0"')}</body>`);
  await page.screenshot({ path: out("apple-touch-icon.png") });
} finally {
  await browser.close();
  server.kill();
}
