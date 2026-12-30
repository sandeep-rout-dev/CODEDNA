import { type Theme, THEMES } from "../ui/theme";
import { TOOLS } from "../ui/tools";

export const SOURCE = "https://github.com/sandeep-rout-dev/CODEDNA";

export function Footer({ theme, onTheme }: { theme: Theme; onTheme(chosen: Theme, from: Element): void }) {
  return (
    <footer className="site-foot">
      <nav className="columns" aria-label="Footer">
        <div>
          <a className="brand" href="#/"><img src="/icon.svg" alt="" width="30" height="30" />CodeDNA</a>
          <p className="says">Scores are a reason to look, not a finding. A person decides.</p>
        </div>
        <div>
          <h2>Tools</h2>
          <ul>{TOOLS.map((t) => <li key={t.id}><a href={`#${t.path}`}>{t.label}</a></li>)}</ul>
        </div>
        <div>
          <h2>Learn</h2>
          <ul>
            <li><a href="#/benchmarks">Benchmarks</a></li>
            <li><a href="#/docs">How it works</a></li>
            <li><a href="#/about">About</a></li>
          </ul>
        </div>
        <div>
          <h2>Project</h2>
          <ul>
            <li><a href="#/privacy">Privacy</a></li>
            <li><a href={SOURCE}>Source code</a></li>
            <li><a href="/vendor/third-party.txt">Software used</a></li>
          </ul>
        </div>
      </nav>
      <div className="end">
        <p>Free to use. Comparing happens in your browser.</p>
        <div className="themes" role="group" aria-label="Theme">
          {THEMES.map((t) => <button key={t} type="button" className={t} aria-pressed={t === theme} onClick={(e) => onTheme(t, e.currentTarget)}>{t[0].toUpperCase() + t.slice(1)}</button>)}
        </div>
      </div>
      <span className="wordmark" aria-hidden="true">CodeDNA</span>
    </footer>
  );
}
