import db from "../../config/db.js";
import logger from "../../config/logger.js";
import { ApiError } from "../../middleware/errorHandler.js";
import { runMonteCarlo, summarizeSamples } from "../../engine/montecarlo.js";
import { explainPpiDecision } from "../science/explainability.js";
import { analyzeSensitivity } from "../science/sensitivity.js";
import { generateDigitalTwinNarrative } from "./aiNarrative.js";
import { buildPersistedResultSummary } from "./resultSummary.js";
import { checksum, seedFromFingerprint, SIMULATION_ENGINE_VERSION, simulationFingerprint } from "./reproducibility.js";
import { auditSimulation } from "./simulationAudit.js";
import { archiveCustomTreatmentProtocol, createCustomTreatmentProtocol } from "./customTreatmentProtocols.js";
import {
  buildDigitalTwinForPatient,
  buildPseudoprogressionAssessment,
  buildSimulationPayloadForAi,
  listAvailableSimulationTreatments
} from "./digitalTwin.js";

export async function getLatestSimulation(doctorId, patientId) {
  await assertPatient(doctorId, patientId);
  return db("simulation_trajectories").where({ patient_id: patientId, is_latest: true }).orderBy("created_at", "desc").first();
}

export async function getDigitalTwin(doctorId, patientId) {
  await assertPatient(doctorId, patientId);
  const twin = await buildDigitalTwinForPatient(doctorId, patientId);
  const latest = await getLatestSimulation(doctorId, patientId);
  return { ...twin, latestSimulation: latest || null };
}

export async function getAvailableTreatments(doctorId, patientId) {
  await assertPatient(doctorId, patientId);
  return listAvailableSimulationTreatments(doctorId, patientId);
}

export async function listSimulations(doctorId, patientId) {
  await assertPatient(doctorId, patientId);
  return db("simulation_trajectories").where({ patient_id: patientId }).orderBy("created_at", "desc");
}

