/**
 * Draws DNA: two shaded tubes that wind around each other, and the steps between them.
 * What lies behind and what lies in front can go on two canvases, with words between them.
 */
export type Rgb = readonly [number, number, number];
export type Point = { x: number; y: number; z: number };
type Pen = CanvasRenderingContext2D;

/** The colours around it: what far parts fade into, the shadow it throws, the two long tubes, and what INK is drawn in. */
export type Look = { flood: Rgb; shade: Rgb; tube: Rgb; ink: Rgb };

export type Strand = {
  from: readonly [number, number]; to: readonly [number, number];
  radius: number; turns: number; thick: number;
  /** Pixels from one step to the next, and the colours of the steps, one after the other. */
  gap: number; steps: readonly Rgb[];
  /** How far it has turned, in radians. */
  turned: number;
  /** How much of it is there yet, from 0 to 1. */
  grown?: number;
  /** Where a wave runs along it, from 0 to 1. */
  wave?: number | null;
  /** A finger or a mouse, which it swells towards. */
  near?: { x: number; y: number; push: number } | null;
};

/** The darkest steps. On a dark page they would not be seen, so each look has its own colour for them. */
export const INK: Rgb = [22, 10, 51];
const WHITE: Rgb = [255, 255, 255];
const NIGHT: Rgb = [16, 6, 44];
export const mix = (a: Rgb, b: Rgb, part: number): Rgb => [a[0] + (b[0] - a[0]) * part, a[1] + (b[1] - a[1]) * part, a[2] + (b[2] - a[2]) * part];
export const hex = (text: string): Rgb => [1, 3, 5].map((i) => parseInt(text.slice(i, i + 2), 16)) as unknown as Rgb;
export const css = (c: Rgb) => `rgb(${Math.round(c[0])} ${Math.round(c[1])} ${Math.round(c[2])})`;

/** One tube is four lines on top of each other: its dark edge, its body, the light on it and a thin shine. */
const LAYERS = [{ wide: 1, off: 0 }, { wide: 0.8, off: 0.08 }, { wide: 0.42, off: 0.17 }, { wide: 0.13, off: 0.27 }];
const [LIGHT_X, LIGHT_Y] = [-0.45, -0.89]; // from above, a little from the left
const FAR = 0.45; // how much of the page's colour the farthest parts take on
const LEVELS = 18;

/** The four colours of a tube at each depth, worked out once. */
export class Tones {
  private readonly kept = new Map<Rgb, string[][]>();
  constructor(private readonly flood: Rgb) {}
  /** Slowly at first, so that no edge shows where a tube comes round from the front to the back. */
  level = (z: number) => (z >= 0 ? 0 : Math.min(LEVELS, Math.round(z * z * LEVELS)));
  of(colour: Rgb, level: number): string[] {
    let all = this.kept.get(colour);
    if (!all) this.kept.set(colour, (all = []));
    if (!all[level]) {
      const body = mix(colour, this.flood, (level / LEVELS) * FAR);
      all[level] = [mix(body, NIGHT, 0.34), body, mix(body, WHITE, 0.34), mix(body, WHITE, 0.88)].map(css);
    }
    return all[level];
  }
}

/** A straight tube with round ends. */
export function drawTube(pen: Pen, a: Point, b: Point, wide: number, tones: string[]) {
  const [dx, dy] = [b.x - a.x, b.y - a.y];
  const long = Math.hypot(dx, dy) || 1;
  const [nx, ny] = [-dy / long, dx / long];
  const lit = (nx * LIGHT_X + ny * LIGHT_Y) * wide;
  LAYERS.forEach((layer, i) => {
    const [ox, oy] = [nx * lit * layer.off, ny * lit * layer.off];
    pen.lineWidth = wide * layer.wide;
    pen.strokeStyle = tones[i];
    pen.beginPath();
    pen.moveTo(a.x + ox, a.y + oy);
    pen.lineTo(b.x + ox, b.y + oy);
    pen.stroke();
  });
}

/** Where the strand's two tubes are, `t` from 0 to 1 along it, and how much it swells there. */
export function course({ from, to, radius, turns, turned, near = null }: Strand) {
  const long = Math.hypot(to[0] - from[0], to[1] - from[1]) || 1;
  const [ux, uy] = [(to[0] - from[0]) / long, (to[1] - from[1]) / long];
  const swell = (t: number) => {
    if (!near?.push) return 0;
    const away = ((from[0] + ux * t * long - near.x) ** 2 + (from[1] + uy * t * long - near.y) ** 2) / (radius * 0.8) ** 2;
    return Math.exp(-away) * near.push;
  };
  const at = (t: number, side: 0 | 1): Point => {
    const angle = turned + t * turns * Math.PI * 2 + side * Math.PI;
    const z = Math.sin(angle);
    const reach = radius * (1 + z * 0.1 + swell(t) * 0.2) * Math.cos(angle);
    const along = t * long + z * radius * 0.15;
    return { x: from[0] + ux * along - uy * reach, y: from[1] + uy * along + ux * reach, z };
  };
  return { long, swell, at };
}

