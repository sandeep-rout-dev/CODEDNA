/** Keeps a strand of DNA alive on its canvas: it grows in, turns, swells towards the mouse and can be spun. */
import { type RefObject, useEffect, useRef } from "react";
import { useReducedMotion } from "./motion";
import { drawStrand, type Look, mix, ready, type Rgb, type Strand, Tones } from "./strand";
import { lookOf, type Tint } from "./world";

export type Plan = Pick<Strand, "from" | "to" | "radius" | "turns" | "thick" | "gap">;
export type Spinner = { /** Turns faster for a moment. */ kick(speed: number): void; /** Sends a wave along it. */ wave(): void };

const FLOOD = 900; // ms for the colours around it to become those of the next world

export function useStrand({ box, back, front, plan, tint, steps, still = false, rests = false, shadow = 0, moat = 0 }: {
  /** Where a finger or a mouse can take hold of it. */
  box: RefObject<HTMLElement | null>;
  back: RefObject<HTMLCanvasElement | null>;
  /** Left out where nothing stands between its two halves. */
  front?: RefObject<HTMLCanvasElement | null>;
  plan(width: number, height: number): Plan;
  tint: Tint; steps: readonly Rgb[];
  still?: boolean;
  /** Turns when it arrives and when it is touched, and then comes to rest. */
  rests?: boolean;
  shadow?: number; moat?: number;
}): Spinner {
  const reduced = useReducedMotion();
  const quiet = still || reduced;
  const kept = useRef({ turned: 0.9, speed: rests ? 2.6 : 0.5, grown: 0, wave: null as number | null });
  const world = useRef(tint);
  const spinner = useRef<Spinner>({ kick() {}, wave() {} });
  const changeTo = useRef<((next: Tint) => void) | null>(null);
  const wanted = useRef(plan);
  wanted.current = plan;

  useEffect(() => {
    const [canvas, fore, area] = [back.current!, front?.current, box.current!]; // kept: a frame can still come after the page has gone
    if (typeof ResizeObserver !== "function" || typeof IntersectionObserver !== "function") return; // a picture less, and nothing else
    const now = kept.current;
    const idle = rests ? 0 : 0.42; // radians a second
    if (quiet) Object.assign(now, { grown: 1, wave: null, speed: 0 });
    let [frame, last, seen, held] = [0, 0, false, null as number | null];
    let [look, tones] = [lookOf(world.current), null as Tones | null];
    let change: { from: Look; to: Look; part: number } | null = null;
    let theme = document.documentElement.dataset.theme;
    const near = { x: 0, y: 0, push: 0, wanted: 0 };

    const show = () => {
      const behind = ready(canvas);
      const before = fore ? ready(fore) : behind;
      if (!behind || !before) return;
      tones ??= new Tones(look.flood);
      drawStrand(behind.pen, before.pen, { ...wanted.current(behind.width, behind.height), steps, turned: now.turned, grown: 1 - (1 - now.grown) ** 3, wave: now.wave, near },
        look, tones, { shadow, moat });
    };
    const colour = (next: Look) => { look = next; tones = null; };
    const step = (time: number) => {
      const ms = Math.min(50, time - last);
      last = time;
      now.grown = Math.min(1, now.grown + ms / 1700);
      now.speed += (idle - now.speed) * (1 - Math.exp(-ms / 750));
      if (held === null) now.turned += (now.speed * ms) / 1000;
      if (now.wave !== null) now.wave = now.wave > 1.15 ? null : now.wave + ms / 1000;
      near.push += (near.wanted - near.push) * (1 - Math.exp(-ms / 170));
      if (change) {
        const part = (change.part = Math.min(1, change.part + ms / FLOOD));
        const { from, to } = change;
        colour(part === 1 ? to : { ...to, flood: mix(from.flood, to.flood, part), shade: mix(from.shade, to.shade, part), tube: mix(from.tube, to.tube, part) });
        if (part === 1) change = null;
      }
      show();
      const busy = !rests || held !== null || now.grown < 1 || Math.abs(now.speed) > 0.02 || now.wave !== null || change || Math.abs(near.wanted - near.push) > 0.01;
      frame = busy ? requestAnimationFrame(step) : 0;
    };
    const run = () => {
      if (frame || !seen || quiet) return;
      last = performance.now();
      frame = requestAnimationFrame(step);
    };
    const stop = () => { cancelAnimationFrame(frame); frame = 0; };

    const turnTo = (next: Tint) => {
      const to = lookOf(next);
      if (quiet || !seen) { change = null; colour(to); show(); return; }
      change = { from: look, to, part: 0 };
      run();
    };
    changeTo.current = turnTo;
    spinner.current = {
      kick(speed) { if (!quiet) { now.speed = Math.min(7, now.speed + speed); run(); } },
      wave() { if (!quiet) { now.wave = -0.05; run(); } },
    };

    const sized = new ResizeObserver(show);
    const inView = new IntersectionObserver(([entry]) => { seen = entry.isIntersecting; if (seen) { show(); run(); } else stop(); });
    const themed = new MutationObserver(() => {
      if (theme === document.documentElement.dataset.theme) return;
      theme = document.documentElement.dataset.theme;
      change = null;
      colour(lookOf(world.current));
      show();
    });
    sized.observe(canvas);
    inView.observe(canvas);
    themed.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });

    const listening = new AbortController();
    const { signal } = listening;
    const place = (e: PointerEvent) => {
      const { left, top } = canvas.getBoundingClientRect();
      Object.assign(near, { x: e.clientX - left, y: e.clientY - top });
    };
    let [moved, movedAt] = [0, 0];
    area.addEventListener("pointerdown", (e) => {
      if (e.button || (e.target as Element).closest("a, button, input, label, select, textarea, summary")) return;
      held = e.clientX;
      moved = 0;
      place(e);
      near.wanted = 1;
      run();
    }, { signal });
    window.addEventListener("pointermove", (e) => {
      if (held === null) {
        if (e.pointerType !== "mouse" || !area.contains(e.target as Node)) return;
        place(e);
        near.wanted = 1;
        run();
        return;
      }
      place(e);
      const { from, to, turns } = wanted.current(canvas.clientWidth, canvas.clientHeight);
      const lying = Math.abs(to[0] - from[0]) > Math.abs(to[1] - from[1]);
      const by = (e.clientX - held) * (lying ? (turns * Math.PI * 2) / Math.abs(to[0] - from[0]) : 0.01);
      held = e.clientX;
      now.turned -= by;
      moved = moved * 0.7 - by * 0.3 * 60;
      movedAt = performance.now();
      if (quiet) show();
    }, { signal });
    const letGo = () => {
      if (held === null) return;
      held = null;
      near.wanted = 0;
      if (!quiet) { now.speed = performance.now() - movedAt > 80 ? 0 : Math.max(-14, Math.min(14, moved)); run(); } // held still before: it stays there
    };
    window.addEventListener("pointerup", letGo, { signal });
    window.addEventListener("pointercancel", letGo, { signal });
    area.addEventListener("pointerleave", () => { if (held === null) { near.wanted = 0; run(); } }, { signal });

    return () => {
      stop();
      for (const watcher of [sized, inView, themed]) watcher.disconnect();
      listening.abort();
      spinner.current = { kick() {}, wave() {} };
      changeTo.current = null;
    };
  }, [quiet, rests, steps, shadow, moat]);

  useEffect(() => {
    if (world.current === tint) return;
    world.current = tint;
    changeTo.current?.(tint);
  }, [tint]);

  return useRef<Spinner>({ kick: (speed) => spinner.current.kick(speed), wave: () => spinner.current.wave() }).current;
}
