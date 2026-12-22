/** Every pair of a class as one picture: the stronger the colour, the more similar the pair. */
import { type PointerEvent, useEffect, useMemo, useRef, useState } from "react";
import type { ClassResult } from "../engine/types";
import { go } from "../route";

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

  useEffect(() => {
    const draw = () => {
      const context = canvas.current?.getContext?.("2d");
      if (!context) return;
      const style = getComputedStyle(document.documentElement);
      const [low, high, line, none] = ["--raised", "--brand", "--line", "--page"].map((v) => rgb(style.getPropertyValue(v)));
      const picture = context.createImageData(n, n); // one point per pair; the page enlarges it
      for (let i = 0; i < n * n; i++) {
        const same = i % (n + 1) === 0;
        const score = at[i] < 0 ? null : result.pairs[at[i]].score;
        for (let k = 0; k < 3; k++) picture.data[i * 4 + k] = same ? line[k] : score === null ? none[k] : low[k] + (high[k] - low[k]) * score;
        picture.data[i * 4 + 3] = 255;
      }
      context.putImageData(picture, 0, 0);
    };
    draw();
    const watch = new MutationObserver(draw); // the theme changed
    watch.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    return () => watch.disconnect();
  }, [at, n, result]);

  if (n < 2) return null;
  const [row, column] = cell;
  const index = at[row * n + column];
  const under = (event: { clientX: number; clientY: number }): [number, number] => {
    const box = canvas.current!.getBoundingClientRect();
    const spot = (v: number, size: number) => Math.min(n - 1, Math.max(0, Math.floor((v / size) * n)));
    return [spot(event.clientY - box.top, box.height), spot(event.clientX - box.left, box.width)];
  };
  const open = (which: number) => which >= 0 && go(`/class/${id}/pair/${which}`);
  const said = row === column ? names[row]
    : `${names[row]} and ${names[column]}${index < 0 ? ": not compared in full" : `, score ${result.pairs[index].score.toFixed(2)}`}`;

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
        <canvas ref={canvas} width={n} height={n} aria-hidden="true"
                onPointerMove={(event: PointerEvent) => setCell(under(event))}
                onClick={(event) => { const [r, c] = under(event); open(at[r * n + c]); }} />
        <span className="here" style={{ top: `${(row / n) * 100}%`, left: `${(column / n) * 100}%`, width: `${100 / n}%`, height: `${100 / n}%` }} />
      </div>
      <p role="status" className="heat-name">{said}</p>
      {result.pairs.length < (n * (n - 1)) / 2 && <p className="scale" aria-hidden="true"><b className="none" /><span>not compared in full</span></p>}
      <p className="scale" aria-hidden="true"><span>0</span><i /><span>1</span></p>
    </div>
  );
}
