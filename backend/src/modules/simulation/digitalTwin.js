import db from "../../config/db.js";
import { adaptiveZScore } from "../../engine/alerts.js";
import { calcIAMT, calcNLR, calcSIRI, normalizeMinMax } from "../../engine/biomarkers.js";
import { calcBlissIndex } from "../../engine/bliss.js";
import { hillEffect, normalizeEffect } from "../../engine/pkpd.js";
import { calcSTC } from "../../engine/toxicity.js";
import { runBiomarkerEngine } from "../science/biomarkerEngine.js";
import { computeConfidenceEngine } from "../science/confidenceEngine.js";
import { formulasForSimulation } from "../science/evidenceRegistry.js";
import { explainConfidence } from "../science/explainability.js";
import { generatePatientParameters } from "../science/parameterGenerator.js";
import { buildRegulatoryMetadata } from "../science/regulatoryMetadata.js";
import { listCustomTreatmentDefinitions } from "./customTreatmentProtocols.js";
import { buildPriorTreatmentContext } from "./priorTreatmentHistory.js";
import {
  catalogTreatmentsForProfile,
  findTreatmentsByCodes,
  inferCancerGroup,
  inferCancerSubtype,
  treatmentCatalogSummaryForProfile
} from "./treatmentLibrary.js";

const R_MEDIAN = {
  cppc: 0.078,
  triplo_negativo: 0.062,
  melanoma_braf: 0.055,
  gastrico_difuso: 0.051,
  cpnpc_adenocarcinoma: 0.038,
  cpnpc_escamoso: 0.041,
  colorretal: 0.035,
  pancreas_adenocarcinoma: 0.044,
  mama_luminal_a: 0.018,
  renal_celulas_claras: 0.022,
  prostata_gleason_6_7: 0.008,
  prostata_gleason_8_10: 0.031,
  default: 0.025
};

const BETA_BY_CANCER = {
  colorretal: 0.22,
  melanoma: 0.2,
  pulmao: 0.18,
  cppc: 0.24,
  mama: 0.12,
  gastrico: 0.17,
  pancreas: 0.19,
  renal: 0.14,
  prostata: 0.1,
  outro: 0.15
};

const SIRI_WEIGHTS_BY_CANCER = {
  pulmao: { w1: 0.3, w2: 0.25, w3: 0.25, w4: 0.2 },
  melanoma: { w1: 0.25, w2: 0.3, w3: 0.25, w4: 0.2 },
  renal: { w1: 0.28, w2: 0.22, w3: 0.3, w4: 0.2 },
  default: { w1: 0.3, w2: 0.25, w3: 0.25, w4: 0.2 }
};

export async function buildDigitalTwinForPatient(doctorId, patientId, options = {}) {
  const patient = await db("patients").where({ id: patientId, doctor_id: doctorId }).first();
  if (!patient) return null;

  const [documents, exams, snapshots, activeAlerts] = await Promise.all([
    db("patient_documents")
      .where({ patient_id: patientId, doctor_id: doctorId })
      .whereIn("processing_status", ["processed", "processing", "pending"])
      .orderBy("uploaded_at", "desc"),
    db("exams as e")
      .leftJoin("exam_types as et", "et.id", "e.exam_type_id")
      .where("e.patient_id", patientId)
      .select("e.*", "et.code as exam_type_code", "et.name as exam_type_name")
      .orderBy("e.collected_at", "desc"),
    db("biomarker_snapshots").where({ patient_id: patientId }).orderBy("calculated_at", "desc").limit(20),
    db("alerts").where({ patient_id: patientId, is_resolved: false }).orderBy("created_at", "desc")
  ]);

  const modelDocuments = documents.filter(documentContributesToPatientModel);
  const rawEvidence = buildEvidence(modelDocuments, exams);
  const biomarkerEngine = runBiomarkerEngine(rawEvidence);
  const evidence = biomarkerEngine.normalizedEvidence;
  const evidenceText = evidence.map((item) => `${item.name} ${item.valueText || item.numeric || ""}`).join(" ");
  const clinicalProfile = buildClinicalProfile(patient, evidence, evidenceText);
  const customTreatments = await listCustomTreatmentDefinitions(doctorId, patientId, clinicalProfile.cancerGroup);
  const catalogTreatments = catalogTreatmentsForProfile(clinicalProfile, customTreatments);
  const demographics = asObject(patient.demographics);
  const priorTreatmentHistory = buildPriorTreatmentContext(demographics, patient.treatment_line);
  const baseParameters = buildParameters(patient, demographics, clinicalProfile, evidence, snapshots, priorTreatmentHistory);
  const generatedParameters = generatePatientParameters({ baseParameters, profile: clinicalProfile, biomarkerEngine });
  generatedParameters.patientFeatures.prior_treatment_history = priorTreatmentHistory;
  const parameters = generatedParameters.parameters;
  const metrics = buildMetrics(clinicalProfile, evidence, snapshots, parameters);
  const selectedCodes = options.treatmentCodes || options.treatment_codes || [];
  const { selected, unavailable } = findTreatmentsByCodes(clinicalProfile, selectedCodes, customTreatments);
  const treatmentProjection = calculateTreatmentProjection(selected, parameters, clinicalProfile);
  const model = buildModelParameters(parameters, treatmentProjection);
  const confidence = applyTreatmentConfidencePenalty(
    computeConfidenceEngine({ parameters, metrics, biomarkerEngine, documents: modelDocuments, exams, model }),
    selected
  );
  const visualModel = buildVisualModel(patient, clinicalProfile, parameters, metrics, treatmentProjection);
  const scientificEvidence = {
    registry_version: "scientific-evidence-registry-v1.0.0",
    formulas: formulasForSimulation({ includePseudoprogression: true }),
    parameterProvenance: generatedParameters.parameterProvenance,
    confidenceExplanation: explainConfidence(confidence)
  };
  const regulatoryMetadata = buildRegulatoryMetadata();

  return {
    patient: {
      id: patient.id,
      name: patient.name,
      tumor_type: patient.tumor_type,
      treatment_line: patient.treatment_line,
      ecog: patient.ecog,
      sex: patient.sex,
      age: calculateAge(patient.birth_date) || numberFrom(demographics.age)
    },
    clinicalProfile,
    parameters,
    patientFeatures: generatedParameters.patientFeatures,
    parameterProvenance: generatedParameters.parameterProvenance,
    biomarkerEngine,
    metrics,
    confidence,
    pseudoprogression: null,
    scientificEvidence,
    regulatoryMetadata,
    visualModel,
    model,
    evidenceSummary: summarizeEvidence(evidence, modelDocuments, exams),
    activeAlerts: activeAlerts.map((alert) => ({
      id: alert.id,
      level: alert.level,
      trigger_type: alert.trigger_type,
      clinical_context: alert.clinical_context,
      created_at: alert.created_at
    })),
    treatmentProjection: {
      ...treatmentProjection,
      selected,
      unavailable
    },
    treatmentCatalog: {
      ...treatmentCatalogSummaryForProfile(clinicalProfile, customTreatments),
      treatments: catalogTreatments.map((item) => item.ui)
    },
    generated_at: new Date().toISOString()
  };
}

export async function listAvailableSimulationTreatments(doctorId, patientId) {
  const twin = await buildDigitalTwinForPatient(doctorId, patientId);
  if (!twin) return null;
  return {
    clinicalProfile: twin.clinicalProfile,
    confidence: twin.confidence,
    catalog: {
      version: twin.treatmentCatalog.version,
      total: twin.treatmentCatalog.total,
      curated: twin.treatmentCatalog.curated,
      custom: twin.treatmentCatalog.custom,
      eligible: twin.treatmentCatalog.eligible,
      blocked: twin.treatmentCatalog.blocked,
      statement: twin.treatmentCatalog.statement
    },
    treatments: twin.treatmentCatalog.treatments
  };
}

function applyTreatmentConfidencePenalty(confidence, selectedTreatments) {
  const custom = selectedTreatments.filter((item) => item.sourceKind === "custom");
  if (!custom.length) return confidence;
  const penalty = Math.min(30, Math.max(...custom.map((item) => Number(item.confidencePenalty || 18))));
  const zoneFromScore = (score) => score >= 80 ? "verde" : score >= 60 ? "amarelo" : score >= 40 ? "laranja" : "vermelho";
  const overallScore = Math.max(0, Number(confidence.OverallConfidence?.score ?? confidence.score) - penalty);
  const mathematicalScore = Math.max(0, Number(confidence.MathematicalConfidence?.score || 0) - penalty);
  return {
    ...confidence,
    score: overallScore,
    zone: zoneFromScore(overallScore),
    MathematicalConfidence: {
      ...confidence.MathematicalConfidence,
      score: mathematicalScore,
      zone: zoneFromScore(mathematicalScore),
      explanation: `${confidence.MathematicalConfidence?.explanation || ""} Penalidade de ${penalty} pontos por protocolo personalizado com aproximação matemática.`.trim()
    },
    OverallConfidence: {
      ...confidence.OverallConfidence,
      score: overallScore,
      zone: zoneFromScore(overallScore),
      explanation: `${confidence.OverallConfidence?.explanation || ""} Protocolo personalizado reduz a confiança porque reutiliza parâmetros de uma base curada.`.trim()
    },
    treatmentLimitations: custom.map((item) => ({
      code: item.code,
      name: item.name,
      baseTreatmentCode: item.baseTreatmentCode,
      statement: "Dose, calendário e contexto personalizados ainda não possuem calibração PK/PD própria."
    })),
    version: "clinical-confidence-v1.1.0-custom-treatment"
  };
}

