/** A section that rises a little when it first comes into view. Where that can't be done, it is simply there. */
import { type HTMLAttributes, useEffect, useRef, useState } from "react";
import { useReducedMotion } from "./motion";

export function Rise({ className = "", ...rest }: HTMLAttributes<HTMLElement>) {
  const reduced = useReducedMotion();
  const [waiting, setWaiting] = useState(false);
  const box = useRef<HTMLElement>(null);
  useEffect(() => {
    if (reduced || typeof IntersectionObserver !== "function" || box.current!.getBoundingClientRect().top < window.innerHeight) return;
    setWaiting(true);
    const seen = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      seen.disconnect();
      setWaiting(false);
    }, { rootMargin: "0px 0px -10% 0px" });
    seen.observe(box.current!);
    return () => {
      seen.disconnect();
      setWaiting(false);
    };
  }, [reduced]);
  return <section ref={box} className={`rise${waiting ? " waiting" : ""} ${className}`} {...rest} />;
}
