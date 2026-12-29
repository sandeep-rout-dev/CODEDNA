import { useState } from "react";
import type { ClassResult } from "../engine/types";
import { toCsv } from "../store/csv";
import type { Reviews } from "../store/useClass";
import { Save } from "../ui/classIcons";
import { fileName, saveAs } from "./saveAs";

/** All pairs of a class as a file for Excel or Google Sheets. */
export function Export({ title, result, reviews }: { title: string; result: ClassResult; reviews: Reviews }) {
  const [withNotes, setWithNotes] = useState(false);
  const [failed, setFailed] = useState(false);
  const noted = Object.values(reviews).some((r) => r.note);
  const make = () => {
    try {
      saveAs(new TextEncoder().encode(toCsv(result, reviews, withNotes && noted)), `${fileName(title)}.csv`, "text/csv;charset=utf-8");
      setFailed(false);
    } catch (error) {
      console.error(error);
      setFailed(true);
    }
  };
  return (
    <div className="export">
      <button type="button" onClick={make}><Save />Export to spreadsheet</button>
      {noted && <label><input type="checkbox" checked={withNotes} onChange={(e) => setWithNotes(e.target.checked)} /> Include my notes</label>}
      <p className="quiet">Every pair, with its score and your mark. The file holds your students' names.</p>
      {failed && <p className="notice bad" role="alert">The spreadsheet could not be made.</p>}
    </div>
  );
}