export function buildSimulationPayloadForAi(twin, simulationRow = null) {
  const envelope = asArray(simulationRow?.trajectory_data);
  const baselineEnvelope = asArray(simulationRow?.baseline_trajectory_data);
  const first = envelope[0] || null;
  const last = envelope[envelope.length - 1] || null;
  const p30 = trajectoryPointAt(envelope, 30);
  const p60 = trajectoryPointAt(envelope, 60);
  const p90 = trajectoryPointAt(envelope, 90);
  const baselineP90 = trajectoryPointAt(baselineEnvelope, 90);
  const pseudoprogression = simulationRow?.pseudoprogression || twin.pseudoprogression || null;
  return {
    perfil: {
      tipo_cancer: twin.clinicalProfile.cancerGroup,
      subtipo: twin.clinicalProfile.subtype,
      estagio: twin.patient.stage || null,
      ecog: twin.patient.ecog,
      linha_tratamento: twin.patient.treatment_line || null
    },
    parameters: twin.parameters,
    metrics: twin.metrics,
    confidence: twin.confidence,
    biomarkerEngine: twin.biomarkerEngine,
    scientificEvidence: twin.scientificEvidence,
    regulatoryMetadata: twin.regulatoryMetadata,
    treatmentProjection: {
      selected: twin.treatmentProjection.selected.map((item) => ({
        code: item.code,
        name: item.name,
        mechanism: item.mechanism,
        classe: item.category,
        ORR_literatura: item.orr ?? null,
        PFS_mediano_literatura: item.pfsMonths ?? null,
        OS_mediano_literatura: item.osMonths ?? null,
        risco_toxicidade_base: item.toxicityBase ?? null,
        origem_catalogo: item.sourceKind || "curated",
        status_validacao: item.validationStatus || null,
        nivel_evidencia_modelo: item.modelEvidenceLevel || null,
        protocolo_base: item.baseTreatmentCode || null,
        off_label: Boolean(item.offLabel),
        experimental: Boolean(item.experimental)
      })),
      bliss: twin.treatmentProjection.bliss,
      stc: twin.treatmentProjection.stc,
      parameter_effects: twin.treatmentProjection.parameterEffects
    },
    trajectory: {
      horizon_days: simulationRow?.horizon_days || null,
      start_volume_p50: first?.c_p50 ?? null,
      volume_30d_p50: p30?.c_p50 ?? null,
      volume_60d_p50: p60?.c_p50 ?? null,
      volume_90d_p50: p90?.c_p50 ?? null,
      viable_tumor_90d_p50: p90?.tumor_p50 ?? null,
      inflammatory_90d_p50: p90?.inflam_p50 ?? null,
      observed_90d_p50: p90?.observed_p50 ?? p90?.c_p50 ?? null,
      baseline_volume_90d_p50: baselineP90?.c_p50 ?? null,
      final_volume_p50: last?.c_p50 ?? null,
      final_volume_p10: last?.c_p10 ?? null,
      final_volume_p90: last?.c_p90 ?? null
    },
    pseudoprogression,
    activeAlerts: twin.activeAlerts
  };
}

function trajectoryPointAt(points, days) {
  if (!points.length) return null;
  return points.reduce((closest, point) => (
    Math.abs(Number(point.t) - days) < Math.abs(Number(closest.t) - days) ? point : closest
  ), points[0]);
}

function buildEvidence(documents, exams) {
  const rows = [];
  for (const document of documents) {
    const structuredData = asObject(document.structured_data);
    const clinicalReview = asObject(structuredData.clinical_review || structuredData.revisao_clinica);
    const traceability = asObject(document.value_traceability);
    const reviewed = document.review_status === "confirmed" || clinicalReview.confirmed === true || traceability.confirmed === true;
    if (!reviewed) continue;
    const date = documentClinicalDate(document, structuredData);
    const source = {
      type: "document",
      id: document.id,
      file_name: document.file_name,
      document_type: document.document_type,
      reviewed_status: "confirmed"
    };
    for (const biomarker of asArray(document.extracted_biomarkers)) {
      addEvidence(rows, {
        name: biomarker.nome || biomarker.name || biomarker.biomarker || biomarker.marcador || biomarker.label,
        value: biomarker.valor ?? biomarker.value ?? biomarker.resultado ?? biomarker.result,
        unit: biomarker.unidade || biomarker.unit || biomarker.units,
        status: biomarker.status || biomarker.interpretacao || biomarker.result_status,
        date: biomarker.data || biomarker.date || date,
        source,
        page: biomarker.source_page || biomarker.page,
        source_excerpt: biomarker.source_excerpt || biomarker.trecho_original,
        reviewed_status: "confirmed"
      });
    }
    flattenStructured(document.structured_data)
      .filter(isStructuredEvidenceCandidate)
      .forEach((item) => addEvidence(rows, { ...item, date, source, reviewed_status: "confirmed" }));
    extractTextEvidence(document.extracted_text || document.clinical_summary || "", date, source, "confirmed").forEach((item) => rows.push(item));
  }

  for (const exam of exams) {
    const values = asObject(exam.values);
    const date = exam.collected_at || exam.created_at;
    const source = { type: "exam", id: exam.id, exam_type_code: exam.exam_type_code, exam_type_name: exam.exam_type_name };
    Object.entries(values).forEach(([name, value]) => addEvidence(rows, { name, value, date, source }));
  }

  return rows.filter((item) => item.name);
}

function documentContributesToPatientModel(document) {
  const structuredData = asObject(document.structured_data);
  return structuredData.contributes_to_patient_model !== false
    && structuredData.contributes_to_patient_model !== "false";
}

function addEvidence(rows, input) {
  const name = String(input.name || "").trim();
  if (!name) return;
  const valueText = valueToText(input.value);
  const numeric = numberFrom(input.value);
  rows.push({
    name,
    key: canonicalKey(name),
    value: input.value,
    valueText,
    numeric,
    unit: input.unit || "",
    status: input.status || statusFromText(`${name} ${valueText}`),
    date: input.date || null,
    source: input.source,
    page: input.page ?? null,
    line: input.line ?? null,
    source_excerpt: input.source_excerpt || null,
    reviewed_status: input.reviewed_status || input.source?.reviewed_status || "not_reviewed"
  });
}

function documentClinicalDate(document, structuredData = asObject(document.structured_data)) {
  return structuredData.data_coleta
    || structuredData.dataColeta
    || structuredData.data_exame
    || structuredData.dataExame
    || structuredData.data_resultado
    || structuredData.dataResultado
    || structuredData.exam_date
    || document.processed_at
    || document.uploaded_at
    || document.created_at;
}

const STRUCTURED_EVIDENCE_KEYS = new Set([
  "ki67",
  "pd_l1",
  "lymphocytes",
  "neutrophils",
  "leukocytes",
  "platelets",
  "monocytes",
  "creatinine",
  "albumin",
  "alt",
  "ast",
  "bilirubin",
  "ldh",
  "ctdna",
  "egfr",
  "alk",
  "ros1",
  "kras",
  "nras",
  "kras_g12c",
  "braf",
  "braf_v600",
  "met",
  "ret",
  "ntrk",
  "her2",
  "msi",
  "brca",
  "palb2",
  "tmb",
  "psma",
  "er_pr",
  "tumor_dimensions",
  "tumor_volume"
]);

function isStructuredEvidenceCandidate(item) {
  const rawName = String(item?.name || "");
  if (!rawName) return false;
  const name = normalizeText(rawName);
  if (
    name.includes("clinical_review")
    || name.includes("revisao_clinica")
    || name.includes("risco_clinico")
    || name.includes("laudo_estruturado")
    || name.includes("pipeline")
    || name.includes("resumo_ia")
    || name.includes("sinais_validacao")
    || name.includes("catalogo_exames")
    || name.includes("metadados")
  ) {
    return false;
  }
  const key = canonicalKey(rawName);
  if (STRUCTURED_EVIDENCE_KEYS.has(key)) return true;
  if (Number.isFinite(numberFrom(item.value)) && STRUCTURED_EVIDENCE_KEYS.has(canonicalKey(String(item.value || "")))) return true;
  return false;
}

function flattenStructured(value, prefix = "") {
  const output = [];
  const data = asObject(value);
  for (const [key, raw] of Object.entries(data)) {
    const name = prefix ? `${prefix}.${key}` : key;
    if (raw == null) continue;
    if (Array.isArray(raw)) {
      raw.forEach((item, index) => {
        if (typeof item === "object" && item !== null) output.push(...flattenStructured(item, `${name}.${index}`));
        else output.push({ name, value: item });
      });
    } else if (typeof raw === "object") {
      output.push(...flattenStructured(raw, name));
    } else {
      output.push({ name, value: raw });
    }
  }
  return output;
}

function extractTextEvidence(text, date, source, reviewedStatus = "not_reviewed") {
  const output = [];
  const raw = String(text || "");
  if (!raw.trim()) return output;

  const patterns = [
    { name: "Ki-67", regex: /ki[-\s]?67[^0-9]{0,20}(\d+(?:[,.]\d+)?)\s*%/gi, unit: "%" },
    { name: "PD-L1", regex: /pd[-\s]?l1[^0-9]{0,20}(\d+(?:[,.]\d+)?)\s*%/gi, unit: "%" },
    { name: "LDH", regex: /\bldh[^0-9]{0,20}(\d+(?:[,.]\d+)?)/gi, unit: "U/L" },
    { name: "Linfocitos", regex: /linf[oó]citos?[^0-9]{0,20}(\d+(?:[,.]\d+)?)/gi, unit: "celulas/uL" },
    { name: "Neutrofilos", regex: /neutr[oó]filos?[^0-9]{0,20}(\d+(?:[,.]\d+)?)/gi, unit: "celulas/uL" },
    { name: "Creatinina", regex: /creatinina[^0-9]{0,20}(\d+(?:[,.]\d+)?)/gi, unit: "mg/dL" },
    { name: "Albumina", regex: /albumina[^0-9]{0,20}(\d+(?:[,.]\d+)?)/gi, unit: "g/dL" },
    { name: "ALT", regex: /\b(?:alt|tgp)[^0-9]{0,20}(\d+(?:[,.]\d+)?)/gi, unit: "U/L" },
    { name: "AST", regex: /\b(?:ast|tgo)[^0-9]{0,20}(\d+(?:[,.]\d+)?)/gi, unit: "U/L" },
    { name: "Bilirrubina", regex: /bilirrubina[^0-9]{0,20}(\d+(?:[,.]\d+)?)/gi, unit: "mg/dL" }
  ];

  for (const pattern of patterns) {
    for (const match of raw.matchAll(pattern.regex)) {
      addEvidence(output, { name: pattern.name, value: match[1], unit: pattern.unit, date, source, reviewed_status: reviewedStatus });
    }
  }

  const dimensionRegex = /(\d+(?:[,.]\d+)?)\s*[xX]\s*(\d+(?:[,.]\d+)?)(?:\s*[xX]\s*(\d+(?:[,.]\d+)?))?\s*(cm|mm)?/gi;
  for (const match of raw.matchAll(dimensionRegex)) {
    const d1 = numberFrom(match[1]);
    const d2 = numberFrom(match[2]);
    const d3 = numberFrom(match[3]);
    const unit = match[4] || "";
    if (d1 && d2) {
      output.push({
        name: "Dimensoes tumorais",
        key: "tumor_dimensions",
        value: { d1, d2, d3, unit },
        valueText: `${d1} x ${d2}${d3 ? ` x ${d3}` : ""} ${unit}`.trim(),
        numeric: null,
        unit,
        status: "identified",
        date,
        source,
        reviewed_status: reviewedStatus
      });
    }
  }

  return output;
}

