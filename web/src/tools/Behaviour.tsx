/** Run two Python programs on the same inputs, in the sealed area, and show where they differ. */
import { useEffect, useId, useRef, useState } from "react";
import { EXAMPLE_DESCRIPTION } from "../components/TestEditor";
import { Output, Said } from "../components/TestResults";
import { type BehaviourResult, compareBehaviour } from "../tester/behaviour";
import { makeInputs } from "../tester/runTests";
import type { JudgedCase } from "../tester/types";
import { languageLabel } from "../ui/detect";
import type { Behaviour } from "../ui/ScoreRings";
import { State } from "../ui/ToolPage";
import { filesOf, type Side } from "./TwoPrograms";

const split = (text: string) =>
  text.replaceAll("\r\n", "\n").split(/\n[ \t]*\n/).map((t) => t.trim()).filter(Boolean).map((t) => `${t}\n`).slice(0, 100);

export function BehaviourPanel({ a, b, onResult }: { a: Side; b: Side; onResult(result: Behaviour): void }) {
  const id = useId();
  const [typedInputs, setTyped] = useState(false);
  const [description, setDescription] = useState(EXAMPLE_DESCRIPTION);
  const [inputs, setInputs] = useState("");
  const [numbersOnly, setNumbersOnly] = useState(true);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [found, setFound] = useState<BehaviourResult | null>(null);
  const stopper = useRef<AbortController | null>(null);

  // What was found belongs to these two programs only.
  useEffect(() => {
    stopper.current?.abort();
    setFound(null);
    setProblem(null);
    onResult(null);
    return () => stopper.current?.abort();
  }, [a.text, b.text, a.language, b.language]);

  const other = [["A", a], ["B", b]].filter(([, s]) => (s as Side).language !== "python") as [string, Side][];
  if (other.length)
    return (
      <div className="behaviour">
        <h2>Behaviour</h2>
        <p className="quiet">
          {`Only Python programs can run in the browser. ${other.map(([n, s]) => `Program ${n} is in ${languageLabel(s.language)}`).join(". ")}.`}
        </p>
      </div>
    );

  const run = async () => {
    const mine = (stopper.current = new AbortController());
    setBusy(true);
    setProblem(null);
    setFound(null);
    onResult(null);
    try {
      let list = split(inputs);
      if (!typedInputs) {
        const made = await makeInputs(description, 10);
        if ("problem" in made) return void (!mine.signal.aborted && setProblem(made.problem));
        list = made.inputs;
      }
      if (!list.length) return setProblem("Type at least one input.");
      const result = await compareBehaviour(filesOf("a", a), filesOf("b", b), list, { signal: mine.signal, numbersOnly });
      if (mine.signal.aborted) return;
      setFound(result);
      if (!broken(result)) onResult({ same: result.same, total: result.total });
    } catch (error) {
      if (!mine.signal.aborted) setProblem(error instanceof Error ? error.message : "The programs could not be run. Try again.");
    } finally {
      if (stopper.current === mine) setBusy(false);
    }
  };
  const different = found?.cases.filter((c) => !c.same) ?? [];
  const ready = a.text.trim() !== "" && b.text.trim() !== "";

  return (
    <div className="behaviour">
      <h2>Behaviour</h2>
      <p className="quiet">Run both programs on the same inputs, in a sealed part of this browser, and compare what they print.</p>
      <fieldset className="plain" disabled={busy}>
        <legend className="hidden">Inputs</legend>
        <div className="choices">
          <label><input type="radio" name={id} checked={!typedInputs} onChange={() => setTyped(false)} /> Make 10 inputs</label>
          <label><input type="radio" name={id} checked={typedInputs} onChange={() => setTyped(true)} /> Type them myself</label>
          <label><input type="checkbox" checked={numbersOnly} onChange={(e) => setNumbersOnly(e.target.checked)} /> Ignore words around numbers</label>
        </div>
        {typedInputs ? (
          <label className="wide">Inputs, with an empty line between one and the next
            <textarea rows={5} value={inputs} spellCheck={false} onChange={(e) => setInputs(e.target.value)} />
          </label>
        ) : (
          <label className="wide">What the programs read, one line for each value
            <textarea rows={3} value={description} spellCheck={false} onChange={(e) => setDescription(e.target.value)} />
          </label>
        )}
      </fieldset>
      <div className="actions">
        {busy ? <button type="button" onClick={() => { stopper.current?.abort(); setBusy(false); }}>Stop</button>
          : <button type="button" onClick={() => void run()} disabled={!ready}>Run both</button>}
      </div>
      {busy && <State kind="loading">Running both programs…</State>}
      {problem && <State kind="error">{problem}</State>}
      {found && (broken(found) ? (
        <p className="notice">
          Both programs stopped with an error on every input, so this says nothing about them. The inputs probably don't
          fit what they read. The first error: <Said text={found.cases[0].a.message || found.cases[0].a.detail} />
        </p>
      ) : (
        <>
          <p role="status"><b>{`The same on ${found.same} of ${found.total} inputs`}</b></p>
          {different.length > 0 && (
            <>
              <h3 id={`${id}-d`}>Inputs where they differ</h3>
              <ul className="differences" aria-labelledby={`${id}-d`}>
                {different.map((c, i) => (
                  <li key={i}>
                    <h4>Input</h4><Output text={c.input} />
                    <h4>A</h4><Answer of={c.a} />
                    <h4>B</h4><Answer of={c.b} />
                  </li>
                ))}
              </ul>
            </>
          )}
        </>
      ))}
    </div>
  );
}

/** Two programs that both fail on everything agree about nothing. */
const broken = (r: BehaviourResult) => r.cases.length > 0 && r.cases.every((c) => c.a.status !== "ok" && c.b.status !== "ok");

function Answer({ of: c }: { of: JudgedCase }) {
  return (
    <>
      {c.message && <p><Said text={c.message} /></p>}
      {c.output ? <Output text={c.output} cut={c.cut} /> : !c.message && <p className="quiet">Nothing</p>}
    </>
  );
}
