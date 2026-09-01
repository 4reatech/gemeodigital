import db from "../../config/db.js";
import { ApiError } from "../../middleware/errorHandler.js";

function json(value) {
  return JSON.stringify(value ?? {});
}

async function ownedPatient(doctorId, patientId) {
  if (!patientId) return null;
  const patient = await db("patients").where({ id: patientId, doctor_id: doctorId }).first();
  if (!patient) throw new ApiError(404, "PATIENT_NOT_FOUND", "Paciente não encontrado");
  return patient;
}

async function ownedSimulation(doctorId, patientId, simulationId) {
  if (!simulationId) return null;
  const simulation = await db("simulation_trajectories as simulation")
    .join("patients as patient", "patient.id", "simulation.patient_id")
    .where({ "simulation.id": simulationId, "patient.doctor_id": doctorId })
    .select("simulation.*")
    .first();
  if (!simulation || (patientId && simulation.patient_id !== patientId)) {
    throw new ApiError(404, "SIMULATION_NOT_FOUND", "Simulação auditada não encontrada para este paciente");
  }
  return simulation;
}

function reportQuery(doctorId) {
  return db("clinical_reports as report")
    .leftJoin("patients as patient", "patient.id", "report.patient_id")
    .leftJoin("users as author", "author.id", "report.owner_doctor_id")
    .where({ "report.owner_doctor_id": doctorId })
    .select("report.*", "patient.name as patient_name", "author.name as author_name");
}

export async function listReports(doctorId) {
  return reportQuery(doctorId).orderBy("report.updated_at", "desc").limit(500);
}

export async function upsertReport(doctorId, input) {
  const patient = await ownedPatient(doctorId, input.patient_id || null);
  const simulation = await ownedSimulation(doctorId, patient?.id || null, input.simulation_id || null);
  if (simulation && simulation.audit_status !== "passed") {
    throw new ApiError(409, "SIMULATION_AUDIT_REQUIRED", "O relatório só pode ser finalizado após auditoria técnica aprovada.");
  }

  const values = {
    owner_doctor_id: doctorId,
    patient_id: patient?.id || simulation?.patient_id || null,
    simulation_id: simulation?.id || null,
    title: input.title,
    period: input.period || "Não informado",
    status: input.status,
    origin: input.origin,
    model_version: input.model_version || simulation?.engine_version || null,
    result_checksum: input.result_checksum || simulation?.result_checksum || null,
    document_checksum: input.document_checksum || null,
    audit_snapshot: json(input.audit_snapshot || simulation?.audit_result || {}),
    generated_at: input.generated_at ? new Date(input.generated_at) : simulation?.created_at || db.fn.now(),
    finalized_at: input.status === "finalizado" ? db.fn.now() : null,
    updated_at: db.fn.now()
  };

  let report;
  if (simulation?.id) {
    [report] = await db("clinical_reports")
      .insert(values)
      .onConflict(["owner_doctor_id", "simulation_id"])
      .merge(values)
      .returning("*");
  } else {
    [report] = await db("clinical_reports").insert(values).returning("*");
  }

  return reportQuery(doctorId).where("report.id", report.id).first();
}

export async function reviewReport(doctorId, reportId, input) {
  const existing = await reportQuery(doctorId).where("report.id", reportId).first();
  if (!existing) throw new ApiError(404, "REPORT_NOT_FOUND", "Relatório não encontrado");

  const [updated] = await db("clinical_reports")
    .where({ id: reportId, owner_doctor_id: doctorId })
    .update({
      medical_review_status: input.decision,
      medical_review: json({ checklist: input.checklist, comments: input.comments || "" }),
      reviewed_at: db.fn.now(),
      reviewed_by: doctorId,
      updated_at: db.fn.now()
    })
    .returning("*");

  return reportQuery(doctorId).where("report.id", updated.id).first();
}
