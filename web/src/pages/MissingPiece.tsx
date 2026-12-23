/** A strand of DNA with a piece missing: for a page that isn't there, or that stopped working. It has a file
 *  of its own because every visitor downloads it, and the other drawings only with their pages. */
const [LENGTH, STEP] = [432, 6];
const wave = (x: number, side: number) => 62 + side * 40 * Math.sin(x / 34.4);
const strand = (from: number, to: number, side: number) =>
  `M${Array.from({ length: (to - from) / STEP + 1 }, (_, i) => from + i * STEP).map((x) => `${x} ${wave(x, side).toFixed(1)}`).join("L")}`;
const COLOURS = ["violet", "teal", "amber", "pink", "green", "blue"];

export const MissingPiece = () => (
  <svg className="missing-piece" viewBox={`0 0 ${LENGTH} 124`} aria-hidden="true">
    {Array.from({ length: 23 }, (_, i) => 18 + i * 18).map((x, i) => {
      const [top, bottom] = [wave(x, 1), wave(x, -1)];
      if (Math.abs(top - bottom) < 18 || (x > 162 && x < 270)) return null; // where the strands cross, and where the piece is missing
      return <g key={x}><path className={COLOURS[i % 6]} d={`M${x} ${top}V62`} /><path className={COLOURS[(i + 3) % 6]} d={`M${x} 62V${bottom}`} /></g>;
    })}
    {[-1, 1].map((side) => (
      <g key={side} className={side > 0 ? "front" : "back"}>
        <path d={strand(6, 162, side)} /><path className="gap" d={strand(174, 258, side)} /><path d={strand(270, 426, side)} />
      </g>
    ))}
  </svg>
);
