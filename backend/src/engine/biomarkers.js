import { assertFiniteNumber, clamp } from "../utils/math.js";

export function calcNLR(neutrophils, lymphocytes) {
  assertFiniteNumber(neutrophils, "neutrophils");
  assertFiniteNumber(lymphocytes, "lymphocytes");
  if (neutrophils < 0) throw new Error("neutrophils cannot be negative");
  if (lymphocytes <= 0) throw new Error("lymphocytes must be greater than zero to calculate NLR");
  return neutrophils / lymphocytes;
}

export function calcDeltaNLR(currentNLR, baselineNLR) {
  assertFiniteNumber(currentNLR, "currentNLR");
  assertFiniteNumber(baselineNLR, "baselineNLR");
  if (baselineNLR <= 0) throw new Error("baselineNLR must be greater than zero");
  return ((currentNLR - baselineNLR) / baselineNLR) * 100;
}

export function nlrAlertLevel(nlr, deltaNLR) {
  assertFiniteNumber(nlr, "nlr");
  assertFiniteNumber(deltaNLR, "deltaNLR");
  if (deltaNLR > 60 || nlr > 5) return 3;
  if (deltaNLR >= 35) return 2;
  if (deltaNLR >= 15) return 1;
  return 0;
}

export function calcLDHRate(currentLDH, previousLDH, deltaTimeDays) {
  assertFiniteNumber(currentLDH, "currentLDH");
  assertFiniteNumber(previousLDH, "previousLDH");
  assertFiniteNumber(deltaTimeDays, "deltaTimeDays");
  if (deltaTimeDays <= 0) throw new Error("deltaTimeDays must be positive");
  return (currentLDH - previousLDH) / deltaTimeDays;
}

export function calcIAMT(ldh, ldhRef, ldhRate, beta) {
  assertFiniteNumber(ldh, "ldh");
  assertFiniteNumber(ldhRef, "ldhRef");
  assertFiniteNumber(ldhRate, "ldhRate");
  assertFiniteNumber(beta, "beta");
  if (ldhRef <= 0) throw new Error("ldhRef must be positive");
  const ldhNorm = ldh / ldhRef;
  return ldhNorm * (1 + beta * Math.abs(ldhRate) / ldhRef);
}

export function normalizeMinMax(value, min, max) {
  assertFiniteNumber(value, "value");
  assertFiniteNumber(min, "min");
  assertFiniteNumber(max, "max");
  if (max <= min) return 0.5;
  return clamp((value - min) / (max - min), 0, 1);
}

export function calcSIRI({ nlrNorm, pdL1Norm, lymphocytesNorm, ctDNANorm, weights }) {
  [nlrNorm, pdL1Norm, lymphocytesNorm, ctDNANorm].forEach((value, index) => assertFiniteNumber(value, `component${index}`));
  const { w1, w2, w3, w4 } = weights || {};
  [w1, w2, w3, w4].forEach((value, index) => assertFiniteNumber(value, `w${index + 1}`));
  const sum = w1 + w2 + w3 + w4;
  if (Math.abs(sum - 1) > 0.001) throw new Error("SIRI weights must sum to 1.0 within tolerance 0.001");
  return w1 * nlrNorm + w2 * (1 - pdL1Norm) + w3 * lymphocytesNorm - w4 * ctDNANorm;
}
