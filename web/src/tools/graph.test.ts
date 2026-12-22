import { expect, test } from "vitest";
import { result, submissions } from "../store/example";
import { graphElements, place } from "./graph";

const at = (times: Record<string, string>) => submissions.map((s) => ({ ...s, submittedAt: times[s.name] ?? null }));
const T1 = "2026-03-01T09:00:00.000Z";
const T2 = "2026-03-02T09:00:00.000Z";
const links = (least: number) => result.pairs.map((pair, index) => ({ pair, index })).filter(({ pair }) => pair.score >= least);

test("an arrow runs from the earlier submission to the later one, whatever the pair's order", () => {
  const forward = graphElements([["asha", "bilal"]], links(0.5), at({ asha: T1, bilal: T2 }));
  expect(forward.edges).toEqual([expect.objectContaining({ source: "asha", target: "bilal", ordered: true, index: 0 })]);
  const back = graphElements([["asha", "bilal"]], links(0.5), at({ asha: T2, bilal: T1 }));
  expect(back.edges).toEqual([expect.objectContaining({ source: "bilal", target: "asha", ordered: true })]);
});

test("without both times, or with equal times, there is no arrow", () => {
  expect(graphElements([["asha", "bilal"]], links(0.5), at({ asha: T1 })).edges[0].ordered).toBe(false);
  expect(graphElements([["asha", "bilal"]], links(0.5), at({ asha: T1, bilal: T1 })).edges[0].ordered).toBe(false);
});

test("separate groups never overlap in the picture", () => {
  const names = ["a", "b", "c", "d", "e", "f", "g", "h"];
  const pairs = [0, 2, 4, 6].map((i) => ({ pair: { ...result.pairs[0], a: names[i], b: names[i + 1], score: 0.9 }, index: i }));
  const dots = place(pairs.map(({ pair }) => [pair.a, pair.b]), pairs);
  const boxes = pairs.map(({ pair }) => {
    const [p, q] = [dots.get(pair.a)!, dots.get(pair.b)!];
    return [Math.min(p.x, q.x), Math.min(p.y, q.y), Math.max(p.x, q.x), Math.max(p.y, q.y)];
  });
  for (const [i, p] of boxes.entries())
    for (const q of boxes.slice(i + 1))
      expect(p[2] < q[0] || q[2] < p[0] || p[3] < q[1] || q[3] < p[1]).toBe(true);
});
