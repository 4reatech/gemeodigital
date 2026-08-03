import { checksum } from "./reproducibility.js";

export function auditSimulation({ resultSummary, trajectory, baselineTrajectory, seed, fingerprint, engineVersion }) {
  const errors = [];
  const warnings = [];
  const checks = {};

  checks.reproducibility = Boolean(Number.isInteger(seed) && seed > 0 && /^[a-f0-9]{64}$/.test(fingerprint || ""));
  if (!checks.reproducibility) errors.push("Seed ou fingerprint de reprodutibilidade inválido.");

  checks.temporal = isMonotonicTimeline(trajectory) && isMonotonicTimeline(baselineTrajectory);
  if (!checks.temporal) errors.push("A trajetória contém tempo ausente, duplicado ou fora de ordem.");

  checks.mathematical = validateEnvelope(trajectory, errors);
  checks.counterfactual = validateCounterfactual(baselineTrajectory, errors);
  const immunotherapy = (resultSummary?.treatments || []).some((item) => item.category === "immunotherapy");
  checks.uncertainty = validateDistributions(resultSummary?.predictionDistributions, errors, immunotherapy);
  checks.clinical = validateClinicalConsistency(resultSummary, errors, warnings);
  checks.units = validateUnits(resultSummary?.predictionDistributions, errors, immunotherapy);
  checks.report = validateReportPayload(resultSummary, errors);

  const resultChecksum = checksum(resultSummary);
  const passed = errors.length === 0;
  return {
    version: "simulation-audit-v1.2.0",
    status: passed ? "passed" : "failed",
    reportAllowed: passed,
    checks,
    errors,
    warnings,
    seed,
    fingerprint,
    engineVersion,
    resultChecksum
  };
}

function isMonotonicTimeline(points) {
  if (!Array.isArray(points) || points.length < 2) return false;
  return points.every((point, index) => Number.isFinite(Number(point.t)) && (index === 0 || Number(point.t) > Number(points[index - 1].t)));
}

function validateEnvelope(points, errors) {
  if (!Array.isArray(points) || !points.length) {
    errors.push("Trajetória Monte Carlo ausente.");
    return false;
  }
  for (const point of points) {
    for (const key of ["c_p50", "tumor_p50", "inflam_p50", "observed_p50"]) {
      if (!Number.isFinite(Number(point[key])) || Number(point[key]) < 0) {
        errors.push(`Valor matemático inválido em ${key} no tempo ${point.t}.`);
        return false;
      }
    }
    const observedDifference = Math.abs(Number(point.observed_p50) - Number(point.c_p50));
    if (observedDifference > Math.max(0.01, Number(point.observed_p50) * 0.0001)) {
      errors.push(`Inconsistência entre volume observado e carga total no tempo ${point.t}.`);
      return false;
    }
  }
  return true;
}

function validateDistributions(distributions, errors, immunotherapy) {
  const required = ["viableTumor", "inflammatoryMass", "observedVolume", "toxicity", "therapeuticBenefit"];
  if (immunotherapy) required.push("ppi");
  let valid = true;
  for (const key of required) {
    const distribution = distributions?.[key];
    const expected = Number(distribution?.expected);
    const lower = Number(distribution?.ci95?.lower);
    const upper = Number(distribution?.ci95?.upper);
    if (![expected, lower, upper].every(Number.isFinite) || lower > expected || expected > upper) {
      errors.push(`Distribuição de incerteza inválida para ${key}.`);
      valid = false;
    }
  }
  if (!immunotherapy && distributions?.ppi != null) {
    errors.push("Distribuição de PPI presente sem imunoterapia ativa.");
    valid = false;
  }
  if (immunotherapy && Number(distributions?.ppi?.sampleSize) > 1 && Number(distributions.ppi.ci95.lower) === Number(distributions.ppi.ci95.upper)) {
    errors.push("Distribuição de PPI degenerada; a incerteza de entrada não foi propagada.");
    valid = false;
  }
  return valid;
}

