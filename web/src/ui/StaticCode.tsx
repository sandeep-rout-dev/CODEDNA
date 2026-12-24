/** Code to look at, not to change: our own short examples, coloured by a few simple rules and set like the editor. */
import type { ReactNode } from "react";
import type { Lines } from "../engine/types";

const PARTS = [
  ["string", String.raw`"[^"]*"|<(?:iostream|vector)>`], ["keyword", String.raw`\b(?:using|namespace|for|if|in|of|const|return)\b`],
  ["name", String.raw`\b(?:marks|highest|passed|best|ok|[nmxi])\b`], ["type", String.raw`\b(?:int|vector)\b(?!\()`], ["number", String.raw`\b\d+\b`], ["call", String.raw`\b\w+(?=\()`], ["", String.raw`[\s\S]`],
];
const PART = new RegExp(PARTS.map(([, rule]) => `(${rule})`).join("|"), "g");

function coloured(line: string): ReactNode[] {
  const out: ReactNode[] = [];
  for (const [text, ...found] of line.matchAll(PART)) {
    const kind = PARTS[found.findIndex((f) => f !== undefined)][0];
    if (kind) out.push(<span key={out.length} className={`hl-${kind}`}>{text}</span>);
    else if (typeof out.at(-1) === "string") out[out.length - 1] += text;
    else out.push(text);
  }
  return out;
}

export function StaticCode({ label, text, marks = [], only, covered = false }: {
  /** Left out where the code is only part of a picture: then it is not announced, and Tab passes over it. */
  label?: string; text: string; marks?: Lines[];
  /** Show these lines alone, with their own numbers. */
  only?: Lines;
  /** Cover the names that the programmer chose. */
  covered?: boolean;
}) {
  const lines = text.split("\n").map((line, i) => ({ line, n: i + 1 })).filter(({ n }) => !only || (n >= only[0] && n <= only[1]));
  const spare = only ? Math.min(...lines.filter(({ line }) => line.trim()).map(({ line }) => line.search(/\S/))) : 0; // a part starts at its own edge
  const marked = (n: number) => marks.some(([first, last]) => n >= first && n <= last);
  return (
    <div className={covered ? "static-code covered" : "static-code"} {...(label ? { role: "group", "aria-label": label, tabIndex: 0 } : { "aria-hidden": true })}>
      <code>
        {lines.map(({ line, n }) => (
          <span key={n} className="code-line"><span className="n" aria-hidden="true">{n}</span><span className={marked(n) ? "t on" : "t"}>{coloured(line.slice(spare))}{"\n"}</span></span>
        ))}
      </code>
    </div>
  );
}
