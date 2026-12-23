/** Text in which "C++" stays on one line. Firefox may otherwise break it after the first plus. */
export function Prose({ children }: { children: string }) {
  return children.split(/(C\+\+[,.?]?)/).map((part, i) => (i % 2 ? <span key={i} className="whole">{part}</span> : part));
}
