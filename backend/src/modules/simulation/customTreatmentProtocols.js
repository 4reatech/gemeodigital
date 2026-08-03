import { randomUUID } from "node:crypto";
import db from "../../config/db.js";
import { ApiError } from "../../middleware/errorHandler.js";
import { TREATMENT_LIBRARY } from "./treatmentLibrary.js";
import { TREATMENT_CATALOG_VERSION } from "./treatmentEvidence.js";

function asArray(value) {
  if (Array.isArray(value)) return value;
  if (typeof value === "string") {
    try {
      const parsed = JSON.parse(value);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }
  return [];
}

function asObject(value) {
  if (value && typeof value === "object" && !Array.isArray(value)) return value;
  if (typeof value === "string") {
    try {
      const parsed = JSON.parse(value);
      return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};
    } catch {
      return {};
    }
  }
  return {};
}

function normalize(value) {
  return String(value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase();
}

function normalizedAgents(items) {
  return items.map((item) => normalize(item)).filter(Boolean).sort();
}

function sameAgents(left, right) {
  const a = normalizedAgents(left);
  const b = normalizedAgents(right);
  return a.length > 0 && a.length === b.length && a.every((item, index) => item === b[index]);
}

function baseTreatmentFor(code) {
  return code ? TREATMENT_LIBRARY.find((item) => item.code === code) || null : null;
}

export function assessCustomTreatmentModel(input) {
  const base = baseTreatmentFor(input.baseTreatmentCode || input.base_treatment_code);
  const informedAgents = asArray(input.agentNames || input.agent_names).map(String).map((item) => item.trim()).filter(Boolean);
  const baseAgents = base?.agents?.map((item) => item.name) || [];
  const agentNames = informedAgents.length ? informedAgents : baseAgents;

  if (!base) {
    return {
      base: null,
      agentNames,
      isSimulatable: false,
      blockReason: "Sem protocolo-base com parâmetros matemáticos rastreáveis. O item será registrado para revisão, mas não poderá alimentar a simulação."
    };
  }
  if (!sameAgents(agentNames, baseAgents)) {
    return {
      base,
      agentNames,
      isSimulatable: false,
      blockReason: "Os agentes informados diferem do protocolo-base. É necessária calibração e revisão clínica antes de simular."
    };
  }
  return {
    base,
    agentNames,
    isSimulatable: true,
    blockReason: null
  };
}

export function customTreatmentRowToDefinition(row) {
  const base = baseTreatmentFor(row.base_treatment_code);
  const simulatable = Boolean(row.is_simulatable && base);
  const evidenceSource = row.evidence_title && row.evidence_url
    ? [{
      id: `custom_evidence_${row.id}`,
      title: row.evidence_title,
      publisher: "Fonte informada pelo profissional",
      sourceType: "clinician_supplied_reference",
      jurisdiction: "UNSPECIFIED",
      url: row.evidence_url
    }]
    : [];
  const baseWarnings = simulatable ? asArray(base.warnings) : [];
  const customWarning = simulatable
    ? "Protocolo personalizado: a simulação herda os parâmetros do protocolo-base. Dose, intervalo e duração registrados ainda não recalibram automaticamente o PK/PD."
    : row.simulation_block_reason;

  return {
    ...(simulatable ? base : {}),
    code: row.code,
    id: row.code,
    name: row.name,
    cancers: [row.cancer_group],
    subtypes: simulatable ? base.subtypes || [] : [],
    category: simulatable ? base.category : row.category,
    indication: row.indication,
    biomarkerLabels: asArray(row.biomarker_labels),
    requires: simulatable ? base.requires || [] : [],
    warningRequires: simulatable ? base.warningRequires || [] : [],
    excludes: simulatable ? base.excludes || [] : [],
    agents: simulatable ? base.agents || [] : [],
    responseImpact: simulatable ? base.responseImpact : 0,
    toxicityImpact: simulatable ? base.toxicityImpact : 0,
    orr: null,
    pfsMonths: null,
    osMonths: null,
    toxicityBase: simulatable ? base.toxicityBase : null,
    simulatable,
    organsRisk: asArray(row.organs_risk).length ? asArray(row.organs_risk) : simulatable ? base.organsRisk || [] : [],
    monitor: asArray(row.monitoring).length ? asArray(row.monitoring) : simulatable ? base.monitor || [] : [],
    timeToEffect: simulatable ? base.timeToEffect : "Não modelado",
    mechanism: row.mechanism,
    risk: simulatable ? base.risk : "medio",
    warnings: [...baseWarnings, customWarning].filter(Boolean),
    sourceKind: "custom",
    catalogVersion: TREATMENT_CATALOG_VERSION,
    customProtocolId: row.id,
    customScope: row.scope,
    customVersion: Number(row.version || 1),
    baseTreatmentCode: row.base_treatment_code || null,
    doseSchedule: asObject(row.dose_schedule),
    clinicalEvidenceLevel: row.evidence_level || "LEVEL_D",
    modelEvidenceLevel: simulatable ? "LEVEL_D" : "UNAVAILABLE",
    validationStatus: simulatable ? "custom_approximation_from_curated_base" : "descriptive_only_not_simulatable",
    reviewStatus: "custom_unreviewed",
    regulatoryStatus: row.regulatory_status || "not_verified",
    evidenceSources: evidenceSource,
    evidenceReference: evidenceSource[0] || null,
    offLabel: Boolean(row.off_label),
    experimental: Boolean(row.experimental),
    simulationBlockReason: simulatable ? null : row.simulation_block_reason,
    confidencePenalty: simulatable ? 18 : 100,
    notes: row.notes || null,
    createdAt: row.created_at || null,
    updatedAt: row.updated_at || null
  };
}

export async function listCustomTreatmentDefinitions(doctorId, patientId, cancerGroup) {
  const rows = await db("custom_treatment_protocols")
    .where({ doctor_id: doctorId, status: "active" })
    .whereIn("cancer_group", [cancerGroup, "todos"])
    .andWhere((builder) => builder.whereNull("patient_id").orWhere("patient_id", patientId))
    .orderBy("updated_at", "desc");
  return rows.map(customTreatmentRowToDefinition);
}

export async function createCustomTreatmentProtocol(doctorId, patientId, input) {
  const patient = await assertPatient(doctorId, patientId);
  const assessment = assessCustomTreatmentModel(input);
  const id = randomUUID();
  const scope = input.scope === "professional" ? "professional" : "patient";
  const cancerGroup = input.cancerGroup || input.cancer_group || "outro";
  const category = assessment.base?.category || input.category;
  const row = {
    id,
    code: `custom:${id}`,
    doctor_id: doctorId,
    patient_id: scope === "patient" ? patientId : null,
    scope,
    name: input.name.trim(),
    cancer_group: cancerGroup,
    category,
    indication: input.indication.trim(),
    mechanism: input.mechanism.trim(),
    line_of_therapy: input.lineOfTherapy || null,
    treatment_intent: input.treatmentIntent || null,
    agent_names: JSON.stringify(assessment.agentNames),
    dose_schedule: JSON.stringify(input.doseSchedule || {}),
    biomarker_labels: JSON.stringify(input.biomarkerLabels || []),
    monitoring: JSON.stringify(input.monitoring || []),
    organs_risk: JSON.stringify(input.organsRisk || []),
    base_treatment_code: assessment.base?.code || null,
    evidence_title: input.evidenceTitle || null,
    evidence_url: input.evidenceUrl || null,
    evidence_level: input.evidenceLevel || "LEVEL_D",
    regulatory_status: input.regulatoryStatus || "not_verified",
    off_label: Boolean(input.offLabel),
    experimental: Boolean(input.experimental),
    is_simulatable: assessment.isSimulatable,
    simulation_block_reason: assessment.blockReason,
    notes: input.notes || null,
    status: "active",
    version: 1,
    acknowledged_unvalidated_at: new Date()
  };

  const [created] = await db.transaction(async (trx) => {
    const [inserted] = await trx("custom_treatment_protocols").insert(row).returning("*");
    await trx("custom_treatment_audit_events").insert({
      protocol_id: id,
      actor_id: doctorId,
      action: "created",
      snapshot: JSON.stringify({ ...inserted, patient_name: patient.name })
    });
    return [inserted];
  });
  return customTreatmentRowToDefinition(created);
}

export async function archiveCustomTreatmentProtocol(doctorId, patientId, protocolId) {
  await assertPatient(doctorId, patientId);
  const existing = await db("custom_treatment_protocols")
    .where({ id: protocolId, doctor_id: doctorId, status: "active" })
    .andWhere((builder) => builder.whereNull("patient_id").orWhere("patient_id", patientId))
    .first();
  if (!existing) throw new ApiError(404, "CUSTOM_TREATMENT_NOT_FOUND", "Protocolo personalizado não encontrado");

  const [archived] = await db.transaction(async (trx) => {
    const [updated] = await trx("custom_treatment_protocols")
      .where({ id: protocolId, doctor_id: doctorId })
      .update({ status: "archived", version: Number(existing.version || 1) + 1, updated_at: trx.fn.now() })
      .returning("*");
    await trx("custom_treatment_audit_events").insert({
      protocol_id: protocolId,
      actor_id: doctorId,
      action: "archived",
      snapshot: JSON.stringify(updated)
    });
    return [updated];
  });
  return { id: archived.id, code: archived.code, status: archived.status };
}

async function assertPatient(doctorId, patientId) {
  const patient = await db("patients").where({ id: patientId, doctor_id: doctorId }).first();
  if (!patient) throw new ApiError(404, "PATIENT_NOT_FOUND", "Paciente não encontrado");
  return patient;
}
