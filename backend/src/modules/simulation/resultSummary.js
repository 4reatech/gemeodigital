import { gaussian, seededRandom, summarizeSamples } from "../../engine/montecarlo.js";

export function buildPersistedResultSummary({
  twin,
  result,
  baselineResult,
  pseudoprogression,
  ppiSamples,
  narrative,
  sensitivity,
  uncertaintyPropagation,
  seed,
  horizonDays
}) {
  const treatments = twin.treatmentProjection?.selected || [];
  const immunotherapyActive = treatments.some((item) => item.category === "immunotherapy");
  const envelope = result.envelope || [];
  const baselineEnvelope = baselineResult.envelope || [];
  const milestones = [0, 30, 60, 90].map((day) => ({ day, point: pointAt(envelope, day) }));
  const first = milestones[0].point || envelope[0] || null;
  const p90 = milestones[3].point || envelope.at(-1) || null;
  const baselineP90 = pointAt(baselineEnvelope, 90) || baselineEnvelope.at(-1) || null;

  const responseSamples = result.trajectories.map((trajectory) => {
    const start = trajectory[0]?.C;
    const end = pointAt(trajectory, 90)?.C ?? trajectory.at(-1)?.C;
    return Number.isFinite(start) && start > 0 && Number.isFinite(end) ? ((start - end) / start) * 100 : null;
  });
  const benefitSamples = result.trajectories.map((trajectory, index) => {
    const treated = pointAt(trajectory, 90)?.C ?? trajectory.at(-1)?.C;
    const baselineTrajectory = baselineResult.trajectories[index] || baselineResult.trajectories.at(-1);
    const untreated = pointAt(baselineTrajectory || [], 90)?.C ?? baselineTrajectory?.at(-1)?.C;
    const initial = trajectory[0]?.C ?? baselineTrajectory?.[0]?.C;
    return Number.isFinite(untreated) && Number.isFinite(treated) && Number.isFinite(initial) && initial > 0
      ? ((untreated - treated) / initial) * 100
      : null;
  });
  const toxicityExpected = clamp(Number(twin.treatmentProjection?.stc || 0) * 100, 0, 100);
  const dataQuality = Number(twin.confidence?.DataQuality?.score ?? twin.confidence?.score ?? 60);
  const toxicitySigma = Math.max(2, (100 - dataQuality) * 0.12 + Math.max(0, treatments.length - 1) * 1.5);
  const toxicitySamples = sampleBoundedNormal(toxicityExpected, toxicitySigma, result.trajectories.length, seed + 31, 0, 100);
  const ppiCenter = summarizeSamples(ppiSamples)?.expected ?? null;
  const ppiSigma = Math.max(2, (100 - dataQuality) * 0.12);
  const ppiUncertaintySamples = immunotherapyActive && Number.isFinite(ppiCenter)
    ? sampleBoundedNormal(ppiCenter, ppiSigma, result.trajectories.length, seed + 47, 0, 100)
    : [];

  const distributions = {
    viableTumor: distributionFromPoint(p90, "tumor", "cm3"),
    inflammatoryMass: distributionFromPoint(p90, "inflam", "cm3"),
    observedVolume: distributionFromPoint(p90, "observed", "cm3"),
    toxicity: roundDistribution(summarizeSamples(toxicitySamples), "/100", "propagated_internal_toxicity_score_uncertainty"),
    therapeuticBenefit: roundDistribution(summarizeSamples(benefitSamples), "%", "paired_monte_carlo_vs_baseline"),
    tumorResponse: roundDistribution(summarizeSamples(responseSamples), "%", "monte_carlo_change_from_baseline"),
    ppi: immunotherapyActive
      ? roundDistribution(summarizeSamples(ppiUncertaintySamples), "/100", "ppi_with_data_quality_uncertainty")
      : null
  };
  const benefit = round(distributions.therapeuticBenefit?.expected, 1) ?? 0;
  const toxicity = round(distributions.toxicity?.expected, 1) ?? 0;
  const response = round(distributions.tumorResponse?.expected, 1) ?? 0;
  const risk = toxicity >= 68 ? "alto" : toxicity >= 38 ? "medio" : "baixo";
  const interaction = twin.treatmentProjection?.bliss?.classification === "synergy" || toxicity >= 68
    ? "Alta"
    : twin.treatmentProjection?.bliss?.classification === "antagonism" || toxicity >= 38
      ? "Moderada"
      : "Baixa";
  const baselineStart = baselineEnvelope[0]?.c_p50 ?? first?.c_p50 ?? null;
  const baselineEnd = baselineP90?.c_p50 ?? null;
  const treatedStart = first?.c_p50 ?? null;
  const treatedEnd = p90?.c_p50 ?? null;
  const literature = literatureSummary(treatments);
  const warnings = twin.treatmentProjection?.warnings || [];
  const organs = unique(treatments.flatMap((item) => item.organsRisk || []));
  const monitoring = unique(treatments.flatMap((item) => item.monitor || []));
  const therapeuticComparisonStatus = comparisonStatus(distributions.therapeuticBenefit);
  const deterministicInterpretation = buildDeterministicInterpretation({
    observedVolume: distributions.observedVolume,
    viableTumor: distributions.viableTumor,
    inflammatoryMass: distributions.inflammatoryMass,
    therapeuticBenefit: distributions.therapeuticBenefit,
    therapeuticComparisonStatus,
    toxicity: distributions.toxicity,
    pseudoprogression,
    immunotherapyActive
  });

  return {
    version: "persisted-simulation-result-v1.2.2",
    horizonDays,
    perfilTumoral: twin.clinicalProfile.cancerGroup,
    previsao: deterministicInterpretation,
    risco: risk,
    chanceResposta: response,
    interacao: interaction,
    tempoEfeito: treatments[0]?.timeToEffect || "Não disponível",
    alerta: warnings.length ? warnings.join(" ") : "Nenhuma incompatibilidade clínico-molecular foi identificada pelo motor para os tratamentos simulados.",
    recomendacao: "Revisar os dados de entrada, os intervalos de incerteza, a evolução clínica e os exames seriados. Esta saída não prescreve tratamento nem confirma resposta ou progressão.",
    toxicidade: toxicity,
    beneficio: benefit,
    tumor90d: milestones.map(({ point }) => relativeHeight(point?.c_p50, first?.c_p50)),
    tumor90dValores: milestones.map(({ day, point }) => timelineItem(day, point, first?.c_p50)),
    comparativo90d: {
      semTratamento90d: round(baselineEnd, 2),
      comTratamento90d: round(treatedEnd, 2),
      ganhoCm3: Number.isFinite(baselineEnd) && Number.isFinite(treatedEnd) ? round(baselineEnd - treatedEnd, 2) : null,
      variacaoSemTratamento: percentChange(baselineStart, baselineEnd),
      variacaoComTratamento: percentChange(treatedStart, treatedEnd)
    },
    orrLiteratura: literature.orr,
    pfsMedianoMeses: literature.pfs,
    osMedianoMeses: literature.os,
    literatureEvidenceNote: literature.note,
    literatureEvidenceSource: literature.source,
    orgaosRisco: organs,
    monitoramento: monitoring,
    narrativaIa: "Narrativa de IA não exibida no relatório clínico. A saída bruta permanece registrada para auditoria técnica.",
    narrativaProvider: narrative?.provider || "Não disponível",
    narrativeRole: "A saída bruta da IA não é exibida como interpretação clínica e não compõe o resultado numérico auditado.",
    confiancaModelo: twin.confidence?.zone || "Não disponível",
    confidenceInterpretation: "A confiança mede qualidade/completude dos dados e estabilidade matemática; não corresponde à acurácia clínica validada.",
    parametrosEstimados: twin.confidence?.estimatedParameters || [],
    parametrosIndividualizados: twin.confidence?.individualizedParameters || [],
    pseudoProgressionApplicable: immunotherapyActive,
    pseudoProgressionIndex: immunotherapyActive ? pseudoprogression.ppi : null,
    pseudoProgressionClassification: pseudoprogression.classification,
    pseudoProgressionConfidence: pseudoprogression.confidence,
    pseudoProgressionJustification: pseudoprogression.justification,
    viableTumorVolume90d: round(distributions.viableTumor?.expected, 2),
    inflammatoryVolume90d: round(distributions.inflammatoryMass?.expected, 2),
    observedVolume90d: round(distributions.observedVolume?.expected, 2),
    pseudoProgressionDeltas: {
      viableTumorPercent: pseudoprogression.deltas?.viableTumorPercent ?? null,
      inflammatoryPercent: pseudoprogression.deltas?.inflammatoryPercent ?? null,
      observedPercent: pseudoprogression.deltas?.observedPercent ?? null,
      ctDnaPercent: pseudoprogression.deltas?.ctDnaPercent ?? null
    },
    predictionDistributions: distributions,
    confidenceBreakdown: confidenceBreakdown(twin.confidence, distributions.observedVolume, result.trajectories.length),
    sensitivityAnalysis: sensitivity?.ranked || [],
    uncertaintySources: uncertaintyPropagation?.propagatedSources || [],
    therapeuticWindow: therapeuticWindow(benefit, toxicity),
    therapeuticComparisonStatus,
    therapeuticBenefitDefinition: "Comparação volumétrica modelada entre o cenário de referência sem tratamento e o cenário tratado aos 90 dias, normalizada pelo volume observado inicial; pode exceder 100% quando o contrafactual cresce. Não equivale a eficácia clínica, ORR, PFS, OS ou ganho clínico validado.",
    toxicityScoreDefinition: "Escore interno de toxicidade do modelo (0-100). Não é probabilidade de evento adverso nem graduação CTCAE.",
    volumeMethodology: "Volumes em cm3 são estados matemáticos do modelo. Não equivalem automaticamente à soma de diâmetros RECIST 1.1 nem classificam resposta radiológica.",
    counterfactualMethod: "O braço sem tratamento usa uma calibração heurística rastreável para impedir regressão espontânea não sustentada. Esta calibração não constitui história natural validada.",
    treatments: treatments.map((item) => ({
      code: item.code,
      name: item.name,
      category: item.category,
      indication: item.indication,
      biomarkers: item.biomarkerLabels || [],
      risk: item.risk,
      timeToEffect: item.timeToEffect,
      sourceKind: item.sourceKind || "curated",
      catalogVersion: item.catalogVersion || null,
      validationStatus: item.validationStatus || null,
      reviewStatus: item.reviewStatus || null,
      regulatoryStatus: item.regulatoryStatus || null,
      clinicalEvidenceLevel: item.clinicalEvidenceLevel || null,
      modelEvidenceLevel: item.modelEvidenceLevel || null,
      evidenceSources: item.evidenceSources || [],
      offLabel: Boolean(item.offLabel),
      experimental: Boolean(item.experimental),
      baseTreatmentCode: item.baseTreatmentCode || null
    }))
  };
}

