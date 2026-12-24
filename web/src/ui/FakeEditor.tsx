/** For page tests: a plain text box with the code editor's props, as jsdom can't type into CodeMirror. */
import type { Mark } from "./CodeEditor";
import { useWritten } from "./written";

export function FakeEditor({ label, value, onChange, marks = [], active = null, focus, onPick, startIn }: {
  label: string; value: string; onChange?(text: string): void; marks?: Mark[]; active?: number | null; focus?: [number, number][]; onPick?(id: number): void; startIn?: boolean;
}) {
  useWritten(value, !!onChange);
  return (
    <div>
      <textarea aria-label={label} autoFocus={startIn} data-focus={focus && JSON.stringify(focus)} value={value} onChange={(e) => onChange?.(e.target.value)} />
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
