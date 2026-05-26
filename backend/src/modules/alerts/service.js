import db from "../../config/db.js";
import { ApiError } from "../../middleware/errorHandler.js";

export async function listPatientAlerts(doctorId, patientId, filters = {}) {
  await assertPatient(doctorId, patientId);
  const query = db("alerts").where({ patient_id: patientId, doctor_id: doctorId }).orderBy("created_at", "desc");
  if (filters.level) query.where("level", Number(filters.level));
  return query;
}

export async function listAllAlerts(doctorId, filters = {}) {
  const query = db("alerts").where({ doctor_id: doctorId }).orderBy("created_at", "desc");
  if (filters.level) query.where("level", Number(filters.level));
  return query;
}

export async function markRead(doctorId, alertId) {
  await getAlert(doctorId, alertId);
  const [row] = await db("alerts").where({ id: alertId }).update({ is_read: true, read_at: db.fn.now(), updated_at: db.fn.now() }).returning("*");
  return row;
}

export async function resolveAlert(doctorId, alertId, resolutionNotes) {
  await getAlert(doctorId, alertId);
  const [row] = await db("alerts")
    .where({ id: alertId })
    .update({ is_resolved: true, resolved_at: db.fn.now(), resolution_notes: resolutionNotes, updated_at: db.fn.now() })
    .returning("*");
  return row;
}

async function getAlert(doctorId, alertId) {
  const alert = await db("alerts").where({ id: alertId, doctor_id: doctorId }).first();
  if (!alert) throw new ApiError(404, "ALERT_NOT_FOUND", "Alerta nao encontrado");
  return alert;
}

async function assertPatient(doctorId, patientId) {
  const patient = await db("patients").where({ id: patientId, doctor_id: doctorId }).first();
  if (!patient) throw new ApiError(404, "PATIENT_NOT_FOUND", "Paciente nao encontrado");
  return patient;
}
