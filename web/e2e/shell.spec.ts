import { expect, type Locator, type Page, test } from "@playwright/test";
import { PAGES } from "./pages";

/** Down the page as a reader goes, with the wheel, until this is well in view. */
async function scrollTo(page: Page, what: Locator) {
  await page.mouse.move(640, 360);
  await expect(async () => {
    await page.mouse.wheel(0, 250);
    await page.waitForTimeout(80);
    expect((await what.boundingBox())!.y).toBeLessThan(500);
  }).toPass({ intervals: [50] });
}
const wide = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

test("no page is wider than its window, from a small phone to a large screen", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  for (const path of PAGES) {
    await page.goto(`/#${path}`);
    await page.getByRole("heading", { level: 1 }).first().waitFor();
    for (const width of [320, 360, 390, 586, 768, 1024, 1440, 1920]) {
      await page.setViewportSize({ width, height: 800 });
      expect(await wide(page), `${path} at ${width}`).toBeLessThanOrEqual(0);
    }
  }
});

test("nothing on the front page is cut off at the side", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await page.getByRole("heading", { level: 1 }).waitFor();
  for (const [width, height] of [[320, 800], [360, 800], [390, 800], [586, 800], [680, 800], [768, 800], [1024, 800], [1152, 800], [1440, 800], [1920, 1200], [2560, 1600]]) {
    await page.setViewportSize({ width, height });
    // The page itself cuts off what sticks out, so its width says nothing. These parts scroll, or are drawn to run off.
    const cut = await page.evaluate(() => [...document.querySelectorAll(".landing :is(h1, h2, h3, p, a, button, li, summary, dt, dd, code)")]
      .filter((e) => !e.closest(".cards, .static-code, .stage, [aria-hidden='true']") && e.getClientRects().length)
      .filter((e) => { const r = e.getBoundingClientRect(); return r.left < -1 || r.right > innerWidth + 1; })
      .map((e) => e.textContent!.slice(0, 40)));
    expect(cut, `at ${width}`).toEqual([]);
    const code = await page.locator(".linked-code .static-code").evaluateAll((all) => all.map((e) => e.scrollWidth - e.clientWidth)); // the two that are there to be compared
    expect(Math.max(...code), `the linked programs at ${width}`).toBeLessThanOrEqual(1);
  }
});

test("on a slow connection the demo says at once that it is working, and keeps the focus", async ({ page }) => {
  let arrive = () => {};
  const held = new Promise<void>((done) => { arrive = done; });
  await page.route("**/assets/LiveDemo*.js", async (route) => { await held; await route.continue(); });
  await page.goto("/");
  const compare = page.getByRole("button", { name: "Compare", exact: true });
  await compare.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByText("Comparing. The first time", { exact: false })).toBeVisible();
  await expect(compare).toBeFocused();
  arrive();
  await expect(page.getByRole("status").filter({ hasText: "Done. Moderate similarity: 0.66 out of 1." })).toBeAttached({ timeout: 60_000 });
  await expect(compare).toBeFocused();
});

test("on a phone, comparing brings the result into view", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await page.getByRole("button", { name: "Compare two programs" }).click();
  await expect(page.getByRole("heading", { name: "Why these two?" })).toBeInViewport({ timeout: 60_000 });
});

test("Log in and Sign up are in the header at every size", async ({ page }) => {
  await page.goto("/");
  for (const width of [360, 390, 600, 768, 960, 1280]) {
    await page.setViewportSize({ width, height: 800 });
    await expect(page.getByRole("button", { name: "Log in" })).toBeInViewport({ ratio: 1 });
    await expect(page.getByRole("button", { name: /^Sign up/ })).toBeInViewport({ ratio: 1 });
  }
});

