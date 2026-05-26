import { singleSystemDerivatives } from "./odes.js";
import { integrateRK4 } from "./rk4.js";
import { assertFiniteNumber, percentile } from "../utils/math.js";

export function deterministicTrajectory({ initialState, params, horizonDays = 30, stepHours = 6 }) {
  const dt = stepHours / 24;
  const steps = Math.round(horizonDays / dt);
  return integrateRK4(singleSystemDerivatives, initialState, params, { dt, steps }).map((point) => ({
    t: point.t,
    C: point.state[0],
    I: point.state[1]
  }));
}

export function runMonteCarlo({ initialState, params, n = 1000, horizonDays = 30, stepHours = 6, sigmas = {}, seed = 12345 }) {
  if (!Number.isInteger(n) || n <= 0) throw new Error("n must be a positive integer");
  let random = seededRandom(seed);
  const trajectories = [];
  for (let i = 0; i < n; i += 1) {
    const sampledParams = { ...params };
    for (const key of Object.keys(sigmas)) {
      assertFiniteNumber(sigmas[key], `sigmas.${key}`);
      sampledParams[key] = Math.max(0, params[key] + gaussian(random) * sigmas[key]);
    }
    trajectories.push(deterministicTrajectory({ initialState, params: sampledParams, horizonDays, stepHours }));
  }
  return { trajectories, envelope: synthesizeEnvelope(trajectories) };
}

export function synthesizeEnvelope(trajectories) {
  if (!Array.isArray(trajectories) || trajectories.length === 0) throw new Error("trajectories must be a non-empty array");
  const pointCount = trajectories[0].length;
  const ps = [1, 5, 10, 50, 90, 95, 99];
  return Array.from({ length: pointCount }, (_, index) => {
    const cValues = trajectories.map((trajectory) => trajectory[index].C);
    const iValues = trajectories.map((trajectory) => trajectory[index].I);
    const point = { t: trajectories[0][index].t };
    ps.forEach((p) => {
      point[`c_p${p}`] = percentile(cValues, p);
      point[`i_p${p}`] = percentile(iValues, p);
    });
    return point;
  });
}

function seededRandom(seed) {
  let value = seed % 2147483647;
  if (value <= 0) value += 2147483646;
  return () => {
    value = (value * 16807) % 2147483647;
    return (value - 1) / 2147483646;
  };
}

function gaussian(random) {
  const u1 = Math.max(1e-12, random());
  const u2 = random();
  return Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
}
