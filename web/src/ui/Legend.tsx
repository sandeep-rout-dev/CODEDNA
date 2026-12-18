export type Signal = "structure" | "tokens" | "behaviour";

export function Legend({ items }: { items: { signal: Signal; label: string; value: string }[] }) {
  return (
    <ul className="legend">
      {items.map((item) => (
        <li key={item.signal}>
          <span className={`dot ${item.signal}`} aria-hidden="true" />
          <span className="name">{item.label}</span>
          <b>{item.value}</b>
        </li>
      ))}
    </ul>
  );
}