test("the Tools menu opens under the mouse and stays open for a click", async ({ page }) => {
  await page.goto("/");
  const tools = page.getByRole("button", { name: "Tools", exact: true });
  const batch = page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: /^Batch Check/ });
  await tools.hover();
  await expect(batch).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(batch).toBeHidden();
  await page.mouse.move(700, 600);
  await tools.hover();
  await expect(batch).toBeVisible();
  await tools.click();
  await expect(batch).toBeVisible();
  await tools.click();
  await expect(batch).toBeHidden();
  await page.mouse.move(700, 600);
  await page.waitForTimeout(300);
  await tools.click(); // at once, before the mouse alone would have opened it
  await page.waitForTimeout(300);
  await expect(batch).toBeVisible();
  await tools.click();
  await expect(batch).toBeHidden();
  await tools.press("Enter");
  await batch.focus(); // not with Tab, which skips links in Safari unless its owner chose otherwise
  await page.mouse.move(700, 600);
  await page.waitForTimeout(400);
  await expect(batch).toBeVisible(); // the mouse leaves, but the keyboard is in the menu
  await batch.click();
  await expect(page.getByRole("heading", { level: 1, name: "Batch Check" })).toBeVisible();
  await expect(batch).toBeHidden();
});

test("the account window keeps the focus, and gives it back", async ({ page, browserName }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Log in" }).focus();
  await page.keyboard.press("Enter");
  const box = page.getByRole("dialog", { name: "Welcome back" });
  await expect(box).toBeVisible();
  for (let i = 0; i < 12; i++) {
    await page.keyboard.press("Tab");
    // A browser may step through its own buttons at the end, where the page has no focus.
    expect(await page.evaluate(() => document.activeElement === document.body || !!document.activeElement?.closest("dialog"))).toBe(true);
  }
  await page.keyboard.press("Escape");
  await expect(box).toBeHidden();
  if (browserName !== "webkit") await expect(page.getByRole("button", { name: "Log in" })).toBeFocused();
});

test("the page is light on a dark computer, and a visitor who chose dark never sees light", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("/");
  const colour = () => page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  expect(await colour()).toBe("rgb(255, 255, 255)");
  await page.getByRole("button", { name: "Switch to dark theme" }).click();
  await expect.poll(colour).toBe("rgb(12, 10, 20)"); // the change takes a moment to spread
  await page.route("**/assets/*.js", (route) => route.abort()); // so only what comes before the page itself has run
  await page.reload();
  expect(await colour()).toBe("rgb(12, 10, 20)");
  await page.evaluate(() => localStorage.setItem("codedna-theme", "glow"));
  await page.reload();
  expect(await colour()).toBe("rgb(28, 11, 43)");
});

test("nothing moves by itself for people who asked for less, and one press stops it for everyone", async ({ page }) => {
  const moving = () => page.evaluate(() => document.getAnimations().filter((a) =>
    a.playState === "running" && a.effect!.getComputedTiming().iterations === Infinity).length);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  await page.getByRole("heading", { level: 1 }).waitFor();
  expect(await moving()).toBeGreaterThan(10);
  await page.getByRole("button", { name: "Stop the movement" }).first().click();
  expect(await moving()).toBe(0);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.reload();
  await page.getByRole("heading", { level: 1 }).waitFor();
  expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
  await expect(page.getByRole("button", { name: "Stop the movement" }).first()).toBeHidden();
  await expect.poll(async () => (await picture(page, ".headline .strand")).length).toBeGreaterThan(20_000);
  const [strand, colour] = [await picture(page, ".headline .strand"), await world(page)];
  await page.waitForTimeout(5000); // the strand is a drawing and the languages go by a clock: no list of animations knows them
  expect(await picture(page, ".headline .strand") === strand).toBe(true);
  expect(await world(page)).toBe(colour);
});

