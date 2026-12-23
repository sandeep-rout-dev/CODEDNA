import { useState } from "react";
import { go } from "../route";
import { deleteClass, getClass, getReviews, getTests, markBackedUp } from "../store/db";
import { toFile } from "../store/saveFile";
import { Bin, Save } from "../ui/classIcons";
import { Confirm } from "./Confirm";

export async function saveToFile(id: string) {
  const saved = await getClass(id);
  if (!saved) return;
  const bytes = toFile(saved, await getReviews(id), await getTests(id));
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([bytes as BlobPart], { type: "application/gzip" }));
  link.download = `${saved.title.replace(/[^\p{L}\p{M}\p{N} _-]+/gu, " ").trim() || "class"}.codedna`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
  await markBackedUp(id).catch(console.warn); // only a reminder; the file itself was made
}

/** Back up or delete a saved class. */
export function ClassActions({ id, title }: { id: string; title: string }) {
  const [asking, setAsking] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const attempt = (work: Promise<void>, message: string) => {
    setProblem(null);
    work.catch((error) => {
      console.error(error);
      setProblem(message);
    });
  };
  return (
    <div className="class-actions">
      <button type="button" onClick={() => attempt(saveToFile(id), "The file could not be made.")}><Save />Save to file</button>
      <button type="button" onClick={() => setAsking(true)}><Bin />Delete class</button>
      <p className="quiet">The file contains your students' code. Keep it somewhere private.</p>
      {problem && <p className="notice bad" role="alert">{problem}</p>}
      {asking && (
        <Confirm question={`Delete "${title}", with its code, marks, notes and tests, from this browser? This can't be undone.`}
                 yes="Delete" no="Keep it" onNo={() => setAsking(false)}
                 onYes={() => { setAsking(false); attempt(deleteClass(id).then(() => go("/tools/batch")), "The class could not be deleted."); }} />
      )}
    </div>
  );
}
