import db from "../../config/db.js";
import { ApiError } from "../../middleware/errorHandler.js";
import { runMonteCarlo } from "../../engine/montecarlo.js";
import { generateDigitalTwinNarrative } from "./aiNarrative.js";
import {
  buildDigitalTwinForPatient,
  buildSimulationPayloadForAi,
  listAvailableSimulationTreatments
} from "./digitalTwin.js";

export async function getLatestSimulation(doctorId, patientId) {
  await assertPatient(doctorId, patientId);
  return db("simulation_trajectories").where({ patient_id: patientId, is_latest: true }).orderBy("created_at", "desc").first();
}

export async function getDigitalTwin(doctorId, patientId) {
  await assertPatient(doctorId, patientId);
  const twin = await buildDigitalTwinForPatient(doctorId, patientId);
  const latest = await getLatestSimulation(doctorId, patientId);
  return { ...twin, latestSimulation: latest || null };
}

export async function getAvailableTreatments(doctorId, patientId) {
  await assertPatient(doctorId, patientId);
  return listAvailableSimulationTreatments(doctorId, patientId);
}

export async function listSimulations(doctorId, patientId) {
  await assertPatient(doctorId, patientId);
  return db("simulation_trajectories").where({ patient_id: patientId }).orderBy("created_at", "desc");
}

export async function runSimulationForPatient(doctorId, patientId, options = {}) {
  await assertPatient(doctorId, patientId);
  const treatmentCodes = options.treatment_codes || options.treatmentCodes || [];
  const twin = await buildDigitalTwinForPatient(doctorId, patientId, { treatmentCodes });
  if (!twin) throw new ApiError(404, "PATIENT_NOT_FOUND", "Paciente nao encontrado");
  if (twin.treatmentProjection.unavailable?.length) {
    throw new ApiError(
      400,
      "INCOMPATIBLE_TREATMENT",
      `Tratamento incompativel ou sem biomarcador confirmado: ${twin.treatmentProjection.unavailable.join(", ")}`
    );
  }

  const params = twin.model.ode;
  const initialState = twin.model.initialState;
  const n = options.n || 1000;
  const horizonDays = options.horizonDays || 168;
  const stepHours = options.stepHours || 12;
  const result = runMonteCarlo({
    initialState,
    params,
    n,
    horizonDays,
    stepHours,
    sigmas: options.sigmas || {
      r: Math.max(0.0001, params.r * 0.1),
      delta: Math.max(0.00001, params.delta * 0.1),
      rho: Math.max(0.001, params.rho * 0.08)
    },
    seed: options.seed || Date.now() % 2147483647
  });

  const pseudoRow = { trajectory_data: result.envelope, horizon_days: horizonDays };
  const narrative = await generateDigitalTwinNarrative(
    buildSimulationPayloadForAi(twin, pseudoRow),
    { withTreatment: Boolean(treatmentCodes.length) }
  );
  const parametersUsed = {
    source: "real_patient_documents_and_exams",
    clinicalProfile: twin.clinicalProfile,
    clinicalParameters: twin.parameters,
    modelParameters: twin.model,
    metrics: twin.metrics,
    confidence: twin.confidence,
    evidenceSummary: twin.evidenceSummary,
    treatmentProjection: twin.treatmentProjection,
    aiNarrative: narrative
  };

  await db("simulation_trajectories").where({ patient_id: patientId }).update({ is_latest: false });
  const [row] = await db("simulation_trajectories")
    .insert({
      patient_id: patientId,
      trajectory_data: JSON.stringify(result.envelope),
      n,
      horizon_days: horizonDays,
      step_hours: stepHours,
      parameters_used: JSON.stringify(parametersUsed),
      is_latest: true
    })
    .returning("*");

  return row;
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
