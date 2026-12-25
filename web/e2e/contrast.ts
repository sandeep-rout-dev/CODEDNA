import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";

/**
 * What axe finds on the page. The drawings are left out meanwhile: axe can't judge words that lie over a picture, and would
 * say nothing about them. What it still can't decide in the header or in a title counts as a problem, unless a menu, a window
 * or the header lies over it: then it is only covered.
 */
export async function problems(page: Page) {
  const drawings = (show: boolean) => page.evaluate((shown) => {
    for (const e of document.querySelectorAll<HTMLElement>(".strand, .flood, .page-strand, .lying canvas")) shown ? e.style.removeProperty("display") : e.style.setProperty("display", "none", "important");
  }, show);
  await drawings(false);
  const { violations, incomplete } = await new AxeBuilder({ page }).analyze();
  const undecided = await page.evaluate((all) => document.querySelector(".mega, .sheet, .mine-menu, .confirm, dialog[open]") ? [] : all.filter((target) => {
    const [found, head] = [document.querySelector(target), document.querySelector(".site-head")!];
    if (head.contains(found)) return true;
    return !!found?.closest(".tool-head, nav.tools, .hero") && found.getBoundingClientRect().top >= head.getBoundingClientRect().bottom; // not scrolled under the header
  }),
    incomplete.filter((v) => v.id === "color-contrast").flatMap((v) => v.nodes.map((n) => String(n.target[0]))));
  await drawings(true);
  return [...violations.map((v) => `${v.impact} ${v.id}: ${v.nodes.slice(0, 2).map((n) => n.target).join(" | ")}`), ...undecided.map((target) => `contrast not decided: ${target}`)];
}
