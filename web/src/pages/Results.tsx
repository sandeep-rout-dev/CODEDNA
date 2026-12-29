import { PageStrand } from "../ui/PageStrand";
import { Fragment, type ReactNode, useEffect, useState } from "react";
import { ClassActions } from "../components/ClassActions";
import { Compare } from "../components/Compare";
import { Nothing } from "../components/Nothing";
import { NotSaved } from "../components/NotSaved";
import { PairTable } from "../components/PairTable";
import { Tabs } from "../components/Tabs";
import { plural } from "../components/words";
import type { ClassResult } from "../engine/types";
import { ENGINE_VERSION } from "../engine/version";
import type { MarkBook, Part } from "../grading/marks";
import { MarksTab } from "../grading/MarksTab";
import { go } from "../route";
import type { MarkChange, SavedClass } from "../store/db";
import { type Reviews, SAMPLE, useClass } from "../store/useClass";
import type { SavedTests, TestResults, TestSettings } from "../tester/types";
import { CopyGraph } from "../tools/CopyGraph";
import { Bars, Flask, Info, Links } from "../ui/classIcons";
import { Heatmap } from "../ui/Heatmap";
import { Check, Person } from "../ui/icons";
import { EarlierMatches } from "../components/EarlierMatches";
import { Export } from "../components/Export";
import { MissingPiece } from "./MissingPiece";
import { TestsTab } from "./TestsTab";

/** CS101_Assignment4_submissions: where a name is too long for its line, it goes on after a _ and not in the middle of a word. */
const breakable = (name: string) => name.split(/([^_]*_+)/).filter(Boolean).map((part, i) => <Fragment key={i}>{i > 0 && <wbr />}{part}</Fragment>);

/** The tab a class showed when one of its pairs was opened, so that coming back returns to it. */
const lastTab = new Map<string, string>();

export function Results({ id }: { id: string }) {
  const { saved, reviews, error, unsaved, tryAgain, saveResult, tests, saveSettings, saveResults, marks, saveParts, saveMark } = useClass(id);
  const [again, setAgain] = useState(false);
  if (!saved) return <NoClass saved={saved} error={error} />;

  const { result } = saved;
  return (
    <>
      <div className="tool-head flooded class-head">
        <PageStrand name={saved.title} />
        <div>
          <h1>{breakable(saved.title)}</h1>
          {result && !again && (
            <p className="facts">
              {`${result.analysed.length} analysed · ${Object.keys(result.failed).length} skipped · ${plural(result.pairs.filter((p) => p.review).length, "pair")} to review`}
              {result.earlier && ` · ${result.earlier.pairs.length} from earlier classes`}
            </p>
          )}
        </div>
        {id === SAMPLE ? <a className="button main" href="#/tools/batch">Check your own class</a> : <ClassActions id={id} title={saved.title} />}
      </div>
      {error && <p className="notice bad" role="alert">{error}</p>}
      {unsaved && <NotSaved onRetry={tryAgain} />}
      {id === SAMPLE && <AboutSample />}
      {result && !again ? (
        <>
          {result.engineVersion !== ENGINE_VERSION && id !== SAMPLE && (
            <div className="notice asks">
              <p>This class was compared by another version of CodeDNA. You can keep these results or compare again. Your marks and notes stay.</p>
              <button type="button" onClick={() => setAgain(true)}>Compare again</button>
            </div>
          )}
          <Found saved={saved} result={result} reviews={reviews} tests={tests} onSettings={saveSettings} onResults={saveResults}
                 marks={marks} onParts={saveParts} onMark={saveMark} />
        </>
      ) : (
        <Compare saved={saved} onCancel={() => (result ? setAgain(false) : go("/tools/batch"))}
                 onDone={(found) => { void saveResult(found); setAgain(false); }} />
      )}
    </>
  );
}

/** What the invented class is for, one thought in each part. */
const AboutSample = () => (
  <div className="about-sample">
    <div className="tint-violet">
      <span className="tool-icon"><Person /></span>
      <p><b>These students are invented.</b> They all solved one task: report the average, highest and lowest mark, and how many passed. Marks you set here are not saved.</p>
    </div>
    <div className="tint-pink">
      <span className="tool-icon"><Links /></span>
      <p><b>Three of the pairs to review really are related:</b> one is a translation, one was split into functions, and one was renamed. The fourth is a coincidence. Can you tell which?</p>
    </div>
    <div className="tint-green">
      <span className="tool-icon"><Flask /></span>
      <p><b>The Tests tab has tests ready.</b> Two students made the same unusual mistake, and their programs look nothing alike.</p>
    </div>
  </div>
);

/** Shown while a class loads, and when it isn't there. */
export function NoClass({ saved, error }: { saved: null | undefined; error: string | null }) {
  if (saved === undefined && !error) return <div className="opening"><h1>Opening the class</h1><p role="status">One moment…</p></div>;
  return (
    <div className="nothing-here">
      <MissingPiece />
      <h1>{error ? "This class can't be opened" : "Class not found"}</h1>
      <p>{error ?? "This class isn't saved in this browser. It may have been deleted, or saved on another computer."}</p>
      <p className="actions">
        {error && <button type="button" className="main" onClick={() => window.location.reload()}>Reload</button>}
        <a className={error ? "button" : "button main"} href="#/tools/batch">Go to your classes</a>
        {!error && <a className="button" href="#/class/sample">Try a sample class</a>}
      </p>
    </div>
  );
}

