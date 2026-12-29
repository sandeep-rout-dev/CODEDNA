import { type DragEvent, useEffect, useRef, useState } from "react";
import { Papers } from "../components/Papers";
import { SavedClasses } from "../components/SavedClasses";
import { warmUp } from "../engine/pool";
import { droppedFiles } from "../intake/drop";
import { type Draft, groupFiles } from "../intake/group";
import { IntakeError, type Kind, readClass } from "../intake/read";
import { ToolPage } from "../ui/ToolPage";
import { TOOLS } from "../ui/tools";
import { Found } from "./Found";
import { useWork } from "./useWork";
import { languageList } from "../intake/languages";

const ICON = TOOLS.find((t) => t.id === "batch")!.icon;

/** A whole class at once: add it here, or open a saved one. The class page does the comparing. */
export function Batch() {
  const [title, setTitle] = useState("");
  const named = useRef(""); // the title taken from the files, which other files may replace
  const [drafts, setDrafts] = useState<Draft[] | null>(null);
  const [added, setAdded] = useState(0);
  const [kind, setKind] = useState<Kind>("code");
  const chosen = useRef<File[]>([]); // to read them again as the other kind
  const [over, setOver] = useState(false);
  const { busy, problem, run } = useWork();
  useEffect(() => void warmUp(), []);
  useEffect(() => { // a file let go beside the area must not open in place of this page
    const stay = (event: globalThis.DragEvent) => {
      if (event.defaultPrevented || event.target instanceof HTMLInputElement) return;
      event.preventDefault();
      event.dataTransfer!.dropEffect = "none";
    };
    window.addEventListener("dragover", stay);
    return () => window.removeEventListener("dragover", stay);
  }, []);

  async function add(files: File[], as?: Kind) {
    if (!files.length) return;
    const read = await readClass(files, { kind: as });
    const found = groupFiles(read.files, read.kind);
    if (!found.length) throw new IntakeError("No files were found here.");
    chosen.current = files;
    setKind(read.kind);
    setDrafts(found);
    setAdded((n) => n + 1);
    const [folder, inside] = (files[0].webkitRelativePath ?? "").split("/");
    const before = named.current;
    named.current = inside ? folder : files.length === 1 ? files[0].name.replace(/\.[^.]+$/, "") : "";
    setTitle((typed) => (typed && typed !== before ? typed : named.current));
  }
  const drop = (event: DragEvent) => {
    event.preventDefault();
    setOver(false);
    const files = droppedFiles(event.dataTransfer); // must start before the event ends
    void run(async () => add(await files));
  };
  const pick = (input: HTMLInputElement) => {
    const files = [...input.files!];
    input.value = ""; // so that choosing the same file again is noticed
    void run(() => add(files));
  };

  return (
    <ToolPage title="Batch Check" flush
      subtitle="A whole class at once: the most unusual pairs first, a heatmap of the class, and filters."
      left={(
        <div className="adding">
          <label className="field">Class name
            <input value={title} maxLength={120} placeholder="Empty: the name of the zip or folder" onChange={(e) => setTitle(e.target.value)} />
          </label>
          <div className={`drop tint-teal${over ? " over" : ""}`} aria-busy={busy} onDrop={drop} onDragLeave={() => setOver(false)}
               onDragOver={(e) => { e.preventDefault(); setOver(true); }}>
            <Papers>{busy ? <span className="spinner" /> : ICON}</Papers>
            {busy ? <p className="drop-title" role="status">Reading files…</p> : <h2 className="drop-title">Drop a zip, folder or files here</h2>}
            <p className="quiet"><span>One folder or file per student.</span> <span>Programs in {languageList("and")}.</span> <span>Or essays: Word, PDF or text.</span></p>
            {problem && <p className="notice bad" role="alert">{problem}</p>}
            <div className="actions">
              <label className={`button file${drafts ? "" : " main"}`}>Choose files
                <input type="file" multiple onChange={(e) => pick(e.target)} />
              </label>
              <label className="button file">Choose a folder
                <input type="file" ref={(el) => el?.setAttribute("webkitdirectory", "")} onChange={(e) => pick(e.target)} />
              </label>
            </div>
          </div>
        </div>
      )}
      right={<SavedClasses />}
      below={drafts && <Found key={kind} title={title} kind={kind} drafts={drafts} added={added} onChange={setDrafts}
                                onKind={(next) => void run(() => add(chosen.current, next))} />} />
  );
}
