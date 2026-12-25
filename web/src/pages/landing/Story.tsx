/**
 * How the engine reads a program, told by scrolling: the visitor's own code loses its names, becomes a tree,
 * then a row of tokens, and that row is its DNA. The pieces, the tree and the score are the engine's own.
 */
import { type ReactNode, useEffect, useRef, useState } from "react";
import { stepsOf } from "../../ui/kinds";
import { useReducedMotion } from "../../ui/motion";
import { FloatIn } from "../../ui/Rise";
import { course, css, drawStrand, drawTube, INK, type Look, mix, type Point, ready, type Rgb, type Strand, Tones } from "../../ui/strand";
import { type Language, LANGUAGES, lettersWide, piecesOf, tiny, type You } from "./YourCode";

const COLOURS = stepsOf(tiny.tokens);
const NAMES = tiny.tokens.map((t) => t === "VAR");
const COUNT = tiny.tokens.length;
const LAST = 4; // the last of the five steps

/** Where a token stands in the tree: its column among the leaves, and its depth. A block has two tokens, for its start and its end. */
const TREE = (() => {
  const nodes = (tiny.tree as [number, string, string][]).map(([depth, kind]) => ({ depth, kind, column: -1, parent: -1 }));
  const path: number[] = [];
  nodes.forEach((node, i) => { path[node.depth] = i; node.parent = node.depth ? path[node.depth - 1] : -1; });
  let leaf = 0;
  nodes.forEach((node, i) => { if (!nodes.some((other) => other.parent === i)) node.column = leaf++; });
  for (let i = nodes.length - 1; i >= 0; i--) {
    const under = nodes.filter((other) => other.parent === i);
    if (under.length) nodes[i].column = under.reduce((sum, n) => sum + n.column, 0) / under.length;
  }
  const places: number[] = []; // for each token, its node
  const walk = (i: number) => {
    if (nodes[i].kind !== "PROGRAM") places.push(i);
    nodes.forEach((other, j) => { if (other.parent === i) walk(j); });
    if (nodes[i].kind === "BLOCK") places.push(i);
  };
  walk(0);
  return { nodes, places, columns: leaf, rows: Math.max(...nodes.map((n) => n.depth)) };
})();

const NIGHT: Look = { flood: [22, 10, 51], shade: [12, 5, 32], tube: [255, 255, 255], ink: [125, 107, 184] };
const tones = new Tones(NIGHT.flood);
const ease = (f: number) => (f <= 0 ? 0 : f >= 1 ? 1 : f * f * (3 - 2 * f));
const between = (a: number, b: number, f: number) => a + (b - a) * f;
/** How far one token has come on its way: they leave one after the other. */
const turnOf = (f: number, i: number) => ease(f * 1.45 - (0.45 * i) / (COUNT - 1));

/** Writing in which every letter stands by itself. In any other, such as संदीप or محمد, a name stays in one piece: its letters join, or it runs from right to left. */
const ALONE = /^[\p{Script=Latin}\p{Script=Greek}\p{Script=Cyrillic}\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}\p{Nd}_]*$/u;

type Pose = { a: Point; b: Point; wide: number; word: number };

