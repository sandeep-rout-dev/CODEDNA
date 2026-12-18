/** Dark or light. The computer's setting decides until the visitor chooses; dark when unknown. */
import { useCallback, useEffect, useState } from "react";

export type Theme = "dark" | "light";
const KEY = "codedna-theme";

function remembered(): Theme | null {
  try {
    const value = localStorage.getItem(KEY);
    return value === "dark" || value === "light" ? value : null;
  } catch {
    return null; // storage can be blocked
  }
}

const system = (): Theme =>
  typeof matchMedia === "function" && matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark";

export function useTheme() {
  const [theme, setTheme] = useState<Theme>(() => remembered() ?? system());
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
