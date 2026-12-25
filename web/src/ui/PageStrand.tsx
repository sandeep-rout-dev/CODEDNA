/** The DNA behind a page's title. Its steps come from the title's own letters, so every page has a different one. */
import { createContext, useContext, useMemo, useRef } from "react";
import { KINDS } from "./kinds";
import { hex, INK, type Rgb } from "./strand";
import { type Plan, useStrand } from "./useStrand";
import type { Tint } from "./world";

/** The colour of the page that is open. */
export const World = createContext<Tint>("violet");

const PALETTE: Rgb[] = [...new Set(Object.values(KINDS))].map((c) => (c === "#160a33" ? INK : hex(c)));
const BLANK = PALETTE[0];

/** The part of the header where nothing is written: its middle, its width, and how far it is above the canvas's own top. */
function freeSpace(canvas: HTMLCanvasElement) {
  const [last, first] = [".site-head .pages", ".site-head .theme"].map((part) => document.querySelector(part)?.getBoundingClientRect());
  if (!last?.width || !first?.width) return null; // a small screen: the strand is not up there
  return { x: (last.right + first.left) / 2, wide: first.left - last.right, y: 36 - (canvas.getBoundingClientRect().top + window.scrollY) };
}

/** Down across the band from the free part of the header to the right. On a small screen it lies along the foot of the band. */
function plan(width: number, height: number, letter: number, free: ReturnType<typeof freeSpace>): Plan {
  if (height < 8.75 * letter) {
    const radius = height * 0.34;
    return { from: [-20, height * 0.46], to: [width + 20, height * 0.46], radius, turns: (width + 40) / (radius * 4.5), thick: radius * 0.17, gap: radius * 0.48 };
  }
  const [x, y] = free ? [free.x, free.y] : [width * 0.6, 0];
  const down = height * 1.04 - y;
  const widest = Math.min(height * 0.24, width * 0.085, 125);
  const edge = width / 2 + Math.min(38.75 * letter, width / 2 - 1.5 * letter); // where the panel under the title ends
  const far = Math.min(Math.max(width * 0.87 - x, height * 0.3), down * 0.95); // towards the lower right-hand corner, but steep
  const out = x + far + widest * 1.15 - edge; // how much of it would look out beside the panel: all of it or nothing, not a piece
  const across = out > 0 && out < widest * 1.9 ? Math.max(far - out, height * 0.3) : far;
  const lean = across / down; // a leaning strand takes more room from side to side, and moves on while it passes the header's words
  const room = free && free.wide > 220 ? (free.wide / 2 - 16 - 18 * lean) / Math.hypot(1, lean) / 1.18 : Infinity;
  const radius = Math.min(widest, room);
  const from = [x - across * 0.45, y - down * 0.45] as const;
  const to = [x + across * 1.35, y + down * 1.35] as const;
  return { from, to, radius, turns: Math.hypot(to[0] - from[0], to[1] - from[1]) / (radius * 4.4), thick: radius * 0.105, gap: radius * 0.29 };
}

export function PageStrand({ name, tint: own, className = "page-strand" }: { name: string; /** Where it isn't the page's. */ tint?: Tint; className?: string }) {
  const page = useContext(World);
  const tint = own ?? page;
  const [box, back] = [useRef<HTMLDivElement>(null), useRef<HTMLCanvasElement>(null)];
  // Every other step is blank, as names are; the rest take their colours from the letters
  const steps = useMemo(() => [...name.replace(/[^\p{L}\p{N}]/gu, "")].flatMap((letter, i) => [PALETTE[1 + ((letter.codePointAt(0)! + i) % (PALETTE.length - 1))], BLANK]), [name]);
  const known = useRef({ size: "", letter: 16, space: null as ReturnType<typeof freeSpace> });
  const measured = (width: number, height: number) => {
    const size = `${width} ${height}`;
    if (known.current.size !== size) {
      const letter = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16; // the page grows with the reader's text
      known.current = { size, letter, space: freeSpace(back.current!) };
    }
    return plan(width, height, known.current.letter, known.current.space);
  };
  useStrand({ box, back, plan: measured, tint, steps: steps.length ? steps : PALETTE, rests: true, shadow: 14 });
  return <div className={className} ref={box} aria-hidden="true"><canvas ref={back} /></div>;
}
