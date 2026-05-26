import db from "../../config/db.js";
import { ApiError } from "../../middleware/errorHandler.js";
import { runMonteCarlo } from "../../engine/montecarlo.js";

export async function getLatestSimulation(doctorId, patientId) {
  await assertPatient(doctorId, patientId);
  return db("simulation_trajectories").where({ patient_id: patientId, is_latest: true }).orderBy("created_at", "desc").first();
}

export async function listSimulations(doctorId, patientId) {
  await assertPatient(doctorId, patientId);
  return db("simulation_trajectories").where({ patient_id: patientId }).orderBy("created_at", "desc");
}

export async function runSimulationForPatient(doctorId, patientId, options = {}) {
  await assertPatient(doctorId, patientId);
  const state = await db("patient_state").where({ patient_id: patientId }).first();
  if (!state) throw new ApiError(404, "PATIENT_STATE_NOT_FOUND", "Estado do paciente nao encontrado");
  return persistSimulation(patientId, state, options);
}

export async function persistSimulation(patientId, state, options = {}) {
  const params = stateParams(state);
  const initialState = state.state_vector;
  const result = runMonteCarlo({
    initialState,
    params,
    n: options.n || 1000,
    horizonDays: options.horizonDays || 30,
    stepHours: options.stepHours || 6,
    sigmas: options.sigmas || { r: params.r * 0.08, delta: params.delta * 0.08, rho: params.rho * 0.08 },
    seed: options.seed || Date.now() % 2147483647
  });
  await db("simulation_trajectories").where({ patient_id: patientId }).update({ is_latest: false });
  const [row] = await db("simulation_trajectories")
    .insert({
      patient_id: patientId,
      trajectory_data: JSON.stringify(result.envelope),
      n: options.n || 1000,
      horizon_days: options.horizonDays || 30,
      step_hours: options.stepHours || 6,
      parameters_used: JSON.stringify(params),
      is_latest: true
    })
    .returning("*");
  return row;
}

export function stateParams(state) {
  return {
    r: Number(state.r),
    K: Number(state.k),
    delta: Number(state.delta),
    sigma: Number(state.sigma),
    rho: Number(state.rho),
    eta: Number(state.eta),
    mu: Number(state.mu),
    alpha: Number(state.alpha)
  };
}

async function assertPatient(doctorId, patientId) {
  const patient = await db("patients").where({ id: patientId, doctor_id: doctorId }).first();
  if (!patient) throw new ApiError(404, "PATIENT_NOT_FOUND", "Paciente nao encontrado");
  return patient;
}
