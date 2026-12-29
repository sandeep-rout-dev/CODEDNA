import { useId } from "react";
import { type Language, LANGUAGES } from "./detect";

export function LanguageMenu({ label, value, onChange, hint }: {
  label: string; value: Language; onChange(language: Language): void; hint?: string;
}) {
  const id = useId();
  return (
    <>
      <label htmlFor={id} className="sr-text">{label}</label>
      {hint && <span id={`${id}-hint`} className="lang-hint">{hint}</span>}
      <select id={id} value={value} onChange={(e) => onChange(e.target.value as Language)}
              aria-describedby={hint ? `${id}-hint` : undefined} className="lang">
        {LANGUAGES.filter((l) => !l.unmeasured).map((l) => <option key={l.id} value={l.id}>{l.label}</option>)}
        <optgroup label="New: accuracy not measured yet">
          {LANGUAGES.filter((l) => l.unmeasured).map((l) => <option key={l.id} value={l.id}>{l.label}</option>)}
        </optgroup>
      </select>
    </>
  );
}
