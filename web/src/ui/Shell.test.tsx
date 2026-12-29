import "fake-indexeddb/auto";
import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, test, vi } from "vitest";
import { App } from "../App";
import { Header } from "../components/Header";
import { TOOLS } from "./tools";

vi.mock("../engine/pool", () => ({ warmUp: vi.fn(), Pool: {}, workerCount: () => 1 }));
const user = userEvent.setup();

beforeEach(() => {
  localStorage.clear();
  delete document.documentElement.dataset.theme;
});

async function open(hash: string) {
  window.location.hash = hash;
  render(<App />);
  await screen.findByRole("heading", { level: 1 });
}

test("there are nine tools, each with its own page and tab", async () => {
  expect(TOOLS.map((t) => t.label)).toEqual([
    "Similarity Check", "Cross-Language Check", "Batch Check", "Copy Graph", "Code Tester", "Explain Match", "Templates",
    "Text Similarity", "Writing Check",
  ]);
  for (const tool of TOOLS) {
    const { unmount } = render(<></>);
    unmount();
    window.location.hash = `#${tool.path}`;
    const page = render(<App />);
    const tabs = await screen.findByRole("navigation", { name: "Tools" });
    expect(within(tabs).getByRole("link", { name: tool.label })).toHaveAttribute("aria-current", "page");
    expect(within(tabs).getAllByRole("link")).toHaveLength(tool.group === "Code" ? 7 : 3); // Batch Check takes essays too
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

test("the main navigation names the site's parts, and its Tools menu opens every tool", async () => {
  await open("#/nowhere");
  const main = screen.getByRole("navigation", { name: "Main" });
  expect(within(main).getAllByRole("link").map((a) => a.textContent)).toEqual(["Benchmarks", "Docs", "About", "Privacy"]);
  const tools = within(main).getByRole("button", { name: "Tools" });
  expect(tools).toHaveAttribute("aria-expanded", "false");
  await user.click(tools);
  expect(tools).toHaveAttribute("aria-expanded", "true");
  for (const tool of TOOLS)
    expect(within(main).getByRole("link", { name: new RegExp(`^${tool.label}`) })).toHaveAttribute("href", `#${tool.path}`);
  await user.click(within(main).getByRole("link", { name: /^Batch Check/ }));
  expect(tools).toHaveAttribute("aria-expanded", "false");
});

test("the Tools menu closes with Escape, by a click elsewhere, and when the focus moves on", async () => {
  await open("#/nowhere");
  const tools = screen.getByRole("button", { name: "Tools" });
  const shown = () => screen.queryByRole("link", { name: /^Try a sample class/ }) !== null;
  tools.focus();
  await user.keyboard("{Enter}");
  expect(shown()).toBe(true);
  await user.keyboard("{Escape}");
  expect(shown()).toBe(false);
  expect(tools).toHaveFocus();
  await user.click(tools);
  await user.click(screen.getByRole("heading", { level: 1 }));
  expect(shown()).toBe(false);
  await user.click(tools);
  for (let i = 0; i < TOOLS.length + 2; i++) await user.tab();
  expect(screen.getAllByRole("link", { name: "Benchmarks" })[0]).toHaveFocus();
  expect(shown()).toBe(false);
});

test("on a phone one menu holds the tools, the pages and the theme", async () => {
  await open("#/nowhere");
  await user.click(screen.getByRole("button", { name: "Menu" }));
  const menu = screen.getByRole("navigation", { name: "All pages" });
  expect(within(menu).getAllByRole("link").map((a) => a.textContent)).toEqual(
    [...TOOLS.slice(0, 7).map((t) => t.label), "Try a sample class", "Text Similarity", "Writing Check", "Benchmarks", "Docs", "About", "Privacy"]);
  await user.click(within(menu).getByRole("button", { name: "Switch to dark theme" }));
  expect(document.documentElement.dataset.theme).toBe("dark");
  await user.click(within(menu).getByRole("link", { name: "Docs" }));
  expect(screen.queryByRole("navigation", { name: "All pages" })).toBeNull();
});

test("Log in and Sign up open the account window, which can be left without an account", async () => {
  await open("#/nowhere");
  await user.click(screen.getByRole("button", { name: "Log in" }));
  const window = screen.getByRole("dialog", { name: "Welcome back" });
  await user.click(within(window).getByRole("button", { name: "Create an account" }));
  expect(window).toHaveAccessibleName("Create your account");
  await user.click(within(window).getByRole("button", { name: "Continue without an account" }));
  expect(screen.queryByRole("dialog")).toBeNull();
  await user.click(screen.getByRole("button", { name: /^Sign up/ }));
  expect(screen.getByRole("dialog", { name: "Create your account" })).toBeVisible();
});

test("a site without accounts offers none", () => {
  render(<Header route="/" tool={undefined} theme="light" onTheme={() => {}} accounts={false} />);
  expect(screen.queryByRole("button", { name: /Log in|Sign up/ })).toBeNull();
  expect(screen.getByRole("link", { name: "Start free" })).toHaveAttribute("href", "#/tools/similarity");
});

test("the page is light until the visitor chooses dark, which is then remembered", async () => {
  await open("#/nowhere");
  expect(document.documentElement.dataset.theme).toBe("light");
  await user.click(screen.getByRole("button", { name: "Switch to dark theme" }));
  expect(document.documentElement.dataset.theme).toBe("dark");
  expect(localStorage.getItem("codedna-theme")).toBe("dark");
  await user.click(screen.getByRole("button", { name: "Switch to glow theme" }));
  expect(document.documentElement.dataset.theme).toBe("glow");
  await user.click(screen.getByRole("button", { name: "Switch to light theme" }));
  expect(document.documentElement.dataset.theme).toBe("light");
  await user.click(within(screen.getByRole("group", { name: "Theme" })).getByRole("button", { name: "Glow" })); // in the footer, all three
  expect(localStorage.getItem("codedna-theme")).toBe("glow");
});

test("a visitor who chose dark gets dark again", async () => {
  localStorage.setItem("codedna-theme", "dark");
  await open("#/nowhere");
  expect(document.documentElement.dataset.theme).toBe("dark");
});

test("the browser's tab says which page is open, and never names a student or a class", async () => {
  await open("#/tools/batch");
  expect(document.title).toBe("Batch Check · CodeDNA");
  await act(async () => void (window.location.hash = "#/class/sample/pair/0"));
  expect(document.title).toBe("A pair · CodeDNA");
});
