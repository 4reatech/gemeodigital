import db from "../../config/db.js";
import logger from "../../config/logger.js";
import { adaptiveZScore, confluenceAlertLevel, confluenceScore, overallAlertLevel } from "../../engine/alerts.js";
import { calcDeltaNLR, calcIAMT, calcLDHRate, calcNLR, calcSIRI, nlrAlertLevel, normalizeMinMax } from "../../engine/biomarkers.js";
import { pseudoProgressionSystemDerivatives } from "../../engine/odes.js";
import { runEKFStep } from "../../engine/kalman.js";
import { dirichletMean, evolveLambda, updateDirichletAlphas } from "../../engine/lambda.js";
import { learnFromSnapshot } from "../learning/service.js";
import { persistSimulation, stateParams } from "../simulation/service.js";
import { calculateTherapyInteraction } from "../therapies/service.js";

const betaByTumor = { pulmao: 1.2, melanoma: 1.1, renal: 1.0, colorretal: 0.9, mama: 0.8 };
const siriWeightsByTumor = {
  pulmao: { w1: 0.3, w2: 0.25, w3: 0.25, w4: 0.2 },
  melanoma: { w1: 0.25, w2: 0.3, w3: 0.25, w4: 0.2 },
  renal: { w1: 0.28, w2: 0.22, w3: 0.3, w4: 0.2 },
  default: { w1: 0.3, w2: 0.25, w3: 0.25, w4: 0.2 }
};

export function enqueueExamProcessing(examId) {
  setImmediate(() => {
    processExam(examId).catch((error) => logger.error("exam pipeline failed", { examId, error: error.message }));
  });
}

export async function processExam(examId) {
  const exam = await db("exams as e")
    .join("exam_types as et", "et.id", "e.exam_type_id")
    .where("e.id", examId)
    .select("e.*", "et.code as exam_type_code", "et.trust_weight")
    .first();
  if (!exam) throw new Error("exam not found");
  const patient = await db("patients").where({ id: exam.patient_id }).first();
  const state = await db("patient_state").where({ patient_id: exam.patient_id }).first();
  const history = await db("biomarker_snapshots").where({ patient_id: exam.patient_id }).orderBy("calculated_at", "desc").limit(20);

  try {
    const ekf = runExamEKF(state, exam);
    const biomarkers = await calculateBiomarkers(patient, exam, history);
    const zScores = calculateZScores(biomarkers, history);
    const cScore = confluenceScore(zScores, { nlr: 0.25, iamt: 0.3, siri: 0.25, ldhRate: 0.2 }, { nlr: 1.5, iamt: 1.5, siri: 1.5, ldhRate: 1.5 });
    const cLevel = confluenceAlertLevel(cScore, 0.5);
    const pFailure72h = await latestFailureProbability(exam.patient_id);
    const level = overallAlertLevel({ nlrLevel: biomarkers.nlrAlert, zLevel: Math.max(...Object.values(zScores).map((z) => Math.abs(z) >= 3.5 ? 3 : Math.abs(z) >= 2.5 ? 1 : 0)), confluenceLevel: cLevel, pFailure72h });

    const [snapshot] = await db("biomarker_snapshots")
      .insert({
        patient_id: exam.patient_id,
        exam_id: exam.id,
        nlr: biomarkers.nlr,
        delta_nlr: biomarkers.deltaNLR,
        nlr_alert_level: biomarkers.nlrAlert,
        ldh_rate: biomarkers.ldhRate,
        iamt: biomarkers.iamt,
        siri: biomarkers.siri,
        siri_weights: JSON.stringify(biomarkers.siriWeights),
        ekf_state: JSON.stringify({ stateVector: ekf.state, covariance: ekf.covariance, innovation: ekf.innovation }),
        z_scores: JSON.stringify(zScores),
        confluence_score: cScore,
        p_failure_72h: pFailure72h,
        overall_alert_level: level
      })
      .returning("*");

    await maybeProcessTherapyWeights(patient.id, snapshot.id, history, ekf);
    try {
      await learnFromSnapshot(patient, snapshot);
    } catch (error) {
      logger.warn("patient learning update failed", { patientId: patient.id, snapshotId: snapshot.id, error: error.message });
    }
    if (level >= 1) await createAlert(patient, snapshot, level, biomarkers, zScores, cScore, pFailure72h);

    await db("patient_state")
      .where({ patient_id: patient.id })
      .update({
        state_vector: JSON.stringify(ekf.state),
        p_matrix: JSON.stringify(ekf.covariance),
        model_version: "tumor_immune_pseudo_progression_v1",
        state_components: JSON.stringify({
          viableTumor: ekf.state[0],
          inflammatoryMass: ekf.state[1],
          immuneActivity: ekf.state[2],
          observedVolume: ekf.state[0] + ekf.state[1]
        }),
        updated_at: db.fn.now()
      });

    if (exam.exam_type_code === "tomografia" || (await shouldRefreshSimulation(patient.id))) {
      await persistSimulation(patient.id, { ...state, state_vector: ekf.state, p_matrix: ekf.covariance }, { n: 1000, horizonDays: 30, stepHours: 6 });
    }

    await db("exams").where({ id: examId }).update({ is_processed: true, processing_error: null, updated_at: db.fn.now() });
    return snapshot;
  } catch (error) {
    await db("exams").where({ id: examId }).update({ processing_error: error.message, updated_at: db.fn.now() });
    throw error;
  }
}

