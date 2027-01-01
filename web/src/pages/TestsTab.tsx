/** The Tests tab of a class: write tests, run the class's programs on them, see what they did. */
import { useEffect, useId, useState } from "react";
import { Nothing } from "../components/Nothing";
import { TestEditor } from "../components/TestEditor";
import { TestResults } from "../components/TestResults";
import type { ClassResult, Submission } from "../engine/types";
import { startRun, stopRun, useRun, useRunFailure } from "../tester/currentRun";
import { languageOf, runnerOf, RUNS } from "../intake/languages";
import { bytesOf, COMPILER } from "../tester/seal";
import { checkTests, chooseFile } from "../tester/runTests";
import { Flask } from "../ui/classIcons";
import { Play } from "../ui/icons";
import { type SavedTests, sameSettings, type TestResults as Results, type TestSettings } from "../tester/types";

export const NEW_SETTINGS: TestSettings = {
  kind: "program", tests: [], tolerance: 0.01, numbersOnly: false, seconds: 5, main: {},
};

/** Problems are only possible in calls, and in expected answers when numbers alone are compared. */
const worthChecking = (s: TestSettings) =>
  s.tests.length > 0 && (s.kind === "function" || (s.numbersOnly && s.tests.some((t) => t.expected !== null)));

function useProblems(settings: TestSettings) {
  const [problems, setProblems] = useState(new Map<number, string>());
  useEffect(() => {
    if (!worthChecking(settings)) {
      setProblems(new Map());
      return;
    }
    let current = true;
    const timer = setTimeout(() => {
      checkTests(settings).then(
        (found) => current && setProblems(new Map(found.map((p) => [p.test, p.message]))),
        () => current && setProblems(new Map()), // the engine is checked again before running
      );
    }, 400);
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [settings]);
  return [problems, setProblems] as const;
}

export function TestsTab({ id, title, submissions, result, tests, onChange, onResults }: {
  id: string; title: string; submissions: Submission[]; result: ClassResult; tests: SavedTests | null;
  onChange(settings: TestSettings): void; onResults(results: Results): Promise<void>;
}) {
  const base = useId();
  const settings = tests?.settings ?? NEW_SETTINGS;
  const results = tests?.results ?? null;
  const [problems, setProblems] = useProblems(settings);
  const change = onChange;
  const run = useRun();
  const failed = useRunFailure(id);

  const chosen = submissions.map((s) => ({ name: s.name, chosen: chooseFile(s, settings.main[s.name]) }));
  const unclear = submissions.flatMap((s) => {
    const found = chooseFile(s);
    return "choose" in found ? [{ name: s.name, paths: found.choose }] : [];
  });
  const runnable = chosen.some(({ chosen: c }) => !("notRun" in c));
  // The language of each program that can run, to show where a class has several.
  const languages = Object.fromEntries(chosen.flatMap(({ name, chosen: c }) => ("main" in c ? [[name, languageOf(c.main)]] : [])));
  const compilers = [...new Set(chosen.flatMap(({ chosen: c }) => ("main" in c ? COMPILER[runnerOf(c.main)!] ?? [] : [])))].sort();
  const bytes = compilers.reduce((sum, kind) => sum + bytesOf(kind), 0);
  const compiled = compilers.length > 1 ? "C, C++ and Java" : compilers[0] === "javac" ? "Java" : "C and C++";
  const mixed = new Set(Object.values(languages)).size > 1;
  const running = run?.classId === id;

  const why = run && !running ? `Tests are running for ${run.title}. Wait for them to finish, or stop them there.`
    : !runnable ? `Nobody in this class used a language that can be run here: ${RUNS.replace(" and ", " or ")}.`
    : !settings.tests.length ? "Add a test first."
      : problems.size ? "Correct the tests marked above first." : null;

  const press = async () => {
    if (worthChecking(settings)) {
      try {
        const found = await checkTests(settings);
        if (found.length) return setProblems(new Map(found.map((p) => [p.test, p.message])));
      } catch {
        // the run reports an engine that can't load
      }
    }
    startRun(id, title, submissions, settings, onResults);
  };

  return (
    <div className="workspace side-left">
      <div className="panel tests-side">
      <fieldset className="plain" disabled={running}>
        <legend className="sr-text">Tests</legend>
        <TestEditor settings={settings} onChange={change} problems={problems} />
        {unclear.length > 0 && (
          <div className="picks">
            <p>Some students have several files, and it isn't clear which one starts the program.</p>
            {unclear.map(({ name, paths }) => (
              <label key={name}>Which file starts {name}'s program?{" "}
                <select value={settings.main[name] ?? ""} onChange={(e) => {
                  const main = { ...settings.main };
                  if (e.target.value) main[name] = e.target.value;
                  else delete main[name];
                  change({ ...settings, main });
                }}>
                  <option value="">Not chosen: not run</option>
                  {paths.map((path) => <option key={path} value={path}>{path}</option>)}
                </select>
              </label>
            ))}
          </div>
        )}
      </fieldset>

      {!results && !running && (
        <p className="notice">
          This runs your students' programs on this computer, in a sealed part of the browser. They can't reach your
          files, saved classes or the internet.
        </p>
      )}
      {bytes > 0 && !running && (
        <p className="quiet">{`${compiled} ${compilers.join() === "javac" ? "needs" : "need"} a compiler${compilers.length > 1 ? " each, together" : ""} of about ${Math.round(bytes / 1e6)} MB. It is downloaded once, when you press Run tests, and then stays in this browser. ${compilers.includes("compiler") ? "A C++ program takes some seconds to compile. " : ""}${settings.kind === "function" ? `In ${compiled} only whole programs can be tested, not a function.` : `Questions such as "Enter n:" count as output in ${compiled}, so Compare numbers only may help.`}`}</p>
      )}
      {mixed && !running && settings.kind === "program" && !settings.numbersOnly && (
        <p className="quiet">This class uses several languages, which can print the same number differently, such as 30 and 30.0. <b>Compare numbers only</b> helps if the words don't matter.</p>
      )}
      {failed && <p className="notice bad" role="alert">{failed}</p>}
      {running ? (
        <div className="run-bar running">
          <p role="status">{run.got > 0 && run.got < bytes ? `Getting the compiler for ${compiled}, once: ${Math.floor((run.got / bytes) * 20) * 5}%` : run.total ? `${run.done} of ${run.total} programs tested` : "Starting…"}</p>
          <progress max={run.total || 1} value={run.done} aria-hidden="true" />
          <p className="quiet">You can look at other pages meanwhile. Closing this tab stops the run.</p>
          <button type="button" onClick={() => void stopRun()}>Stop</button>
        </div>
      ) : (
        <div className="run-bar">
          <button type="button" className="main" disabled={why !== null} aria-describedby={why ? `${base}-why` : undefined}
                  onClick={() => void press()}><Play />Run tests</button>
          {why && <p className="quiet" id={`${base}-why`}>{why}</p>}
        </div>
      )}

      </div>
      <div className="panel">
      {results ? (
        <>
          {!sameSettings(results.settings, settings) && (
            <p className="notice">The tests have changed since this run. Run them again.</p>
          )}
          <TestResults id={id} results={results} result={result} languages={mixed ? languages : undefined} />
        </>
      ) : <Nothing icon={<Flask />}><p>Who passed what, and which pairs share a rare wrong answer, appears here after a run.</p></Nothing>}
      </div>
    </div>
  );
}
