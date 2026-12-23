/** The bar at the top of every page: all tools in a menu, the other pages, the theme and the account. */
import { type PointerEvent, useEffect, useRef, useState } from "react";
import { Down, Menu, Moon, Right, Sun } from "../ui/icons";
import type { Theme } from "../ui/theme";
import { type Tool, TOOLS } from "../ui/tools";
import { AccountWindow, type Asking } from "./Account";

export const PAGES = ["Benchmarks", "Docs", "About", "Privacy"].map((name) => ({ name, path: `/${name.toLowerCase()}` }));

export function Header({ route, tool, theme, onTheme, accounts = true }: {
  route: string; tool: Tool | undefined; theme: Theme; onTheme(): void;
  /** For tests: what a site without accounts shows. */
  accounts?: boolean;
}) {
  const offered = __ACCOUNTS__ && accounts; // where it is off, the build leaves the whole window out
  const [open, setOpen] = useState<"tools" | "pages" | null>(null);
  const [asking, setAsking] = useState<Asking | null>(null);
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

  const press = (menu: "tools" | "pages", button: HTMLButtonElement) => {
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
  const themeName = theme === "dark" ? "Switch to light theme" : "Switch to dark theme";
  const themeIcon = theme === "dark" ? <Sun /> : <Moon />;

  return (
    <header className="site-head" ref={head}>
      <div className="row">
        <a className="brand" href="#/" onClick={close}><img src="/icon.svg" alt="" width="32" height="32" />CodeDNA</a>
        <nav className="pages" aria-label="Main">
          <div className="tools-drop" onPointerEnter={(e) => over(e, true)} onPointerLeave={(e) => over(e, false)}
               onBlur={(e) => e.relatedTarget && !e.currentTarget.contains(e.relatedTarget) && close()}>
            <button type="button" className={`tools-button${tool ? " here" : ""}`} aria-expanded={open === "tools"} aria-controls="tools-menu"
                    onClick={(e) => press("tools", e.currentTarget)}>Tools<Down size={15} /></button>
            {open === "tools" && (
              <div className="mega" id="tools-menu">
                {TOOLS.map((t) => (
                  <a key={t.id} href={`#${t.path}`} className={`tint-${t.tint}`} onClick={close}>
                    <span className="tool-icon">{t.icon}</span><span><b>{t.label}</b> {t.blurb}</span>
                  </a>
                ))}
                <a href="#/class/sample" className="to-sample tint-violet" onClick={close}>
                  <span className="tool-icon"><Right /></span><span><b>Try a sample class</b> Seventeen invented students, ready to look at.</span>
                </a>
              </div>
            )}
          </div>
          {pages}
        </nav>
        <span className="grow" />
        <button type="button" className="icon theme" onClick={onTheme} aria-label={themeName}>{themeIcon}</button>
        {offered ? (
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
              {TOOLS.map((t) => (
                <a key={t.id} href={`#${t.path}`} className={`tint-${t.tint}`} aria-current={t.id === tool?.id ? "page" : undefined} onClick={close}>
                  <span className="tool-icon">{t.icon}</span>{t.label}
                </a>
              ))}
              <hr />
              {pages}
              <hr />
              <button type="button" onClick={onTheme}>{themeIcon}{themeName}</button>
              {offered && <button type="button" onClick={() => { opener.current?.focus(); close(); setAsking("log in"); }}>Log in</button>}
            </nav>
          )}
        </div>
      </div>
      {offered && <AccountWindow asking={asking} onAsk={setAsking} onClose={() => setAsking(null)} />}
    </header>
  );
}
