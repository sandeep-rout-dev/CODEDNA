import { type KeyboardEvent, type ReactNode, useEffect, useId, useRef } from "react";

export type Tab = { id: string; label: string; count?: number; content: ReactNode };

/** One panel with its tabs along the top. */
export function Tabs({ tabs, active, onChange, label }: {
  tabs: Tab[]; active: string; onChange(id: string): void; label: string;
}) {
  const base = useId();
  const list = useRef<HTMLDivElement>(null);
  const move = (event: KeyboardEvent) => {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
    if (!step) return;
    event.preventDefault();
    const at = (tabs.findIndex((t) => t.id === active) + step + tabs.length) % tabs.length;
    onChange(tabs[at].id);
    (list.current?.children[at] as HTMLElement).focus();
  };
  useEffect(() => { // on a phone the tabs are wider than the panel: show the one that is open
    const row = list.current!;
    const tab = row.querySelector<HTMLElement>("[aria-selected=true]");
    if (tab) row.scrollLeft = tab.offsetLeft - (row.clientWidth - tab.offsetWidth) / 2;
  }, [active]);
  return (
    <div className="tabbed">
      <div className="tabs" role="tablist" aria-label={label} ref={list} onKeyDown={move}>
        {tabs.map((t) => (
          <button key={t.id} type="button" role="tab" id={`${base}-${t.id}`} aria-selected={t.id === active}
                  aria-controls={`${base}-panel`} tabIndex={t.id === active ? 0 : -1} onClick={() => onChange(t.id)}>
            {t.label}{t.count !== undefined && <> <span className="count"><i>(</i>{t.count.toLocaleString("en")}<i>)</i></span></>}
          </button>
        ))}
      </div>
      <div role="tabpanel" id={`${base}-panel`} aria-labelledby={`${base}-${active}`}>
        {tabs.find((t) => t.id === active)?.content}
      </div>
    </div>
  );
}