function buildClinicalProfile(patient, evidence, evidenceText) {
  const cancerGroup = inferCancerGroup(patient);
  const subtype = inferCancerSubtype(patient, evidenceText);
  const markers = {};
  const aliases = {
    ki67: ["ki67", "ki_67"],
    pd_l1: ["pd_l1", "pdl1"],
    egfr: ["egfr"],
    alk: ["alk"],
    ros1: ["ros1"],
    kras: ["kras"],
    nras: ["nras"],
    kras_g12c: ["kras_g12c"],
    braf: ["braf"],
    braf_v600: ["braf_v600"],
    met: ["met"],
    ret: ["ret"],
    ntrk: ["ntrk"],
    her2: ["her2"],
    msi: ["msi", "dmmr"],
    brca: ["brca"],
    palb2: ["palb2"],
    tmb: ["tmb", "tumor_mutational_burden", "carga_mutacional"],
    psma: ["psma"],
    er_pr: ["er_pr"],
    bilirubin: ["bilirubin", "bilirrubina"]
  };

  for (const [markerName, keys] of Object.entries(aliases)) {
    markers[markerName] = markerFromEvidence(evidence, keys, markerName);
  }

  markers.ras = inferRasMarker(markers);

  return {
    cancerGroup,
    subtype,
    label: profileLabel(cancerGroup, subtype),
    markers
  };
}

function markerFromEvidence(evidence, keys, markerName) {
  let rows = evidence
    .filter((item) => keys.includes(item.key) || keys.some((key) => item.key.includes(key)))
    .sort((a, b) => dateMs(b.date) - dateMs(a.date));

  if (!rows.length && markerName === "kras_g12c") {
    rows = evidence
      .filter((item) => item.key === "kras" && /g12c/i.test(`${item.name} ${item.valueText}`))
      .sort((a, b) => dateMs(b.date) - dateMs(a.date));
  }

  if (!rows.length && markerName === "braf_v600") {
    rows = evidence
      .filter((item) => item.key === "braf" && /v600/i.test(`${item.name} ${item.valueText}`))
      .sort((a, b) => dateMs(b.date) - dateMs(a.date));
  }

  if (!rows.length) return { available: false, status: "unknown", numeric: null, source: null };
  const latest = rows[0];
  const rawStatus = normalizeText(latest.status);
  const statusText = rawStatus && !["normal", "identificado", "identified"].includes(rawStatus)
    ? `${latest.status} ${latest.name} ${latest.valueText}`
    : `${latest.name} ${latest.valueText}`;
  let status = classifyMolecularMarkerStatus(markerName, statusText, latest.numeric);
  if (markerName === "kras_g12c" && /g12c/i.test(`${latest.name} ${latest.valueText}`)) status = status === "negative" ? "negative" : "positive";
  if (markerName === "braf_v600" && /v600/i.test(`${latest.name} ${latest.valueText}`)) status = status === "negative" ? "negative" : "positive";
  if (markerName === "msi" && /msi[-\s]?h|dmmr/i.test(`${latest.name} ${latest.valueText}`)) status = "positive";

  return {
    available: true,
    status,
    numeric: latest.numeric,
    valueText: latest.valueText,
    unit: latest.unit,
    source: latest.source,
    date: latest.date
  };
}

function inferRasMarker(markers) {
  const kras = markers.kras;
  const nras = markers.nras;
  if (kras?.status === "positive" || kras?.status === "mutated" || nras?.status === "positive" || nras?.status === "mutated") {
    return { available: true, status: "mutated", source: kras?.source || nras?.source || null };
  }
  if (kras?.available && nras?.available && ["negative", "wild_type"].includes(kras.status) && ["negative", "wild_type"].includes(nras.status)) {
    return { available: true, status: "wild_type", source: kras.source || nras.source || null };
  }
  if (kras?.available && ["negative", "wild_type"].includes(kras.status)) {
    return { available: true, status: "wild_type", source: kras.source || null };
  }
  return { available: false, status: "unknown", numeric: null, source: null };
}

function buildParameters(patient, demographics, profile, evidence, snapshots, priorTreatmentHistory) {
  const volumes = tumorVolumes(evidence);
  const ki67 = latestNumber(evidence, ["ki67", "ki_67"]);
  const rKi67 = rFromKi67(ki67?.value);
  const rReal = rFromImageVolumes(volumes);
  const rFallback = rFallbackByProfile(profile);
  const r = chooseGrowthRate(rKi67, rReal, rFallback);
  const volume = chooseVolume(volumes);
  const lymphocytes = latestNumber(evidence, ["lymphocytes", "linfocitos", "linfocito"]);
  const neutrophils = latestNumber(evidence, ["neutrophils", "neutrofilos", "neutrofilo"]);
  const leukocytes = latestNumber(evidence, ["leukocytes", "leucocitos", "leucocito"]);
  const platelets = latestNumber(evidence, ["platelets", "plaquetas"]);
  const monocytes = latestNumber(evidence, ["monocytes", "monocitos"]);
  const creatinine = latestNumber(evidence, ["creatinine", "creatinina"]);
  const albumin = latestNumber(evidence, ["albumin", "albumina"]);
  const alt = latestNumber(evidence, ["alt", "tgp"]);
  const ast = latestNumber(evidence, ["ast", "tgo"]);
  const bilirubin = latestNumber(evidence, ["bilirubin", "bilirrubina"]);
  const ctDna = latestNumber(evidence, ["ctdna"]);
  const ctDnaValues = latestNumbers(evidence, ["ctdna"]).slice(0, 2);
  const ldhValues = latestNumbers(evidence, ["ldh"]).slice(0, 5);
  const ldhRef = latestNumber(evidence, ["ldh_ref", "ldh_referencia"])?.value || 250;
  const ecog = Number(patient.ecog || demographics.ecog || 0);
  const sex = String(patient.sex || demographics.sex || "").toUpperCase();
  const age = calculateAge(patient.birth_date) || numberFrom(demographics.age);
  const weight = numberFrom(demographics.weight_kg || demographics.peso_kg || demographics.weight || demographics.peso);
  const height = numberFrom(demographics.height_cm || demographics.altura_cm || demographics.height || demographics.altura);
  const bsa = weight && height ? 0.007184 * weight ** 0.425 * height ** 0.725 : null;
  const crcl = age && weight && creatinine?.value
    ? ((140 - age) * weight / (72 * creatinine.value)) * (sex.startsWith("F") ? 0.85 : 1)
    : null;
  const nlr = neutrophils?.value && lymphocytes?.value ? calcNLR(neutrophils.value, lymphocytes.value) : null;
  const delta = immuneKillEfficiency(profile, nlr, patient);
  const alpha = immuneSuppression(profile, ki67?.value, priorTreatmentHistory);
  const eta = marrowReserve(leukocytes?.value, neutrophils?.value);
  const mu = immuneNaturalDeath(ecog);
  const ldhBaseline = ldhValues.length ? average(ldhValues.map((item) => item.value)) : null;
  const ldhRate = ldhValues.length >= 2 ? rateBetween(ldhValues[1], ldhValues[0]) : 0;
  const beta = betaForProfile(profile);
  const iamt = ldhValues[0]?.value && ldhRef ? calcIAMT(ldhValues[0].value, ldhRef, ldhRate, beta) : null;
  const siri = buildSiri(profile, nlr, lymphocytes?.value, profile.markers.pd_l1?.numeric, ctDna?.value);
  const inflammationSeed = estimateInflammationSeed(profile, patient, nlr, profile.markers.pd_l1?.numeric);
  const betaInflammation = estimateInflammationBeta(profile, patient, profile.markers.pd_l1?.numeric, siri?.value);
  const gammaInflammation = estimateInflammationGamma(patient, nlr);
  const ctDnaDelta = ctDnaValues.length >= 2 && ctDnaValues[1].value
    ? ((ctDnaValues[0].value - ctDnaValues[1].value) / ctDnaValues[1].value) * 100
    : null;

  return {
    r: parameter("r", r.value, "por dia", r.source, r.estimated, r.note),
    K: parameter("K", carryingCapacity(profile), "cm3", "fisiologico_populacional", true),
    V0: parameter("V(t0)", volume.value, "cm3", volume.source, volume.estimated, volume.note),
    E0: parameter("E(t0)", lymphocytes?.value ?? null, "celulas/uL", lymphocytes?.source || null, !lymphocytes, "Contagem absoluta de linfocitos."),
    delta: parameter("delta", delta.value, "por dia", delta.source, delta.estimated, delta.note),
    alpha: parameter("alpha", alpha.value, "por dia", alpha.source, alpha.estimated, alpha.note),
    sigma: parameter("sigma", 0.08, "por dia", "valor-base", true),
    eta: parameter("eta", eta.value, "por dia", eta.source, eta.estimated, eta.note),
    mu: parameter("mu", mu.value, "por dia", mu.source, mu.estimated, mu.note),
    rho: parameter("rho", 0.08, "adimensional", "valor-base interno do modelo imune", true),
    LDH_baseline: parameter("LDH_baseline", ldhBaseline, "U/L", ldhValues.length > 1 ? "media_ultimos_5_ldh" : ldhValues[0]?.source || null, !ldhValues.length),
    beta: parameter("beta", beta, "adimensional", "tipo_tumoral", true),
    BSA: parameter("BSA", bsa, "m2", "cadastro_peso_altura", !bsa),
    CrCl: parameter("CrCl", crcl, "mL/min", "Cockcroft-Gault", !crcl, crcl && crcl < 60 ? "Ajuste de dose renal deve ser revisado para agentes nefrotoxicos." : ""),
    albumin: parameter("Albumina", albumin?.value ?? null, "g/dL", albumin?.source || null, !albumin, albumin?.value && albumin.value < 3 ? "Albumina baixa aumenta fracao livre e risco de toxicidade." : ""),
    ALT: parameter("ALT/TGP", alt?.value ?? null, "U/L", alt?.source || null, !alt),
    AST: parameter("AST/TGO", ast?.value ?? null, "U/L", ast?.source || null, !ast),
    bilirubin: parameter("Bilirrubina", bilirubin?.value ?? null, "mg/dL", bilirubin?.source || null, !bilirubin),
    NLR: parameter("NLR", nlr, "razao", "hemograma", nlr == null),
    SIRI: parameter("SIRI", siri?.value ?? null, "indice", siri?.source || "hemograma/pd_l1/ctdna", !siri?.complete, siri?.note),
    IAMT: parameter("IAMT", iamt, "indice", "LDH seriado", iamt == null),
    ctDNA: parameter("ctDNA", ctDna?.value ?? null, "unidade relativa", ctDna?.source || null, !ctDna, "Proxy de massa tumoral viavel quando seriado."),
    ctDNA_delta: parameter("Delta ctDNA", ctDnaDelta, "%", "ctDNA seriado", ctDnaDelta == null),
    M0: parameter("M(t0)", volume.value * inflammationSeed, "cm3", "inferencia_imuno_radiologica", true, "Massa inflamatoria estimada: linfocitos infiltrantes, edema e inflamacao local."),
    betaInflammation: parameter("betaInflammation", betaInflammation, "por dia", "modalidade_imune/PD-L1/SIRI", true, "Intensidade de infiltracao imune local."),
    gammaInflammation: parameter("gammaInflammation", gammaInflammation, "por dia", "ECOG/NLR", true, "Velocidade de resolucao do edema e infiltrado inflamatorio."),
    platelets: parameter("Plaquetas", platelets?.value ?? null, "celulas/uL", platelets?.source || null, !platelets),
    monocytes: parameter("Monocitos", monocytes?.value ?? null, "celulas/uL", monocytes?.source || null, !monocytes),
    snapshots: snapshots.map((snapshot) => ({
      id: snapshot.id,
      calculated_at: snapshot.calculated_at,
      nlr: numberFrom(snapshot.nlr),
      delta_nlr: numberFrom(snapshot.delta_nlr),
      iamt: numberFrom(snapshot.iamt),
      siri: numberFrom(snapshot.siri),
      p_failure_72h: numberFrom(snapshot.p_failure_72h),
      overall_alert_level: snapshot.overall_alert_level,
      z_scores: asObject(snapshot.z_scores)
    }))
  };
}

