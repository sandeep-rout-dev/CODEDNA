import { expect, test } from "vitest";
import config from "../vite.config";

test("the published site never offers the account window, because signing in doesn't work yet", async () => {
  const made = async (mode: string) => (await config({ mode, command: "build" })).define!.__ACCOUNTS__;
  expect(await made("production")).toBe("false");
  expect(await made("e2e")).toBe("true"); // so that the browser tests can look at it
});
