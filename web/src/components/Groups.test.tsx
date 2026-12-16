import { fireEvent, render, screen, within } from "@testing-library/react";
import { expect, test } from "vitest";
import { pairKey } from "../engine/types";
import { result, review } from "../store/example";
import { Groups } from "./Groups";

const show = (reviews = {}) => render(<Groups id="c1" result={result} reviews={reviews} />);
const slider = () => screen.getByRole("slider", { name: /minimum score/i });
const move = (value: string) => fireEvent.change(slider(), { target: { value } });
const listed = () => screen.queryAllByRole("listitem").map((li) => li.querySelector(".members")!.textContent);
const drawn = () => [...document.querySelectorAll("svg text")].map((t) => t.textContent).sort();

test("the slider runs from 0.30 to 0.95 and starts at 0.50", () => {
  show();
  expect(slider()).toHaveAttribute("min", "0.3");
  expect(slider()).toHaveAttribute("max", "0.95");
  expect(slider()).toHaveAttribute("step", "0.05");
  expect(slider()).toHaveValue("0.5");
  expect(screen.getByText("0.50")).toBeVisible();
});

test("the list names the same members as the graph", () => {
  show();
  expect(listed()).toEqual(["asha, bilal"]);
  expect(drawn()).toEqual(["asha", "bilal"]);
  move("0.35");
  expect(listed()).toEqual(["asha, bilal, chitra"]);
  expect(drawn()).toEqual(["asha", "bilal", "chitra"]);
});

test("links are the pairs that score at least the slider value", () => {
  show();
  expect(document.querySelectorAll("svg line")).toHaveLength(1);
  move("0.35"); // 0.81 and 0.35, not 0.20
  expect(document.querySelectorAll("svg line")).toHaveLength(2);
  expect(within(screen.getByRole("listitem")).getAllByRole("link").map((a) => a.getAttribute("href")))
    .toEqual(["#/class/c1/pair/0", "#/class/c1/pair/1"]);
});

test("no source is suggested, and marks are shown", () => {
  show({ [pairKey("asha", "bilal")]: review("followup") });
  expect(document.body.textContent).not.toMatch(/source|original|first/i);
  expect(screen.getByText(/Follow up/)).toBeVisible();
});

test("nothing linked is explained", () => {
  show();
  move("0.95");
  expect(screen.getByText("No two submissions score 0.95 or more.")).toBeVisible();
});

test("separate groups never overlap in the picture", () => {
  const names = ["a", "b", "c", "d", "e", "f", "g", "h"];
  const pairs = [0, 2, 4, 6].map((i) => ({ ...result.pairs[0], a: names[i], b: names[i + 1], score: 0.9 }));
  const groups = { ...result.groups, "0.50": pairs.map((p) => [p.a, p.b]) };
  render(<Groups id="c1" result={{ ...result, pairs, groups }} reviews={{}} />);
  const boxes = [...document.querySelectorAll("svg line")].map((l) => {
    const [x1, y1, x2, y2] = ["x1", "y1", "x2", "y2"].map((k) => Number(l.getAttribute(k)));
    return [Math.min(x1, x2), Math.min(y1, y2), Math.max(x1, x2), Math.max(y1, y2)];
  });
  expect(boxes).toHaveLength(4);
  for (const [i, p] of boxes.entries())
    for (const q of boxes.slice(i + 1))
      expect(p[2] < q[0] || q[2] < p[0] || p[3] < q[1] || q[3] < p[1]).toBe(true);
});
