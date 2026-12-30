/**
 * The tools at the top of a page swell towards the pointer, like keys pushed up from below: the nearest one
 * most, its neighbours a little. Each has a spring of its own. The numbers go into --near, from 0 to 1, and
 * the look is in shell.css. Fingers have no pointer to follow, and people who asked for less motion get none.
 */
import { type RefObject, useEffect } from "react";

const REACH = 340; // pixels from a tab's middle at which it starts to feel the pointer: past its neighbour, short of the one after that
const ROOM = 70; // pixels that must be free in the row for the tabs to grow into
const STIFF = 210, DAMP = 21; // a quick spring that swings over only a little

/** How strongly something at this distance is pulled: 1 in the middle, 0 at REACH, and smooth at both ends. */
export const pull = (distance: number) => (Math.abs(distance) >= REACH ? 0 : (1 + Math.cos((Math.PI * distance) / REACH)) / 2);

/** One step of the spring towards `goal`. Returns where it is and how fast it moves. */
export function step(at: number, speed: number, goal: number, seconds: number): [at: number, speed: number] {
  const faster = speed + (STIFF * (goal - at) - DAMP * speed) * seconds;
  return [at + faster * seconds, faster];
}

export function useDock(list: RefObject<HTMLElement | null>, tabs: string, reduced: boolean) {
  useEffect(() => {
    const box = list.current;
    if (!box || reduced || typeof matchMedia !== "function" || !matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    let keys: { at: number; speed: number; goal: number; middle: number; tab: HTMLElement }[] = [];
    let frame = 0, last = 0;
    /** Where the tabs are at rest. Measured before anything moves, or they would run away from the pointer. */
    const measure = () => {
      const taken = [...box.children].reduce((sum, item) => sum + item.getBoundingClientRect().width, 0);
      if (box.clientWidth - taken < ROOM) return void (keys = []); // too full, or scrolled: they would push each other about
      keys = [...box.querySelectorAll<HTMLElement>("a")].map((tab) => {
        const { left, width } = tab.getBoundingClientRect();
        return { at: 0, speed: 0, goal: 0, middle: left + width / 2, tab };
      });
    };
    const draw = (now: number) => {
      const seconds = Math.min((now - last) / 1000, 1 / 30); // after a pause it goes on, it doesn't jump
      last = now;
      let moving = false;
      for (const key of keys) {
        [key.at, key.speed] = step(key.at, key.speed, key.goal, seconds);
        if (Math.abs(key.goal - key.at) < 0.002 && Math.abs(key.speed) < 0.02) [key.at, key.speed] = [key.goal, 0];
        else moving = true;
        if (key.at) key.tab.style.setProperty("--near", key.at.toFixed(3));
        else key.tab.style.removeProperty("--near");
      }
      frame = moving ? requestAnimationFrame(draw) : 0;
    };
    const go = () => {
      if (frame) return;
      last = performance.now();
      frame = requestAnimationFrame(draw);
    };
    const follow = (event: PointerEvent) => {
      if (event.pointerType === "touch") return;
      if (!frame && keys.every((k) => !k.at)) measure();
      for (const key of keys) key.goal = pull(event.clientX - key.middle);
      go();
    };
    const rest = () => {
      for (const key of keys) key.goal = 0;
      go();
    };
    box.addEventListener("pointermove", follow);
    box.addEventListener("pointerleave", rest);
    window.addEventListener("resize", rest);
    return () => {
      cancelAnimationFrame(frame);
      for (const { tab } of keys) tab.style.removeProperty("--near");
      box.removeEventListener("pointermove", follow);
      box.removeEventListener("pointerleave", rest);
      window.removeEventListener("resize", rest);
    };
  }, [tabs, reduced]);
}
