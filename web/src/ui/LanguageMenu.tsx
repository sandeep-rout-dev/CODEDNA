import { useId } from "react";
import { type Language, LANGUAGES } from "./detect";

export function LanguageMenu({ label, value, onChange, hint }: {
  label: string; value: Language; onChange(language: Language): void; hint?: string;
}) {
  const id = useId();
  return (
    <span className="inline-flex items-center gap-2 text-sm">
      <label htmlFor={id} className="sr-text">{label}</label>
      <select id={id} value={value} onChange={(e) => onChange(e.target.value as Language)}
              aria-describedby={hint ? `${id}-hint` : undefined} className="lang">
        {LANGUAGES.map((l) => <option key={l.id} value={l.id}>{l.label}</option>)}
      </select>
      {hint && <span id={`${id}-hint`} className="text-soft text-xs">{hint}</span>}
    </span>
  );
}
