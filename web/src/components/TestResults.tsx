/** What a test run found: who passed what, who wasn't run, and pairs that share a rare wrong answer. */
import { Fragment, useId, useState } from "react";
import type { ClassResult } from "../engine/types";
import type { JudgedCase, TestResults as Results } from "../tester/types";
import { Bang, Minus } from "../ui/classIcons";
import { Check, Close, Down } from "../ui/icons";
import { moment } from "./words";

const SHOWN = 2000;
/** Control and format characters (but not new lines and tabs) can hide or reorder text: show them as dots. */
export const visible = (text: string) => text.replace(/(?![\n\t])[\p{Cc}\p{Cf}]/gu, "·");

/**
 * Text that may hold what a student's program printed, shown as plain words but kept in
 * <code>: it is theirs, not the page's wording, and its invisible characters are marked.
 */
export function Said({ text }: { text: string }) {
  return <code className="said">{visible(text)}</code>;
}

const SHARED = /^(.*?Test \d+: ")(.*)(", which \d+ of \d+ programs gave\..*)$/s;

/** The engine's reason for a shared mistake, with the quoted answer kept apart. */
export function SharedText({ text }: { text: string }) {
  const parts = SHARED.exec(text);
  if (!parts) return <Said text={text} />; // not the engine's usual wording, e.g. from an old file
  return <>{parts[1]}<Said text={parts[2]} />{parts[3]}</>;
}

/** Each result has a shape of its own as well as a colour. */
const Outcome = ({ of: c }: { of: JudgedCase }) => (
  <span className={`outcome ${c.passed ? "right" : c.passed === false ? "wrong" : "none"}`} aria-hidden="true">
    {c.passed ? <Check size={15} /> : c.passed === false ? <Close size={13} /> : c.status === "ok" ? <Minus size={14} /> : <Bang size={15} />}
  </span>
);
const spoken = (c: JudgedCase) =>
  c.message ? <Said text={c.message} /> : c.passed ? "right" : c.passed === false ? "wrong" : "no answer to compare with";

