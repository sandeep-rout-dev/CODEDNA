import { useMemo, useState } from "react";
import { pairKey, type PairSummary, type Submission } from "../engine/types";
import { isSource, languageOf } from "../intake/languages";
import type { Review } from "../store/db";
import type { Reviews } from "../store/useClass";
import { Search } from "../ui/classIcons";
import { heat } from "../ui/heat";
import { Right } from "../ui/icons";
import { Nothing } from "./Nothing";
import { STATUS } from "./words";

const PAGE = 100;

const SCORES = ["0", "0.30", "0.50", "0.70", "0.90"];

/** With a real minus sign, and never "-0.00". */
const signed = (n: number) => (Math.abs(n) < 0.005 ? "0.00" : n.toFixed(2).replace("-", "−"));

/** Pairs in the engine's order. `index` is the position in the whole list. */
export function PairTable({ id, pairs, reviews, submissions, filters = false, among = "pair", noteOf }: {
  id: string; pairs: { pair: PairSummary; index: number }[]; reviews: Reviews; submissions: Submission[];
  /** For the full list, which can be narrowed. */
  filters?: boolean;
  /** Which list the numbers belong to: see Among in pages/Pair.tsx. */
  among?: "pair" | "earlier";
  /** Something to say about a pair, under its names. */
  noteOf?(pair: PairSummary): string | null;
}) {
  const [language, setLanguage] = useState("any");
  const [least, setLeast] = useState("0");
  const languages = useMemo(() => new Map(submissions.map((s) =>
    [s.name, [...new Set(s.files.filter((f) => isSource(f.path)).map((f) => languageOf(f.path)!))].sort().join(" and ")])), [submissions]);
  const known = [...new Set(languages.values())].filter(Boolean).sort();
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<Review["status"] | "all">("all");
  const [shown, setShown] = useState(PAGE);
  const statusOf = (p: PairSummary) => reviews[pairKey(p.a, p.b)]?.status ?? "none";
  const [x, y] = [(p: PairSummary) => languages.get(p.a), (p: PairSummary) => languages.get(p.b)];
  const found = useMemo(() => {
    const wanted = search.trim().toLowerCase();
    return pairs.filter(({ pair }) =>
      pair.score >= Number(least) &&
      (language === "any" || (language === "two" ? x(pair) !== y(pair) : x(pair) === language && y(pair) === language)) &&
      (status === "all" || statusOf(pair) === status) &&
      (!wanted || pair.a.toLowerCase().includes(wanted) || pair.b.toLowerCase().includes(wanted)));
  }, [pairs, reviews, search, status, language, least, languages]);
  const showAll = () => {
    setSearch("");
    setStatus("all");
    setLanguage("any");
    setLeast("0");
  };

  return (
    <>
      {filters && (
        <div className="filters">
          <label><span>Search by name</span>
            <span className="search"><Search size={17} /><input type="search" value={search} onChange={(e) => setSearch(e.target.value)} /></span>
          </label>
          <label><span>Show</span>
            <select value={status} onChange={(e) => setStatus(e.target.value as typeof status)}>
              <option value="all">Any mark</option>
              {Object.entries(STATUS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </label>
          {known.length > 1 && (
            <label><span>Languages</span>
              <select value={language} onChange={(e) => setLanguage(e.target.value)}>
                <option value="any">Any language</option>
                <option value="two">Two languages</option>
                {known.map((l) => <option key={l} value={l}>{l} only</option>)}
              </select>
            </label>
          )}
          <label><span>Score</span>
            <select value={least} onChange={(e) => setLeast(e.target.value)}>
              {SCORES.map((s) => <option key={s} value={s}>{s === "0" ? "Any score" : `${s} or more`}</option>)}
            </select>
          </label>
        </div>
      )}
      {found.length > 0 ? (
        // On a phone each row becomes a block, and some browsers then forget that it is a table: hence the roles.
        <table className="pairs" role="table">
          <thead role="rowgroup">
            <tr role="row">
              <th role="columnheader" scope="col">Pair</th>
              <th role="columnheader" scope="col">Score</th>
              <th role="columnheader" scope="col" className="number">Stands out by</th>
              <th role="columnheader" scope="col">Your mark</th>
            </tr>
          </thead>
          <tbody role="rowgroup">
            {found.slice(0, shown).map(({ pair, index }) => (
              <tr key={index} role="row">
                <td role="cell" className="who">
                  <a href={`#/class/${id}/${among}/${index}`}>{pair.a} and {pair.b}<Right size={15} /></a>
                  {known.length > 1 && <span className="written">{x(pair) === y(pair) ? x(pair) : `${x(pair)} and ${y(pair)}`}</span>}
                  {noteOf?.(pair) && <span className="written">{noteOf(pair)}</span>}
                </td>
                <td role="cell" className="score">
                  <span>{pair.score.toFixed(2)}</span>
                  <i className="bar" aria-hidden="true"><i style={{ width: `${pair.score * 100}%`, background: heat(pair.score) }} /></i>
                </td>
                <td role="cell" className="number above">{pair.standout === null ? "–" : signed(pair.standout)}</td>
                <td role="cell"><span className={`mark ${statusOf(pair)}`}>{STATUS[statusOf(pair)]}</span></td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <Nothing icon={<Search size={22} />}>
          <p>No pairs match.</p>
          <button type="button" onClick={showAll}>Show all pairs</button>
        </Nothing>
      )}
      {found.length > shown && (
        <p className="more">
          <button type="button" onClick={() => setShown(shown + PAGE)}>
            Show more ({(found.length - shown).toLocaleString("en")} left)
          </button>
        </p>
      )}
    </>
  );
}
