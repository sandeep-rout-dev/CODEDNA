/** Light or dark. Light until the visitor chooses dark; the choice is remembered. */
import { useCallback, useEffect, useState } from "react";

export type Theme = "dark" | "light";
const KEY = "codedna-theme"; // also read by public/theme.js, before the page is drawn

function remembered(): Theme {
  try {
    return localStorage.getItem(KEY) === "dark" ? "dark" : "light";
  } catch {
    return "light"; // storage can be blocked
  }
}

export function useTheme() {
  const [theme, setTheme] = useState<Theme>(remembered);
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    // The colour of a phone's own bar above the page: the page's own, as in tokens.css.
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", theme === "dark" ? "#0b0f14" : "#ffffff");
  }, [theme]);
  const toggle = useCallback(() => setTheme((now) => {
    const next = now === "dark" ? "light" : "dark";
    try {
      localStorage.setItem(KEY, next);
    } catch {
      // the choice then lasts for this visit
    }
    return next;
  }), []);
  return { theme, toggle };
}
