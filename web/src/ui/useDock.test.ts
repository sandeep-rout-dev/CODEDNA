import { expect, test } from "vitest";
import { pull, step } from "./useDock";

test("the nearest is pulled most, and far ones not at all", () => {
  expect([pull(0), pull(340), pull(-400)]).toEqual([1, 0, 0]);
  expect(pull(60)).toBe(pull(-60));
  expect(pull(20)).toBeGreaterThan(pull(90));
});

test.each([60, 30])("the spring comes to rest within a second, hardly swinging over, at %i pictures a second", (rate) => {
  let [at, speed, most] = [0, 0, 0];
  for (let i = 0; i < rate; i++) {
    [at, speed] = step(at, speed, 1, 1 / rate);
    most = Math.max(most, at);
  }
  expect(at).toBeCloseTo(1, 2);
  expect(most).toBeLessThan(1.12);
});
