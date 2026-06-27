import db from "../../config/db.js";
import { ApiError } from "../../middleware/errorHandler.js";
import { enqueueExamProcessing } from "./pipeline.js";

export async function createExam(doctorId, patientId, input) {
  const patient = await db("patients").where({ id: patientId, doctor_id: doctorId }).first();
  if (!patient) throw new ApiError(404, "PATIENT_NOT_FOUND", "Paciente não encontrado");
  if (input.clinical_review?.confirmed !== true) {
    throw new ApiError(400, "CLINICAL_REVIEW_REQUIRED", "Confirme a revisão clínica dos valores antes de salvar o exame.");
  }
  const examTypeQuery = db("exam_types");
  if (input.exam_type_code) examTypeQuery.where({ code: input.exam_type_code });
  if (input.exam_type_id) {
    if (input.exam_type_code) examTypeQuery.orWhere({ id: input.exam_type_id });
    else examTypeQuery.where({ id: input.exam_type_id });
  }
  const examType = await examTypeQuery.first();
  if (!examType) throw new ApiError(404, "EXAM_TYPE_NOT_FOUND", "Tipo de exame não encontrado");
  const [exam] = await db("exams")
    .insert({
      patient_id: patientId,
      exam_type_id: examType.id,
      collected_at: input.collected_at || db.fn.now(),
      values: JSON.stringify({ ...input.values, __clinical_review: input.clinical_review }),
      is_processed: false
    })
    .returning("*");
  enqueueExamProcessing(exam.id);
  return exam;
}

export async function listPatientExams(doctorId, patientId, filters = {}) {
  const patient = await db("patients").where({ id: patientId, doctor_id: doctorId }).first();
  if (!patient) throw new ApiError(404, "PATIENT_NOT_FOUND", "Paciente não encontrado");
  const query = db("exams as e").join("exam_types as et", "et.id", "e.exam_type_id").where("e.patient_id", patientId);
  if (filters.type) query.where("et.code", filters.type);
  if (filters.from) query.where("e.collected_at", ">=", filters.from);
  if (filters.to) query.where("e.collected_at", "<=", filters.to);
  return query.select("e.*", "et.code as exam_type_code", "et.name as exam_type_name").orderBy("e.collected_at", "desc");
}

export async function listAllExams(doctorId) {
  return db("exams as e")
    .join("patients as p", "p.id", "e.patient_id")
    .join("exam_types as et", "et.id", "e.exam_type_id")
    .where("p.doctor_id", doctorId)
    .select(
      "e.id",
      "e.patient_id",
      "p.name as patient_name",
      "e.collected_at",
      "e.is_processed",
      "et.code as exam_type_code",
      "et.name as exam_type_name"
    )
    .orderBy("e.collected_at", "desc");
}

export async function getExam(doctorId, examId) {
  const exam = await db("exams as e")
    .join("patients as p", "p.id", "e.patient_id")
    .join("exam_types as et", "et.id", "e.exam_type_id")
    .where("e.id", examId)
    .where("p.doctor_id", doctorId)
    .select("e.*", "et.code as exam_type_code", "et.name as exam_type_name")
    .first();
  if (!exam) throw new ApiError(404, "EXAM_NOT_FOUND", "Exame não encontrado");
  return exam;
}
