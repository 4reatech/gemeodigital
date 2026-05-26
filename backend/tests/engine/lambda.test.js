import { describe, expect, test } from "@jest/globals";
import { evolveLambda } from "../../src/engine/lambda.js";

describe("lambda", () => {
  test("when all weights become zero after phi*theta, returns equal weights", () => {
    const result = evolveLambda({
      posteriorWeights: [0.5, 0.3, 0.2],
      resistanceRhos: [1, 1, 1],
      exposureTimes: [10, 10, 10],
      doseFractions: [0, 0, 0]
    });
    expect(result).toEqual([1 / 3, 1 / 3, 1 / 3]);
  });
});
