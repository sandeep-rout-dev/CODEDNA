/** What was found in the files: the names to check, two things that can be added, and the button that compares. */
import { type FocusEvent, type ReactNode, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import { day, plural } from "../components/words";
import { MAX_PAIRS, pairsWith } from "../engine/earlier";
import type { SourceFile } from "../engine/types";
import { type Draft, nameProblems } from "../intake/group";
import { isSource } from "../intake/languages";
import { DOCUMENTS, isDocument } from "../intake/documents";
import { decode, IntakeError, type Kind, readUpload } from "../intake/read";
import { readTimes } from "../intake/times";
import { go } from "../route";
import { useAccount } from "../account/account";
import { allTemplates } from "../account/templates";
import { addFromFile } from "../store/addFromFile";
import { askToPersist, type ClassInfo, isUnsaved, listClasses, OtherTabError, putClass, type Template } from "../store/db";
import { SaveFileError } from "../store/saveFile";
import { Check } from "../ui/icons";
import { useReducedMotion } from "../ui/motion";
import { useWork } from "./useWork";

const LARGE = 316; // above this the engine may skip pairs; see MAX_FULL_PAIRS in batch.py
const MANY = 10; // names worth skipping for somebody who moves with the Tab key

type Starter = { name: string; files: SourceFile[] };
type Sheet = { name: string; text: string };

export function Found({ title, kind, drafts, added, onChange, onKind }: {
  title: string; kind: Kind; onKind(kind: Kind): void; drafts: Draft[]; onChange(drafts: Draft[]): void;
  /** Goes up each time files are added. The page then moves to this panel. */
  added: number;
}) {
  const [starter, setStarter] = useState<Starter | null>(null);
  const [sheet, setSheet] = useState<Sheet | null>(null); // the submission times
  const [earlier, setEarlier] = useState<ClassInfo[]>([]);
  const saving = useWork();
  const id = useId();
  const panel = useRef<HTMLElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const extras = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();
  useLayoutEffect(() => { // at once: a name typed as soon as the list is there must not lose the focus on the way
    heading.current!.focus({ preventScroll: true });
    panel.current!.scrollIntoView?.({ behavior: reduced ? "auto" : "smooth", block: "start" });
  }, [added]);

  const wrong = useMemo(() => nameProblems(drafts), [drafts]);
  const times = useMemo(() => readTimes(sheet?.text ?? "", drafts.map((d) => d.name.trim())), [sheet, drafts]);
  const ready = drafts.filter((d) => !d.problem).length;
  const clashes = Object.keys(wrong);
  const old = earlier.reduce((sum, c) => sum + c.count, 0);
  const tooMany = earlier.length > 0 && pairsWith(ready, old) > MAX_PAIRS;
  const languages = useMemo(() => {
    const count = new Map<string, number>();
    for (const d of drafts) for (const l of d.languages) count.set(l, (count.get(l) ?? 0) + 1);
    return [...count].sort((x, y) => y[1] - x[1]);
  }, [drafts]);

  const compare = () => saving.run(async () => {
    const now = new Date().toISOString();
    const made = crypto.randomUUID();
    const submissions = drafts.map((d) => {
      const name = d.name.trim();
      return { name, files: d.files, submittedAt: times.times[name] ?? null, ...(d.problem && { problem: d.problem }), ...(d.ref && { ref: d.ref }) };
    });
    await putClass({ id: made, title: title.trim() || "Untitled class", createdAt: now, submissions, starter: starter?.files ?? [],
                     result: null, comparedAt: null, changedAt: now, backedUpAt: null,
                     ...(kind === "text" && { kind }), ...(earlier.length && { earlier: earlier.map((c) => c.id) }) }).catch((error) => {
      if (!isUnsaved(made)) throw error; // otherwise the class page says that it is not saved
    });
    void askToPersist();
    go(`/class/${made}`); // the class page does the comparing
  });

  /** Safari leaves what gets the focus half under the bar. In the others it is in place already, so nothing moves.
   *  Only for the keyboard: a page that moves between pressing and letting go of the mouse loses the click. */
  const keepClear = ({ target }: FocusEvent) => { if (target !== heading.current && target.matches(":focus-visible")) target.scrollIntoView?.({ block: "nearest" }); };
  const showFirst = () => {
    const input = document.getElementById(`${id}-${clashes[0]}`)!;
    input.scrollIntoView?.({ block: "center" });
    input.focus({ preventScroll: true });
  };

  return (
    <section className="workspace found" aria-labelledby={`${id}-title`} ref={panel} onFocus={keepClear}>
      <div className="panel">
        <div className="found-head">
          <h2 id={`${id}-title`} ref={heading} tabIndex={-1}>Found {plural(drafts.length, "submission")}</h2>
          <p className="quiet">Check that each row is one student. You can rename or remove rows.</p>
          <div className="modes" role="group" aria-label="What was handed in">
            <button type="button" aria-pressed={kind === "code"} onClick={() => kind === "code" || onKind("code")}>Programs</button>
            <button type="button" aria-pressed={kind === "text"} onClick={() => kind === "text" || onKind("text")}>Essays</button>
          </div>
          <ul className="tally" aria-label={kind === "text" ? "Kinds of file" : "Languages"}>
            {languages.map(([language, n]) => <li key={language}>{language} <b>{n.toLocaleString("en")}</b></li>)}
          </ul>
        </div>
        {drafts.length > MANY && <button type="button" className="skip-names" onClick={() => extras.current!.focus()}>Skip the names</button>}
        <Names id={id} kind={kind} drafts={drafts} wrong={wrong} onChange={onChange} />
      </div>
      <div className="panel">
        <div className="extras" ref={extras} tabIndex={-1}>
          <StarterCode kind={kind} starter={starter} onChange={setStarter} />
          <Times sheet={sheet} onChange={setSheet} problems={times.problems}
                 known={`${Object.keys(times.times).length} of ${drafts.length} submissions have a time.`} />
          <Earlier kind={kind} chosen={earlier} onChange={setEarlier} />
        </div>
      </div>
      <div className="actions">
        <button type="button" className="main" onClick={() => void compare()} aria-describedby={`${id}-why`}
                disabled={saving.busy || ready < 2 || clashes.length > 0 || tooMany}>Compare {plural(ready, "submission")}</button>
        <div className="quiet" id={`${id}-why`}>
          {clashes.length > 0 ? (
            <span>{`${plural(clashes.length, "name")} ${clashes.length === 1 ? "needs" : "need"} correcting first.`} <button type="button" className="link" onClick={showFirst}>Show the first one</button></span>
          ) : ready < 2 ? <span>Add at least two submissions with {kind === "text" ? "text" : "code"}.</span> : tooMany ? (
            <span className="warn">{`That makes ${pairsWith(ready, old).toLocaleString("en")} pairs, and the limit is ${MAX_PAIRS.toLocaleString("en")}. Choose fewer earlier classes.`}</span>
          ) : (
            <>
              {ready > LARGE && <span>This is a large class. It will take longer, and weaker matches may be skipped.</span>}
              {ready < drafts.length && <span>{`${plural(drafts.length - ready, "submission")} can't be compared. The results list ${drafts.length - ready === 1 ? "it" : "them"} as skipped.`}</span>}
              {ready <= LARGE && ready === drafts.length && <span className="calm">Nothing is uploaded: the comparison runs in this browser.</span>}
            </>
          )}
        </div>
        {saving.problem && <p className="notice bad" role="alert">{saving.problem}</p>}
      </div>
    </section>
  );
}

/** One row for each submission. On a phone each row becomes a block, and some browsers then forget that it is a table: hence the roles. */
function Names({ id, kind, drafts, wrong, onChange }: {
  id: string; kind: Kind; drafts: Draft[]; wrong: Record<number, string>; onChange(drafts: Draft[]): void;
}) {
  return (
    <table className="names" role="table">
      <thead role="rowgroup">
        <tr role="row">
          <th role="columnheader" scope="col">Name</th><th role="columnheader" scope="col">Files</th><th role="columnheader" scope="col">{kind === "text" ? "Kind" : "Languages"}</th>
          <th role="columnheader" scope="col"><span className="sr-text">Remove</span></th>
        </tr>
      </thead>
      <tbody role="rowgroup">
        {drafts.map((d, i) => (
          <tr key={i} role="row" className={wrong[i] && "clash"}>
            <td role="cell">
              <input id={`${id}-${i}`} aria-label={`Name of submission ${i + 1}`} value={d.name} aria-invalid={i in wrong}
                     aria-describedby={wrong[i] && `${id}-${i}-wrong`}
                     onChange={(e) => onChange(drafts.with(i, { ...d, name: e.target.value }))} />
              {wrong[i] && <span className="warn" id={`${id}-${i}-wrong`}>{wrong[i]}</span>}
            </td>
            <td role="cell">{d.files.length}<span className="unit"> {d.files.length === 1 ? "file" : "files"}</span></td>
            <td role="cell">
              {d.problem ? <span className="warn">{d.problem}</span> : d.languages.join(", ")}
              {d.note && <span className="warn">{d.note}</span>}
            </td>
            <td role="cell"><button type="button" className="text" aria-label={`Remove ${d.name}`} onClick={() => onChange(drafts.toSpliced(i, 1))}>Remove</button></td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function StarterCode({ kind, starter, onChange }: { kind: Kind; starter: Starter | null; onChange(starter: Starter | null): void }) {
  const [templates, setTemplates] = useState<Template[]>([]);
  const who = __ACCOUNTS__ ? useAccount().is : "out";
  useEffect(() => void allTemplates().then(({ rows }) => setTemplates(rows), () => {}), [who]); // storage problems are reported beside the saved classes
  const work = useWork();
  const essays = kind === "text";
  const add = (files: File[]) => files.length && void work.run(async () => {
    const found = (await readUpload(files, { starter: true, kind })).filter((f) => (essays ? isDocument : isSource)(f.path) && !f.problem);
    onChange(found.length ? { name: files.length === 1 ? files[0].name : "", files: found.map(({ path, text }) => ({ path, text })) } : null);
    if (!found.length) throw new IntakeError(essays ? "No text could be read in these files. Add Word, PDF or text files." : "The starter code has no supported source files.");
  });
  return (
    <Extra title={essays ? "Text everyone was given (optional)" : "Starter code (optional)"} button={essays ? "Add the question or text" : "Add starter files"} multiple
           accept={essays ? DOCUMENTS : undefined} onPick={add} {...work}
           hint={essays ? "The question, or a text to read. What students repeat of it is left out." : "Code you gave everyone. It is left out of the comparison."}
           chosen={starter && `${starter.name && `${starter.name}: `}${plural(starter.files.length, "file")} will be left out wherever students kept ${essays ? "its words" : "the code"}.`}
           remove={essays ? "Remove the text" : "Remove the starter code"} onRemove={() => onChange(null)}>
      {!essays && templates.length > 0 && (
        <label className="from-template">Use a saved template{" "}
          <select value="" onChange={(e) => {
            const template = templates.find((t) => t.id === e.target.value);
            if (template) onChange(template);
          }}>
            <option value="">Choose…</option>
            {templates.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
          </select>
        </label>
      )}
    </Extra>
  );
}

function Times({ sheet, problems, known, onChange }: {
  sheet: Sheet | null; problems: string[]; known: string; onChange(sheet: Sheet | null): void;
}) {
  const work = useWork();
  const add = ([file]: File[]) => file && void work.run(async () => {
    const text = decode(new Uint8Array(await file.arrayBuffer()));
    if (text === null) throw new IntakeError(`${file.name} is not text. Save the sheet as a CSV file, then add that.`);
    onChange({ name: file.name, text });
  });
  return (
    <Extra title="Submission times (optional)" button="Add a CSV file" accept=".csv,.txt" onPick={add} {...work}
           hint="A CSV file with a name and a time on each line, such as: asha, 2026-04-03 10:00"
           chosen={sheet && known} doubt={problems.length > 0} remove="Remove the times" onRemove={() => onChange(null)}>
      {sheet && problems.length > 0 && (
        <ul className="warn">
          {problems.slice(0, 10).map((p) => <li key={p}>{p}</li>)}
          {problems.length > 10 && <li>And {problems.length - 10} more.</li>}
        </ul>
      )}
    </Extra>
  );
}

/** Classes saved in this browser that this one is compared with as well. */
function Earlier({ kind, chosen, onChange }: { kind: Kind; chosen: ClassInfo[]; onChange(classes: ClassInfo[]): void }) {
  const [every, setClasses] = useState<ClassInfo[]>([]);
  const classes = every.filter((c) => (c.kind ?? "code") === kind); // essays can't be compared with programs
  useEffect(() => void listClasses().then(setClasses, () => {}), []); // storage problems are reported beside the saved classes
  const work = useWork();
  const add = ([file]: File[]) => file && void work.run(async () => {
    const id = await addFromFile(file).catch((error) => {
      throw new IntakeError(error instanceof SaveFileError || error instanceof OtherTabError ? error.message : "This file could not be opened.");
    });
    const all = await listClasses();
    setClasses(all);
    if ((all.find((c) => c.id === id)?.kind ?? "code") !== kind)
      throw new IntakeError(kind === "text" ? "This file is a class of programs. Essays can be compared with essays only." : "This file is a class of essays. Programs can be compared with programs only.");
    onChange([...chosen, ...all.filter((c) => c.id === id)]);
  });
  return (
    <Extra title="Earlier classes (optional)" button="Add a .codedna file" accept=".codedna" onPick={add} {...work}
           hint={classes.length ? "Compare this class with one from before. Matches get a list of their own." : "Compare with a class from before. Classes you check are kept in this browser; a saved file works too."}
           chosen={null} remove="" onRemove={() => {}}>
      {classes.length > 0 && (
        <ul className="earlier" aria-label="Earlier classes">
          {classes.map((c) => (
            <li key={c.id}>
              <label>
                <input type="checkbox" checked={chosen.some((x) => x.id === c.id)}
                       onChange={(e) => onChange(e.target.checked ? [...chosen, c] : chosen.filter((x) => x.id !== c.id))} />
                <span>{c.title} <small>{plural(c.count, "submission")}, {day(c.createdAt)}</small></span>
              </label>
            </li>
          ))}
        </ul>
      )}
    </Extra>
  );
}

/** Something that may be added to the class: what it is for, or what was chosen, and the button that asks for the files. */
function Extra({ title, button, hint, chosen, doubt, remove, multiple, accept, busy, problem, onPick, onRemove, children }: {
  title: string; button: string; hint: string; chosen: string | null; doubt?: boolean; remove: string; multiple?: boolean; accept?: string;
  busy: boolean; problem: string | null; onPick(files: File[]): void; onRemove(): void; children?: ReactNode;
}) {
  const id = useId();
  return (
    <div className="extra">
      <h3 id={id}>{title}</h3>
      {chosen ? (
        <div className="chosen">
          {!doubt && <Check size={17} />}
          <div><p>{chosen}</p><button type="button" className="link" onClick={onRemove}>{remove}</button></div>
        </div>
      ) : <p className="quiet">{hint}</p>}
      <div className="actions">
        <label className="button file"><span id={`${id}-button`}>{busy ? "Reading files…" : button}</span>
          <input type="file" multiple={multiple} accept={accept} aria-labelledby={`${id} ${id}-button`}
                 onChange={(e) => { onPick([...e.target.files!]); e.target.value = ""; }} />
        </label>
      </div>
      {problem && <p className="notice bad" role="alert">{problem}</p>}
      {children}
    </div>
  );
}
