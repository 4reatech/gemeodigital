import { describe, expect, test } from "@jest/globals";
import { runMonteCarlo } from "../../src/engine/montecarlo.js";
import { buildPseudoprogressionAssessment, chooseVolume } from "../../src/modules/simulation/digitalTwin.js";
import { buildPersistedResultSummary } from "../../src/modules/simulation/resultSummary.js";
import { seedFromFingerprint, simulationFingerprint } from "../../src/modules/simulation/reproducibility.js";
import { auditSimulation } from "../../src/modules/simulation/simulationAudit.js";

const model = {
  initialState: [90, 10, 80],
  ode: {
    model_type: "pseudo_progression_v1",
    r: 0.025,
    K: 1000,
    delta: 0.0001,
    sigma: 1,
    rho: 0.05,
    eta: 75,
    mu: 0.01,
    alpha: 0.0003,
    betaInflammation: 0.015,
    gammaInflammation: 0.08,
    inflammationEta: 75,
    inflammationImmuneFeedback: 0.012
  }
};

const confidence = {
  score: 82,
  zone: "verde",
  estimatedParameters: [],
  individualizedParameters: ["V0", "r"],
  DataQuality: { score: 90, explanation: "Dados seriados" },
  ClinicalConfidence: { score: 82, explanation: "Perfil completo" },
  MathematicalConfidence: { score: 88, explanation: "Integração estável" },
  SimulationConfidence: { score: 84, explanation: "Variância controlada" },
  ModelCompleteness: { score: 86, explanation: "Modelo completo" }
};

const treatment = {
  code: "immuno_test",
  name: "Imunoterapia teste",
  category: "immunotherapy",
  indication: "Cenário de teste",
  biomarkerLabels: ["PD-L1"],
  risk: "medio",
  timeToEffect: "4 semanas",
  organsRisk: ["Fígado"],
  monitor: ["Hemograma"],
  orr: 45,
  pfsMonths: 9,
  osMonths: 22
};

function twin(timestamp = "2026-01-01T00:00:00.000Z") {
  return {
    patient: { id: "patient-1", ecog: 0 },
    clinicalProfile: { cancerGroup: "pulmao", subtype: "cpnpc", markers: {} },
    parameters: {
      V0: { value: 100, estimated: false, timestamp },
      M0: { value: 10, estimated: false, timestamp }
    },
    model,
    metrics: { nlr: { value: 2 }, siri: { value: 0.7 } },
    evidenceSummary: { documents: 3, exams: 2 },
    confidence,
    treatmentProjection: {
      selected: [treatment],
      stc: 0.32,
      bliss: null,
      warnings: []
    }
  };
}

