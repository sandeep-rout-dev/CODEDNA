import { TOOLS } from "../ui/tools";

export const SOURCE = "https://github.com/sandeep-rout-dev/CODEDNA";

export function Footer() {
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
      <p className="end">Free to use. Your code stays in your browser.</p>
    </footer>
  );
}