function buildMetrics(profile, evidence, snapshots, parameters) {
  const latestSnapshot = snapshots[0];
  const previousSnapshot = snapshots[1];
  const nlr = numberFrom(latestSnapshot?.nlr) ?? parameters.NLR.value;
  const deltaNlr = numberFrom(latestSnapshot?.delta_nlr) ?? (previousSnapshot?.nlr && nlr ? ((nlr - Number(previousSnapshot.nlr)) / Number(previousSnapshot.nlr)) * 100 : null);
  const iamt = numberFrom(latestSnapshot?.iamt) ?? parameters.IAMT.value;
  const siri = numberFrom(latestSnapshot?.siri) ?? parameters.SIRI.value;
  const pFailure = snapshots.length >= 3 ? numberFrom(latestSnapshot?.p_failure_72h) : null;
  const zScores = buildZScores(snapshots, { nlr, iamt, siri });

  return {
    nlr: metric("NLR atual", nlr, nlrTrend(deltaNlr), riskZone(nlr, 3, 5), "hemograma"),
    deltaNlr: metric("Delta NLR", deltaNlr, nlrTrend(deltaNlr), riskZone(Math.abs(deltaNlr ?? 0), 15, 35), "baseline individual"),
    siri: metric("SIRI", siri, "completude " + (parameters.SIRI.estimated ? "parcial" : "adequada"), siri == null ? "estimado" : "calculado", "hemograma/PD-L1/ctDNA"),
    iamt: metric("IAMT", iamt, "metabolico", riskZone(iamt, 1.2, 1.8), "LDH"),
    zScores,
    dominantZScore: dominantZ(zScores),
    pFailure72h: metric("P_Falencia 72h", pFailure, snapshots.length >= 3 ? "calculado" : "indisponivel", pFailure == null ? "insuficiente" : riskZone(pFailure, 0.2, 0.35), "Monte Carlo seriado"),
    calibrationStage: calibrationStage(snapshots.length),
    confluenceScore: numberFrom(latestSnapshot?.confluence_score) ?? 0,
    currentAlertLevel: numberFrom(latestSnapshot?.overall_alert_level) ?? 0
  };
}

function buildModelParameters(parameters, projection) {
  const V0 = Number(parameters.V0.value || 100);
  const M0 = clampNumber(Number(parameters.M0?.value || V0 * 0.06), 0, V0 * 0.45);
  const T0 = Math.max(0.1, V0 - M0);
  const lymphocytes = Number(parameters.E0.value || 1500);
  const immuneState = Math.max(5, lymphocytes / 20);
  const r = Math.max(0.001, Number(parameters.r.value || 0.025) * (1 - (projection.parameterEffects.rReduction || 0)));
  const deltaClinical = Number(parameters.delta.value || 0.05) * (1 + (projection.parameterEffects.deltaBoost || 0));
  const alphaClinical = Math.max(0.001, Number(parameters.alpha.value || 0.03) * (1 - (projection.parameterEffects.alphaReduction || 0)));
  const betaInflammation = Math.max(
    0.001,
    Number(parameters.betaInflammation?.value || 0.015) * (1 + (projection.parameterEffects.betaInflammationBoost || 0))
  );
  const gammaInflammation = Math.max(
    0.01,
    Number(parameters.gammaInflammation?.value || 0.08) * (1 - (projection.parameterEffects.gammaInflammationReduction || 0))
  );
  return {
    modelVersion: "tumor_immune_pseudo_progression_v1",
    stateVariables: ["T_viable_tumor", "M_inflammatory_mass", "I_immune_activity"],
    observedEquation: "V(t)=T(t)+M(t)",
    initialState: [T0, M0, immuneState],
    clinical: {
      r,
      K: Number(parameters.K.value || 1000),
      delta: deltaClinical,
      sigma: Number(parameters.sigma.value || 0.08),
      rho: Number(parameters.rho.value || 0.08),
      eta: Number(parameters.eta.value || 0.08),
      mu: Number(parameters.mu.value || 0.02),
      alpha: alphaClinical,
      betaInflammation,
      gammaInflammation,
      initialObservedVolume: V0,
      initialViableTumor: T0,
      initialInflammatoryMass: M0
    },
    ode: {
      model_type: "pseudo_progression_v1",
      r,
      K: Number(parameters.K.value || 1000),
      delta: Math.max(0.0001, deltaClinical / 100),
      sigma: Math.max(0.4, Number(parameters.sigma.value || 0.08) * 20),
      rho: Number(parameters.rho.value || 0.08),
      eta: Math.max(10, immuneState),
      mu: Number(parameters.mu.value || 0.02),
      alpha: Math.max(0.00005, alphaClinical / 100),
      betaInflammation,
      gammaInflammation,
      inflammationEta: Math.max(10, T0 * 0.5),
      inflammationImmuneFeedback: 0.012
    }
  };
}

export function calculateTreatmentProjection(selectedTreatments, parameters, profile) {
  if (!selectedTreatments.length) {
    return {
      selected: [],
      concentrationCurves: [],
      agentEffects: [],
      bliss: null,
      stc: 0,
      parameterEffects: { rReduction: 0, deltaBoost: 0, alphaReduction: 0, betaInflammationBoost: 0, gammaInflammationReduction: 0 },
      warnings: []
    };
  }

  const bsa = Number(parameters.BSA.value || 1.73);
  const crcl = Number(parameters.CrCl.value || 90);
  const albumin = Number(parameters.albumin?.value || 4);
  const alt = Number(parameters.ALT?.value || 0);
  const ast = Number(parameters.AST?.value || 0);
  const bilirubin = Number(profile.markers.bilirubin?.numeric || 0);
  const agents = selectedTreatments.flatMap((treatment) => treatment.agents.map((item) => ({ ...item, treatment: treatment.name, treatmentCode: treatment.code, category: treatment.category })));
  const curves = agents.map((item) => concentrationCurve(item, bsa, crcl, bilirubin));
  const effects = curves.map((curve) => normalizeEffect(hillEffect(curve.cmax, {
    Emax: Number(curve.agent.emax || 0.65),
    EC50: Number(curve.agent.ec50 || 3),
    n: Number(curve.agent.hill_n || 1.1)
  }), Number(curve.agent.emax || 0.65)));
  const antitumorEffects = effects.filter((_, index) => ["chemotherapy", "targeted", "immunotherapy", "hormone"].includes(agents[index]?.category));
  const combinedEffect = antitumorEffects.length ? 1 - antitumorEffects.reduce((product, effect) => product * (1 - effect), 1) : 0;
  const bliss = antitumorEffects.length >= 2
    ? calcBlissIndex(antitumorEffects[0], antitumorEffects[1], Math.min(1, combinedEffect))
    : null;
  const stc = effects.length
    ? calcSTC(agents.map((item, index) => ({ id: item.name, toxicity: Number(item.toxicity || 0), weight: effects[index] || 0 })))
    : 0;
  const toxicityAdjustments = patientToxicityAdjustments({ agents, crcl, albumin, alt, ast, bilirubin, bliss, treatmentCount: selectedTreatments.length });
  const adjustedStc = Math.min(0.99, stc + toxicityAdjustments.reduce((sum, item) => sum + item.value, 0));
  const chemoTargetEffect = selectedTreatments
    .filter((item) => item.category === "chemotherapy" || item.category === "targeted")
    .reduce((sum, item) => sum + (item.responseImpact || 0), 0) / 100;
  const immunoEffect = selectedTreatments
    .filter((item) => item.category === "immunotherapy")
    .reduce((sum, item) => sum + (item.responseImpact || 0), 0) / 100;
  const targetEffect = selectedTreatments
    .filter((item) => item.category === "targeted")
    .reduce((sum, item) => sum + (item.responseImpact || 0), 0) / 100;
  const warnings = [
    ...selectedTreatments.flatMap((item) => item.warnings || []),
    crcl < 60 ? "CrCl < 60 mL/min: revisar ajuste de dose para agentes de clearance renal." : "",
    bilirubin > 1.5 ? "Bilirrubina acima do limite preferencial: revisar agentes hepatotoxicos." : ""
  ].filter(Boolean);

  return {
    selected: selectedTreatments,
    concentrationCurves: curves,
    agentEffects: agents.map((item, index) => ({
      agent: item.name,
      treatment: item.treatment,
      effect: Number((effects[index] || 0).toFixed(4)),
      toxicity: Number(item.toxicity || 0)
    })),
    bliss: bliss ? {
      expected: Number(bliss.expected.toFixed(4)),
      index: Number(bliss.index.toFixed(4)),
      classification: bliss.classification
    } : null,
    stc: Number(adjustedStc.toFixed(4)),
    baselineStc: Number(stc.toFixed(4)),
    toxicityAdjustments,
    parameterEffects: {
      rReduction: Math.min(0.75, chemoTargetEffect * 0.7 + combinedEffect * 0.18),
      deltaBoost: Math.min(0.85, immunoEffect * 0.9),
      alphaReduction: Math.min(0.45, targetEffect * 0.35),
      betaInflammationBoost: Math.min(1.6, immunoEffect * 1.35),
      gammaInflammationReduction: Math.min(0.4, immunoEffect * 0.25)
    },
    warnings
  };
}

