/** The layout every tool shares: title, a short line, input on the left and the result on the right. */
import type { ReactNode } from "react";

export function ToolPage({ title, subtitle, left, right, below, wideLeft = true }: {
  title: string; subtitle: ReactNode; left: ReactNode; right: ReactNode; below?: ReactNode;
  /** false gives the result the wider side, for tools whose result is the main thing to read. */
  wideLeft?: boolean;
}) {
  return (
    <>
      <h1 className="tool-title">{title}</h1>
      <p className="lead text-soft">{subtitle}</p>
      <div className="workspace">
        <section aria-label="Input" className={`panel ${wideLeft ? "grow" : "side"}`}>{left}</section>
        <section aria-label="Result" className={`panel ${wideLeft ? "side" : "grow"}`}>{right}</section>
      </div>
      {below}
    </>
  );
}

/** What a panel says when it has nothing yet, is working, or failed. */
export function State({ kind, children }: { kind: "empty" | "loading" | "error"; children: ReactNode }) {
  return (
    <div className={`state ${kind}`} role={kind === "error" ? "alert" : kind === "loading" ? "status" : undefined}>
      {kind === "loading" && <span className="spinner" aria-hidden="true" />}
      <div>{children}</div>
    </div>
  );
}
