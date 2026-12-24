/** Which code boxes hold a program that would be gone if the page were left. */
import { useEffect, useId } from "react";

const filled = new Set<string>();
export const anythingWritten = () => filled.size > 0;

export function useWritten(text: string, theirs: boolean) {
  const id = useId();
  const holds = theirs && text.trim() !== "";
  useEffect(() => {
    if (holds) filled.add(id);
    return () => void filled.delete(id);
  }, [holds, id]);
}
