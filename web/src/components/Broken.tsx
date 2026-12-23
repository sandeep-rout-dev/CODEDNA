import { Component, type ReactNode } from "react";
import { MissingPiece } from "../pages/MissingPiece";

/** Shown in place of a page that fails, so that the rest of the site still works. */
export class Broken extends Component<{ route: string; children: ReactNode }, { failed: boolean; route: string }> {
  state = { failed: false, route: this.props.route };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  static getDerivedStateFromProps({ route }: { route: string }, state: { route: string }) {
    return route === state.route ? null : { failed: false, route }; // another page may work
  }
  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div className="page">
        <div className="nothing-here">
          <MissingPiece />
          <h1>This page stopped working</h1>
          <p role="alert">Your saved classes are still in this browser. Reload the page, or go back to the start.</p>
          <p className="actions">
            <button type="button" className="main" onClick={() => window.location.reload()}>Reload</button>
            <a className="button" href="#/">Go to the start page</a>
          </p>
        </div>
      </div>
    );
  }
}
