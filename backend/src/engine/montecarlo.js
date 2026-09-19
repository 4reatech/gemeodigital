import { pseudoProgressionSystemDerivatives, singleSystemDerivatives } from "./odes.js";
import { integrateRK4 } from "./rk4.js";
import { assertFiniteNumber, percentile } from "../utils/math.js";

export function deterministicTrajectory({ initialState, params, horizonDays = 30, stepHours = 6 }) {
  const dt = stepHours / 24;
  const steps = Math.round(horizonDays / dt);
  const usePseudoProgression = initialState.length >= 3 || params.model_type === "pseudo_progression_v1";
  const derivativeFn = usePseudoProgression ? pseudoProgressionSystemDerivatives : singleSystemDerivatives;
  return integrateRK4(derivativeFn, initialState, params, { dt, steps }).map((point) => {
    if (!usePseudoProgression) {
      return {
        t: point.t,
        C: point.state[0],
        I: point.state[1]
      };
    }
    const T = Math.max(0, point.state[0]);
    const M = Math.max(0, point.state[1]);
    const I = Math.max(0, point.state[2]);
    const V = T + M;
    return {
      t: point.t,
      C: V,
      V,
      T,
      M,
      I
    };
  });
}

export function runMonteCarlo({ initialState, params, n = 1000, horizonDays = 30, stepHours = 6, sigmas = {}, seed = 12345 }) {
  if (!Number.isInteger(n) || n <= 0) throw new Error("n must be a positive integer");
  const random = seededRandom(seed);
  const trajectories = [];
  const sampledParameters = [];
  for (let i = 0; i < n; i += 1) {
    const sampledParams = { ...params };
    const sampled = {};
    for (const key of Object.keys(sigmas)) {
      assertFiniteNumber(sigmas[key], `sigmas.${key}`);
      sampledParams[key] = Math.max(0, params[key] + gaussian(random) * sigmas[key]);
      sampled[key] = sampledParams[key];
    }
    sampledParameters.push(sampled);
    trajectories.push(deterministicTrajectory({ initialState, params: sampledParams, horizonDays, stepHours }));
  }
  return { seed, trajectories, sampledParameters, envelope: synthesizeEnvelope(trajectories) };
}

export function synthesizeEnvelope(trajectories) {
  if (!Array.isArray(trajectories) || trajectories.length === 0) throw new Error("trajectories must be a non-empty array");
  const pointCount = trajectories[0].length;
  const ps = [1, 2.5, 5, 10, 25, 50, 75, 90, 95, 97.5, 99];
  return Array.from({ length: pointCount }, (_, index) => {
    const point = { t: trajectories[0][index].t };
    addPercentiles(point, "c", trajectories, index, "C", ps);
    addPercentiles(point, "i", trajectories, index, "I", ps);
    addPercentiles(point, "tumor", trajectories, index, "T", ps);
    addPercentiles(point, "inflam", trajectories, index, "M", ps);
    addPercentiles(point, "observed", trajectories, index, "V", ps);
    return point;
  });
}

function addPercentiles(point, prefix, trajectories, index, key, ps) {
  const values = trajectories
    .map((trajectory) => trajectory[index][key])
    .filter(Number.isFinite)
    .sort((a, b) => a - b);
  if (!values.length) return;
  ps.forEach((p) => {
    point[`${prefix}_p${String(p).replace(".", "_")}`] = percentileFromSorted(values, p);
  });
}

function percentileFromSorted(sorted, p) {
  const position = (p / 100) * (sorted.length - 1);
  const lower = Math.floor(position);
  const upper = Math.ceil(position);
  if (lower === upper) return sorted[lower];
  return sorted[lower] + (sorted[upper] - sorted[lower]) * (position - lower);
}

export function seededRandom(seed) {
  let value = seed % 2147483647;
  if (value <= 0) value += 2147483646;
  return () => {
    value = (value * 16807) % 2147483647;
    return (value - 1) / 2147483646;
  };
}

export function gaussian(random) {
  const u1 = Math.max(1e-12, random());
  const u2 = random();
  return Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
}

export function summarizeSamples(values) {
  const valid = values.filter(Number.isFinite).sort((a, b) => a - b);
  if (!valid.length) return null;
  return {
    expected: percentile(valid, 50),
    ci95: { lower: percentile(valid, 2.5), upper: percentile(valid, 97.5) },
    percentiles: {
      p10: percentile(valid, 10),
      p50: percentile(valid, 50),
      p90: percentile(valid, 90)
    },
    sampleSize: valid.length
  };
}
