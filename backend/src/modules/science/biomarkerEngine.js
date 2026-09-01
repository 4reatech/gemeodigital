const UNIT_MAP = {
  "10^3/ul": "cells/uL",
  "x10^3/ul": "cells/uL",
  "celulas/ul": "cells/uL",
  "celulas/µl": "cells/uL",
  "u/l": "U/L",
  "mg/dl": "mg/dL",
  "%": "%"
};

export function runBiomarkerEngine(evidence = [], options = {}) {
  const version = options.version || "biomarker-engine-v1.0.0";
  const normalizedEvidence = evidence.map((item) => normalizeEvidenceItem(item, version));
  const inconsistencies = detectInconsistencies(normalizedEvidence);
  const missing = detectMissingCoreBiomarkers(normalizedEvidence);
  const quality = qualityScore(normalizedEvidence, inconsistencies, missing);
  return {
    version,
    normalizedEvidence,
    biomarkers: normalizedEvidence,
    quality,
    inconsistencies,
    missing,
    generated_at: new Date().toISOString()
  };
}

export function normalizeEvidenceItem(item, engineVersion = "biomarker-engine-v1.0.0") {
  const unit = normalizeUnit(item.unit);
  const numeric = normalizeNumericValue(item.numeric ?? item.value, unit);
  return {
    ...item,
    unit,
    numeric,
    quality: itemQuality(item, numeric),
    provenance: buildProvenance(item, engineVersion),
    normalized_by: engineVersion
  };
}

function normalizeUnit(unit) {
  const raw = String(unit || "").trim();
  if (!raw) return "";
  return UNIT_MAP[raw.toLowerCase()] || raw;
}

function normalizeNumericValue(value, unit) {
  const parsed = numberFrom(value);
  if (!Number.isFinite(parsed)) return null;
  if (unit === "cells/uL" && parsed > 0 && parsed < 100) return parsed * 1000;
  return parsed;
}

function itemQuality(item, numeric) {
  let score = 100;
  if (!item.name && !item.key) score -= 25;
  if (numeric == null) score -= 25;
  if (!item.date) score -= 12;
  if (!item.source) score -= 15;
  if (String(item.status || "").toLowerCase().includes("suspeit")) score -= 12;
  return Math.max(0, Math.min(100, score));
}

function buildProvenance(item, engineVersion) {
  const source = item.source || {};
  return {
    source_type: source.type || "unknown",
    source_id: source.id || null,
    file_name: source.file_name || null,
    document_type: source.document_type || source.exam_type_code || null,
    page: item.page ?? source.page ?? null,
    line: item.line ?? source.line ?? null,
    extracted_by: item.extracted_by || "OncoNexo extraction pipeline",
    reviewed_status: item.reviewed_status || item.review_status || source.reviewed_status || "not_reviewed",
    timestamp: item.date || null,
    engine_version: engineVersion
  };
}

function detectInconsistencies(rows) {
  const out = [];
  const grouped = new Map();
  for (const row of rows) {
    if (!row.key || !Number.isFinite(row.numeric)) continue;
    const key = `${row.key}:${row.date || "unknown"}`;
    const current = grouped.get(key) || [];
    current.push(row);
    grouped.set(key, current);
  }
  for (const [key, items] of grouped.entries()) {
    if (items.length < 2) continue;
    const values = items.map((item) => item.numeric);
    const min = Math.min(...values);
    const max = Math.max(...values);
    if (min > 0 && max / min > 1.5) {
      out.push({
        type: "conflicting_values",
        key,
        severity: "moderate",
        message: `Valores divergentes para ${key}: ${values.map((value) => value.toFixed(2)).join(", ")}`
      });
    }
  }
  return out;
}

function detectMissingCoreBiomarkers(rows) {
  const keys = new Set(rows.map((item) => item.key));
  return ["lymphocytes", "neutrophils", "ldh", "ctdna", "pd_l1"].filter((key) => !keys.has(key));
}

function qualityScore(rows, inconsistencies, missing) {
  if (!rows.length) return { score: 0, zone: "vermelho", explanation: "Nenhum biomarcador normalizado disponível." };
  const mean = rows.reduce((sum, item) => sum + Number(item.quality || 0), 0) / rows.length;
  const penalty = inconsistencies.length * 8 + missing.length * 3;
  const score = Math.round(Math.max(0, Math.min(100, mean - penalty)));
  return {
    score,
    zone: score >= 80 ? "verde" : score >= 60 ? "amarelo" : score >= 40 ? "laranja" : "vermelho",
    explanation: `${rows.length} evidências normalizadas; ${inconsistencies.length} inconsistencias; ${missing.length} biomarcadores essenciais ausentes.`
  };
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
