import { sameName } from "../engine/earlier";
import type { EarlierResult } from "../engine/types";
import type { SavedClass } from "../store/db";
import type { Reviews } from "../store/useClass";
import { Bars, Info } from "../ui/classIcons";
import { Nothing } from "./Nothing";
import { PairTable } from "./PairTable";
import { plural } from "./words";

/** This class's matches with earlier ones. Each opens like any other pair. */
export function EarlierMatches({ saved, earlier, reviews }: { saved: SavedClass; earlier: EarlierResult; reviews: Reviews }) {
  const copies = new Map(earlier.copies.map((c) => [c.name, c]));
  const classes = earlier.classes.map((c) => `${c.title} (${c.count})`).join(", ");
  return (
    <div className="workspace alone"><div className="panel flush">
      <p className="list-note first">Compared with {classes}: {plural(earlier.compared, "pair")}.</p>
      {earlier.pairs.length ? (
        <>
          <PairTable id={saved.id} among="earlier" pairs={earlier.pairs.map((pair, index) => ({ pair, index }))} reviews={reviews}
                     submissions={[...saved.submissions, ...earlier.copies]}
                     noteOf={(pair) => (sameName(pair, copies.get(pair.b)) ? "Same name: may be their own work" : null)} />
          {earlier.found > earlier.pairs.length && <p className="list-note">The {earlier.pairs.length} most unusual of {earlier.found.toLocaleString("en")} matches are listed.</p>}
          <p className="list-note"><Info size={17} />This list can miss matches, especially on short tasks. The earlier submissions listed here are kept with this class, even if you delete the earlier one.</p>
        </>
      ) : (
        <Nothing icon={<Bars />}><p>No pair stands out between this class and the earlier ones. <br />That doesn't mean nothing was shared.</p></Nothing>
      )}
    </div></div>
  );
}
