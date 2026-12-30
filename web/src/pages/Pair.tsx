import { PageStrand } from "../ui/PageStrand";
import { type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { CodeView, layOut } from "../components/CodeView";
import { passagesOf, TextView } from "../components/TextView";
import { NotSaved } from "../components/NotSaved";
import { type FromTests, fromTests, Reasons } from "../components/Reasons";
import { ReviewForm } from "../components/ReviewForm";
import { explainPair } from "../engine/analyse";
import { earlierView } from "../engine/earlier";
import { type ClassResult, type Lines, type PairDetail, pairKey } from "../engine/types";
import { FindOnGitHub } from "../online/FindOnGitHub";
import type { SavedClass } from "../store/db";
import { go } from "../route";
import { useClass } from "../store/useClass";
import { ResultHead } from "../tools/PairResult";
import { Printer } from "../ui/classIcons";
import { Left, Right } from "../ui/icons";
import { Parts } from "../ui/Legend";
import { useReducedMotion } from "../ui/motion";
import { ScoreRings } from "../ui/ScoreRings";
import { ShareParts, ShareRings } from "../ui/Shares";
import { State } from "../ui/ToolPage";
import { NoClass, NoPair } from "./Results";

/** The class's own pairs, or its matches with earlier classes. It is also a part of the address. */
export type Among = "pair" | "earlier";

const OFFERED = 200; // pairs in the menu; all of them are in the class's list

/** The pair's explanation: stored, or worked out now. */
export function useDetail(saved: SavedClass, result: ClassResult, index: number) {
  const [detail, setDetail] = useState<PairDetail | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let current = true;
    setFailed(false);
    explainPair(result, result.pairs[index], saved.submissions, saved.starter, undefined, saved.kind).then(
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

export function Pair({ id, index, among }: { id: string; index: number; among: Among }) {
  const { saved: whole, reviews, error, unsaved, tryAgain, saveReview, tests } = useClass(id);
  const saved = useMemo(() => (whole && among === "earlier" ? earlierView(whole) : whole), [whole, among]);
  if (!saved) return <NoClass saved={saved} error={error} />;
  const pair = saved.result?.pairs[index];
  if (!saved.result || !pair) return <NoPair saved={saved} />;
  const key = pairKey(pair.a, pair.b);
  return (
    <>
      {error && <p className="notice bad" role="alert">{error}</p>}
      {unsaved && <NotSaved onRetry={tryAgain} />}
      <PairFound key={index} saved={saved} result={saved.result} index={index} among={among} tested={fromTests(tests, pair.a, pair.b)}>
        <ReviewForm review={reviews[key]} onSave={(change) => saveReview(key, change)} />
      </PairFound>
    </>
  );
}

export function PairFound({ saved, result, index, among = "pair", tested, children, title = false }: {
  saved: SavedClass; result: ClassResult; index: number; among?: Among; tested: FromTests | null; children: ReactNode;
  /** The page has a title of its own, so the names come second. */
  title?: boolean;
}) {
  const pair = result.pairs[index];
  const { detail, failed, retry } = useDetail(saved, result, index);
  const [active, setActive] = useState<{ a: Lines[]; b: Lines[] }>({ a: [], b: [] });
  const left = useRef<HTMLDivElement>(null);
  const right = useRef<HTMLDivElement>(null);
  const programs = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();
  const filesOf = (name: string) => saved.submissions.find((s) => s.name === name)!.files;
  const essays = saved.kind === "text";
  const matches = useMemo(() => [...(detail?.regions ?? []), ...(detail?.text?.quoted ?? [])], [detail]); // a quotation can be chosen as well
  const passages = useMemo(() => ({
    a: passagesOf(detail?.regions ?? [], detail?.text?.quoted ?? [], "charsA"), b: passagesOf(detail?.regions ?? [], detail?.text?.quoted ?? [], "charsB"),
  }), [detail]);
  const regions = useMemo(() => {
    const of = (side: "a" | "b") => matches.map((r, i) => ({ number: i + 1, lines: r[side] }));
    return { a: of("a"), b: of("b") };
  }, [matches]);

  const show = useCallback((lines: { a: Lines[]; b: Lines[] }) => {
    setActive(lines);
    for (const [box, side] of [[left, lines.a], [right, lines.b]] as const) {
      const line = side.length && box.current?.querySelector<HTMLElement>(`[data-line="${side[0][0]}"]`);
      if (line) box.current!.scrollTo({ top: line.offsetTop - box.current!.clientHeight / 4 });
    }
    programs.current?.scrollIntoView?.({ block: "nearest", behavior: reduced ? "auto" : "smooth" }); // the reasons are above the code
  }, [reduced]);
  const pick = (number: number) => show({ a: regions.a[number - 1].lines, b: regions.b[number - 1].lines });

  const path = pair.review ? result.pairs.flatMap((p, i) => (p.review ? [i] : [])) : result.pairs.map((_, i) => i);
  const at = path.indexOf(index);
  const [chosen, setChosen] = useState(index); // moving through the menu must not open every pair on the way
  // The pairs to review, then the most similar others; and always this one.
  const offered = useMemo(() => [...new Set([
    ...result.pairs.flatMap((p, i) => (p.review ? [i] : [])),
    ...result.pairs.slice(0, OFFERED).map((_, i) => i), index])], [result, index]);
  /** To the pair before or after this one. At an end of the list its place stays, so that the buttons don't move. */
  const step = (to: number | undefined, text: ReactNode) => (to === undefined ? <span className="button off" aria-hidden="true">{text}</span>
    : <a className="button" href={`#/class/${saved.id}/${among}/${to}`}>{text}</a>);
  const Names = title ? "h2" : "h1";

  const head = (
    <>
      <nav className="pair-nav" aria-label="Pairs">
        <a className="to-list" href={`#/class/${saved.id}`}><Left size={16} />All results for {saved.title}</a>
        <span className="place">Pair {(at + 1).toLocaleString("en")} of {path.length.toLocaleString("en")}{pair.review && " to review"}</span>
        <a className="button" href={`#/class/${saved.id}/${among}/${index}/report`}><Printer />Report</a>
        {step(path[at - 1], <><Left size={16} />Previous</>)}
        {step(path[at + 1], <>Next<Right size={16} /></>)}
      </nav>
      <Names className="pair-names">{pair.a} <span>and</span> {pair.b}</Names>
      <p className="lead pair-score">
        Score {pair.score.toFixed(2)}
        {pair.standout !== null && `, ${Math.abs(pair.standout).toFixed(2)} ${pair.standout < 0 ? "below" : "above"} what these two usually score ${among === "earlier" ? "between the two classes" : "in this class"}`}
      </p>
    </>
  );
  return (
    <>
      {title ? head : <div className="tool-head flooded pair-head"><PageStrand name={pair.a + pair.b} />{head}</div>}
      <div className="workspace side-left">
        <div className="panel pair-side">
          <label className="pair-picker">Pair{" "}
            <select value={chosen} onChange={(e) => setChosen(Number(e.target.value))}>
              {offered.map((i) => {
                const p = result.pairs[i];
                return <option key={i} value={i}>{`${p.a} and ${p.b}, ${p.score.toFixed(2)}`}</option>;
              })}
            </select>
          </label>
          {chosen !== index && <button type="button" className="open-pair" onClick={() => go(`/class/${saved.id}/${among}/${chosen}`)}>Open this pair</button>}
          <div className="result">
            <ResultHead summary={detail?.summary} />
            {essays ? (
              <>
                <ShareRings key={detail ? "parts" : "score"} score={pair.score} shares={detail?.text?.shares} a={pair.a} b={pair.b} />
                {detail?.text && <ShareParts facts={detail.text} a={pair.a} b={pair.b} passages={detail.regions.length} />}
              </>
            ) : (
              <>
                <ScoreRings key={detail ? "parts" : "score"} score={pair.score} structure={detail?.signals?.structure ?? null}
                            tokens={detail?.signals?.tokens ?? null} behaviour={null} size={190} two />
                {detail?.signals && <Parts signals={detail.signals} />}
              </>
            )}
          </div>
          {children}
        </div>
        <div className="panel">
          {detail ? <Reasons detail={detail} a={pair.a} b={pair.b} onPick={show} tested={tested} />
            : failed ? (
              <State kind="error">
                <p>The reasons could not be worked out. You can still read both.</p>
                <button type="button" onClick={retry}>Try again</button>
              </State>
            ) : <State kind="loading">Working out what matches…</State>}
        </div>
      </div>
      <div className="programs" ref={programs}>
        {([["a", pair.a, detail?.filesA, left], ["b", pair.b, detail?.filesB, right]] as const).map(([side, name, spans, scroller]) => {
          const shared = { name, files: filesOf(name), spans: spans ?? layOut(filesOf(name)), active: active[side], onPick: pick, scroller };
          return essays ? <TextView key={side} {...shared} passages={passages[side]} /> : (
            <CodeView key={side} {...shared} regions={regions[side]}
                      extra={<FindOnGitHub student={saved.submissions.find((s) => s.name === name)!} everyone={saved.submissions} starter={saved.starter} />} />
          );
        })}
      </div>
    </>
  );
}