describe("RFC-003 simulation consistency", () => {
  test("uses the most recent clinically dated tumor volume", () => {
    const baseline = { value: 17.2, date: "2026-01-01", source: "baseline", estimated: false };
    const current = { value: 12.8, date: "2026-02-01", source: "current", estimated: false };
    expect(chooseVolume([current, baseline])).toEqual({ ...current, note: "" });
  });

  test("fingerprint ignores volatile timestamps and derives the same seed", () => {
    const input = { patientId: "patient-1", n: 100, horizonDays: 90, stepHours: 12, parameterSigmas: { r: 0.001 } };
    const first = simulationFingerprint({ ...input, twin: twin("2026-01-01T00:00:00.000Z") });
    const second = simulationFingerprint({ ...input, twin: twin("2026-06-01T12:00:00.000Z") });
    expect(second).toBe(first);
    expect(seedFromFingerprint(second)).toBe(seedFromFingerprint(first));
  });

  test("same seed produces identical trajectories and sampled parameters", () => {
    const input = { initialState: model.initialState, params: model.ode, n: 120, horizonDays: 30, stepHours: 12, sigmas: { r: 0.001, delta: 0.00002 }, seed: 81234 };
    const first = runMonteCarlo(input);
    const second = runMonteCarlo(input);
    expect(second.envelope).toEqual(first.envelope);
    expect(second.sampledParameters).toEqual(first.sampledParameters);
  });

  test("persisted summary exposes uncertainty and passes the automatic audit", () => {
    const simulation = runMonteCarlo({
      initialState: model.initialState,
      params: model.ode,
      n: 160,
      horizonDays: 90,
      stepHours: 12,
      sigmas: { r: 0.001, delta: 0.00002, betaInflammation: 0.001 },
      seed: 44123
    });
    const baseline = runMonteCarlo({
      initialState: model.initialState,
      params: model.ode,
      n: 160,
      horizonDays: 90,
      stepHours: 12,
      sigmas: { r: 0.001, delta: 0.00002, betaInflammation: 0.001 },
      seed: 44140
    });
    const pseudo = buildPseudoprogressionAssessment({
      parameters: twin().parameters,
      metrics: twin().metrics,
      confidence,
      treatmentProjection: twin().treatmentProjection,
      model,
      envelope: simulation.envelope,
      baselineEnvelope: baseline.envelope
    });
    const summary = buildPersistedResultSummary({
      twin: twin(),
      result: simulation,
      baselineResult: baseline,
      pseudoprogression: pseudo,
      ppiSamples: Array(160).fill(pseudo.ppi),
      narrative: { text: "Resultado calculado a partir da distribuição Monte Carlo.", provider: "test" },
      sensitivity: { ranked: [] },
      uncertaintyPropagation: { propagatedSources: ["test"] },
      seed: 44123,
      horizonDays: 90
    });
    const fingerprint = simulationFingerprint({
      patientId: "patient-1",
      twin: twin(),
      n: 160,
      horizonDays: 90,
      stepHours: 12,
      parameterSigmas: { r: 0.001, delta: 0.00002, betaInflammation: 0.001 }
    });
    const audit = auditSimulation({
      resultSummary: summary,
      trajectory: simulation.envelope,
      baselineTrajectory: baseline.envelope,
      seed: 44123,
      fingerprint,
      engineVersion: "3.0.0-rfc003"
    });
    expect(summary.predictionDistributions.observedVolume.ci95.lower).toBeLessThanOrEqual(summary.observedVolume90d);
    expect(summary.predictionDistributions.observedVolume.ci95.upper).toBeGreaterThanOrEqual(summary.observedVolume90d);
    expect(summary.predictionDistributions.toxicity.unit).toBe("/100");
    expect(summary.version).toBe("persisted-simulation-result-v1.2.2");
    expect(summary.previsao).not.toBe("Resultado calculado a partir da distribuição Monte Carlo.");
    expect(summary.previsao).toContain("volume observado modelado");
    expect(summary.narrativaIa).not.toContain("Resultado calculado");
    expect(summary.confidenceBreakdown[3].explanation).toMatch(/trajetórias executadas/i);
    expect(summary.pseudoProgressionApplicable).toBe(true);
    expect(summary.orrLiteratura).toBeNull();
    expect(summary.literatureEvidenceNote).toMatch(/não exibidos/i);
    expect(audit.status).toBe("passed");
    expect(audit.reportAllowed).toBe(true);
  });

  test("disables PPI without immunotherapy and never averages literature endpoints across treatments", () => {
    const nonImmunotherapyTwin = twin();
    nonImmunotherapyTwin.treatmentProjection = {
      ...nonImmunotherapyTwin.treatmentProjection,
      selected: [
        { ...treatment, code: "chemo_a", name: "Quimioterapia A", category: "chemotherapy", orr: 35, pfsMonths: 6, osMonths: 14 },
        { ...treatment, code: "chemo_b", name: "Quimioterapia B", category: "chemotherapy", orr: 55, pfsMonths: 10, osMonths: 20 }
      ]
    };
    const simulation = runMonteCarlo({
      initialState: model.initialState,
      params: model.ode,
      n: 40,
      horizonDays: 90,
      stepHours: 12,
      sigmas: { r: 0.001, delta: 0.00002 },
      seed: 77123
    });
    const baseline = runMonteCarlo({
      initialState: model.initialState,
      params: model.ode,
      n: 40,
      horizonDays: 90,
      stepHours: 12,
      sigmas: { r: 0.001, delta: 0.00002 },
      seed: 77140
    });
    const pseudo = buildPseudoprogressionAssessment({
      parameters: nonImmunotherapyTwin.parameters,
      metrics: nonImmunotherapyTwin.metrics,
      confidence,
      treatmentProjection: nonImmunotherapyTwin.treatmentProjection,
      model,
      envelope: simulation.envelope,
      baselineEnvelope: baseline.envelope
    });
    const summary = buildPersistedResultSummary({
      twin: nonImmunotherapyTwin,
      result: simulation,
      baselineResult: baseline,
      pseudoprogression: pseudo,
      ppiSamples: Array(40).fill(null),
      narrative: { text: "A IA afirmou um resultado incompatível.", provider: "test" },
      sensitivity: { ranked: [] },
      uncertaintyPropagation: { propagatedSources: ["test"] },
      seed: 77123,
      horizonDays: 90
    });
    const fingerprint = simulationFingerprint({
      patientId: "patient-1",
      twin: nonImmunotherapyTwin,
      n: 40,
      horizonDays: 90,
      stepHours: 12,
      parameterSigmas: { r: 0.001, delta: 0.00002 }
    });
    const audit = auditSimulation({
      resultSummary: summary,
      trajectory: simulation.envelope,
      baselineTrajectory: baseline.envelope,
      seed: 77123,
      fingerprint,
      engineVersion: "3.2.2-clinical-report-safety"
    });

    expect(pseudo.applicable).toBe(false);
    expect(summary.pseudoProgressionIndex).toBeNull();
    expect(summary.predictionDistributions.ppi).toBeNull();
    expect(summary.pseudoProgressionClassification).toMatch(/não aplicável/i);
    expect(summary.orrLiteratura).toBeNull();
    expect(summary.pfsMedianoMeses).toBeNull();
    expect(summary.osMedianoMeses).toBeNull();
    expect(summary.literatureEvidenceNote).toMatch(/não foram promediados/i);
    expect(summary.previsao).not.toContain("A IA afirmou");
    expect(summary.narrativaIa).not.toContain("A IA afirmou");
    expect(summary.previsao).toMatch(/PPI não se aplica/i);
    expect(audit.status).toBe("passed");

    const invalidUnitSummary = structuredClone(summary);
    invalidUnitSummary.predictionDistributions.toxicity.unit = "%";
    const invalidUnitAudit = auditSimulation({
      resultSummary: invalidUnitSummary,
      trajectory: simulation.envelope,
      baselineTrajectory: baseline.envelope,
      seed: 77123,
      fingerprint,
      engineVersion: "3.2.2-clinical-report-safety"
    });
    expect(invalidUnitAudit.status).toBe("failed");
    expect(invalidUnitAudit.errors.join(" ")).toMatch(/Unidade inválida para toxicity/i);

    const invalidLiteratureSummary = structuredClone(summary);
    invalidLiteratureSummary.orrLiteratura = 45;
    const invalidLiteratureAudit = auditSimulation({
      resultSummary: invalidLiteratureSummary,
      trajectory: simulation.envelope,
      baselineTrajectory: baseline.envelope,
      seed: 77123,
      fingerprint,
      engineVersion: "3.2.2-clinical-report-safety"
    });
    expect(invalidLiteratureAudit.status).toBe("failed");
    expect(invalidLiteratureAudit.errors.join(" ")).toMatch(/não podem ser obtidos pela média/i);

    const implausibleBaseline = structuredClone(baseline.envelope);
    const point90 = implausibleBaseline.reduce((closest, point) => (
      Math.abs(Number(point.t) - 90) < Math.abs(Number(closest.t) - 90) ? point : closest
    ), implausibleBaseline[0]);
    point90.c_p50 = implausibleBaseline[0].c_p50 * 0.1;
    const implausibleAudit = auditSimulation({
      resultSummary: summary,
      trajectory: simulation.envelope,
      baselineTrajectory: implausibleBaseline,
      seed: 77123,
      fingerprint,
      engineVersion: "3.2.2-clinical-report-safety"
    });
    expect(implausibleAudit.status).toBe("failed");
    expect(implausibleAudit.errors.join(" ")).toMatch(/regressão espontânea/i);
  });
});
