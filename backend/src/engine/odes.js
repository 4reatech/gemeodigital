import { assertFiniteNumber, assertVector } from "../utils/math.js";

export function validateTumorImmuneParams(params) {
  ["r", "K", "delta", "sigma", "rho", "eta", "mu", "alpha"].forEach((key) => assertFiniteNumber(params[key], key));
  if (params.K <= 0) throw new Error("K must be positive");
  if (params.eta <= 0) throw new Error("eta must be positive");
}

export function tumorDerivative(C, I, params) {
  validateTumorImmuneParams(params);
  assertFiniteNumber(C, "C");
  assertFiniteNumber(I, "I");
  return params.r * C * (1 - C / params.K) - params.delta * I * C;
}

export function immuneDerivative(C, I, params) {
  validateTumorImmuneParams(params);
  assertFiniteNumber(C, "C");
  assertFiniteNumber(I, "I");
  return params.sigma + (params.rho * I * C) / (params.eta + C) - params.mu * I - params.alpha * C * I;
}

export function singleSystemDerivatives(_t, state, params) {
  assertVector(state, "state");
  if (state.length < 2) throw new Error("state must contain C and I");
  const C = Math.max(0, state[0]);
  const I = Math.max(0, state[1]);
  return [tumorDerivative(C, I, params), immuneDerivative(C, I, params)];
}

export function pseudoProgressionSystemDerivatives(_t, state, params) {
  assertVector(state, "state");
  if (state.length < 3) throw new Error("state must contain [T, M, I]");
  validateTumorImmuneParams(params);
  const T = Math.max(0, state[0]);
  const M = Math.max(0, state[1]);
  const I = Math.max(0, state[2]);
  const betaInflammation = finiteOr(params.betaInflammation, 0.015);
  const gammaInflammation = finiteOr(params.gammaInflammation, 0.08);
  const inflammationEta = Math.max(1, finiteOr(params.inflammationEta, 75));
  const immuneFeedback = finiteOr(params.inflammationImmuneFeedback, 0.015);

  const dT = tumorDerivative(T, I, params);
  const infiltrationDrive = betaInflammation * I * T / (inflammationEta + T);
  const dM = infiltrationDrive - gammaInflammation * M;
  const dI = immuneDerivative(T, I, params) + immuneFeedback * M / (inflammationEta + M);
  return [dT, dM, dI];
}

export function expandedSystemDerivatives(_t, state, params) {
  assertVector(state, "state");
  if (state.length < 6) throw new Error("expanded state must contain [C, I, Q, R, A, S]");
  validateTumorImmuneParams(params);
  const [rawC, rawI, rawQ, rawR, rawA, rawS] = state;
  const C = Math.max(0, rawC);
  const I = Math.max(0, rawI);
  const Q = Math.max(0, rawQ);
  const R = Math.max(0, rawR);
  const A = Math.max(0, rawA);
  const S = Math.max(0, rawS);
  const chemoKill = (params.chemoKill || 0) * Q * C;
  const radioKill = (params.radioKill || 0) * R * C;
  const chemoImmuneSuppression = (params.chemoImmuneSuppression || 0) * Q * I;
  const antigenActivation = (params.antigenActivation || 0) * A;
  const suppressorDrag = (params.suppressorDrag || 0) * S * I;

  return [
    tumorDerivative(C, I, params) - chemoKill - radioKill,
    immuneDerivative(C, I, params) + antigenActivation - chemoImmuneSuppression - suppressorDrag,
    (params.chemoInput || 0) - (params.chemoClearance || 0.1) * Q,
    (params.radioInput || 0) - (params.radioRepair || 0.1) * R,
    (params.antigenSource || 0.01) * C - (params.antigenDecay || 0.05) * A,
    (params.suppressorSource || 0.005) * C - (params.suppressorDecay || 0.05) * S
  ];
}

function finiteOr(value, fallback) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}
