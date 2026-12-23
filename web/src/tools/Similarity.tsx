/**
 * Similarity Check and Cross-Language Check: two programs, pasted or uploaded, compared by the
 * engine in this browser. Cross-Language Check needs two different languages and lists the
 * matching blocks across them. Two Python programs can also be run on the same inputs.
 */
import { useId, useState } from "react";
import type { Lines } from "../engine/types";
import { languageLabel } from "../ui/detect";
import type { Behaviour } from "../ui/ScoreRings";
import { State, ToolPage } from "../ui/ToolPage";
import { BehaviourPanel } from "./Behaviour";
import { CROSS, SAME } from "./examples";
import { NothingYet, PairResult, Working } from "./PairResult";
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
      {mode === "cross" && !old && regions.length > 0 && (
        <div className="linked-blocks">
          <h2 id={`${why}-linked`}>Linked blocks</h2>
          <ul className="linked" aria-labelledby={`${why}-linked`}>
            {regions.map((r, i) => (
              <li key={i} className={`r${i % 6}`}><span className="number-tag" aria-hidden="true">{i + 1}</span>A {ranges(r.a)} ↔ B {ranges(r.b)}</li>
            ))}
          </ul>
        </div>
      )}
      <div className="actions">
        <button type="button" className="main" disabled={blocked !== null || busy} onClick={() => void run()}
                aria-describedby={blocked ? why : undefined}>Compare</button>
        <UploadAndExample programs={programs} example={mode === "cross" ? CROSS : SAME} />
        {blocked && (
          <p className="quiet" id={why}>
            {blocked}{sameLanguage && <> For one language, use <a href="#/tools/similarity">Similarity Check</a>.</>}
          </p>
        )}
      </div>
      {programs.ready && <BehaviourPanel a={a} b={b} onResult={setBehaviour} />}
    </>
  );

  const right = busy ? <Working />
    : failed ? <State kind="error">{failed}</State>
      : !result ? (
        <NothingYet>The score, its parts and the reasons appear here. Nothing is uploaded: the comparison runs in this browser.</NothingYet>
      ) : problems.length || result.score === null || !result.signals || !result.detail ? (
        <State kind="error">
          {problems.map(([side, text]) => <p key={side}>Program {side.toUpperCase()}: {text}</p>)}
        </State>
      ) : <PairResult score={result.score} signals={result.signals} detail={result.detail} behaviour={behaviour} old={old} />;

  return (
    <ToolPage
      title={mode === "cross" ? "Cross-Language Check" : "Similarity Check"}
      subtitle={mode === "cross"
        ? "Is one program a translation of the other? Matching blocks are linked across both languages."
        : "Compare two programs by how they are built, not how they look. Nothing is uploaded."}
      left={left} right={right} flush />
  );
}