test("in high contrast, what is open or chosen stands out", async ({ page, browserName }) => {
  test.skip(browserName === "webkit", "Safari has no such mode");
  await page.emulateMedia({ forcedColors: "active", reducedMotion: "reduce" });
  const paints = (all: string) => page.locator(all).evaluateAll((found) => found.map((e) => getComputedStyle(e).backgroundColor));
  for (const [path, chosen, others] of [
    ["/", ".keys [aria-pressed='true']", ".keys [aria-pressed='false']"], ["/", ".themes [aria-pressed='true']", ".themes [aria-pressed='false']"],
    ["/tools/tester", "nav.tools [aria-current]", "nav.tools a:not([aria-current])"], ["/docs", ".steps [aria-selected='true']", ".steps [aria-selected='false']"],
  ]) {
    await page.goto(`/#${path}`);
    await page.locator(chosen).first().waitFor();
    const [mine, rest] = [await paints(chosen), await paints(others)];
    expect(rest.length, chosen).toBeGreaterThan(1);
    expect(rest, chosen).not.toContain(mine[0]);
  }
  const line = (n: number) => page.locator(".site-head .pages > a").nth(n).evaluate((a) => getComputedStyle(a, "::after").backgroundColor);
  expect(await line(1), "Docs, the open page").not.toBe(await line(2));
  await page.goto("/#/class/sample");
  await page.getByRole("tabpanel").waitFor();
  expect(await page.locator(".class-head").evaluate((e) => getComputedStyle(e).borderImageSource)).toBe("none");
});

const picture = (page: Page, canvas: string) => page.locator(canvas).first().evaluate((c: HTMLCanvasElement) => c.toDataURL());

test("the DNA turns, can be spun, and stands still when it is stopped", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  const drawn = () => picture(page, ".headline .strand");
  await expect.poll(async () => (await drawn()).length).toBeGreaterThan(20_000);
  const first = await drawn();
  await expect.poll(async () => (await drawn()) !== first).toBe(true);
  await page.getByRole("button", { name: "Stop the movement" }).first().click();
  await page.waitForTimeout(200);
  const stopped = await drawn();
  await page.waitForTimeout(400);
  expect(await drawn()).toBe(stopped);
  const { x, y, width, height } = (await page.locator(".headline").boundingBox())!;
  await page.mouse.move(x + width / 2, y + height / 2);
  await page.mouse.down();
  await page.mouse.move(x + width / 2 + 90, y + height / 2, { steps: 4 });
  await page.mouse.up();
  expect(await drawn()).not.toBe(stopped);
});

const world = (page: Page) => page.evaluate(() => document.documentElement.dataset.world);
const COLOUR = { violet: "rgb(161, 139, 255)", green: "rgb(52, 221, 154)" };

test("another language fills the first screen with its colour, from the key that was pressed", async ({ page }) => {
  await page.goto("/");
  const screen = page.locator(".hero");
  await expect(screen).toHaveCSS("background-color", COLOUR.violet);
  await page.getByLabel("Put your name in the code").fill("Asha Rao");
  await page.getByRole("group", { name: "Write it in" }).getByRole("button", { name: "Python" }).click();
  await expect(page.getByRole("group", { name: "The program in Python" })).toHaveText("Asha_Rao = 0\nwhile Asha_Rao < 10:\n    Asha_Rao = Asha_Rao + 1");
  expect(await world(page)).toBe("green");
  await expect(screen).toHaveCSS("background-color", COLOUR.green);
  await page.waitForTimeout(5000); // someone uses it, so it no longer goes on by itself
  expect(await world(page)).toBe("green");
});

test("the last colour never comes back, neither when the next one has covered the screen nor when another key is pressed meanwhile", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("heading", { level: 1 }).waitFor();
  const wrong = await page.evaluate(async () => {
    const [screen, layer] = [".hero", ".flood"].map((s) => document.querySelector<HTMLElement>(s)!);
    const keys = [...document.querySelectorAll<HTMLElement>(".keys button")];
    const seen: string[] = [];
    const watch = async (ms: number) => { // in every picture that is drawn: where nothing spreads, the screen has the colour of its world
      for (const end = performance.now() + ms; performance.now() < end; await new Promise(requestAnimationFrame)) {
        const { world } = document.documentElement.dataset;
        if (!layer.getAnimations().length && !screen.classList.contains(`tint-${world}`)) seen.push(`${screen.className} in ${world}`);
      }
    };
    for (const [key, ms] of [["Python", 500], ["Java", 500], ["JS", 2200], ["C", 2200]] as const) {
      const [last, spreading] = [document.documentElement.dataset.world, layer.getAnimations().length > 0];
      keys.find((k) => k.textContent!.split(",")[0] === key)!.click();
      await new Promise(requestAnimationFrame); // before the next picture is drawn
      if (spreading && !screen.classList.contains(`tint-${last}`)) seen.push(`${screen.className} under ${key}, not ${last}`);
      await watch(ms);
    }
    return [...seen, ...(screen.classList.contains("tint-blue") ? [] : [`in the end ${screen.className}`])];
  });
  expect(wrong).toEqual([]);
});

