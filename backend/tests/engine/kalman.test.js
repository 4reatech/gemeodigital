import { describe, expect, test } from "@jest/globals";
import { updateEKFJoseph } from "../../src/engine/kalman.js";

describe("kalman", () => {
  test("when measurement equals prediction, EKF applies near-zero state correction", () => {
    const predictedState = [120, 80];
    const H = [[1, 0], [0, 1]];
    const result = updateEKFJoseph({
      predictedState,
      predictedCovariance: [[0.01, 0], [0, 0.01]],
      H,
      R: [[10, 0], [0, 10]],
      measurement: predictedState
    });
    expect(result.correction[0]).toBeCloseTo(0, 12);
    expect(result.correction[1]).toBeCloseTo(0, 12);
    expect(result.state).toEqual(predictedState);
  });
});
