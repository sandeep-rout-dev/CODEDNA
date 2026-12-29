import { useEffect, useRef, useState } from "react";
import { type Answer, type Asked, CHECKER_BYTES, type English, type Issue } from "./types";

const PAUSE = 500; // milliseconds after the last key

export type Checked = { text: string; issues: Issue[]; english: boolean };

/** Checks a text whenever it has been still for a moment. Only the newest text counts. */
export function useChecker(text: string, english: English, words: string[]) {
  const worker = useRef<Worker | null>(null);
  const waiting = useRef<Asked | null>(null);
  const [checked, setChecked] = useState<Checked | null>(null);
  const [loaded, setLoaded] = useState(0); // the share of the checker that has arrived
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const next = useRef(0);

  useEffect(() => {
    const made = (worker.current = new Worker(new URL("./worker.ts", import.meta.url), { type: "module" }));
    made.onmessage = ({ data }: MessageEvent<Answer>) => {
      if ("loaded" in data) return setLoaded(Math.min(1, data.loaded / CHECKER_BYTES));
      const asked = waiting.current;
      if (!asked || data.id !== asked.id) return;
      waiting.current = null;
      if ("error" in data) {
        console.error(data.error);
        setFailed(true);
      } else setChecked({ text: asked.text, issues: data.issues, english: data.english });
    };
    made.onerror = (event) => {
      event.preventDefault();
      setFailed(true);
    };
    return () => {
      made.terminate();
      worker.current = null;
      waiting.current = null;
    };
  }, [attempt]);

  useEffect(() => {
    // An empty text is checked as well: that brings the checker while somebody still reads the page.
    const timer = setTimeout(() => {
      waiting.current = { id: ++next.current, text, english, words };
      worker.current?.postMessage(waiting.current);
    }, checked ? PAUSE : 0);
    return () => clearTimeout(timer);
  }, [text, english, words, attempt]);

  return { checked, loaded, failed, retry: () => { setFailed(false); setLoaded(0); setAttempt((n) => n + 1); } };
}
