import { finiteDifferenceJacobian, rk4Step } from "./rk4.js";
import { eye, matAdd, matInv, matMul, matSub, matTranspose, matVecMul, vecAdd, vecSub } from "../utils/math.js";

export function predictEKF({ derivativeFn, state, covariance, processNoise, params, dt }) {
  const predictedState = rk4Step(derivativeFn, 0, state, dt, params);
  const F = finiteDifferenceJacobian(derivativeFn, 0, state, dt, params, 1e-6);
  const predictedCovariance = matAdd(matMul(matMul(F, covariance), matTranspose(F)), processNoise);
  return { predictedState, predictedCovariance, F };
}

export function kalmanGain(predictedCovariance, H, R) {
  const ht = matTranspose(H);
  const innovationCovariance = matAdd(matMul(matMul(H, predictedCovariance), ht), R);
  return matMul(matMul(predictedCovariance, ht), matInv(innovationCovariance));
}

export function updateEKFJoseph({ predictedState, predictedCovariance, H, R, measurement }) {
  const K = kalmanGain(predictedCovariance, H, R);
  const predictedMeasurement = matVecMul(H, predictedState);
  const innovation = vecSub(measurement, predictedMeasurement);
  const correction = matVecMul(K, innovation);
  const state = vecAdd(predictedState, correction).map((value) => Math.max(0, value));
  const I = eye(predictedCovariance.length);
  const KH = matMul(K, H);
  const ikh = matSub(I, KH);
  const covariance = matAdd(matMul(matMul(ikh, predictedCovariance), matTranspose(ikh)), matMul(matMul(K, R), matTranspose(K)));
  return { state, covariance, K, innovation, correction, predictedMeasurement };
}

export function runEKFStep({ derivativeFn, state, covariance, processNoise, measurementNoise, measurementMatrix, measurement, params, dt }) {
  const prediction = predictEKF({ derivativeFn, state, covariance, processNoise, params, dt });
  const update = updateEKFJoseph({
    predictedState: prediction.predictedState,
    predictedCovariance: prediction.predictedCovariance,
    H: measurementMatrix,
    R: measurementNoise,
    measurement
  });
  return { ...prediction, ...update };
}