function draw(canvas: HTMLCanvasElement, at: number, turned: number, language: Language, name: string) {
  const stage = ready(canvas);
  if (!stage) return;
  const { pen, height } = stage;
  const width = canvas.parentElement!.clientWidth; // the canvas itself goes on to the edge of the window
  const part = (from: number) => Math.min(1, Math.max(0, at - from));
  const [bare, tree, strand, two] = [part(0), part(1), part(2), part(3)];

  // The code, as large as the longest line allows
  const pieces = piecesOf(language, name);
  const lines = pieces.map((p) => p.text).join("").split("\n");
  const long = Math.max(16, ...lines.map(lettersWide));
  const letter = Math.min(width / (long + 2.4), height / (lines.length * 3.3), 33);
  const size = letter / 0.6;
  const [left, top] = [(width - long * letter) / 2, height / 2 - ((lines.length - 1) * size * 1.9) / 2];
  const words: { text: string; x: number; y: number; token: number | null }[] = [];
  let [column, row] = [0, 0];
  for (const { text, token } of pieces)
    text.split("\n").forEach((bit, i) => {
      if (i) [column, row] = [0, row + 1];
      if (bit) words.push({ text: bit, x: left + column * letter, y: top + row * size * 1.9, token });
      column += lettersWide(bit);
    });

  // Where every token is in each of the pictures
  const gapX = width / (TREE.columns + 0.6);
  const gapY = Math.min(height / (TREE.rows + 1.4), 100);
  const treeTop = height / 2 - ((TREE.rows + 1) * gapY) / 2;
  const nodeAt = (i: number) => ({ x: gapX * (TREE.nodes[i].column + 0.8), y: treeTop + (TREE.nodes[i].depth) * gapY });
  const thick = Math.min(26, height / 24);
  const radius = Math.min(width * between(0.27, 0.155, ease(two)), height * 0.34, 170);
  const middle = between(width / 2, width * 0.235, ease(two));
  const [first, step] = [height * 0.06, (height * 0.88) / (COUNT - 1)];
  const past = 3; // steps that the tubes go on for, past the first and the last one, so that they leave the picture
  const strandAt = (x: number, grown = 1): Strand => ({ from: [x, first - step * past], to: [x, first + step * (COUNT - 1 + past)], radius, turns: 1.75, thick: thick * 0.86, gap: step, steps: [], turned, grown });
  const rungs = (x: number) => {
    const { at: on } = course(strandAt(x));
    return Array.from({ length: COUNT }, (_, i): Pose => {
      const t = (i + past) / (COUNT - 1 + past * 2);
      const [a, b] = [on(t, 0), on(t, 1)];
      const inward = (p: Point, q: Point): Point => ({ x: between(p.x, q.x, 0.03), y: between(p.y, q.y, 0.03), z: p.z });
      return { a: inward(a, b), b: inward(b, a), wide: thick, word: 0 };
    });
  };
  const mine = rungs(middle);
  const pill = (x: number, y: number, half: number, wide: number, word: number): Pose => ({ a: { x: x - half, y, z: 0 }, b: { x: x + half, y, z: 0 }, wide, word });
  const poses = Array.from({ length: COUNT }, (_, i): Pose => {
    const word = words.find((w) => w.token === i);
    const half = word && (lettersWide(word.text) * letter) / 2;
    const inCode = word && half
      ? pill(word.x + half, word.y, Math.max(0.1, half - size * 0.4), size * 1.24, 1)
      : pill(left + (long * letter) / 2, top + lines.length * size * 1.9, 0.1, 0, 0); // Python writes no brackets
    const node = nodeAt(TREE.places[i]);
    const label = /[{}]/.test(tiny.tokens[i]) ? 3 : [...word!.text].length; // the two tokens of a block lie on top of each other
    const inTree = pill(node.x, node.y, NAMES[i] ? thick * 0.6 : Math.max(0.1, (label - 1) * thick * 0.36), thick * 1.9, NAMES[i] || tiny.tokens[i] === "{" ? 0 : 1);
    const blend = (p: Pose, q: Pose, f: number): Pose => ({
      a: { x: between(p.a.x, q.a.x, f), y: between(p.a.y, q.a.y, f), z: between(p.a.z, q.a.z, f) }, b: { x: between(p.b.x, q.b.x, f), y: between(p.b.y, q.b.y, f), z: between(p.b.z, q.b.z, f) },
      wide: between(p.wide, q.wide, f), word: between(p.word, q.word, f),
    });
    return blend(blend(inCode, inTree, turnOf(tree, i)), mine[i], turnOf(strand, i));
  });

  pen.textAlign = "center";
  pen.textBaseline = "middle";
  const mono = (pixels: number) => { pen.font = `500 ${pixels}px "IBM Plex Mono", ui-monospace, Consolas, monospace`; };

  // The branches of the tree
  const branches = Math.min(ease(tree * 1.6 - 0.6), 1 - ease(strand * 2.2));
  if (branches > 0) {
    pen.strokeStyle = `rgba(255, 255, 255, ${0.3 * branches})`;
    pen.lineWidth = 4;
    pen.lineCap = "round";
    TREE.nodes.forEach((node, i) => {
      if (node.parent < 0) return;
      const [from, to] = [nodeAt(node.parent), nodeAt(i)];
      pen.beginPath();
      pen.moveTo(from.x, from.y);
      pen.bezierCurveTo(from.x, from.y + gapY * 0.6, to.x, to.y - gapY * 0.6, to.x, to.y);
      pen.stroke();
    });
    pen.fillStyle = `rgba(255, 255, 255, ${0.85 * branches})`;
    const root = nodeAt(0);
    pen.beginPath();
    pen.arc(root.x, root.y, thick * 0.5, 0, 7);
    pen.fill();
  }

  /** Under a word a tube has less shine, so that the word stays clear. */
  const under = (c: Rgb, word: number) => {
    const [edge, body, light, shine] = tones.of(c, 0);
    return word < 0.02 ? [edge, body, light, shine] : [edge, body, css(mix(mix(c, [255, 255, 255], 0.34), c, word * 0.72)), css(mix(mix(c, [255, 255, 255], 0.88), c, word * 0.92))];
  };
  const colour = (i: number): Rgb => (COLOURS[i] === INK ? NIGHT.ink : COLOURS[i]);
  const tubes = (list: Pose[]) => {
    pen.lineCap = "round";
    list.map((pose, i) => ({ pose, i })).sort((p, q) => Math.min(p.pose.a.z, p.pose.b.z) - Math.min(q.pose.a.z, q.pose.b.z)).forEach(({ pose, i }) => {
      if (pose.wide < 1) return;
      drawTube(pen, pose.a, pose.b, pose.wide, under(colour(i), pose.word));
      if (pose.word < 0.02) return;
      // The words on them; the names let go of their letters
      const word = words.find((w) => w.token === i)?.text ?? "{";
      const text = tiny.tokens[i] === "}" && tree > 0.5 ? "{ }" : word;
      const [x, y] = [(pose.a.x + pose.b.x) / 2, (pose.a.y + pose.b.y) / 2];
      const pixels = Math.min(size, pose.wide * (tree > 0.02 ? 0.58 : 1));
      mono(pixels);
      if (NAMES[i]) {
        const fall = Math.min(1, Math.max(0, bare * 1.5 - (i / COUNT) * 0.4));
        let from = x - lettersWide(text) * pixels * 0.3;
        (ALONE.test(text) ? [...text] : [text]).forEach((l, j, all) => {
          const drop = Math.max(0, fall * 1.3 - (j / all.length) * 0.3);
          const half = lettersWide(l) * pixels * 0.3;
          pen.save();
          pen.translate(from + half, y + pixels * 0.05 + drop * drop * height * 0.34);
          from += half * 2;
          pen.rotate(drop * drop * (j % 2 ? 1.6 : -1.3));
          pen.fillStyle = drop ? `rgba(255, 255, 255, ${Math.max(0, 1 - drop * drop)})` : css(INK);
          pen.fillText(l, 0, 0);
          pen.restore();
        });
      } else {
        pen.fillStyle = `rgba(255, 255, 255, ${pose.word})`;
        pen.fillText(text, x, y + pixels * 0.05);
      }
    });
  };

  const wound = (x: number, grown: number, inside: () => void) => drawStrand(pen, pen, strandAt(x, grown), NIGHT, tones, { inside });
  if (two > 0) { // the second program's strand, and a line from every step to the one that it matches
    const x = between(stage.width + radius + thick * 2, width * 0.765, ease(two)); // from outside the window
    pen.lineWidth = 2.5;
    pen.lineCap = "round";
    for (let i = 0; i < COUNT; i++) {
      const lit = ease(two * 2.6 - 1.2 - (i / COUNT) * 0.4);
      if (!lit) continue;
      const [from, to] = [middle + radius + thick, x - radius - thick];
      pen.strokeStyle = css(mix(NIGHT.flood, colour(i), 0.8));
      pen.beginPath();
      pen.moveTo(from, first + i * step);
      pen.lineTo(between(from, to, lit), first + i * step);
      pen.stroke();
    }
    wound(x, 1, () => tubes(rungs(x)));
  }
  if (strand > 0) wound(middle, ease(strand * 1.5 - 0.3), () => tubes(poses));
  else tubes(poses);

  // What the engine leaves out: types, brackets and semicolons
  if (bare < 1) {
    pen.fillStyle = `rgba(255, 255, 255, ${0.72 * (1 - ease(bare * 1.6))})`;
    mono(size);
    pen.textAlign = "left";
    for (const { text, x, y, token } of words) if (token === null) pen.fillText(text, x, y + size * 0.05);
    pen.textAlign = "center";
  }
}

