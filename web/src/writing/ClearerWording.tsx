/**
 * Suggestions for clearer wording from an AI. The window shows the exact passage and who gets it, every
 * time, and only its button sends it. Nothing in the text changes until "Use" is pressed.
 */
import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useAccount } from "../account/account";
import { plural } from "../components/words";
import { privacyCheck } from "../online/lines";
import { Close } from "../ui/icons";
import { A_DAY, askForWording, COMPANY_ASKED, MOST_WORDS, passageOf, placeOf, type Sentence, type Suggestion, tooLong, wordsIn } from "./clearer";
import type { English } from "./types";

const check = privacyCheck("", []);

export function ClearerWording({ text, english, selected, onUse }: {
  text: string; english: English; selected(): { from: number; to: number }; onUse(from: number, to: number, words: string): void;
}) {
  const [asking, setAsking] = useState<Sentence[] | null>(null);
  const [found, setFound] = useState<Suggestion[] | null>(null);
  const [left, setLeft] = useState<number | null>(null);
  const [said, setSaid] = useState("");
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const opener = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLElement>(null);
  const close = () => {
    setAsking(null);
    opener.current?.focus();
  };
  const send = async (passage: Sentence[]) => {
    close();
    setBusy(true);
    setProblem(null);
    setFound(null);
    setSaid("");
    try {
      const { suggestions, left: rest } = await askForWording(passage, english);
      setFound(suggestions);
      setLeft(rest);
    } catch (error) {
      setProblem((error as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const settle = (s: Suggestion, use: boolean) => {
    const at = use ? placeOf(text, s) : null;
    if (at !== null) onUse(at, at + s.old.length, s.better);
    setFound((all) => all!.filter((x) => x !== s).map((x) => (at !== null && x.from > at ? { ...x, from: x.from + s.better.length - s.old.length } : x)));
    setSaid(!use ? "Kept yours." : at === null ? "You have changed that sentence since, so it was left alone." : "Changed.");
    list.current?.focus(); // the pressed button is gone
  };
  return (
    <>
      <button ref={opener} type="button" disabled={!text.trim() || busy} onClick={() => setAsking(passageOf(text, selected()))}>{busy ? "Waiting for suggestions…" : "Suggest clearer wording"}</button>
      {asking && createPortal(<Window passage={asking} left={left} onSend={() => void send(asking)} onClose={close} />, document.body)}
      <p className="sr-text" role="status">{busy ? "Waiting for suggestions" : said}</p>
      {problem && <p className="notice" role="alert">{problem}</p>}
      {found && (
        <section className="clearer" ref={list} tabIndex={-1} aria-label="Suggestions for clearer wording">
          <p role="status"><b>{found.length ? plural(found.length, "suggestion") : said ? "No suggestions left to look at." : `${COMPANY_ASKED}'s AI had nothing to change. That doesn't mean there is no mistake.`}</b>{left !== null && ` ${left} of ${A_DAY} left today.`}</p>
          {found.length > 0 && <p className="quiet">An AI can change what you meant, so read each one. Many courses don't allow AI help: check your course's rules first.</p>}
          <ul>
            {found.map((s) => (
              <li key={`${s.from} ${s.old}`}>
                <p><span className="sr-text">Yours: </span><s>{s.old}</s></p>
                <p><span className="sr-text">Suggested: </span>{s.better}</p>
                <div className="actions">
                  <button type="button" className="small" aria-label={`Use: ${s.better}`} onClick={() => settle(s, true)}>Use</button>
                  <button type="button" className="small text" aria-label={`Keep mine: ${s.old}`} onClick={() => settle(s, false)}>Keep mine</button>
                </div>
              </li>
            ))}
          </ul>
          {said && <p className="quiet" aria-hidden="true">{said}</p>}
        </section>
      )}
    </>
  );
}

function Window({ passage, left, onSend, onClose }: { passage: Sentence[]; left: number | null; onSend(): void; onClose(): void }) {
  const id = useId();
  const box = useRef<HTMLDialogElement>(null);
  const known = useAccount();
  useEffect(() => box.current!.showModal(), []);
  const long = tooLong(passage);
  const warnings = [...new Set(passage.flatMap((s) => check(s.text) ?? []))];
  return (
    <dialog className="find-window" ref={box} aria-labelledby={id} onClose={onClose} onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="inside">
        <h2 id={id}>{known.is === "in" ? "Send this passage to an AI?" : "Suggestions need an account"}</h2>
        {known.is !== "in" ? (
          <>
            <p>{known.is === "out" ? "Each suggestion costs a little, so they are only for people who are logged in. It is free for you."
              : "Your account can't be reached right now. The spelling and grammar check still works."}</p>
            {known.is === "out" && <p><b>Copy your text first:</b> logging in leaves this page, and your text is not kept. Then use <b>Log in</b> at the top of the page.</p>}
            <div className="actions"><button type="button" className="main" onClick={onClose}>Back to my text</button></div>
          </>
        ) : long ? (
          <>
            <p>{`This is ${plural(wordsIn(passage), "word")}. At most ${MOST_WORDS} words, or about a page, can be sent at a time. Mark a shorter passage in your text first.`}</p>
            <div className="actions"><button type="button" className="main" onClick={onClose}>Back to my text</button></div>
          </>
        ) : (
          <>
            <section className="goes" aria-label="What is sent">
              <h3>{`This is sent: ${plural(wordsIn(passage), "word")}`}</h3>
              <pre tabIndex={0}>{passage.map((s) => s.text).join("\n")}</pre>
              <p>{`It goes through CodeDNA's server and Vercel to ${COMPANY_ASKED}, without your name. ${COMPANY_ASKED} says that it doesn't keep it or train its AI on it, and CodeDNA doesn't keep it either.`}</p>
            </section>
            {warnings.map((w) => <p key={w} className="warn">{w}. Is that meant to be sent?</p>)}
            <p>Leave out names and anything private. <b>Many courses don't allow AI help: check your course's rules first.</b></p>
            <div className="actions">
              <button type="button" className="main" onClick={onSend}>Send this passage</button>
              <button type="button" onClick={onClose}>Cancel</button>
              <span className="quiet">{left === null ? `Up to ${A_DAY} a day` : `${left} left today`}</span>
            </div>
          </>
        )}
        <button type="button" className="close" aria-label="Close" onClick={onClose}><Close /></button>
      </div>
    </dialog>
  );
}
