/** Which class a tool is about: one of the saved classes, or the sample. */
import { useEffect, useState } from "react";
import { type ClassInfo, listClasses } from "../store/db";
import { SAMPLE } from "../store/useClass";

/** The class in the address, else the newest saved class, else the sample. Undefined while looking. */
export function useChosenClass(asked: string | undefined, programsOnly = false) {
  const [classes, setClasses] = useState<ClassInfo[] | null>(null);
  useEffect(() => void listClasses().then((all) => setClasses(programsOnly ? all.filter((c) => c.kind !== "text") : all), () => setClasses([])), []);
  return { classes: classes ?? [], id: asked ?? (classes ? classes[0]?.id ?? SAMPLE : undefined) };
}

export function ClassPicker({ classes, id, onPick }: { classes: ClassInfo[]; id: string; onPick(id: string): void }) {
  return (
    <label className="class-picker">Class{" "}
      <select value={id} onChange={(e) => onPick(e.target.value)}>
        {classes.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
        <option value={SAMPLE}>Sample class</option>
        {id !== SAMPLE && !classes.some((c) => c.id === id) && <option value={id}>This class</option>}
      </select>
    </label>
  );
}
