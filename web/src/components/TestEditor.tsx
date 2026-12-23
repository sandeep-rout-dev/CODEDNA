/** Writing a class's tests: what is run, what is expected, and how answers are compared. */
import { useEffect, useId, useRef, useState } from "react";
import { makeInputs } from "../tester/runTests";
import { Bin } from "../ui/classIcons";
import { Plus } from "../ui/icons";
import { type ClassTest, MAX_SECONDS, MAX_TESTS, type TestSettings } from "../tester/types";

export const EXAMPLE_DESCRIPTION = "n: int 1..10\nmarks: int[n] 0..100";

/** An empty expected answer means "use what most of the class gives". */
const expected = (value: string) => (value === "" ? null : value);
/** Tall enough to show what was typed, up to a point. */
const rows = (text: string | null) => Math.min(8, Math.max(1, (text ?? "").replace(/\n$/, "").split("\n").length));

export function TestEditor({ settings, onChange, problems }: {
  settings: TestSettings; onChange(next: TestSettings): void; problems: Map<number, string>;
}) {
  const base = useId();
  const { tests, kind } = settings;
  const program = kind === "program";
  const setTests = (next: ClassTest[]) => onChange({ ...settings, tests: next });
  const added = useRef(false); // a test added by the button gets the focus
  useEffect(() => {
    if (!added.current) return;
    added.current = false;
    document.getElementById(`${base}-${tests.length - 1}-input`)?.focus();
  }, [tests.length, base]);
  const setTest = (at: number, change: Partial<ClassTest>) =>
    setTests(tests.map((t, i) => (i === at ? { ...t, ...change } : t)));

  return (
    <>
      <fieldset className="choice">
        <legend>Tests for</legend>
        <label><input type="radio" name={`${base}-kind`} checked={program}
                      onChange={() => onChange({ ...settings, kind: "program" })} /> programs that read input and print</label>
        <label><input type="radio" name={`${base}-kind`} checked={!program}
                      onChange={() => onChange({ ...settings, kind: "function" })} /> a function</label>
      </fieldset>
      {!program && <p className="quiet">Write each test as a call with plain values, such as <code>average([10, 20, 30])</code>, and the value it should return.</p>}

      {tests.length > 0 && (
        <ol className="tests">
          {tests.map((test, i) => {
            const problem = problems.get(i);
            const id = `${base}-${i}`;
            const what = program ? "Input" : "Call";
            return (
              <li key={i} className="test">
                <b aria-hidden="true">Test {i + 1}</b>
                <button type="button" className="text" aria-label={`Remove test ${i + 1}`}
                        onClick={() => setTests(tests.filter((_, j) => j !== i))}><Bin size={15} />Remove</button>
                <label className="field">
                  <span>{what}</span>
                  {program ? (
                    <textarea id={`${id}-input`} rows={rows(test.input)} aria-label={`Input of test ${i + 1}`} value={test.input} spellCheck={false}
                              aria-invalid={!!problem} aria-describedby={problem ? `${id}-problem` : undefined}
                              onChange={(e) => setTest(i, { input: e.target.value })} />
                  ) : (
                    <input id={`${id}-input`} aria-label={`Call of test ${i + 1}`} value={test.input} spellCheck={false}
                           aria-invalid={!!problem} aria-describedby={problem ? `${id}-problem` : undefined}
                           onChange={(e) => setTest(i, { input: e.target.value })} />
                  )}
                </label>
                <label className="field">
                  <span>Expected answer (optional)</span>
                  {program ? (
                    <textarea rows={rows(test.expected)} aria-label={`Expected answer of test ${i + 1}`} value={test.expected ?? ""}
                              spellCheck={false} placeholder="Empty: use what most of the class gives"
                              onChange={(e) => setTest(i, { expected: expected(e.target.value) })} />
                  ) : (
                    <input aria-label={`Expected answer of test ${i + 1}`} value={test.expected ?? ""} spellCheck={false}
                           placeholder="Empty: use what most give"
                           onChange={(e) => setTest(i, { expected: expected(e.target.value) })} />
                  )}
                </label>
                {problem && <p className="warn" id={`${id}-problem`}>{problem}</p>}
              </li>
            );
          })}
        </ol>
      )}
      <div className="actions">
        <button type="button" disabled={tests.length >= MAX_TESTS}
                onClick={() => {
                  added.current = true;
                  setTests([...tests, { input: "", expected: null }]);
                }}><Plus size={16} />Add a test</button>
        {program && <MakeInputs onMade={(inputs) => setTests([...tests, ...inputs.map((input) => ({ input, expected: null }))]
          .slice(0, MAX_TESTS))} room={MAX_TESTS - tests.length} />}
        {tests.length >= MAX_TESTS && <p className="quiet">{MAX_TESTS} tests is the most a class can have.</p>}
      </div>
      <Comparing settings={settings} onChange={onChange} />
    </>
  );
}

