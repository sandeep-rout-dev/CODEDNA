/** The heatmap's colours: one ramp from no similarity to the same, --heat-0 to --heat-3 in tokens.css. */
const place = (score: number) => {
  const at = Math.min(Math.max(score, 0), 1) * 3;
  const step = Math.min(2, Math.floor(at));
  return [step, at - step] as const;
};

/** A score's colour as CSS, so that it follows the theme by itself. */
export function heat(score: number) {
  const [step, part] = place(score);
  return `color-mix(in srgb, var(--heat-${step + 1}) ${Math.round(part * 100)}%, var(--heat-${step}))`;
}

/** The same colour as numbers, for drawing. `ramp` holds the red, green and blue of the four steps. */
export function heatOf(ramp: number[][], score: number) {
  const [step, part] = place(score);
  return ramp[step].map((v, k) => v + (ramp[step + 1][k] - v) * part);
}
