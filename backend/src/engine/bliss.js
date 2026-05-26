import { assertFiniteNumber } from "../utils/math.js";

export function calcBlissExpected(Ea, Eb) {
  validateEffect(Ea, "Ea");
  validateEffect(Eb, "Eb");
  return Ea + Eb - Ea * Eb;
}

export function calcBlissIndex(Ea, Eb, realEffect) {
  validateEffect(realEffect, "realEffect");
  const expected = calcBlissExpected(Ea, Eb);
  return { expected, index: realEffect - expected, classification: classifyBliss(realEffect, expected) };
}

export function classifyBliss(realEffect, expectedEffect, tolerance = 1e-6) {
  validateEffect(realEffect, "realEffect");
  validateEffect(expectedEffect, "expectedEffect");
  if (realEffect > expectedEffect + tolerance) return "synergy";
  if (realEffect < expectedEffect - tolerance) return "antagonism";
  return "additivity";
}

export function validateEffect(value, name) {
  assertFiniteNumber(value, name);
  if (value < 0 || value > 1) throw new Error(`${name} must be between 0 and 1 before Bliss calculation`);
}
