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
  useEffect(() => void (document.documentElement.dataset.theme = theme), [theme]);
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
