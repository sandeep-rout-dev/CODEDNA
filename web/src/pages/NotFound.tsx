import { MissingPiece } from "./MissingPiece";

/** An address that leads nowhere: say so, and offer ways on. */
export function NotFound() {
  return (
    <div className="nothing-here">
      <MissingPiece />
      <h1>Page not found</h1>
      <p>Nothing on this site matches this address. It may be mistyped, or the page may have moved.</p>
      <p className="actions">
        <a className="button main" href="#/">Go to the front page</a>
        <a className="button" href="#/docs">See how it works</a>
      </p>
    </div>
  );
}
