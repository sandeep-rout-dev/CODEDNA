import { useMemo, useState } from "react";
import { pairKey, type PairSummary } from "../engine/types";
import type { Review } from "../store/db";
import type { Reviews } from "../store/useClass";
import { STATUS } from "./words";

const PAGE = 100;

/** Pairs in the engine's order. `index` is the position in the whole list. */
export function PairTable({ id, pairs, reviews, filters = false }: {
  id: string; pairs: { pair: PairSummary; index: number }[]; reviews: Reviews; filters?: boolean;
}) {
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<Review["status"] | "all">("all");
  const [shown, setShown] = useState(PAGE);
  const statusOf = (p: PairSummary) => reviews[pairKey(p.a, p.b)]?.status ?? "none";
  const found = useMemo(() => {
    const wanted = search.trim().toLowerCase();
    return pairs.filter(({ pair }) =>
      (status === "all" || statusOf(pair) === status) &&
      (!wanted || pair.a.toLowerCase().includes(wanted) || pair.b.toLowerCase().includes(wanted)));
  }, [pairs, reviews, search, status]);

  return (
    <>
      {filters && (
        <div className="filters">
          <label>Search by name <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} /></label>
          <label>Show{" "}
            <select value={status} onChange={(e) => setStatus(e.target.value as typeof status)}>
              <option value="all">Any mark</option>
              {Object.entries(STATUS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </label>
        </div>
      )}
      <div className="scroll">
        <table>
          <thead>
            <tr>
              <th scope="col">Pair</th>
              <th scope="col" className="number">Score</th>
              <th scope="col" className="number">Stands out by</th>
              <th scope="col">Your mark</th>
            </tr>
          </thead>
          <tbody>
            {found.slice(0, shown).map(({ pair, index }) => (
              <tr key={index}>
                <td><a href={`#/class/${id}/pair/${index}`}>{pair.a} and {pair.b}</a></td>
                <td className="number">{pair.score.toFixed(2)}</td>
                <td className="number">{pair.standout === null ? "–" : pair.standout.toFixed(2)}</td>
                <td><span className={`mark ${statusOf(pair)}`}>{STATUS[statusOf(pair)]}</span></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!found.length && <p className="quiet">No pairs match.</p>}
      {found.length > shown && (
        <button type="button" onClick={() => setShown(shown + PAGE)}>
          Show more ({(found.length - shown).toLocaleString("en")} left)
        </button>
      )}
    </>
  );
}
