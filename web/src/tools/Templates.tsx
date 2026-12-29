/** Starter code the teacher gave the class, kept for reuse and left out of every comparison. */
import { useEffect, useId, useRef, useState } from "react";
import { Confirm } from "../components/Confirm";
import { Papers } from "../components/Papers";
import { day, plural } from "../components/words";
import { starterLines } from "../engine/analyse";
import { isSource, languageList } from "../intake/languages";
import { IntakeError, readUpload } from "../intake/read";
import { dropTemplate, keepTemplate, useAccount } from "../account/account";
import { allTemplates, remove, rename, type Row } from "../account/templates";
import { putTemplate, type Template } from "../store/db";
import { CodeEditor, type Mark } from "../ui/CodeEditor";
import { detectLanguage, fileName, type Language } from "../ui/detect";
import { LanguageMenu } from "../ui/LanguageMenu";
import { State, ToolHead } from "../ui/ToolPage";
import { TOOLS } from "../ui/tools";

const ICON = TOOLS.find((t) => t.id === "templates")!.icon;
const say = (error: unknown, otherwise: string) => (error instanceof Error && error.message ? error.message : otherwise);

/** Single lines joined into ranges: 1, 2, 5 is 1–2 and 5. */
const ranges = (lines: number[]) => lines.reduce<[number, number][]>((all, n) => {
  const last = all.at(-1);
  if (last && last[1] === n - 1) last[1] = n;
  else all.push([n, n]);
  return all;
}, []);

export function Templates() {
  const [templates, setTemplates] = useState<Row[] | null>(null);
  const [away, setAway] = useState<string | null>(null); // why the account's templates are missing
  const signedIn = (__ACCOUNTS__ ? useAccount().is : "out") === "in";
  const [problem, setProblem] = useState<string | null>(null);
  const [asking, setAsking] = useState<string | null>(null); // the one that may be deleted
  const [chosen, setChosen] = useState<string | null>(null);
  const load = () => allTemplates().then(({ rows, problem: missing }) => { setTemplates(rows); setAway(missing); }, (e) => { setTemplates([]); setProblem(say(e, "Templates can't be read.")); });
  useEffect(() => void load(), [signedIn]);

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
    if (!found.length) throw new IntakeError(`No supported source files were found. Templates can be ${languageList("or")}.`);
    const id = crypto.randomUUID();
    await putTemplate({ id, name: files[0].name.replace(/\.[^.]+$/, ""),
                        files: found.map(({ path, text }) => ({ path, text })), createdAt: new Date().toISOString() });
    setChosen(id);
  }, "These files could not be added.");
  const template = templates?.find((t) => t.id === chosen) ?? templates?.[0];

  return (
    <>
      <ToolHead title="Templates" subtitle="Starter code you gave the class is left out of comparisons, so it never makes two students look alike." />
      <div className="workspace side-left">
        <section aria-label="Input" className="panel flush">
          <div className="part-head">
            <h2>Your starter code</h2>
            <label className={`button file${templates?.length === 0 ? " main" : ""}`}>Add starter files
              <input type="file" multiple aria-label="Add starter files" onChange={(e) => { void add([...e.target.files!]); e.target.value = ""; }} />
            </label>
          </div>
          {(problem ?? away) && <State kind="error">{problem ?? away}</State>}
          {templates?.length === 0 && <State kind="empty">No templates yet. They are kept in this browser, and Batch Check offers them.{signedIn && " You can also keep one in your account."}</State>}
          <ul className="templates">
            {templates?.map((t, i) => (
              <li key={t.id} className={templates.length > 1 && t === template ? "on" : undefined} onFocus={() => setChosen(t.id)}>
                <Name number={i + 1} template={t}
                      onRename={(name) => void attempt(() => rename(t, name), "The name could not be saved.")} />
                <span className="quiet">{plural(t.files.length, "file")}, {day(t.createdAt)}{t.kept && (t.here ? ", also in your account" : ", from your account")}</span>
                {signedIn && t.here && (
                  <button type="button" className="text keep" aria-label={`${t.kept ? "Remove from my account" : "Keep in my account"}: ${t.name}`}
                          onClick={() => void attempt(() => (t.kept ? dropTemplate(t.id) : keepTemplate(t)), "Your account could not be changed.")}>
                    {t.kept ? "Remove from my account" : "Keep in my account"}
                  </button>
                )}
                <button type="button" className="text" aria-label={`Delete ${t.name}`} onClick={() => setAsking(t.id)}>Delete</button>
                {asking === t.id && (
                  <Confirm question={`Delete the template "${t.name}"${t.kept ? (t.here ? ", here and in your account" : " from your account, the only place it is kept") : ""}? Classes already compared with it don't change.`} yes="Delete" no="Keep it"
                           onNo={() => setAsking(null)}
                           onYes={() => { setAsking(null); void attempt(() => remove(t), "The template could not be deleted."); }} />
                )}
              </li>
            ))}
          </ul>
        </section>
        <section aria-label="Result" className="panel flush">
          {template ? <Preview template={template} templates={templates!} onChoose={setChosen} /> : (
            <div className="empty-side tint-coral">
              <Papers>{ICON}</Papers>
              <p>Add starter files, then see here which lines they remove from a student's program.</p>
            </div>
          )}
        </section>
      </div>
    </>
  );
}

