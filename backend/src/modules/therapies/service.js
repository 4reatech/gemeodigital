import db from "../../config/db.js";
import { ApiError } from "../../middleware/errorHandler.js";
import { calcBlissIndex } from "../../engine/bliss.js";
import { hillEffect, normalizeEffect, pkConcentration } from "../../engine/pkpd.js";
import { calcSTC } from "../../engine/toxicity.js";

export async function listTherapyTypes() {
  return db("therapy_types").orderBy("name");
}

export async function listPatientTherapies(doctorId, patientId) {
  await assertPatient(doctorId, patientId);
  return db("patient_therapies as pt")
    .join("therapy_types as tt", "tt.id", "pt.therapy_type_id")
    .where("pt.patient_id", patientId)
    .select("pt.*", "tt.code", "tt.name", "tt.v", "tt.cl", "tt.emax", "tt.ec50", "tt.hill_n", "tt.toxicity_profile")
    .orderBy("pt.started_at", "desc");
}

export async function addPatientTherapy(doctorId, patientId, input) {
  await assertPatient(doctorId, patientId);
  const [row] = await db("patient_therapies").insert({ ...input, individual_pkpd: JSON.stringify(input.individual_pkpd || {}), patient_id: patientId }).returning("*");
  return row;
}

export async function addTherapyCycle(doctorId, patientId, therapyId, input) {
  await assertPatient(doctorId, patientId);
  const therapy = await db("patient_therapies").where({ id: therapyId, patient_id: patientId }).first();
  if (!therapy) throw new ApiError(404, "THERAPY_NOT_FOUND", "Terapia não encontrada");
  const [row] = await db("therapy_cycles").insert({ ...input, metadata: JSON.stringify(input.metadata || {}), patient_therapy_id: therapyId }).returning("*");
  return row;
}

export async function listWeights(doctorId, patientId) {
  await assertPatient(doctorId, patientId);
  return db("therapy_weights").where({ patient_id: patientId }).orderBy("created_at", "desc");
}

export async function currentBlissAndStc(doctorId, patientId) {
  const therapies = await listPatientTherapies(doctorId, patientId);
  const active = therapies.filter((therapy) => therapy.is_active);
  return calculateTherapyInteraction(active);
}

export function calculateTherapyInteraction(therapies) {
  const effects = therapies.map((therapy) => {
    const pkpd = { V: Number(therapy.individual_pkpd?.V || therapy.v), Cl: Number(therapy.individual_pkpd?.Cl || therapy.cl) };
    const q = pkConcentration(0, 1, pkpd, 1);
    const rawEffect = hillEffect(q, {
      Emax: Number(therapy.individual_pkpd?.Emax || therapy.emax),
      EC50: Number(therapy.individual_pkpd?.EC50 || therapy.ec50),
      n: Number(therapy.individual_pkpd?.n || therapy.hill_n)
    });
    return normalizeEffect(rawEffect, Number(therapy.individual_pkpd?.Emax || therapy.emax));
  });
  const bliss = effects.length >= 2 ? calcBlissIndex(effects[0], effects[1], Math.min(1, effects.reduce((a, b) => a + b, 0) / effects.length)) : null;
  const stc = effects.length
    ? calcSTC(therapies.map((therapy, index) => ({ id: therapy.id, toxicity: maxToxicity(therapy.toxicity_profile), weight: effects[index] || 1 })))
    : 0;
  return { effects, bliss, stc };
}

function maxToxicity(profile) {
  const values = Object.values(profile || {}).map(Number);
  return values.length ? Math.max(...values) : 0;
}

async function assertPatient(doctorId, patientId) {
  const patient = await db("patients").where({ id: patientId, doctor_id: doctorId }).first();
  if (!patient) throw new ApiError(404, "PATIENT_NOT_FOUND", "Paciente não encontrado");
  return patient;
}