function runExamEKF(state, exam) {
  const params = stateParams(state);
  const current = normalizePseudoState(state.state_vector);
  const observation = observationFromExam(exam, current);
  const variance = Math.max(0.01, 1 - Number(exam.trust_weight));
  return runEKFStep({
    derivativeFn: pseudoProgressionSystemDerivatives,
    state: current,
    covariance: normalizePseudoMatrix(state.p_matrix, [[5, 0, 0], [0, 3, 0], [0, 0, 5]]),
    processNoise: normalizePseudoMatrix(state.q_matrix, [[0.05, 0, 0], [0, 0.03, 0], [0, 0, 0.05]]),
    measurementNoise: [[variance, 0], [0, variance]],
    measurementMatrix: measurementMatrixForExam(exam),
    measurement: observation,
    params,
    dt: 0.25
  });
}

function observationFromExam(exam, current) {
  const values = exam.values || {};
  const observedVolume = current[0] + current[1];
  if (exam.exam_type_code === "tomografia") return [Number(values.tumor_burden ?? values.volume ?? values.diameter ?? observedVolume), current[2]];
  if (exam.exam_type_code === "hemograma") return [observedVolume, Number(values.lymphocytes ?? current[2] * 20) / 20];
  if (exam.exam_type_code === "ctdna") return [Number(values.ctdna ?? current[0]), current[2]];
  return [observedVolume, current[2]];
}

function measurementMatrixForExam(exam) {
  if (exam.exam_type_code === "ctdna") return [[1, 0, 0], [0, 0, 1]];
  return [[1, 1, 0], [0, 0, 1]];
}

function normalizePseudoState(value) {
  const parsed = parseJson(value, []);
  if (Array.isArray(parsed) && parsed.length >= 3) return parsed.slice(0, 3).map((item) => Number(item) || 0);
  const observedVolume = Math.max(0.1, Number(parsed?.[0] ?? 100));
  const immune = Math.max(5, Number(parsed?.[1] ?? 80));
  const inflammatory = Math.max(0, observedVolume * 0.08);
  return [Math.max(0.1, observedVolume - inflammatory), inflammatory, immune];
}

function normalizePseudoMatrix(value, fallback) {
  const parsed = parseJson(value, fallback);
  if (Array.isArray(parsed) && parsed.length >= 3 && Array.isArray(parsed[0]) && parsed[0].length >= 3) {
    return parsed.slice(0, 3).map((row) => row.slice(0, 3).map((item) => Number(item) || 0));
  }
  if (Array.isArray(parsed) && parsed.length >= 2 && Array.isArray(parsed[0]) && parsed[0].length >= 2) {
    return [
      [Number(parsed[0][0]) || fallback[0][0], 0, 0],
      [0, fallback[1][1], 0],
      [0, 0, Number(parsed[1][1]) || fallback[2][2]]
    ];
  }
  return fallback;
}

function parseJson(value, fallback) {
  if (!value) return fallback;
  if (typeof value !== "string") return value;
  try {
    return JSON.parse(value);
  } catch {
    return fallback;
  }
}

async function calculateBiomarkers(patient, exam, history) {
  const values = exam.values || {};
  const previous = history[0] || {};
  const neutrophils = Number(values.neutrophils ?? 4000);
  const lymphocytes = Number(values.lymphocytes ?? 1500);
  const nlr = calcNLR(neutrophils, lymphocytes);
  const baselineNLR = Number(history.at(-1)?.nlr || previous.nlr || nlr);
  const deltaNLR = calcDeltaNLR(nlr, baselineNLR);
  const ldh = Number(values.ldh ?? previous.iamt ?? 250);
  const ldhRef = Number(values.ldh_ref ?? 250);
  const previousLDH = await latestPreviousLDH(patient.id, exam.id, ldh);
  const ldhRate = calcLDHRate(ldh, previousLDH.value, previousLDH.days);
  const beta = betaByTumor[patient.tumor_type] || 1;
  const iamt = calcIAMT(ldh, ldhRef, ldhRate, beta);
  const weights = siriWeightsByTumor[patient.tumor_type] || siriWeightsByTumor.default;
  const nlrNorm = normalizeMinMax(nlr, 0.5, 8);
  const pdL1Norm = normalizeMinMax(Number(values.pd_l1 ?? 50), 0, 100);
  const lymphocytesNorm = normalizeMinMax(lymphocytes, 400, 3500);
  const ctDNANorm = normalizeMinMax(Number(values.ctdna ?? 0), 0, 500);
  const siri = calcSIRI({ nlrNorm, pdL1Norm, lymphocytesNorm, ctDNANorm, weights });
  return { nlr, deltaNLR, nlrAlert: nlrAlertLevel(nlr, deltaNLR), ldhRate, iamt, siri, siriWeights: weights };
}