/** A template's name, saved shortly after the typing stops. */
function Name({ number, template, onRename }: { number: number; template: Template; onRename(name: string): void }) {
  const [name, setName] = useState(template.name);
  const timer = useRef(0);
  const save = (text: string) => {
    clearTimeout(timer.current);
    timer.current = 0;
    if (text.trim() && text.trim() !== template.name) onRename(text.trim());
  };
  useEffect(() => () => clearTimeout(timer.current), []);
  return (
    <input aria-label={`Name of template ${number}`} value={name} maxLength={80}
           onChange={(e) => { const text = e.target.value; setName(text); clearTimeout(timer.current); timer.current = window.setTimeout(save, 400, text); }}
           onBlur={() => (name.trim() ? timer.current && save(name) : setName(template.name))} />
  );
}

function Preview({ template, templates, onChoose }: { template: Template; templates: Template[]; onChoose(id: string): void }) {
  const [text, setText] = useState("");
  const [language, setLanguage] = useState<Language>("python");
  const [picked, setPicked] = useState(false);
  const [found, setFound] = useState<{ removed: number[]; code: number } | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const why = useId();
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
  const blocked = !text.trim();
  return (
    <>
      <div className="part-head">
        <h2>See what a template removes</h2>
        <label>Template{" "}
          <select className="lang" value={template.id} onChange={(e) => onChoose(e.target.value)}>
            {templates.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
          </select>
        </label>
      </div>
      <div className="side-head">
        <b>One student's program</b>
        <LanguageMenu label="Language of the program" value={language} onChange={(l) => { setPicked(true); setLanguage(l); }} />
      </div>
      <CodeEditor label="One student's program" language={language} value={text} marks={marks} minLines={14}
                  onChange={(t) => { setText(t); if (!picked) setLanguage(detectLanguage(t) ?? language); }} />
      <div className="actions">
        <button type="button" className="main" disabled={blocked || busy} onClick={() => void show()} aria-describedby={blocked ? why : undefined}>Show what it removes</button>
        {busy ? <State kind="loading">Reading the program…</State>
          : problem ? <State kind="error">{problem}</State>
            : found ? (
              <p className={`template-says${marks.length ? " r1" : ""}`} role="status">
                {found.removed.length ? `${found.removed.length} of ${plural(found.code, "line")} of code come from the template and are left out.`
                  : "Nothing in this program comes from the template."}
              </p>
            ) : (
              <p className="quiet" id={why}>
                {blocked && "Paste one student's program first. "}Large pieces are recognised even when a student renamed things or translated them.
              </p>
            )}
      </div>
    </>
  );
}