export async function runSimulationForPatient(doctorId, patientId, options = {}) {
  await assertPatient(doctorId, patientId);
  const treatmentCodes = options.treatment_codes || options.treatmentCodes || [];
  const twin = await buildDigitalTwinForPatient(doctorId, patientId, { treatmentCodes });
  if (!twin) throw new ApiError(404, "PATIENT_NOT_FOUND", "Paciente não encontrado");
  if (twin.treatmentProjection.unavailable?.length) {
    throw new ApiError(
      400,
      "INCOMPATIBLE_TREATMENT",
      `Tratamento incompativel ou sem biomarcador confirmado: ${twin.treatmentProjection.unavailable.join(", ")}`
    );
  }
  const conflict = findTreatmentConflict(twin.treatmentProjection.selected || []);
  if (conflict) {
    throw new ApiError(400, "INCOMPATIBLE_TREATMENT_COMBINATION", conflict);
  }

  const params = twin.model.ode;
  const initialState = twin.model.initialState;
  const n = options.n || 1000;
  const horizonDays = options.horizonDays || 168;
  const stepHours = options.stepHours || 12;
  const uncertaintyPropagation = buildUncertaintyPropagation(twin, params, options.sigmas);
  const inputFingerprint = simulationFingerprint({
    patientId,
    twin,
    n,
    horizonDays,
    stepHours,
    parameterSigmas: uncertaintyPropagation.parameterSigmas
  });
  const reusable = await db("simulation_trajectories")
    .where({
      patient_id: patientId,
      input_fingerprint: inputFingerprint,
      engine_version: SIMULATION_ENGINE_VERSION,
      audit_status: "passed"
    })
    .orderBy("created_at", "desc")
    .first();
  if (reusable) {
    await db.transaction(async (trx) => {
      await trx("simulation_trajectories").where({ patient_id: patientId }).update({ is_latest: false });
      await trx("simulation_trajectories").where({ id: reusable.id }).update({ is_latest: true });
    });
    return { ...reusable, is_latest: true, reused: true };
  }

  const simulationSeed = seedFromFingerprint(inputFingerprint);
  // Common random numbers reduce Monte Carlo noise in the treated-vs-control contrast.
  const baselineSeed = simulationSeed;
  const previousSimulation = await db("simulation_trajectories")
    .where({ patient_id: patientId, is_latest: true })
    .orderBy("created_at", "desc")
    .first();
  const result = runMonteCarlo({
    initialState,
    params,
    n,
    horizonDays,
    stepHours,
    sigmas: uncertaintyPropagation.parameterSigmas,
    seed: simulationSeed
  });
  const baselineTwin = treatmentCodes.length
    ? await buildDigitalTwinForPatient(doctorId, patientId, { treatmentCodes: [] })
    : twin;
  const counterfactualCalibration = calibrateUntreatedCounterfactual(baselineTwin.model);
  const baselineResult = runMonteCarlo({
    initialState: baselineTwin.model.initialState,
    params: counterfactualCalibration.params,
    n,
    horizonDays,
    stepHours,
    sigmas: buildUncertaintyPropagation(baselineTwin, counterfactualCalibration.params, options.sigmas).parameterSigmas,
    seed: baselineSeed
  });
  const sensitivity = analyzeSensitivity({ initialState, params, horizonDays: Math.min(90, horizonDays), stepHours });

  const previousPpiCandidate = previousSimulation?.pseudoprogression_index == null
    ? null
    : Number(previousSimulation.pseudoprogression_index);
  const previousPpi = previousSimulation?.input_fingerprint
    && previousSimulation.input_fingerprint !== inputFingerprint
    && Number.isFinite(previousPpiCandidate)
    ? previousPpiCandidate
    : null;
  const ppiSamples = result.trajectories.map((trajectory) => buildPseudoprogressionAssessment({
    parameters: twin.parameters,
    metrics: twin.metrics,
    confidence: twin.confidence,
    treatmentProjection: twin.treatmentProjection,
    model: twin.model,
    envelope: trajectoryAsEnvelope(trajectory),
    previousPpi
  }).ppi);
  const expectedPpi = summarizeSamples(ppiSamples)?.expected ?? null;
  const pseudoprogression = buildPseudoprogressionAssessment({
    parameters: twin.parameters,
    metrics: twin.metrics,
    confidence: twin.confidence,
    treatmentProjection: twin.treatmentProjection,
    model: twin.model,
    envelope: result.envelope,
    baselineEnvelope: baselineResult.envelope,
    previousPpi,
    ppiOverride: expectedPpi
  });
  pseudoprogression.explainability = pseudoprogression.applicable
    ? explainPpiDecision(pseudoprogression, twin.parameters)
    : null;
  const pseudoRow = {
    trajectory_data: result.envelope,
    baseline_trajectory_data: baselineResult.envelope,
    horizon_days: horizonDays,
    pseudoprogression
  };
  const narrative = await generateDigitalTwinNarrative(
    buildSimulationPayloadForAi(twin, pseudoRow),
    { withTreatment: Boolean(treatmentCodes.length) }
  );
  const resultSummary = buildPersistedResultSummary({
    twin,
    result,
    baselineResult,
    pseudoprogression,
    ppiSamples,
    narrative,
    sensitivity,
    uncertaintyPropagation,
    seed: simulationSeed,
    horizonDays
  });
  const audit = auditSimulation({
    resultSummary,
    trajectory: result.envelope,
    baselineTrajectory: baselineResult.envelope,
    seed: simulationSeed,
    fingerprint: inputFingerprint,
    engineVersion: SIMULATION_ENGINE_VERSION
  });
  if (audit.status !== "passed") {
    logger.error("Simulation consistency audit failed", {
      patientId,
      inputFingerprint,
      seed: simulationSeed,
      errors: audit.errors,
      warnings: audit.warnings
    });
  }
  const parametersUsed = {
    source: "real_patient_documents_and_exams",
    clinicalProfile: twin.clinicalProfile,
    clinicalParameters: twin.parameters,
    modelParameters: twin.model,
    metrics: twin.metrics,
    confidence: twin.confidence,
    evidenceSummary: twin.evidenceSummary,
    treatmentProjection: twin.treatmentProjection,
    baselineTrajectoryData: baselineResult.envelope,
    counterfactualCalibration: {
      ...counterfactualCalibration,
      params: undefined
    },
    pseudoprogression,
    sensitivity,
    uncertaintyPropagation,
    scientificEvidence: twin.scientificEvidence,
    parameterProvenance: twin.parameterProvenance,
    biomarkerEngine: twin.biomarkerEngine,
    regulatoryMetadata: twin.regulatoryMetadata,
    aiNarrative: narrative,
    reproducibility: {
      engineVersion: SIMULATION_ENGINE_VERSION,
      inputFingerprint,
      simulationSeed,
      baselineSeed
    },
    resultSummary,
    audit
  };

  const [row] = await db.transaction(async (trx) => {
    await trx("simulation_trajectories").where({ patient_id: patientId }).update({ is_latest: false });
    return trx("simulation_trajectories")
      .insert({
      patient_id: patientId,
      trajectory_data: JSON.stringify(result.envelope),
      n,
      horizon_days: horizonDays,
      step_hours: stepHours,
      parameters_used: JSON.stringify(parametersUsed),
      pseudoprogression_index: pseudoprogression.ppi,
      pseudoprogression_classification: pseudoprogression.classification,
      pseudoprogression_confidence: pseudoprogression.confidence,
      viable_tumor_volume: pseudoprogression.projected.viableTumorVolume,
      inflammatory_volume: pseudoprogression.projected.inflammatoryVolume,
      observed_volume: pseudoprogression.projected.observedVolume,
      scientific_evidence: JSON.stringify(twin.scientificEvidence || {}),
      parameter_provenance: JSON.stringify(twin.parameterProvenance || {}),
      confidence_breakdown: JSON.stringify(twin.confidence || {}),
      sensitivity_analysis: JSON.stringify(sensitivity),
      uncertainty_propagation: JSON.stringify(uncertaintyPropagation),
      regulatory_metadata: JSON.stringify(twin.regulatoryMetadata || {}),
      simulation_seed: simulationSeed,
      baseline_seed: baselineSeed,
      input_fingerprint: inputFingerprint,
      engine_version: SIMULATION_ENGINE_VERSION,
      sampled_parameters: JSON.stringify({ treated: result.sampledParameters, baseline: baselineResult.sampledParameters }),
      result_summary: JSON.stringify(resultSummary),
      audit_result: JSON.stringify(audit),
      audit_status: audit.status,
      report_allowed: audit.reportAllowed,
      result_checksum: audit.resultChecksum,
      is_latest: true
    })
      .returning("*");
  });

  return row;
}