test("whoever is in the small program with the keyboard stays there", async ({ page }) => {
  await page.goto("/");
  const code = page.getByRole("group", { name: "The program in C++" });
  await code.focus();
  await page.waitForTimeout(5000); // by itself it would have gone on to the next language
  await expect(code).toBeFocused();
  await page.getByRole("group", { name: "Write it in" }).getByRole("button", { name: "Python" }).press("Enter");
  await expect(page.getByRole("group", { name: "The program in Python" })).toBeVisible();
});

test("the first screen goes through the languages by itself until it is stopped", async ({ page }) => {
  await page.goto("/");
  await expect.poll(() => world(page)).toBe("green");
  await page.getByRole("button", { name: "Stop the movement" }).first().click();
  await page.waitForTimeout(5000);
  expect(await world(page)).toBe("green");
});

test("the story goes on as the page is scrolled, and shows every step at once where nothing may move", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  const steps = page.getByRole("region", { name: "From code to DNA" }).getByRole("listitem");
  const middle = (n: number) => steps.nth(n).evaluate((li) => { const { top, height } = li.getBoundingClientRect(); window.scrollBy({ top: top + height / 2 - innerHeight * 0.54, behavior: "instant" }); });
  const seen = new Set<string>();
  for (let n = 0; n < 5; n++) {
    await middle(n);
    await expect(steps.nth(n)).toHaveClass("now");
    await page.waitForTimeout(900);
    seen.add(await picture(page, ".picture canvas"));
  }
  expect(seen.size).toBe(5);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await middle(2);
  await expect(steps.nth(2)).toHaveClass("now");
  await page.waitForTimeout(200);
  const still = await picture(page, ".picture canvas");
  await page.waitForTimeout(400);
  expect(await picture(page, ".picture canvas")).toBe(still);
});

test("a theme chosen on the front page spreads over it, and is remembered", async ({ page }) => {
  await page.goto("/");
  await page.evaluate(() => { // counts what is asked to spread, however soon it is over
    const seen = window as unknown as { spreads: number };
    seen.spreads = 0;
    const animate = Element.prototype.animate;
    Element.prototype.animate = function (...how) { if (String((how[1] as KeyframeAnimationOptions)?.pseudoElement).includes("view-transition-new")) seen.spreads++; return animate.apply(this, how); };
  });
  const looks = page.getByRole("region", { name: "Three ways to look at it" });
  await looks.getByRole("button", { name: /^Dark/ }).click();
  await expect(looks.getByRole("button", { name: /^Dark/ })).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("body")).toHaveCSS("background-color", "rgb(12, 10, 20)");
  await expect.poll(() => page.evaluate(() => (window as unknown as { spreads: number }).spreads === ("startViewTransition" in document ? 1 : 0))).toBe(true);
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
});

test("a press while a theme spreads is not lost", async ({ page }) => {
  await page.goto("/#/docs");
  const [button, about] = [page.getByRole("button", { name: /^Switch to/ }), page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "About" })];
  const middle = async (what: Locator) => { const { x, y, width, height } = (await what.boundingBox())!; return [x + width / 2, y + height / 2] as const; };
  const [[x, y], [toX, toY]] = [await middle(button), await middle(about)];
  await page.mouse.click(x, y); // the mouse itself: from light over dark to glow, as fast as someone presses twice
  await page.waitForTimeout(200);
  await page.mouse.click(x, y);
  await expect(page.locator("html")).toHaveAttribute("data-theme", "glow");
  await page.waitForTimeout(200);
  await page.mouse.click(toX, toY);
  await expect(page.getByRole("heading", { level: 1, name: "About CodeDNA" })).toBeVisible();
  await page.setViewportSize({ width: 820, height: 1180 }); // in the menu of a smaller window: it must stay open, and nothing behind it be pressed
  await page.goto("/#/docs");
  await page.getByRole("button", { name: "Menu" }).click();
  const key = page.locator(".sheet").getByRole("button", { name: /^Switch to/ });
  await page.waitForTimeout(400);
  const [menuX, menuY] = await middle(key);
  await page.mouse.click(menuX, menuY); // from glow to light
  await page.waitForTimeout(300);
  await page.mouse.click(menuX, menuY);
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await expect(key).toBeVisible();
  expect(page.url()).toMatch(/#\/docs$/);
});