function patientToxicityAdjustments({ agents, crcl, albumin, alt, ast, bilirubin, bliss, treatmentCount }) {
  const adjustments = [];
  const hasRenalClearance = agents.some((agentDef) => agentDef.clearance_type === "renal");
  const hasHepaticClearance = agents.some((agentDef) => agentDef.clearance_type === "hepatic");
  if (hasRenalClearance && crcl < 60) {
    adjustments.push({ factor: "CrCl < 60 mL/min com agente renal", value: 0.15, organ: "Rim" });
  }
  if (albumin < 3) {
    adjustments.push({ factor: "Albumina < 3,0 g/dL", value: 0.1, organ: "Sistemico" });
  }
  if (hasHepaticClearance && (bilirubin > 1.5 || alt > 120 || ast > 120)) {
    adjustments.push({ factor: "Função hepática basal alterada com agente hepatico", value: 0.12, organ: "Figado" });
  }
  if (treatmentCount >= 2 || agents.length >= 2) {
    adjustments.push({ factor: "Protocolo com dois ou mais agentes", value: 0.12, organ: "Medula" });
  }
  if (bliss?.index > 1.2) {
    adjustments.push({ factor: "Indice de Bliss com sinergia elevada", value: 0.08, organ: "Sistemico" });
  }
  return adjustments;
}

function concentrationCurve(agentDef, bsa, crcl, bilirubin) {
  const kel = 0.693 / Math.max(0.1, Number(agentDef.half_life_hours || 12));
  const doseFactor = doseFactorForAgent(agentDef, bsa, crcl, bilirubin);
  const cmax = Number(agentDef.cmax_reference || 10) * doseFactor;
  const points = Array.from({ length: 13 }, (_, index) => {
    const hours = index * 12;
    return { hours, concentration: Number((cmax * Math.exp(-kel * hours)).toFixed(4)) };
  });
  return {
    agent: agentDef,
    cmax: Number(cmax.toFixed(4)),
    kel: Number(kel.toFixed(6)),
    doseFactor: Number(doseFactor.toFixed(4)),
    points
  };
}

function doseFactorForAgent(agentDef, bsa, crcl, bilirubin) {
  let factor = 1;
  if (String(agentDef.dose_formula || "").toLowerCase().includes("bsa")) factor *= bsa / 1.73;
  if (String(agentDef.dose_formula || "").toLowerCase().includes("crcl") || agentDef.clearance_type === "renal") {
    factor *= Math.max(0.45, Math.min(1.15, crcl / 90));
  }
  if (agentDef.clearance_type === "hepatic" && bilirubin > 1.5) factor *= 0.75;
  return Math.max(0.25, factor);
}

function buildConfidence(parameters, metrics, documents, exams) {
  const parameterEntries = Object.entries(parameters).filter(([, value]) => value && typeof value === "object" && "estimated" in value);
  const individualized = parameterEntries.filter(([, value]) => !value.estimated && value.value != null);
  const estimated = parameterEntries.filter(([, value]) => value.estimated || value.value == null);
  const score = Math.round((individualized.length / Math.max(1, parameterEntries.length)) * 100);
  const zone = score >= 75 ? "verde" : score >= 55 ? "amarelo" : score >= 35 ? "laranja" : "vermelho";
  return {
    score,
    zone,
    calibrationStage: metrics.calibrationStage,
    individualizedParameters: individualized.map(([key]) => key),
    estimatedParameters: estimated.map(([key]) => key),
    realDataSources: {
      documents: documents.length,
      exams: exams.length
    }
  };
}

export function buildPseudoprogressionAssessment({
  parameters,
  metrics,
  confidence,
  treatmentProjection,
  model,
  envelope = [],
  baselineEnvelope = [],
  previousPpi = null,
  smoothingAlpha = 0.75,
  ppiOverride = null
}) {
  const points = asArray(envelope);
  const first = points[0] || null;
  const last = trajectoryPointAt(points, Math.min(90, Number(points.at(-1)?.t ?? 90))) || points.at(-1) || null;
  const baselineFirst = asArray(baselineEnvelope)[0] || first;
  const baselineLast = trajectoryPointAt(asArray(baselineEnvelope), Math.min(90, Number(asArray(baselineEnvelope).at(-1)?.t ?? 90))) || asArray(baselineEnvelope).at(-1) || baselineFirst;

  const initialState = asArray(model?.initialState);
  const initialT = numberFrom(first?.tumor_p50) ?? numberFrom(initialState[0]) ?? Math.max(0.1, Number(parameters?.V0?.value || 100));
  const initialM = numberFrom(first?.inflam_p50) ?? numberFrom(initialState[1]) ?? Number(parameters?.M0?.value || 0);
  const initialV = numberFrom(first?.c_p50) ?? initialT + initialM;
  const finalT = numberFrom(last?.tumor_p50) ?? initialT;
  const finalM = numberFrom(last?.inflam_p50) ?? initialM;
  const finalV = numberFrom(last?.c_p50) ?? finalT + finalM;
  const baselineFinalV = numberFrom(baselineLast?.c_p50);

  const deltaT = percentChange(initialT, finalT);
  const deltaM = percentChange(initialM, finalM);
  const deltaV = percentChange(initialV, finalV);
  const ctDnaDelta = numberFrom(parameters?.ctDNA_delta?.value);
  const siri = numberFrom(metrics?.siri?.value ?? parameters?.SIRI?.value);
  const nlr = numberFrom(metrics?.nlr?.value ?? parameters?.NLR?.value);
  const immunotherapyActive = asArray(treatmentProjection?.selected).some((item) => item?.category === "immunotherapy");
  const immuneActivityScore = clampNumber((normalizeMinMax(siri ?? 0.45, 0, 1) * 55) + (normalizeMinMax(5 - Math.min(nlr ?? 4, 8), -3, 4) * 25) + (immunotherapyActive ? 20 : 0), 0, 100);
  const radiologicIncreaseScore = clampNumber((deltaV ?? 0) * 1.6, 0, 35);
  const viableTumorDropScore = clampNumber((-(deltaT ?? 0)) * 1.3, 0, 30);
  const biomarkerDropScore = clampNumber((-(ctDnaDelta ?? 0)) * 0.8, 0, 20);
  const inflammatoryFraction = finalV > 0 ? finalM / finalV : 0;
  const inflammationScore = clampNumber(inflammatoryFraction * 100, 0, 35);
  const rawPpi = Number(clampNumber(
    radiologicIncreaseScore + viableTumorDropScore + biomarkerDropScore + inflammationScore + immuneActivityScore * 0.12,
    0,
    100
  ).toFixed(2));
  const previousPpiNumber = numberFrom(previousPpi);
  const alpha = clampNumber(Number(smoothingAlpha), 0.5, 1);
  const overridePpiNumber = numberFrom(ppiOverride);
  const ppi = Number.isFinite(overridePpiNumber)
    ? Number(clampNumber(overridePpiNumber, 0, 100).toFixed(1))
    : Number.isFinite(previousPpiNumber)
      ? Number(clampNumber(rawPpi * alpha + previousPpiNumber * (1 - alpha), 0, 100).toFixed(1))
      : rawPpi;

  const applicablePpi = immunotherapyActive ? ppi : null;
  const scenario = immunotherapyActive
    ? classifyPseudoProgressionScenario({ deltaT, deltaM, deltaV, finalM, finalV, ppi })
    : "Não aplicável - ausência de imunoterapia ativa";
  const confidenceLabel = immunotherapyActive
    ? pseudoprogressionConfidence(confidence, parameters, points, immunotherapyActive)
    : "não aplicável";
  const justification = buildPseudoProgressionJustification({
    scenario,
    deltaV,
    deltaT,
    deltaM,
    ctDnaDelta,
    finalT,
    finalM,
    finalV,
    ppi: applicablePpi,
    confidenceLabel,
    immunotherapyActive
  });

  return {
    modelVersion: "pseudo_progression_v1",
    equations: [
      "dT/dt = r*T*(1-T/K) - delta*I*T",
      "dM/dt = betaInflammation*I*T/(inflammationEta+T) - gammaInflammation*M",
      "dI/dt = sigma + rho*I*T/(eta+T) - mu*I - alpha*T*I + feedback*M/(inflammationEta+M)",
      "V(t) = T(t) + M(t)"
    ],
    applicable: immunotherapyActive,
    ppi: applicablePpi,
    rawPpi: immunotherapyActive ? rawPpi : null,
    classification: scenario,
    confidence: confidenceLabel,
    immunotherapyActive,
    initial: {
      viableTumorVolume: roundNullable(initialT, 2),
      inflammatoryVolume: roundNullable(initialM, 2),
      observedVolume: roundNullable(initialV, 2)
    },
    projected: {
      viableTumorVolume: roundNullable(finalT, 2),
      inflammatoryVolume: roundNullable(finalM, 2),
      observedVolume: roundNullable(finalV, 2),
      baselineObservedVolume: roundNullable(baselineFinalV, 2)
    },
    deltas: {
      viableTumorPercent: roundNullable(deltaT, 1),
      inflammatoryPercent: roundNullable(deltaM, 1),
      observedPercent: roundNullable(deltaV, 1),
      ctDnaPercent: roundNullable(ctDnaDelta, 1)
    },
    components: {
      immuneActivityScore: roundNullable(immuneActivityScore, 1),
      radiologicIncreaseScore: roundNullable(radiologicIncreaseScore, 1),
      viableTumorDropScore: roundNullable(viableTumorDropScore, 1),
      biomarkerDropScore: roundNullable(biomarkerDropScore, 1),
      inflammationScore: roundNullable(inflammationScore, 1)
    },
    temporalSmoothing: {
      applied: Number.isFinite(previousPpiNumber),
      alpha: Number.isFinite(previousPpiNumber) ? alpha : null,
      previousPpi: Number.isFinite(previousPpiNumber) ? previousPpiNumber : null
    },
    justification
  };
}

