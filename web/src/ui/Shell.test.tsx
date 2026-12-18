import "fake-indexeddb/auto";
import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, test, vi } from "vitest";
import { App } from "../App";
import { TOOLS } from "./tools";

vi.mock("../engine/pool", () => ({ warmUp: vi.fn(), Pool: {}, workerCount: () => 1 }));
const user = userEvent.setup();

function system(light: boolean) {
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: query.includes("light") ? light : !light, media: query,
    addEventListener() {}, removeEventListener() {},
  }));
}

beforeEach(() => {
  localStorage.clear();
  delete document.documentElement.dataset.theme;
  system(false);
});

async function open(hash: string) {
  window.location.hash = hash;
  render(<App />);
  await screen.findByRole("heading", { level: 1 });
}

test("there are seven tools, each with its own page and tab", async () => {
  expect(TOOLS.map((t) => t.label)).toEqual([
    "Similarity Check", "Cross-Language Check", "Batch Check", "Copy Graph", "Code Tester", "Explain Match", "Templates",
  ]);
  for (const tool of TOOLS) {
    const { unmount } = render(<></>);
    unmount();
    window.location.hash = `#${tool.path}`;
    const page = render(<App />);
    const tabs = await screen.findByRole("navigation", { name: "Tools" });
    expect(within(tabs).getByRole("link", { name: tool.label })).toHaveAttribute("aria-current", "page");
    expect(within(tabs).getAllByRole("link")).toHaveLength(7);
    page.unmount();
  }
});

test("the old address for a new class opens Batch Check", async () => {
  await open("#/new");
  const tabs = screen.getByRole("navigation", { name: "Tools" });
  expect(within(tabs).getByRole("link", { name: "Batch Check" })).toHaveAttribute("aria-current", "page");
});

test("an unknown address says so", async () => {
  await open("#/nowhere");
  expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Page not found");
});

test("the main navigation names the site's parts", async () => {
  await open("#/nowhere");
  const main = screen.getByRole("navigation", { name: "Main" });
  expect(within(main).getAllByRole("link").map((a) => a.textContent)).toEqual(["Tools", "Benchmarks", "Docs", "About", "Privacy"]);
});

test("the theme follows the computer until the visitor chooses, then is remembered", async () => {
  await open("#/nowhere");
  expect(document.documentElement.dataset.theme).toBe("dark");
  await user.click(screen.getByRole("button", { name: "Switch to light theme" }));
  expect(document.documentElement.dataset.theme).toBe("light");
  expect(localStorage.getItem("codedna-theme")).toBe("light");
  expect(screen.getByRole("button", { name: "Switch to dark theme" })).toBeVisible();
});

test("a light computer gets the light theme, unless dark was chosen", async () => {
  system(true);
  await open("#/nowhere");
  expect(document.documentElement.dataset.theme).toBe("light");
  localStorage.setItem("codedna-theme", "dark");
  await act(async () => void (window.location.hash = "#/benchmarks"));
  render(<App />);
  expect(document.documentElement.dataset.theme).toBe("dark");
});