test("the theme keys at the foot of a page can be pressed on a large screen", async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1000 });
  await page.goto("/#/about");
  const dark = page.getByRole("contentinfo").getByRole("button", { name: "Dark" });
  await dark.scrollIntoViewIfNeeded();
  const { x, y, width, height } = (await dark.boundingBox())!;
  await page.mouse.click(x + width / 2, y + height / 2); // where a person would press, whatever lies over it
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
});

test("whatever gets the focus on the front page can be seen, on the way down and on the way back", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  for (const [width, height] of [[1280, 800], [590, 610]]) {
    await page.setViewportSize({ width, height });
    await page.goto("/");
    await page.getByRole("heading", { level: 1 }).waitFor();
    await page.waitForTimeout(1500);
    const hidden = await page.evaluate(async () => {
      const all = [...document.querySelectorAll<HTMLElement>("main :is(a, button, input, summary):not([tabindex='-1'])")].filter((e) => e.getClientRects().length);
      const bad: string[] = [];
      for (const [way, list] of [["down", all], ["back", all.toReversed()]] as const)
        for (const e of list) {
          e.focus();
          await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
          const { left, top, width: w, height: h } = e.getBoundingClientRect();
          const [x, y] = [left + w / 2, top + Math.min(h / 2, 30)];
          const there = document.elementFromPoint(x, y);
          if (!there || !(e.contains(there) || there.contains(e))) bad.push(`${way}: ${(e.getAttribute("aria-label") ?? e.textContent ?? e.id).trim().slice(0, 40)} at ${Math.round(y)} of ${innerHeight}, behind ${there?.closest("section, header")?.className ?? "nothing"}`);
        }
      return bad;
    });
    expect(hidden, `${width} by ${height}`).toEqual([]);
  }
});

test("the strand never passes behind a word in the header", async ({ page }) => {
  for (const [width, path] of [[1024, "/docs"], [1280, "/benchmarks"], [1280, "/tools/similarity"], [1440, "/class/sample/pair/1"], [1920, "/privacy"], [1280, "/"], [900, "/"], [390, "/"]] as const) {
    await page.setViewportSize({ width, height: 800 });
    await page.goto(`/#${path}`);
    await page.locator(path === "/" ? ".headline .strand" : ".page-strand canvas").first().waitFor();
    for (const wait of [1500, 500, 500]) { // it turns meanwhile
      await page.waitForTimeout(wait);
      const behind = await page.evaluate(() => [...document.querySelectorAll<HTMLCanvasElement>(".headline .strand, .page-strand canvas")].flatMap((canvas) => {
        const at = canvas.getBoundingClientRect();
        const sharp = canvas.width / at.width;
        const clear = parseFloat(/(?:transparent|rgba\(0, 0, 0, 0\)) ([\d.]+)px/.exec(getComputedStyle(canvas.classList.contains("strand") ? canvas : canvas.parentElement!).maskImage)?.[1] ?? "-1"); // left out down to here
        return [...document.querySelectorAll(".site-head :is(.pages > a, .tools-button, .log-in, .brand)")].filter((word) => {
          const { left, top, bottom, width: wide, height } = word.getBoundingClientRect();
          if (!wide || bottom - at.top < clear) return false;
          const { data } = canvas.getContext("2d")!.getImageData((left - at.left) * sharp, Math.max(0, (top - at.top) * sharp), wide * sharp, height * sharp);
          return data.filter((v, i) => i % 4 === 3 && v > 40).length > 30;
        }).map((word) => word.textContent);
      }));
      expect(behind, `${path} at ${width}`).toEqual([]);
    }
  }
});

