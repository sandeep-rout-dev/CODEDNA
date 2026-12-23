/** Run two Python programs on the same inputs, in the sealed area, and show where they differ. */
import { type CSSProperties, type ReactNode, useEffect, useId, useMemo, useRef, useState } from "react";
import { EXAMPLE_DESCRIPTION } from "../components/TestEditor";
import { Output, Said } from "../components/TestResults";
import { type BehaviourCase, compareBehaviour } from "../tester/behaviour";
import { makeInputs } from "../tester/runTests";
import type { JudgedCase } from "../tester/types";
import { plural } from "../components/words";
import { languageLabel } from "../ui/detect";
import { type Behaviour, ScoreRings } from "../ui/ScoreRings";
import { State } from "../ui/ToolPage";
import { filesOf, type Side } from "./TwoPrograms";

const split = (text: string) =>
  text.replaceAll("\r\n", "\n").split(/\n[ \t]*\n/).map((t) => t.trim()).filter(Boolean).map((t) => `${t}\n`).slice(0, 100);

/** What to run, the run itself and what it found, for whichever page shows them. */
export function useBehaviour(a: Side, b: Side) {
  const [typedInputs, setTyped] = useState(false);
  const [description, setDescription] = useState(EXAMPLE_DESCRIPTION);
  const [inputs, setInputs] = useState("");
  const [wordsCount, setWordsCount] = useState(false); // answers that differ only in words count as the same
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [found, setFound] = useState<BehaviourCase[] | null>(null);
  const stopper = useRef<AbortController | null>(null);
  const stop = () => {
    stopper.current?.abort();
    setBusy(false);
  };

  // What was found belongs to these two programs only.
  useEffect(() => {
    stop();
    setFound(null);
    setProblem(null);
    return () => stopper.current?.abort();
  }, [a.text, b.text, a.language, b.language]);

  const run = async () => {
    const mine = (stopper.current = new AbortController());
    setBusy(true);
    setProblem(null);
    setFound(null);
    try {
      let list = split(inputs);
      if (!typedInputs) {
        const made = await makeInputs(description, 10);
        if (mine.signal.aborted) return;
        if ("problem" in made) return setProblem(made.problem);
        list = made.inputs;
      }
      if (!list.length) return setProblem("Type at least one input.");
      const result = await compareBehaviour(filesOf("a", a), filesOf("b", b), list, { signal: mine.signal });
      if (!mine.signal.aborted) setFound(result);
    } catch (error) {
      if (!mine.signal.aborted) setProblem(error instanceof Error ? error.message : "The programs could not be run. Try again.");
    } finally {
      if (stopper.current === mine && !mine.signal.aborted) setBusy(false);
    }
  };
  const result: Behaviour = useMemo(() => (found && !broken(found) ? {
    same: found.filter((c) => c.outcome === "same" || (wordsCount && c.outcome === "words")).length, total: found.length } : null),
  [found, wordsCount]);
  const cant = ([["A", a], ["B", b]] as const).filter(([, s]) => s.language !== "python")
    .map(([name, s]) => `Program ${name} is in ${languageLabel(s.language)}`).join(". ");
  return { typedInputs, setTyped, description, setDescription, inputs, setInputs, wordsCount, setWordsCount,
           busy, problem, found, result, run, stop, cant };
}
type Behaving = ReturnType<typeof useBehaviour>;

/** The settings, the button and what was found, one under the other: for a page that shows more than behaviour. */
export function BehaviourPanel({ a, b, onResult }: { a: Side; b: Side; onResult(result: Behaviour): void }) {
  const behaviour = useBehaviour(a, b);
  const { result, cant } = behaviour;
  useEffect(() => onResult(result), [result]);
  return (
    <div className="behaviour-panel">
      {cant ? <><Title /><p className="quiet">{`Only Python programs can run in the browser. ${cant}.`}</p></> : (
        <>
          <BehaviourSettings of={behaviour}><RunBoth of={behaviour} disabled={a.text.trim() === "" || b.text.trim() === ""} /></BehaviourSettings>
          <BehaviourFindings of={behaviour} />
        </>
      )}
    </div>
  );
}

const Title = () => <h2><span className="dot behaviour" aria-hidden="true" />Behaviour</h2>;

/** Which inputs both programs get. */
export function BehaviourSettings({ of: b, children }: { of: Behaving; children?: ReactNode }) {
  const id = useId();
  return (
    <div className="run-with">
      <div>
        <Title />
        <p className="quiet">Run both programs on the same inputs, in a sealed part of this browser, and compare what they print.</p>
        <fieldset className="plain" disabled={b.busy}>
          <legend className="sr-text">Inputs</legend>
          <label><input type="radio" name={id} checked={!b.typedInputs} onChange={() => b.setTyped(false)} /> Make 10 inputs</label>
          <label><input type="radio" name={id} checked={b.typedInputs} onChange={() => b.setTyped(true)} /> Type them myself</label>
        </fieldset>
      </div>
      <div>
        {b.typedInputs ? (
          <label>Inputs, with an empty line between one and the next
            <textarea rows={4} value={b.inputs} disabled={b.busy} spellCheck={false} onChange={(e) => b.setInputs(e.target.value)} />
          </label>
        ) : (
          <label>What the programs read, one line for each value
            <textarea rows={4} value={b.description} disabled={b.busy} spellCheck={false} onChange={(e) => b.setDescription(e.target.value)} />
          </label>
        )}
        {children}
      </div>
    </div>
  );
}

