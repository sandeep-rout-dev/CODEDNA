/**
 * The colour that the visitor is in. Every tool, page and language has its own; it fills the header, the title
 * and the front page's first screen. The colours themselves are in tokens.css.
 */
import type { Look, Rgb } from "./strand";
import type { Tool } from "./tools";

export type Tint = Tool["tint"];

/** The bright colour of each world, and the page behind it in the dark themes: the same as in tokens.css, where asking for them takes long. */
export const WORLDS: Record<Tint, string> = { violet: "#a18bff", teal: "#37d3dd", pink: "#ff86c0", green: "#34dd9a", blue: "#58b4ff", amber: "#ffd23f", coral: "#ff7d5c" };
export const PAGE: Record<string, string> = { dark: "#0c0a14", glow: "#1c0b2b" };

export function enter(tint: Tint) {
  const root = document.documentElement;
  if (root.dataset.world === tint) return;
  root.dataset.world = tint;
  colourTheBar();
}

/** A phone's own bar above the page takes the page's colour too. */
export function colourTheBar() {
  const { theme = "light", world = "violet" } = document.documentElement.dataset;
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", PAGE[theme] ?? WORLDS[world as Tint]);
}

/** "rgb(1, 2, 3)", or "color(srgb 0.1 0.2 0.3)" for a colour that was mixed. */
function read(colour: string): Rgb {
  const [r, g, b] = (colour.match(/[\d.]+(?:e-?\d+)?/g) ?? ["255", "255", "255"]).map(Number);
  return colour.startsWith("color(") ? [r * 255, g * 255, b * 255] : [r, g, b];
}

const kept = new Map<string, Look>();
/** A world's colours, for a drawing on a canvas: in the theme that is on, or in another. */
export function lookOf(tint: Tint, theme = document.documentElement.dataset.theme ?? "light"): Look {
  const key = `${theme} ${tint}`;
  let look = kept.get(key);
  if (!look) {
    const probe = document.createElement("i");
    probe.className = `look tint-${tint}`;
    probe.dataset.theme = theme;
    document.body.append(probe);
    const style = getComputedStyle(probe);
    look = { flood: read(style.backgroundColor), shade: read(style.borderTopColor), tube: read(style.color), ink: read(style.outlineColor) };
    probe.remove();
    kept.set(key, look);
  }
  return look;
}
