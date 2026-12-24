/** The three themes, each shown in its own colours. The one that is pressed spreads over the page from there. */
import { useEffect, useRef } from "react";
import { stepsOf } from "../../ui/kinds";
import { Check } from "../../ui/icons";
import { FloatIn } from "../../ui/Rise";
import { drawStrand, ready, Tones } from "../../ui/strand";
import { type Theme, THEMES } from "../../ui/theme";
import { lookOf, type Tint } from "../../ui/world";
import { tiny } from "./YourCode";

const STEPS = stepsOf(tiny.tokens);
const SAYS: Record<Theme, { tint: Tint; says: string }> = {
  light: { tint: "amber", says: "White pages, bright colours." },
  dark: { tint: "blue", says: "Easy on the eyes at night." },
  glow: { tint: "coral", says: "Plum, with a warm light." },
};

function Tile({ theme, chosen, onChoose }: { theme: Theme; chosen: boolean; onChoose(from: Element): void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const { tint, says } = SAYS[theme];
  useEffect(() => {
    if (typeof ResizeObserver !== "function") return;
    const tile = canvas.current!;
    const show = () => {
      const stage = ready(tile);
      if (!stage) return;
      const { pen, width, height } = stage;
      const look = lookOf(tint, theme);
      const radius = height * 0.3;
      drawStrand(pen, pen, { from: [width * 0.02, height * 1.1], to: [width * 1.04, -height * 0.1], radius, turns: 1.15, thick: radius * 0.15, gap: radius * 0.42, steps: STEPS, turned: 0.7 }, look, new Tones(look.flood), { shadow: 12 });
    };
    const sized = new ResizeObserver(show);
    sized.observe(tile);
    return () => sized.disconnect();
  }, [theme, tint]);
  return (
    <li>
      <button type="button" data-theme={theme} className={`flooded tint-${tint}`} aria-pressed={chosen} onClick={(e) => onChoose(e.currentTarget)}>
        <canvas ref={canvas} aria-hidden="true" />
        <b>{theme[0].toUpperCase() + theme.slice(1)}{chosen && <Check size={30} />}</b> <span>{says}</span>
      </button>
    </li>
  );
}

export function Worlds({ theme, onTheme }: { theme: Theme; onTheme(chosen: Theme, from?: Element): void }) {
  return (
    <section className="worlds wide-row" aria-labelledby="worlds">
      <FloatIn id="worlds" sub="Choose one here, or at the foot of any page. It is remembered.">Three ways to look at it</FloatIn>
      <ul>{THEMES.map((t) => <Tile key={t} theme={t} chosen={t === theme} onChoose={(from) => onTheme(t, from)} />)}</ul>
    </section>
  );
}
