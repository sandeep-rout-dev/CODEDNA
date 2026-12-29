/** Two programs typed, pasted or uploaded: shared by every tool that takes a pair of files. */
import { useEffect, useMemo, useState } from "react";
import { comparePair, EngineError } from "../engine/analyse";
import type { Lines, PairComparison, PairDetail, SourceFile, Submission } from "../engine/types";
import { CodeEditor, type Mark } from "../ui/CodeEditor";
import { detectLanguage, fileName, type Language, languageOfPath } from "../ui/detect";
import { Upload } from "../ui/icons";
import { LanguageMenu } from "../ui/LanguageMenu";
import type { Example } from "./examples";
import { ACCEPT } from "../intake/languages";

export type Side = { text: string; language: Language; chosen: boolean };
type Change = (change: (old: Side) => Side) => void;

export const filesOf = (stem: string, side: Side): SourceFile[] => [{ path: fileName(stem, side.language), text: side.text }];
const blank = (language: Language): Side => ({ text: "", language, chosen: false });

/** Empty at first, or filled with an example. */
export function useTwoPrograms(first: Language = "python", second: Language = "python", example?: [Example, Example]) {
  const [a, setA] = useState<Side>(() => (example ? { ...example[0], chosen: true } : blank(first)));
  const [b, setB] = useState<Side>(() => (example ? { ...example[1], chosen: true } : blank(second)));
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
const NO_REGIONS: PairDetail["regions"] = [];

/** The engine's comparison of the two, which grows old when either program changes. `known`: what it said about them before. */
export function useComparison({ a, b }: TwoPrograms, known?: PairComparison) {
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState<string | null>(null);
  const [found, setFound] = useState<{ result: PairComparison; a: Side; b: Side } | null>(known ? { result: known, a, b } : null);
  const [active, setActive] = useState<number | null>(null);
  const old = found !== null && (found.a.text !== a.text || found.b.text !== b.text
    || found.a.language !== a.language || found.b.language !== b.language);
  const run = async () => {
    setBusy(true);
    setFailed(null);
    const person = (name: string, side: Side): Submission => ({ name, files: filesOf(name.toLowerCase(), side), submittedAt: null });
    try {
      setFound({ result: await comparePair(person("A", a), person("B", b), []), a, b });
    } catch (error) {
      setFound(null);
      setFailed(error instanceof EngineError ? error.message : "The programs could not be compared. Try again.");
    } finally {
      setBusy(false);
    }
  };
  useEffect(() => setActive(null), [found]);
  const result = found?.result;
  const regions = result?.detail?.regions ?? NO_REGIONS;
  const marks = useMemo(() => ({
    a: regions.map((r, i): Mark => ({ id: i + 1, lines: r.a, tint: i })),
    b: regions.map((r, i): Mark => ({ id: i + 1, lines: r.b, tint: i })),
  }), [regions]);
  return { busy, failed, result, regions, old, run, active, marks: old ? undefined : marks, warnings: old ? {} : result?.warnings,
           pick: (id: number) => setActive((now) => (now === id ? null : id)) };
}

export function ProgramEditors({ programs, marks, warnings = {}, active = null, focus, onPick, startIn = false }: {
  programs: TwoPrograms; marks?: { a: Mark[]; b: Mark[] }; warnings?: { a?: string; b?: string };
  active?: number | null; focus?: { a: Lines[]; b: Lines[] }; onPick?(id: number): void;
  /** Put the cursor in the first program at once. */
  startIn?: boolean;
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
                    active={active} focus={focus?.[side]} onPick={onPick} startIn={startIn && side === "a"}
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
      <label className="button file"><Upload size={17} />Upload files
        <input type="file" multiple aria-label="Upload files" accept={ACCEPT}
               onChange={(e) => { void programs.upload(e.target.files); }} />
      </label>
      <button type="button" className="text" onClick={() => programs.fill(example)}>Use an example</button>
    </>
  );
}