async function latestPreviousLDH(patientId, examId, fallback) {
  const row = await db("exams as e")
    .join("exam_types as et", "et.id", "e.exam_type_id")
    .where("e.patient_id", patientId)
    .whereNot("e.id", examId)
    .whereIn("et.code", ["ldh", "hemograma", "laboratorio_externo"])
    .whereRaw("e.values::text ilike ?", ['%"ldh"%'])
    .orderBy("e.collected_at", "desc")
    .select("e.values", "e.collected_at")
    .first();
  if (!row) return { value: fallback, days: 1 };
  return { value: Number(row.values.ldh || fallback), days: 1 };
}

function calculateZScores(biomarkers, history) {
  return ["nlr", "iamt", "siri"].reduce((acc, key) => {
    const values = history.map((row) => Number(row[key])).filter(Number.isFinite);
    const mean = values.length ? values.reduce((a, b) => a + b, 0) / values.length : biomarkers[key];
    const variance = values.length > 1 ? values.reduce((sum, value) => sum + (value - mean) ** 2, 0) / (values.length - 1) : 0;
    acc[key] = adaptiveZScore(biomarkers[key], mean, Math.sqrt(variance));
    return acc;
  }, { ldhRate: 0 });
}

async function latestFailureProbability(patientId) {
  const latest = await db("simulation_trajectories").where({ patient_id: patientId, is_latest: true }).first();
  if (!latest) return 0;
  const points = latest.trajectory_data || [];
  const critical = Math.max(...points.map((point) => Number(point.c_p95 || 0)), 1) * 1.1;
  const future = points.filter((point) => point.t * 24 <= 72);
  if (!future.length) return 0;
  return future.filter((point) => Number(point.c_p90 || 0) >= critical).length / future.length;
}

async function maybeProcessTherapyWeights(patientId, snapshotId, history, ekf) {
  const active = await db("patient_therapies as pt")
    .join("therapy_types as tt", "tt.id", "pt.therapy_type_id")
    .where({ "pt.patient_id": patientId, "pt.is_active": true })
    .select("pt.*", "tt.v", "tt.cl", "tt.emax", "tt.ec50", "tt.hill_n", "tt.toxicity_profile");
  if (!active.length) return;
  const alphas = active.map(() => 1);
  const prior = dirichletMean(alphas);
  const posteriorAlphas = updateDirichletAlphas(alphas, Number(history[0]?.ekf_state?.stateVector?.[0] || ekf.state[0]) - ekf.state[0], prior, 1);
  const posterior = dirichletMean(posteriorAlphas);
  const weights = evolveLambda({
    posteriorWeights: posterior,
    resistanceRhos: active.map((therapy) => Number(therapy.resistance_rho || 0)),
    exposureTimes: active.map(() => 1),
    doseFractions: active.map(() => 1)
  });
  const interaction = calculateTherapyInteraction(active);
  await db("therapy_weights").insert({
    patient_id: patientId,
    biomarker_snapshot_id: snapshotId,
    lambda_weights: JSON.stringify(Object.fromEntries(active.map((therapy, index) => [therapy.id, weights[index]]))),
    dirichlet_alphas: JSON.stringify(posteriorAlphas),
    bliss_index: interaction.bliss?.index ?? null,
    stc: interaction.stc
  });
}

async function createAlert(patient, snapshot, level, biomarkers, zScores, confluence, pFailure72h) {
  await db("alerts").insert({
    patient_id: patient.id,
    doctor_id: patient.doctor_id,
    biomarker_snapshot_id: snapshot.id,
    level,
    trigger_type: level === 3 ? "critical_projection_or_nlr" : level === 2 ? "confluence" : "adaptive_zscore",
    trigger_data: JSON.stringify({ biomarkers, zScores, confluence, pFailure72h }),
    clinical_context: buildAlertContext(level, biomarkers, pFailure72h)
  });
}

function buildAlertContext(level, biomarkers, pFailure72h) {
  if (level === 3) return `Alerta nível 3: NLR=${biomarkers.nlr.toFixed(2)}, IAMT=${biomarkers.iamt.toFixed(2)}, P_falencia_72h=${pFailure72h.toFixed(2)}.`;
  if (level === 2) return "Alerta nível 2: multiplos sinais moderados em confluencia estatistica.";
  return "Alerta nível 1: alteracao isolada acima do baseline individual.";
}

async function shouldRefreshSimulation(patientId) {
  const latest = await db("simulation_trajectories").where({ patient_id: patientId, is_latest: true }).orderBy("created_at", "desc").first();
  if (!latest) return true;
  return Date.now() - new Date(latest.created_at).getTime() > 3 * 24 * 60 * 60 * 1000;
}