function distributionFromPoint(point, prefix, unit) {
  if (!point) return null;
  return {
    expected: round(point[`${prefix}_p50`], 2),
    ci95: {
      lower: round(point[`${prefix}_p2_5`] ?? point[`${prefix}_p5`], 2),
      upper: round(point[`${prefix}_p97_5`] ?? point[`${prefix}_p95`], 2)
    },
    percentiles: {
      p10: round(point[`${prefix}_p10`], 2),
      p50: round(point[`${prefix}_p50`], 2),
      p90: round(point[`${prefix}_p90`], 2)
    },
    unit,
    method: "monte_carlo_envelope"
  };
}

function roundDistribution(distribution, unit, method) {
  if (!distribution) return null;
  return {
    expected: round(distribution.expected, 2),
    ci95: { lower: round(distribution.ci95.lower, 2), upper: round(distribution.ci95.upper, 2) },
    percentiles: {
      p10: round(distribution.percentiles.p10, 2),
      p50: round(distribution.percentiles.p50, 2),
      p90: round(distribution.percentiles.p90, 2)
    },
    sampleSize: distribution.sampleSize,
    unit,
    method
  };
}

function timelineItem(day, point, baseline) {
  const volume = round(point?.c_p50, 2);
  const deltaPercent = percentChange(baseline, volume);
  return {
    label: day === 0 ? "Hoje" : `${day}d`,
    volume,
    deltaPercent,
    color: deltaPercent == null ? "laranja" : deltaPercent <= -30 ? "verde" : deltaPercent < 0 ? "amarelo" : deltaPercent === 0 ? "laranja" : "vermelho",
    distribution: distributionFromPoint(point, "observed", "cm3") || distributionFromPoint(point, "c", "cm3")
  };
}

