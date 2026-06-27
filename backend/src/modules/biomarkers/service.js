import db from "../../config/db.js";
import { ApiError } from "../../middleware/errorHandler.js";
import { learningEvents, learningProfile as getLearningProfile } from "../learning/service.js";

export async function latestBiomarkers(doctorId, patientId) {
  await assertPatient(doctorId, patientId);
  const snapshot = await db("biomarker_snapshots").where({ patient_id: patientId }).orderBy("calculated_at", "desc").first();
  if (!snapshot) return null;
  return {
    ...snapshot,
    learning_profile: await getLearningProfile(patientId)
  };
}

export async function biomarkerHistory(doctorId, patientId, { limit, offset }) {
  await assertPatient(doctorId, patientId);
  const rows = await db("biomarker_snapshots").where({ patient_id: patientId }).orderBy("calculated_at", "desc").limit(limit).offset(offset);
  const [{ count }] = await db("biomarker_snapshots").where({ patient_id: patientId }).count();
  return { rows, total: count };
}

export async function nlrSeries(doctorId, patientId) {
  await assertPatient(doctorId, patientId);
  return db("biomarker_snapshots").where({ patient_id: patientId }).orderBy("calculated_at").select("calculated_at", "nlr", "delta_nlr", "nlr_alert_level");
}

export async function ldhSeries(doctorId, patientId) {
  await assertPatient(doctorId, patientId);
  return db("biomarker_snapshots").where({ patient_id: patientId }).orderBy("calculated_at").select("calculated_at", "ldh_rate", "iamt");
}

export async function siriSeries(doctorId, patientId) {
  await assertPatient(doctorId, patientId);
  return db("biomarker_snapshots").where({ patient_id: patientId }).orderBy("calculated_at").select("calculated_at", "siri", "siri_weights");
}

export async function patientLearningProfile(doctorId, patientId) {
  await assertPatient(doctorId, patientId);
  return getLearningProfile(patientId);
}

export async function patientLearningEvents(doctorId, patientId) {
  await assertPatient(doctorId, patientId);
  return learningEvents(patientId, 30);
}

async function assertPatient(doctorId, patientId) {
  const patient = await db("patients").where({ id: patientId, doctor_id: doctorId }).first();
  if (!patient) throw new ApiError(404, "PATIENT_NOT_FOUND", "Paciente não encontrado");
  return patient;
}
