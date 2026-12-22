import { type ReactNode, useEffect, useState } from "react";
import { ClassActions } from "../components/ClassActions";
import { Compare } from "../components/Compare";
import { NotSaved } from "../components/NotSaved";
import { PairTable } from "../components/PairTable";
import { Tabs } from "../components/Tabs";
import { plural } from "../components/words";
import type { ClassResult } from "../engine/types";
import { ENGINE_VERSION } from "../engine/version";
import { go } from "../route";
import type { SavedClass } from "../store/db";
import { type Reviews, SAMPLE, useClass } from "../store/useClass";
import type { SavedTests, TestResults, TestSettings } from "../tester/types";
import { CopyGraph } from "../tools/CopyGraph";
import { Heatmap } from "../ui/Heatmap";
import { TestsTab } from "./TestsTab";

/** The tab a class showed when one of its pairs was opened, so that coming back returns to it. */
const lastTab = new Map<string, string>();

export function Results({ id }: { id: string }) {
  const { saved, reviews, error, unsaved, tryAgain, saveResult, tests, saveSettings, saveResults } = useClass(id);
  const [again, setAgain] = useState(false);
  if (!saved) return <NoClass saved={saved} error={error} />;

  const { result } = saved;
  return (
    <>
      <h1>{saved.title}</h1>
      {error && <p className="notice bad" role="alert">{error}</p>}
      {unsaved && <NotSaved onRetry={tryAgain} />}
      {id === SAMPLE && (
        <div className="notice">
          <p>These students are invented. They all solved one task: report the average, highest and lowest mark, and how many passed. Marks you set here are not saved.</p>
          <p>Three of the pairs to review really are related: one is a translation, one was split into functions, and one was renamed. The fourth is a coincidence. Can you tell which?</p>
          <p>The Tests tab has tests ready. Two students made the same unusual mistake, and their programs look nothing alike.</p>
        </div>
      )}
      {result && !again ? (
        <>
          {result.engineVersion !== ENGINE_VERSION && id !== SAMPLE && (
            <div className="notice">
              <p>This class was compared by another version of CodeDNA. You can keep these results or compare again. Your marks and notes stay.</p>
              <button type="button" onClick={() => setAgain(true)}>Compare again</button>
            </div>
          )}
          <Found saved={saved} result={result} reviews={reviews} tests={tests} onSettings={saveSettings} onResults={saveResults} />
        </>
      ) : (
        <Compare saved={saved} onCancel={() => (result ? setAgain(false) : go("/tools/batch"))}
                 onDone={(found) => { void saveResult(found); setAgain(false); }} />
      )}
      {id === SAMPLE ? <p><a className="button main" href="#/tools/batch">Check your own class</a></p>
        : <ClassActions id={id} title={saved.title} />}
    </>
  );
}

/** Shown while a class loads, and when it isn't there. */
export function NoClass({ saved, error }: { saved: null | undefined; error: string | null }) {
  if (saved === undefined && !error) return <><h1>Opening the class</h1><p role="status">One moment…</p></>;
  return (
    <>
      <h1>{error ? "This class can't be opened" : "Class not found"}</h1>
      <p>{error ?? "This class isn't saved in this browser. It may have been deleted, or saved on another computer."}</p>
      <p><a href="#/tools/batch">Go to your classes</a></p>
    </>
  );
}

function Found({ saved, result, reviews, tests, onSettings, onResults }: {
  saved: SavedClass; result: ClassResult; reviews: Reviews; tests: SavedTests | null;
  onSettings(settings: TestSettings): void; onResults(results: TestResults): Promise<void>;
}) {
  const [tab, show] = useState(() => lastTab.get(saved.id) ?? "review");
  const setTab = (next: string) => {
    lastTab.set(saved.id, next);
    show(next);
  };
  useEffect(() => () => { // by now the address shows where the teacher went
    if (!window.location.hash.startsWith(`#/class/${saved.id}/pair/`)) lastTab.delete(saved.id);
  }, [saved.id]);
  const pairs = result.pairs.map((pair, index) => ({ pair, index }));
  const toReview = pairs.filter(({ pair }) => pair.review);
  const skipped = Object.entries(result.failed);
  const beside = (list: ReactNode) => (
    <div className="workspace">
      <div className="panel grow">{list}</div>
      {result.analysed.length > 1 && (
        <section className="panel side" aria-label="Heatmap">
          <h2>Class heatmap</h2>
          <Heatmap id={saved.id} result={result} />
        </section>
      )}
    </div>
  );
  const tiny = pairs.length > 0 && result.pairs.every((p) => p.standout === null);

  return (
    <>
      <p className="lead">
        {`${result.analysed.length} analysed · ${skipped.length} skipped · ${plural(toReview.length, "pair")} to review`}
      </p>
      {tiny && <p className="notice">With fewer than 5 submissions there is no usual score to compare with, so pairs are ranked by score alone.</p>}
      {result.method === "fingerprint index" && (
        <p className="notice">
          This class is large, so {result.compared.toLocaleString("en")} of {plural(result.totalPairs, "pair")} were
          compared in full. Weaker matches may have been skipped.
        </p>
      )}
      <Tabs label="Results" active={tab} onChange={setTab} tabs={[
        {
          id: "review", label: `To review (${toReview.length.toLocaleString("en")})`,
          content: beside(toReview.length ? (
            <>
              {toReview.length > 30 && <p>The most unusual pairs come first, so start at the top. You don't need to open every one.</p>}
              <PairTable id={saved.id} pairs={toReview} reviews={reviews} />
              <p className="quiet">This list can miss copies, especially on short tasks. A pair that isn't listed has not been cleared.</p>
            </>
          ) : <p className="notice">No pair stands out in this class. That doesn't mean nothing was shared.</p>),
        },
        {
          id: "all", label: `All pairs (${pairs.length.toLocaleString("en")})`,
          content: beside(<PairTable id={saved.id} pairs={pairs} reviews={reviews} submissions={saved.submissions} />),
        },
        {
          id: "groups", label: "Groups",
          content: <CopyGraph id={saved.id} result={result} submissions={saved.submissions} reviews={reviews} />,
        },
        {
          id: "tests", label: "Tests",
          content: <TestsTab id={saved.id} title={saved.title} submissions={saved.submissions} result={result}
                             tests={tests} onChange={onSettings} onResults={onResults} />,
        },
        {
          id: "skipped", label: `Skipped (${skipped.length})`,
          content: skipped.length ? (
            <div className="scroll">
              <table>
                <thead><tr><th scope="col">Submission</th><th scope="col">Why</th></tr></thead>
                <tbody>{skipped.map(([name, why]) => <tr key={name}><td>{name}</td><td>{why}</td></tr>)}</tbody>
              </table>
            </div>
          ) : <p>Every submission could be read.</p>,
        },
      ]} />
    </>
  );
}
