/**
 * Who is signed in, and the templates kept in their account. The server is asked only on a
 * browser where someone has signed in: everyone else's visit never reaches it.
 */
import { useSyncExternalStore } from "react";
import type { Template } from "../store/db";

export type Provider = "google" | "github";
export type Person = { name: string; email: string; with: Provider };
export type Account =
  | { is: "out" }
  | { is: "asking" } // someone signed in here before, and the server hasn't answered yet
  | { is: "down" } // the same, and the server can't be reached
  | { is: "in"; person: Person };

export const COMPANY: Record<Provider, string> = { google: "Google", github: "GitHub" };

const FLAG = "codedna-account"; // "yes" on a browser where someone is signed in; says nothing about who
const BACK = "codedna-back"; // the page to return to after signing in

let now: Account = { is: "out" };
const listeners = new Set<() => void>();
function set(next: Account) {
  now = next;
  if (next.is !== "in") kept = null;
  listeners.forEach((heard) => heard());
}
export const account = () => now;
export const useAccount = () => useSyncExternalStore((heard) => {
  listeners.add(heard);
  return () => listeners.delete(heard);
}, account);

function flag(on: boolean) {
  try {
    if (on) localStorage.setItem(FLAG, "yes");
    else localStorage.removeItem(FLAG);
  } catch {
    // storage can be blocked: they are then signed in for this visit only
  }
}
function flagged() {
  try {
    return localStorage.getItem(FLAG) === "yes";
  } catch {
    return false;
  }
}

/** The message is safe to show. `code` is what the server said. */
export class AccountError extends Error {
  code: string;
  constructor(message: string, code = "") {
    super(message);
    this.code = code;
  }
}

const SAYS: Record<string, string> = {
  "full": "Your account holds 20 templates. Remove one first.",
  "too big": "This template is too big for an account: 200 KB at most. It stays in this browser.",
  "not a template": "This template can't be kept in an account. It stays in this browser.",
  "signed out": "You are signed out. Log in again to use your account.",
};
const DOWN = "Your account can't be reached right now. Every tool still works.";

/** What to say when something other than an account doesn't work, and how long to wait for it. */
type Manner = { says: Record<string, string>; otherwise: string; patience: number };

export async function ask<T>(method: string, path: string, body?: unknown, { says, otherwise, patience }: Manner = { says: SAYS, otherwise: DOWN, patience: 20_000 }): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`/api/${path}`, {
      method, signal: AbortSignal.timeout(patience),
      ...(method === "GET" ? {} : { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body ?? {}) }),
    });
  } catch {
    throw new AccountError(otherwise);
  }
  const said = await response.json().catch(() => null);
  if (response.ok && said) return said as T;
  const code = String(said?.problem ?? said?.code ?? "");
  if (code === "signed out") {
    flag(false);
    set({ is: "out" });
  }
  throw new AccountError(says[code] ?? otherwise, code);
}

/** Leaves the page for Google or GitHub, which send the visitor back to where they were. */
export async function signIn(provider: Provider): Promise<void> {
  let url: string;
  try {
    ({ url } = await ask<{ url: string }>("POST", "auth/sign-in/social", { provider }));
  } catch {
    throw new AccountError("Signing in isn't working right now. Every tool still works.");
  }
  try {
    sessionStorage.setItem(BACK, window.location.hash);
  } catch {
    // they come back to the front page instead
  }
  leave.to(url);
}
/** In an object, so that tests can stay where they are. */
export const leave = { to: (url: string) => window.location.assign(url) };

const NOT_SIGNED_IN: Record<string, string> = {
  account_not_linked: "This email already has an account here. Try the other button.",
  access_denied: "You weren't signed in. Every tool works without an account.",
};

/**
 * Called once, when the site opens. Coming back from Google or GitHub, it puts the page back
 * and returns what to tell the visitor, if signing in didn't work.
 */
export function arrive(): string | null {
  const asked = new URLSearchParams(window.location.search);
  const how = asked.get("account");
  let says: string | null = null;
  if (how) {
    let back = "";
    try {
      back = sessionStorage.getItem(BACK) ?? "";
      sessionStorage.removeItem(BACK);
    } catch {
      // the front page, then
    }
    history.replaceState(null, "", `/${back}`);
    if (how === "in") flag(true);
    else says = NOT_SIGNED_IN[asked.get("error") ?? ""] ?? "Signing in didn't work. Please try again. Every tool works without an account.";
  }
  if (flagged()) void look();
  return says;
}

export async function look(): Promise<void> {
  set({ is: "asking" });
  try {
    set({ is: "in", person: await ask<Person>("GET", "account") });
  } catch (error) {
    if ((error as AccountError).code !== "signed out") set({ is: "down" });
  }
}

export async function logOut(): Promise<void> {
  await ask("POST", "auth/sign-out");
  flag(false);
  set({ is: "out" });
}

export async function deleteAccount(): Promise<void> {
  try {
    await ask("POST", "auth/delete-user");
  } catch (error) {
    if (/^SESSION/.test((error as AccountError).code))
      throw new AccountError("To be sure it's you, log out, log in again, and then delete the account.");
    throw error;
  }
  flag(false);
  set({ is: "out" });
}

/** Everything that is stored about this person, as text for a file. */
export const myData = async () => JSON.stringify(await ask("GET", "account/data"), null, 2);

// ---- templates --------------------------------------------------------------------

let kept: Promise<Template[]> | null = null;

/** The templates in the account; none for someone who isn't signed in. */
export function keptTemplates(): Promise<Template[]> {
  if (now.is !== "in") return Promise.resolve([]);
  if (!kept) {
    const asking = (kept = ask<{ templates: Template[] }>("GET", "templates").then((said) => said.templates));
    asking.catch(() => kept === asking && (kept = null)); // so that trying again can work
  }
  return kept;
}
export async function keepTemplate({ id, name, files, createdAt }: Template): Promise<void> {
  await ask("PUT", "templates", { id, name, files, createdAt });
  kept = null;
}
export async function dropTemplate(id: string): Promise<void> {
  await ask("DELETE", `templates/${id}`);
  kept = null;
}
