/** The bar at the top of every page: all tools in a menu, the other pages, the theme and the account. */
import { Fragment, type PointerEvent, type ReactNode, useEffect, useRef, useState } from "react";
import { Bars, Book, Dna, Down, Glow, Lock, Menu, Moon, Right, Sun } from "../ui/icons";
import { nextTheme, type Theme } from "../ui/theme";
import { type Group, type Tool, TOOLS } from "../ui/tools";
import type { Tint } from "../ui/world";
import { type Account, logOut, useAccount } from "../account/account";
import { initial } from "../ui/initial";
import { AccountWindow, type Asking } from "./Account";

export const PAGES: { name: string; path: string; tint: Tint; icon: ReactNode }[] = [
  { name: "Benchmarks", path: "/benchmarks", tint: "blue", icon: <Bars /> }, { name: "Docs", path: "/docs", tint: "violet", icon: <Book /> },
  { name: "About", path: "/about", tint: "pink", icon: <Dna /> }, { name: "Privacy", path: "/privacy", tint: "green", icon: <Lock /> },
];

const THEME_ICON = { light: <Sun />, dark: <Moon />, glow: <Glow /> };
const NOBODY: Account = { is: "out" };

/** One place to go, as a key in its own colour. They float in one after the other: `turn` says when. */
function Way({ turn, path, tint, icon, name, says, here = false, onGo }: {
  turn: number; path: string; tint: Tint; icon: ReactNode; name: string; says?: string; here?: boolean; onGo(): void;
}) {
  return (
    <a href={`#${path}`} className={`way tint-${tint}`} style={{ "--turn": turn } as object} aria-current={here ? "page" : undefined} onClick={onGo}>
      <span className="tool-icon">{icon}</span><b>{name}</b>{says && <> <span>{says}</span></>}
    </a>
  );
}

