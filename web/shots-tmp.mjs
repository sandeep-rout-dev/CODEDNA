import { chromium } from "playwright";
const [out, width, ...paths] = process.argv.slice(2);
const browser = await chromium.launch();
await Promise.all(["dark", "light"].map(async (theme) => {
  const context = await browser.newContext({ viewport: { width: Number(width), height: 900 }, reducedMotion: "reduce" });
  await context.addInitScript((t) => localStorage.setItem("codedna-theme", t), theme);
  for (const path of paths) {
    const page = await context.newPage();
    await page.goto(`http://127.0.0.1:4818/#/${path}`);
    await page.getByRole("heading", { level: 1 }).first().waitFor();
    await page.waitForTimeout(900);
    const wide = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    if (wide > 0) console.log(`${theme} ${path || "landing"} ${width}: ${wide}px too wide`);
    await page.screenshot({ path: `${out}/${(path || "landing").replaceAll("/", "_")}-${theme}-${width}.png`, fullPage: true });
    await page.close();
  }
}));
await browser.close();