/** An address with a pair that this class doesn't have. */
export function NoPair({ saved }: { saved: SavedClass }) {
  return (
    <div className="nothing-here">
      <MissingPiece />
      <h1>No such pair</h1>
      <p>This class has nothing at this address. Its other pairs are in the list of results.</p>
      <p className="actions"><a className="button main" href={`#/class/${saved.id}`}>All results for {saved.title}</a></p>
    </div>
  );
}

function Found({ saved, result, reviews, tests, onSettings, onResults, marks, onParts, onMark }: {
  saved: SavedClass; result: ClassResult; reviews: Reviews; tests: SavedTests | null;
  onSettings(settings: TestSettings): void; onResults(results: TestResults): Promise<void>;
  marks: MarkBook; onParts(parts: Part[]): void; onMark(student: string, change: MarkChange): void;
}) {
  const [tab, show] = useState(() => lastTab.get(saved.id) ?? "review");
  const setTab = (next: string) => {
    lastTab.set(saved.id, next);
    show(next);
  };
  useEffect(() => () => { // by now the address shows where the teacher went
    if (!["pair", "earlier"].some((among) => window.location.hash.startsWith(`#/class/${saved.id}/${among}/`))) lastTab.delete(saved.id);
  }, [saved.id]);
  const pairs = result.pairs.map((pair, index) => ({ pair, index }));
  const toReview = pairs.filter(({ pair }) => pair.review);
  const skipped = Object.entries(result.failed);
  const several = result.analysed.length > 1;
  const beside = (list: ReactNode) => (
    <div className={several ? "workspace" : "workspace alone"}>
      <div className="panel flush">
        {list}
        {pairs.length > 0 && <Export title={saved.title} result={result} reviews={reviews} />}
      </div>
      {several && (
        <section className="panel" aria-label="Heatmap">
          <div className="stays">
            <h2>Class heatmap</h2>
            <Heatmap id={saved.id} result={result} />
          </div>
        </section>
      )}
    </div>
  );
  const tiny = pairs.length > 0 && result.pairs.every((p) => p.standout === null);

  return (
    <>
      {tiny && <p className="notice">With fewer than 5 submissions there is no usual score to compare with, so pairs are ranked by score alone.</p>}
      {result.method === "fingerprint index" && (
        <p className="notice">
          This class is large, so {result.compared.toLocaleString("en")} of {plural(result.totalPairs, "pair")} were
          compared in full. Weaker matches may have been skipped.
        </p>
      )}
      <Tabs label="Results" active={tab} onChange={setTab} tabs={[
        {
          id: "review", label: "To review", count: toReview.length,
          content: beside(toReview.length ? (
            <>
              {toReview.length > 30 && <p className="list-note first">The most unusual pairs come first, so start at the top. You don't need to open every one.</p>}
              <PairTable id={saved.id} pairs={toReview} reviews={reviews} submissions={saved.submissions} />
              <p className="list-note"><Info size={17} />This list can miss copies, especially on short tasks. A pair that isn't listed has not been cleared.</p>
            </>
          ) : (
            <Nothing icon={<Bars />}>
              <p>No pair stands out in this class. <br />That doesn't mean nothing was shared.</p>
              {pairs.length > 0 && <button type="button" onClick={() => setTab("all")}>Show all pairs</button>}
            </Nothing>
          )),
        },
        {
          id: "all", label: "All pairs", count: pairs.length,
          content: beside(<PairTable id={saved.id} pairs={pairs} reviews={reviews} submissions={saved.submissions} filters />),
        },
        ...(result.earlier ? [{
          id: "earlier", label: "Earlier classes", count: result.earlier.pairs.length,
          content: <EarlierMatches saved={saved} earlier={result.earlier} reviews={reviews} />,
        }] : []),
        {
          id: "groups", label: "Groups",
          content: <CopyGraph id={saved.id} result={result} submissions={saved.submissions} reviews={reviews} />,
        },
        ...(saved.kind === "text" ? [] : [{ // only programs can be run
          id: "tests", label: "Tests",
          content: <TestsTab id={saved.id} title={saved.title} submissions={saved.submissions} result={result}
                             tests={tests} onChange={onSettings} onResults={onResults} />,
        }]),
        {
          id: "marks", label: "Marks",
          content: <MarksTab saved={saved} book={marks} tests={tests} onParts={onParts} onMark={onMark} />,
        },
        {
          id: "skipped", label: "Skipped", count: skipped.length,
          content: skipped.length ? (
            <div className="scroll">
              <table className="skipped">
                <thead><tr><th scope="col">Submission</th><th scope="col">Why</th></tr></thead>
                <tbody>{skipped.map(([name, why]) => <tr key={name}><td>{name}</td><td>{why}</td></tr>)}</tbody>
              </table>
            </div>
          ) : <Nothing icon={<Check />}><p>Every submission could be read.</p></Nothing>,
        },
      ]} />
    </>
  );
}
