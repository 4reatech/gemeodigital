import { assertFiniteNumber, assertVector, vecAdd, vecScale } from "../utils/math.js";

export function rk4Step(derivativeFn, t, state, dt, params = {}) {
  assertVector(state, "state");
  assertFiniteNumber(t, "t");
  assertFiniteNumber(dt, "dt");
  if (dt <= 0) throw new Error("dt must be positive");
  const k1 = derivativeFn(t, state, params);
  const k2 = derivativeFn(t + dt / 2, vecAdd(state, vecScale(k1, dt / 2)), params);
  const k3 = derivativeFn(t + dt / 2, vecAdd(state, vecScale(k2, dt / 2)), params);
  const k4 = derivativeFn(t + dt, vecAdd(state, vecScale(k3, dt)), params);
  const next = state.map((value, index) => value + (dt / 6) * (k1[index] + 2 * k2[index] + 2 * k3[index] + k4[index]));
  return next.map((value) => Math.max(0, value));
}

export function integrateRK4(derivativeFn, initialState, params, options = {}) {
  const dt = options.dt ?? 0.25;
  const steps = options.steps ?? 1;
  assertVector(initialState, "initialState");
  if (!Number.isInteger(steps) || steps < 0) throw new Error("steps must be a non-negative integer");
  let state = [...initialState];
  const trajectory = [{ t: 0, state }];
  for (let step = 1; step <= steps; step += 1) {
    state = rk4Step(derivativeFn, (step - 1) * dt, state, dt, params);
    trajectory.push({ t: step * dt, state });
  }
  return trajectory;
}

export function finiteDifferenceJacobian(derivativeFn, t, state, dt, params = {}, epsilon = 1e-6) {
  assertVector(state, "state");
  assertFiniteNumber(epsilon, "epsilon");
  const baseStep = rk4Step(derivativeFn, t, state, dt, params);
  return baseStep.map((_, row) =>
    state.map((__, col) => {
      const perturbed = [...state];
      perturbed[col] += epsilon;
      const stepped = rk4Step(derivativeFn, t, perturbed, dt, params);
      return (stepped[row] - baseStep[row]) / epsilon;
    })
  );
}
