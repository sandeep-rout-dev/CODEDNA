/**
 * The test run, if one is going. It belongs to the whole site, not to a page, so the teacher
 * can look at pairs meanwhile. Only Stop, or closing the tab, ends it early.
 */
import { useSyncExternalStore } from "react";
import type { Submission } from "../engine/types";
import { StorageFullError } from "../store/db";
import { runTests, TesterError } from "./runTests";
import type { TestResults, TestSettings } from "./types";

export type RunState = { classId: string; title: string; done: number; total: number; /** Bytes of the C and C++ compiler that have arrived in this run. */ got: number };

let state: RunState | null = null;
let controller: AbortController | null = null;
let finished: Promise<void> = Promise.resolve();
const failures = new Map<string, string>();
const listeners = new Set<() => void>();
const changed = () => listeners.forEach((heard) => heard());
const subscribe = (heard: () => void) => {
  listeners.add(heard);
  return () => void listeners.delete(heard);
};
const ask = (event: BeforeUnloadEvent) => {
  event.preventDefault();
  event.returnValue = ""; // older browsers
};

/** Start a run, unless one is going. `save` keeps the results; it may fail with a message to show. */
export function startRun(
  classId: string, title: string, submissions: Submission[], settings: TestSettings,
  save: (results: TestResults) => Promise<void>,
) {
  if (controller) return;
  const stopper = (controller = new AbortController());
  failures.delete(classId);
  state = { classId, title, done: 0, total: 0, got: 0 };
  addEventListener("beforeunload", ask);
  changed();
  finished = (async () => {
    try {
      const results = await runTests(submissions, settings, {
        signal: stopper.signal,
        onProgress: (done, total) => {
          state = { classId, title, done, total, got: state?.got ?? 0 };
          changed();
        },
        onDownload: (bytes) => {
          if (!state) return;
          state = { ...state, got: state.got + bytes };
          changed();
        },
      });
      await save(results);
    } catch (error) {
      failures.set(classId, error instanceof TesterError || error instanceof StorageFullError ? error.message
        : "The tests could not be run. Try again.");
    } finally {
      controller = null;
      state = null;
      removeEventListener("beforeunload", ask);
      changed();
    }
  })();
}

/** Keep what is finished and stop the rest. */
export function stopRun(): Promise<void> {
  controller?.abort();
  return finished;
}

export const useRun = () => useSyncExternalStore(subscribe, () => state);
export const useRunFailure = (classId: string) => useSyncExternalStore(subscribe, () => failures.get(classId) ?? null);
