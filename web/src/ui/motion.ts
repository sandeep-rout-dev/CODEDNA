/** Whether the visitor asked for less motion; follows the setting if it changes. */
import { useEffect, useState } from "react";

const QUERY = "(prefers-reduced-motion: reduce)";
const asked = () => typeof matchMedia === "function" && matchMedia(QUERY).matches;

export function useReducedMotion() {
  const [reduced, setReduced] = useState(asked);
  useEffect(() => {
    if (typeof matchMedia !== "function") return;
    const list = matchMedia(QUERY);
    const changed = () => setReduced(list.matches);
    list.addEventListener?.("change", changed);
    return () => list.removeEventListener?.("change", changed);
  }, []);
  return reduced;
}
