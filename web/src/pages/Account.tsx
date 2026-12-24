/** A person's account: who they are here, what is kept, and the way out. */
import { useEffect, useState } from "react";
import { COMPANY, deleteAccount, keptTemplates, logOut, look, myData, type Person, useAccount } from "../account/account";
import { Confirm } from "../components/Confirm";
import { saveAs } from "../components/saveAs";
import { plural } from "../components/words";
import type { Template } from "../store/db";
import { initial } from "../ui/initial";
import { NameStrip } from "../ui/NameStrip";
import { State, ToolHead } from "../ui/ToolPage";

export function Account() {
  const now = useAccount();
  return (
    <div className="my-account">
      <ToolHead title="Your account" subtitle="Your templates, on every computer you log in on. Your students' code is never part of it." />
      <section className={now.is === "in" ? "profile" : "panel"} aria-label="Account">
        {now.is === "asking" && <State kind="loading">Opening your account…</State>}
        {now.is === "down" && (
          <>
            <State kind="error">Your account can't be reached right now. Every tool still works.</State>
            <button type="button" onClick={() => void look()}>Try again</button>
          </>
        )}
        {now.is === "out" && <p>You aren't logged in. Use <b>Log in</b> or <b>Sign up</b> at the top of the page. Every tool works without an account.</p>}
        {now.is === "in" && <Mine person={now.person} />}
      </section>
    </div>
  );
}

function Mine({ person }: { person: Person }) {
  const [templates, setTemplates] = useState<Template[] | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [asking, setAsking] = useState(false); // whether the account may be deleted
  useEffect(() => void keptTemplates().then(setTemplates, (e: Error) => setProblem(e.message)), []);

  const attempt = async (work: () => Promise<unknown>) => {
    setProblem(null);
    setBusy(true);
    try {
      await work();
    } catch (error) {
      setProblem((error as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      <div className="who">
        <span className="initial" aria-hidden="true">{initial(person)}</span>
        <p><b>{person.name}</b><span>{person.email}</span><span>Logged in with {COMPANY[person.with]}</span></p>
        <NameStrip name={person.name} />
      </div>
      <div className="panel">
        <h2>Templates in your account</h2>
        {templates?.length === 0 && <p>None yet. On the <a href="#/tools/templates">Templates page</a>, choose <b>Keep in my account</b> beside one.</p>}
        {!!templates?.length && (
          <>
            <ul>{templates.map((t) => <li key={t.id}><b>{t.name}</b> <span className="quiet">{plural(t.files.length, "file")}</span></li>)}</ul>
            <progress max={20} value={templates.length} aria-label="Templates used" />
            <p>{templates.length} of 20. <a href="#/tools/templates">Rename or remove them on the Templates page</a>.</p>
          </>
        )}
        {!templates && !problem && <State kind="loading">Reading your templates…</State>}
        {problem && <State kind="error">{problem}</State>}
        <div className="actions">
          <button type="button" disabled={busy} onClick={() => void attempt(async () =>
            saveAs(new TextEncoder().encode(await myData()), "codedna-account.json", "application/json"))}>Download my data</button>
          <button type="button" disabled={busy} onClick={() => void attempt(logOut)}>Log out</button>
          <button type="button" className="danger" disabled={busy} onClick={() => setAsking(true)}>Delete my account</button>
          {asking && (
            <Confirm question="Delete your account, with every template in it? This can't be undone. What is saved in this browser stays."
                     yes="Delete the account" no="Keep it" onNo={() => setAsking(false)}
                     onYes={() => { setAsking(false); void attempt(deleteAccount); }} />
          )}
        </div>
      </div>
    </>
  );
}
