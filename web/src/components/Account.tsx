/**
 * Signing up and logging in. The site has no server yet that could do it, so the published site
 * doesn't show this: see `__ACCOUNTS__` in vite.config.ts.
 */
import { type FormEvent, useEffect, useId, useRef, useState } from "react";
import { Close, GitHub, Google, Lock, Mail } from "../ui/icons";

export type Asking = "sign up" | "log in";

export function AccountWindow({ asking, onAsk, onClose }: {
  asking: Asking | null; onAsk(next: Asking): void; onClose(): void;
}) {
  const box = useRef<HTMLDialogElement>(null);
  const id = useId();
  const [said, setSaid] = useState("");
  useEffect(() => {
    if (asking && !box.current!.open) box.current!.showModal();
    if (!asking && box.current!.open) box.current!.close();
    setSaid("");
  }, [asking]);

  const start = (event?: FormEvent) => {
    event?.preventDefault();
    setSaid("Signing in isn't connected yet. Every tool works without an account.");
  };
  const joining = asking !== "log in";
  return (
    <dialog className="account" ref={box} aria-labelledby={id} onClose={onClose}
            onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="inside">
        <h2 id={id}>{joining ? "Create your account" : "Welcome back"}</h2>
        <p className="quiet">
          {joining ? "Already have one?" : "New here?"}{" "}
          <button type="button" className="link" onClick={() => onAsk(joining ? "log in" : "sign up")}>
            {joining ? "Log in" : "Create an account"}
          </button>
        </p>
        <button type="button" onClick={() => start()}><Google />Continue with Google</button>
        <button type="button" onClick={() => start()}><GitHub />Continue with GitHub</button>
        <p className="or">or</p>
        <form onSubmit={start}>
          <label>Email
            <input type="email" required autoComplete="email" placeholder="you@school.edu" />
          </label>
          <button type="submit" className="main"><Mail />Email me a sign-in link</button>
        </form>
        {said && <p className="notice" role="status">{said}</p>}
        <p className="safe"><Lock /><span>No password to remember. Your students' code stays in this browser, with or without an account.</span></p>
        <button type="button" className="link without" onClick={onClose}>Continue without an account</button>
        <button type="button" className="close" aria-label="Close" onClick={onClose}><Close /></button>
      </div>
    </dialog>
  );
}
