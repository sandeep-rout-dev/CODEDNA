/** The layout every tool shares: a large title, then one panel with the input and the result side by side. */
import type { ReactNode } from "react";
import { PageStrand } from "./PageStrand";

export function ToolHead({ title, subtitle, children }: { title: string; subtitle: ReactNode; children?: ReactNode }) {
  return (
    <div className="tool-head flooded">
      <PageStrand name={title} />
      <h1 className="tool-title">{title}</h1>
      <p className="sub">{subtitle}</p>
      {children}
    </div>
  );
}

export function ToolPage({ title, subtitle, left, right, below, wideLeft = true, flush = false }: {
  title: string; subtitle: ReactNode; left: ReactNode; right: ReactNode; below?: ReactNode;
  /** false gives the result the wider side, for tools whose result is the main thing to read. */
  wideLeft?: boolean;
  /** The input fills its side up to the edges, as code does. */
  flush?: boolean;
}) {
  return (
    <>
      <ToolHead title={title} subtitle={subtitle} />
      <div className={`workspace${wideLeft ? "" : " side-left"}`}>
        <section aria-label="Input" className={`panel${flush ? " flush" : ""}`}>{left}</section>
        <section aria-label="Result" className="panel">{right}</section>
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