function buildVisualModel(patient, profile, parameters, metrics, treatmentProjection) {
  const primary = organForProfile(profile, patient);
  const volume = numberFrom(parameters.V0?.value);
  const inflammatoryVolume = numberFrom(parameters.M0?.value);
  const viableVolume = Number.isFinite(volume) && Number.isFinite(inflammatoryVolume)
    ? Math.max(0, volume - inflammatoryVolume)
    : null;
  const growthRate = numberFrom(parameters.r?.value);
  const iamt = numberFrom(parameters.IAMT?.value);
  const alertLevel = numberFrom(metrics.currentAlertLevel) || 0;
  const baselineIntensity = tumorVisualIntensity(volume, growthRate, alertLevel);
  const projectedIntensity90d = projectedTumorIntensity(baselineIntensity, treatmentProjection);

  return {
    source: "patient_profile_documents_exams",
    primaryOrgan: {
      ...primary,
      intensity: baselineIntensity,
      projectedIntensity90d,
      volumeCm3: roundNullable(volume, 2),
      viableVolumeCm3: roundNullable(viableVolume, 2),
      inflammatoryVolumeCm3: roundNullable(inflammatoryVolume, 2),
      volumeSource: parameters.V0?.source || null,
      volumeEstimated: Boolean(parameters.V0?.estimated),
      volumeNote: parameters.V0?.note || "",
      growthRateR: roundNullable(growthRate, 4),
      growthRateSource: parameters.r?.source || null,
      growthRateEstimated: Boolean(parameters.r?.estimated),
      iamt: roundNullable(iamt, 2),
      iamtSource: parameters.IAMT?.source || null
    },
    surveillanceOrgans: buildSurveillanceOrgans(parameters, treatmentProjection),
    individuality: {
      patientId: patient.id,
      cancerGroup: profile.cancerGroup,
      subtype: profile.subtype,
      individualizedParameters: Object.entries(parameters)
        .filter(([, item]) => item && typeof item === "object" && item.value != null && !item.estimated)
        .map(([key]) => key),
      estimatedParameters: Object.entries(parameters)
        .filter(([, item]) => item && typeof item === "object" && (item.value == null || item.estimated))
        .map(([key]) => key)
    }
  };
}

function organForProfile(profile, patient) {
  const raw = normalizeText([
    profile.cancerGroup,
    profile.subtype,
    patient?.tumor_type,
    patient?.treatment_line
  ].join(" "));
  if (raw.includes("pulmao") || raw.includes("cpnpc") || raw.includes("cppc")) return { id: "pulmoes", label: "Pulmoes", system: "respiratorio" };
  if (raw.includes("mama")) return { id: "mama", label: "Mama", system: "mamario" };
  if (raw.includes("colorretal") || raw.includes("colon") || raw.includes("reto")) return { id: "colon", label: "Colon e reto", system: "gastrointestinal" };
  if (raw.includes("pancrea")) return { id: "pancreas", label: "Pancreas", system: "gastrointestinal" };
  if (raw.includes("gastric") || raw.includes("gastrico") || raw.includes("estomago")) return { id: "estomago", label: "Estomago", system: "gastrointestinal" };
  if (raw.includes("renal") || raw.includes("rim")) return { id: "rins", label: "Rins", system: "renal" };
  if (raw.includes("prostata")) return { id: "prostata", label: "Prostata", system: "geniturinario" };
  if (raw.includes("melanoma")) return { id: "pele", label: "Pele", system: "tegumentar" };
  return { id: "pulmoes", label: "Sítio tumoral", system: "oncologico" };
}

function tumorVisualIntensity(volume, growthRate, alertLevel) {
  const volumeScore = Number.isFinite(volume) ? normalizeMinMax(volume, 1, 200) : 0.35;
  const growthScore = Number.isFinite(growthRate) ? normalizeMinMax(growthRate, 0.008, 0.082) : 0.25;
  const alertScore = normalizeMinMax(alertLevel, 0, 3);
  return roundNullable(clampNumber(0.22 + volumeScore * 0.42 + growthScore * 0.28 + alertScore * 0.08, 0.18, 1), 2);
}

function projectedTumorIntensity(baselineIntensity, treatmentProjection) {
  const reduction = Number(treatmentProjection?.parameterEffects?.rReduction || 0);
  const alphaReduction = Number(treatmentProjection?.parameterEffects?.alphaReduction || 0);
  const deltaBoost = Number(treatmentProjection?.parameterEffects?.deltaBoost || 0);
  const treatmentEffect = reduction * 0.55 + alphaReduction * 0.2 + deltaBoost * 0.15;
  return roundNullable(clampNumber(Number(baselineIntensity || 0.4) - treatmentEffect, 0.12, 1), 2);
}

function buildSurveillanceOrgans(parameters, treatmentProjection) {
  const selected = asArray(treatmentProjection?.selected);
  const organsRisk = selected.flatMap((item) => asArray(item.organsRisk || item.orgaosRisco || item.organs_risk));
  const adjustments = asArray(treatmentProjection?.toxicityAdjustments);
  const riskText = normalizeText([...organsRisk, ...adjustments.map((item) => item.organ)].join(" "));
  const rows = [];

  const bilirubin = numberFrom(parameters.bilirubin?.value);
  const alt = numberFrom(parameters.ALT?.value);
  const ast = numberFrom(parameters.AST?.value);
  const liverIntensity = Math.max(
    labRiskIntensity(bilirubin, 1.5, 3),
    labRiskIntensity(alt, 80, 200),
    labRiskIntensity(ast, 80, 200),
    riskText.includes("figado") ? 0.48 : 0.22
  );
  rows.push({
    id: "figado",
    label: "Figado",
    system: "hepatico",
    intensity: roundNullable(clampNumber(liverIntensity, 0.18, 1), 2),
    severity: severityFromIntensity(liverIntensity),
    basis: [
      evidenceLine("ALT/TGP", alt, parameters.ALT?.unit, parameters.ALT?.source),
      evidenceLine("AST/TGO", ast, parameters.AST?.unit, parameters.AST?.source),
      evidenceLine("Bilirrubina", bilirubin, parameters.bilirubin?.unit, parameters.bilirubin?.source)
    ],
    threshold: "ALT/AST >= 5x LSN ou bilirrubina >= 3 mg/dL exige revisão clínica imediata."
  });

  const crcl = numberFrom(parameters.CrCl?.value);
  const kidneyIntensity = Math.max(labRiskIntensity(crcl == null ? null : 90 - crcl, 30, 60), riskText.includes("rim") ? 0.5 : 0.2);
  rows.push({
    id: "rins",
    label: "Rins",
    system: "renal",
    intensity: roundNullable(clampNumber(kidneyIntensity, 0.18, 1), 2),
    severity: severityFromIntensity(kidneyIntensity),
    basis: [evidenceLine("CrCl", crcl, parameters.CrCl?.unit, parameters.CrCl?.source)],
    threshold: "CrCl < 60 mL/min sinaliza necessidade de revisar dose de agentes renais."
  });

  const platelets = numberFrom(parameters.platelets?.value);
  const marrowIntensity = Math.max(
    labRiskIntensity(platelets == null ? null : 150000 - platelets, 50000, 120000),
    riskText.includes("medula") ? 0.52 : 0.2
  );
  rows.push({
    id: "baco",
    label: "Medula ossea",
    system: "hematologico",
    intensity: roundNullable(clampNumber(marrowIntensity, 0.18, 1), 2),
    severity: severityFromIntensity(marrowIntensity),
    basis: [
      evidenceLine("Plaquetas", platelets, parameters.platelets?.unit, parameters.platelets?.source),
      evidenceLine("Reserva medular", parameters.eta?.value, parameters.eta?.unit, parameters.eta?.source)
    ],
    threshold: "Neutrofilos < 1.000/uL ou plaquetas < 50.000/uL indicam risco hematologico elevado."
  });

  return rows;
}

function labRiskIntensity(value, warning, critical) {
  if (!Number.isFinite(value)) return 0.18;
  if (value >= critical) return 0.86;
  if (value >= warning) return 0.58;
  return 0.24;
}

function severityFromIntensity(intensity) {
  if (intensity >= 0.78) return "HIGH";
  if (intensity >= 0.5) return "MODERATE";
  return "LOW";
}

function evidenceLine(label, value, unit, source) {
  return {
    label,
    value: Number.isFinite(Number(value)) ? roundNullable(Number(value), 2) : null,
    unit: unit || "",
    source: source || null,
    status: value == null ? "ausente" : "calculado"
  };
}

function summarizeEvidence(evidence, documents, exams) {
  return {
    documents: documents.map((doc) => ({
      id: doc.id,
      file_name: doc.file_name,
      document_type: doc.document_type,
      processing_status: doc.processing_status,
      review_status: doc.review_status,
      uploaded_at: doc.uploaded_at
    })),
    exams: exams.map((exam) => ({
      id: exam.id,
      exam_type_code: exam.exam_type_code,
      collected_at: exam.collected_at,
      is_processed: exam.is_processed
    })),
    biomarkers: evidence.slice(0, 80).map((item) => ({
      name: item.name,
      key: item.key,
      value: item.numeric ?? item.valueText,
      unit: item.unit,
      status: item.status,
      date: item.date,
      source: item.source
    }))
  };
}

function chooseGrowthRate(rKi67, rReal, fallback) {
  if (rReal && rKi67) {
    const diff = Math.abs(rReal.value - rKi67.value) / Math.max(0.0001, rKi67.value);
    if (diff > 0.4) {
      return {
        ...rKi67,
        note: `r_real por imagem diverge do Ki-67 em ${(diff * 100).toFixed(0)}%; imagem marcada para revisão e Ki-67 usado por segurança clínica.`
      };
    }
    return { ...rReal, note: "r_real por imagem disponível e compativel com Ki-67." };
  }
  if (rReal && rReal.value > 0.2) {
    return {
      ...fallback,
      note: `r_real por imagem (${rReal.value.toFixed(3)}/dia) excede limite fisiologico de triagem; parametro populacional usado ate revisao da medida.`
    };
  }
  if (rReal) return rReal;
  if (rKi67) return rKi67;
  return fallback;
}

function rFromKi67(value) {
  if (!Number.isFinite(value)) return null;
  if (value < 15) return { value: 0.012, source: "Ki-67", estimated: false };
  if (value <= 30) return { value: 0.025, source: "Ki-67", estimated: false };
  if (value <= 60) return { value: 0.048, source: "Ki-67", estimated: false };
  return { value: 0.082, source: "Ki-67", estimated: false };
}

function rFromImageVolumes(volumes) {
  const valid = volumes.filter((item) => item.value && item.date).sort((a, b) => dateMs(a.date) - dateMs(b.date));
  if (valid.length < 2) return null;
  const first = valid[0];
  const last = valid[valid.length - 1];
  const days = Math.max(1, (dateMs(last.date) - dateMs(first.date)) / 86400000);
  if (first.value <= 0 || last.value <= 0) return null;
  return {
    value: Math.log(last.value / first.value) / days,
    source: "duas_imagens_seriadas",
    estimated: false,
    note: `Calculado por ln(V2/V1)/${Math.round(days)} dias.`
  };
}

function rFallbackByProfile(profile) {
  const key = profile.subtype === "cppc"
    ? "cppc"
    : profile.subtype === "cpnpc_adenocarcinoma"
      ? "cpnpc_adenocarcinoma"
      : profile.subtype === "cpnpc_escamoso"
        ? "cpnpc_escamoso"
        : profile.cancerGroup === "colorretal"
          ? "colorretal"
          : profile.cancerGroup === "pancreas"
            ? "pancreas_adenocarcinoma"
            : profile.cancerGroup === "renal"
              ? "renal_celulas_claras"
              : profile.cancerGroup;
  return {
    value: R_MEDIAN[key] || R_MEDIAN.default,
    source: "mediana_por_tipo_tumoral",
    estimated: true,
    note: "Ki-67 ou duas imagens seriadas não estavam disponíveis."
  };
}

