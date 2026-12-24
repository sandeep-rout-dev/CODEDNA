/** Signing up and logging in, with Google or GitHub. Where accounts are off, the build leaves this out: see vite.config.ts. */
import { useEffect, useId, useRef, useState } from "react";
import { type Provider, signIn } from "../account/account";
import { Close, GitHub, Google, Lock } from "../ui/icons";
import { PageStrand } from "../ui/PageStrand";
import { anythingWritten } from "../ui/written";

export type Asking = "sign up" | "log in";

export function AccountWindow({ asking, says = null, onAsk, onClose }: {
  asking: Asking | null;
  /** Why signing in didn't work, for someone who has just come back. */
  says?: string | null;
  onAsk(next: Asking): void; onClose(): void;
}) {
  const box = useRef<HTMLDialogElement>(null);
  const id = useId();
  const [said, setSaid] = useState(says);
  const [busy, setBusy] = useState(false);
  const opened = useRef(false);
  useEffect(() => {
    if (asking && !box.current!.open) box.current!.showModal();
    if (!asking && box.current!.open) box.current!.close();
    if (opened.current || !asking) setSaid(null); // what is said on arrival stays until something is chosen
    opened.current = true;
  }, [asking]);

  const start = async (provider: Provider) => {
    setSaid(null);
    setBusy(true);
    try {
      await signIn(provider);
    } catch (error) {
      setSaid((error as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const joining = asking !== "log in";
  return (
    <dialog className="account" ref={box} aria-labelledby={id} onClose={onClose}
            onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="ribbon flooded tint-amber">{asking && <PageStrand name="CodeDNA" tint="amber" className="lying" />}</div>
      <div className="inside">
        <h2 id={id}>{joining ? "Create your account" : "Welcome back"}</h2>
        <p className="quiet">
          {joining ? "Already have one?" : "New here?"}{" "}
          <button type="button" className="link" onClick={() => onAsk(joining ? "log in" : "sign up")}>
            {joining ? "Log in" : "Create an account"}
          </button>
        </p>
        <button type="button" disabled={busy} onClick={() => void start("google")}><Google />Continue with Google</button>
        <button type="button" disabled={busy} onClick={() => void start("github")}><GitHub />Continue with GitHub</button>
        <p role="status" className="said">{said ?? (busy ? "One moment…" : "")}</p>
        {asking && anythingWritten() && <p className="quiet">This leaves the page for a moment. Programs you typed or pasted here will be gone.</p>}
        <p className="safe"><Lock /><span>No password to remember. Your students' code stays in this browser, with or without an account.</span></p>
        <button type="button" className="link without" onClick={onClose}>Continue without an account</button>
        <button type="button" className="close" aria-label="Close" onClick={onClose}><Close /></button>
      </div>
    </dialog>
  );
}
