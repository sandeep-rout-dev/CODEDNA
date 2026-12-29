/** Text Similarity: two essays, pasted or from Word, PDF and text files, and the passages they share. */
import { useId, useMemo, useRef, useState } from "react";
import { layOut } from "../components/CodeView";
import { passagesOf, TextView } from "../components/TextView";
import { compareEssays, EngineError } from "../engine/analyse";
import { fillNames } from "../engine/names";
import type { Lines, PairComparison, SourceFile } from "../engine/types";
import { DOCUMENTS, readDocument } from "../intake/documents";
import { IntakeError } from "../intake/read";
import { Upload } from "../ui/icons";
import { useReducedMotion } from "../ui/motion";
import { ShareParts, ShareRings } from "../ui/Shares";
import { State, ToolPage } from "../ui/ToolPage";
import { ESSAYS } from "./examples";
import { Progress, ResultHead } from "./PairResult";
import { useWork } from "./useWork";

type Side = "a" | "b";
type Texts = Record<Side, string>;
const SIDES: Side[] = ["a", "b"];
const files = (text: string): SourceFile[] => [{ path: "text.txt", text }];

export function TextSimilarity() {
  const [texts, setTexts] = useState<Texts>({ a: "", b: "" });
  const [found, setFound] = useState<{ result: PairComparison; texts: Texts } | null>(null);
  const [changing, setChanging] = useState(true); // the texts are boxes to write in, or shown with their passages
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState<string | null>(null);
  const [active, setActive] = useState<Record<Side, Lines[]>>({ a: [], b: [] });
  const scrollers = { a: useRef<HTMLDivElement>(null), b: useRef<HTMLDivElement>(null) };
  const reduced = useReducedMotion();
  const reading = useWork();
  const why = useId();
  const ready = SIDES.every((s) => texts[s].trim());

  const compare = async () => {
    setBusy(true);
    setFailed(null);
    setActive({ a: [], b: [] });
    try {
      const essay = (side: Side) => ({ name: side.toUpperCase(), submittedAt: null, files: files(texts[side]) });
      const result = await compareEssays(essay("a"), essay("b"));
      setFound({ result, texts });
      setChanging(result.detail === null);
    } catch (error) {
      setFound(null);
      setFailed(error instanceof EngineError ? error.message : "The texts could not be compared. Try again.");
    } finally {
      setBusy(false);
    }
  };
  const add = (picked: File[], only?: Side) => picked.length && void reading.run(async () => {
    const got = await Promise.all(picked.slice(0, 2).map(async (f) => ({ name: f.name, read: await readDocument(f.name, new Uint8Array(await f.arrayBuffer())) })));
    const next = { ...texts };
    const free: Side[] = only ? [only] : got.length > 1 || !texts.a.trim() ? ["a", "b"] : ["b"];
    const problems: string[] = [];
    got.forEach(({ name, read }, i) => ("text" in read ? next[free[i] ?? "b"] = read.text : problems.push(`${name} ${read.problem}.`)));
    setTexts(next);
    setChanging(true);
    if (problems.length) throw new IntakeError(problems.join(" "));
  });

  const detail = found?.result.detail ?? null;
  const problems = Object.entries(found?.result.problems ?? {});
  const passages = useMemo(() => {
    const quoted = detail?.text?.quoted ?? [];
    return { a: passagesOf(detail?.regions ?? [], quoted, "charsA"), b: passagesOf(detail?.regions ?? [], quoted, "charsB") };
  }, [detail]);
  const pick = (number: number) => {
    const match = [...detail!.regions, ...detail!.text!.quoted][number - 1];
    setActive({ a: match.a, b: match.b });
    for (const side of SIDES) {
      const box = scrollers[side].current;
      const here = box?.querySelector<HTMLElement>(`[aria-label="Match ${number}"]`);
      if (box && here) box.scrollTo?.({ top: here.offsetTop - box.clientHeight / 4, behavior: reduced ? "auto" : "smooth" });
    }
  };

  const left = (
    <>
      {changing || !found ? (
        <div className="pair-editors">
          {SIDES.map((side) => <TextBox key={side} name={side.toUpperCase()} text={texts[side]} onChange={(text) => setTexts((t) => ({ ...t, [side]: text }))} onFile={(f) => add([f], side)} />)}
        </div>
      ) : (
        <div className="programs inside">
          {SIDES.map((side) => {
            const own = files(found.texts[side]);
            return <TextView key={side} name={`Text ${side.toUpperCase()}`} files={own} spans={layOut(own)} passages={passages[side]}
                             active={active[side]} onPick={pick} scroller={scrollers[side]} />;
          })}
        </div>
      )}
      <div className="actions">
        {changing || !found
          ? <button type="button" className="main" disabled={!ready} aria-disabled={busy} aria-describedby={ready ? undefined : why} onClick={() => busy || void compare()}>Compare</button>
          : <button type="button" className="main" onClick={() => setChanging(true)}>Change the texts</button>}
        <label className="button file"><Upload size={17} />{reading.busy ? "Reading files…" : "Upload files"}
          <input type="file" multiple aria-label="Upload files" accept={DOCUMENTS} onChange={(e) => { add([...e.target.files!]); e.target.value = ""; }} />
        </label>
        <button type="button" className="text" onClick={() => { setTexts(ESSAYS); setChanging(true); }}>Use an example</button>
        {!ready && <p className="quiet" id={why}>Paste or upload both texts first. Word, PDF and text files work.</p>}
        {reading.problem && <p className="notice bad" role="alert">{reading.problem}</p>}
      </div>
    </>
  );

  const old = found !== null && changing && SIDES.some((s) => found.texts[s] !== texts[s]);
  const right = busy ? (
    <div className="result"><ResultHead /><State kind="loading">Comparing. The first time, the engine takes a few seconds to load.</State></div>
  ) : failed ? <State kind="error">{failed}</State>
    : problems.length ? <State kind="error">{problems.map(([side, text]) => <p key={side}>Text {side.toUpperCase()}: {text}.</p>)}</State>
      : (
        <div className="result">
          <ResultHead summary={detail?.summary} />
          {old && <p className="notice">The texts have changed since. Compare again.</p>}
          <ShareRings key={detail ? "found" : "none"} score={detail ? found!.result.score! : 0} shares={detail?.text?.shares ?? [0, 0]} />
          <ShareParts facts={detail?.text} passages={detail?.regions.length} />
          {detail ? (
            <>
              <h2>Why these two?</h2>
              <ul className="reasons-list">{detail.reasons.map((r, i) => <li key={i}>{fillNames(r.text, "Text A", "Text B")}</li>)}</ul>
              <p className="quiet">A score says how many words two texts share. A person decides what it means.</p>
            </>
          ) : (
            <>
              <p className="quiet">The passages that both texts share appear here. Nothing is uploaded: the comparison runs in this browser.</p>
              <p className="quiet">It finds the same words, in any language that puts spaces between them. It can't find a text that was written again in other words, or translated.</p>
            </>
          )}
        </div>
      );

  return (
    <ToolPage title="Text Similarity" subtitle="Compare two essays or reports, and see which passages they share. Nothing is uploaded."
              left={left} right={<><Progress busy={busy} found={found?.result} />{right}</>} flush />
  );
}

function TextBox({ name, text, onChange, onFile }: { name: string; text: string; onChange(text: string): void; onFile(file: File): void }) {
  const id = useId();
  const count = text.trim() ? text.trim().split(/\s+/).length : 0;
  return (
    <div className="side-editor">
      <div className="side-head"><label htmlFor={id}><b>Text {name}</b></label><span className="quiet">{count.toLocaleString("en")} {count === 1 ? "word" : "words"}</span></div>
      <textarea id={id} className="essay-box" value={text} placeholder="Paste a text here, or drop a Word, PDF or text file" onChange={(e) => onChange(e.target.value)}
                onDragOver={(e) => e.dataTransfer.types.includes("Files") && e.preventDefault()}
                onDrop={(e) => { const [file] = e.dataTransfer.files; if (file) { e.preventDefault(); onFile(file); } }} />
    </div>
  );
}
