/**
 * Similarity Check and Cross-Language Check: two programs, pasted or uploaded, compared by the
 * engine in this browser. Cross-Language Check needs two different languages and lists the
 * matching blocks across them. Two Python programs can also be run on the same inputs.
 */
import { useId, useState } from "react";
import { fillNames } from "../engine/names";
import type { Lines } from "../engine/types";
import { languageLabel } from "../ui/detect";
import { Legend } from "../ui/Legend";
import { type Behaviour, ScoreRings } from "../ui/ScoreRings";
import { State, ToolPage } from "../ui/ToolPage";
import { BehaviourPanel } from "./Behaviour";
import { CROSS, SAME } from "./examples";
import { ProgramEditors, UploadAndExample, useComparison, useTwoPrograms } from "./TwoPrograms";

const range = ([first, last]: Lines) => (first === last ? `line ${first}` : `lines ${first}–${last}`);
const ranges = (lines: Lines[]) => lines.map(range).join(", ");

export function Similarity({ mode }: { mode: "same" | "cross" }) {
  const programs = useTwoPrograms("python", mode === "cross" ? "java" : "python");
  const { a, b } = programs;
  const [behaviour, setBehaviour] = useState<Behaviour>(null);
  const { busy, failed, result, regions, old, run, active, marks, warnings, pick } = useComparison(programs);
  const why = useId();

  const sameLanguage = mode === "cross" && a.language === b.language;
  const blocked = !programs.ready ? "Paste or upload both programs first."
    : sameLanguage ? `Both programs are in ${languageLabel(a.language)}. Cross-Language Check compares two languages.` : null;
  const problems = result ? Object.entries(result.problems) : [];

  const left = (
    <>
      <ProgramEditors programs={programs} marks={marks} warnings={warnings} active={active} onPick={pick} />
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
