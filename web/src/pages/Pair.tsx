import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { CodeView, layOut } from "../components/CodeView";
import { NotSaved } from "../components/NotSaved";
import { type FromTests, fromTests, Reasons } from "../components/Reasons";
import { ReviewForm } from "../components/ReviewForm";
import { explainPair } from "../engine/analyse";
import { type ClassResult, type Lines, type PairDetail, pairKey } from "../engine/types";
import type { SavedClass } from "../store/db";
import { go } from "../route";
import { useClass } from "../store/useClass";
import { Legend } from "../ui/Legend";
import { ScoreRings } from "../ui/ScoreRings";
import { NoClass } from "./Results";

const OFFERED = 200; // pairs in the menu; all of them are in the class's list

/** The pair's explanation: stored, or worked out now. */
export function useDetail(saved: SavedClass, result: ClassResult, index: number) {
  const [detail, setDetail] = useState<PairDetail | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let current = true;
    setFailed(false);
    explainPair(result, result.pairs[index], saved.submissions, saved.starter).then(
      (found) => current && setDetail(found),
      (error) => {
        console.error(error);
        if (current) setFailed(true);
      },
    );
    return () => void (current = false);
  }, [saved.id, index, attempt]);
  return { detail, failed, retry: () => setAttempt((n) => n + 1) };
}

export function Pair({ id, index }: { id: string; index: number }) {
  const { saved, reviews, error, unsaved, tryAgain, saveReview, tests } = useClass(id);
  if (!saved) return <NoClass saved={saved} error={error} />;
  const pair = saved.result?.pairs[index];
  if (!saved.result || !pair)
    return <><h1>No such pair</h1><p><a href={`#/class/${id}`}>All results for {saved.title}</a></p></>;
  const key = pairKey(pair.a, pair.b);
  return (
    <>
      {error && <p className="notice bad" role="alert">{error}</p>}
      {unsaved && <NotSaved onRetry={tryAgain} />}
      <PairFound key={index} saved={saved} result={saved.result} index={index} tested={fromTests(tests, pair.a, pair.b)}>
        <ReviewForm review={reviews[key]} onSave={(change) => saveReview(key, change)} />
      </PairFound>
    </>
  );
}

export function PairFound({ saved, result, index, tested, children, title = false }: {
  saved: SavedClass; result: ClassResult; index: number; tested: FromTests | null; children: React.ReactNode;
  /** The page has a title of its own, so the names come second. */
  title?: boolean;
}) {
  const pair = result.pairs[index];
  const { detail, failed, retry } = useDetail(saved, result, index);
  const [active, setActive] = useState<{ a: Lines[]; b: Lines[] }>({ a: [], b: [] });
  const left = useRef<HTMLDivElement>(null);
  const right = useRef<HTMLDivElement>(null);
  const filesOf = (name: string) => saved.submissions.find((s) => s.name === name)!.files;
  const regions = useMemo(() => {
    const of = (side: "a" | "b") => (detail?.regions ?? []).map((r, i) => ({ number: i + 1, lines: r[side] }));
    return { a: of("a"), b: of("b") };
  }, [detail]);

  const show = useCallback((lines: { a: Lines[]; b: Lines[] }) => {
    setActive(lines);
    for (const [box, side] of [[left, lines.a], [right, lines.b]] as const) {
      const line = side.length && box.current?.querySelector<HTMLElement>(`[data-line="${side[0][0]}"]`);
      if (line) box.current!.scrollTo({ top: line.offsetTop - box.current!.clientHeight / 4 });
    }
  }, []);
  const pick = (number: number) => show({ a: regions.a[number - 1].lines, b: regions.b[number - 1].lines });

  const path = pair.review ? result.pairs.flatMap((p, i) => (p.review ? [i] : [])) : result.pairs.map((_, i) => i);
  const at = path.indexOf(index);
  // The pairs to review, then the most similar others; and always this one.
  const offered = useMemo(() => [...new Set([
    ...result.pairs.flatMap((p, i) => (p.review ? [i] : [])),
    ...result.pairs.slice(0, OFFERED).map((_, i) => i), index])], [result, index]);
  const link = (to: number | undefined, text: string) =>
    to !== undefined && <a className="button" href={`#/class/${saved.id}/pair/${to}`}>{text}</a>;

  return (
    <>
      <nav className="actions" aria-label="Pairs">
        <a href={`#/class/${saved.id}`}>All results for {saved.title}</a>
        <span className="quiet-inline">Pair {(at + 1).toLocaleString("en")} of {path.length.toLocaleString("en")}{pair.review && " to review"}</span>
        <a className="button" href={`#/class/${saved.id}/pair/${index}/report`}>Report</a>
        {link(path[at - 1], "Previous")}
        {link(path[at + 1], "Next")}
      </nav>
      {title ? <h2 className="pair-names">{pair.a} and {pair.b}</h2> : <h1>{pair.a} and {pair.b}</h1>}
      <p className="lead">
        Score {pair.score.toFixed(2)}
        {pair.standout !== null && `, ${Math.abs(pair.standout).toFixed(2)} ${pair.standout < 0 ? "below" : "above"} what these two usually score in this class`}
      </p>
      <div className="workspace">
        <div className="panel side">
          <label className="pair-picker">Pair{" "}
            <select value={index} onChange={(e) => go(`/class/${saved.id}/pair/${e.target.value}`)}>
              {offered.map((i) => {
                const p = result.pairs[i];
                return <option key={i} value={i}>{`${p.a} and ${p.b}, ${p.score.toFixed(2)}`}</option>;
              })}
            </select>
          </label>
          <div className="score-row">
            <ScoreRings key={detail ? "parts" : "score"} score={pair.score} structure={detail?.signals?.structure ?? null}
                        tokens={detail?.signals?.tokens ?? null} behaviour={null} />
          </div>
          {detail?.signals && (
            <Legend items={[
              { signal: "structure", label: "Structure", value: detail.signals.structure === null ? "too small" : detail.signals.structure.toFixed(2) },
              { signal: "tokens", label: "Token order", value: detail.signals.tokens.toFixed(2) },
            ]} />
          )}
          {children}
        </div>
        <div className="panel grow">
        {detail ? <Reasons detail={detail} a={pair.a} b={pair.b} onPick={show} tested={tested} />
          : failed ? (
            <div className="notice bad" role="alert">
              <p>The reasons could not be worked out. You can still read both programs.</p>
              <button type="button" onClick={retry}>Try again</button>
            </div>
          ) : <p role="status">Working out what matches…</p>}
        </div>
      </div>
      <div className="pair">
        <CodeView name={pair.a} files={filesOf(pair.a)} spans={detail?.filesA ?? layOut(filesOf(pair.a))}
                  regions={regions.a} active={active.a} onPick={pick} scroller={left} />
        <CodeView name={pair.b} files={filesOf(pair.b)} spans={detail?.filesB ?? layOut(filesOf(pair.b))}
                  regions={regions.b} active={active.b} onPick={pick} scroller={right} />
      </div>
    </>
  );
}
