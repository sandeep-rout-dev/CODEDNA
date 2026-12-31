/** Copy Graph and Code Tester as pages of their own, for a class chosen from the saved ones. */
import { RUNS } from "../intake/languages";
import { type ReactNode, useId, useState } from "react";
import { Nothing } from "../components/Nothing";
import { NotSaved } from "../components/NotSaved";
import { TestsTab } from "../pages/TestsTab";
import { go } from "../route";
import type { ClassResult } from "../engine/types";
import type { SavedClass } from "../store/db";
import { useClass } from "../store/useClass";
import { ClassPicker, useChosenClass } from "../ui/ClassPicker";
import { Plus, Right } from "../ui/icons";
import { State, ToolHead } from "../ui/ToolPage";
import { TOOLS } from "../ui/tools";
import { BehaviourResult, BehaviourSettings, RunBoth, useBehaviour } from "./Behaviour";
import { CopyGraph } from "./CopyGraph";
import { SAME } from "./examples";
import { ResultHead } from "./PairResult";
import { ProgramEditors, UploadAndExample, useTwoPrograms } from "./TwoPrograms";

type Loaded = ReturnType<typeof useClass> & { saved: SavedClass; result: ClassResult };

export function WithClass({ asked, path, programsOnly, children }: { asked?: string; path: string; programsOnly?: boolean; children(loaded: Loaded): ReactNode }) {
  const { classes, id } = useChosenClass(asked, programsOnly);
  if (!id) return <Instead><State kind="loading">Opening…</State></Instead>;
  return (
    <>
      <div className="class-bar">
        <ClassPicker classes={classes} id={id} onPick={(next) => go(`${path}/${next}`)} />
        <a href={`#/class/${id}`}>Open its results<Right size={15} /></a>
        <a href="#/tools/batch"><Plus size={16} />Add a class</a>
      </div>
      <Chosen key={id} id={id}>{children}</Chosen>
    </>
  );
}

function Chosen({ id, children }: { id: string; children(loaded: Loaded): ReactNode }) {
  const loaded = useClass(id);
  const { saved, error } = loaded;
  if (error && !saved) return <Instead><State kind="error">{error}</State></Instead>;
  if (saved === undefined) return <Instead><State kind="loading">Opening the class…</State></Instead>;
  if (saved === null) return <Instead><p>This class isn't saved in this browser. Choose another one above.</p></Instead>;
  if (!saved.result) return <Instead><p>This class hasn't been compared yet. <a href={`#/class/${id}`}>Open it</a> to compare it.</p></Instead>;
  return (
    <>
      {error && <p className="notice bad" role="alert">{error}</p>}
      {loaded.unsaved && <NotSaved onRetry={loaded.tryAgain} />}
      {children({ ...loaded, saved, result: saved.result })}
    </>
  );
}

/** The panel under the class's name when there is nothing of that class to show in it. */
export const Instead = ({ children }: { children: ReactNode }) => (
  <div className="workspace alone"><div className="panel flush instead"><Nothing icon={TOOLS.find((t) => t.id === "batch")!.icon}>{children}</Nothing></div></div>
);

export function GraphTool({ id }: { id?: string }) {
  return (
    <>
      <ToolHead title="Copy Graph" subtitle="Groups of linked submissions in a class, and when each one came in." />
      <WithClass asked={id} path="/tools/graph">
        {({ saved, result, reviews }) => <CopyGraph id={saved.id} result={result} submissions={saved.submissions} reviews={reviews} />}
      </WithClass>
    </>
  );
}

export function TesterTool({ id }: { id?: string }) {
  const [two, setTwo] = useState(false);
  return (
    <>
      <ToolHead title="Code Tester"
                subtitle="Run Python programs on your tests, in a sealed part of this browser, or see whether two programs behave alike.">
        <div className="modes" role="group" aria-label="What to test">
          <button type="button" aria-pressed={!two} onClick={() => setTwo(false)}>Test a class</button>
          <button type="button" aria-pressed={two} onClick={() => setTwo(true)}>Compare two programs</button>
        </div>
      </ToolHead>
      {two ? <TwoTester /> : (
        <WithClass asked={id} path="/tools/tester" programsOnly>
          {({ saved, result, tests, saveSettings, saveResults }) => saved.kind === "text" ? <Instead><p>These are essays. Only programs can be run.</p></Instead> : (
            <TestsTab id={saved.id} title={saved.title} submissions={saved.submissions} result={result} tests={tests}
                      onChange={(settings) => void saveSettings(settings)} onResults={saveResults} />
          )}
        </WithClass>
      )}
    </>
  );
}

function TwoTester() {
  const programs = useTwoPrograms();
  const behaviour = useBehaviour(programs.a, programs.b);
  const why = useId();
  const blocked = !programs.ready ? "Paste or upload both programs first."
    : behaviour.cant ? `Only ${RUNS} programs can run in the browser. ${behaviour.cant}.` : null;
  return (
    <div className="workspace">
      <section className="panel flush" aria-label="Input">
        <div className="in-view">
          <ProgramEditors programs={programs} />
          <div className="actions">
            <RunBoth of={behaviour} main disabled={blocked !== null} why={blocked ? why : undefined} />
            <UploadAndExample programs={programs} example={SAME} />
            {blocked && <p className="quiet" id={why}>{blocked}</p>}
          </div>
          <div className="behaviour-panel"><BehaviourSettings of={behaviour} /></div>
        </div>
      </section>
      <section className="panel" aria-label="Result">
        <div className="result">
          <ResultHead />
          <BehaviourResult of={behaviour} />
        </div>
      </section>
    </div>
  );
}