export function Header({ route, tool, theme, onTheme, said = null, accounts = true }: {
  route: string; tool: Tool | undefined; theme: Theme; onTheme(from: Element): void; said?: string | null;
  /** For tests: what a site without accounts shows. */
  accounts?: boolean;
}) {
  const offered = __ACCOUNTS__ && accounts; // where it is off, the build leaves the whole window out
  const [open, setOpen] = useState<"tools" | "pages" | "account" | null>(null);
  const [asking, setAsking] = useState<Asking | null>(said ? "log in" : null);
  const who = __ACCOUNTS__ ? useAccount() : NOBODY; // the same on every drawing of one build
  const [failed, setFailed] = useState<string | null>(null);
  const known = who.is === "in" ? who.person : null;
  const head = useRef<HTMLElement>(null);
  const opener = useRef<HTMLButtonElement | null>(null); // gets the focus back when Escape closes its menu
  const hover = useRef({ timer: 0, opened: false });
  const close = () => {
    clearTimeout(hover.current.timer); // or a menu that the mouse was about to open would come after all
    setOpen(null);
  };

  useEffect(close, [route]);
  useEffect(() => {
    if (!open) return;
    const outside = (event: Event) => !head.current!.contains(event.target as Node) && close();
    const escape = (event: KeyboardEvent) => { // also when the mouse opened it, and the focus is elsewhere
      if (event.key !== "Escape") return;
      if (head.current!.contains(document.activeElement)) opener.current?.focus();
      close();
    };
    document.addEventListener("keydown", escape);
    document.addEventListener("pointerdown", outside);
    document.addEventListener("focusin", outside);
    return () => {
      document.removeEventListener("keydown", escape);
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("focusin", outside);
    };
  }, [open]);
  useEffect(() => () => clearTimeout(hover.current.timer), []);

  const press = (menu: "tools" | "pages" | "account", button: HTMLButtonElement) => {
    clearTimeout(hover.current.timer);
    opener.current = button;
    const opened = hover.current.opened; // a mouse over the button has just opened it: the click keeps it open
    hover.current.opened = false;
    setOpen(open === menu && !opened ? null : menu);
  };
  const over = (event: PointerEvent, inside: boolean) => {
    if (event.pointerType !== "mouse") return;
    clearTimeout(hover.current.timer);
    hover.current.timer = window.setTimeout(() => {
      if (!inside && document.activeElement?.closest("#tools-menu")) return; // someone is in it with the keyboard
      hover.current.opened = inside && open !== "tools";
      setOpen(inside ? "tools" : null);
    }, inside ? 90 : 220);
  };
  const pages = PAGES.map(({ name, path }) => (
    <a key={path} href={`#${path}`} aria-current={route === path ? "page" : undefined} onClick={close}>{name}</a>
  ));
  const tools = (says: boolean) => (
    <>
      {(["Code", "Writing"] satisfies Group[]).map((group) => (
        <Fragment key={group}>
          <p className="ways-title">{group}</p>
          {TOOLS.map((t, i) => t.group === group && <Way key={t.id} turn={i} path={t.path} tint={t.tint} icon={t.icon} name={t.label} says={says ? t.blurb : undefined} here={t.id === tool?.id && !route.startsWith("/class/")} onGo={close} />)}
          {group === "Code" && <Way turn={TOOLS.length} path="/class/sample" tint="violet" icon={<Right />} name="Try a sample class" says={says ? "Seventeen invented students, ready to look at." : undefined} here={route === "/class/sample"} onGo={close} />}
        </Fragment>
      ))}
    </>
  );
  const themeName = `Switch to ${nextTheme(theme)} theme`;
  const themeIcon = THEME_ICON[nextTheme(theme)];

  return (
    <header className="site-head flooded" ref={head}>
      <div className="row">
        <a className="brand" href="#/" onClick={close}><img src="/icon.svg" alt="" width="32" height="32" />CodeDNA</a>
        <nav className="pages" aria-label="Main">
          <div className="tools-drop" onPointerEnter={(e) => over(e, true)} onPointerLeave={(e) => over(e, false)}
               onBlur={(e) => e.relatedTarget && !e.currentTarget.contains(e.relatedTarget) && close()}>
            <button type="button" className={`tools-button${tool ? " here" : ""}`} aria-expanded={open === "tools"} aria-controls="tools-menu"
                    onClick={(e) => press("tools", e.currentTarget)}>Tools<Down size={15} /></button>
            {open === "tools" && (
              <div className="mega ways" id="tools-menu">{tools(true)}</div>
            )}
          </div>
          {pages}
        </nav>
        <span className="grow" />
        <button type="button" className="icon theme" onClick={(e) => onTheme(e.currentTarget)} aria-label={themeName}>{themeIcon}</button>
        {offered && known ? (
          <div className="mine">
            <button type="button" className="initial" aria-label={`Your account, ${known.name}`} aria-expanded={open === "account"} aria-controls="account-menu"
                    onClick={(e) => { setFailed(null); press("account", e.currentTarget); }}>{initial(known)}</button>
            {open === "account" && (
              <div className="mine-menu" id="account-menu">
                <p><b>{known.name}</b><span>{known.email}</span></p>
                <a href="#/account" onClick={close}>Account</a>
                <button type="button" onClick={() => void logOut().then(close, (e: Error) => setFailed(e.message))}>Log out</button>
                {failed && <p role="alert">{failed}</p>}
              </div>
            )}
          </div>
        ) : offered && who.is === "asking" ? <span className="initial" aria-hidden="true" /> : offered ? (
          <>
            <button type="button" className="log-in" onClick={() => setAsking("log in")}>Log in</button>
            <button type="button" className="main sign-up" onClick={() => setAsking("sign up")}>Sign up<span>&nbsp;free</span></button>
          </>
        ) : <a className="button main" href="#/tools/similarity" onClick={close}>Start free</a>}
        <div className="phone-menu">
          <button type="button" className="icon" aria-label="Menu" aria-expanded={open === "pages"} aria-controls="pages-menu"
                  onClick={(e) => press("pages", e.currentTarget)}><Menu size={20} /></button>
          {open === "pages" && (
            <nav className="sheet" id="pages-menu" aria-label="All pages">
              <div className="ways">{tools(false)}</div>
              <div className="ways pages-too">
                {PAGES.map((p, i) => <Way key={p.path} {...p} turn={i + TOOLS.length + 1} here={route === p.path} onGo={close} />)}
              </div>
              <div className="rest">
                <button type="button" onClick={(e) => onTheme(e.currentTarget)}>{themeIcon}{themeName}</button>
                {offered && !known && <button type="button" onClick={() => { opener.current?.focus(); close(); setAsking("log in"); }}>Log in</button>}
              </div>
            </nav>
          )}
        </div>
      </div>
      {offered && <AccountWindow asking={asking} says={said} onAsk={setAsking} onClose={() => setAsking(null)} />}
    </header>
  );
}
