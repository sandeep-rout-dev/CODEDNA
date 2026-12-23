/**
 * Linked submissions of a class: a picture, the same as a list, and when each came in.
 * Groups come from the engine. An arrow says only which submission came in earlier; no source
 * is suggested, because no benchmark supports one.
 */
import { lazy, Suspense, useMemo, useState } from "react";
import { Nothing } from "../components/Nothing";
import { moment, plural, STATUS } from "../components/words";
import { type ClassResult, pairKey, type Submission } from "../engine/types";
import { go } from "../route";
import type { Reviews } from "../store/useClass";
import { Links } from "../ui/classIcons";
import { State } from "../ui/ToolPage";
import { graphElements, type Linked } from "./graph";

const GraphCanvas = lazy(() => import("../ui/GraphCanvas").then((m) => ({ default: m.GraphCanvas })));
const MAX_DRAWN = 1500; // more links than this can't be told apart
const LISTED = 10;

export function CopyGraph({ id, result, submissions, reviews }: {
  id: string; result: ClassResult; submissions: Submission[]; reviews: Reviews;
}) {
  const [least, setLeast] = useState(0.5);
  const [arrows, setArrows] = useState(true);
  const step = least.toFixed(2);
  const groups = result.groups[step];
  const links = useMemo(() => result.pairs.map((pair, index) => ({ pair, index }))
    .filter(({ pair }) => pair.score >= Number(step)).sort((x, y) => y.pair.score - x.pair.score), [result, step]);
  const { dots, edges } = useMemo(() => graphElements(groups, links.slice(0, MAX_DRAWN), submissions), [groups, links, submissions]);
  const times = useMemo(() => new Map(submissions.map((s) => [s.name, s.submittedAt])), [submissions]);
  const timed = submissions.some((s) => s.submittedAt);

  return (
    <div className="workspace side-left">
      <div className="panel graph-side">
        <h2>Links</h2>
        <label className="slider">Minimum score
          <input type="range" min={0.3} max={0.95} step={0.05} value={least} onChange={(e) => setLeast(Number(e.target.value))} />
          <output>{step}</output>{/* after the slider: a label names the first field in it */}
        </label>
        <p className="quiet">Submissions are linked when they score at least this much. A chain of links makes a group, so two members of a group may have little in common directly.</p>
        {timed ? (
          <div className="arrow-choice">
            <label className="check"><input type="checkbox" checked={arrows} onChange={(e) => setArrows(e.target.checked)} /> Show submission times as arrows</label>
            {arrows && <p className="quiet">An arrow points from the earlier submission to the later one. It doesn't show who wrote the code.</p>}
          </div>
        ) : <p className="quiet arrow-choice">No submission times were added to this class. Batch Check takes them as a CSV file.</p>}
        {groups.length > 0 && <p className="facts"><b>{plural(groups.length, "group")}</b>, {plural(links.length, "link")}</p>}
      </div>
      <div className="panel flush">
        {groups.length ? (
          <>
            <Suspense fallback={<div className="graph-wait"><State kind="loading">Drawing the graph…</State></div>}>
              <GraphCanvas dots={dots} edges={edges} arrows={arrows && timed} onOpen={(index) => go(`/class/${id}/pair/${index}`)}
                           label={`A graph of ${plural(groups.length, "group")}. The list below says the same.`} />
            </Suspense>
            {links.length > MAX_DRAWN && <p className="list-note first">Only the {MAX_DRAWN.toLocaleString("en")} strongest links are drawn. Raise the minimum score to see them more clearly.</p>}
            <ol className="groups">
              {groups.map((members, i) => (
                <Group key={members[0]} id={id} number={i + 1} members={members} links={links} reviews={reviews} times={times} />
              ))}
            </ol>
          </>
        ) : <Nothing icon={<Links />}><p>No two submissions score {step} or more.</p></Nothing>}
      </div>
    </div>
  );
}

function Group({ id, number, members, links, reviews, times }: {
  id: string; number: number; members: string[]; links: Linked[]; reviews: Reviews; times: Map<string, string | null>;
}) {
  const inside = links.filter(({ pair }) => members.includes(pair.a));
  return (
    <li className={`r${(number - 1) % 6}`}>{/* the colour its dots have in the picture */}
      <div>
        <strong><i className="group-dot" aria-hidden="true" />Group {number}: {members.length} submissions</strong>
        <p className="members">{members.join(", ")}</p>
        <p className="pair-links">
          {inside.slice(0, LISTED).map(({ pair, index }) => {
            const status = reviews[pairKey(pair.a, pair.b)]?.status ?? "none";
            return (
              <span key={index}>
                <a href={`#/class/${id}/pair/${index}`}>{pair.a} and {pair.b}</a> {pair.score.toFixed(2)}
                {status !== "none" && ` (${STATUS[status]})`}
              </span>
            );
          })}
          {inside.length > LISTED && <span>and {plural(inside.length - LISTED, "more link")}</span>}
        </p>
      </div>
      <Timeline number={number} members={members} times={times} />
    </li>
  );
}

function Timeline({ number, members, times }: { number: number; members: string[]; times: Map<string, string | null> }) {
  const known = members.flatMap((name) => (times.get(name) ? [{ name, at: Date.parse(times.get(name)!) }] : [])).sort((x, y) => x.at - y.at);
  if (known.length < 2) return null;
  const [from, to] = [known[0].at, known.at(-1)!.at];
  return (
    <div className="timeline" role="group" aria-label={`Submission times of group ${number}`}>
      <div className="track" aria-hidden="true">
        {known.map((k) => <i key={k.name} style={{ left: `${to === from ? 50 : ((k.at - from) / (to - from)) * 100}%` }} />)}
      </div>
      <p className="when">
        {known.slice(0, LISTED).map((k) => <span key={k.name}><b>{k.name}</b> {moment(times.get(k.name)!)}</span>)}
        {known.length > LISTED && <span>and {known.length - LISTED} more</span>}
      </p>
    </div>
  );
}
