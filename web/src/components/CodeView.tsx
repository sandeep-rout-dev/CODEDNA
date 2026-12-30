import { type CSSProperties, type ReactNode, type RefObject, useMemo } from "react";
import type { FileSpan, Lines, SourceFile } from "../engine/types";

export type Region = { number: number; lines: Lines[] };

/** The engine's layout for a submission it has not explained: files in name order. */
export function layOut(files: SourceFile[]): FileSpan[] {
  let next = 1;
  return [...files].sort((x, y) => (x.path < y.path ? -1 : 1)).map(({ path, text }) => {
    const first = next;
    next += text.split("\n").length;
    return { path, first, last: next - 1 };
  });
}

/** A last line break ends a line; it doesn't start an empty one worth showing. */
const linesOf = (text: string) => (text.endsWith("\n") ? text.slice(0, -1) : text).split("\n");

/**
 * One program, file by file, with its matching regions numbered and coloured. Regions use the
 * joined line numbers of `spans`; each line shows its number within its own file.
 */
export function CodeView({ name, files, spans, regions, active, onPick, scroller, extra }: {
  name: string; files: SourceFile[]; spans: FileSpan[]; regions: Region[];
  active?: Lines[]; onPick?(region: number): void; scroller?: RefObject<HTMLDivElement | null>;
  /** Something to do with this program, beside its name. */
  extra?: ReactNode;
}) {
  const byLine = useMemo(() => {
    const found = new Map<number, Region[]>();
    for (const region of regions)
      for (const [first, last] of region.lines)
        for (let n = first; n <= last; n++) found.set(n, [...(found.get(n) ?? []), region]);
    return found;
  }, [regions]);
  const isActive = (n: number) => active?.some(([from, to]) => n >= from && n <= to);
  const most = Math.max(0, ...[...byLine.values()].map((here) => here.length)); // numbers beside one line

  return (
    <section className="code" aria-label={`${name}'s code`}>
      {extra ? <div className="code-head"><h2>{name}</h2>{extra}</div> : <h2>{name}</h2>}
      <div className="files" ref={scroller} tabIndex={0} role="group" aria-label={`${name}'s files`} style={{ "--numbers": most } as CSSProperties}>
        {spans.map((span) => (
          <div key={span.path}>
            <h3>{span.path}</h3>
            {linesOf(files.find((f) => f.path === span.path)?.text ?? "").map((text, i) => {
              const n = span.first + i;
              const here = byLine.get(n) ?? [];
              const color = here.length ? ` r${(here[0].number - 1) % 6}` : "";
              return (
                <div key={n} data-line={n} className={`line${color}${isActive(n) ? " active" : ""}`}>
                  <span className="regions">
                    {here.map((r) => r.lines[0][0] === n && onPick ? (
                      <button key={r.number} type="button" aria-label={`Match ${r.number}`} onClick={() => onPick(r.number)}>{r.number}</button>
                    ) : <span key={r.number}>{r.number}</span>)}
                  </span>
                  <span className="at">{i + 1}</span>
                  <code>{text.replace(/\r$/, "") || " "}</code>
                </div>
              );
            })}
          </div>
        ))}
      </div>
    </section>
  );
}
