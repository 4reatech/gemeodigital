import db from "../../config/db.js";
import { ApiError } from "../../middleware/errorHandler.js";

export async function listPatients(doctorId, { limit, offset }) {
  const rows = await db("patients").where({ doctor_id: doctorId }).orderBy("created_at", "desc").limit(limit).offset(offset);
  const [{ count }] = await db("patients").where({ doctor_id: doctorId }).count();
  return { rows, total: count };
}

export async function createPatient(doctorId, input) {
  const [patient] = await db("patients").insert({ ...input, demographics: JSON.stringify(input.demographics || {}), doctor_id: doctorId }).returning("*");
  await db("patient_state").insert(defaultPatientState(patient.id));
  return patient;
}

export async function getPatient(doctorId, id) {
  const patient = await db("patients").where({ id, doctor_id: doctorId }).first();
  if (!patient) throw new ApiError(404, "PATIENT_NOT_FOUND", "Paciente nao encontrado");
  return patient;
}

export async function updatePatient(doctorId, id, input) {
  await getPatient(doctorId, id);
  const [patient] = await db("patients").where({ id }).update({ ...input, updated_at: db.fn.now() }).returning("*");
  return patient;
}

export async function getPatientState(doctorId, id) {
  await getPatient(doctorId, id);
  return db("patient_state").where({ patient_id: id }).first();
}

export async function getPatientSummary(doctorId, id) {
  const patient = await getPatient(doctorId, id);
  const snapshot = await db("biomarker_snapshots").where({ patient_id: id }).orderBy("calculated_at", "desc").first();
  const alerts = await db("alerts").where({ patient_id: id, is_resolved: false }).orderBy("created_at", "desc");
  return { patient, latestSnapshot: snapshot || null, activeAlerts: alerts };
}

export function defaultPatientState(patientId) {
  return {
    patient_id: patientId,
    state_vector: JSON.stringify([100, 80]),
    r: 0.025,
    k: 1000,
    delta: 0.0008,
    sigma: 1,
    rho: 0.05,
    eta: 75,
    mu: 0.01,
    alpha: 0.0003,
    p_matrix: JSON.stringify([[5, 0], [0, 5]]),
    q_matrix: JSON.stringify([[0.05, 0], [0, 0.05]]),
    r_matrix: JSON.stringify([[0.1, 0], [0, 0.1]]),
    mode: "single"
  };
}