export function Story({ you: { name, language, own }, still, end }: { you: You; still: boolean; end: ReactNode }) {
  const reduced = useReducedMotion();
  const [at, setAt] = useState(0);
  const [stage, list] = [useRef<HTMLCanvasElement>(null), useRef<HTMLOListElement>(null)];
  const shown = useRef({ at: 0, turned: 0.6 });
  const other = LANGUAGES[(LANGUAGES.indexOf(language) + 2) % LANGUAGES.length];

  useEffect(() => {
    const [canvas, items] = [stage.current!, [...list.current!.children]]; // kept: a frame can still come after the page has gone
    if (typeof IntersectionObserver !== "function" || typeof ResizeObserver !== "function") return;
    const now = shown.current;
    let [frame, last, seen] = [0, 0, false];
    /** How far the reader is, from 0 to 4: it stays at a picture for a while, and then goes on to the next. */
    const wanted = () => {
      const steps = items.map((li) => { const { top, height } = li.getBoundingClientRect(); return top + height / 2; });
      const line = canvas.getBoundingClientRect().width > innerWidth * 0.8 ? innerHeight * 0.77 : innerHeight * 0.54; // on a phone the words pass below the picture
      let raw = 0;
      for (let i = 0; i < LAST; i++) raw += Math.min(1, Math.max(0, (line - steps[i]) / (steps[i + 1] - steps[i])));
      const whole = Math.min(LAST - 1, Math.floor(raw));
      setAt(Math.round(raw));
      return reduced ? Math.round(raw) : whole + ease((raw - whole - 0.24) / 0.52);
    };
    const stays = () => getComputedStyle(canvas.parentElement!).position !== "static"; // else there is no room for it: it shows one step, the DNA
    const show = () => draw(canvas, stays() ? now.at : 3, now.turned, language, name);
    const step = (time: number) => {
      const ms = Math.min(50, time - last);
      last = time;
      const to = wanted();
      const [before, turned] = [now.at, now.turned];
      now.at = reduced || Math.abs(to - now.at) < 0.002 ? to : now.at + (to - now.at) * (1 - Math.exp(-ms / 110));
      if (!still && !reduced && now.at > 2.2) now.turned += ms * 0.00055;
      if (before !== now.at || turned !== now.turned) show();
      frame = requestAnimationFrame(step);
    };
    const inView = new IntersectionObserver(([entry]) => {
      seen = entry.isIntersecting;
      cancelAnimationFrame(frame);
      if (!seen) return;
      now.at = wanted();
      show();
      last = performance.now();
      frame = requestAnimationFrame(step);
    });
    const sized = new ResizeObserver(show);
    inView.observe(list.current!.parentElement!);
    sized.observe(canvas);
    void document.fonts?.load?.('500 20px "IBM Plex Mono"').then(show, () => {});
    return () => {
      cancelAnimationFrame(frame);
      inView.disconnect();
      sized.disconnect();
    };
  }, [language, name, still, reduced]);

  const STEPS: { title: string; says: ReactNode }[] = [
    { title: "This is your program", says: own ? <>A few lines of {language}, with <b>{name}</b> in them.</> : <>A few lines of {language}. Put your own name in them at the top of this page.</> },
    { title: "The names fall off", says: "So do the spaces, the punctuation, and the types where a language has them. The score counts that something has a name, but not which." },
    { title: "What stays is how it is built", says: "Set a value. Repeat. Compare. Add. The same few parts stand for the same work in all five languages." },
    { title: "In one row, that is its DNA", says: `Here it is ${COUNT} tokens long. Rename everything or translate it, and the row stays the same.` },
    { title: "Then two strands, side by side", says: <>Yours, and the same program in {other}. Every token matches, so they score <b>{tiny.score.toFixed(2)}</b> out of 1. Most pairs match in part, and CodeDNA shows you where.</> },
  ];
  return (
    <section className="story" aria-labelledby="how">
      <div className="wide-row">
        <FloatIn id="how" sub="Scroll to see how the engine reads a program.">From code to DNA</FloatIn>
        <div className="telling">
          <ol ref={list}>
            {STEPS.map((s, i) => <li key={s.title} className={i === at ? "now" : undefined}><h3>{s.title}</h3><p>{s.says}</p>{i === LAST && end}</li>)}
          </ol>
          <div className="picture"><canvas ref={stage} aria-hidden="true" /></div>
        </div>
      </div>
    </section>
  );
}
