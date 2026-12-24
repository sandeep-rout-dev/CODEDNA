/**
 * What each kind of token is drawn in, wherever a program's DNA is shown.
 * A name is blank: the score counts that there is one, but not which.
 */
import { hex, INK, type Rgb } from "./strand";

export const KINDS: Record<string, string> = {
  VAR: "#ffffff", ASSIGN: "#5b3df0", LIT: "#ff7a1a", LOOP: "#1f6bff", CMP: "#ff2e88", ADD: "#00b578", "{": "#160a33", "}": "#160a33",
};
export const kindOf = (token: string) => KINDS[token] ?? KINDS.ASSIGN;
/** The same for a page's own styles, where the darkest one follows the theme. */
export const paintOf = (token: string) => (/[{}]/.test(token) ? "var(--step)" : kindOf(token));
export const stepsOf = (tokens: readonly string[]): Rgb[] => {
  const once = new Map<string, Rgb>([["#160a33", INK]]); // the same colour is the same object, so that its tones are worked out once
  return tokens.map((t) => {
    const colour = kindOf(t);
    if (!once.has(colour)) once.set(colour, hex(colour));
    return once.get(colour)!;
  });
};