export function drawStrand(back: Pen, front: Pen, strand: Strand, look: Look, tones: Tones, { shadow = 0, moat = 0, inside }: {
  shadow?: number; moat?: number;
  /** Draws the steps, instead of those that `steps` asks for. */
  inside?(): void;
} = {}) {
  const { thick, grown = 1, wave = null } = strand;
  const { long, swell, at } = course(strand);
  const width = (t: number, z: number) => thick * (1 + z * 0.2) * (1 + swell(t) * 0.3);

  // The two long tubes, cut where they go from the back to the front, get lighter or darker, or thicker.
  type Run = { points: Point[]; level: number; wide: number };
  const count = Math.ceil(long / 9);
  const runs: Record<"back" | "front", Run[]> = { back: [], front: [] };
  for (const side of [0, 1] as const) {
    let last: Point | null = null;
    let run: Run | null = null;
    let where: "back" | "front" | null = null;
    for (let i = 0; i <= count && i / count <= grown; i++) {
      const t = i / count;
      const point = at(t, side);
      if (last) {
        const z = (last.z + point.z) / 2;
        const level = tones.level(z);
        const here = z < 0 ? "back" : "front";
        const wide = width(t, z);
        if (!run || here !== where || level !== run.level || Math.abs(wide - run.wide) > 0.4) {
          // Each run starts one step early: the two then lie on top of each other, and no gap shows.
          const before: Point[] = run ? run.points.slice(-3, -1) : [];
          run = { points: [...before, last], level, wide };
          runs[here].push(run);
          where = here;
        }
        run.points.push(point);
      }
      last = point;
    }
  }
  const trace = (pen: Pen, points: Point[], off: number) => {
    pen.beginPath();
    points.forEach((p, i) => {
      const [a, b] = [points[Math.max(0, i - 1)], points[Math.min(points.length - 1, i + 1)]];
      const l = Math.hypot(b.x - a.x, b.y - a.y) || 1;
      const [nx, ny] = [-(b.y - a.y) / l, (b.x - a.x) / l];
      const lit = off ? (nx * LIGHT_X + ny * LIGHT_Y) * off : 0;
      if (i) pen.lineTo(p.x + nx * lit, p.y + ny * lit);
      else pen.moveTo(p.x + nx * lit, p.y + ny * lit);
    });
    pen.stroke();
  };
  const tubes = (pen: Pen, list: Run[]) => LAYERS.forEach((layer, i) => {
    for (const run of list) {
      pen.lineWidth = run.wide * 1.35 * layer.wide;
      pen.strokeStyle = tones.of(look.tube, run.level)[i];
      trace(pen, run.points, run.wide * 1.35 * layer.off);
    }
  });

  back.lineJoin = front.lineJoin = "round";
  back.lineCap = front.lineCap = "butt";
  if (shadow) {
    back.save();
    back.translate(shadow * 0.55, shadow);
    back.strokeStyle = css(look.shade);
    for (const run of [...runs.back, ...runs.front]) {
      back.lineWidth = run.wide * 1.35;
      trace(back, run.points, 0);
    }
    back.restore();
  }
  tubes(back, runs.back);

  back.lineCap = "round";
  const steps: { z: number; draw(): void }[] = [];
  const total = Math.max(1, Math.round(long / strand.gap));
  inside?.();
  for (let i = 0; i <= total && !inside; i++) {
    const t = i / total;
    const out = Math.min(1, Math.max(0, (grown - t) * 9)); // each one opens when the strand has reached it
    if (!out) continue;
    const [one, other] = [at(t, 0), at(t, 1)];
    const middle = { x: (one.x + other.x) / 2, y: (one.y + other.y) / 2, z: 0 };
    const lift = wave === null ? 0 : Math.exp(-(((t - wave) / 0.045) ** 2));
    [one, other].forEach((end, side) => {
      const reach = out * 0.97;
      const tip = { x: middle.x + (end.x - middle.x) * reach, y: middle.y + (end.y - middle.y) * reach, z: end.z };
      const colour = strand.steps[(side ? i + (strand.steps.length >> 1) : i) % strand.steps.length];
      steps.push({ z: end.z, draw: () => drawTube(back, middle, tip, width(t, end.z * 0.7) * (1 + lift * 0.6), tones.of(colour === INK ? look.ink : colour, tones.level(end.z * 0.9))) });
    });
  }
  steps.sort((a, b) => a.z - b.z).forEach((s) => s.draw());

  if (moat) { // a thin line of the page's colour around what passes in front, so that the words stay clear
    front.strokeStyle = css(look.flood);
    front.lineCap = "butt";
    for (const { points, wide } of runs.front)
      for (let i = 1; i < points.length; i++) {
        if (points[i].z < 0.12) continue; // where it comes round from the back there is nothing to keep clear yet
        front.lineWidth = wide * 1.35 + moat * 2 * Math.min(1, (points[i].z - 0.12) * 3);
        front.beginPath();
        front.moveTo(points[i - 1].x, points[i - 1].y);
        front.lineTo(points[i].x + (points[i].x - points[i - 1].x) * 0.3, points[i].y + (points[i].y - points[i - 1].y) * 0.3);
        front.stroke();
      }
  }
  front.lineCap = "butt";
  tubes(front, runs.front);
}

/** Makes a canvas as sharp as the screen, clears it, and gives its pen in CSS pixels. */
export function ready(canvas: HTMLCanvasElement): { pen: Pen; width: number; height: number } | null {
  const pen = canvas.getContext("2d");
  const [width, height] = [canvas.clientWidth, canvas.clientHeight];
  if (!pen || !width || !height) return null;
  const sharp = Math.min(2, devicePixelRatio || 1);
  const [w, h] = [Math.round(width * sharp), Math.round(height * sharp)];
  if (canvas.width !== w || canvas.height !== h) [canvas.width, canvas.height] = [w, h];
  pen.setTransform(sharp, 0, 0, sharp, 0, 0);
  pen.clearRect(0, 0, width, height);
  return { pen, width, height };
}
