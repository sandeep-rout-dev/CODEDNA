import { lazy, Suspense, useEffect, useRef } from "react";
import { Broken } from "./components/Broken";
import { Landing } from "./pages/Landing";
import { useRoute } from "./route";
import { unsavedWork } from "./store/db";
import { useTheme } from "./ui/theme";
import { toolAt, TOOLS } from "./ui/tools";

// Each page is downloaded when it is first opened, so that the first one shows quickly.
const Similarity = lazy(() => import("./tools/Similarity").then((m) => ({ default: m.Similarity })));
const Batch = lazy(() => import("./tools/Batch").then((m) => ({ default: m.Batch })));
const GraphTool = lazy(() => import("./tools/ClassTools").then((m) => ({ default: m.GraphTool })));
const TesterTool = lazy(() => import("./tools/ClassTools").then((m) => ({ default: m.TesterTool })));
const ExplainTool = lazy(() => import("./tools/Explain").then((m) => ({ default: m.ExplainTool })));
const Templates = lazy(() => import("./tools/Templates").then((m) => ({ default: m.Templates })));
const Docs = lazy(() => import("./pages/Plain").then((m) => ({ default: m.Docs })));
const About = lazy(() => import("./pages/Plain").then((m) => ({ default: m.About })));
const Privacy = lazy(() => import("./pages/Plain").then((m) => ({ default: m.Privacy })));
const Results = lazy(() => import("./pages/Results").then((m) => ({ default: m.Results })));
const Pair = lazy(() => import("./pages/Pair").then((m) => ({ default: m.Pair })));
const Report = lazy(() => import("./pages/Report").then((m) => ({ default: m.Report })));
const Benchmarks = lazy(() => import("./pages/Benchmarks").then((m) => ({ default: m.Benchmarks })));

function page(route: string) {
  if (route === "/") return <Landing />;
  if (route === "/docs") return <Docs />;
  if (route === "/about") return <About />;
  if (route === "/privacy") return <Privacy />;
  if (route === "/benchmarks") return <Benchmarks />;
  if (route === "/new") return <Batch />;
  const [, kind, id, ...rest] = route.split("/");
  if (kind === "tools" && rest.length < 2) {
    const about = rest[0] || undefined; // the class a tool is about
    if (id === "graph") return <GraphTool id={about} />;
    if (id === "tester") return <TesterTool id={about} />;
    if (id === "explain") return <ExplainTool id={about} />;
    if (!about) {
      if (id === "similarity") return <Similarity key="same" mode="same" />;
      if (id === "cross-language") return <Similarity key="cross" mode="cross" />;
      if (id === "batch") return <Batch />;
      if (id === "templates") return <Templates />;
    }
  }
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

/** A class's own pages belong to Batch Check, and its pairs to Explain Match. */
const toolOf = (route: string) =>
  toolAt(route === "/new" ? "/tools/batch" : /^\/class\/[^/]+\/pair\//.test(route) ? "/tools/explain"
    : route.startsWith("/class/") ? "/tools/batch" : route);

export function App() {
  const route = useRoute();
  const { theme, toggle } = useTheme();
  const tool = toolOf(route);
  const main = useRef<HTMLElement>(null);
  const first = useRef(true);
  useEffect(() => {
    if (!first.current) {
      // A menu that is still there keeps the focus: it changed what the page shows, not the page.
      const menu = document.activeElement;
      if (!(menu instanceof HTMLSelectElement && main.current?.contains(menu))) {
        window.scrollTo?.(0, 0);
        main.current?.focus({ preventScroll: true });
      }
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
          {["Benchmarks", "Docs", "About", "Privacy"].map((name) => {
            const path = `/${name.toLowerCase()}`;
            return <a key={name} href={`#${path}`} aria-current={route === path ? "page" : undefined}>{name}</a>;
          })}
        </nav>
        <button type="button" className="theme" onClick={toggle}
                aria-label={theme === "dark" ? "Switch to light theme" : "Switch to dark theme"}>
          {theme === "dark" ? <Sun /> : <Moon />}
        </button>
      </header>
      {tool && (
        <nav className="tools" aria-label="Tools">
          {TOOLS.map((t) => (
            <a key={t.id} href={`#${t.path}`} aria-label={t.label} aria-current={t.id === tool.id ? "page" : undefined}>
              {t.icon}<span>{t.short}</span>
            </a>
          ))}
        </nav>
      )}
      <main id="content" ref={main} tabIndex={-1}><Broken route={route}><Suspense fallback={<p role="status">One moment…</p>}>{page(route)}</Suspense></Broken></main>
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
