import { describe, expect, test } from "@jest/globals";
import { deterministicTrajectory, runMonteCarlo } from "../../src/engine/montecarlo.js";

describe("montecarlo", () => {
  test("with N=2000, median trajectory is close to deterministic trajectory", () => {
    const params = { r: 0.025, K: 1000, delta: 0.0008, sigma: 1, rho: 0.05, eta: 75, mu: 0.01, alpha: 0.0003 };
    const initialState = [120, 80];
    const deterministic = deterministicTrajectory({ initialState, params, horizonDays: 10, stepHours: 12 });
    const { envelope } = runMonteCarlo({
      initialState,
      params,
      n: 2000,
      horizonDays: 10,
      stepHours: 12,
      sigmas: { r: 0.0005, delta: 0.00002, rho: 0.001 },
      seed: 42
    });
    const detFinal = deterministic.at(-1).C;
    const mcMedian = envelope.at(-1).c_p50;
    expect(Math.abs(mcMedian - detFinal) / detFinal).toBeLessThan(0.05);
  });
});
