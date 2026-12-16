import { useId } from "react";

/** Asks before something that can't be undone. The safe choice has the focus. */
export function Confirm({ question, yes, no, onYes, onNo }: {
  question: string; yes: string; no: string; onYes(): void; onNo(): void;
}) {
  const id = useId();
  return (
    <div className="confirm" role="alertdialog" aria-labelledby={id}
         onKeyDown={(e) => e.key === "Escape" && onNo()}>
      <p id={id}>{question}</p>
      <button type="button" autoFocus onClick={onNo}>{no}</button>
      <button type="button" className="danger" onClick={onYes}>{yes}</button>
    </div>
  );
}