function confidenceBreakdown(confidence = {}, observedDistribution = null, sampleSize = 0) {
  const simulationConfidence = monteCarloConcentration(observedDistribution, sampleSize);
  return [
    ["Qualidade dos dados", confidence.DataQuality],
    ["Completude clínica", confidence.ClinicalConfidence],
    ["Estabilidade matemática", confidence.MathematicalConfidence],
    ["Concentração da distribuição Monte Carlo", simulationConfidence],
    ["Completude do modelo", confidence.ModelCompleteness]
  ].map(([label, item]) => ({ label, score: Number.isFinite(Number(item?.score)) ? Number(item.score) : null, explanation: item?.explanation || "Não disponível" }));
}

function monteCarloConcentration(distribution, sampleSize) {
  const expected = Number(distribution?.expected);
  const lower = Number(distribution?.ci95?.lower);
  const upper = Number(distribution?.ci95?.upper);
  if (![expected, lower, upper].every(Number.isFinite)) {
    return { score: null, explanation: "Distribuição Monte Carlo não disponível." };
  }
  const relativeWidth = Math.max(0, upper - lower) / Math.max(Math.abs(expected), 1);
  const score = Math.round(clamp(100 / (1 + relativeWidth), 0, 100));
  return {
    score,
    explanation: `${sampleSize} trajetórias executadas; largura relativa do IC95%=${round(relativeWidth, 2)}. Este índice mede concentração numérica, não acurácia clínica.`
  };
}

