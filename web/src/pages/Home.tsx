import { useEffect, useState } from "react";
import { day, plural } from "../components/words";
import { warmUp } from "../engine/pool";
import { go } from "../route";
import { type ClassInfo, isUnsaved, listClasses, markBackedUp, needsBackup, OtherTabError, putClass, putReview, putTests } from "../store/db";
import { fromFile, SaveFileError } from "../store/saveFile";

export function Home() {
  const [classes, setClasses] = useState<ClassInfo[]>([]);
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
    <>
      <section className="hero">
        <h1>See which programs in your class share the same structure</h1>
        <p className="lead">
          CodeDNA compares a class's programs by how they are built, even when they are written in different
          languages. It shows you what matches and how unusual that is, so you can decide what it means.
        </p>
        <p className="actions">
          <a className="button main" href="#/class/sample">Try a sample class</a>
          <a className="button" href="#/new">Check a class</a>
        </p>
        <p className="promise">
          <strong>Your students' code never leaves this computer.</strong> Nothing is uploaded: the comparison
          runs inside your browser.
        </p>
      </section>

      {problem && <p className="notice bad" role="alert">{problem}</p>}

      <section aria-labelledby="saved">
        <h2 id="saved">Saved classes</h2>
        {classes.length ? (
          <ul className="classes">
            {classes.map((c) => (
              <li key={c.id} className="card">
                <a href={`#/class/${c.id}`}>{c.title}</a>
                <span className="quiet">{plural(c.count, "submission")}, {day(c.createdAt)}</span>
                {c.unsaved ? <span className="warn">Not saved. It is lost when you close this tab.</span> : needsBackup(c, persisted) && (
                  <span className="warn">
                    {c.backedUpAt ? "Changed since your last backup." : "No backup yet, and this browser may clear it."}
                  </span>
                )}
              </li>
            ))}
          </ul>
        ) : <p className="quiet">Classes you check are kept here, in this browser only.</p>}
        <label className="button file">Open a .codedna file
          <input type="file" accept=".codedna" onChange={(e) => { open(e.target.files?.[0]); e.target.value = ""; }} />
        </label>
        <p className="quiet">Anyone who uses this browser can open saved classes.</p>
      </section>

      <section aria-labelledby="how">
        <h2 id="how">How it works</h2>
        <ol className="how">
          <li><strong>Add the class.</strong> A zip or folder with one folder or file per student, in C, C++, Java, JavaScript or Python.</li>
          <li><strong>Look at what stands out.</strong> Pairs are ranked by how far they rise above what is usual for that class.</li>
          <li><strong>Judge each pair yourself.</strong> Read both programs side by side with the reasons, mark them, and print a report.</li>
          <li><strong>Test Python programs, if you like.</strong> Run them on your own inputs in a sealed part of the browser, see who passed what, and see which pairs share a rare wrong answer.</li>
        </ol>
        <p>It can miss copies, especially on short tasks. The <a href="#/benchmarks">benchmarks</a> show how often.</p>
      </section>
    </>
  );
}