export async function createCustomTreatmentForPatient(doctorId, patientId, input) {
  return createCustomTreatmentProtocol(doctorId, patientId, input);
}

export async function archiveCustomTreatmentForPatient(doctorId, patientId, protocolId) {
  return archiveCustomTreatmentProtocol(doctorId, patientId, protocolId);
}

export async function reproduceSimulation(doctorId, patientId, simulationId) {
  await assertPatient(doctorId, patientId);
  const simulation = await db("simulation_trajectories").where({ id: simulationId, patient_id: patientId }).first();
  if (!simulation) throw new ApiError(404, "SIMULATION_NOT_FOUND", "Simulação não encontrada");
  await db.transaction(async (trx) => {
    await trx("simulation_trajectories").where({ patient_id: patientId }).update({ is_latest: false });
    await trx("simulation_trajectories").where({ id: simulationId }).update({ is_latest: true });
  });
  return { ...simulation, is_latest: true, reproduced: true };
}

function buildUncertaintyPropagation(twin, params, overrideSigmas) {
  if (overrideSigmas) {
    return {
      version: "uncertainty-propagation-v1.0.0",
      parameterSigmas: overrideSigmas,
      propagatedSources: ["manual_override"],
      explanation: "Incertezas informadas explicitamente na chamada da simulação."
    };
  }
  const dataQuality = Number(twin.confidence?.DataQuality?.score ?? twin.confidence?.score ?? 60);
  const extractionNoise = Math.max(0.06, (100 - dataQuality) / 250);
  const biomarkerMissing = Array.isArray(twin.biomarkerEngine?.missing) ? twin.biomarkerEngine.missing : [];
  const molecularPenalty = biomarkerMissing.some((key) => ["pd_l1", "ctdna"].includes(key)) ? 1.25 : 1;
  const customTreatmentApproximation = (twin.treatmentProjection?.selected || []).some((item) => item.sourceKind === "custom");
  const customTreatmentPenalty = customTreatmentApproximation ? 1.3 : 1;
  const parameterSigmas = {
    r: Math.max(0.0001, Number(params.r) * (0.08 + extractionNoise) * customTreatmentPenalty),
    delta: Math.max(0.00001, Number(params.delta) * (0.08 + extractionNoise) * customTreatmentPenalty),
    rho: Math.max(0.001, Number(params.rho) * (0.06 + extractionNoise) * customTreatmentPenalty),
    betaInflammation: Math.max(0.0005, Number(params.betaInflammation || 0.015) * (0.1 + extractionNoise) * molecularPenalty * customTreatmentPenalty),
    gammaInflammation: Math.max(0.001, Number(params.gammaInflammation || 0.08) * (0.08 + extractionNoise) * customTreatmentPenalty),
    alpha: Math.max(0.00001, Number(params.alpha || 0.0005) * (0.08 + extractionNoise) * customTreatmentPenalty)
  };
  return {
    version: "uncertainty-propagation-v1.0.0",
    parameterSigmas,
    propagatedSources: [
      "OCR",
      "PD-L1",
      "ctDNA",
      "tumor_volume",
      "text_extraction",
      "molecular_classification",
      ...(customTreatmentApproximation ? ["custom_treatment_approximation"] : [])
    ],
    dataQualityScore: dataQuality,
    missingBiomarkers: biomarkerMissing,
    customTreatmentApproximation,
    extractionNoise: Number(extractionNoise.toFixed(4)),
    explanation: "Incerteza paramétrica expandida por qualidade de OCR/extração, biomarcadores ausentes e classificação molecular parcial."
  };
}

