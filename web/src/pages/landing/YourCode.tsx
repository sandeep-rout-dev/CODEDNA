/** The small program that anyone can put their own name in. Whatever it is called, and in every language, its DNA stays the same. */
import { useId } from "react";
import { paintOf } from "../../ui/kinds";
import type { Tint } from "../../ui/world";
import facts from "../landing.json";

export const { tiny } = facts;
export type Language = keyof typeof tiny.code;
/** The name in the program and its language. `own`: someone typed the name. */
export type You = { name: string; language: Language; own: boolean };
export const LANGUAGES = Object.keys(tiny.code) as Language[];
/** The colour of each language, here and in the rows of examples. */
export const TINTS: Record<Language, Tint> = { C: "blue", "C++": "violet", Java: "coral", JavaScript: "amber", Python: "green" };

const TAKEN = new Set(tiny.taken); // words that one of the languages keeps for itself, such as `while` and `final`
/** What someone typed, as a name that a program in any of the five languages could use. */
export function asName(typed: string) {
  const all = typed.normalize("NFC").trim().replace(/[\s.'’-]+/gu, "_").replace(/[^\p{XID_Continue}]/gu, "").replace(/^(?=[^\p{XID_Start}_])/u, "_");
  const name = [...all].slice(0, 16).join("");
  return TAKEN.has(name) ? `${name}_` : name;
}

let ruler: CanvasRenderingContext2D | null | undefined;
/** How wide a text is, counted in letters of the code's own font. Names such as 李小龙 and संदीप are measured: that font doesn't have their letters. */
export function lettersWide(text: string) {
  if (/^[ -~\p{Script=Latin}\p{Script=Cyrillic}]*$/u.test(text)) return [...text].length;
  ruler ??= document.createElement("canvas").getContext("2d");
  if (!ruler) return [...text].length;
  ruler.font = '500 100px "IBM Plex Mono", ui-monospace, Consolas, monospace';
  return ruler.measureText(text).width / 60;
}

/** The program in one language, with a name in it: the pieces that the engine cut it into. */
export const piecesOf = (language: Language, name: string) =>
  (tiny.code[language] as [string, number | null][]).map(([text, token]) => ({ text: token !== null && tiny.tokens[token] === "VAR" ? name : text, token }));

export function YourCode({ name, typed, language, onType, onLanguage, onUse }: {
  name: string; typed: string; language: Language; onType(typed: string): void; onLanguage(language: Language, key: HTMLElement): void;
  /** Someone is in here: from now on nothing changes by itself. */
  onUse(): void;
}) {
  const field = useId();
  const pieces = piecesOf(language, name);
  // The width of the longest line, in letters' sizes: a letter is 0.6 wide, and the frame around a name adds 0.52
  const lines = pieces.map(({ text, token }) => (token !== null && tiny.tokens[token] === "VAR" ? `${text}\u0000` : text)).join("").split("\n");
  const long = Math.max(...lines.map((l) => { const names = l.split("\u0000").length - 1; return lettersWide(l.replaceAll("\u0000", "")) * 0.6 + names * 0.52; }));
  return (
    <div className={`your-code tint-${TINTS[language]}`} onFocus={onUse}>
      <div className="ask">
        <label htmlFor={field}>Put your name in the code</label>
        <input id={field} type="text" value={typed} placeholder="Your name" maxLength={24} autoComplete="off" autoCapitalize="off" spellCheck={false} onChange={(e) => onType(e.target.value)} />
      </div>
      <div className="keys" role="group" aria-label="Write it in">
        {LANGUAGES.map((l) => (
          <button key={l} type="button" className={`tint-${TINTS[l]}`} aria-pressed={l === language} onClick={(e) => onLanguage(l, e.currentTarget)}>{l === "JavaScript" ? <>JS<span className="sr-text">, JavaScript</span></> : l}</button>
        ))}
      </div>
      {/* The box stays, so that it can keep the focus; only what is in it is new for each language */}
      <pre className="tiny" tabIndex={0} role="group" aria-label={`The program in ${language}`} style={{ "--long": long } as object}><code key={language}>
        {pieces.map(({ text, token }, i) => {
          if (token === null) return text;
          if (tiny.tokens[token] === "VAR") return <mark key={`${i} ${name}`}>{text}</mark>;
          return <span key={i} style={{ "--kind": paintOf(tiny.tokens[token]) } as object}>{text}</span>;
        })}
      </code></pre>
      <div className="its-dna">
        <span className="bars" key={`${language} ${name}`} aria-hidden="true">
          {tiny.tokens.map((t, i) => <i key={i} style={{ "--kind": paintOf(t), "--turn": i } as object} />)}
        </span>
        <p><b>Same DNA</b> {tiny.tokens.length} of {tiny.tokens.length} tokens match in every language, whatever you call it.</p>
      </div>
    </div>
  );
}
