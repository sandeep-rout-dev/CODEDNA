import { expect, test } from "vitest";
import { fillNames } from "./names";

test("names are filled in once, whatever they contain", () => {
  expect(fillNames("⟦A⟧ and ⟦B⟧, ⟦A⟧", "asha", "bilal")).toBe("asha and bilal, asha");
  expect(fillNames("⟦A⟧ and ⟦B⟧", "⟦B⟧", "$&")).toBe("⟦B⟧ and $&");
});
