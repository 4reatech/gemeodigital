const FEATURE_NAMES = [
  "nlr",
  "deltaNlr",
  "ldhRate",
  "iamt",
  "siri",
  "zMax",
  "confluence",
  "pFailure72h",
  "alertLevel"
];

const DEFAULT_WEIGHTS = {
  nlr: 0.12,
  deltaNlr: 0.18,
  ldhRate: 0.1,
  iamt: 0.12,
  siri: -0.08,
  zMax: 0.18,
  confluence: 0.18,
  pFailure72h: 0.14,
  alertLevel: 0.16
};

const FEATURE_SCALE = {
  nlr: 5,
  deltaNlr: 60,
  ldhRate: 80,
  iamt: 2,
  siri: 1,
  zMax: 3.5,
  confluence: 1,
  pFailure72h: 0.35,
  alertLevel: 3
};

function finiteNumber(value, fallback = 0) {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function sigmoid(value) {
  return 1 / (1 + Math.exp(-clamp(value, -30, 30)));
}

function safeJson(value, fallback) {
  if (!value) return fallback;
  if (typeof value === "string") {
    try {
      return JSON.parse(value);
    } catch {
      return fallback;
    }
  }
  return value;
}

function zMax(snapshot) {
  const zScores = safeJson(snapshot?.z_scores, {});
  return Object.values(zScores || {}).reduce((max, z) => Math.max(max, Math.abs(finiteNumber(z))), 0);
}

export function extractLearningFeatures(snapshot) {
  const raw = {
    nlr: finiteNumber(snapshot?.nlr),
    deltaNlr: finiteNumber(snapshot?.delta_nlr),
    ldhRate: finiteNumber(snapshot?.ldh_rate),
    iamt: finiteNumber(snapshot?.iamt),
    siri: finiteNumber(snapshot?.siri),
    zMax: zMax(snapshot),
    confluence: finiteNumber(snapshot?.confluence_score),
    pFailure72h: finiteNumber(snapshot?.p_failure_72h),
    alertLevel: finiteNumber(snapshot?.overall_alert_level)
  };

  return Object.fromEntries(
    FEATURE_NAMES.map((name) => [name, clamp(raw[name] / FEATURE_SCALE[name], -4, 4)])
  );
}

export function observedLearningLabel(snapshot) {
  const level = finiteNumber(snapshot?.overall_alert_level);
  const nlrLevel = finiteNumber(snapshot?.nlr_alert_level);
  const z = zMax(snapshot);
  return level >= 2 || nlrLevel >= 2 || z >= 2.5 ? 1 : 0;
}

export function predictLearningRisk(features, profile = {}) {
  const weights = { ...DEFAULT_WEIGHTS, ...safeJson(profile.weights, {}) };
  const bias = finiteNumber(profile.bias);
  const score = FEATURE_NAMES.reduce((sum, name) => sum + finiteNumber(weights[name]) * finiteNumber(features[name]), bias);
  return {
    probability: sigmoid(score),
    score,
    weights
  };
}

export function trainLearningProfile(profile = {}, features, label, options = {}) {
  const learningRate = options.learningRate ?? 0.08;
  const l2 = options.l2 ?? 0.002;
  const prediction = predictLearningRisk(features, profile);
  const error = prediction.probability - label;
  const weights = {};
  const weightDelta = {};

  for (const name of FEATURE_NAMES) {
    const current = finiteNumber(prediction.weights[name]);
    const gradient = error * finiteNumber(features[name]) + l2 * current;
    const next = current - learningRate * gradient;
    weights[name] = Number(next.toFixed(8));
    weightDelta[name] = Number((next - current).toFixed(8));
  }

  const bias = finiteNumber(profile.bias) - learningRate * error;
  const probability = clamp(prediction.probability, 1e-6, 1 - 1e-6);
  const loss = -(label * Math.log(probability) + (1 - label) * Math.log(1 - probability));

  return {
    weights,
    bias: Number(bias.toFixed(8)),
    predictionProbability: prediction.probability,
    loss,
    weightDelta
  };
}

export function calibrationStage(trainingCount) {
  if (trainingCount >= 10) return "individualizado";
  if (trainingCount >= 5) return "calibrado";
  if (trainingCount >= 2) return "inicial";
  return "insuficiente";
}

export function learningConfidence(trainingCount) {
  if (trainingCount <= 0) return 0.15;
  return Number(clamp(0.15 + trainingCount * 0.085, 0.15, 0.95).toFixed(2));
}

export function dominantLearningFactors(features, weights, limit = 3) {
  return FEATURE_NAMES
    .map((name) => ({
      name,
      contribution: finiteNumber(features[name]) * finiteNumber(weights[name])
    }))
    .sort((a, b) => Math.abs(b.contribution) - Math.abs(a.contribution))
    .slice(0, limit);
}

export { FEATURE_NAMES, DEFAULT_WEIGHTS };