test("leaving a page while it moves leaves no error behind", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/");
  for (const path of ["/docs", "/", "/tools/graph", "/", "/about", "/", "/class/sample"]) {
    await page.waitForTimeout(250);
    if (path === "/docs") await page.evaluate(() => document.querySelector(".worlds")!.scrollIntoView());
    await page.evaluate((to) => { location.hash = `#${to}`; }, path);
  }
  await page.getByRole("heading", { level: 1, name: "Sample class: marks report" }).waitFor();
  await page.waitForTimeout(300);
  expect(errors).toEqual([]);
});

test("covering the names leaves the structure to be seen", async ({ page }) => {
  await page.goto("/");
  const name = page.locator(".sheet-of .hl-name").first();
  await scrollTo(page, page.getByRole("checkbox", { name: "Cover the names" }));
  await page.getByRole("checkbox", { name: "Cover the names" }).check();
  await expect(name).toHaveCSS("color", "rgba(0, 0, 0, 0)");
  await expect(page.locator(".sheet-of .hl-keyword").first()).not.toHaveCSS("color", "rgba(0, 0, 0, 0)");
  await page.getByRole("checkbox", { name: "Cover the names" }).uncheck();
  await expect(name).not.toHaveCSS("color", "rgba(0, 0, 0, 0)");
});

test("the next page shifts in, but not for people who asked for less movement", async ({ page }) => {
  await page.goto("/#/docs");
  await page.getByRole("heading", { level: 1, name: "How it works" }).waitFor();
  await page.evaluate(() => { // counts what is asked to shift, however soon it is over
    const seen = window as unknown as { shifts: number };
    seen.shifts = 0;
    const animate = Element.prototype.animate;
    Element.prototype.animate = function (...how) { if (this.parentElement?.id === "content") seen.shifts++; return animate.apply(this, how); };
  });
  const shifts = () => page.evaluate(() => (window as unknown as { shifts: number }).shifts);
  await page.evaluate(() => { location.hash = "#/about"; });
  await page.getByRole("heading", { level: 1, name: "About CodeDNA" }).waitFor();
  await expect.poll(shifts).toBe(1);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.waitForTimeout(300); // the page hears of it with its next picture
  await page.evaluate(() => { location.hash = "#/privacy"; });
  await page.getByRole("heading", { level: 1, name: "Privacy" }).waitFor();
  expect(await shifts()).toBe(1);
});

test("a heading floats in when it comes into view, but not for people who asked for less movement", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto("/");
  const heading = page.getByRole("heading", { name: "One idea, many languages" });
  const word = heading.locator("span").last();
  const line = page.getByText("Every version in a row has the same structure");
  await expect(word).toHaveCSS("opacity", "0");
  await expect(line).toHaveCSS("opacity", "0");
  await scrollTo(page, heading);
  for (const part of [word, line]) {
    await expect(part).toHaveCSS("opacity", "1");
    await expect(part).toHaveCSS("transform", /^(none|matrix\(1, 0, 0, 1, 0, 0\))$/);
  }
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.reload();
  await expect(word).toHaveCSS("opacity", "1");
  await expect(line).toHaveCSS("opacity", "1");
});

test("the nine cards slide with the buttons, to the end and back", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  const [back, on] = [page.getByRole("button", { name: "Previous tools" }), page.getByRole("button", { name: "More tools" })];
  const last = page.getByRole("region", { name: "Nine tools, all private" }).getByRole("link", { name: /^Writing Check/ });
  await expect(back).toBeDisabled();
  for (let i = 0; i < 7 && (await on.isEnabled()); i++) {
    await on.click();
    await page.waitForTimeout(150);
  }
  await expect(on).toBeDisabled();
  const { x, width } = (await last.boundingBox())!;
  expect(x).toBeGreaterThanOrEqual(0);
  expect(x + width).toBeLessThanOrEqual(page.viewportSize()!.width);
  await expect(back).toBeEnabled();
});
