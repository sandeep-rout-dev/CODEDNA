/** The five languages, and a careful guess at which one some pasted code is in. */
import { EXTENSIONS, isSource } from "../intake/languages";

export type Language = "c" | "cpp" | "java" | "javascript" | "python";

export const LANGUAGES: { id: Language; label: string; extension: string }[] = [
  { id: "c", label: "C", extension: "c" },
  { id: "cpp", label: "C++", extension: "cpp" },
  { id: "java", label: "Java", extension: "java" },
  { id: "javascript", label: "JavaScript", extension: "js" },
  { id: "python", label: "Python", extension: "py" },
];

export const languageLabel = (id: Language) => LANGUAGES.find((l) => l.id === id)!.label;
export const fileName = (stem: string, id: Language) => `${stem}.${LANGUAGES.find((l) => l.id === id)!.extension}`;
export const languageOfPath = (path: string): Language | null =>
  isSource(path) ? EXTENSIONS[path.split(".").at(-1)!.toLowerCase()] as Language : null;

/** Signs that point to one language; each found adds its weight. */
const SIGNS: Record<Language, [RegExp, number][]> = {
  python: [[/^[ \t]*def \w+\(.*\)\s*(->.*)?:\s*$/m, 3], [/^[ \t]*(import \w+|from [\w.]+ import )/m, 2], [/\bprint\(/, 1],
           [/^[ \t]*(if|for|while|elif|else|with|class)\b.*:\s*$/m, 2], [/\b(None|True|False|elif|self)\b/, 1], [/\binput\(\)/, 1]],
  java: [[/\bpublic\s+(static\s+)?(class|void)\b/, 3], [/System\.out\.print/, 3], [/\bString\[\]\s*\w+/, 2],
         [/\bimport java\./, 3], [/\bnew Scanner\(/, 2]],
  c: [[/#include\s*<(stdio|stdlib|string|math)\.h>/, 3], [/\b(printf|scanf)\s*\(/, 2], [/\bmalloc\(/, 1]],
  cpp: [[/#include\s*<(iostream|vector|string|algorithm|map|bits\/stdc\+\+\.h)>/, 3], [/\bstd::/, 2],
        [/\b(cout|cin)\s*(<<|>>)/, 3], [/\busing namespace std\b/, 3]],
  javascript: [[/\bconsole\.log\(/, 3], [/\b(const|let)\s+\w+\s*=/, 2], [/=>/, 1], [/\bfunction\s+\w+\s*\(/, 2],
               [/\brequire\(|\bmodule\.exports\b/, 2]],
};

const LOOKED_AT = 50_000; // characters: plenty to tell, and quick however large the paste

/** The language, or null when the signs are too weak or point two ways. */
export function detectLanguage(whole: string): Language | null {
  const text = whole.slice(0, LOOKED_AT);
  const scores = (Object.keys(SIGNS) as Language[])
    .map((id) => ({ id, score: SIGNS[id].reduce((sum, [sign, weight]) => sum + (sign.test(text) ? weight : 0), 0) }))
    .sort((x, y) => y.score - x.score);
  const [best, next] = scores;
  if (best.id === "c" && scores.find((s) => s.id === "cpp")!.score >= 3) return "cpp"; // C++ also uses C's headers
  return best.score >= 3 && best.score - next.score >= 2 ? best.id : null;
}
