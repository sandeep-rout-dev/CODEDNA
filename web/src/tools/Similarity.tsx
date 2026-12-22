/**
 * Similarity Check and Cross-Language Check: two programs, pasted or uploaded, compared by the
 * engine in this browser. Cross-Language Check needs two different languages and lists the
 * matching blocks across them. Two Python programs can also be run on the same inputs.
 */
import { useEffect, useId, useMemo, useState } from "react";
import { comparePair, EngineError } from "../engine/analyse";
import { fillNames } from "../engine/names";
import type { Lines, PairComparison, PairDetail, Submission } from "../engine/types";
import type { Mark } from "../ui/CodeEditor";
import { languageLabel } from "../ui/detect";
import { Legend } from "../ui/Legend";
import { type Behaviour, ScoreRings } from "../ui/ScoreRings";
import { State, ToolPage } from "../ui/ToolPage";
import { BehaviourPanel } from "./Behaviour";
import { CROSS, SAME } from "./examples";
import { filesOf, ProgramEditors, type Side, UploadAndExample, useTwoPrograms } from "./TwoPrograms";

const range = ([first, last]: Lines) => (first === last ? `line ${first}` : `lines ${first}–${last}`);
const ranges = (lines: Lines[]) => lines.map(range).join(", ");
const NONE: PairDetail["regions"] = [];

export function Similarity({ mode }: { mode: "same" | "cross" }) {
  const programs = useTwoPrograms("python", mode === "cross" ? "java" : "python");
  const { a, b } = programs;
  const [behaviour, setBehaviour] = useState<Behaviour>(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState<string | null>(null);
  const [found, setFound] = useState<{ result: PairComparison; a: Side; b: Side } | null>(null);
  const [active, setActive] = useState<number | null>(null);
  const why = useId();

  const sameLanguage = mode === "cross" && a.language === b.language;
  const blocked = !programs.ready ? "Paste or upload both programs first."
    : sameLanguage ? `Both programs are in ${languageLabel(a.language)}. Cross-Language Check compares two languages.` : null;
  const old = found !== null && (found.a.text !== a.text || found.b.text !== b.text
    || found.a.language !== a.language || found.b.language !== b.language);

  const run = async () => {
    setBusy(true);
    setFailed(null);
    setActive(null);
    const person = (name: string, side: Side): Submission =>
      ({ name, files: filesOf(name.toLowerCase(), side), submittedAt: null });
    try {
      setFound({ result: await comparePair(person("A", a), person("B", b), []), a, b });
    } catch (error) {
      setFound(null);
      setFailed(error instanceof EngineError ? error.message : "The programs could not be compared. Try again.");
    } finally {
      setBusy(false);
    }
  };

  const regions = found?.result.detail?.regions ?? NONE;
  const marks = useMemo(() => ({
    a: regions.map((r, i): Mark => ({ id: i + 1, lines: r.a, tint: i })),
    b: regions.map((r, i): Mark => ({ id: i + 1, lines: r.b, tint: i })),
  }), [regions]);
  useEffect(() => setActive(null), [found]);
  const pick = (id: number) => setActive((now) => (now === id ? null : id));
  const result = found?.result;
  const problems = result ? Object.entries(result.problems) : [];

  const left = (
    <>
      <ProgramEditors programs={programs} marks={old ? undefined : marks} warnings={old ? {} : result?.warnings}
                      active={active} onPick={pick} />
      <div className="actions">
        <UploadAndExample programs={programs} example={mode === "cross" ? CROSS : SAME} />
        <span className="grow" />
        <button type="button" className="main" disabled={blocked !== null || busy} onClick={() => void run()}
                aria-describedby={blocked ? why : undefined}>Compare</button>
        {blocked && (
          <p className="quiet" id={why}>
            {blocked}{sameLanguage && <> For one language, use <a href="#/tools/similarity">Similarity Check</a>.</>}
          </p>
        )}
      </div>
      {programs.ready && <BehaviourPanel a={a} b={b} onResult={setBehaviour} />}
    </>
  );

  const right = busy ? <State kind="loading">Comparing. The first time, the engine takes a few seconds to load.</State>
    : failed ? <State kind="error">{failed}</State>
      : !result ? (
        <State kind="empty">
          The score, its three parts and the reasons appear here. Nothing is uploaded: the comparison runs in this browser.
        </State>
      ) : problems.length || result.score === null || !result.signals || !result.detail ? (
        <State kind="error">
          {problems.map(([side, text]) => <p key={side}>Program {side.toUpperCase()}: {text}</p>)}
        </State>
      ) : (
        <div className="result">
          {old && <p className="notice">The programs have changed since. Compare again.</p>}
          <div className="score-row">
            <ScoreRings score={result.score} structure={result.signals.structure} tokens={result.signals.tokens} behaviour={behaviour} />
            <p className="summary">{fillNames(result.detail.summary, "A", "B")}</p>
          </div>
          <Legend items={[
            { signal: "structure", label: "Structure", value: result.signals.structure === null ? "too small" : result.signals.structure.toFixed(2) },
            { signal: "tokens", label: "Token order", value: result.signals.tokens.toFixed(2) },
            { signal: "behaviour", label: "Behaviour", value: behaviour ? `${behaviour.same} of ${behaviour.total} same` : "not tested" },
          ]} />
          {mode === "cross" && regions.length > 0 && (
            <>
              <h2 id={`${why}-linked`}>Linked blocks</h2>
              <ul className="linked" aria-labelledby={`${why}-linked`}>
                {regions.map((r, i) => (
                  <li key={i}><span className={`match r${i % 6}`} aria-hidden="true">{i + 1}</span>A {ranges(r.a)} ↔ B {ranges(r.b)}</li>
                ))}
              </ul>
            </>
          )}
          <h2>Why these two?</h2>
          <ul className="reasons-list">
            {result.detail.reasons.map((reason, i) => <li key={i}>{fillNames(reason.text, "A", "B")}</li>)}
          </ul>
          <p className="quiet">A score describes similarity in structure. A person decides what it means.</p>
        </div>
      );

  return (
    <ToolPage
      title={mode === "cross" ? "Cross-Language Check" : "Similarity Check"}
      subtitle={mode === "cross"
        ? "Is one program a translation of the other? Matching blocks are linked across both languages."
        : "Compare two programs by how they are built, not how they look. Nothing is uploaded."}
      left={left} right={right} />
  );
}