function literatureSummary(treatments) {
  if (treatments.length !== 1) {
    return {
      orr: null,
      pfs: null,
      os: null,
      note: treatments.length > 1
        ? "Evidência do regime combinado não cadastrada. ORR, PFS e OS dos componentes não foram promediados, pois isso não representa o desfecho da combinação."
        : "Nenhum regime terapêutico foi selecionado para consulta de evidência."
    };
  }
  const treatment = treatments[0];
  if (!treatment.evidenceReference) {
    return {
      orr: null,
      pfs: null,
      os: null,
      source: null,
      note: "ORR, PFS e OS não exibidos: o regime ainda não possui estudo, população, versão e identificador bibliográfico rastreáveis no registro científico."
    };
  }
  return {
    orr: finiteOrNull(treatment.orr),
    pfs: finiteOrNull(treatment.pfsMonths),
    os: finiteOrNull(treatment.osMonths),
    source: treatment.evidenceReference,
    note: "Valores de referência do único regime cadastrado; não são predições individuais e dependem da população e do estudo de origem."
  };
}

function sampleBoundedNormal(mean, sigma, count, seed, min, max) {
  const random = seededRandom(seed);
  return Array.from({ length: count }, () => clamp(mean + gaussian(random) * sigma, min, max));
}

function pointAt(points, day) {
  if (!points?.length) return null;
  return points.reduce((closest, point) => Math.abs(Number(point.t) - day) < Math.abs(Number(closest.t) - day) ? point : closest, points[0]);
}

