import { afterEach, expect, test, vi } from "vitest";
import config from "../vite.config";

const made = async (mode: string) => (await config({ mode, command: "build" })).define!.__ACCOUNTS__;
afterEach(() => vi.unstubAllEnvs());

test("the published site doesn't offer accounts until they have been tried for real", async () => {
  vi.stubEnv("VERCEL_ENV", "production");
  expect(await made("production")).toBe("false");
});

test("the browser tests and a private test address do", async () => {
  expect(await made("e2e")).toBe("true");
  vi.stubEnv("VERCEL_ENV", "preview");
  expect(await made("production")).toBe("true");
});
