/** The drawings of the text pages. All are decoration: the words beside them say the same. */
import type { ReactNode } from "react";

/** Structure is violet and token order teal, as everywhere on the site; groups have the Copy Graph's pink. */
type Tone = "structure" | "tokens" | "groups" | "plain";
const Picture = ({ tone, children }: { tone: Tone; children: ReactNode }) => (
  <span className={`pic ${tone}`} aria-hidden="true"><svg width="200" height="128" viewBox="0 0 200 128">{children}</svg></span>
);
const Dot = ({ at: [x, y], on = false, r = 8 }: { at: number[]; on?: boolean; r?: number }) => <circle className={on ? "on" : "thing"} cx={x} cy={y} r={r} />;

/** Three kinds of loop become the engine's one. */
export const OneForm = () => (
  <Picture tone="structure">
    {["for (;;)", "while", "for … in"].map((text, i) => (
      <g key={text}>
        <path className="tie" d={`M86 ${27 + i * 37}C108 ${27 + i * 37} 102 64 124 64`} />
        <rect className="thing" x="12" y={14 + i * 37} width="74" height="26" rx="8" />
        <text x="49" y={31 + i * 37}>{text}</text>
      </g>
    ))}
    <rect className="on" x="124" y="48" width="64" height="32" rx="9" /><text className="inside" x="156" y="68.5">LOOP</text>
  </Picture>
);

/** A comment and a message are taken out of the code. */
export const Apart = () => (
  <Picture tone="plain">
    <rect className="thing" x="14" y="14" width="84" height="100" rx="10" />
    {[[24, 44], [30, 56], [36, 40], [30, 50], [24, 36]].map(([x, width], i) => (
      <rect key={i} className={i % 4 ? "rest" : "hole"} x={x} y={26 + i * 17} width={width} height="8" rx="4" />
    ))}
    <path className="tie" d="M70 30H116M62 98H116" />
    <rect className="thing" x="116" y="16" width="72" height="28" rx="8" /><text x="152" y="34">// sum</text>
    <rect className="thing" x="116" y="84" width="72" height="28" rx="8" /><text x="152" y="102">"Total"</text>
  </Picture>
);

/** The same piece of two trees, in another place. */
export const SameShape = () => (
  <Picture tone="structure">
    {[[56, 34, 80], [144, 166, 120]].map(([root, same, other]) => (
      <g key={root}>
        <path className="halo" d={`M${same} 60L${same - 12} 98H${same + 12}Z`} />
        <path className="branch" d={`M${root} 26L${same} 60M${root} 26L${other} 60`} />
        <path className="tie" d={`M${same - 12} 98L${same} 60L${same + 12} 98`} />
        <Dot at={[root, 26]} /><Dot at={[other, 60]} />
        <Dot at={[same, 60]} on /><Dot at={[same - 12, 98]} on /><Dot at={[same + 12, 98]} on />
      </g>
    ))}
    <path className="tie" d="M94 82h12M94 90h12" />
  </Picture>
);

const token = (i: number) => 17 + i * 19;
const Row = ({ y, from, to }: { y: number; from: number; to: number }) =>
  Array.from({ length: 9 }, (_, i) => <rect key={i} className={i >= from && i <= to ? "on" : "thing"} x={token(i)} y={y} width="14" height="20" rx="4" />);

/** The longest run that two rows of tokens share. */
export const SharedRun = () => (
  <Picture tone="tokens">
    <path className="band" d={`M${token(1)} 49H${token(5) + 14}L${token(7) + 14} 79H${token(3)}Z`} />
    <Row y={29} from={1} to={5} /><Row y={79} from={3} to={7} />
  </Picture>
);

/** Overlapping pieces of the tokens, of which a few are kept. */
export const Kept = () => (
  <Picture tone="tokens">
    <Row y={20} from={9} to={9} />
    {[0, 1, 2, 3, 4, 5].map((i) => <rect key={i} className={i === 1 || i === 4 ? "on" : "rest"} x={token(i)} y={54 + (i % 4) * 15} width="71" height="9" rx="4.5" />)}
  </Picture>
);

/** Linked programs, and two that stay alone. */
export const Linked = () => (
  <Picture tone="groups">
    <path className="halo" d="M42 42L84 30L104 68L62 80ZM152 40L168 80" />
    <path className="tie" d="M62 80L42 42L84 30L104 68M152 40L168 80" />
    {[[42, 42], [84, 30], [104, 68], [62, 80], [152, 40], [168, 80]].map((at) => <Dot key={at.join()} at={at} on />)}
    <Dot at={[128, 106]} /><Dot at={[28, 106]} />
  </Picture>
);

/** About: the same loop in two languages, read into one form. */
export const OneMeaning = () => (
  <svg viewBox="0 0 380 220" aria-hidden="true">
    <path className="tie" d="M90 74C90 110 190 92 190 124M290 74C290 110 190 92 190 124M190 150L130 192M190 150V192M190 150L250 192" />
    {[[0, "C++", "for (int m : marks)"], [200, "Python", "for m in marks:"]].map(([x, language, code]) => (
      <g key={x} transform={`translate(${x} 8)`}><rect width="180" height="66" rx="12" /><text className="tag" x="15" y="25">{language}</text><text x="15" y="48">{code}</text></g>
    ))}
    <rect x="150" y="118" width="80" height="36" rx="11" /><text className="tag middle" x="190" y="141">LOOP</text>
    {[130, 190, 250].map((x) => <circle key={x} cx={x} cy="196" r="11" />)}
  </svg>
);

const PAIRS = [168, 158, 172, 150, 165, 155, 171, 160, 152, 169, 157, 166, 151, 170];
/** About: most pairs of a class lie close together, and one doesn't. */
export const StandsOut = () => (
  <svg viewBox="0 0 380 220" aria-hidden="true">
    <rect x="12" y="4" width="356" height="212" rx="16" />
    <rect className="usual" x="28" y="134" width="324" height="66" rx="10" />
    <path className="rise" d="M243 132V62" />
    {PAIRS.map((y, i) => <circle key={i} className="pair" cx={48 + i * 22} cy={y - 7} r="5" />)}
    <circle className="one" cx="243" cy="48" r="9" />
    <text className="tag" x="261" y="52.5">stands out</text><text className="usual-tag" x="42" y="189">usual for this class</text>
  </svg>
);

const line = (drawing: ReactNode) => (
  <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">{drawing}</svg>
);
export const Unwatched = line(<><path d="M3 12c2.4-4.3 5.4-6.4 9-6.4s6.6 2.1 9 6.4c-2.4 4.3-5.4 6.4-9 6.4S5.4 16.3 3 12z" /><circle cx="12" cy="12" r="2.6" /><path d="M5 4l14 16" /></>);
export const Laptop = line(<><rect x="5" y="5" width="14" height="10" rx="2" /><path d="M2.5 19h19" /></>);
export const Sealed = line(<><rect x="4" y="4" width="16" height="16" rx="4.5" /><path d="M10 8.6v6.8l5.4-3.4z" /></>);
