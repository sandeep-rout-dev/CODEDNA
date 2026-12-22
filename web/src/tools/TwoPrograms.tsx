/** Two programs typed, pasted or uploaded: shared by every tool that takes a pair of files. */
import { useState } from "react";
import type { SourceFile } from "../engine/types";
import { CodeEditor, type Mark } from "../ui/CodeEditor";
import { detectLanguage, fileName, type Language, languageOfPath } from "../ui/detect";
import { LanguageMenu } from "../ui/LanguageMenu";
import type { Example } from "./examples";

export type Side = { text: string; language: Language; chosen: boolean };
type Change = (change: (old: Side) => Side) => void;

export const filesOf = (stem: string, side: Side): SourceFile[] => [{ path: fileName(stem, side.language), text: side.text }];
const blank = (language: Language): Side => ({ text: "", language, chosen: false });

export function useTwoPrograms(first: Language = "python", second: Language = "python") {
  const [a, setA] = useState<Side>(() => blank(first));
  const [b, setB] = useState<Side>(() => blank(second));
  const fill = ([one, two]: [Example, Example]) => {
    setA({ ...one, chosen: true });
    setB({ ...two, chosen: true });
  };
  const upload = async (files: FileList | null) => {
    const read = await Promise.all([...(files ?? [])].slice(0, 2).map(async (f): Promise<Side> => {
      const text = await f.text();
      const language = languageOfPath(f.name);
      return { text, language: language ?? detectLanguage(text) ?? "python", chosen: language !== null };
    }));
    if (read[0]) (read.length === 1 && a.text.trim() ? setB : setA)(read[0]);
    if (read[1]) setB(read[1]);
  };
  return { a, b, setA, setB, fill, upload, ready: a.text.trim() !== "" && b.text.trim() !== "" };
}

export type TwoPrograms = ReturnType<typeof useTwoPrograms>;
const NONE: Mark[] = [];

export function ProgramEditors({ programs, marks, warnings = {}, active = null, onPick }: {
  programs: TwoPrograms; marks?: { a: Mark[]; b: Mark[] }; warnings?: { a?: string; b?: string };
  active?: number | null; onPick?(id: number): void;
}) {
  const one = (side: "a" | "b", value: Side, set: Change) => {
    const name = side.toUpperCase();
    return (
      <div className="side-editor">
        <div className="side-head">
          <b>Program {name}</b>
          <LanguageMenu label={`Language of program ${name}`} value={value.language}
                        onChange={(language) => set((old) => ({ ...old, language, chosen: true }))}
                        hint={value.chosen || !value.text.trim() ? undefined : detectLanguage(value.text) ? "detected" : "check the language"} />
        </div>
        <CodeEditor label={`Program ${name}`} language={value.language} value={value.text} marks={marks?.[side] ?? NONE}
                    active={active} onPick={onPick}
                    onChange={(text) => set((old) => ({ ...old, text, language: old.chosen ? old.language : detectLanguage(text) ?? old.language }))} />
        {warnings[side] && <p className="warn">{warnings[side]}</p>}
      </div>
    );
  };
  return <div className="pair-editors">{one("a", programs.a, programs.setA)}{one("b", programs.b, programs.setB)}</div>;
}

export function UploadAndExample({ programs, example }: { programs: TwoPrograms; example: [Example, Example] }) {
  return (
    <>
      <label className="button file">Upload files
        <input type="file" multiple aria-label="Upload files" accept=".py,.java,.c,.h,.cpp,.cc,.cxx,.hpp,.js,.mjs,.cjs"
               onChange={(e) => { void programs.upload(e.target.files); }} />
      </label>
      <button type="button" onClick={() => programs.fill(example)}>Use an example</button>
    </>
  );
}