function percentChange(initial, final) {
  if (!Number.isFinite(initial) || !Number.isFinite(final) || Math.abs(initial) < 1e-9) return null;
  return round(((final - initial) / initial) * 100, 1);
}

function relativeHeight(value, baseline) {
  if (!Number.isFinite(value) || !Number.isFinite(baseline) || baseline <= 0) return 0;
  return clamp(Math.round((value / baseline) * 100), 2, 100);
}

function therapeuticWindow(benefit, toxicity) {
  if (!Number.isFinite(benefit) || !Number.isFinite(toxicity)) return "Não disponível";
  return `Diferença volumétrica modelada de ${round(benefit, 1)}% versus escore interno de toxicidade ${round(toxicity, 1)}/100. As escalas não são equivalentes e não formam uma relação de eficácia-risco clinicamente validada.`;
}

function comparisonStatus(distribution) {
  const lower = Number(distribution?.ci95?.lower);
  const upper = Number(distribution?.ci95?.upper);
  if (!Number.isFinite(lower) || !Number.isFinite(upper)) return "não disponível";
  if (lower <= 0 && upper >= 0) return "inconclusiva: o IC95% inclui ausência de diferença";
  if (upper < 0) return "diferença negativa no modelo: maior volume no braço tratado";
  return "diferença positiva no modelo: menor volume no braço tratado, sem validação clínica";
}

function buildDeterministicInterpretation({
  observedVolume,
  viableTumor,
  inflammatoryMass,
  therapeuticBenefit,
  therapeuticComparisonStatus,
  toxicity,
  pseudoprogression,
  immunotherapyActive
}) {
  const observed = describeDistribution("volume observado modelado", observedVolume);
  const viable = describeDistribution("volume tumoral viável modelado", viableTumor);
  const inflammatory = describeDistribution("massa inflamatória modelada", inflammatoryMass);
  const benefit = describeDistribution("diferença volumétrica modelada versus o cenário de referência", therapeuticBenefit);
  const toxicityText = describeDistribution("escore interno de toxicidade", toxicity);
  const pseudo = immunotherapyActive
    ? `O PPI é um sinal computacional exploratório: ${pseudoprogression.classification}, com confiança ${pseudoprogression.confidence}. Não confirma pseudoprogressão ou progressão.`
    : "O PPI não se aplica porque não há imunoterapia ativa na simulação.";
  return `Em 90 dias, ${observed}; ${viable}; ${inflammatory}. A comparação tratada versus sem tratamento estima ${benefit} e é classificada como ${therapeuticComparisonStatus}. O ${toxicityText}. ${pseudo}`;
}

function describeDistribution(label, distribution) {
  if (!distribution || !Number.isFinite(Number(distribution.expected))) return `${label} não disponível`;
  const unit = distribution.unit === "/100" ? "/100" : distribution.unit;
  const lower = distribution.ci95?.lower ?? "ND";
  const upper = distribution.ci95?.upper ?? "ND";
  return `${label} em ${distribution.expected}${unit === "%" ? "%" : ` ${unit}`} (IC95% ${lower}-${upper}${unit === "%" ? "%" : ` ${unit}`})`;
}

function finiteOrNull(value) {
  if (value == null || value === "") return null;
  const numeric = Number(value);
  return Number.isFinite(numeric) ? round(numeric, 1) : null;
}

function unique(values) {
  return [...new Set(values.filter(Boolean))].slice(0, 8);
}

function round(value, digits = 2) {
  const numeric = Number(value);
  return Number.isFinite(numeric) ? Number(numeric.toFixed(digits)) : null;
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}
