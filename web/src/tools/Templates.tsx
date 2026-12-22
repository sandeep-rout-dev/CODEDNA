/** Starter code the teacher gave the class, kept for reuse and left out of every comparison. */
import { useEffect, useRef, useState } from "react";
import { Confirm } from "../components/Confirm";
import { plural } from "../components/words";
import { starterLines } from "../engine/analyse";
import { isSource } from "../intake/languages";
import { IntakeError, readUpload } from "../intake/read";
import { deleteTemplate, listTemplates, putTemplate, type Template } from "../store/db";
import { CodeEditor, type Mark } from "../ui/CodeEditor";
import { detectLanguage, fileName, type Language } from "../ui/detect";
import { LanguageMenu } from "../ui/LanguageMenu";
import { State, ToolPage } from "../ui/ToolPage";

const say = (error: unknown, otherwise: string) => (error instanceof Error && error.message ? error.message : otherwise);

/** Single lines joined into ranges: 1, 2, 5 is 1–2 and 5. */
const ranges = (lines: number[]) => lines.reduce<[number, number][]>((all, n) => {
  const last = all.at(-1);
  if (last && last[1] === n - 1) last[1] = n;
  else all.push([n, n]);
  return all;
}, []);

export function Templates() {
  const [templates, setTemplates] = useState<Template[] | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [asking, setAsking] = useState<Template | null>(null);
  const [chosen, setChosen] = useState<string | null>(null);
  const load = () => listTemplates().then(setTemplates, (e) => { setTemplates([]); setProblem(say(e, "Templates can't be read.")); });
  useEffect(() => void load(), []);

  const attempt = async (work: () => Promise<unknown>, otherwise: string) => {
    setProblem(null);
    try {
      await work();
      await load();
    } catch (error) {
      setProblem(say(error, otherwise));
    }
  };
  const add = (files: File[]) => files.length && attempt(async () => {
    const found = (await readUpload(files, { starter: true })).filter((f) => isSource(f.path) && !f.problem);
    if (!found.length) throw new IntakeError("No supported source files were found. Templates can be C, C++, Java, JavaScript or Python.");
    await putTemplate({ id: crypto.randomUUID(), name: files[0].name.replace(/\.[^.]+$/, ""),
                        files: found.map(({ path, text }) => ({ path, text })), createdAt: new Date().toISOString() });
  }, "These files could not be added.");
  const template = templates?.find((t) => t.id === chosen) ?? templates?.[0];

  return (
    <ToolPage title="Templates" wideLeft={false}
      subtitle="Starter code you gave the class is left out of comparisons, so it never makes two students look alike."
      left={<>
        <h2>Your starter code</h2>
        <label className="button file">Add starter files
          <input type="file" multiple aria-label="Add starter files" onChange={(e) => { void add([...e.target.files!]); e.target.value = ""; }} />
        </label>
        {problem && <State kind="error">{problem}</State>}
        {templates?.length === 0 && <State kind="empty">No templates yet. They are kept in this browser, and Batch Check offers them.</State>}
        <ul className="templates">
          {templates?.map((t, i) => (
            <Row key={t.id} number={i + 1} template={t} onDelete={() => setAsking(t)}
                 onRename={(name) => void attempt(() => putTemplate({ ...t, name }), "The name could not be saved.")} />
          ))}
        </ul>
        {asking && (
          <Confirm question={`Delete the template "${asking.name}"? Classes already compared with it don't change.`} yes="Delete" no="Keep it"
                   onNo={() => setAsking(null)}
                   onYes={() => { const { id } = asking; setAsking(null); void attempt(() => deleteTemplate(id), "The template could not be deleted."); }} />
        )}
      </>}
      right={template ? <Preview template={template} templates={templates!} onChoose={setChosen} />
        : <State kind="empty">Add starter files, then see here which lines they remove from a student's program.</State>} />
  );
}

function Row({ number, template, onRename, onDelete }: {
  number: number; template: Template; onRename(name: string): void; onDelete(): void;
}) {
  const [name, setName] = useState(template.name);
  const timer = useRef(0);
  const save = (text: string) => {
    clearTimeout(timer.current);
    timer.current = 0;
    if (text.trim() && text.trim() !== template.name) onRename(text.trim());
  };
  useEffect(() => () => clearTimeout(timer.current), []);
  return (
    <li>
      <input aria-label={`Name of template ${number}`} value={name} maxLength={80}
             onChange={(e) => { const text = e.target.value; setName(text); clearTimeout(timer.current); timer.current = window.setTimeout(save, 400, text); }}
             onBlur={() => (name.trim() ? timer.current && save(name) : setName(template.name))} />
      <span className="quiet">{plural(template.files.length, "file")}</span>
      <button type="button" aria-label={`Delete ${template.name}`} onClick={onDelete}>Delete</button>
    </li>
  );
}

function Preview({ template, templates, onChoose }: { template: Template; templates: Template[]; onChoose(id: string): void }) {
  const [text, setText] = useState("");
  const [language, setLanguage] = useState<Language>("python");
  const [picked, setPicked] = useState(false);
  const [found, setFound] = useState<{ removed: number[]; code: number } | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const asked = useRef(0);
  useEffect(() => { asked.current++; setFound(null); setProblem(null); setBusy(false); }, [text, language, template]);

  const show = async () => {
    const mine = ++asked.current;
    setBusy(true);
    setProblem(null);
    try {
      const answer = await starterLines({ path: fileName("program", language), text }, template.files);
      if (mine !== asked.current) return;
      if ("problem" in answer) setProblem(answer.problem);
      else setFound(answer);
    } catch (error) {
      if (mine === asked.current) setProblem(say(error, "The preview could not be made."));
    } finally {
      if (mine === asked.current) setBusy(false);
    }
  };
  const marks: Mark[] = found?.removed.length ? [{ id: 1, lines: ranges(found.removed), tint: 1 }] : [];
  return (
    <>
      <h2>See what a template removes</h2>
      <div className="side-head">
        <label>Template{" "}
          <select value={template.id} onChange={(e) => onChoose(e.target.value)}>
            {templates.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
          </select>
        </label>
        <LanguageMenu label="Language of the program" value={language} onChange={(l) => { setPicked(true); setLanguage(l); }} />
      </div>
      <CodeEditor label="One student's program" language={language} value={text} marks={marks}
                  onChange={(t) => { setText(t); if (!picked) setLanguage(detectLanguage(t) ?? language); }} />
      <div className="actions"><button type="button" className="main" disabled={!text.trim() || busy} onClick={() => void show()}>Show what it removes</button></div>
      {busy && <State kind="loading">Reading the program…</State>}
      {problem && <State kind="error">{problem}</State>}
      {found && (
        <p role="status">
          {found.removed.length ? `${found.removed.length} of ${plural(found.code, "line")} of code come from the template and are left out.`
            : "Nothing in this program comes from the template."}
        </p>
      )}
      <p className="quiet">Large pieces are recognised even when a student renamed things or translated them.</p>
    </>
  );
}