function findTreatmentConflict(selected) {
  const groups = new Map();
  for (const treatment of selected) {
    const group = treatmentConflictGroup(treatment);
    if (!group) continue;
    if (groups.has(group)) {
      const previous = groups.get(group);
      if (group === "pd1_pdl1") {
        return `${treatment.name} e ${previous.name} sao alternativas de checkpoint PD-1/PD-L1; escolha apenas uma ou use um protocolo combinado cadastrado.`;
      }
      if (group === "kras_g12c") {
        return `${treatment.name} e ${previous.name} sao alternativas KRAS G12C; simule uma por vez.`;
      }
      return `${treatment.name} e ${previous.name} pertencem ao mesmo grupo terapêutico; simule uma alternativa por vez.`;
    }
    groups.set(group, treatment);
  }
  return "";
}

function treatmentConflictGroup(treatment) {
  const text = `${treatment.code || ""} ${treatment.name || ""} ${treatment.mechanism || ""} ${treatment.indication || ""}`.toLowerCase();
  if (/sotorasibe|adagrasibe|kras g12c/.test(text)) return "kras_g12c";
  if (/pembro|nivolumabe|atezolizumabe|durvalumabe|anti-pd-1|anti-pd-l1/.test(text) && !/ipilimumabe|ctla/.test(text)) return "pd1_pdl1";
  if (/osimertinibe|erlotinibe|gefitinibe|afatinibe|egfr/.test(text)) return "egfr_tki";
  if (/alectinibe|lorlatinibe|brigatinibe|crizotinibe|alk/.test(text)) return "alk_tki";
  return "";
}

