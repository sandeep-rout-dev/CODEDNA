/** Every pair of a class as one picture: the stronger the colour, the more similar the pair. */
import { type PointerEvent, useEffect, useMemo, useRef, useState } from "react";
import type { ClassResult } from "../engine/types";
import { go } from "../route";
import { heat, heatOf } from "./heat";

const ROUNDED = 40; // students; a larger class gets one point for each pair, which the page enlarges

/** Students of one group side by side, so that groups show as blocks. */
export function heatmapOrder(result: ClassResult): string[] {
  const grouped = result.groups["0.50"].flat();
  const inside = new Set(grouped);
  return [...grouped, ...result.analysed.filter((name) => !inside.has(name))];
}

const rgb = (colour: string) => {
  const hex = colour.trim().replace("#", "");
  return [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16));
};

export function Heatmap({ id, result }: { id: string; result: ClassResult }) {
  const names = useMemo(() => heatmapOrder(result), [result]);
  const n = names.length;
  /** Position of each pair in the engine's list, or -1. */
  const at = useMemo(() => {
    const place = new Map(names.map((name, i) => [name, i]));
    const table = new Int32Array(n * n).fill(-1);
    result.pairs.forEach(({ a, b }, index) => {
      const [i, j] = [place.get(a)!, place.get(b)!];
      table[i * n + j] = table[j * n + i] = index;
    });
    return table;
  }, [names, result]);
  const [cell, setCell] = useState<[row: number, column: number]>([0, Math.min(1, n - 1)]);
  const canvas = useRef<HTMLCanvasElement>(null);
  const small = n <= ROUNDED;
  const gap = !small ? 0 : n > 24 ? 1 : 2; // between two cells

  useEffect(() => {
    const draw = () => {
      const context = canvas.current?.getContext?.("2d");
      if (!context) return;
      const style = getComputedStyle(document.documentElement);
      const read = (name: string) => rgb(style.getPropertyValue(name));
      const ramp = [0, 1, 2, 3].map((i) => read(`--heat-${i}`));
      const [same, none] = [read("--line"), read(small ? "--edge" : "--page")];
      const colour = (i: number) => (i % (n + 1) === 0 ? same : at[i] < 0 ? none : heatOf(ramp, result.pairs[at[i]].score));
      if (small) return cells(canvas.current!, context, n, gap, (i) => at[i] < 0 && i % (n + 1) !== 0, colour);
      const picture = context.createImageData(n, n);
      for (let i = 0; i < n * n; i++) {
        const c = colour(i);
        for (let k = 0; k < 3; k++) picture.data[i * 4 + k] = c[k];
        picture.data[i * 4 + 3] = 255;
      }
      context.putImageData(picture, 0, 0);
    };
    draw();
    const theme = new MutationObserver(draw);
    theme.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    // Cells are drawn for the size they are shown at, and for the page's zoom, to be sharp.
    const size = small && typeof ResizeObserver === "function" ? new ResizeObserver(draw) : null;
    if (canvas.current) size?.observe(canvas.current);
    if (small) window.addEventListener("resize", draw);
    return () => {
      theme.disconnect();
      size?.disconnect();
      window.removeEventListener("resize", draw);
    };
  }, [at, n, small, gap, result]);

  if (n < 2) return null;
  const [row, column] = cell;
  const index = at[row * n + column];
  const under = (event: { clientX: number; clientY: number }): [number, number] => {
    const box = canvas.current!.getBoundingClientRect();
    const spot = (v: number, size: number) => Math.min(n - 1, Math.max(0, Math.floor((v / size) * n)));
    return [spot(event.clientY - box.top, box.height), spot(event.clientX - box.left, box.width)];
  };
  const open = (which: number) => which >= 0 && go(`/class/${id}/pair/${which}`);
  const share = `(100% + ${gap}px) / ${n}`; // of the picture, for one cell and the gap after it

  return (
    <div className="heatmap" role="application" tabIndex={0}
         aria-label={`Class heatmap of ${n} students. Arrow keys move, Enter opens the pair.`}
         onKeyDown={(event) => {
           const step = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] }[event.key];
           if (event.key === "Enter") return open(index);
           if (!step) return;
           event.preventDefault();
           const limit = (v: number) => Math.min(n - 1, Math.max(0, v));
           let next: [number, number] = [limit(row + step[0]), limit(column + step[1])];
           if (next[0] === next[1]) next = [limit(next[0] + step[0]), limit(next[1] + step[1])]; // over the diagonal
           if (next[0] !== next[1]) setCell(next);
         }}>
      <div className="map-box">
        <canvas ref={canvas} width={n} height={n} className={small ? undefined : "pixels"} aria-hidden="true"
                onPointerMove={(event: PointerEvent) => {
                  const next = under(event);
                  setCell((now) => (now[0] === next[0] && now[1] === next[1] ? now : next));
                }}
                onClick={(event) => { const [r, c] = under(event); open(at[r * n + c]); }} />
        <span className="here" style={{ top: `calc(${row} * ${share})`, left: `calc(${column} * ${share})`,
                                        width: `calc(${share} - ${gap}px)`, height: `calc(${share} - ${gap}px)` }} />
      </div>
      <div className="heat-key">
        <p className="scale" aria-hidden="true"><span>0</span><i /><span>1</span></p>
        {result.pairs.length < (n * (n - 1)) / 2 && <p className="scale" aria-hidden="true"><b className="none" /><span>not compared in full</span></p>}
        <p role="status" className="heat-name">
          <i className="swatch" aria-hidden="true" style={index < 0 ? undefined : { background: heat(result.pairs[index].score) }} />
          {row === column ? <b>{names[row]}</b> : (
            <><b>{names[row]} and {names[column]}</b>{index < 0 ? ": not compared in full" : `, score ${result.pairs[index].score.toFixed(2)}`}</>
          )}
        </p>
      </div>
    </div>
  );
}

/** One rounded square for each pair, on whole points of the screen. A hollow one was not compared. */
function cells(canvas: HTMLCanvasElement, context: CanvasRenderingContext2D, n: number, gap: number,
               hollow: (i: number) => boolean, colour: (i: number) => number[]) {
  const size = Math.round(canvas.clientWidth * window.devicePixelRatio);
  if (!size) return;
  canvas.width = canvas.height = size; // this also empties it
  const between = Math.max(1, Math.round(gap * window.devicePixelRatio));
  const start = (i: number) => Math.round((i * (size + between)) / n);
  for (let i = 0; i < n * n; i++) {
    const [x, y] = [start(i % n), start(Math.floor(i / n))];
    const [width, height] = [start((i % n) + 1) - between - x, start(Math.floor(i / n) + 1) - between - y];
    const inset = hollow(i) ? 0.5 : 0; // a thin line is sharp in the middle of a point
    context.beginPath();
    context.roundRect(x + inset, y + inset, width - 2 * inset, height - 2 * inset, Math.min(width / 4, 10 * window.devicePixelRatio));
    context.fillStyle = context.strokeStyle = `rgb(${colour(i).map(Math.round).join(" ")})`;
    if (inset) context.stroke();
    else context.fill();
  }
}
