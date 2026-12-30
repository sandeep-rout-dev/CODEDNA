/** Writing Check: spelling, grammar and readability of an English text, all on this computer. */
import { useMemo, useRef, useState } from "react";
import { plural } from "../components/words";
import { DOCUMENTS, readDocument } from "../intake/documents";
import { IntakeError } from "../intake/read";
import { useWork } from "../tools/useWork";
import { Check, Upload } from "../ui/icons";
import { State, ToolPage } from "../ui/ToolPage";
import { ClearerWording } from "./ClearerWording";
import { ProseEditor, type Writer } from "./ProseEditor";
import { measure } from "./readable";
import { type English, ENGLISHES, type Issue, MAX_WORDS } from "./types";
import { useChecker } from "./useChecker";
import { keepWords, ownWords } from "./words";

const EXAMPLE = `Last summer me and my cousin visited Konark. The temple have huge stone wheels, and each one is more taller than a person. We was there at sunrise, wich is the best time.

A guide told us that the wheels can be used as a clock. He did not went into much detail, but he recieved many questions. I definately want to go their again.`;
const SHOWN = 100;
const NOTHING: Issue[] = [];
const same = (i: Issue) => `${i.kind} ${i.problem} ${i.message}`;

export function WritingCheck() {
  const [text, setText] = useState("");
  const [english, setEnglish] = useState<English>("indian");
  const [own, setOwn] = useState(ownWords);
  const [ignored, setIgnored] = useState<Set<string>>(new Set());
  const [active, setActive] = useState<number | null>(null);
  const [said, setSaid] = useState(""); // for screen readers: what a press did
  const writer = useRef<Writer>(null);
  const reading = useWork();
  const measures = useMemo(() => measure(text), [text]);
  const tooLong = measures.words > MAX_WORDS;
  const { checked, loaded, failed, retry } = useChecker(tooLong ? "" : text, english, own);

  const fresh = checked !== null && checked.text === text; // its places are those of the text that is shown
  const found = useMemo(() => (fresh && checked.english ? checked.issues.filter((i) => !ignored.has(same(i))) : NOTHING), [checked, fresh, ignored]);
  const issues = useMemo(() => found.filter((i) => !i.name), [found]);
  const names = useMemo(() => [...new Set(found.filter((i) => i.name).map((i) => i.problem))], [found]);

  const change = (issue: Issue, words: string) => {
    if (!fresh) return; // the text has moved on
    let { from } = issue;
    if (!words && !/\s$/.test(issue.problem) && /\s/.test(text[from - 1] ?? "") && /^$|[\s.,;:!?]/.test(text[issue.to] ?? "")) from--; // not two spaces where a word was
    writer.current!.change(from, issue.to, words);
    setActive(null);
    setSaid(words ? `Changed ${issue.problem} to ${words}.` : `Took out ${issue.problem}.`);
  };
  const add = ([file]: File[]) => file && void reading.run(async () => {
    const read = await readDocument(file.name, new Uint8Array(await file.arrayBuffer()));
    if ("problem" in read) throw new IntakeError(`${file.name} ${read.problem}.`);
    setText(read.text);
  });
  const pick = (from: number) => {
    setActive(from);
    document.getElementById(`issue-${from}`)?.scrollIntoView?.({ block: "nearest" });
  };

  const left = (
    <>
      <ProseEditor value={text} onChange={setText} issues={issues} active={active} onPick={pick} writer={writer} />
      <div className="actions">
        <label className="button file"><Upload size={17} />{reading.busy ? "Reading the file…" : "Upload a file"}
          <input type="file" aria-label="Upload a file" accept={DOCUMENTS} onChange={(e) => { add([...e.target.files!]); e.target.value = ""; }} />
        </label>
        <button type="button" className="text" onClick={() => setText(EXAMPLE)}>Use an example</button>
        <label className="english">English{" "}
          <select value={english} onChange={(e) => setEnglish(e.target.value as English)}>
            {Object.entries(ENGLISHES).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
          </select>
        </label>
        {__WORDING__ && <ClearerWording text={text} english={english} selected={() => writer.current!.selected()}
                                        onUse={(from, to, words) => { writer.current!.change(from, to, words); setActive(null); }} />}
        {reading.problem && <p className="notice bad" role="alert">{reading.problem}</p>}
      </div>
    </>
  );

  const right = (
    <div className="result writing">
      <p className="result-head">{measures.words ? <span className="level">{plural(measures.words, "word")}</span> : "Your text"}</p>
      {measures.words > 0 && (
        <p className="facts-line">{`${plural(measures.sentences, "sentence")} · ${measures.minutes} min to read${measures.level && checked?.english !== false ? ` · ${measures.level} to read` : ""}`}</p>
      )}
      {measures.long > 0 && checked?.english !== false && <p className="quiet">{`${plural(measures.long, "sentence")} ${measures.long === 1 ? "has" : "have"} more than 30 words. Shorter ones are easier to follow.`}</p>}
      {failed ? (
        <State kind="error"><p>The checker could not be loaded. Check your connection.</p><button type="button" onClick={retry}>Try again</button></State>
      ) : !checked ? (
        <div className="state loading" role="status">
          <span className="spinner" aria-hidden="true" />
          <div>Getting the checker, about 8 MB, once.<progress aria-label="Getting the checker" value={loaded} max={1} /></div>
        </div>
      ) : tooLong ? <p className="notice">{`Texts of up to ${MAX_WORDS.toLocaleString("en")} words can be checked. Try one chapter at a time.`}</p>
        : !measures.words ? <p className="quiet">What the checker finds appears here. Checking doesn't upload or keep your text: it is gone when you leave this page.</p>
          : !checked.english ? <p className="notice">This doesn't look like English. The checker knows English only. To compare texts in other languages, use <a href="#/tools/text">Text Similarity</a>.</p>
            : (
              <>
                <p className="found-count" role="status">{!fresh ? "Checking…" : issues.length ? `${plural(issues.length, "thing")} to look at` : <><Check size={17} />Nothing found. That doesn't mean there is no mistake.</>}</p>
                {issues.length > 0 && (
                  <ul className="issues" aria-label="Found in your text">
                    {issues.slice(0, SHOWN).map((issue) => (
                      <li key={`${issue.from} ${same(issue)}`} id={`issue-${issue.from}`} className={issue.from === active ? "on" : undefined}>
                        <button type="button" className="link where" onClick={() => { pick(issue.from); writer.current!.show(issue.from, issue.to); }}
                                aria-label={`${issue.kind} ${issue.problem}: show it in the text`}><b>{issue.kind}</b> <s>{issue.problem}</s></button>
                        <p>{issue.message}</p>
                        <div className="actions">
                          {issue.instead.map((words) => (
                            <button key={words} type="button" className="small" onClick={() => change(issue, words)}
                                    aria-label={words ? `Change ${issue.problem} to ${words}` : `Take it out: ${issue.problem}`}>{words.trim() || "Take it out"}</button>
                          ))}
                          {issue.kind === "Spelling" && <button type="button" className="small text" onClick={() => { setOwn(keepWords([...own, issue.problem])); setSaid(`Added ${issue.problem} to your words.`); }}
                                                                aria-label={`Add word: ${issue.problem}`}>Add word</button>}
                          <button type="button" className="small text" onClick={() => { setIgnored(new Set(ignored).add(same(issue))); setSaid(`Ignored ${issue.problem}.`); }} aria-label={`Ignore ${issue.problem}`}>Ignore</button>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
                {issues.length > SHOWN && <p className="quiet">{`And ${issues.length - SHOWN} more. They appear as you go on.`}</p>}
                {names.length > 0 && (
                  <section className="names-found" aria-labelledby="names-found">
                    <h2 id="names-found">Names?</h2>
                    <p>{names.join(", ")}</p>
                    <p className="quiet">These words are not in the dictionary and look like names, so check them yourself.</p>
                    <button type="button" className="small" onClick={() => { setOwn(keepWords([...own, ...names])); setSaid(`Added ${plural(names.length, "word")}.`); }}>{names.length === 1 ? "Add it to my words" : "Add all to my words"}</button>
                  </section>
                )}
              </>
            )}
      {own.length > 0 && (
        <details className="own-words">
          <summary>{`Your words (${own.length})`}</summary>
          <ul>{own.map((w) => <li key={w}>{w} <button type="button" className="link" aria-label={`Remove ${w}`} onClick={() => setOwn(keepWords(own.filter((x) => x !== w)))}>Remove</button></li>)}</ul>
          <p className="quiet">Kept in this browser only.</p>
        </details>
      )}
      <p className="sr-text" role="status">{said}</p>
      <p className="quiet">The checker misses mistakes and can be wrong. Nothing changes until you press a button, and Ctrl+Z takes it back.</p>
    </div>
  );

  return <ToolPage title="Writing Check" subtitle="Spelling, grammar and how easy your English is to read. Checking happens on this computer." left={left} right={right} flush />;
}
