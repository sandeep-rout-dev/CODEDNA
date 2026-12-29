import { useMemo, useState } from "react";
import { CodeView, layOut } from "../components/CodeView";
import { passagesOf, TextView } from "../components/TextView";
import { fromTests, Reasons } from "../components/Reasons";
import { day, moment, STATUS } from "../components/words";
import { earlierView } from "../engine/earlier";
import { type ClassResult, pairKey } from "../engine/types";
import type { SavedClass } from "../store/db";
import { type Reviews, useClass } from "../store/useClass";
import type { SavedTests } from "../tester/types";
import { Printer } from "../ui/classIcons";
import { Left } from "../ui/icons";
import { Parts } from "../ui/Legend";
import { ScoreRings } from "../ui/ScoreRings";
import { ShareParts, ShareRings } from "../ui/Shares";
import { State } from "../ui/ToolPage";
import { type Among, useDetail } from "./Pair";
import { NoClass, NoPair } from "./Results";

export function Report({ id, index, among }: { id: string; index: number; among: Among }) {
  const { saved: whole, reviews, error, tests } = useClass(id);
  const saved = useMemo(() => (whole && among === "earlier" ? earlierView(whole) : whole), [whole, among]);
  if (!saved) return <NoClass saved={saved} error={error} />;
  if (!saved.result?.pairs[index]) return <NoPair saved={saved} />;
  return <Paper saved={saved} result={saved.result} index={index} among={among} reviews={reviews} tests={tests} />;
}

function Paper({ saved, result, index, among, reviews, tests }: {
  saved: SavedClass; result: ClassResult; index: number; among: Among; reviews: Reviews; tests: SavedTests | null;
}) {
  const pair = result.pairs[index];
  const { detail, failed, retry } = useDetail(saved, result, index);
  const [hideA, setHideA] = useState(false);
  const [hideB, setHideB] = useState(false);
  const [withNotes, setWithNotes] = useState(false);
  const [withTests, setWithTests] = useState(true);
  const tested = fromTests(tests, pair.a, pair.b);
  const a = hideA ? "Student A" : pair.a;
  const b = hideB ? "Student B" : pair.b;
  const [one, two] = [pair.a, pair.b].map((name) => saved.submissions.find((s) => s.name === name)!);
  const review = reviews[pairKey(pair.a, pair.b)];
  const essays = saved.kind === "text";
  const passages = (side: "charsA" | "charsB") => passagesOf(detail?.regions ?? [], detail?.text?.quoted ?? [], side);
  const regions = (side: "a" | "b") => (detail?.regions ?? []).map((r, i) => ({ number: i + 1, lines: r[side] }));

  return (
    <div className="report">
      <div className="options">
        <a className="to-list" href={`#/class/${saved.id}/${among}/${index}`}><Left size={16} />Back to the pair</a>
        <h1>Report</h1>
        <p>Choose what to include, then print. To get a file, choose "Save as PDF" in the print window.</p>
        <div className="include">
          <label><input type="checkbox" checked={hideA} onChange={(e) => setHideA(e.target.checked)} /> Hide {pair.a}'s name</label>
          <label><input type="checkbox" checked={hideB} onChange={(e) => setHideB(e.target.checked)} /> Hide {pair.b}'s name</label>
          <label><input type="checkbox" checked={withNotes} onChange={(e) => setWithNotes(e.target.checked)} /> Include my notes</label>
          {tested && <label><input type="checkbox" checked={withTests} onChange={(e) => setWithTests(e.target.checked)} /> Include what your tests found</label>}
        </div>
        {(hideA || hideB) && <p className="notice">Names inside the {essays ? "text" : "code"} or file names are not hidden.</p>}
        <button type="button" className="main" disabled={!detail} onClick={() => window.print()}><Printer />Print or save as PDF</button>
        {failed && (
          <State kind="error">
            <p>The reasons could not be worked out.</p>
            <button type="button" onClick={retry}>Try again</button>
          </State>
        )}
      </div>
      <article className="paper">
        <h2 className="title">{a} and {b}</h2>
        <p>{saved.title}. Compared by {essays ? "their words" : "structure"} on {day(saved.comparedAt ?? saved.createdAt)}; report made on {day(new Date().toISOString())} with CodeDNA engine {result.engineVersion}.</p>
        {one.submittedAt && two.submittedAt && (
          <p>Submitted: {a} on {moment(one.submittedAt)}; {b} on {moment(two.submittedAt)}.</p>
        )}
        <div className="score-row">
          {essays ? (
            <>
              <ShareRings key={detail ? "parts" : "score"} score={pair.score} shares={detail?.text?.shares} a={a} b={b} size={150} still />
              {detail?.text && <ShareParts facts={detail.text} a={a} b={b} passages={detail.regions.length} />}
            </>
          ) : (
            <>
              <ScoreRings key={detail ? "parts" : "score"} score={pair.score} structure={detail?.signals?.structure ?? null}
                          tokens={detail?.signals?.tokens ?? null} behaviour={null} size={150} two still />
              {detail?.signals && <Parts signals={detail.signals} />}
            </>
          )}
        </div>
        {detail ? <Reasons detail={detail} a={a} b={b} tested={withTests ? tested : null} /> : !failed && <State kind="loading">Working out what matches…</State>}
        <p className="limits">{essays
          ? "A score describes how many words two texts have in common, in the same order. It does not show how that came about, or who wrote them first. Both may quote or follow the same source."
          : "A score describes similarity in structure. It does not show how the similarity came about, or who wrote the code first. Short solutions to the same task often look alike."}</p>
        {withNotes && (
          <section className="notes">
            <h2>Reviewer's notes</h2>
            <p>{STATUS[review?.status ?? "none"]}. <span className="note">{review?.note}</span></p>
          </section>
        )}
        <p className="quiet same-lines">{essays ? "Words" : "Lines"} with the same number and colour match each other.</p>
        <div className="programs">
          {essays ? (
            <>
              <TextView name={a} files={one.files} spans={detail?.filesA ?? layOut(one.files)} passages={passages("charsA")} />
              <TextView name={b} files={two.files} spans={detail?.filesB ?? layOut(two.files)} passages={passages("charsB")} />
            </>
          ) : (
            <>
              <CodeView name={a} files={one.files} spans={detail?.filesA ?? layOut(one.files)} regions={regions("a")} />
              <CodeView name={b} files={two.files} spans={detail?.filesB ?? layOut(two.files)} regions={regions("b")} />
            </>
          )}
        </div>
      </article>
    </div>
  );
}
