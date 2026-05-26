import { describe, expect, test } from "@jest/globals";
import { calcBlissExpected } from "../../src/engine/bliss.js";

describe("bliss", () => {
  test("effects outside [0, 1] throw before calculation", () => {
    expect(() => calcBlissExpected(1.2, 0.2)).toThrow(/between 0 and 1/i);
    expect(() => calcBlissExpected(0.2, -0.1)).toThrow(/between 0 and 1/i);
  });
});
