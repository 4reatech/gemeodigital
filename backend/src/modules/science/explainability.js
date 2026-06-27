export function explainPpiDecision(pseudoprogression, parameters = {}) {
  const components = pseudoprogression?.components || {};
  const deltas = pseudoprogression?.deltas || {};
  const rows = [
    contribution("Queda ctDNA", components.biomarkerDropScore, parameters.ctDNA_delta, "ctDNA seriado"),
    contribution("Aumento radiológico", components.radiologicIncreaseScore, parameters.V0, "Imagem/RECIST"),
    contribution("Reducao do tumor viavel", components.viableTumorDropScore, parameters.r, "Modelo T(t)"),
    contribution("Fracao inflamatoria", components.inflammationScore, parameters.M0, "Modelo M(t)"),
    contribution("Alta atividade imune", components.immuneActivityScore ? components.immuneActivityScore * 0.12 : null, parameters.SIRI, "SIRI/NLR/PD-L1")
  ].filter((item) => item.value !== null);

  const penalties = [];
  if (parameters.ctDNA_delta?.estimated) penalties.push(contribution("Pouca evidência temporal de ctDNA", -6, parameters.ctDNA_delta, "ctDNA ausente/parcial"));
  if (parameters.V0?.estimated) penalties.push(contribution("Volume tumoral estimado", -8, parameters.V0, "Imagem insuficiente"));
  if (parameters.LDH_baseline?.estimated === false && Number(parameters.LDH_baseline.value) > 300) {
    penalties.push(contribution("LDH elevado", -4, parameters.LDH_baseline, "LDH"));
  }

  return {
    target: "PPI",
    value: pseudoprogression?.ppi ?? null,
    classification: pseudoprogression?.classification || "Padrão indeterminado",
    contributions: [...rows, ...penalties].sort((a, b) => Math.abs(b.value) - Math.abs(a.value)),
    deltas,
    explanation: pseudoprogression?.justification || "",
    version: "explainability-v1.0.0"
  };
}

export function explainConfidence(confidence) {
  const keys = ["DataQuality", "ClinicalConfidence", "MathematicalConfidence", "SimulationConfidence", "ModelCompleteness"];
  return keys
    .map((key) => confidence?.[key] ? {
      key,
      score: confidence[key].score,
      zone: confidence[key].zone,
      explanation: confidence[key].explanation
    } : null)
    .filter(Boolean);
}

function contribution(label, rawValue, parameter, evidenceLabel) {
  if (!Number.isFinite(Number(rawValue))) return { label, value: null };
  return {
    label,
    value: Number(Number(rawValue).toFixed(1)),
    evidence: evidenceLabel,
    source_document: parameter?.source_document || parameter?.evidence_trace?.provenance || null,
    formula: parameter?.formula || null,
    parameter_confidence: parameter?.confidence ?? null
  };
}