/** The button that runs both, and stops them while they run. */
export function RunBoth({ of: b, main = false, disabled, why }: { of: Behaving; main?: boolean; disabled: boolean; why?: string }) {
  if (b.busy) return <button type="button" onClick={b.stop}>Stop</button>;
  return <button type="button" className={main ? "main" : undefined} onClick={() => void b.run()} disabled={disabled} aria-describedby={why}>Run both</button>;
}

const SIZE = 190;
const ROUND = 2 * Math.PI * 67;

/** What a page about behaviour alone found, as one ring, and the ring before there is anything to show. */
export function BehaviourResult({ of }: { of: Behaving }) {
  const { busy, problem, found, result } = of;
  return (
    <>
      {result ? <ScoreRings score={result.same / result.total} structure={null} tokens={null} behaviour={result} size={SIZE} only="behaviour" /> : (
        <div className={`rings roomy empty${busy ? " working" : ""}`} style={{ width: SIZE, height: SIZE, "--size": `${SIZE}px` } as CSSProperties}>
          <svg aria-hidden="true" width={SIZE} height={SIZE} viewBox="0 0 148 148" fill="none" strokeWidth="10" strokeLinecap="round">
            <circle className="ring-track" cx="74" cy="74" r="67" />
            {busy && <circle cx="74" cy="74" r="67" strokeDasharray={`${ROUND / 5} ${ROUND}`} style={{ stroke: "var(--s-behaviour)" }} />}
          </svg>
          <div className="rings-score" aria-hidden="true">{busy ? "" : "–"}</div>
        </div>
      )}
      <BehaviourFindings of={of} />
      {!busy && !problem && !found && <p className="quiet">How many inputs give the same answer, and where the programs differ, appears here.</p>}
      {result && result.same === result.total && <p className="quiet">Two programs that solve the same task give the same answers, so this says little by itself.</p>}
    </>
  );
}

export function BehaviourFindings({ of: { busy, problem, found, result, wordsCount, setWordsCount } }: { of: Behaving }) {
  const id = useId();
  const count = (outcome: BehaviourCase["outcome"]) => found?.filter((c) => c.outcome === outcome).length ?? 0;
  const [words, failed] = [count("words"), count("failed")];
  const different = found?.filter((c) => c.outcome === "different" || (c.outcome === "words" && !wordsCount)) ?? [];
  if (busy) return <State kind="loading">Running both programs…</State>;
  if (problem) return <State kind="error">{problem}</State>;
  if (!found) return null;
  if (broken(found))
    return (
      <p className="notice">
        Both programs stopped with an error on every input, so this says nothing about them. The inputs probably don't
        fit what they read. The first error: <Said text={found[0].a.message || found[0].a.detail} />
      </p>
    );
  return (
    <div className="findings">
      <p className="same-on" role="status">{`The same on ${result!.same} of ${result!.total} inputs`}</p>
      {words > 0 && (
        <div className="notice">
          <p>{`On ${plural(words, "input")}, the numbers are the same and only the words differ.`}</p>
          <label className="check"><input type="checkbox" checked={wordsCount} onChange={(e) => setWordsCount(e.target.checked)} /> Count these as the same</label>
          <p className="quiet">Look at them before you do: "3 is odd" and "3 is even" differ only in a word.</p>
        </div>
      )}
      {failed > 0 && <p className="quiet">{`On ${plural(failed, "input")}, both programs stopped with an error, which is not counted as the same.`}</p>}
      {different.length > 0 && (
        <>
          <h3 id={`${id}-d`}>Inputs where they differ</h3>
          <ul className="differing" aria-labelledby={`${id}-d`}>
            {different.map((c, i) => (
              <li key={i}>
                <div><h4>Input</h4><Output text={c.input} /></div>
                <div><h4>A</h4><Answer of={c.a} /></div>
                <div><h4>B</h4><Answer of={c.b} /></div>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}

/** Two programs that both fail on everything agree about nothing. */
const broken = (cases: BehaviourCase[]) => cases.length > 0 && cases.every((c) => c.outcome === "failed");

function Answer({ of: c }: { of: JudgedCase }) {
  return (
    <>
      {c.message && <p><Said text={c.message} /></p>}
      {c.output ? <Output text={c.output} cut={c.cut} /> : !c.message && <p className="quiet">Nothing</p>}
    </>
  );
}