export async function persistSimulation(patientId, state, options = {}) {
  const params = stateParams(state);
  const initialState = state.state_vector;
  const inputFingerprint = checksum({
    engineVersion: SIMULATION_ENGINE_VERSION,
    patientId,
    params,
    initialState,
    n: options.n || 1000,
    horizonDays: options.horizonDays || 30,
    stepHours: options.stepHours || 6,
    sigmas: options.sigmas || null
  });
  const simulationSeed = seedFromFingerprint(inputFingerprint);
  const result = runMonteCarlo({
    initialState,
    params,
    n: options.n || 1000,
    horizonDays: options.horizonDays || 30,
    stepHours: options.stepHours || 6,
    sigmas: options.sigmas || { r: params.r * 0.08, delta: params.delta * 0.08, rho: params.rho * 0.08 },
    seed: simulationSeed
  });
  await db("simulation_trajectories").where({ patient_id: patientId }).update({ is_latest: false });
  const [row] = await db("simulation_trajectories")
    .insert({
      patient_id: patientId,
      trajectory_data: JSON.stringify(result.envelope),
      n: options.n || 1000,
      horizon_days: options.horizonDays || 30,
      step_hours: options.stepHours || 6,
      parameters_used: JSON.stringify(params),
      simulation_seed: simulationSeed,
      input_fingerprint: inputFingerprint,
      engine_version: SIMULATION_ENGINE_VERSION,
      sampled_parameters: JSON.stringify({ treated: result.sampledParameters }),
      is_latest: true
    })
    .returning("*");
  return row;
}

function calibrateUntreatedCounterfactual(model) {
  const params = { ...model.ode };
  const [initialTumor, , initialImmune] = model.initialState || [];
  const tumor = Number(initialTumor);
  const immune = Number(initialImmune);
  const r = Number(params.r);
  const carryingCapacity = Number(params.K);
  const currentDelta = Number(params.delta);
  const growthPerCapita = r * (1 - tumor / carryingCapacity);
  const maximumBaselineDelta = Number.isFinite(growthPerCapita) && growthPerCapita > 0 && immune > 0
    ? Math.max(0.000001, (growthPerCapita * 0.2) / immune)
    : currentDelta;
  const calibratedDelta = Math.min(currentDelta, maximumBaselineDelta);
  params.delta = calibratedDelta;
  return {
    version: "untreated-counterfactual-calibration-v1.0.0",
    method: "internal_heuristic_net_growth_guard",
    evidenceLevel: "LEVEL_D",
    applied: calibratedDelta < currentDelta,
    originalDelta: currentDelta,
    calibratedDelta,
    maximumBaselineDelta,
    explanation: "Restrição heurística do contrafactual sem tratamento: a lise imune basal é limitada a 20% da pressão inicial de crescimento para evitar regressão espontânea não sustentada por evidência individual.",
    params
  };
}

function trajectoryAsEnvelope(trajectory) {
  return (trajectory || []).map((point) => ({
    t: point.t,
    c_p50: point.C,
    i_p50: point.I,
    tumor_p50: point.T,
    inflam_p50: point.M,
    observed_p50: point.V
  }));
}

export function stateParams(state) {
  return {
    model_type: "pseudo_progression_v1",
    r: Number(state.r),
    K: Number(state.k),
    delta: Number(state.delta),
    sigma: Number(state.sigma),
    rho: Number(state.rho),
    eta: Number(state.eta),
    mu: Number(state.mu),
    alpha: Number(state.alpha),
    betaInflammation: Number(state.beta_inflammation ?? 0.015),
    gammaInflammation: Number(state.gamma_inflammation ?? 0.08),
    inflammationEta: Number(state.inflammation_eta ?? state.eta ?? 75),
    inflammationImmuneFeedback: Number(state.inflammation_immune_feedback ?? 0.012)
  };
}

async function assertPatient(doctorId, patientId) {
  const patient = await db("patients").where({ id: patientId, doctor_id: doctorId }).first();
  if (!patient) throw new ApiError(404, "PATIENT_NOT_FOUND", "Paciente não encontrado");
  return patient;
}
