/** The classes kept in this browser, and opening one from a backup file. */
import { useEffect, useState } from "react";
import { day, plural } from "./words";
import { warmUp } from "../engine/pool";
import { go } from "../route";
import { type ClassInfo, isUnsaved, listClasses, markBackedUp, needsBackup, OtherTabError, putClass, putReview, putTests } from "../store/db";
import { fromFile, SaveFileError } from "../store/saveFile";
import { Right } from "../ui/icons";

const SHOWN = 4; // the newest; the others come when asked for

export function SavedClasses() {
  const [classes, setClasses] = useState<ClassInfo[]>([]);
  const [all, setAll] = useState(false);
  const [persisted, setPersisted] = useState(true);
  const [problem, setProblem] = useState<string | null>(null);

  useEffect(() => {
    listClasses().then(setClasses, (error) => setProblem(error instanceof OtherTabError ? error.message
      : "Saved classes can't be read. Private windows may block saving."));
    navigator.storage?.persisted?.().then(setPersisted, () => {});
    const idle = window.requestIdleCallback ?? ((f: () => void) => window.setTimeout(f, 500));
    idle(() => warmUp());
  }, []);

  async function open(file: File | undefined) {
    if (!file) return;
    try {
      const { class: opened, reviews, tests } = fromFile(new Uint8Array(await file.arrayBuffer()));
      await putClass(opened).catch((error) => { if (!isUnsaved(opened.id)) throw error; });
      for (const [key, review] of Object.entries(reviews)) await putReview(opened.id, key, review);
      if (tests) await putTests(opened.id, tests);
      await markBackedUp(opened.id);
      go(`/class/${opened.id}`);
    } catch (error) {
      setProblem(error instanceof SaveFileError || error instanceof OtherTabError ? error.message : "This file could not be opened.");
    }
  }

  return (
    <section className="saved" aria-labelledby="saved">
      <h2 id="saved">Saved classes</h2>
      {problem && <p className="notice bad" role="alert">{problem}</p>}
      {classes.length ? (
        <ul className="classes">
          {(all ? classes : classes.slice(0, SHOWN)).map((c) => (
            <li key={c.id}>
              <a href={`#/class/${c.id}`}>{c.title}</a>
              <span className="quiet">{plural(c.count, "submission")}, {day(c.createdAt)}</span>
              {c.unsaved ? <span className="warn">Not saved. It is lost when you close this tab.</span> : needsBackup(c, persisted) && (
                <span className="warn">
                  {c.backedUpAt ? "Changed since your last backup." : "No backup yet, and this browser may clear it."}
                </span>
              )}
              <Right size={16} />
            </li>
          ))}
        </ul>
      ) : <p className="quiet">Classes you check are kept here, in this browser only.</p>}
      {classes.length > SHOWN && !all && <button type="button" className="text" onClick={() => setAll(true)}>Show all {classes.length} classes</button>}
      <label className="button file">Open a .codedna file
        <input type="file" accept=".codedna" onChange={(e) => { open(e.target.files?.[0]); e.target.value = ""; }} />
      </label>
      <p className="quiet">Anyone who uses this browser can open saved classes.</p>
      <div className="sample tint-violet">
        <div><a href="#/class/sample">Try a sample class</a><p>Seventeen invented students, ready to look at.</p></div>
        <span className="tool-icon"><Right size={20} /></span>
      </div>
    </section>
  );
}
