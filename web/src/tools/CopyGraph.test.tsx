import { fireEvent, render, screen, within } from "@testing-library/react";
import { expect, test, vi } from "vitest";
import { pairKey } from "../engine/types";
import { result, review, submissions } from "../store/example";
import { CopyGraph } from "./CopyGraph";

// The drawing itself is checked in the browser tests; here, what it is asked to draw.
vi.mock("../ui/GraphCanvas", () => ({
  GraphCanvas: ({ dots, edges, arrows }: { dots: Map<string, unknown>; edges: { source: string; target: string; ordered: boolean }[]; arrows: boolean }) => (
    <div>
      {[...dots.keys()].map((name) => <i key={name} data-dot>{name}</i>)}
      {edges.map((e) => <b key={e.source + e.target} data-edge>{`${e.source}${arrows && e.ordered ? ">" : "-"}${e.target}`}</b>)}
    </div>
  ),
}));

const show = (reviews = {}, people = submissions) =>
  render(<CopyGraph id="c1" result={result} reviews={reviews} submissions={people} />);
const slider = () => screen.getByRole("slider", { name: /minimum score/i });
const move = (value: string) => fireEvent.change(slider(), { target: { value } });
const listed = () => [...document.querySelectorAll(".members")].map((m) => m.textContent);
const drawn = () => [...document.querySelectorAll("[data-dot]")].map((t) => t.textContent).sort();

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
  expect(document.querySelectorAll("[data-edge]")).toHaveLength(1);
  move("0.35"); // 0.81 and 0.35, not 0.20
  expect(document.querySelectorAll("[data-edge]")).toHaveLength(2);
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


test("arrows show only which submission came in earlier, and can be turned off", async () => {
  const at = { asha: "2026-03-02T09:00:00.000Z", bilal: "2026-03-01T09:00:00.000Z" } as Record<string, string>;
  show({}, submissions.map((s) => ({ ...s, submittedAt: at[s.name] ?? null })));
  const edges = () => [...document.querySelectorAll("[data-edge]")].map((e) => e.textContent);
  expect(edges()).toEqual(["bilal>asha"]);
  expect(screen.getByText(/An arrow points from the earlier submission to the later one\. It doesn't show who wrote the code\./)).toBeVisible();
  const timeline = screen.getByRole("group", { name: "Submission times of group 1" });
  expect(timeline.textContent).toMatch(/bilal.*asha/);
  fireEvent.click(screen.getByLabelText("Show submission times as arrows"));
  expect(edges()).toEqual(["bilal-asha"]);
});

test("without submission times there is no arrow setting, and the page says how to add them", () => {
  show({}, submissions.map((s) => ({ ...s, submittedAt: null })));
  expect(screen.queryByLabelText("Show submission times as arrows")).toBeNull();
  expect(screen.getByText(/No submission times were added/)).toBeVisible();
});
