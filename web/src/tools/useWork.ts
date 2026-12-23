import { useState } from "react";
import { IntakeError } from "../intake/read";

/** One kind of work with files: whether it is running now, and what went wrong, in words for the teacher. */
export function useWork() {
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const run = async (work: () => Promise<void>) => {
    setBusy(true);
    setProblem(null);
    try {
      await work();
    } catch (error) {
      const known = error instanceof IntakeError;
      if (!known) console.error(error);
      setProblem(known ? error.message : "Something went wrong with these files. Try again, or add them as a zip.");
    } finally {
      setBusy(false);
    }
  };
  return { busy, problem, run };
}