/** Untrusted text from a student's program, always as text, cut until asked. */
export function Output({ text, cut = false }: { text: string; cut?: boolean }) {
  const [all, setAll] = useState(false);
  const shown = visible(text);
  const long = shown.length > SHOWN;
  return (
    <>
      <pre className="output"><code>{long && !all ? shown.slice(0, SHOWN) : shown}</code></pre>
      {cut && <p className="quiet">Only the first 2,000 characters were kept, because this class's results were very large.</p>}
      {long && !all && (
        <p className="quiet">
          Showing {SHOWN.toLocaleString("en")} of {shown.length.toLocaleString("en")} characters.{" "}
          <button type="button" onClick={() => setAll(true)}>Show all</button>
        </p>
      )}
    </>
  );
}

export function TestResults({ id, results, result, languages }: {
  id: string; results: Results; result: ClassResult;
  /** By student, for a class that uses more than one. */
  languages?: Record<string, string>;
}) {
  const { students, notRun, references, settings } = results;
  const [open, setOpen] = useState<string | null>(null);
  const base = useId();
  const tests = settings.tests;
  const stopped = students.filter((s) => s.cases.some((c) => c.status === "timeout")).length;
  /** How many tests say something about this program: not those that couldn't be run here. */
  const judged = (student: Results["students"][number]) => (references.some((r) => r) ? student.cases.filter((c) => c.status !== "unsupported").length : 0);
  const notRunList = Object.entries(notRun);

  return (
    <>
      <p className="facts">
        {`${students.length} run · ${notRunList.length} not run`}{stopped > 0 && ` · ${stopped} stopped`}
      </p>
      {!results.complete && (
        <p className="notice">This run was stopped, so some students are missing. Run the tests again to test everyone.</p>
      )}
      {students.length > 0 && <h2>Results</h2>}
      {students.length > 0 && (
        <div className="scroll results-box">
          <table className="results">
            <caption>Results of the tests, run {moment(results.ranAt)}</caption>
            <thead>
              <tr>
                <th scope="col">Name</th>
                {tests.map((_, i) => <th scope="col" key={i} className="cell">{i + 1}</th>)}
                <th scope="col">Passed</th>
              </tr>
            </thead>
            <tbody>
              {students.map((student, row) => {
                const shown = open === student.name;
                return (
                  <Fragment key={student.name}>
                    <tr className={shown ? "opened" : undefined}>
                      <th scope="row">
                        <button type="button" className="link" aria-expanded={shown}
                                aria-controls={shown ? `${base}-${row}` : undefined}
                                onClick={() => setOpen(shown ? null : student.name)}>{student.name}<Down size={15} /></button>
                        {languages?.[student.name] && <span className="its-language">{languages[student.name]}</span>}
                      </th>
                      {student.cases.map((c, i) => (
                        <td key={i} className="cell">
                          <Outcome of={c} />
                          <span className="sr-text">{student.name}, test {i + 1}: {spoken(c)}</span>
                        </td>
                      ))}
                      <td className="passed">
                        {judged(student) ? `${student.passed} of ${judged(student)}` : "–"}
                        {judged(student) > 0 && <i className="bar" aria-hidden="true"><i style={{ width: `${(student.passed / judged(student)) * 100}%` }} /></i>}
                      </td>
                    </tr>
                    {shown && (
                      <tr className="answers">
                        <td colSpan={tests.length + 2}>
                          <div role="group" aria-label={`What ${student.name}'s program did`} id={`${base}-${row}`}
                               className="did">
                            {student.cases.map((c, i) => (
                              <div key={i} className="case">
                                <h3><Outcome of={c} /><span>Test {i + 1}: {spoken(c)}</span></h3>
                                <div>
                                  <h4>{settings.kind === "program" ? "Input" : "Call"}</h4>
                                  <Output text={tests[i]?.input ?? ""} />
                                </div>
                                <div>
                                  <h4>{references[i] ? `Expected, ${references[i].from === "teacher" ? "from you" : "the answer most programs gave"}` : "Expected"}</h4>
                                  {references[i] ? <Output text={references[i].text} />
                                    : <p className="quiet">No expected answer, and no answer most programs gave.</p>}
                                </div>
                                <div>
                                  <h4>Answer</h4>
                                  {c.output ? <Output text={c.output} cut={c.cut} /> : <p className="quiet">Nothing</p>}
                                </div>
                              </div>
                            ))}
                          </div>
                        </td>
                      </tr>
                    )}
                  </Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      {references.some((r) => r?.from === "majority") && (
        <p className="quiet">Where you left the expected answer empty, the answer most programs gave is used.</p>
      )}
      {notRunList.length > 0 && (
        <>
          <h2>Not run</h2>
          <ul className="not-run">
            {notRunList.map(([name, why]) => <li key={name}><span className="name">{name}</span>: <span>{why}</span></li>)}
          </ul>
        </>
      )}
      <Shared id={id} results={results} result={result} />
    </>
  );
}

function Shared({ id, results, result }: { id: string; results: Results; result: ClassResult }) {
  const heading = useId();
  const pairs = new Map(result.pairs.map((p, i) => [`${p.a}\n${p.b}`, i]));
  const index = (a: string, b: string) => pairs.get(`${a}\n${b}`) ?? pairs.get(`${b}\n${a}`);
  return (
    <section aria-labelledby={heading}>
      <h2 id={heading}>Pairs that share a rare wrong answer</h2>
      {results.students.length < 8 && (
        <p className="quiet">With fewer than 8 programs run, an answer that two of them gave can't count as rare.</p>
      )}
      {results.shared.length ? (
        <ul className="shared">
          {results.shared.map((s) => {
            const at = index(s.a, s.b);
            return (
              <li key={`${s.a}\n${s.b}`}>
                {at === undefined ? <strong>{s.a} and {s.b}</strong> : <a href={`#/class/${id}/pair/${at}`}>{s.a} and {s.b}</a>}
                <p><SharedText text={s.text} /></p>
              </li>
            );
          })}
        </ul>
      ) : <p>No pair shares a rare wrong answer.</p>}
    </section>
  );
}
