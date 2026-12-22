import { useMemo, useState } from "react";
import { pairKey, type PairSummary, type Submission } from "../engine/types";
import { isSource, languageOf } from "../intake/languages";
import type { Review } from "../store/db";
import type { Reviews } from "../store/useClass";
import { STATUS } from "./words";

const PAGE = 100;

const SCORES = ["0", "0.30", "0.50", "0.70", "0.90"];

/** Pairs in the engine's order. `index` is the position in the whole list. */
export function PairTable({ id, pairs, reviews, submissions }: {
  id: string; pairs: { pair: PairSummary; index: number }[]; reviews: Reviews;
  /** Given for the full list, which can be narrowed. */
  submissions?: Submission[];
}) {
  const filters = submissions !== undefined;
  const [language, setLanguage] = useState("any");
  const [least, setLeast] = useState("0");
  const languages = useMemo(() => new Map((submissions ?? []).map((s) =>
    [s.name, [...new Set(s.files.filter((f) => isSource(f.path)).map((f) => languageOf(f.path)!))].sort().join(" and ")])), [submissions]);
  const known = [...new Set(languages.values())].filter(Boolean).sort();
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<Review["status"] | "all">("all");
  const [shown, setShown] = useState(PAGE);
  const statusOf = (p: PairSummary) => reviews[pairKey(p.a, p.b)]?.status ?? "none";
  const found = useMemo(() => {
    const wanted = search.trim().toLowerCase();
    const [x, y] = [(p: PairSummary) => languages.get(p.a), (p: PairSummary) => languages.get(p.b)];
    return pairs.filter(({ pair }) =>
      pair.score >= Number(least) &&
      (language === "any" || (language === "two" ? x(pair) !== y(pair) : x(pair) === language && y(pair) === language)) &&
      (status === "all" || statusOf(pair) === status) &&
      (!wanted || pair.a.toLowerCase().includes(wanted) || pair.b.toLowerCase().includes(wanted)));
  }, [pairs, reviews, search, status, language, least, languages]);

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
          {known.length > 1 && (
            <label>Languages{" "}
              <select value={language} onChange={(e) => setLanguage(e.target.value)}>
                <option value="any">Any language</option>
                <option value="two">Two languages</option>
                {known.map((l) => <option key={l} value={l}>{l} only</option>)}
              </select>
            </label>
          )}
          <label>Score{" "}
            <select value={least} onChange={(e) => setLeast(e.target.value)}>
              {SCORES.map((s) => <option key={s} value={s}>{s === "0" ? "Any score" : `${s} or more`}</option>)}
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
