import { expect, test } from "vitest";
import config from "../vite.config";

test("every build offers accounts, the published site too", async () => {
  for (const mode of ["production", "e2e"])
    expect((await config({ mode, command: "build" })).define!.__ACCOUNTS__).toBe("true");
});
