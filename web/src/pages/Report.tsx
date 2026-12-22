import { useState } from "react";
import { CodeView, layOut } from "../components/CodeView";
import { fromTests, Reasons } from "../components/Reasons";
import { day, moment, STATUS } from "../components/words";
import { type ClassResult, pairKey } from "../engine/types";
import type { SavedClass } from "../store/db";
import { type Reviews, useClass } from "../store/useClass";
import type { SavedTests } from "../tester/types";
import { Legend } from "../ui/Legend";
import { ScoreRings } from "../ui/ScoreRings";
import { useDetail } from "./Pair";
import { NoClass } from "./Results";

export function Report({ id, index }: { id: string; index: number }) {
  const { saved, reviews, error, tests } = useClass(id);
  if (!saved) return <NoClass saved={saved} error={error} />;
  if (!saved.result?.pairs[index])
    return <><h1>No such pair</h1><p><a href={`#/class/${id}`}>All results for {saved.title}</a></p></>;
  return <Paper saved={saved} result={saved.result} index={index} reviews={reviews} tests={tests} />;
}

function Paper({ saved, result, index, reviews, tests }: {
  saved: SavedClass; result: ClassResult; index: number; reviews: Reviews; tests: SavedTests | null;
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
  const regions = (side: "a" | "b") => (detail?.regions ?? []).map((r, i) => ({ number: i + 1, lines: r[side] }));

  return (
    <>
      <div className="options">
        <h1>Report</h1>
        <p><a href={`#/class/${saved.id}/pair/${index}`}>Back to the pair</a></p>
        <p>Choose what to include, then print. To get a file, choose "Save as PDF" in the print window.</p>
        <label><input type="checkbox" checked={hideA} onChange={(e) => setHideA(e.target.checked)} /> Hide {pair.a}'s name</label>
        <label><input type="checkbox" checked={hideB} onChange={(e) => setHideB(e.target.checked)} /> Hide {pair.b}'s name</label>
        <label><input type="checkbox" checked={withNotes} onChange={(e) => setWithNotes(e.target.checked)} /> Include my notes</label>
        {tested && <label><input type="checkbox" checked={withTests} onChange={(e) => setWithTests(e.target.checked)} /> Include what your tests found</label>}
        {(hideA || hideB) && <p className="notice">Names inside the code or file names are not hidden.</p>}
        <button type="button" className="main" disabled={!detail} onClick={() => window.print()}>Print or save as PDF</button>
        {failed && (
          <div className="notice bad" role="alert">
            <p>The reasons could not be worked out.</p>
            <button type="button" onClick={retry}>Try again</button>
          </div>
        )}
      </div>
      <article className="paper">
        <h2 className="title">{a} and {b}</h2>
        <p>{saved.title}. Compared by structure on {day(saved.comparedAt ?? saved.createdAt)}; report made on {day(new Date().toISOString())} with CodeDNA engine {result.engineVersion}.</p>
        {one.submittedAt && two.submittedAt && (
          <p>Submitted: {a} on {moment(one.submittedAt)}; {b} on {moment(two.submittedAt)}.</p>
        )}
        <div className="score-row">
          <ScoreRings key={detail ? "parts" : "score"} score={pair.score} structure={detail?.signals?.structure ?? null}
                      tokens={detail?.signals?.tokens ?? null} behaviour={null} />
          {detail?.signals && (
            <Legend items={[
              { signal: "structure", label: "Structure", value: detail.signals.structure?.toFixed(2) ?? "too small" },
              { signal: "tokens", label: "Token order", value: detail.signals.tokens.toFixed(2) }]} />
          )}
        </div>
        {detail ? <Reasons detail={detail} a={a} b={b} tested={withTests ? tested : null} /> : !failed && <p role="status">Working out what matches…</p>}
        <p className="notice">A score describes similarity in structure. It does not show how the similarity came about, or who wrote the code first. Short solutions to the same task often look alike.</p>
        {withNotes && (
          <section>
            <h2>Reviewer's notes</h2>
            <p>{STATUS[review?.status ?? "none"]}. <span className="note">{review?.note}</span></p>
          </section>
        )}
        <p className="quiet">Lines with the same number and colour match each other.</p>
        <div className="pair">
          <CodeView name={a} files={one.files} spans={detail?.filesA ?? layOut(one.files)} regions={regions("a")} />
          <CodeView name={b} files={two.files} spans={detail?.filesB ?? layOut(two.files)} regions={regions("b")} />
        </div>
      </article>
    </>
  );
}
