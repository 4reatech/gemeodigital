export function computeConfidenceEngine({ parameters = {}, metrics = {}, biomarkerEngine = {}, documents = [], exams = [], model = null, simulation = null }) {
  const dataQuality = scoreDataQuality(biomarkerEngine, documents, exams);
  const clinical = scoreClinicalCompleteness(parameters);
  const mathematical = scoreMathematicalConfidence(parameters, model);
  const simulationConfidence = scoreSimulationConfidence(simulation);
  const modelCompleteness = scoreModelCompleteness(parameters, metrics);
  const overall = Math.round(
    dataQuality.score * 0.24 +
    clinical.score * 0.22 +
    mathematical.score * 0.18 +
    simulationConfidence.score * 0.18 +
    modelCompleteness.score * 0.18
  );
  return {
    score: overall,
    zone: zoneFromScore(overall),
    calibrationStage: metrics.calibrationStage || "insuficiente",
    ClinicalConfidence: clinical,
    MathematicalConfidence: mathematical,
    SimulationConfidence: simulationConfidence,
    DataQuality: dataQuality,
    ModelCompleteness: modelCompleteness,
    OverallConfidence: {
      score: overall,
      zone: zoneFromScore(overall),
      explanation: "Combinacao ponderada de qualidade dos dados, completude clínica, estabilidade matematica, variância de simulação e completude do modelo."
    },
    individualizedParameters: Object.entries(parameters)
      .filter(([, value]) => value && typeof value === "object" && !value.estimated && value.value != null)
      .map(([key]) => key),
    estimatedParameters: Object.entries(parameters)
      .filter(([, value]) => value && typeof value === "object" && (value.estimated || value.value == null))
      .map(([key]) => key),
    realDataSources: {
      documents: documents.length,
      exams: exams.length
    },
    version: "clinical-confidence-v1.0.0"
  };
}

function scoreDataQuality(biomarkerEngine, documents, exams) {
  const engineScore = Number(biomarkerEngine?.quality?.score);
  const sourceScore = Math.min(100, documents.length * 10 + exams.length * 14);
  const score = Number.isFinite(engineScore) ? Math.round(engineScore * 0.75 + sourceScore * 0.25) : sourceScore;
  return {
    score,
    zone: zoneFromScore(score),
    explanation: biomarkerEngine?.quality?.explanation || `${documents.length} documentos e ${exams.length} exames disponíveis.`
  };
}

function scoreClinicalCompleteness(parameters) {
  const required = ["V0", "r", "E0", "NLR", "CrCl", "BSA", "albumin", "platelets"];
  const present = required.filter((key) => parameters[key]?.value != null).length;
  const score = Math.round((present / required.length) * 100);
  return {
    score,
    zone: zoneFromScore(score),
    explanation: `${present}/${required.length} grupos clínicos essenciais presentes.`
  };
}

function scoreMathematicalConfidence(parameters, model) {
  const numeric = ["r", "K", "delta", "alpha", "eta", "mu", "rho", "betaInflammation", "gammaInflammation"]
    .filter((key) => Number.isFinite(Number(parameters[key]?.value)));
  let score = Math.round((numeric.length / 9) * 100);
  const initialState = model?.initialState || [];
  if (!Array.isArray(initialState) || initialState.length < 3) score -= 18;
  if (Number(parameters.r?.value) <= 0 || Number(parameters.K?.value) <= 0) score -= 25;
  score = clamp(score, 0, 100);
  return {
    score,
    zone: zoneFromScore(score),
    explanation: `${numeric.length}/9 parametros dinamicos numericos e estado ${initialState.length >= 3 ? "compatível com T/M/I" : "incompleto"}.`
  };
}

function scoreSimulationConfidence(simulation) {
  if (!simulation) return { score: 62, zone: "amarelo", explanation: "Simulação ainda não executada nesta avaliação; score baseado em prontidão do modelo." };
  const points = Array.isArray(simulation.trajectory_data) ? simulation.trajectory_data : [];
  const last = points.at(-1) || {};
  const spread = Number(last.c_p90) && Number(last.c_p10) ? (Number(last.c_p90) - Number(last.c_p10)) / Math.max(1, Number(last.c_p50 || last.c_p90)) : 0.35;
  const score = clamp(Math.round(100 - spread * 100), 10, 96);
  return { score, zone: zoneFromScore(score), explanation: `Dispersao percentilica final estimada em ${(spread * 100).toFixed(1)}%.` };
}

function scoreModelCompleteness(parameters, metrics) {
  const modelKeys = ["M0", "ctDNA", "ctDNA_delta", "SIRI", "IAMT", "LDH_baseline"];
  const present = modelKeys.filter((key) => parameters[key]?.value != null).length;
  const zScoreBonus = metrics?.dominantZScore ? 8 : 0;
  const score = clamp(Math.round((present / modelKeys.length) * 92 + zScoreBonus), 0, 100);
  return {
    score,
    zone: zoneFromScore(score),
    explanation: `${present}/${modelKeys.length} parâmetros avançados disponíveis; Z-score dominante ${metrics?.dominantZScore ? "presente" : "ausente"}.`
  };
}

function zoneFromScore(score) {
  if (score >= 80) return "verde";
  if (score >= 60) return "amarelo";
  if (score >= 40) return "laranja";
  return "vermelho";
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, Number(value)));
}
