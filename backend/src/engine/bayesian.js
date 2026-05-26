import { assertFiniteNumber } from "../utils/math.js";

export function bayesPosterior(prior, likelihood, evidence) {
  assertFiniteNumber(prior, "prior");
  assertFiniteNumber(likelihood, "likelihood");
  assertFiniteNumber(evidence, "evidence");
  if (prior < 0 || likelihood < 0 || evidence <= 0) throw new Error("prior and likelihood must be non-negative, evidence must be positive");
  return (likelihood * prior) / evidence;
}

export function weightedBayesianEstimate(modelValue, observedValue, trustWeight) {
  assertFiniteNumber(modelValue, "modelValue");
  assertFiniteNumber(observedValue, "observedValue");
  assertFiniteNumber(trustWeight, "trustWeight");
  if (trustWeight < 0 || trustWeight > 1) throw new Error("trustWeight must be between 0 and 1");
  return modelValue * (1 - trustWeight) + observedValue * trustWeight;
}
