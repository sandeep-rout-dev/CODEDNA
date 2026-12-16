import { useSyncExternalStore } from "react";

/** The part after "#". Pairs are numbered, so student names never enter the address. */
const read = () => window.location.hash.replace(/^#/, "") || "/";

function subscribe(changed: () => void) {
  window.addEventListener("hashchange", changed);
  return () => window.removeEventListener("hashchange", changed);
}

export const useRoute = () => useSyncExternalStore(subscribe, read);
export const go = (path: string) => void (window.location.hash = path);
