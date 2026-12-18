/**
 * Similarity Check and Cross-Language Check: two programs, pasted or uploaded, compared by the
 * engine in this browser. Cross-Language Check needs two different languages and lists the
 * matching blocks across them.
 */
import { type ReactNode, useEffect, useId, useMemo, useState } from "react";
import { comparePair, EngineError } from "../engine/analyse";
import { fillNames } from "../engine/names";
import type { Lines, PairComparison, Submission } from "../engine/types";
import { CodeEditor, type Mark } from "../ui/CodeEditor";
import { detectLanguage, fileName, type Language, languageLabel, languageOfPath } from "../ui/detect";
import { LanguageMenu } from "../ui/LanguageMenu";
import { Legend } from "../ui/Legend";
import { ScoreRings, type Behaviour } from "../ui/ScoreRings";
import { State, ToolPage } from "../ui/ToolPage";
import { CROSS, type Example, SAME } from "./examples";

type Side = { text: string; language: Language; chosen: boolean };
type Mode = "same" | "cross";

const blank = (language: Language): Side => ({ text: "", language, chosen: false });
const range = ([first, last]: Lines) => (first === last ? `line ${first}` : `lines ${first}–${last}`);
const ranges = (lines: Lines[]) => lines.map(range).join(", ");

export function Similarity({ mode, behaviour = null, extra }: {
  mode: Mode; behaviour?: Behaviour; extra?(sides: { a: Side; b: Side }): ReactNode;
}) {
  const [a, setA] = useState<Side>(blank("python"));
  const [b, setB] = useState<Side>(blank(mode === "cross" ? "java" : "python"));
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState<string | null>(null);
  const [found, setFound] = useState<{ result: PairComparison; a: Side; b: Side } | null>(null);
  const [active, setActive] = useState<number | null>(null);
  const why = useId();

  const typed = (set: (s: (old: Side) => Side) => void) => (text: string) =>
    set((old) => ({ ...old, text, language: old.chosen ? old.language : detectLanguage(text) ?? old.language }));
  const chose = (set: (s: (old: Side) => Side) => void) => (language: Language) =>
    set((old) => ({ ...old, language, chosen: true }));
  const example = ([one, two]: [Example, Example]) => {
    setA({ ...one, chosen: true });
    setB({ ...two, chosen: true });
  };
  const upload = async (files: FileList | null) => {
    const list = [...(files ?? [])].slice(0, 2);
    const read = await Promise.all(list.map(async (f) => ({ text: await f.text(), language: languageOfPath(f.name) })));
    const side = (r: (typeof read)[number]): Side =>
      ({ text: r.text, language: r.language ?? detectLanguage(r.text) ?? "python", chosen: r.language !== null });
    if (read[0]) (read.length === 1 && a.text.trim() ? setB : setA)(side(read[0]));
    if (read[1]) setB(side(read[1]));
  };

  const empty = !a.text.trim() || !b.text.trim();
  const sameLanguage = mode === "cross" && a.language === b.language;
  const blocked = empty ? "Paste or upload both programs first."
    : sameLanguage ? `Both programs are in ${languageLabel(a.language)}. Cross-Language Check compares two languages.` : null;
  const old = found !== null && (found.a.text !== a.text || found.b.text !== b.text
    || found.a.language !== a.language || found.b.language !== b.language);

  const run = async () => {
    setBusy(true);
    setFailed(null);
    setActive(null);
    const person = (name: string, side: Side): Submission =>
      ({ name, files: [{ path: fileName(name.toLowerCase(), side.language), text: side.text }], submittedAt: null });
    try {
      setFound({ result: await comparePair(person("A", a), person("B", b), []), a, b });
    } catch (error) {
      setFound(null);
      setFailed(error instanceof EngineError ? error.message : "The programs could not be compared. Try again.");
    } finally {
      setBusy(false);
    }
  };

  const regions = found?.result.detail?.regions ?? [];
  const marks = useMemo(() => ({
    a: regions.map((r, i): Mark => ({ id: i + 1, lines: r.a, tint: i })),
    b: regions.map((r, i): Mark => ({ id: i + 1, lines: r.b, tint: i })),
  }), [regions]);
  useEffect(() => setActive(null), [found]);
  const pick = (id: number) => setActive((now) => (now === id ? null : id));
  const result = found?.result;
  const problems = result ? Object.entries(result.problems) : [];

  const editor = (name: "A" | "B", side: Side, set: (s: (old: Side) => Side) => void) => (
    <div className="side-editor">
      <div className="side-head">
        <b>Program {name}</b>
        <LanguageMenu label={`Language of program ${name}`} value={side.language} onChange={chose(set)}
                      hint={side.chosen || !side.text.trim() ? undefined : detectLanguage(side.text) ? "detected" : "check the language"} />
      </div>
      <CodeEditor label={`Program ${name}`} language={side.language} value={side.text} onChange={typed(set)}
                  marks={old ? [] : marks[name === "A" ? "a" : "b"]} active={active} onPick={pick} />
      {result && !old && result.warnings[name === "A" ? "a" : "b"] && (
        <p className="warn">{result.warnings[name === "A" ? "a" : "b"]}</p>
      )}
    </div>
  );

  const left = (
    <>
      <div className="pair-editors">
        {editor("A", a, setA)}
        {editor("B", b, setB)}
      </div>
      <div className="actions">
        <label className="button file">Upload files
          <input type="file" multiple aria-label="Upload files" onChange={(e) => void upload(e.target.files)}
                 accept=".py,.java,.c,.h,.cpp,.cc,.cxx,.hpp,.js,.mjs,.cjs" />
        </label>
        <button type="button" onClick={() => example(mode === "cross" ? CROSS : SAME)}>Use an example</button>
        <span className="grow" />
        <button type="button" className="main" disabled={blocked !== null || busy} onClick={() => void run()}
                aria-describedby={blocked ? why : undefined}>Compare</button>
        {blocked && (
          <p className="quiet" id={why}>
            {blocked}{sameLanguage && <> For one language, use <a href="#/tools/similarity">Similarity Check</a>.</>}
          </p>
        )}
      </div>
      {extra?.({ a, b })}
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
