import db from "../../config/db.js";
import { ApiError } from "../../middleware/errorHandler.js";

const SOURCE_LABELS = {
  SYSTEM: "SYSTEM",
  PROFESSIONAL: "PROFESSIONAL",
  PATIENT: "PATIENT",
  IMPORTED: "IMPORTED"
};

function parseJson(value, fallback) {
  if (!value) return fallback;
  if (typeof value === "string") {
    try {
      return JSON.parse(value);
    } catch {
      return fallback;
    }
  }
  return value;
}

function asArray(value) {
  const parsed = parseJson(value, []);
  return Array.isArray(parsed) ? parsed : [];
}

function asObject(value) {
  const parsed = parseJson(value, {});
  return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};
}

function trimText(value, maxLength) {
  return String(value || "").replace(/\s+/g, " ").trim().slice(0, maxLength);
}

function severityFromLevel(level) {
  const numeric = Number(level);
  if (numeric >= 3) return "CRITICAL";
  if (numeric === 2) return "HIGH";
  if (numeric === 1) return "MODERATE";
  return "NONE";
}

function severityFromSymptom(intensity) {
  const numeric = Number(intensity);
  if (numeric >= 4) return "HIGH";
  if (numeric === 3) return "MODERATE";
  if (numeric >= 1) return "LOW";
  return "NONE";
}

function itemIsCritical(item) {
  if (!item || typeof item !== "object") return false;
  const criticality = String(item.criticidade || item.criticality || "").toLowerCase();
  return item.critico === true || item.critical === true || criticality === "critico" || criticality === "critical";
}

function itemHasAttention(item) {
  if (typeof item === "string") return Boolean(item.trim());
  if (!item || typeof item !== "object") return false;
  const criticality = String(item.criticidade || item.criticality || "").toLowerCase();
  return itemIsCritical(item) || criticality === "atencao" || criticality === "attention";
}

function severityFromDocument(document) {
  const findings = asArray(document.critical_findings);
  if (findings.some(itemIsCritical)) return "HIGH";
  if (findings.some(itemHasAttention)) return "MODERATE";
  return "NONE";
}

async function ownedPatient(doctorId, patientId) {
  const patient = await db("patients").where({ id: patientId, doctor_id: doctorId }).first();
  if (!patient) throw new ApiError(404, "PATIENT_NOT_FOUND", "Paciente nao encontrado");
  return patient;
}

function sortByEventDateDesc(left, right) {
  return new Date(right.event_date).getTime() - new Date(left.event_date).getTime();
}

function toIso(value) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? new Date().toISOString() : date.toISOString();
}

function manualEvent(row) {
  return {
    id: row.id,
    patient_id: row.patient_id,
    event_type: row.event_type,
    title: row.title,
    description: row.description,
    event_date: toIso(row.event_date),
    severity: row.severity,
    source: row.source,
    related_entity_type: row.related_entity_type,
    related_entity_id: row.related_entity_id,
    metadata_json: asObject(row.metadata_json),
    created_by_name: row.created_by_name || null,
    created_at: row.created_at ? toIso(row.created_at) : null,
    updated_at: row.updated_at ? toIso(row.updated_at) : null
  };
}

function examEvent(row) {
  const values = asObject(row.values);
  const valueKeys = Object.keys(values).filter((key) => !key.startsWith("__")).slice(0, 4);
  return {
    id: `exam:${row.id}`,
    patient_id: row.patient_id,
    event_type: "EXAM",
    title: `${row.exam_type_name || "Exame"} registrado`,
    description: valueKeys.length
      ? `Valores estruturados adicionados ao acompanhamento: ${valueKeys.join(", ")}.`
      : "Exame estruturado adicionado ao acompanhamento clinico.",
    event_date: toIso(row.collected_at),
    severity: "NONE",
    source: SOURCE_LABELS.SYSTEM,
    related_entity_type: "exam",
    related_entity_id: row.id,
    metadata_json: { exam_type_code: row.exam_type_code || null, is_processed: row.is_processed === true },
    created_at: row.created_at ? toIso(row.created_at) : null,
    updated_at: row.updated_at ? toIso(row.updated_at) : null
  };
}

