import { Fragment, type ReactNode, type RefObject, useMemo } from "react";
import type { FileSpan, Lines, Match, SourceFile, Span } from "../engine/types";

/** A passage as it is shown: its number, and which words of this text belong to it. */
export type Passage = { number: number; parts: Span[]; quoted: boolean };

/** The passages of one side of a pair: those that count, then the quotations. */
export const passagesOf = (matches: Match[], quoted: Match[], side: "charsA" | "charsB"): Passage[] =>
  [...matches, ...quoted].map((m, i) => ({ number: i + 1, parts: m[side] ?? [], quoted: i >= matches.length }));

type Mark = { from: number; to: number; passage: Passage; first: boolean };

/** `text` from character `start` of the joined text on, with the marks that lie in it. */
function marked(text: string, start: number, marks: Mark[], onPick?: (passage: number) => void): ReactNode[] {
  const out: ReactNode[] = [];
  let done = 0;
  for (const { from, to, passage, first } of marks) {
    const [a, b] = [Math.max(from - start, done), Math.min(to - start, text.length)];
    if (b <= a) continue;
    const tint = `r${(passage.number - 1) % 6}`;
    out.push(text.slice(done, a), (
      <Fragment key={from}>
        {first && from >= start && (onPick
          ? <button type="button" className={`number ${tint}`} aria-label={`Match ${passage.number}`} onClick={() => onPick(passage.number)}>{passage.number}</button>
          : <sup className={`number ${tint}`}>{passage.number}</sup>)}
        <mark className={passage.quoted ? `${tint} quoted` : tint}>{text.slice(a, b)}</mark>
      </Fragment>
    ));
    done = b;
  }
  return [...out, text.slice(done)];
}

/**
 * One essay, paragraph by paragraph, with the words it shares numbered and coloured. Its files are
 * joined in the order of `spans`, with a line break between them, as the engine joins them.
 */
export function TextView({ name, files, spans, passages, active, onPick, scroller }: {
  name: string; files: SourceFile[]; spans: FileSpan[]; passages: Passage[];
  active?: Lines[]; onPick?(passage: number): void; scroller?: RefObject<HTMLDivElement | null>;
}) {
  const shown = useMemo(() => {
    const marks: Mark[] = passages.flatMap((passage) => passage.parts.map(([from, to], i) => ({ from, to, passage, first: i === 0 })))
      .sort((x, y) => x.from - y.from);
    let start = 0;
    let next = 0; // the first mark that may still matter
    return spans.map((span) => {
      const text = files.find((f) => f.path === span.path)?.text ?? "";
      const paragraphs = text.split("\n").map((paragraph) => {
        const [from, to] = [start, start + paragraph.length];
        start = to + 1;
        while (next < marks.length && marks[next].to <= from) next++;
        let last = next;
        while (last < marks.length && marks[last].from < to) last++;
        return { paragraph, from, marks: marks.slice(next, last) };
      });
      return { span, paragraphs };
    });
  }, [files, spans, passages]);
  const isActive = (n: number) => active?.some(([from, to]) => n >= from && n <= to);
  return (
    <section className="code essay" aria-label={`${name}'s text`}>
      <h2>{name}</h2>
      <div className="files" ref={scroller} tabIndex={0} role="group" aria-label={`${name}'s files`}>
        {shown.map(({ span, paragraphs }) => (
          <div key={span.path}>
            <h3>{span.path}</h3>
            {paragraphs.map(({ paragraph, from, marks }, i) => (
              <p key={i} data-line={span.first + i} className={isActive(span.first + i) ? "active" : undefined}>
                {marks.length ? marked(paragraph, from, marks, onPick) : paragraph}
              </p>
            ))}
          </div>
        ))}
      </div>
    </section>
  );
}
