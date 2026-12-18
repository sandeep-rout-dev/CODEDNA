import { useEffect, useRef } from "react";
import { Broken } from "./components/Broken";
import { Benchmarks } from "./pages/Benchmarks";
import { Home } from "./pages/Home";
import { NewClass } from "./pages/NewClass";
import { Pair } from "./pages/Pair";
import { Report } from "./pages/Report";
import { Results } from "./pages/Results";
import { useRoute } from "./route";
import { Similarity } from "./tools/Similarity";
import { unsavedWork } from "./store/db";
import { useTheme } from "./ui/theme";
import { toolAt, TOOLS } from "./ui/tools";

/** A tool whose page is not built yet. */
function Planned({ label, blurb }: { label: string; blurb: string }) {
  return <><h1>{label}</h1><p className="lead">{blurb}</p></>;
}

function page(route: string) {
  if (route === "/") return <Home />;
  if (route === "/benchmarks") return <Benchmarks />;
  if (route === "/new" || route === "/tools/batch") return <NewClass />;
  if (route === "/tools/similarity") return <Similarity key="same" mode="same" />;
  if (route === "/tools/cross-language") return <Similarity key="cross" mode="cross" />;
  const tool = toolAt(route);
  if (tool) return <Planned label={tool.label} blurb={tool.blurb} />;
  const [, kind, id, ...rest] = route.split("/");
  if (kind === "class" && id && !rest.length) return <Results key={id} id={id} />;
  if (kind === "class" && id && rest[0] === "pair" && rest.length === 2)
    return <Pair key={id} id={id} index={Number(rest[1])} />;
  if (kind === "class" && id && rest[0] === "pair" && rest[2] === "report" && rest.length === 3)
    return <Report key={route} id={id} index={Number(rest[1])} />;
  return (
    <>
      <h1>Page not found</h1>
      <p><a href="#/">Go to the start page</a></p>
    </>
  );
}

export function App() {
  const route = useRoute();
  const { theme, toggle } = useTheme();
  const tool = toolAt(route === "/new" ? "/tools/batch" : route);
  const main = useRef<HTMLElement>(null);
  const first = useRef(true);
  useEffect(() => {
    if (!first.current) {
      window.scrollTo?.(0, 0);
      main.current?.focus({ preventScroll: true });
    }
    first.current = false;
  }, [route]);

  useEffect(() => {
    const warn = (event: BeforeUnloadEvent) => unsavedWork() && event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, []);

  return (
    <>
      <a className="skip" href="#content" onClick={(e) => { e.preventDefault(); main.current?.focus(); }}>
        Skip to the content
      </a>
      <header className="site">
        <a className="brand" href="#/"><img src="/icon.svg" alt="" width="28" height="28" /> CodeDNA</a>
        <nav aria-label="Main">
          <a href={`#${TOOLS[0].path}`} aria-current={tool ? "true" : undefined}>Tools</a>
          <a href="#/benchmarks">Benchmarks</a>
          <a href="#/docs">Docs</a>
          <a href="#/about">About</a>
          <a href="#/privacy">Privacy</a>
        </nav>
        <button type="button" className="theme" onClick={toggle}
                aria-label={theme === "dark" ? "Switch to light theme" : "Switch to dark theme"}>
          {theme === "dark" ? <Sun /> : <Moon />}
        </button>
      </header>
      {tool && (
        <nav className="tools" aria-label="Tools">
          {TOOLS.map((t) => (
            <a key={t.id} href={`#${t.path}`} aria-current={t.id === tool.id ? "page" : undefined}>
              {t.icon}<span className="short" aria-hidden="true">{t.short}</span><span className="hidden">{t.label}</span>
            </a>
          ))}
        </nav>
      )}
      <main id="content" ref={main} tabIndex={-1}><Broken route={route}>{page(route)}</Broken></main>
      <footer className="site">
        <p>Scores are a reason to look, not a finding. A person decides.</p>
        <p><a href="/vendor/third-party.txt">Software used</a></p>
      </footer>
    </>
  );
}

const Sun = () => (
  <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
    <circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5L19 19M5 19l1.5-1.5M17.5 6.5L19 5" />
  </svg>
);
const Moon = () => (
  <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
    <path d="M21 13A9 9 0 1 1 11 3a7 7 0 0 0 10 10z" />
  </svg>
);
