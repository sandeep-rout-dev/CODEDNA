/** Light, dark or glow. Light until the visitor chooses another; the choice is remembered. */
import { useCallback, useLayoutEffect, useState } from "react";
import { flushSync } from "react-dom";
import { colourTheBar } from "./world";

export const THEMES = ["light", "dark", "glow"] as const;
export type Theme = (typeof THEMES)[number];
const KEY = "codedna-theme"; // also read by public/theme.js, before the page is drawn

/** What the button in the header changes to. */
export const nextTheme = (now: Theme) => THEMES[(THEMES.indexOf(now) + 1) % THEMES.length];

/** While the new colours spread, the browser gives every press to <html>. A press then ends the change at once, and goes to what lies under it. */
function passOn(change: ViewTransition) {
  const root = document.documentElement;
  let [over, pressed] = [false, false];
  const under = ({ clientX, clientY }: MouseEvent) => document.elementFromPoint(clientX, clientY);
  const down = (e: PointerEvent) => {
    if (over || !e.isTrusted || e.target !== root) return;
    pressed = true;
    e.stopImmediatePropagation(); // an open menu would take it for a press outside
    change.skipTransition();
    const { clientX, clientY, pointerId, pointerType, button } = e;
    void change.finished.then(() => under(e)?.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, clientX, clientY, pointerId, pointerType, button })));
  };
  const click = (e: MouseEvent) => {
    if (!pressed) return;
    pressed = false;
    if (e.target !== root) return; // it got there by itself
    e.stopImmediatePropagation();
    void change.finished.then(() => {
      const to = under(e)?.closest<HTMLElement>("a, button, summary, label, input, select, textarea");
      to?.focus({ preventScroll: true });
      to?.click();
    });
  };
  window.addEventListener("pointerdown", down, true);
  window.addEventListener("click", click, true);
  void change.finished.finally(() => {
    over = true;
    setTimeout(() => { // the click of the last press comes after the change
      window.removeEventListener("pointerdown", down, true);
      window.removeEventListener("click", click, true);
    }, 1000);
  });
}

function remembered(): Theme {
  try {
    return THEMES.find((t) => t === localStorage.getItem(KEY)) ?? "light";
  } catch {
    return "light"; // storage can be blocked
  }
}

export function useTheme() {
  const [theme, setTheme] = useState<Theme>(remembered);
  useLayoutEffect(() => {
    document.documentElement.dataset.theme = theme;
    colourTheBar();
  }, [theme]);
  /** `from`: what was pressed. Where the browser can, the new colours spread over the page from there. */
  const choose = useCallback((next: Theme, from?: Element) => {
    if (document.documentElement.dataset.theme === next) return;
    const still = typeof matchMedia !== "function" || matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (from && !still && document.startViewTransition) {
      const { left, top, width, height } = from.getBoundingClientRect();
      const [x, y] = [left + width / 2, top + height / 2];
      const far = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
      const change = document.startViewTransition(() => flushSync(() => setTheme(next)));
      change.ready.then(() => document.documentElement.animate({ clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${far}px at ${x}px ${y}px)`] },
        { duration: 750, easing: "cubic-bezier(0.55, 0, 0.35, 1)", pseudoElement: "::view-transition-new(root)" }), () => {}); // the next press can end it early
      passOn(change);
    } else setTheme(next);
    try {
      localStorage.setItem(KEY, next);
    } catch {
      // the choice then lasts for this visit
    }
  }, []);
  return { theme, choose };
}
