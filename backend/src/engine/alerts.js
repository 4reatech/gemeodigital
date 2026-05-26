import { assertFiniteNumber } from "../utils/math.js";

export function adaptiveZScore(value, mean, stdDev) {
  assertFiniteNumber(value, "value");
  assertFiniteNumber(mean, "mean");
  assertFiniteNumber(stdDev, "stdDev");
  if (stdDev <= 0) return 0;
  return (value - mean) / stdDev;
}

export function zScoreAlertLevel(z) {
  assertFiniteNumber(z, "z");
  const abs = Math.abs(z);
  if (abs >= 3.5) return 3;
  if (abs >= 2.5) return 1;
  return 0;
}

export function confluenceScore(zScores, weights, thresholds = {}) {
  if (!zScores || typeof zScores !== "object") throw new Error("zScores must be an object");
  return Object.entries(weights || {}).reduce((score, [key, weight]) => {
    assertFiniteNumber(weight, `weight.${key}`);
    const z = zScores[key] ?? 0;
    const threshold = thresholds[key] ?? 1.5;
    return score + (Math.abs(z) >= threshold ? weight : 0);
  }, 0);
}

export function confluenceAlertLevel(score, threshold = 0.5) {
  assertFiniteNumber(score, "score");
  assertFiniteNumber(threshold, "threshold");
  return score >= threshold ? 2 : 0;
}

export function probabilityFailure72h(trajectories, criticalThreshold, horizonHours = 72) {
  if (!Array.isArray(trajectories) || trajectories.length === 0) throw new Error("trajectories must be a non-empty array");
  assertFiniteNumber(criticalThreshold, "criticalThreshold");
  const failures = trajectories.filter((trajectory) =>
    trajectory.some((point) => point.t * 24 <= horizonHours && (point.C >= criticalThreshold || point.c >= criticalThreshold))
  ).length;
  return failures / trajectories.length;
}

export function overallAlertLevel({ nlrLevel = 0, zLevel = 0, confluenceLevel = 0, pFailure72h = 0 }) {
  assertFiniteNumber(pFailure72h, "pFailure72h");
  if (pFailure72h >= 0.35 || nlrLevel >= 3 || zLevel >= 3) return 3;
  if (confluenceLevel >= 2) return 2;
  if (nlrLevel >= 1 || zLevel >= 1) return 1;
  return 0;
}
