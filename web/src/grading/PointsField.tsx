import { type ReactNode, useEffect, useId, useState } from "react";
import { readPoints, show } from "./marks";

/** A box for points. What is typed is kept as soon as it is a number that fits; anything else is only pointed out. */
export function PointsField({ label, value, most, empty = true, placeholder, onChange, after }: {
  label: string; value: number | null; most: number;
  /** Whether it may be left empty. */
  empty?: boolean; placeholder?: string; onChange(points: number | null): void; after?: ReactNode;
}) {
  const id = useId();
  const [text, setText] = useState(value === null ? "" : show(value));
  const read = readPoints(text, most);
  const wrong = text.trim() === "" ? !empty : read === null;
  useEffect(() => { // changed elsewhere, such as in another tab
    if (value !== (text.trim() === "" ? null : read)) setText(value === null ? "" : show(value));
  }, [value]);
  return (
    <span className="mark-points">
      <input id={id} aria-label={label} inputMode="decimal" autoComplete="off" value={text} placeholder={placeholder} aria-invalid={wrong}
             aria-describedby={wrong ? `${id}-wrong` : undefined}
             onChange={(e) => {
               setText(e.target.value);
               const typed = e.target.value.trim();
               const points = readPoints(typed, most);
               if (typed === "" ? empty : points !== null) onChange(points);
             }}
             onBlur={() => wrong && setText(value === null ? "" : show(value))} />
      {after}
      {wrong && <span className="warn" id={`${id}-wrong`} role="alert">{`A number from 0 to ${show(most)}, with at most two decimals`}</span>}
    </span>
  );
}
