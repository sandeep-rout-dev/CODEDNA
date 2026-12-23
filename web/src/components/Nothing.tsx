import type { ReactNode } from "react";

/** What a part of a page says when it has nothing to list: a drawing, the words, and what to do next. */
export function Nothing({ icon, children }: { icon: ReactNode; children: ReactNode }) {
  return <div className="nothing"><span className="tool-icon tint-violet">{icon}</span>{children}</div>;
}
