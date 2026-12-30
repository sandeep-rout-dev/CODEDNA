/**
 * Looks for a few lines in public code. The window shows exactly what goes to GitHub, and only its button sends it.
 * It is a button and not a link, because some browsers load where a link leads before anybody presses it.
 */
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { SourceFile, Submission } from "../engine/types";
import { Close, GitHub } from "../ui/icons";
import { addressOf, type Line, linesOf, LONGEST, MOST, searchFor } from "./lines";

type Props = { student: Submission; everyone: Submission[]; starter: SourceFile[] };

export function FindOnGitHub(props: Props) {
  const [open, setOpen] = useState(false);
  const opener = useRef<HTMLButtonElement>(null);
  const close = () => {
    setOpen(false);
    opener.current?.focus(); // Safari doesn't remember it, because a click doesn't focus a button there
  };
  if (!props.student.files.length) return null;
  return (
    <div className="find-online">
      <button ref={opener} type="button" className="small" aria-label={`Find on GitHub: ${props.student.name}'s lines`} onClick={() => setOpen(true)}><GitHub />Find on GitHub</button>
      {open && createPortal(<Window {...props} onClose={close} />, document.body)}
    </div>
  );
}

function Window({ student, everyone, starter, onClose }: Props & { onClose(): void }) {
  const id = useId();
  const box = useRef<HTMLDialogElement>(null);
  const { suggested, all } = useMemo(() => linesOf(student, everyone, starter), [student, everyone, starter]);
  const [chosen, setChosen] = useState<Line[]>(() => suggested.filter((l) => !l.warning).slice(0, 2));
  useEffect(() => box.current!.showModal(), []);
  const search = searchFor(chosen.map((l) => l.text));
  const tooLong = search.length > LONGEST;
  const list = (lines: Line[]) => (
    <ul>
      {lines.map((l) => {
        const on = chosen.includes(l);
        return (
          <li key={`${l.path} ${l.at}`}>
            <label>
              <input type="checkbox" checked={on} disabled={!on && chosen.length >= MOST} onChange={() => setChosen(on ? chosen.filter((c) => c !== l) : [...chosen, l])} />
              <span><code>{l.text}</code><span className="quiet">{student.files.length > 1 ? `${l.path}, line ${l.at}` : `Line ${l.at}`}</span>{l.warning && <b className="warn">{l.warning}</b>}</span>
            </label>
          </li>
        );
      })}
    </ul>
  );
  const rest = all.filter((l) => !suggested.includes(l));
  return (
    <dialog className="find-window" ref={box} aria-labelledby={id} onClose={onClose} onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="inside">
        <h2 id={id}>Look for these lines in public code?</h2>
        {!all.length ? <p>There is no line here that is long enough to look for, apart from the starter code.</p> : (
          <>
            <p>{`Choose up to ${MOST}. GitHub looks for files that hold all of them, exactly as they are here.`}</p>
            {suggested.length ? list(suggested) : <p className="quiet">No line stands out as unusual. You can choose one yourself.</p>}
            {rest.length > 0 && <details><summary>{`Choose from the other lines (${rest.length})`}</summary><div className="others">{list(rest)}</div></details>}
            <section className="goes" aria-label="What is sent">
              <h3>This is sent to GitHub</h3>
              {chosen.length ? <pre>{search}</pre> : <p className="quiet">Nothing yet: no line is ticked.</p>}
              <p>GitHub sees these lines and that you searched for them. They also stay in this browser's history. CodeDNA's server gets nothing. Check that no name is in them.</p>
            </section>
            {tooLong && <p className="warn" role="alert">These lines are too long together. Take one away.</p>}
            <div className="actions">
              <button type="button" className="main" disabled={!chosen.length || tooLong}
                      onClick={() => { window.open(addressOf(search), "_blank", "noopener,noreferrer"); onClose(); }}><GitHub />Send and open GitHub</button>
              <button type="button" onClick={onClose}>Cancel</button>
            </div>
            <div className="reading">
              <p>You need to be logged in to GitHub. When you read the results:</p>
              <ul>
                <li><b>Nothing found doesn't mean original.</b> Changed names are not found, and GitHub doesn't search every project.</li>
                <li><b>Something found doesn't mean copied.</b> Both may come from one textbook, and common lines are in thousands of files.</li>
              </ul>
            </div>
          </>
        )}
        <button type="button" className="close" aria-label="Close" onClick={onClose}><Close /></button>
      </div>
    </dialog>
  );
}