function documentEvent(row) {
  const structured = asObject(row.structured_data);
  const tipo = structured.tipo_exame || structured.tipoExame || row.document_type || "exame";
  const summary = trimText(row.clinical_summary || row.notes || "", 240);
  return {
    id: `document:${row.id}`,
    patient_id: row.patient_id,
    event_type: "EXAM_UPLOAD",
    title: "Arquivo de exame enviado",
    description: summary || `${tipo} anexado ao paciente: ${row.file_name}.`,
    event_date: toIso(row.uploaded_at || row.created_at),
    severity: severityFromDocument(row),
    source: SOURCE_LABELS.PROFESSIONAL,
    related_entity_type: "patient_document",
    related_entity_id: row.id,
    metadata_json: {
      file_name: row.file_name,
      document_type: row.document_type,
      processing_status: row.processing_status,
      tipo_exame: tipo
    },
    created_at: row.created_at ? toIso(row.created_at) : null,
    updated_at: row.updated_at ? toIso(row.updated_at) : null
  };
}

function symptomEvent(row) {
  return {
    id: `symptom:${row.id}`,
    patient_id: row.patient_id,
    event_type: "SYMPTOM",
    title: "Sintoma relatado",
    description: row.observation
      ? `${row.symptom_name} grau ${row.intensity}. ${trimText(row.observation, 220)}`
      : `${row.symptom_name} registrado com intensidade ${row.intensity}.`,
    event_date: toIso(row.recorded_at),
    severity: severityFromSymptom(row.intensity),
    source: row.source === "paciente" ? SOURCE_LABELS.PATIENT : SOURCE_LABELS.PROFESSIONAL,
    related_entity_type: "patient_symptom_record",
    related_entity_id: row.id,
    metadata_json: { symptom_name: row.symptom_name, intensity: row.intensity, source: row.source },
    created_at: row.created_at ? toIso(row.created_at) : null,
    updated_at: row.updated_at ? toIso(row.updated_at) : null
  };
}

function alertEvent(row) {
  return {
    id: `alert:${row.id}`,
    patient_id: row.patient_id,
    event_type: "ALERT",
    title: `Alerta de risco ${row.level}`,
    description: trimText(row.clinical_context, 500) || "Alerta clinico registrado para revisao.",
    event_date: toIso(row.created_at),
    severity: severityFromLevel(row.level),
    source: SOURCE_LABELS.SYSTEM,
    related_entity_type: "alert",
    related_entity_id: row.id,
    metadata_json: {
      trigger_type: row.trigger_type,
      trigger_data: asObject(row.trigger_data),
      is_read: row.is_read === true,
      is_resolved: row.is_resolved === true
    },
    created_at: row.created_at ? toIso(row.created_at) : null,
    updated_at: row.updated_at ? toIso(row.updated_at) : null
  };
}

function appointmentEvent(row) {
  return {
    id: `appointment:${row.id}`,
    patient_id: row.patient_id,
    event_type: "APPOINTMENT",
    title: "Consulta agendada",
    description: row.notes
      ? trimText(row.notes, 320)
      : `Consulta com ${row.professional} (${row.specialty}).`,
    event_date: toIso(row.scheduled_at),
    severity: "NONE",
    source: SOURCE_LABELS.PROFESSIONAL,
    related_entity_type: "patient_appointment",
    related_entity_id: row.id,
    metadata_json: { professional: row.professional, specialty: row.specialty, status: row.status },
    created_at: row.created_at ? toIso(row.created_at) : null,
    updated_at: row.updated_at ? toIso(row.updated_at) : null
  };
}

function riskEvent(row) {
  const level = Math.max(Number(row.overall_alert_level || 0), Number(row.nlr_alert_level || 0));
  return {
    id: `risk:${row.id}`,
    patient_id: row.patient_id,
    event_type: "RISK_UPDATE",
    title: "Risco clinico atualizado",
    description: `Sinais calculados sugerem nivel ${level}. Necessita revisao clinica conforme contexto do paciente.`,
    event_date: toIso(row.calculated_at),
    severity: severityFromLevel(level),
    source: SOURCE_LABELS.SYSTEM,
    related_entity_type: "biomarker_snapshot",
    related_entity_id: row.id,
    metadata_json: {
      nlr: row.nlr,
      delta_nlr: row.delta_nlr,
      nlr_alert_level: row.nlr_alert_level,
      overall_alert_level: row.overall_alert_level
    },
    created_at: row.created_at ? toIso(row.created_at) : null,
    updated_at: row.updated_at ? toIso(row.updated_at) : null
  };
}

