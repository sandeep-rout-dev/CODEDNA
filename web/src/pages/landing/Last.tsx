/** One last invitation: large words with the DNA through them, as on the first screen. */
import { useRef } from "react";
import { stepsOf } from "../../ui/kinds";
import { FloatIn } from "../../ui/Rise";
import { type Plan, useStrand } from "../../ui/useStrand";
import { tiny } from "./YourCode";

const STEPS = stepsOf(tiny.tokens);
const plan = (width: number, height: number): Plan => {
  if (width < height * 0.8) { // down the page on a phone, as on the first screen
    const radius = width * 0.49;
    return { from: [width / 2, -60], to: [width / 2, height + 60], radius, turns: (height + 120) / (radius * 4.3), thick: radius * 0.08, gap: radius * 0.24 };
  }
  const radius = Math.min(height * 0.42, width * 0.4);
  return { from: [-width * 0.05, height * 0.62], to: [width * 1.05, height * 0.36], radius, turns: (width * 1.1) / (radius * 4.3), thick: radius * 0.075, gap: radius * 0.21 };
};

export function Last({ still }: { still: boolean }) {
  const [box, back, front] = [useRef<HTMLElement>(null), useRef<HTMLCanvasElement>(null), useRef<HTMLCanvasElement>(null)];
  useStrand({ box, back, front, plan, tint: "coral", steps: STEPS, still, shadow: 18, moat: 5 });
  return (
    <section className="last flooded tint-coral" aria-labelledby="last" ref={box}>
      <canvas className="strand" ref={back} aria-hidden="true" />
      <FloatIn id="last">Two programs. <br />A few seconds.</FloatIn>
      <canvas className="strand before" ref={front} aria-hidden="true" />
      <p className="big-buttons"><a className="button main" href="#/tools/similarity">Compare your own programs</a></p>
    </section>
  );
}
