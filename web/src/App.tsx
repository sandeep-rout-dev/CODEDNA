import { useEffect, useRef } from "react";
import { Broken } from "./components/Broken";
import { Benchmarks } from "./pages/Benchmarks";
import { Home } from "./pages/Home";
import { NewClass } from "./pages/NewClass";
import { Pair } from "./pages/Pair";
import { Report } from "./pages/Report";
import { Results } from "./pages/Results";
import { useRoute } from "./route";
import { unsavedWork } from "./store/db";

function page(route: string) {
  if (route === "/") return <Home />;
  if (route === "/benchmarks") return <Benchmarks />;
  if (route === "/new") return <NewClass />;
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
          <a href="#/new">Check a class</a>
          <a href="#/class/sample">Sample class</a>
          <a href="#/benchmarks">Benchmarks</a>
        </nav>
      </header>
      <main id="content" ref={main} tabIndex={-1}><Broken route={route}>{page(route)}</Broken></main>
      <footer className="site">
        <p>Scores are a reason to look, not a finding. A person decides.</p>
        <p><a href="/vendor/third-party.txt">Software used</a></p>
      </footer>
    </>
  );
}
