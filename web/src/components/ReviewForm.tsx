import { useEffect, useRef, useState } from "react";
import type { Review, ReviewChange } from "../store/db";
import { STATUS } from "./words";

const WAIT = 500; // ms after typing stops

/** The teacher's mark and note for one pair. Give it a `key` per pair. */
export function ReviewForm({ review, onSave }: {
  review: Review | undefined; onSave(change: ReviewChange): void;
}) {
  const [status, setStatus] = useState(review?.status ?? "none");
  const [note, setNote] = useState(review?.note ?? "");
  const saved = useRef(note); // the note's text when this tab last saved or received it
  const typing = useRef<{ note: string; timer: number } | null>(null);
  const sent = useRef(""); // when this tab last saved: older news must not undo it
  const save = useRef(onSave);
  save.current = (change) => {
    sent.current = new Date().toISOString();
    onSave(change);
  };

  const flush = () => {
    if (!typing.current) return;
    clearTimeout(typing.current.timer);
    const latest = typing.current.note;
    typing.current = null;
    save.current({ note: latest, was: [saved.current] });
    saved.current = latest;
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

  useEffect(() => { // saved, here or in another tab
    if (!review || review.updatedAt < sent.current) return;
    setStatus(review.status);
    if (typing.current) return; // never change text under the teacher's hands
    setNote(review.note);
    saved.current = review.note;
  }, [review]);

  const type = (text: string) => {
    setNote(text);
    if (typing.current) clearTimeout(typing.current.timer);
    typing.current = { note: text, timer: window.setTimeout(flush, WAIT) };
  };

  return (
    <section className="card review" aria-label="Your review">
      <fieldset>
        <legend>Your review</legend>
        {(Object.keys(STATUS) as Review["status"][]).map((value) => (
          <label key={value}>
            <input type="radio" name="status" checked={status === value}
                   onChange={() => { setStatus(value); save.current({ status: value }); }} /> {STATUS[value]}
          </label>
        ))}
      </fieldset>
      <label>Notes
        <textarea rows={3} value={note} onChange={(e) => type(e.target.value)} onBlur={flush} />
      </label>
    </section>
  );
}
