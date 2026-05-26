import { describe, expect, test } from "@jest/globals";
import { singleSystemDerivatives } from "../../src/engine/odes.js";
import { integrateRK4 } from "../../src/engine/rk4.js";

describe("rk4", () => {
  test("with I=0 and finite K, C(t) converges toward K under pure logistic growth", () => {
    const params = { r: 0.2, K: 1000, delta: 0, sigma: 0, rho: 0, eta: 1, mu: 0, alpha: 0 };
    const trajectory = integrateRK4(singleSystemDerivatives, [10, 0], params, { dt: 0.25, steps: 240 });
    const final = trajectory.at(-1).state[0];
    expect(final).toBeGreaterThan(990);
    expect(final).toBeLessThanOrEqual(1000);
  });
});
