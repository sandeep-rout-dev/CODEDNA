import { useEffect, useRef, useState } from "react";
import type { Review } from "../store/db";
import { STATUS } from "./words";

type Mark = Pick<Review, "status" | "note">;
const WAIT = 500; // ms after typing stops

/** The teacher's mark and note for one pair. Give it a `key` per pair. */
export function ReviewForm({ review, onSave }: { review: Mark | undefined; onSave(mark: Mark): void }) {
  const [mark, setMark] = useState<Mark>({ status: review?.status ?? "none", note: review?.note ?? "" });
  const pending = useRef<{ mark: Mark; timer: number } | null>(null);
  const save = useRef(onSave);
  save.current = onSave;

  const flush = () => {
    if (!pending.current) return;
    clearTimeout(pending.current.timer);
    const { mark: latest } = pending.current;
    pending.current = null;
    save.current(latest);
  };
  useEffect(() => {
    const hide = () => document.visibilityState === "hidden" && flush();
    document.addEventListener("visibilitychange", hide); // the tab may be closed next
    window.addEventListener("pagehide", flush);
    return () => {
      document.removeEventListener("visibilitychange", hide);
      window.removeEventListener("pagehide", flush);
      flush();
    };
  }, []);

  const change = (next: Mark, wait: number) => {
    setMark(next);
    if (pending.current) clearTimeout(pending.current.timer);
    pending.current = { mark: next, timer: window.setTimeout(flush, wait) };
    if (!wait) flush();
  };

  return (
    <section className="card review" aria-label="Your review">
      <fieldset>
        <legend>Your review</legend>
        {(Object.keys(STATUS) as Review["status"][]).map((status) => (
          <label key={status}>
            <input type="radio" name="status" checked={mark.status === status} onChange={() => change({ ...mark, status }, 0)} /> {STATUS[status]}
          </label>
        ))}
      </fieldset>
      <label>Notes
        <textarea rows={3} value={mark.note} onChange={(e) => change({ ...mark, note: e.target.value }, WAIT)} onBlur={flush} />
      </label>
    </section>
  );
}
