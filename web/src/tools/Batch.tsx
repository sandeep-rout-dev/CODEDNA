import { type DragEvent, useEffect, useMemo, useState } from "react";
import { SavedClasses } from "../components/SavedClasses";
import { plural } from "../components/words";
import { warmUp } from "../engine/pool";
import type { SourceFile } from "../engine/types";
import { droppedFiles } from "../intake/drop";
import { type Draft, groupFiles, nameProblems } from "../intake/group";
import { isSource } from "../intake/languages";
import { decode, IntakeError, readUpload } from "../intake/read";
import { readTimes } from "../intake/times";
import { go } from "../route";
import { askToPersist, isUnsaved, listTemplates, putClass, type Template } from "../store/db";
import { ToolPage } from "../ui/ToolPage";

const LARGE = 316; // above this the engine may skip pairs; see MAX_FULL_PAIRS in batch.py

/** A whole class at once: add it here, or open a saved one. The class page does the comparing. */
export function Batch() {
  const [title, setTitle] = useState("");
  const [drafts, setDrafts] = useState<Draft[] | null>(null);
  const [starter, setStarter] = useState<SourceFile[]>([]);
  const [starterName, setStarterName] = useState(""); // of the template, if it came from one
  const [starterPick, setStarterPick] = useState(0); // a new number empties the file box
  const [csv, setCsv] = useState("");
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [over, setOver] = useState(false);
  const [templates, setTemplates] = useState<Template[]>([]);
  useEffect(() => {
    warmUp();
    listTemplates().then(setTemplates, () => {}); // storage problems are reported beside the saved classes
  }, []);

  const wrong = useMemo(() => nameProblems(drafts ?? []), [drafts]);
  const times = useMemo(() => readTimes(csv, (drafts ?? []).map((d) => d.name.trim())), [csv, drafts]);
  const ready = (drafts ?? []).filter((d) => !d.problem).length;

  async function attempt(work: () => Promise<void>) {
    setBusy(true);
    setProblem(null);
    try {
      await work();
    } catch (error) {
      const known = error instanceof IntakeError;
      if (!known) console.error(error);
      setProblem(known ? error.message : "Something went wrong with these files. Try again, or add them as a zip.");
    } finally {
      setBusy(false);
    }
  }

  async function add(files: File[]) {
    if (!files.length) return;
    const found = groupFiles(await readUpload(files));
    if (!found.length) throw new IntakeError("No files were found here.");
    setDrafts(found);
    const [folder, inside] = (files[0].webkitRelativePath ?? "").split("/");
    if (!title) setTitle(inside ? folder : files.length === 1 ? files[0].name.replace(/\.[^.]+$/, "") : "");
  }

  const addStarter = (files: File[]) => attempt(async () => {
    const found = (await readUpload(files, { starter: true })).filter((f) => isSource(f.path) && !f.problem);
    setStarterName("");
    setStarter(found.map(({ path, text }) => ({ path, text })));
    if (files.length && !found.length) throw new IntakeError("The starter code has no supported source files.");
  });

  const addTimes = (file: File | undefined) => attempt(async () => {
    setCsv(file ? decode(new Uint8Array(await file.arrayBuffer())) ?? "" : "");
  });

  const compare = () => attempt(async () => {
    const now = new Date().toISOString();
    const id = crypto.randomUUID();
    const submissions = drafts!.map((d) => {
      const name = d.name.trim();
      return { name, files: d.files, submittedAt: times.times[name] ?? null, ...(d.problem && { problem: d.problem }) };
    });
    await putClass({ id, title: title.trim() || "Untitled class", createdAt: now, submissions, starter,
                     result: null, comparedAt: null, changedAt: now, backedUpAt: null }).catch((error) => {
      if (!isUnsaved(id)) throw error; // otherwise the class page says that it is not saved
    });
    void askToPersist();
    go(`/class/${id}`); // the class page does the comparing
  });

  const edit = (at: number, change: (d: Draft) => Draft[]) =>
    setDrafts((all) => all!.flatMap((d, i) => (i === at ? change(d) : [d])));
  const drop = (event: DragEvent) => {
    event.preventDefault();
    setOver(false);
    const files = droppedFiles(event.dataTransfer); // must start before the event ends
    void attempt(async () => add(await files));
  };
  const pick = (input: HTMLInputElement) => {
    const files = [...input.files!];
    input.value = ""; // so that choosing the same file again is noticed
    void attempt(() => add(files));
  };

  return (
    <ToolPage title="Batch Check"
      subtitle="A whole class at once: the most unusual pairs first, a heatmap of the class, and filters."
      left={<>
      <label className="field">Class name
        <input value={title} maxLength={120} onChange={(e) => setTitle(e.target.value)} />
      </label>

      <div className={`drop${over ? " over" : ""}`} onDrop={drop} onDragLeave={() => setOver(false)}
           onDragOver={(e) => { e.preventDefault(); setOver(true); }}>
        <p><strong>Drop a zip, folder or files here</strong></p>
        <p className="quiet">One folder or file per student. C, C++, Java, JavaScript and Python.</p>
        <p className="actions">
          <label className="button file">Choose files
            <input type="file" multiple onChange={(e) => pick(e.target)} />
          </label>
          <label className="button file">Choose a folder
            <input type="file" ref={(el) => el?.setAttribute("webkitdirectory", "")} onChange={(e) => pick(e.target)} />
          </label>
        </p>
      </div>
      {busy && <p role="status">Reading files…</p>}
      {problem && <p className="notice bad" role="alert">{problem}</p>}

      </>}
      right={<SavedClasses />}
      below={drafts && (
        <div className="panel found">
          <div className="two">
            <div>
              <label className="field">Starter code (optional)
                <input key={starterPick} type="file" multiple onChange={(e) => addStarter([...e.target.files!])} />
              </label>
              {templates.length > 0 && (
                <label>Use a saved template{" "}
                  <select value="" onChange={(e) => {
                    const chosen = templates.find((t) => t.id === e.target.value);
                    if (!chosen) return;
                    setStarter(chosen.files);
                    setStarterName(chosen.name);
                    setStarterPick((n) => n + 1);
                  }}>
                    <option value="">Choose…</option>
                    {templates.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
                  </select>
                </label>
              )}
              <p className="quiet">
                {starter.length ? `${starterName && `${starterName}: `}${plural(starter.length, "file")} will be left out wherever students kept the code.`
                  : "Code you gave everyone. It is left out of the comparison."}
              </p>
              {starter.length > 0 && (
                <button type="button" onClick={() => { setStarter([]); setStarterName(""); setStarterPick((n) => n + 1); }}>Remove the starter code</button>
              )}
            </div>
            <div>
              <label className="field">Submission times (optional)
                <input type="file" accept=".csv,.txt" onChange={(e) => addTimes(e.target.files?.[0])} />
              </label>
              <p className="quiet">
                {csv ? `${Object.keys(times.times).length} of ${drafts.length} submissions have a time.`
                  : "A CSV file with a name and a time on each line, such as: asha, 2026-04-03 10:00"}
              </p>
              {times.problems.length > 0 && (
                <ul className="warn">
                  {times.problems.slice(0, 10).map((p) => <li key={p}>{p}</li>)}
                  {times.problems.length > 10 && <li>And {times.problems.length - 10} more.</li>}
                </ul>
              )}
            </div>
          </div>

          <h2>Found {plural(drafts.length, "submission")}</h2>
          <p className="quiet">Check that each row is one student. You can rename or remove rows.</p>
          <div className="scroll">
            <table>
              <thead>
                <tr>
                  <th scope="col">Name</th><th scope="col">Files</th><th scope="col">Languages</th>
                  <th scope="col"><span className="sr-text">Remove</span></th>
                </tr>
              </thead>
              <tbody>
                {drafts.map((d, i) => (
                  <tr key={i}>
                    <td>
                      <input aria-label={`Name of submission ${i + 1}`} value={d.name} aria-invalid={i in wrong}
                             onChange={(e) => edit(i, (x) => [{ ...x, name: e.target.value }])} />
                      {wrong[i] && <span className="warn">{wrong[i]}</span>}
                    </td>
                    <td>{d.files.length}</td>
                    <td>
                      {d.problem ? <span className="warn">{d.problem}</span> : d.languages.join(", ")}
                      {d.note && <span className="warn">{d.note}</span>}
                    </td>
                    <td><button type="button" aria-label={`Remove ${d.name}`} onClick={() => edit(i, () => [])}>Remove</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {ready > LARGE && <p className="notice">This is a large class. It will take longer, and weaker matches may be skipped.</p>}
          {ready < 2 && <p className="notice">Add at least two submissions with code.</p>}
          <button type="button" className="main" onClick={compare}
                  disabled={busy || ready < 2 || Object.keys(wrong).length > 0}>
            Compare {plural(ready, "submission")}
          </button>
        </div>
      )} />
  );
}
