import db from "../../config/db.js";
import { ApiError } from "../../middleware/errorHandler.js";

async function ownedPatient(doctorId, patientId) {
  const patient = await db("patients").where({ id: patientId, doctor_id: doctorId }).first();
  if (!patient) throw new ApiError(404, "PATIENT_NOT_FOUND", "Paciente não encontrado");
  return patient;
}

function appointmentQuery(doctorId) {
  return db("patient_appointments as appointment")
    .join("patients as patient", "patient.id", "appointment.patient_id")
    .where({ "appointment.owner_doctor_id": doctorId })
    .select(
      "appointment.*",
      "patient.name as patient_name",
      "patient.tumor_type as patient_diagnosis"
    );
}

export async function listAppointments(doctorId) {
  return appointmentQuery(doctorId)
    .orderBy("appointment.scheduled_at", "asc")
    .limit(200);
}

export async function createAppointment(doctorId, input) {
  const patient = await ownedPatient(doctorId, input.patient_id);
  const scheduledAt = new Date(input.scheduled_at);
  if (Number.isNaN(scheduledAt.getTime())) {
    throw new ApiError(400, "INVALID_APPOINTMENT_DATE", "Data da consulta inválida");
  }

  const [appointment] = await db("patient_appointments")
    .insert({
      owner_doctor_id: doctorId,
      patient_id: patient.id,
      professional: input.professional,
      specialty: input.specialty,
      scheduled_at: scheduledAt,
      status: input.status || "agendada",
      notes: input.notes || null
    })
    .returning("*");

  return {
    ...appointment,
    patient_name: patient.name,
    patient_diagnosis: patient.tumor_type
  };
}