function filterEvents(events, query) {
  const dateFrom = query.dateFrom ? new Date(query.dateFrom).getTime() : null;
  const dateTo = query.dateTo ? new Date(query.dateTo).getTime() : null;
  return events.filter((event) => {
    if (query.eventType && event.event_type !== query.eventType) return false;
    if (query.severity && event.severity !== query.severity) return false;
    const eventTime = new Date(event.event_date).getTime();
    if (dateFrom && eventTime < dateFrom) return false;
    if (dateTo && eventTime > dateTo) return false;
    return true;
  });
}

export async function listPatientTimeline(doctorId, patientId, query) {
  await ownedPatient(doctorId, patientId);
  const page = Number(query.page || 1);
  const limit = Math.min(Number(query.limit || 50), 100);

  const [manualRows, examRows, documentRows, symptomRows, alertRows, appointmentRows, riskRows] = await Promise.all([
    db("clinical_timeline_events as event")
      .leftJoin("users as creator", "creator.id", "event.created_by_id")
      .where("event.patient_id", patientId)
      .select("event.*", "creator.name as created_by_name"),
    db("exams as exam")
      .leftJoin("exam_types as type", "type.id", "exam.exam_type_id")
      .where("exam.patient_id", patientId)
      .select(
        "exam.id",
        "exam.patient_id",
        "exam.collected_at",
        "exam.values",
        "exam.is_processed",
        "exam.created_at",
        "exam.updated_at",
        "type.code as exam_type_code",
        "type.name as exam_type_name"
      ),
    db("patient_documents")
      .where({ patient_id: patientId, doctor_id: doctorId })
      .select(
        "id",
        "patient_id",
        "file_name",
        "document_type",
        "notes",
        "processing_status",
        "structured_data",
        "critical_findings",
        "clinical_summary",
        "uploaded_at",
        "created_at",
        "updated_at"
      ),
    db("patient_symptom_records")
      .where({ patient_id: patientId, doctor_id: doctorId })
      .select("id", "patient_id", "symptom_name", "intensity", "observation", "recorded_at", "source", "created_at", "updated_at"),
    db("alerts")
      .where({ patient_id: patientId, doctor_id: doctorId })
      .select("id", "patient_id", "level", "trigger_type", "trigger_data", "clinical_context", "is_read", "is_resolved", "created_at", "updated_at"),
    db("patient_appointments")
      .where({ patient_id: patientId, owner_doctor_id: doctorId })
      .select("id", "patient_id", "professional", "specialty", "scheduled_at", "status", "notes", "created_at", "updated_at"),
    db("biomarker_snapshots")
      .where({ patient_id: patientId })
      .where((builder) => {
        builder.where("overall_alert_level", ">", 0).orWhere("nlr_alert_level", ">", 0);
      })
      .select("id", "patient_id", "calculated_at", "nlr", "delta_nlr", "nlr_alert_level", "overall_alert_level", "created_at", "updated_at")
  ]);

  const allEvents = [
    ...manualRows.map(manualEvent),
    ...examRows.map(examEvent),
    ...documentRows.map(documentEvent),
    ...symptomRows.map(symptomEvent),
    ...alertRows.map(alertEvent),
    ...appointmentRows.map(appointmentEvent),
    ...riskRows.map(riskEvent)
  ].sort(sortByEventDateDesc);

  const filtered = filterEvents(allEvents, query);
  const offset = (page - 1) * limit;
  return {
    rows: filtered.slice(offset, offset + limit),
    total: filtered.length,
    page,
    limit
  };
}

export async function createTimelineEvent(doctorId, patientId, input) {
  await ownedPatient(doctorId, patientId);
  const eventDate = new Date(input.event_date);
  if (Number.isNaN(eventDate.getTime())) {
    throw new ApiError(400, "INVALID_TIMELINE_DATE", "Data do evento invalida");
  }

  const [event] = await db("clinical_timeline_events")
    .insert({
      patient_id: patientId,
      created_by_id: doctorId,
      event_type: input.event_type,
      title: trimText(input.title, 160),
      description: trimText(input.description, 3000),
      event_date: eventDate,
      severity: input.severity || "NONE",
      source: SOURCE_LABELS.PROFESSIONAL,
      metadata_json: JSON.stringify(input.metadata_json || {})
    })
    .returning("*");

  return manualEvent(event);
}
