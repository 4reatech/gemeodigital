import db from "../../config/db.js";
import { env } from "../../config/env.js";
import logger from "../../config/logger.js";
import {
  calibrationStage,
  dominantLearningFactors,
  extractLearningFeatures,
  learningConfidence,
  observedLearningLabel,
  predictLearningRisk,
  trainLearningProfile
} from "../../engine/patientLearning.js";

function json(value) {
  return JSON.stringify(value ?? {});
}

function parseJson(value, fallback = {}) {
  if (!value) return fallback;
  if (typeof value === "string") {
    try {
      return JSON.parse(value);
    } catch {
      return fallback;
    }
  }
  return value;
}

async function ensureProfile(patientId) {
  const existing = await db("patient_learning_profiles").where({ patient_id: patientId }).first();
  if (existing) return existing;
  const [created] = await db("patient_learning_profiles")
    .insert({
      patient_id: patientId,
      weights: json({}),
      feature_stats: json({}),
      last_prediction: json({}),
      calibration_stage: "insuficiente"
    })
    .returning("*");
  return created;
}

async function explainWithLocalAI({ patient, snapshot, profile, prediction, dominantFactors, trainingCount, label, loss }) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), env.OLLAMA_TIMEOUT_MS);
  try {
    const prompt = `Voce e a IA local do Gemeo Digital Oncologico. Explique, em portugues brasileiro, o que o modelo de aprendizado online acabou de aprender sobre este paciente. Nao prescreva condutas. Responda em JSON valido com {"resumo":string,"fatores":string[],"confianca":string}.

Paciente: ${patient.name}
Tipo tumoral: ${patient.tumor_type}
Linha: ${patient.treatment_line || "nao informada"}
Snapshot: NLR=${snapshot.nlr}, DeltaNLR=${snapshot.delta_nlr}, IAMT=${snapshot.iamt}, SIRI=${snapshot.siri}, nivel=${snapshot.overall_alert_level}
Treinos acumulados: ${trainingCount}
Rotulo observado para treino: ${label == null ? "sem rotulo ainda" : label}
Perda do treino: ${loss == null ? "nao aplicavel" : Number(loss).toFixed(4)}
Probabilidade predita de risco biologico composto: ${(prediction.probability * 100).toFixed(1)}%
Fatores dominantes: ${dominantFactors.map((f) => `${f.name}=${f.contribution.toFixed(3)}`).join(", ")}
Estagio: ${profile.calibration_stage}`;

    const response = await fetch(`${env.OLLAMA_BASE_URL.replace(/\/$/, "")}/api/generate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: controller.signal,
      body: JSON.stringify({
        model: env.OLLAMA_MODEL,
        stream: false,
        prompt,
        options: { temperature: 0.1 }
      })
    });

    if (!response.ok) return null;
    const body = await response.json();
    const text = String(body.response || "").trim();
    const match = text.match(/\{[\s\S]*\}/);
    if (!match) return text.slice(0, 700);
    const parsed = JSON.parse(match[0]);
    return String(parsed.resumo || text).slice(0, 700);
  } catch (error) {
    logger.warn("Local AI learning explanation unavailable", { message: error.message });
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

export async function learnFromSnapshot(patient, snapshot) {
  if (!patient || !snapshot) return null;
  let profile = await ensureProfile(patient.id);
  const previous = await db("biomarker_snapshots")
    .where({ patient_id: patient.id })
    .whereNot({ id: snapshot.id })
    .orderBy("calculated_at", "desc")
    .first();

  let trainingResult = null;
  let label = null;
  let trainedOnPreviousFeatures = null;

  if (previous) {
    label = observedLearningLabel(snapshot);
    trainedOnPreviousFeatures = extractLearningFeatures(previous);
    trainingResult = trainLearningProfile(profile, trainedOnPreviousFeatures, label);
    profile = {
      ...profile,
      weights: trainingResult.weights,
      bias: trainingResult.bias,
      training_count: Number(profile.training_count || 0) + 1,
      last_trained_snapshot_id: previous.id,
      calibration_stage: calibrationStage(Number(profile.training_count || 0) + 1)
    };

    await db("patient_learning_events").insert({
      patient_id: patient.id,
      biomarker_snapshot_id: snapshot.id,
      previous_snapshot_id: previous.id,
      event_type: "online_update",
      features: json(trainedOnPreviousFeatures),
      label,
      prediction_probability: trainingResult.predictionProbability,
      loss: trainingResult.loss,
      weight_delta: json(trainingResult.weightDelta)
    });
  }

  const currentFeatures = extractLearningFeatures(snapshot);
  const prediction = predictLearningRisk(currentFeatures, profile);
  const factors = dominantLearningFactors(currentFeatures, prediction.weights);
  const trainingCount = Number(profile.training_count || 0);
  const confidence = learningConfidence(trainingCount);
  const lastPrediction = {
    probability: Number(prediction.probability.toFixed(6)),
    score: Number(prediction.score.toFixed(6)),
    confidence,
    factors,
    features: currentFeatures,
    snapshot_id: snapshot.id,
    calculated_at: new Date().toISOString()
  };

  const persistedStage = calibrationStage(trainingCount);
  const profileForAi = { ...profile, calibration_stage: persistedStage };
  const aiSummary = await explainWithLocalAI({
    patient,
    snapshot,
    profile: profileForAi,
    prediction,
    dominantFactors: factors,
    trainingCount,
    label,
    loss: trainingResult?.loss
  });

  const [updated] = await db("patient_learning_profiles")
    .where({ patient_id: patient.id })
    .update({
      weights: json(prediction.weights),
      bias: profile.bias ?? 0,
      training_count: trainingCount,
      last_trained_snapshot_id: profile.last_trained_snapshot_id || null,
      last_prediction: json(lastPrediction),
      ai_summary: aiSummary || profile.ai_summary || null,
      ai_model: aiSummary ? env.OLLAMA_MODEL : profile.ai_model || null,
      calibration_stage: persistedStage,
      updated_at: db.fn.now()
    })
    .returning("*");

  await db("patient_learning_events").insert({
    patient_id: patient.id,
    biomarker_snapshot_id: snapshot.id,
    previous_snapshot_id: previous?.id || null,
    event_type: "prediction",
    features: json(currentFeatures),
    label: null,
    prediction_probability: prediction.probability,
    loss: null,
    weight_delta: json({}),
    ai_summary: aiSummary
  });

  return updated;
}

export async function learningProfile(patientId) {
  const profile = await ensureProfile(patientId);
  return {
    ...profile,
    weights: parseJson(profile.weights),
    feature_stats: parseJson(profile.feature_stats),
    last_prediction: parseJson(profile.last_prediction),
    confidence: learningConfidence(Number(profile.training_count || 0))
  };
}

export async function learningEvents(patientId, limit = 20) {
  return db("patient_learning_events")
    .where({ patient_id: patientId })
    .orderBy("created_at", "desc")
    .limit(limit);
}
