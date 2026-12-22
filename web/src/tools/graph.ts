/** What the Copy Graph draws: dots, links and where they stand. No drawing library here. */
import { forceCollide, forceLink, forceManyBody, forceSimulation, forceX, forceY, type SimulationNodeDatum } from "d3-force";
import type { PairSummary, Submission } from "../engine/types";

export type Linked = { pair: PairSummary; index: number };
export type Dot = { name: string; group: number; x: number; y: number };
/** `ordered`: both submission times are known and differ, and `source` was submitted earlier. */
export type Edge = { source: string; target: string; score: number; index: number; ordered: boolean };

export function graphElements(groups: string[][], links: Linked[], submissions: Submission[]) {
  const time = new Map(submissions.map((s) => [s.name, s.submittedAt ? Date.parse(s.submittedAt) : null]));
  const edges = links.map(({ pair, index }): Edge => {
    const [a, b] = [time.get(pair.a) ?? null, time.get(pair.b) ?? null];
    const ordered = a !== null && b !== null && a !== b;
    const [source, target] = ordered && b! < a! ? [pair.b, pair.a] : [pair.a, pair.b];
    return { source, target, score: pair.score, index, ordered };
  });
  return { dots: place(groups, links), edges };
}

const ROW = 1000; // width at which a new row of groups starts
const [SIDE, ABOVE, BELOW] = [80, 25, 45]; // room around a group for its names
type Moving = SimulationNodeDatum & { name: string; group: number };

/** Positions are worked out before drawing, so nothing moves by itself. Each group is laid out
 *  alone and they are set side by side, so links of two groups never cross. */
export function place(groups: string[][], links: Linked[]): Map<string, Dot> {
  const dots = new Map<string, Moving>();
  groups.forEach((members, group) => members.forEach((name) => dots.set(name, { name, group })));
  const inside: { source: string; target: string }[][] = groups.map(() => []);
  for (const { pair } of links) inside[dots.get(pair.a)!.group].push({ source: pair.a, target: pair.b });

  let [left, top, tallest] = [0, 0, 0];
  groups.forEach((members, group) => {
    const nodes = members.map((name) => dots.get(name)!);
    forceSimulation(nodes)
      .force("link", forceLink<Moving, { source: string; target: string }>(inside[group]).id((d) => d.name).distance(110))
      .force("apart", forceManyBody().strength(-160))
      .force("room", forceCollide(42))
      .force("x", forceX().strength(0.05))
      .force("y", forceY().strength(0.12))
      .stop()
      .tick(members.length > 150 ? 120 : 300);
    const xs = nodes.map((d) => d.x!);
    const ys = nodes.map((d) => d.y!);
    const [x, y] = [Math.min(...xs) - SIDE, Math.min(...ys) - ABOVE];
    const [width, height] = [Math.max(...xs) + SIDE - x, Math.max(...ys) + BELOW - y];
    if (left && left + width > ROW) [left, top, tallest] = [0, top + tallest, 0];
    for (const d of nodes) [d.x, d.y] = [d.x! - x + left, d.y! - y + top];
    left += width;
    tallest = Math.max(tallest, height);
  });
  return dots as unknown as Map<string, Dot>;
}
