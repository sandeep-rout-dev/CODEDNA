import { useState } from "react";
import { go } from "../route";
import { deleteClass, getClass, getReviews, markBackedUp } from "../store/db";
import { toFile } from "../store/saveFile";
import { Confirm } from "./Confirm";

export async function saveToFile(id: string) {
  const saved = await getClass(id);
  if (!saved) return;
  const bytes = toFile(saved, await getReviews(id));
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([bytes as BlobPart], { type: "application/gzip" }));
  link.download = `${saved.title.replace(/[^\p{L}\p{M}\p{N} _-]+/gu, " ").trim() || "class"}.codedna`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
  await markBackedUp(id);
}

/** Back up or delete a saved class. */
export function ClassActions({ id, title }: { id: string; title: string }) {
  const [asking, setAsking] = useState(false);
  return (
    <div className="actions">
      <button type="button" onClick={() => saveToFile(id)}>Save to file</button>
      <button type="button" onClick={() => setAsking(true)}>Delete class</button>
      <p className="quiet">The file contains your students' code. Keep it somewhere private.</p>
      {asking && (
        <Confirm question={`Delete "${title}", with its code, marks and notes, from this browser? This can't be undone.`}
                 yes="Delete" no="Keep it" onNo={() => setAsking(false)}
                 onYes={() => deleteClass(id).then(() => go("/"))} />
      )}
    </div>
  );
}
