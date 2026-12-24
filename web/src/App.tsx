import { lazy, Suspense, useEffect, useRef } from "react";
import { Broken } from "./components/Broken";
import { Footer } from "./components/Footer";
import { Header, PAGES } from "./components/Header";
import { Landing } from "./pages/Landing";
import { NotFound } from "./pages/NotFound";
import { useRoute } from "./route";
import { unsavedWork } from "./store/db";
import { useTheme } from "./ui/theme";
import { type Tool, toolAt, TOOLS } from "./ui/tools";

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
const Account = lazy(() => import("./pages/Account").then((m) => ({ default: m.Account })));
const Results = lazy(() => import("./pages/Results").then((m) => ({ default: m.Results })));
const Pair = lazy(() => import("./pages/Pair").then((m) => ({ default: m.Pair })));
const Report = lazy(() => import("./pages/Report").then((m) => ({ default: m.Report })));
const Benchmarks = lazy(() => import("./pages/Benchmarks").then((m) => ({ default: m.Benchmarks })));

function page(route: string) {
  if (route === "/docs") return <Docs />;
  if (route === "/about") return <About />;
  if (route === "/privacy") return <Privacy />;
  if (route === "/benchmarks") return <Benchmarks />;
  if (route === "/new") return <Batch />;
  if (__ACCOUNTS__ && route === "/account") return <Account />;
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
  return <NotFound />;
}

/** A class's own pages belong to Batch Check, and its pairs to Explain Match. */
const toolOf = (route: string) =>
  toolAt(route === "/new" ? "/tools/batch" : /^\/class\/[^/]+\/pair\//.test(route) ? "/tools/explain"
    : route.startsWith("/class/") ? "/tools/batch" : route);

/** The name of the browser's tab. Never a student's or a class's name: tabs are seen, and kept in the history. */
function titleOf(route: string, tool: Tool | undefined) {
  if (route === "/") return "CodeDNA: compare code by its structure, even across languages";
  const kind = /^\/class\/[^/]+(\/pair\/[^/]+(\/report)?)?$/.exec(route);
  const name = kind ? (kind[2] ? "Report" : kind[1] ? "A pair" : "Class results") : tool?.label ?? PAGES.find((p) => p.path === route)?.name ?? (__ACCOUNTS__ && route === "/account" ? "Your account" : undefined);
  return name ? `${name} · CodeDNA` : "Page not found · CodeDNA";
}

/** `said`: what to tell someone who has just come back from signing in, if it didn't work. */
export function App({ said = null }: { said?: string | null }) {
  const route = useRoute();
  const { theme, toggle } = useTheme();
  const tool = toolOf(route);
  const main = useRef<HTMLElement>(null);
  const first = useRef(true);
  const tabs = useRef<HTMLUListElement>(null);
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
    // On a phone the tabs are wider than the page: show the one that is open.
    const here = tabs.current?.querySelector<HTMLElement>("[aria-current]");
    if (here) tabs.current!.scrollLeft = here.offsetLeft - (tabs.current!.clientWidth - here.offsetWidth) / 2;
    document.title = titleOf(route, tool);
  }, [route, tool]);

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
      <Header route={route} tool={tool} theme={theme} onTheme={toggle} said={said} />
      {tool && (
        <nav className="tools" aria-label="Tools">
          <ul ref={tabs}>
            {TOOLS.map((t) => (
              <li key={t.id}>
                <a href={`#${t.path}`} className={`tint-${t.tint}`} aria-label={t.label} aria-current={t.id === tool.id ? "page" : undefined}>
                  {t.icon}<span>{t.short}</span>
                </a>
              </li>
            ))}
          </ul>
        </nav>
      )}
      <main id="content" ref={main} tabIndex={-1} className={route === "/" || route.startsWith("/class/") ? undefined : "wash"}>
        <Broken route={route}>
          <Suspense fallback={<p role="status" className="page">One moment…</p>}>
            {route === "/" ? <Landing /> : <div className="page">{page(route)}</div>}
          </Suspense>
        </Broken>
      </main>
      <Footer />
    </>
  );
}
