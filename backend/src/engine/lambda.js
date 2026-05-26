import { assertFiniteNumber } from "../utils/math.js";

export function normalizeWeights(weights) {
  if (!Array.isArray(weights) || weights.length === 0) throw new Error("weights must be a non-empty array");
  weights.forEach((value, index) => {
    assertFiniteNumber(value, `weights[${index}]`);
    if (value < 0) throw new Error("weights cannot be negative");
  });
  const sum = weights.reduce((total, value) => total + value, 0);
  if (sum <= 0) return weights.map(() => 1 / weights.length);
  return weights.map((value) => value / sum);
}

export function dirichletMean(alphas) {
  if (!Array.isArray(alphas) || alphas.length === 0) throw new Error("alphas must be a non-empty array");
  alphas.forEach((value, index) => {
    assertFiniteNumber(value, `alphas[${index}]`);
    if (value <= 0) throw new Error("Dirichlet alphas must be positive");
  });
  return normalizeWeights(alphas);
}

export function resistanceFactor(rho, exposureTime) {
  assertFiniteNumber(rho, "rho");
  assertFiniteNumber(exposureTime, "exposureTime");
  if (rho < 0 || exposureTime < 0) throw new Error("rho and exposureTime must be non-negative");
  return Math.exp(-rho * exposureTime);
}

export function doseFactor(administeredDose, plannedDose) {
  assertFiniteNumber(administeredDose, "administeredDose");
  assertFiniteNumber(plannedDose, "plannedDose");
  if (plannedDose <= 0) throw new Error("plannedDose must be positive");
  return Math.max(0, administeredDose / plannedDose);
}

export function evolveLambda({ posteriorWeights, resistanceRhos, exposureTimes, doseFractions }) {
  const n = posteriorWeights?.length;
  if (!n) throw new Error("posteriorWeights must be a non-empty array");
  if (resistanceRhos.length !== n || exposureTimes.length !== n || doseFractions.length !== n) {
    throw new Error("lambda inputs must have the same length");
  }
  const evolved = posteriorWeights.map((lambda, i) => {
    assertFiniteNumber(lambda, `posteriorWeights[${i}]`);
    assertFiniteNumber(doseFractions[i], `doseFractions[${i}]`);
    return Math.max(0, lambda) * resistanceFactor(resistanceRhos[i], exposureTimes[i]) * Math.max(0, doseFractions[i]);
  });
  return normalizeWeights(evolved);
}

export function weightedTotalEffect(weights, effects) {
  if (weights.length !== effects.length) throw new Error("weights and effects must have the same length");
  const normalized = normalizeWeights(weights);
  return normalized.reduce((total, weight, index) => {
    assertFiniteNumber(effects[index], `effects[${index}]`);
    return total + weight * effects[index];
  }, 0);
}

export function updateDirichletAlphas(alphas, observedDeltaC, predictedEffects, learningRate = 1) {
  assertFiniteNumber(observedDeltaC, "observedDeltaC");
  assertFiniteNumber(learningRate, "learningRate");
  if (alphas.length !== predictedEffects.length) throw new Error("alphas and predictedEffects must have the same length");
  return alphas.map((alpha, index) => {
    assertFiniteNumber(alpha, `alphas[${index}]`);
    assertFiniteNumber(predictedEffects[index], `predictedEffects[${index}]`);
    const fit = Math.exp(-Math.abs(observedDeltaC - predictedEffects[index]));
    return Math.max(0.001, alpha + learningRate * fit);
  });
}
