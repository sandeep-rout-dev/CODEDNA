/** Copy Graph and Code Tester as pages of their own, for a class chosen from the saved ones. */
import { type ReactNode, useState } from "react";
import { NotSaved } from "../components/NotSaved";
import { TestsTab } from "../pages/TestsTab";
import { go } from "../route";
import type { ClassResult } from "../engine/types";
import type { SavedClass } from "../store/db";
import { useClass } from "../store/useClass";
import { ClassPicker, useChosenClass } from "../ui/ClassPicker";
import { ScoreRings } from "../ui/ScoreRings";
import { State } from "../ui/ToolPage";
import { BehaviourControls, BehaviourFindings, useBehaviour } from "./Behaviour";
import { CopyGraph } from "./CopyGraph";
import { SAME } from "./examples";
import { ProgramEditors, UploadAndExample, useTwoPrograms } from "./TwoPrograms";

type Loaded = ReturnType<typeof useClass> & { saved: SavedClass; result: ClassResult };

export function WithClass({ asked, path, children }: { asked?: string; path: string; children(loaded: Loaded): ReactNode }) {
  const { classes, id } = useChosenClass(asked);
  if (!id) return <State kind="loading">Opening…</State>;
  return (
    <>
      <div className="class-bar">
        <ClassPicker classes={classes} id={id} onPick={(next) => go(`${path}/${next}`)} />
        <a href={`#/class/${id}`}>Open its results</a>
        <a href="#/tools/batch">Add a class</a>
      </div>
      <Chosen key={id} id={id}>{children}</Chosen>
    </>
  );
}

function Chosen({ id, children }: { id: string; children(loaded: Loaded): ReactNode }) {
  const loaded = useClass(id);
  const { saved, error } = loaded;
  if (error && !saved) return <State kind="error">{error}</State>;
  if (saved === undefined) return <State kind="loading">Opening the class…</State>;
  if (saved === null) return <State kind="empty">This class isn't saved in this browser. Choose another one above.</State>;
  if (!saved.result) return <State kind="empty">This class hasn't been compared yet. <a href={`#/class/${id}`}>Open it</a> to compare it.</State>;
  return (
    <>
      {error && <p className="notice bad" role="alert">{error}</p>}
      {loaded.unsaved && <NotSaved onRetry={loaded.tryAgain} />}
      {children({ ...loaded, saved, result: saved.result })}
    </>
  );
}

export function GraphTool({ id }: { id?: string }) {
  return (
    <>
      <h1 className="tool-title">Copy Graph</h1>
      <p className="lead text-soft">Groups of linked submissions in a class, and when each one came in.</p>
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
      <h1 className="tool-title">Code Tester</h1>
      <p className="lead text-soft">Run Python programs on your tests, in a sealed part of this browser, or see whether two programs behave alike.</p>
      <div className="modes" role="group" aria-label="What to test">
        <button type="button" aria-pressed={!two} onClick={() => setTwo(false)}>Test a class</button>
        <button type="button" aria-pressed={two} onClick={() => setTwo(true)}>Compare two programs</button>
      </div>
      {two ? <TwoTester /> : (
        <WithClass asked={id} path="/tools/tester">
          {({ saved, result, tests, saveSettings, saveResults }) => (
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
  return (
    <div className="workspace">
      <section className="panel grow" aria-label="Input">
        <ProgramEditors programs={programs} />
        <div className="actions"><UploadAndExample programs={programs} example={SAME} /></div>
        <BehaviourControls of={behaviour} ready={programs.ready} />
      </section>
      <section className="panel side" aria-label="Result">
        {behaviour.result && <ScoreRings score={behaviour.result.same / behaviour.result.total} structure={null} tokens={null}
                                         behaviour={behaviour.result} only="behaviour" />}
        <BehaviourFindings of={behaviour} empty="How many inputs give the same answer, and where the programs differ, appears here." />
      </section>
    </div>
  );
}