function Comparing({ settings, onChange }: { settings: TestSettings; onChange(next: TestSettings): void }) {
  const [seconds, setSeconds] = useState(String(settings.seconds));
  useEffect(() => setSeconds(String(settings.seconds)), [settings.seconds]);
  const typed = (text: string) => {
    setSeconds(text);
    const n = Math.round(Number(text));
    if (text.trim() === "" || !Number.isFinite(n)) return;
    const kept = Math.min(MAX_SECONDS, Math.max(1, n));
    if (String(kept) !== text) setSeconds(String(kept));
    if (kept !== settings.seconds) onChange({ ...settings, seconds: kept });
  };
  const allowed = settings.tolerance !== null;
  return (
    <div className="comparing">
      <label className="check">
        <input type="checkbox" checked={allowed}
               onChange={(e) => onChange({ ...settings, tolerance: e.target.checked ? 0.01 : null })} />
        Allow small decimal differences
      </label>
      {allowed && (
        <label>Up to{" "}
          <input type="number" min={0} step="any" className="short" value={settings.tolerance ?? ""}
                 onChange={(e) => {
                   const n = Number(e.target.value);
                   if (e.target.value !== "" && Number.isFinite(n) && n >= 0) onChange({ ...settings, tolerance: n });
                 }} />
        </label>
      )}
      <label className="check">
        <input type="checkbox" checked={settings.numbersOnly}
               onChange={(e) => onChange({ ...settings, numbersOnly: e.target.checked })} />
        Compare numbers only
      </label>
      <label>Seconds for each test{" "}
        <input type="number" min={1} max={MAX_SECONDS} className="short" value={seconds}
               onChange={(e) => typed(e.target.value)} onBlur={() => setSeconds(String(settings.seconds))} />
      </label>
    </div>
  );
}

function MakeInputs({ onMade, room }: { onMade(inputs: string[]): void; room: number }) {
  const [open, setOpen] = useState(false);
  const [description, setDescription] = useState(EXAMPLE_DESCRIPTION);
  const [count, setCount] = useState(5);
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const base = useId();
  if (!open) return <button type="button" disabled={room <= 0} onClick={() => setOpen(true)}>Make inputs for me</button>;

  const make = async () => {
    setBusy(true);
    setProblem(null);
    try {
      const made = await makeInputs(description, Math.min(count, room));
      if ("problem" in made) setProblem(made.problem);
      else onMade(made.inputs);
    } catch (error) {
      setProblem(error instanceof Error ? error.message : "The inputs could not be made. Try again.");
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="make">
      <label className="field" htmlFor={`${base}-d`}>
        <span>Describe the input, one line for each value read</span>
      </label>
      <textarea id={`${base}-d`} rows={3} value={description} spellCheck={false}
                aria-describedby={`${base}-help${problem ? ` ${base}-p` : ""}`} aria-invalid={!!problem}
                onChange={(e) => setDescription(e.target.value)} />
      <p className="quiet" id={`${base}-help`}>
        For example <code>n: int 1..10</code> is a whole number from 1 to 10, and <code>marks: int[n] 0..100</code> is
        n numbers from 0 to 100 on one line.
      </p>
      {problem && <p className="warn" id={`${base}-p`}>{problem}</p>}
      <div className="actions">
        <label>How many{" "}
          <input type="number" min={2} max={20} className="short" value={count}
                 onChange={(e) => setCount(Math.min(20, Math.max(2, Math.round(Number(e.target.value)) || 2)))} />
        </label>
        <button type="button" disabled={busy} onClick={() => void make()}>Add these tests</button>
        <button type="button" onClick={() => setOpen(false)}>Close</button>
      </div>
    </div>
  );
}