function tumorVolumes(evidence) {
  const explicit = evidence
    .filter((item) => item.key.includes("volume") && item.numeric)
    .map((item) => ({ value: item.numeric, date: item.date, source: item.source, estimated: false }));
  const dimensions = evidence
    .filter((item) => item.key.includes("diametro") || item.key.includes("dimension") || item.key === "tumor_dimensions")
    .map(volumeFromDimensionEvidence)
    .filter(Boolean);
  return [...explicit, ...dimensions];
}

export function chooseVolume(volumes) {
  const valid = volumes.filter((item) => item.value).sort((a, b) => dateMs(a.date) - dateMs(b.date));
  if (valid.length) {
    const latest = valid[valid.length - 1];
    return { ...latest, note: latest.estimated ? "d3 estimado por média de d1 e d2." : "" };
  }
  return { value: 100, source: "fallback_sem_imagem_quantificavel", estimated: true, note: "Volume inicial estimado porque não foi identificado RECIST mensurável." };
}

function volumeFromDimensionEvidence(item) {
  const raw = item.value;
  let d1 = null;
  let d2 = null;
  let d3 = null;
  let unit = item.unit || "";
  if (raw && typeof raw === "object") {
    d1 = numberFrom(raw.d1 || raw.maior || raw.maior_diametro || raw.diametro_maior);
    d2 = numberFrom(raw.d2 || raw.menor || raw.menor_diametro || raw.diametro_menor);
    d3 = numberFrom(raw.d3 || raw.craniocaudal || raw.cc || raw.diametro_cc);
    unit = raw.unit || unit;
  } else {
    d1 = item.numeric;
  }
  if (!d1) return null;
  if (!d2) d2 = d1 * 0.7;
  if (!d3) d3 = (d1 + d2) / 2;
  const conversion = normalizeText(unit).includes("mm") || d1 > 20 ? 0.1 : 1;
  const c1 = d1 * conversion;
  const c2 = d2 * conversion;
  const c3 = d3 * conversion;
  return {
    value: (Math.PI / 6) * c1 * c2 * c3,
    date: item.date,
    source: item.source,
    estimated: !raw?.d3 && !raw?.craniocaudal && !raw?.cc
  };
}

function immuneKillEfficiency(profile, nlr, patient) {
  let value = 0.05;
  const pdL1 = profile.markers.pd_l1;
  if (pdL1?.available && Number.isFinite(pdL1.numeric)) {
    if (pdL1.numeric < 1) value *= 0.7;
    else if (pdL1.numeric >= 50) value *= 1.4;
  }
  if (Number.isFinite(nlr)) {
    if (nlr < 3) value *= 1.1;
    else if (nlr > 5) value *= 0.75;
  }
  const line = normalizeText(patient.treatment_line);
  if (line.includes("3")) value *= 0.72;
  else if (line.includes("2")) value *= 0.88;
  return { value, source: "PD-L1/NLR/linha_tratamento", estimated: !(pdL1?.available && Number.isFinite(nlr)), note: "Proxy composto; não diretamente mensurável em exame padrão." };
}

function immuneSuppression(profile, ki67, priorTreatmentHistory) {
  let value = 0.03;
  if (profile.cancerGroup === "pancreas") value *= 1.5;
  if (profile.subtype === "cppc") value *= 1.4;
  if (profile.subtype === "triplo_negativo") value *= 1.3;
  if (profile.cancerGroup === "renal") value *= 0.9;
  if (profile.cancerGroup === "melanoma" && profile.markers.braf_v600?.status === "positive") value *= 1.0;
  if (Number.isFinite(ki67) && ki67 > 60) value *= 1.2;
  const historyMultiplier = Number(priorTreatmentHistory?.alphaMultiplier || 1);
  value *= historyMultiplier;
  return {
    value,
    source: historyMultiplier > 1 ? "subtipo_molecular/Ki-67/historico_terapeutico" : "subtipo_molecular/Ki-67",
    estimated: true,
    note: historyMultiplier > 1
      ? `Proxy de supressão imune tumoral ajustado pelo histórico de progressão anterior (${historyMultiplier.toFixed(2)}x). ${priorTreatmentHistory.adjustmentMethod}`
      : "Proxy de supressão imune tumoral sem ajuste por progressão terapêutica anterior."
  };
}

function marrowReserve(leukocytes, neutrophils) {
  if (Number.isFinite(leukocytes) && Number.isFinite(neutrophils)) {
    if (leukocytes < 2000 || neutrophils < 1000) return { value: 0.04, source: "hemograma", estimated: false, note: "Reserva medular crítica; exige revisão clínica imediata." };
    if (leukocytes < 4000 || neutrophils < 2000) return { value: 0.08, source: "hemograma", estimated: false, note: "Reserva medular comprometida." };
    return { value: 0.12, source: "hemograma", estimated: false, note: "Reserva medular preservada." };
  }
  return { value: 0.08, source: "estimado", estimated: true, note: "Leucocitos/neutrofilos ausentes." };
}

function immuneNaturalDeath(ecog) {
  let value = 0.02;
  if (ecog === 2) value *= 1.15;
  if (ecog >= 3) value *= 1.35;
  return { value, source: "ECOG", estimated: false };
}

function carryingCapacity(profile) {
  if (profile.cancerGroup === "pancreas" || profile.cancerGroup === "gastrico") return 2000;
  if (profile.cancerGroup === "cerebro" || profile.subtype === "medula") return 500;
  return 1000;
}

function betaForProfile(profile) {
  if (profile.subtype === "cppc") return BETA_BY_CANCER.cppc;
  return BETA_BY_CANCER[profile.cancerGroup] || BETA_BY_CANCER.outro;
}

function estimateInflammationSeed(profile, patient, nlr, pdL1) {
  let fraction = 0.05;
  const demographics = asObject(patient?.demographics);
  const line = normalizeText(patient?.treatment_line);
  const modality = normalizeText(demographics.treatment_modality || demographics.modalidade_principal || "");
  if (modality.includes("imuno") || modality.includes("pd") || line.includes("imuno")) fraction += 0.05;
  if (profile.cancerGroup === "melanoma" || profile.cancerGroup === "renal" || profile.cancerGroup === "pulmao") fraction += 0.025;
  if (Number.isFinite(pdL1) && pdL1 >= 50) fraction += 0.04;
  if (Number.isFinite(nlr) && nlr < 3) fraction += 0.025;
  if (Number.isFinite(nlr) && nlr > 5) fraction -= 0.025;
  return clampNumber(fraction, 0.02, 0.28);
}

function estimateInflammationBeta(profile, patient, pdL1, siri) {
  let beta = 0.012;
  const demographics = asObject(patient?.demographics);
  const line = normalizeText(patient?.treatment_line);
  const modality = normalizeText(demographics.treatment_modality || demographics.modalidade_principal || "");
  if (modality.includes("imuno") || modality.includes("pd") || line.includes("imuno")) beta *= 1.8;
  if (profile.cancerGroup === "melanoma" || profile.cancerGroup === "renal") beta *= 1.25;
  if (profile.cancerGroup === "pulmao") beta *= 1.15;
  if (Number.isFinite(pdL1) && pdL1 >= 50) beta *= 1.25;
  if (Number.isFinite(siri) && siri >= 0.6) beta *= 1.18;
  return clampNumber(beta, 0.004, 0.055);
}

function estimateInflammationGamma(patient, nlr) {
  let gamma = 0.07;
  const ecog = Number(patient?.ecog || 0);
  if (ecog >= 2) gamma *= 0.85;
  if (Number.isFinite(nlr) && nlr > 5) gamma *= 0.9;
  if (Number.isFinite(nlr) && nlr < 3) gamma *= 1.08;
  return clampNumber(gamma, 0.025, 0.16);
}

function buildSiri(profile, nlr, lymphocytes, pdL1, ctDna) {
  if (![nlr, lymphocytes, pdL1].every(Number.isFinite)) {
    return { value: null, complete: false, source: "dados_parciais", note: "SIRI requer NLR, PD-L1, linfocitos e preferencialmente ctDNA." };
  }
  const weights = SIRI_WEIGHTS_BY_CANCER[profile.cancerGroup] || SIRI_WEIGHTS_BY_CANCER.default;
  const value = calcSIRI({
    nlrNorm: normalizeMinMax(nlr, 0.5, 8),
    pdL1Norm: normalizeMinMax(pdL1, 0, 100),
    lymphocytesNorm: normalizeMinMax(lymphocytes, 400, 3500),
    ctDNANorm: normalizeMinMax(Number(ctDna || 0), 0, 500),
    weights
  });
  return { value, complete: Number.isFinite(ctDna), source: "hemograma/PD-L1/ctDNA", note: Number.isFinite(ctDna) ? "" : "ctDNA ausente; componente tratado como zero." };
}

function percentChange(initial, final) {
  if (!Number.isFinite(initial) || !Number.isFinite(final) || Math.abs(initial) < 1e-9) return null;
  return ((final - initial) / initial) * 100;
}

function classifyPseudoProgressionScenario({ deltaT, deltaM, deltaV, finalM, finalV, ppi }) {
  const inflammatoryFraction = finalV > 0 ? finalM / finalV : 0;
  if ((deltaT ?? 0) < -5 && (deltaM ?? 0) > 10 && (deltaV ?? 0) > 5 && ppi >= 55) return "Sinal computacional compatível com pseudoprogressão";
  if ((deltaT ?? 0) > 5 && inflammatoryFraction < 0.18 && (deltaV ?? 0) > 5) return "Sinal computacional compatível com progressão tumoral";
  if ((deltaT ?? 0) < -5 && (deltaM ?? 0) < 5 && (deltaV ?? 0) < -5) return "Sinal computacional compatível com resposta terapêutica";
  if (ppi >= 45 && (deltaV ?? 0) > 0) return "Sinal computacional que requer diferenciação entre pseudoprogressão e progressão";
  return "Sinal computacional indeterminado";
}

function pseudoprogressionConfidence(confidence, parameters, points, immunotherapyActive) {
  let score = Number(confidence?.score || 0);
  if (Number.isFinite(parameters?.ctDNA_delta?.value)) score += 8;
  if (points.length >= 4) score += 6;
  if (immunotherapyActive) score += 6;
  if (Number(parameters?.V0?.estimated)) score -= 10;
  if (score >= 78) return "alta";
  if (score >= 56) return "moderada";
  if (score >= 38) return "parcial";
  return "baixa";
}

