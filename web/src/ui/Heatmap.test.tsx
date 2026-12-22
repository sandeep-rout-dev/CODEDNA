import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, expect, test } from "vitest";
import { result } from "../store/example";
import { Heatmap, heatmapOrder } from "./Heatmap";

beforeEach(() => void (window.location.hash = "#/class/c1"));
const map = () => screen.getByRole("application", { name: /Class heatmap of 3 students/ });

test("arrow keys move over the pairs, each is named, and Enter opens it", () => {
  render(<Heatmap id="c1" result={result} />);
  map().focus();
  expect(screen.getByRole("status")).toHaveTextContent("asha and bilal, score 0.81");
  fireEvent.keyDown(map(), { key: "ArrowRight" });
  expect(screen.getByRole("status")).toHaveTextContent("asha and chitra, score 0.35");
  fireEvent.keyDown(map(), { key: "ArrowDown" });
  expect(screen.getByRole("status")).toHaveTextContent("bilal and chitra, score 0.20");
  fireEvent.keyDown(map(), { key: "ArrowRight" }); // the edge
  expect(screen.getByRole("status")).toHaveTextContent("bilal and chitra");
  fireEvent.keyDown(map(), { key: "Enter" });
  expect(window.location.hash).toBe("#/class/c1/pair/2");
});

test("pointing names a pair, and a pair that was not compared says so", () => {
  render(<Heatmap id="c1" result={{ ...result, pairs: result.pairs.slice(0, 1) }} />);
  const canvas = map().querySelector("canvas")!;
  canvas.getBoundingClientRect = () => ({ left: 0, top: 0, width: 300, height: 300 }) as DOMRect;
  fireEvent.pointerMove(canvas, { clientX: 150, clientY: 50 });
  expect(screen.getByRole("status")).toHaveTextContent("asha and bilal, score 0.81");
  fireEvent.pointerMove(canvas, { clientX: 250, clientY: 50 });
  expect(screen.getByRole("status")).toHaveTextContent("asha and chitra: not compared in full");
  fireEvent.click(canvas, { clientX: 250, clientY: 50 });
  expect(window.location.hash).toBe("#/class/c1");
});

test("linked students sit next to each other", () => {
  const names = ["a", "b", "c", "d"];
  expect(heatmapOrder({ ...result, analysed: names, groups: { ...result.groups, "0.50": [["b", "d"]] } })).toEqual(["b", "d", "a", "c"]);
});

test("the key names pairs that were not compared, only when there are some", () => {
  const { rerender } = render(<Heatmap id="c1" result={result} />);
  expect(screen.queryByText("not compared in full")).toBeNull();
  rerender(<Heatmap id="c1" result={{ ...result, pairs: result.pairs.slice(0, 1) }} />);
  expect(screen.getByText("not compared in full")).toBeInTheDocument();
});