function validateClinicalConsistency(summary, errors, warnings) {
  const immunotherapy = (summary?.treatments || []).some((item) => item.category === "immunotherapy");
  const ppi = summary?.pseudoProgressionIndex == null ? null : Number(summary.pseudoProgressionIndex);
  if (immunotherapy && (!Number.isFinite(ppi) || ppi < 0 || ppi > 100)) {
    errors.push("PPI fora da escala 0-100 para simulação com imunoterapia.");
  }
  if (!immunotherapy && (ppi != null || summary?.pseudoProgressionApplicable !== false)) {
    errors.push("PPI deve ser não aplicável na ausência de imunoterapia ativa.");
  }
  if (!immunotherapy && !/não aplicável/i.test(summary?.pseudoProgressionClassification || "")) {
    errors.push("Classificação de PPI sem imunoterapia deve declarar não aplicabilidade.");
  }
  if (!/não é probabilidade/i.test(summary?.toxicityScoreDefinition || "")) {
    errors.push("Definição de toxicidade não diferencia escore interno de probabilidade clínica.");
  }
  if (!/RECIST 1\.1/i.test(summary?.volumeMethodology || "")) {
    errors.push("Metodologia volumétrica não explicita a diferença para RECIST 1.1.");
  }
  if ((summary?.treatments || []).length > 1 && [summary?.orrLiteratura, summary?.pfsMedianoMeses, summary?.osMedianoMeses].some((value) => value != null)) {
    errors.push("Desfechos de literatura não podem ser obtidos pela média de componentes de uma combinação.");
  }
  if ([summary?.orrLiteratura, summary?.pfsMedianoMeses, summary?.osMedianoMeses].some((value) => value != null) && !summary?.literatureEvidenceSource) {
    errors.push("Desfecho de literatura exibido sem fonte bibliográfica rastreável.");
  }
  const benefit = summary?.predictionDistributions?.therapeuticBenefit;
  const lower = Number(benefit?.ci95?.lower);
  const upper = Number(benefit?.ci95?.upper);
  if (Number.isFinite(lower) && Number.isFinite(upper) && lower <= 0 && upper >= 0 && !/inconclusiva/i.test(summary?.therapeuticComparisonStatus || "")) {
    errors.push("Comparação terapêutica com IC95% cruzando zero não foi marcada como inconclusiva.");
  }
  if (!summary?.monitoramento?.length) warnings.push("Nenhum item específico de monitoramento foi definido para o protocolo.");
  return !errors.length;
}

function validateUnits(distributions, errors, immunotherapy) {
  const expected = {
    viableTumor: "cm3",
    inflammatoryMass: "cm3",
    observedVolume: "cm3",
    toxicity: "/100",
    therapeuticBenefit: "%"
  };
  if (immunotherapy) expected.ppi = "/100";
  let valid = true;
  for (const [key, unit] of Object.entries(expected)) {
    if (distributions?.[key]?.unit !== unit) {
      errors.push(`Unidade inválida para ${key}: esperado ${unit}.`);
      valid = false;
    }
  }
  return valid;
}

function validateReportPayload(summary, errors) {
  const requiredStrings = [
    "previsao",
    "alerta",
    "recomendacao",
    "pseudoProgressionClassification",
    "pseudoProgressionJustification",
    "therapeuticWindow",
    "therapeuticComparisonStatus",
    "therapeuticBenefitDefinition",
    "toxicityScoreDefinition",
    "volumeMethodology",
    "counterfactualMethod",
    "confidenceInterpretation",
    "literatureEvidenceNote"
  ];
  let valid = true;
  for (const key of requiredStrings) {
    const value = summary?.[key];
    if (typeof value !== "string" || !value.trim() || /\b(undefined|NaN)\b/i.test(value)) {
      errors.push(`Campo obrigatório do relatório inválido: ${key}.`);
      valid = false;
    }
  }
  return valid;
}

function validateCounterfactual(points, errors) {
  if (!Array.isArray(points) || points.length < 2) return false;
  const first = points[0];
  const targetDay = Math.min(90, Number(points.at(-1)?.t ?? 90));
  const target = points.reduce((closest, point) => (
    Math.abs(Number(point.t) - targetDay) < Math.abs(Number(closest.t) - targetDay) ? point : closest
  ), first);
  const initial = Number(first.c_p50);
  const final = Number(target.c_p50);
  if (!Number.isFinite(initial) || initial <= 0 || !Number.isFinite(final)) {
    errors.push("Contrafactual sem tratamento não possui volumes válidos.");
    return false;
  }
  const change = ((final - initial) / initial) * 100;
  if (change <= -10) {
    errors.push(`Contrafactual sem tratamento biologicamente implausível: regressão espontânea de ${Math.abs(change).toFixed(1)}% em ${targetDay} dias.`);
    return false;
  }
  return true;
}