function buildPseudoProgressionJustification({
  scenario,
  deltaV,
  deltaT,
  deltaM,
  ctDnaDelta,
  finalT,
  finalM,
  finalV,
  ppi,
  confidenceLabel,
  immunotherapyActive
}) {
  if (!immunotherapyActive) {
    return "PPI não aplicável: não há imunoterapia ativa selecionada. A separação matemática T(t)+M(t) permanece exploratória, mas não deve ser interpretada como pseudoprogressão imunológica.";
  }
  const parts = [];
  parts.push(`Sinal do modelo: ${scenario}.`);
  parts.push(`Volume observado modelado V=T+M em ${roundNullable(finalV, 2)} cm3, com tumor viável estimado em ${roundNullable(finalT, 2)} cm3 e massa inflamatória estimada em ${roundNullable(finalM, 2)} cm3.`);
  if (Number.isFinite(deltaV)) parts.push(`Variação do volume observado modelado: ${roundNullable(deltaV, 1)}%.`);
  if (Number.isFinite(deltaT)) parts.push(`Variação estimada do tumor viável: ${roundNullable(deltaT, 1)}%.`);
  if (Number.isFinite(deltaM)) parts.push(`Variação estimada do componente inflamatório: ${roundNullable(deltaM, 1)}%.`);
  if (Number.isFinite(ctDnaDelta)) parts.push(`Delta ctDNA: ${roundNullable(ctDnaDelta, 1)}%.`);
  parts.push(`PPI=${ppi}/100, confiança ${confidenceLabel}. O PPI é heurístico e não confirma iUPD/iCPD.`);
  return parts.join(" ");
}

function buildZScores(snapshots, current) {
  const out = {};
  for (const key of ["nlr", "iamt", "siri"]) {
    const value = current[key];
    const values = snapshots.map((row) => numberFrom(row[key])).filter(Number.isFinite);
    if (!Number.isFinite(value) || values.length < 2) {
      out[key] = { value: null, status: "insuficiente" };
      continue;
    }
    const mean = average(values);
    const variance = values.reduce((sum, item) => sum + (item - mean) ** 2, 0) / Math.max(1, values.length - 1);
    out[key] = { value: adaptiveZScore(value, mean, Math.sqrt(variance)), status: "calculado" };
  }
  return out;
}

function latestNumber(evidence, keys) {
  return latestNumbers(evidence, keys)[0] || null;
}

function latestNumbers(evidence, keys) {
  return evidence
    .filter((item) => keys.some((key) => item.key === key || item.key.includes(key)) && Number.isFinite(item.numeric))
    .map((item) => ({ value: item.numeric, date: item.date, source: item.source, unit: item.unit, name: item.name }))
    .sort((a, b) => dateMs(b.date) - dateMs(a.date));
}

function parameter(label, value, unit, source, estimated = false, note = "") {
  return {
    label,
    value: Number.isFinite(value) ? Number(value) : value ?? null,
    unit,
    source,
    estimated: Boolean(estimated || value == null),
    note: note || ""
  };
}

function metric(label, value, trend, zone, source) {
  return { label, value: Number.isFinite(value) ? Number(value) : null, trend, zone, source };
}

function calibrationStage(count) {
  if (count >= 8) return "individualizado";
  if (count >= 4) return "calibrado";
  if (count >= 1) return "inicial";
  return "insuficiente";
}

function dominantZ(zScores) {
  const rows = Object.entries(zScores)
    .filter(([, item]) => Number.isFinite(item.value))
    .sort((a, b) => Math.abs(b[1].value) - Math.abs(a[1].value));
  return rows.length ? { key: rows[0][0], value: rows[0][1].value } : null;
}

function riskZone(value, warning, critical) {
  if (!Number.isFinite(value)) return "indisponivel";
  if (value >= critical) return "critico";
  if (value >= warning) return "atencao";
  return "estavel";
}

function nlrTrend(delta) {
  if (!Number.isFinite(delta)) return "sem serie";
  if (delta > 10) return "subindo";
  if (delta < -10) return "descendo";
  return "estavel";
}

function rateBetween(previous, current) {
  const days = Math.max(1, (dateMs(current.date) - dateMs(previous.date)) / 86400000);
  return (current.value - previous.value) / days;
}

function average(values) {
  const clean = values.filter(Number.isFinite);
  return clean.length ? clean.reduce((sum, value) => sum + value, 0) / clean.length : null;
}

function clampNumber(value, min, max) {
  return Math.min(max, Math.max(min, Number(value)));
}

function roundNullable(value, decimals = 2) {
  if (!Number.isFinite(value)) return null;
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

function calculateAge(birthDate) {
  if (!birthDate) return null;
  const born = new Date(birthDate);
  if (Number.isNaN(born.getTime())) return null;
  const today = new Date();
  let age = today.getFullYear() - born.getFullYear();
  const month = today.getMonth() - born.getMonth();
  if (month < 0 || (month === 0 && today.getDate() < born.getDate())) age -= 1;
  return age;
}

function dateMs(value) {
  if (!value) return 0;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? 0 : date.getTime();
}

function valueToText(value) {
  if (value == null) return "";
  if (typeof value === "object") return JSON.stringify(value);
  return String(value);
}

function numberFrom(value) {
  if (value == null || value === "") return null;
  if (typeof value === "number") return Number.isFinite(value) ? value : null;
  let text = String(value).trim();
  const hasComma = text.includes(",");
  const hasDot = text.includes(".");
  if (hasComma && hasDot) text = text.replace(/\./g, "").replace(",", ".");
  else if (hasComma) text = text.replace(",", ".");
  const match = text.match(/-?\d+(?:\.\d+)?/);
  if (!match) return null;
  const parsed = Number(match[0]);
  return Number.isFinite(parsed) ? parsed : null;
}

function asObject(value) {
  if (!value) return {};
  if (typeof value === "string") {
    try {
      return JSON.parse(value);
    } catch {
      return {};
    }
  }
  return value;
}

function asArray(value) {
  if (!value) return [];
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

function canonicalKey(name) {
  const text = normalizeText(name).replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "");
  if (text.includes("ki_67") || text.includes("ki67")) return "ki67";
  if (text.includes("pd_l1") || text.includes("pdl1")) return "pd_l1";
  if (text.includes("linf")) return "lymphocytes";
  if (text.includes("neutr")) return "neutrophils";
  if (text.includes("leuco")) return "leukocytes";
  if (text.includes("plaqueta") || text.includes("platelet")) return "platelets";
  if (text.includes("monoc")) return "monocytes";
  if (text.includes("creatin")) return "creatinine";
  if (text.includes("albumin")) return "albumin";
  if (text === "alt" || text.includes("tgp") || text.includes("alanina")) return "alt";
  if (text === "ast" || text.includes("tgo") || text.includes("aspartato")) return "ast";
  if (text.includes("bilirr") || text.includes("bilirub")) return "bilirubin";
  if (text.includes("ldh_ref")) return "ldh_ref";
  if (text === "ldh" || text.includes("_ldh") || text.includes("ldh_")) return "ldh";
  if (text.includes("ctdna")) return "ctdna";
  if (text.includes("egfr")) return "egfr";
  if (text.includes("alk")) return "alk";
  if (text.includes("ros1")) return "ros1";
  if (text.includes("kras") && text.includes("g12c")) return "kras_g12c";
  if (text.includes("kras")) return "kras";
  if (text.includes("nras")) return "nras";
  if (text.includes("braf") && text.includes("v600")) return "braf_v600";
  if (text.includes("braf")) return "braf";
  if (text.includes("ret")) return "ret";
  if (text.includes("ntrk")) return "ntrk";
  if (text.includes("her2")) return "her2";
  if (text.includes("msi") || text.includes("dmmr")) return "msi";
  if (text.includes("brca")) return "brca";
  if (text.includes("palb2")) return "palb2";
  if (text.includes("psma")) return "psma";
  if (text.includes("tmb") || text.includes("tumor_mutational_burden") || text.includes("carga_mutacional")) return "tmb";
  if (text.includes("er") && text.includes("pr")) return "er_pr";
  if (text.includes("diametro") || text.includes("dimension")) return "tumor_dimensions";
  if (text.includes("volume")) return "tumor_volume";
  return text;
}

function statusFromText(text) {
  const value = normalizeText(text);
  if (value.includes("wild") || value.includes("wt")) return "wild_type";
  if (/negativ|ausente|nao detect|nao mutad|sem mutacao|sem rearranjo|nao amplific|sem amplific/.test(value)) return "negative";
  if (value.includes("mutado") || value.includes("mutacao") || value.includes("positive") || value.includes("positivo") || value.includes("detectado") || value.includes("rearranjo") || value.includes("amplific")) return "positive";
  return "identified";
}

export function classifyMolecularMarkerStatus(markerName, text, numeric = null) {
  const value = normalizeText(text);
  if (markerName === "her2") {
    const ihc = value.match(/(?:ihq|ihc)\s*[:=]?\s*([0-3])\s*\+?/);
    const score = ihc ? Number(ihc[1]) : null;
    const nonAmplified = /(?:sem|nao)\s+amplific|(?:ish|fish)[^.;,]*(?:negativ|nao amplific)/.test(value);
    const amplified = /(?:ish|fish)[^.;,]*amplific|\bamplificad[ao]\b/.test(value) && !nonAmplified;
    if (score === 3) return "positive";
    if (score === 0 || score === 1) return "negative";
    if (score === 2) return amplified ? "positive" : nonAmplified ? "negative" : "equivocal";
    if (nonAmplified) return "negative";
    if (amplified) return "positive";
  }
  if (markerName === "pd_l1" && Number.isFinite(numeric)) return Number(numeric) >= 1 ? "positive" : "negative";
  return statusFromText(value);
}

function normalizeText(value) {
  return String(value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

function profileLabel(cancerGroup, subtype) {
  const labels = {
    pulmao: "Câncer de pulmao",
    mama: "Câncer de mama",
    melanoma: "Melanoma",
    renal: "Carcinoma renal",
    colorretal: "Câncer colorretal",
    gastrico: "Câncer gastrico",
    pancreas: "Câncer de pancreas",
    prostata: "Câncer de prostata",
    outro: "Outro tumor solido"
  };
  const subtypeLabels = {
    cpnpc_adenocarcinoma: "CPNPC adenocarcinoma",
    cpnpc_escamoso: "CPNPC escamoso",
    cpnpc: "CPNPC",
    cppc: "CPPC",
    luminal: "Luminal",
    triplo_negativo: "Triplo negativo",
    celulas_claras: "celulas claras",
    adenocarcinoma: "adenocarcinoma"
  };
  return [labels[cancerGroup] || labels.outro, subtypeLabels[subtype]].filter(Boolean).join(" - ");
}
