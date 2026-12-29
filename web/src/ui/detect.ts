/** The languages, and a careful guess at which one some pasted code is in. */
import { EXTENSIONS, isSource } from "../intake/languages";

export type Language = "c" | "cpp" | "java" | "javascript" | "python"
  | "typescript" | "tsx" | "csharp" | "go" | "php" | "kotlin";

/** `unmeasured`: no public set of translated programs was found to measure it on. See docs/BENCHMARKS.md. */
export const LANGUAGES: { id: Language; label: string; extension: string; unmeasured?: true }[] = [
  { id: "c", label: "C", extension: "c" },
  { id: "cpp", label: "C++", extension: "cpp" },
  { id: "java", label: "Java", extension: "java" },
  { id: "javascript", label: "JavaScript", extension: "js" },
  { id: "python", label: "Python", extension: "py" },
  { id: "csharp", label: "C#", extension: "cs" },
  { id: "php", label: "PHP", extension: "php" },
  { id: "typescript", label: "TypeScript", extension: "ts", unmeasured: true },
  { id: "tsx", label: "TypeScript (TSX)", extension: "tsx", unmeasured: true },
  { id: "go", label: "Go", extension: "go", unmeasured: true },
  { id: "kotlin", label: "Kotlin", extension: "kt", unmeasured: true },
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
  typescript: [[/^[ \t]*(export )?(interface \w+[^{\n]*\{|type \w+(<.*>)? =|(public|private|readonly) \w+[?!]?: )/m, 3],
               [/[\w\])}?]: ?(number|string|boolean|void|unknown|any|Array<|Promise<|Record<)/, 3], [/\bas (const|number|string|unknown|any)\b/, 1]],
  tsx: [], // told from TypeScript below
  csharp: [[/^[ \t]*using (static )?[A-Z][\w.]*;/m, 3], [/\bConsole\.(Write|Read)/, 3], [/\bstatic (async )?(void|int|Task) Main\(/, 3],
           [/\bforeach \((var|int|string)\b/, 2], [/\{ get; /, 3]],
  go: [[/^package \w+[ \t]*$/m, 3], [/^func (\(\w+ \*?\w+\) )?\w+\(/m, 3], [/\bfmt\.\w+\(/, 3], [/\w :?= range |\w := /, 2]],
  php: [[/<\?(php|=)/, 6], [/^[ \t]*\$\w+(\[.*\])? [.+-]?= /m, 3], [/\bforeach \(\$\w+ as \$/, 3], [/\becho\b/, 1]],
  kotlin: [[/\bfun (<.*> )?[\w.]+\(/, 3], [/^[ \t]*val \w+/m, 2], [/\breadLine\(\)|\breadln\(/, 2], [/(^|[^.\w])println\(/, 1], [/\b(until|downTo)\b/, 2]],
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
  const scoreOf = (id: Language) => scores.find((s) => s.id === id)!.score;
  if ((best.id === "typescript" || best.id === "javascript") && scoreOf("typescript") >= 3) // it is JavaScript as well
    return /<\/\w*>|\/>/.test(text) ? "tsx" : "typescript";
  if (best.id === "java" && scoreOf("csharp") >= 3) return "csharp"; // "public class" is in both
  return best.score >= 3 && best.score - next.score >= 2 ? best.id : null;
}
