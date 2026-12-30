import { lazy, Suspense, useEffect, useLayoutEffect, useRef } from "react";
import { Broken } from "./components/Broken";
import { Footer } from "./components/Footer";
import { Header, PAGES } from "./components/Header";
import { Landing } from "./pages/Landing";
import { NotFound } from "./pages/NotFound";
import { useRoute } from "./route";
import { unsavedWork } from "./store/db";
import { useReducedMotion } from "./ui/motion";
import { useDock } from "./ui/useDock";
import { World } from "./ui/PageStrand";
import { nextTheme, useTheme } from "./ui/theme";
import { tabsOf, type Tool, toolAt, TOOLS } from "./ui/tools";
import { enter, type Tint } from "./ui/world";

// Each page is downloaded when it is first opened, so that the first one shows quickly.
const Similarity = lazy(() => import("./tools/Similarity").then((m) => ({ default: m.Similarity })));
const Batch = lazy(() => import("./tools/Batch").then((m) => ({ default: m.Batch })));
const GraphTool = lazy(() => import("./tools/ClassTools").then((m) => ({ default: m.GraphTool })));
const TesterTool = lazy(() => import("./tools/ClassTools").then((m) => ({ default: m.TesterTool })));
const ExplainTool = lazy(() => import("./tools/Explain").then((m) => ({ default: m.ExplainTool })));
const TextSimilarity = lazy(() => import("./tools/TextSimilarity").then((m) => ({ default: m.TextSimilarity })));
const WritingCheck = lazy(() => import("./writing/WritingCheck").then((m) => ({ default: m.WritingCheck })));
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
      if (id === "text") return <TextSimilarity />;
      if (id === "writing") return <WritingCheck />;
    }
  }
  if (kind === "class" && id && !rest.length) return <Results key={id} id={id} />;
  if (kind === "class" && id && (rest[0] === "pair" || rest[0] === "earlier")) { // "earlier": a match with an earlier class
    if (rest.length === 2) return <Pair key={`${id}/${rest[0]}`} id={id} index={Number(rest[1])} among={rest[0]} />;
    if (rest.length === 3 && rest[2] === "report") return <Report key={route} id={id} index={Number(rest[1])} among={rest[0]} />;
  }
  return <NotFound />;
}

/** A class's own pages belong to Batch Check, and its pairs to Explain Match. */
const toolOf = (route: string) =>
  toolAt(route === "/new" ? "/tools/batch" : /^\/class\/[^/]+\/(pair|earlier)\//.test(route) ? "/tools/explain"
    : route.startsWith("/class/") ? "/tools/batch" : route);

/** Where a page stands from left to right, so that the next one comes in from its own side. */
const ORDER = ["/", ...TOOLS.map((t) => t.path), ...PAGES.map((p) => p.path), "/account"];
const standing = (route: string, tool: Tool | undefined) =>
  ORDER.indexOf(tool?.path ?? route) + (route.split("/").length - 1) / 10; // a pair is one step to the right of its class

/** The colour of a page's title, for the pages that no tool gives one. */
const TINT: Record<string, Tint> = Object.fromEntries(PAGES.map((p) => [p.path, p.tint]));

/** The name of the browser's tab. Never a student's or a class's name: tabs are seen, and kept in the history. */
function titleOf(route: string, tool: Tool | undefined) {
  if (route === "/") return "CodeDNA: code similarity checker, even across languages";
  const kind = /^\/class\/[^/]+(\/(?:pair|earlier)\/[^/]+(\/report)?)?$/.exec(route);
  const name = kind ? (kind[2] ? "Report" : kind[1] ? "A pair" : "Class results") : tool?.label ?? PAGES.find((p) => p.path === route)?.name ?? (__ACCOUNTS__ && route === "/account" ? "Your account" : undefined);
  return name ? `${name} · CodeDNA` : "Page not found · CodeDNA";
}

/** `said`: what to tell someone who has just come back from signing in, if it didn't work. */
export function App({ said = null }: { said?: string | null }) {
  const route = useRoute();
  const { theme, choose } = useTheme();
  const reduced = useReducedMotion();
  const tool = toolOf(route);
  const tint = tool?.tint ?? TINT[route] ?? "violet";
  const main = useRef<HTMLElement>(null);
  const shifting = useRef<HTMLDivElement>(null);
  const place = useRef(0);
  const first = useRef(true);
  const tabs = useRef<HTMLUListElement>(null);
  useDock(tabs, tool ? tabsOf(tool).map((t) => t.id).join() : "", reduced);
  useEffect(() => {
    if (!first.current) {
      // A menu that is still there keeps the focus: it changed what the page shows, not the page.
      const menu = document.activeElement;
      if (!(menu instanceof HTMLSelectElement && main.current?.contains(menu))) {
        window.scrollTo?.(0, 0);
        main.current?.focus({ preventScroll: true });
        const side = standing(route, tool) < place.current ? -1 : 1;
        if (!reduced) shifting.current?.animate?.([{ opacity: 0, transform: `translateX(${side * 3.5}rem)` }, { opacity: 1, transform: "none" }],
          { duration: 420, easing: "cubic-bezier(0.2, 0.8, 0.2, 1)" });
      }
    }
    first.current = false;
    place.current = standing(route, tool);
    // On a phone the tabs are wider than the page: show the one that is open.
    const here = tabs.current?.querySelector<HTMLElement>("[aria-current]");
    if (here) tabs.current!.scrollLeft = here.offsetLeft - (tabs.current!.clientWidth - here.offsetWidth) / 2;
    document.title = titleOf(route, tool);
  }, [route, tool]); // not "reduced": a change of that setting is not a new page

  useLayoutEffect(() => { // the front page changes its own
    if (route !== "/") enter(tint);
  }, [route, tint]);

  const top = useRef<HTMLElement>(null);
  useEffect(() => { // at the top of a page the header is clear, so that the strand passes behind it
    if (typeof IntersectionObserver !== "function") return;
    const seen = new IntersectionObserver(([entry]) => document.documentElement.toggleAttribute("data-top", entry.isIntersecting));
    seen.observe(top.current!);
    return () => seen.disconnect();
  }, []);

  useEffect(() => {
    const warn = (event: BeforeUnloadEvent) => unsavedWork() && event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, []);

  return (
    <>
      <i className="top" ref={top} aria-hidden="true" />
      <a className="skip" href="#content" onClick={(e) => { e.preventDefault(); main.current?.focus(); }}>
        Skip to the content
      </a>
      <Header route={route} tool={tool} theme={theme} onTheme={(from) => choose(nextTheme(theme), from)} said={said} />
      {tool && (
        <nav className="tools flooded" aria-label="Tools">
          <ul ref={tabs}>
            {tabsOf(tool).map((t) => (
              <li key={t.id}>
                <a href={`#${t.path}`} className={`tint-${t.tint}`} aria-label={t.label} aria-current={t.id === tool.id ? "page" : undefined}>
                  {t.icon}<span>{t.short}</span>
                </a>
              </li>
            ))}
          </ul>
        </nav>
      )}
      <World value={tint}>
      <main id="content" ref={main} tabIndex={-1} className={`tint-${tint}`}>
        <div ref={shifting}>
          <Broken route={route}>
            <Suspense fallback={<p role="status" className="page">One moment…</p>}>
              {route === "/" ? <Landing theme={theme} onTheme={choose} /> : <div className="page">{page(route)}</div>}
            </Suspense>
          </Broken>
        </div>
      </main>
      </World>
      <Footer theme={theme} onTheme={choose} />
    </>
  );
}
