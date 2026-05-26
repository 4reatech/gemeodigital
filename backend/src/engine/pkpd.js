import { assertFiniteNumber } from "../utils/math.js";

export function pkDerivative(Q, doseRate, { V, Cl }) {
  [Q, doseRate, V, Cl].forEach((value, index) => assertFiniteNumber(value, `pkArg${index}`));
  if (V <= 0) throw new Error("V must be positive");
  return doseRate / V - (Cl / V) * Q;
}

export function pkConcentration(Q0, doseRate, params, dt) {
  assertFiniteNumber(dt, "dt");
  if (dt <= 0) throw new Error("dt must be positive");
  return Math.max(0, Q0 + pkDerivative(Q0, doseRate, params) * dt);
}

export function hillEffect(Q, { Emax, EC50, n }) {
  [Q, Emax, EC50, n].forEach((value, index) => assertFiniteNumber(value, `hillArg${index}`));
  if (EC50 <= 0) throw new Error("EC50 must be positive");
  if (n <= 0) throw new Error("n must be positive");
  const numerator = Emax * Q ** n;
  return numerator / (EC50 ** n + Q ** n);
}

export function normalizeEffect(effect, emax = 1) {
  assertFiniteNumber(effect, "effect");
  assertFiniteNumber(emax, "emax");
  if (emax <= 0) throw new Error("emax must be positive");
  return Math.max(0, Math.min(1, effect / emax));
}
