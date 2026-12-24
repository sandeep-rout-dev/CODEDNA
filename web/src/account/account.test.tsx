import "fake-indexeddb/auto";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, test, vi } from "vitest";
import { App } from "../App";
import { deleteTemplate, listTemplates, putTemplate, type Template } from "../store/db";
import { arrive, leave, logOut } from "./account";

vi.mock("../ui/CodeEditor", async () => ({ CodeEditor: (await import("../ui/FakeEditor")).FakeEditor }));
vi.mock("../engine/pool", () => ({ warmUp: vi.fn(), Pool: {}, workerCount: () => 1 }));
const user = userEvent.setup();
const template = (id: string, name: string): Template => ({ id, name, files: [{ path: "a.py", text: "x = 1\n" }], createdAt: "2026-03-01T00:00:00.000Z" });

/** The server, as far as the pages can tell. */
let asked: string[];
let stored: Template[];
let down: boolean, signedIn: boolean, stale: boolean;
beforeEach(async () => {
  [asked, stored, down, signedIn, stale] = [[], [], false, true, false];
  localStorage.clear();
  sessionStorage.clear();
  for (const t of await listTemplates()) await deleteTemplate(t.id);
  vi.stubGlobal("fetch", vi.fn(async (address: string, init: RequestInit) => {
    const what = `${init.method} ${address}`;
    asked.push(what);
    if (down) throw new TypeError("no connection");
    const say = (body: unknown, status = 200) => Response.json(body, { status });
    if (what === "POST /api/auth/sign-in/social") return say({ url: "https://company.test/choose" });
    if (!signedIn) return say({ problem: "signed out" }, 401);
    if (what === "GET /api/account") return say({ name: "Asha Rao", email: "asha@school.test", with: "google" });
    if (what === "GET /api/templates") return say({ templates: stored });
    if (what === "PUT /api/templates") {
      if (stored.length >= 20) return say({ problem: "full" }, 409);
      const sent = JSON.parse(init.body as string);
      stored = [...stored.filter((t) => t.id !== sent.id), sent];
      return say({ kept: sent.id });
    }
    if (what.startsWith("DELETE /api/templates/")) stored = stored.filter((t) => !what.endsWith(`/${t.id}`));
    if (what === "POST /api/auth/delete-user" && stale) return say({ code: "SESSION_NOT_FRESH" }, 400);
    if (what === "POST /api/auth/delete-user" || what === "POST /api/auth/sign-out") signedIn = false;
    return say({});
  }));
  await logOut().catch(() => {}); // what an earlier test left
  signedIn = true;
  asked = [];
});

async function open(address: string) {
  history.replaceState(null, "", address);
  const said = arrive();
  render(<App said={said} />);
  await screen.findByRole("heading", { level: 1 });
}
const asAsha = async (hash: string) => {
  localStorage.setItem("codedna-account", "yes");
  await open(`/${hash}`);
  await screen.findByRole("button", { name: "Your account, Asha Rao" });
};

test("a visitor who never signed in is never asked about, and nothing is sent", async () => {
  await open("/#/tools/templates");
  await screen.findByText(/No templates yet/);
  expect(asked).toEqual([]);
  expect(screen.queryByRole("button", { name: /my account/i })).toBeNull();
});

