/** The front page's pictures. They are decoration, so none of them is announced; what they show of the engine is real. */
import type { ReactNode } from "react";
import { fillNames } from "../../engine/names";
import { heat } from "../../ui/heat";
import { Check } from "../../ui/icons";
import { ScoreRings } from "../../ui/ScoreRings";
import type { ToolId } from "../../ui/tools";
import facts from "../landing.json";
import { DEMO } from "./Demo";

const CELL = "h7a3 3 0 0 1 3 3v7a3 3 0 0 1-3 3h-7a3 3 0 0 1-3-3v-7a3 3 0 0 1 3-3z"; // 13 wide, with round corners

/** The sample class: every student beside every other. Cells of one colour are one shape, which is much less work to draw. */
export function ClassPicture() {
  const { scores } = facts.class;
  const n = scores.length;
  const shapes = new Map<string, string>();
  for (let i = 0; i < n; i++)
    for (let j = 0; j < n; j++) {
      const colour = i === j ? "var(--raised)" : heat(Math.round((i > j ? scores[i][j] : scores[j][i]) * 20) / 20);
      shapes.set(colour, `${shapes.get(colour) ?? ""}M${j * 15 + 3} ${i * 15}${CELL}`);
    }
  return (
    <svg className="class-picture" viewBox={`0 0 ${n * 15 - 2} ${n * 15 - 2}`} aria-hidden="true">
      {[...shapes].map(([fill, d]) => <path key={fill} d={d} style={{ fill }} />)}
    </svg>
  );
}

const LINES = [[70, 52], [54, 60], [60, 48], [72, 66], [50, 42], [44, 50]];
const Linked = () => (
  <svg width="216" height="164" viewBox="0 0 250 190">
    {[0, 144].map((x, side) => (
      <g key={x}>
        <rect x={x + 1} y="1" width="104" height="188" rx="12" className="sheet-edge" />
        {LINES.map((widths, i) => (
          <rect key={i} x={x + 14 + (i % 3) * 8} y={22 + i * 26} width={widths[side]} height="11" rx="5"
                className={[["", "p-violet", "p-teal", "", "p-amber", ""], ["p-violet", "", "p-teal", "p-amber", "", ""]][side][i] || "p-rest"} />
        ))}
      </g>
    ))}
    <path className="p-violet" d="M80 53C118 53 118 28 152 28" /><path className="p-teal" d="M94 80H168" /><path className="p-amber" d="M76 131C120 131 118 105 152 105" />
  </svg>
);
const Group = () => (
  <svg width="230" height="150" viewBox="0 0 230 150">
    <path className="links" d="M45 40L115 75L60 120ZM115 75L185 45" />
    <g className="p-pink"><circle cx="45" cy="40" r="15" /><circle cx="115" cy="75" r="19" /><circle cx="60" cy="120" r="13" /><circle cx="185" cy="45" r="14" /></g>
    <g className="p-pink pale"><circle cx="175" cy="118" r="11" /><circle cx="212" cy="95" r="8" /></g>
  </svg>
);
const Ticks = ({ title, children }: { title: string; children: string[] }) => (
  <div className="ticks"><b>{title}</b>{children.map((text) => <span key={text}><Check size={17} />{text}</span>)}</div>
);

const SharedPassage = () => (
  <svg width="222" height="150" viewBox="0 0 222 150">
    {[0, 118].map((x, side) => (
      <g key={x}>
        <rect x={x + 1} y="1" width="102" height="148" rx="12" className="sheet-edge" />
        {[0, 1, 2, 3, 4, 5].map((i) => {
          const shared = side ? i === 1 || i === 2 : i === 3 || i === 4;
          return <rect key={i} x={x + 13} y={18 + i * 21} width={[78, 70, 76, 74, 58, 64][i]} height="9" rx="4.5" className={shared ? "p-pink" : "p-rest"} />;
        })}
      </g>
    ))}
    <path className="links" d="M94 93C108 93 108 51 128 51" />
  </svg>
);
const Corrected = () => <div className="ticks"><b>recieved</b><span><Check size={17} />received</span><span><Check size={17} />did not go</span></div>;

/** One picture for each tool's card. */
export const ART: Record<ToolId, ReactNode> = {
  similarity: <ScoreRings score={1} structure={1} tokens={1} behaviour={null} size={164} two still />,
  "cross-language": <Linked />,
  batch: <ClassPicture />,
  graph: <Group />,
  tester: <Ticks title="Both programs, same inputs">{["The same on 10 of 10 inputs", "No network", "No saved data"]}</Ticks>,
  explain: <Ticks title="Why these two?">{DEMO.detail!.reasons.slice(0, 2).map((r) => fillNames(r.text, "A", "B"))}</Ticks>,
  templates: <pre className="struck"><s>{"def read_marks():\n    return input().split()"}</s>{"\n"}<mark>best = max(marks)</mark></pre>,
  text: <SharedPassage />,
  writing: <Corrected />,
};
