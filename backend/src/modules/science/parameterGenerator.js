import { formulaReference } from "./evidenceRegistry.js";
import { applyTumorStrategy } from "./tumorStrategies.js";

const PARAMETER_FORMULAS = {
  r: "FORMULA_TUMOR_IMMUNE_EDO_V2_5",
  K: "FORMULA_TUMOR_IMMUNE_EDO_V2_5",
  V0: "FORMULA_TUMOR_IMMUNE_EDO_V2_5",
  E0: "FORMULA_TUMOR_IMMUNE_EDO_V2_5",
  delta: "FORMULA_TUMOR_IMMUNE_EDO_V2_5",
  alpha: "FORMULA_TUMOR_IMMUNE_EDO_V2_5",
  sigma: "FORMULA_TUMOR_IMMUNE_EDO_V2_5",
  eta: "FORMULA_TUMOR_IMMUNE_EDO_V2_5",
  mu: "FORMULA_TUMOR_IMMUNE_EDO_V2_5",
  rho: "FORMULA_TUMOR_IMMUNE_EDO_V2_5",
  NLR: "FORMULA_NLR_V1",
  SIRI: "FORMULA_SIRI_V1",
  BSA: "FORMULA_DUBOIS_BSA_V1",
  CrCl: "FORMULA_COCKCROFT_GAULT_V1",
  M0: "FORMULA_PPI_V1",
  betaInflammation: "FORMULA_TUMOR_IMMUNE_EDO_V2_5",
  gammaInflammation: "FORMULA_TUMOR_IMMUNE_EDO_V2_5",
  ctDNA: "FORMULA_PPI_V1",
  ctDNA_delta: "FORMULA_PPI_V1"
};

export function generatePatientParameters({ baseParameters, profile, biomarkerEngine, version = "patient-parameter-generator-v1.0.0" }) {
  const timestamp = new Date().toISOString();
  const { parameters: strategyParameters, strategy } = applyTumorStrategy(baseParameters, profile);
  const parameters = {};
  for (const [key, item] of Object.entries(strategyParameters)) {
    if (!item || typeof item !== "object" || !("value" in item)) {
      parameters[key] = item;
      continue;
    }
    const sourceEvidence = findSourceEvidence(item, biomarkerEngine?.normalizedEvidence || []);
    parameters[key] = {
      ...item,
      confidence: parameterConfidence(item, sourceEvidence, biomarkerEngine?.quality?.score),
      origin: originForParameter(item),
      method: methodForParameter(key, item),
      source_document: sourceEvidence?.provenance || sourceObjectToProvenance(item.source),
      timestamp,
      version,
      formula: formulaReference(PARAMETER_FORMULAS[key] || "FORMULA_TUMOR_IMMUNE_EDO_V2_5"),
      evidence_trace: sourceEvidence ? evidenceTrace(sourceEvidence) : null
    };
  }
  return {
    parameters,
    patientFeatures: buildPatientFeatures(parameters, biomarkerEngine, strategy),
    parameterProvenance: buildParameterProvenance(parameters),
    strategy,
    version,
    generated_at: timestamp
  };
}

function parameterConfidence(item, sourceEvidence, dataQualityScore) {
  let score = item.estimated ? 48 : 78;
  if (item.value == null) score -= 25;
  if (sourceEvidence?.quality) score = Math.round((score + sourceEvidence.quality) / 2);
  if (Number.isFinite(dataQualityScore)) score = Math.round(score * 0.75 + dataQualityScore * 0.25);
  if (item.source && /fallback|estimado|populacional|heur/i.test(String(item.source))) score -= 12;
  return Math.max(5, Math.min(99, score));
}

function originForParameter(item) {
  if (item.value == null) return "missing";
  if (item.estimated) return "estimated";
  if (item.source && typeof item.source === "object") return item.source.type || "document";
  if (item.source) return String(item.source);
  return "internal";
}

function methodForParameter(key, item) {
  if (key === "BSA") return "DuBois formula from height and weight";
  if (key === "CrCl") return "Cockcroft-Gault renal clearance";
  if (key === "NLR") return "neutrophils divided by lymphocytes";
  if (key === "SIRI") return "weighted normalized immune score";
  if (key === "M0" || key === "betaInflammation" || key === "gammaInflammation") return "immune pseudoprogression heuristic with tumor strategy";
  if (item.estimated) return "estimated from population/tumor strategy";
  return "direct extraction or deterministic calculation";
}

function findSourceEvidence(item, rows) {
  if (!rows.length) return null;
  const source = item.source;
  if (source && typeof source === "object" && source.id) {
    return rows.find((row) => row.source?.id === source.id) || null;
  }
  const sourceText = String(source || "").toLowerCase();
  if (!sourceText) return null;
  return rows.find((row) => sourceText.includes(row.key) || sourceText.includes(String(row.name || "").toLowerCase())) || null;
}

function sourceObjectToProvenance(source) {
  if (!source || typeof source !== "object") return null;
  return {
    source_type: source.type || "unknown",
    source_id: source.id || null,
    file_name: source.file_name || null,
    document_type: source.document_type || source.exam_type_code || null
  };
}

function evidenceTrace(row) {
  return {
    key: row.key,
    name: row.name,
    value: row.numeric ?? row.valueText,
    unit: row.unit,
    date: row.date,
    quality: row.quality,
    provenance: row.provenance
  };
}

function buildPatientFeatures(parameters, biomarkerEngine, strategy) {
  return {
    tumor_strategy: strategy,
    data_quality: biomarkerEngine?.quality || null,
    available_biomarkers: Object.entries(parameters)
      .filter(([, item]) => item && typeof item === "object" && item.value != null && !item.estimated)
      .map(([key]) => key),
    missing_biomarkers: biomarkerEngine?.missing || []
  };
}

function buildParameterProvenance(parameters) {
  return Object.fromEntries(Object.entries(parameters)
    .filter(([, item]) => item && typeof item === "object" && "value" in item)
    .map(([key, item]) => [key, {
      value: item.value,
      confidence: item.confidence,
      origin: item.origin,
      method: item.method,
      source_document: item.source_document,
      formula: item.formula,
      estimated: item.estimated,
      version: item.version,
      timestamp: item.timestamp
    }]));
}
