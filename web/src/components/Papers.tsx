import type { ReactNode } from "react";

/** A tool's icon with two sheets of code behind it, for a place that waits for files. */
export const Papers = ({ children }: { children: ReactNode }) => (
  <span className="papers" aria-hidden="true"><i /><i /><span className="tool-icon">{children}</span></span>
);