test("signing in goes to the company, and comes back to the same page", async () => {
  const to = vi.spyOn(leave, "to").mockImplementation(() => {});
  await open("/#/tools/templates");
  await user.click(screen.getByRole("button", { name: "Log in" }));
  await user.click(screen.getByRole("button", { name: "Continue with GitHub" }));
  await waitFor(() => expect(to).toHaveBeenCalledWith("https://company.test/choose"));
  history.replaceState(null, "", "/?account=in");
  expect(arrive()).toBeNull();
  expect(window.location.href).toMatch(/\/#\/tools\/templates$/);
  expect(await screen.findByRole("button", { name: "Your account, Asha Rao" })).toHaveTextContent("A");
  expect(screen.queryByRole("button", { name: "Log in" })).toBeNull();
});

test.each([["access_denied", /You weren't signed in/], ["account_not_linked", /already has an account here/], ["other", /didn't work/]])(
  "coming back with %s says what happened, and the visitor can go on", async (error, says) => {
    await open(`/?account=no&error=${error}`);
    const box = screen.getByRole("dialog", { name: "Welcome back" });
    expect(within(box).getByRole("status")).toHaveTextContent(says);
    expect(window.location.search).toBe("");
    await user.click(within(box).getByRole("button", { name: "Continue without an account" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(asked).toEqual([]);
  });

test("when the server can't be reached, signing in says so", async () => {
  down = true;
  await open("/#/docs");
  await user.click(screen.getByRole("button", { name: /^Sign up/ }));
  await user.click(screen.getByRole("button", { name: "Continue with Google" }));
  expect(await screen.findByText("Signing in isn't working right now. Every tool still works.")).toBeVisible();
  expect(screen.getByRole("button", { name: "Continue with Google" })).toBeEnabled();
});

test("the window warns when a program on the page would be lost", async () => {
  await open("/#/tools/templates");
  await putTemplate(template("t1", "Lab 4"));
  await user.click(screen.getByRole("button", { name: "Log in" }));
  expect(screen.queryByText(/will be gone/)).toBeNull();
  await user.click(screen.getByRole("button", { name: "Continue without an account" }));
  window.location.hash = "#/tools/similarity";
  await user.type(await screen.findByLabelText("Program A"), "x");
  await user.click(screen.getByRole("button", { name: "Log in" }));
  expect(screen.getByText(/Programs you typed or pasted here will be gone/)).toBeVisible();
});

test("a template is copied to the account only when asked, and taken out again", async () => {
  await putTemplate(template("t1", "Lab 4"));
  await asAsha("#/tools/templates");
  expect(stored).toEqual([]);
  await user.click(await screen.findByRole("button", { name: "Keep in my account: Lab 4" }));
  expect(await screen.findByText(/also in your account/)).toBeVisible();
  expect(stored).toEqual([template("t1", "Lab 4")]);
  await user.click(screen.getByRole("button", { name: "Remove from my account: Lab 4" }));
  await screen.findByRole("button", { name: "Keep in my account: Lab 4" });
  expect(stored).toEqual([]);
  expect(await listTemplates()).toHaveLength(1);
});

test("on another computer the account's templates are there, can be renamed, and are deleted only after asking", async () => {
  stored = [template("t2", "Lab 5")];
  await asAsha("#/tools/templates");
  const name = await screen.findByLabelText("Name of template 1");
  expect(name).toHaveValue("Lab 5");
  expect(screen.getByText(/from your account/)).toBeVisible();
  await user.type(name, " new");
  await waitFor(() => expect(stored[0].name).toBe("Lab 5 new"));
  expect(await listTemplates()).toEqual([]); // looking at it saves nothing here
  await user.click(await screen.findByRole("button", { name: "Delete Lab 5 new" }));
  expect(screen.getByRole("alertdialog")).toHaveTextContent("the only place it is kept");
  await user.click(within(screen.getByRole("alertdialog")).getByRole("button", { name: "Delete" }));
  await waitFor(() => expect(stored).toEqual([]));
});

test("a full account keeps the template in the browser and says why", async () => {
  await putTemplate(template("t1", "Lab 4"));
  stored = Array.from({ length: 20 }, (_, i) => template(`s${i}`, `Old ${i}`));
  await asAsha("#/tools/templates");
  await user.click(await screen.findByRole("button", { name: "Keep in my account: Lab 4" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("Your account holds 20 templates. Remove one first.");
  expect(await listTemplates()).toHaveLength(1);
});

test("with the server away, the templates in this browser still work", async () => {
  down = true;
  localStorage.setItem("codedna-account", "yes");
  await putTemplate(template("t1", "Lab 4"));
  await open("/#/tools/templates");
  expect(await screen.findByLabelText("Name of template 1")).toHaveValue("Lab 4");
  expect(await screen.findByRole("button", { name: "Log in" })).toBeVisible();
  window.location.hash = "#/account";
  await user.click(await screen.findByRole("button", { name: "Try again" }));
  down = false;
  await user.click(await screen.findByRole("button", { name: "Try again" }));
  expect(await screen.findByText("asha@school.test")).toBeVisible();
});

test("a session that has ended is noticed", async () => {
  signedIn = false;
  localStorage.setItem("codedna-account", "yes");
  await open("/#/account");
  expect(await screen.findByText(/You aren't logged in/)).toBeVisible();
  expect(localStorage.getItem("codedna-account")).toBeNull();
});

test("the menu leads to the account and logs out", async () => {
  await asAsha("#/docs");
  const button = screen.getByRole("button", { name: "Your account, Asha Rao" });
  await user.click(button);
  expect(screen.getByRole("link", { name: "Account" })).toHaveAttribute("href", "#/account");
  await user.keyboard("{Escape}");
  expect(screen.queryByRole("link", { name: "Account" })).toBeNull();
  expect(button).toHaveFocus();
  await user.click(button);
  await user.click(screen.getByRole("button", { name: "Log out" }));
  expect(await screen.findByRole("button", { name: "Log in" })).toBeVisible();
  expect(localStorage.getItem("codedna-account")).toBeNull();
});

test("logging out that fails is not shown as done", async () => {
  await asAsha("#/docs");
  await user.click(screen.getByRole("button", { name: "Your account, Asha Rao" }));
  down = true;
  await user.click(screen.getByRole("button", { name: "Log out" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("can't be reached");
  expect(localStorage.getItem("codedna-account")).toBe("yes");
});

test("the account is deleted after asking, and what is in this browser stays", async () => {
  await putTemplate(template("t1", "Lab 4"));
  stored = [template("t1", "Lab 4")];
  await asAsha("#/account");
  expect(document.title).toBe("Your account · CodeDNA");
  expect(await screen.findByText("1 of 20.", { exact: false })).toBeVisible();
  await user.click(screen.getByRole("button", { name: "Delete my account" }));
  await user.click(screen.getByRole("button", { name: "Keep it" }));
  expect(asked).not.toContain("POST /api/auth/delete-user");
  await user.click(screen.getByRole("button", { name: "Delete my account" }));
  stale = true;
  await user.click(screen.getByRole("button", { name: "Delete the account" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("log out, log in again");
  stale = false;
  await user.click(screen.getByRole("button", { name: "Delete my account" }));
  await user.click(screen.getByRole("button", { name: "Delete the account" }));
  expect(await screen.findByText(/You aren't logged in/)).toBeVisible();
  expect(await listTemplates()).toHaveLength(1);
});
