/** A strip of coloured bands made from someone's name, as a gel shows DNA. Decoration: it means nothing else. */
export function NameStrip({ name }: { name: string }) {
  let seed = 7;
  const next = (letter: number) => (seed = (seed * 31 + letter) % 9973);
  const bands = Array.from({ length: 26 }, (_, i) => next(name.charCodeAt(i % (name.length || 1)) || i));
  return (
    <svg className="name-strip" viewBox="0 0 260 64" preserveAspectRatio="none" aria-hidden="true">
      {bands.map((n, i) => <rect key={i} x={i * 10 + 1} width={3 + (n % 5)} y={n % 3 ? 0 : 10} height={n % 3 ? 64 : 44} rx="1.5" className={`band-${n % 4}`} />)}
    </svg>
  );
}
