import "fake-indexeddb/auto";
import { readFileSync } from "node:fs";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, test, vi } from "vitest";
import { App } from "../App";
import { Pool } from "../engine/pool";
import { listClasses } from "../store/db";

vi.mock("../engine/pool", () => ({
  warmUp: vi.fn(), workerCount: () => 1,
  Pool: { start: vi.fn(() => Promise.reject(new Error("the engine was started"))) },
}));
const user = userEvent.setup();
const sample = readFileSync("public/sample.json", "utf8");

beforeEach(() => {
  Element.prototype.scrollTo = (() => {}) as never;
  vi.stubGlobal("fetch", vi.fn(async (url: string) => {
    expect(url).toBe("/sample.json");
    return new Response(sample);
  }));
});

test("the sample opens without starting the engine, even for pairs outside the review list", async () => {
  window.location.hash = "#/class/sample";
  render(<App />);
  expect(await screen.findByText("16 analysed · 1 skipped · 4 pairs to review")).toBeVisible();
  expect(screen.getByText(/These students are invented/)).toBeVisible();
  expect(screen.queryByRole("button", { name: "Delete class" })).toBeNull();
  await user.click(screen.getByRole("tab", { name: /All pairs/ }));
  await user.click(screen.getByRole("link", { name: "gita and hari" }));
  expect(await screen.findByRole("heading", { name: "Why these two?" })).toBeVisible();
  expect(Pool.start).not.toHaveBeenCalled();
});

test("marks on the sample last until the page is closed, and are never saved", async () => {
  window.location.hash = "#/class/sample/pair/0";
  render(<App />);
  await user.click(await screen.findByRole("radio", { name: "Follow up" }));
  await user.click(screen.getByRole("link", { name: /All results/ }));
  await waitFor(() => expect(screen.getByText("Follow up", { selector: "td *" })).toBeVisible());
  expect(await listClasses()).toEqual([]);
});

test("a sample that can't be downloaded says so", async () => {
  vi.stubGlobal("fetch", vi.fn(async () => new Response("", { status: 404 })));
  window.location.hash = "#/class/sample";
  render(<App />);
  expect(await screen.findByText(/sample class could not be downloaded/i)).toBeVisible();
});

test("the sample has tests and their results ready, and running them again saves nothing", async () => {
  window.location.hash = "#/class/sample";
  render(<App />);
  await user.click(await screen.findByRole("tab", { name: "Tests" }));
  expect(screen.getByText("10 run · 7 not run")).toBeVisible();
  const shared = screen.getByRole("region", { name: "Pairs that share a rare wrong answer" });
  expect(shared).toHaveTextContent("omar and priya");
  expect(screen.getByRole("button", { name: "Run tests" })).toBeEnabled();
  expect(await listClasses()).toEqual([]);
});
