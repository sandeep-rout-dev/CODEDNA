/**
 * The sections of a long page, beside the text. The part of the address after "#" already names the
 * page, so it can't name a section too: these are buttons that scroll to a section's heading and move
 * the focus there, so that a keyboard or a screen reader goes on reading from it.
 */
import { useEffect, useState } from "react";
import { useReducedMotion } from "../ui/motion";

export const idOf = (title: string) => title.toLowerCase().replace(/[^a-z]+/g, "-");
/** What a heading needs so that a button can lead to it. */
export const place = (title: string) => ({ id: idOf(title), tabIndex: -1 });

export function OnThisPage({ sections }: { sections: { title: string; within?: string[] }[] }) {
  const reduced = useReducedMotion();
  const [here, setHere] = useState(sections[0].title);
  useEffect(() => {
    const titles = sections.flatMap((s) => [s.title, ...(s.within ?? [])]);
    const look = () => {
      const end = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4;
      const passed = titles.filter((t) => document.getElementById(idOf(t))!.getBoundingClientRect().top < 140);
      setHere((end && window.scrollY ? titles : passed).at(-1) ?? titles[0]);
    };
    look();
    window.addEventListener("scroll", look, { passive: true });
    return () => window.removeEventListener("scroll", look);
  }, [sections]);

  const open = (title: string) => {
    const heading = document.getElementById(idOf(title))!;
    heading.scrollIntoView?.({ behavior: reduced ? "instant" : "smooth" });
    heading.focus({ preventScroll: true });
  };
  const jump = (title: string) => (
    <button type="button" aria-current={title === here ? "location" : undefined} onClick={() => open(title)}>{title.split(":")[0]}</button>
  );
  return (
    <nav className="on-page" aria-labelledby="on-page">
      <p id="on-page">On this page</p>
      <ul>
        {sections.map(({ title, within }) => (
          <li key={title}>{jump(title)}{within && <ul>{within.map((t) => <li key={t}>{jump(t)}</li>)}</ul>}</li>
        ))}
      </ul>
    </nav>
  );
}
