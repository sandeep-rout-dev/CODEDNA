import { forceCollide, forceLink, forceManyBody, forceSimulation, forceX, forceY, type SimulationNodeDatum } from "d3-force";
import { useMemo, useState } from "react";
import { type ClassResult, pairKey, type PairSummary } from "../engine/types";
import type { Reviews } from "../store/useClass";
import { plural, STATUS } from "./words";

const MAX_DRAWN = 1500; // more links than this can't be told apart
const LISTED = 10;

type Dot = SimulationNodeDatum & { name: string; group: number };
type Linked = { pair: PairSummary; index: number };

/** Linked submissions, as a picture and as a list that says the same. Members come from the
 *  engine; no source is suggested, because no benchmark supports one. */
export function Groups({ id, result, reviews }: { id: string; result: ClassResult; reviews: Reviews }) {
  const [least, setLeast] = useState(0.5);
  const step = least.toFixed(2);
  const groups = result.groups[step];
  const links = useMemo(() => result.pairs.map((pair, index) => ({ pair, index }))
    .filter(({ pair }) => pair.score >= Number(step)).sort((x, y) => y.pair.score - x.pair.score), [result, step]);

  return (
    <>
      <p>Submissions are linked when they score at least this much. A chain of links makes a group, so two members of a group may have little in common directly.</p>
      <label className="slider">Minimum score
        <input type="range" min={0.3} max={0.95} step={0.05} value={least} onChange={(e) => setLeast(Number(e.target.value))} />
        <output>{step}</output>
      </label>
      {groups.length ? (
        <>
          <Picture groups={groups} links={links.slice(0, MAX_DRAWN)} />
          {links.length > MAX_DRAWN && <p className="quiet">Only the {MAX_DRAWN.toLocaleString("en")} strongest links are drawn. Raise the minimum score to see them more clearly.</p>}
          <h2>{plural(groups.length, "group")}</h2>
          <ol className="groups">
            {groups.map((members, i) => <Group key={members[0]} id={id} number={i + 1} members={members} links={links} reviews={reviews} />)}
          </ol>
        </>
      ) : <p className="notice">No two submissions score {step} or more.</p>}
    </>
  );
}

function Group({ id, number, members, links, reviews }: {
  id: string; number: number; members: string[]; links: Linked[]; reviews: Reviews;
}) {
  const inside = links.filter(({ pair }) => members.includes(pair.a));
  return (
    <li className="card">
      <strong>Group {number}: {members.length} submissions</strong>
      <p className="members">{members.join(", ")}</p>
      <p className="quiet">
        {inside.slice(0, LISTED).map(({ pair, index }) => {
          const status = reviews[pairKey(pair.a, pair.b)]?.status ?? "none";
          return (
            <span key={index} className="pairlink">
              <a href={`#/class/${id}/pair/${index}`}>{pair.a} and {pair.b}</a> {pair.score.toFixed(2)}
              {status !== "none" && ` (${STATUS[status]})`}
            </span>
          );
        })}
        {inside.length > LISTED && <span className="pairlink">and {plural(inside.length - LISTED, "more link")}</span>}
      </p>
    </li>
  );
}

function Picture({ groups, links }: { groups: string[][]; links: Linked[] }) {
  const { dots, box } = useMemo(() => place(groups, links), [groups, links]);
  return (
    <svg className="map" viewBox={box.join(" ")} role="img"
         aria-label={`A map of ${plural(groups.length, "group")}. The list below says the same.`}>
      {links.map(({ pair, index }) => {
        const a = dots.get(pair.a)!;
        const b = dots.get(pair.b)!;
        return <line key={index} x1={a.x} y1={a.y} x2={b.x} y2={b.y} strokeWidth={1 + (pair.score - 0.3) * 5} />;
      })}
      {[...dots.values()].map((d) => (
        <g key={d.name}>
          <circle className={`dot d${d.group % 6}`} cx={d.x} cy={d.y} r={9} />
          <text x={d.x} y={d.y! + 24} textAnchor="middle">{d.name.length > 20 ? `${d.name.slice(0, 19)}…` : d.name}</text>
        </g>
      ))}
    </svg>
  );
}

const ROW = 1000; // width at which a new row of groups starts
const [SIDE, ABOVE, BELOW] = [80, 25, 45]; // room around a group for its names

/** Positions are worked out before drawing, so nothing moves on screen. Each group is laid
 *  out by itself and they are set side by side, so links of two groups never cross. */
function place(groups: string[][], links: Linked[]) {
  const dots = new Map<string, Dot>();
  groups.forEach((members, group) => members.forEach((name) => dots.set(name, { name, group })));
  const inside: { source: string; target: string }[][] = groups.map(() => []);
  for (const { pair } of links) inside[dots.get(pair.a)!.group].push({ source: pair.a, target: pair.b });

  let [left, top, tallest, widest] = [0, 0, 0, 0];
  groups.forEach((members, group) => {
    const nodes = members.map((name) => dots.get(name)!);
    forceSimulation(nodes)
      .force("link", forceLink<Dot, { source: string; target: string }>(inside[group]).id((d) => d.name).distance(110))
      .force("apart", forceManyBody().strength(-160))
      .force("room", forceCollide(42))
      .force("x", forceX().strength(0.05))
      .force("y", forceY().strength(0.12))
      .stop()
      .tick(300);
    const xs = nodes.map((d) => d.x!);
    const ys = nodes.map((d) => d.y!);
    const [x, y] = [Math.min(...xs) - SIDE, Math.min(...ys) - ABOVE];
    const [width, height] = [Math.max(...xs) + SIDE - x, Math.max(...ys) + BELOW - y];
    if (left && left + width > ROW) [left, top, tallest] = [0, top + tallest, 0];
    for (const d of nodes) [d.x, d.y] = [d.x! - x + left, d.y! - y + top];
    left += width;
    tallest = Math.max(tallest, height);
    widest = Math.max(widest, left);
  });
  const spare = Math.max(0, 700 - widest) / 2; // centre a small picture
  return { dots, box: [-spare, 0, widest + 2 * spare, top + tallest].map(Math.round) };
}
