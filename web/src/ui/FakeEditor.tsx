/** For page tests: a plain text box with the code editor's props, as jsdom can't type into CodeMirror. */
import type { Mark } from "./CodeEditor";

export function FakeEditor({ label, value, onChange, marks = [], active = null, onPick }: {
  label: string; value: string; onChange?(text: string): void; marks?: Mark[]; active?: number | null; onPick?(id: number): void;
}) {
  return (
    <div>
      <textarea aria-label={label} value={value} onChange={(e) => onChange?.(e.target.value)} />
      {marks.length > 0 && onPick && (
        <div role="group" aria-label={`Matches in ${label}`}>
          {marks.map((m) => (
            <button key={m.id} type="button" aria-pressed={m.id === active} onClick={() => onPick(m.id)}
                    aria-label={`Match ${m.id}, ${m.lines.map(([a, b]) => (a === b ? `line ${a}` : `lines ${a} to ${b}`)).join(", ")}`}>
              {m.id}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
