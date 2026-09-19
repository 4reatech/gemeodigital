import { describe, expect, test } from "@jest/globals";
import { runBiomarkerEngine } from "../../src/modules/science/biomarkerEngine.js";
import { computeConfidenceEngine } from "../../src/modules/science/confidenceEngine.js";
import { formulasForSimulation, getScientificFormula } from "../../src/modules/science/evidenceRegistry.js";
import { explainPpiDecision } from "../../src/modules/science/explainability.js";
import { generatePatientParameters } from "../../src/modules/science/parameterGenerator.js";
import { createParameterOptimizer } from "../../src/modules/science/parameterOptimizer.js";
import { analyzeSensitivity } from "../../src/modules/science/sensitivity.js";
import { buildPriorTreatmentContext } from "../../src/modules/simulation/priorTreatmentHistory.js";

describe("scientific readiness layer", () => {
  test("registry exposes versioned formulas with evidence levels", () => {
    const formulas = formulasForSimulation();
    expect(formulas.length).toBeGreaterThan(3);
    expect(getScientificFormula("FORMULA_PPI_V1")).toMatchObject({
      evidence_level: "LEVEL_D",
      version: "2.0.0-rfc003",
      validation_status: "explainable_smoothed_heuristic_not_clinically_validated"
    });
    expect(getScientificFormula("FORMULA_COUNTERFACTUAL_GUARD_V1")).toMatchObject({
      source_type: "Heuristic",
      evidence_level: "LEVEL_D",
      validation_status: "internal_counterfactual_safety_guard_not_clinically_validated"
    });
  });

  test("biomarker engine normalizes units and produces provenance", () => {
    const result = runBiomarkerEngine([
      { name: "Linfocitos", key: "lymphocytes", value: "1.2", unit: "10^3/uL", date: "2026-06-01", source: { type: "document", id: "doc1", file_name: "hemograma.pdf" } }
    ]);
    expect(result.normalizedEvidence[0].numeric).toBe(1200);
    expect(result.normalizedEvidence[0].provenance.file_name).toBe("hemograma.pdf");
    expect(result.quality.score).toBeGreaterThan(0);
  });

  test("parameter generator adds formula and provenance metadata", () => {
    const biomarkerEngine = runBiomarkerEngine([
      { name: "NLR", key: "nlr", value: 2.1, unit: "", date: "2026-06-01", source: { type: "exam", id: "exam1" } }
    ]);
    const generated = generatePatientParameters({
      profile: { cancerGroup: "pulmao", subtype: "cpnpc_adenocarcinoma" },
      biomarkerEngine,
      baseParameters: {
        NLR: { label: "NLR", value: 2.1, unit: "razao", source: "nlr", estimated: false },
        r: { label: "r", value: 0.03, unit: "por dia", source: "Ki-67", estimated: false }
      }
    });
    expect(generated.parameters.NLR.formula.formula_id).toBe("FORMULA_NLR_V1");
    expect(generated.parameters.r.strategy).toBe("NSCLCStrategy");
    expect(generated.parameterProvenance.NLR.confidence).toBeGreaterThan(0);
  });

  test("confidence engine returns decomposed confidence", () => {
    const confidence = computeConfidenceEngine({
      parameters: {
        V0: { value: 100, estimated: false },
        r: { value: 0.03, estimated: false },
        E0: { value: 1500, estimated: false },
        NLR: { value: 2, estimated: false },
        CrCl: { value: 90, estimated: false },
        BSA: { value: 1.8, estimated: false },
        albumin: { value: 4, estimated: false },
        platelets: { value: 200000, estimated: false }
      },
      metrics: { calibrationStage: "inicial" },
      biomarkerEngine: { quality: { score: 90, explanation: "ok" } },
      documents: [{}],
      exams: [{}],
      model: { initialState: [90, 10, 80] }
    });
    expect(confidence.OverallConfidence.score).toBeGreaterThan(0);
    expect(confidence.DataQuality.explanation).toBe("ok");
  });

  test("sensitivity analysis ranks parameter influence", () => {
    const params = { model_type: "pseudo_progression_v1", r: 0.025, K: 1000, delta: 0.0008, sigma: 1, rho: 0.05, eta: 75, mu: 0.01, alpha: 0.0003, betaInflammation: 0.015, gammaInflammation: 0.08, inflammationEta: 75, inflammationImmuneFeedback: 0.012 };
    const result = analyzeSensitivity({ initialState: [90, 10, 80], params, horizonDays: 10, stepHours: 12 });
    expect(result.ranked.length).toBeGreaterThan(0);
    expect(result.ranked[0].influencePercent).toBeGreaterThanOrEqual(0);
  });

  test("explainability maps PPI components to contributions", () => {
    const explanation = explainPpiDecision({
      ppi: 74,
      classification: "Sinal computacional que requer diferenciação entre pseudoprogressão e progressão",
      components: { biomarkerDropScore: 18, radiologicIncreaseScore: 16, viableTumorDropScore: 12, inflammationScore: 8, immuneActivityScore: 40 },
      deltas: {}
    }, {
      ctDNA_delta: { confidence: 80 },
      V0: { confidence: 70 },
      r: { confidence: 65 },
      M0: { confidence: 50 },
      SIRI: { confidence: 60 }
    });
    expect(explanation.contributions[0].value).toBeGreaterThan(0);
  });

  test("parameter optimizer is ready for future methods and can fill priors", () => {
    const optimizer = createParameterOptimizer();
    const result = optimizer.optimize({
      parameters: { betaInflammation: { value: null, confidence: 40, estimated: true } },
      priors: { betaInflammation: { value: 0.02, confidence: 35 } }
    });
    expect(result.parameters.betaInflammation.value).toBe(0.02);
    expect(optimizer.supported_future_methods).toContain("mcmc");
  });

  test("structured prior treatment history is evaluated per line with an auditable progression adjustment", () => {
    const context = buildPriorTreatmentContext({
      treatment_line: "3L+",
      previous_treatments: [
        { line_number: 1, regimen: "Regime A", discontinuation_reason: "Progressão", best_response: "Resposta parcial" },
        { line_number: 2, regimen: "Regime B", discontinuation_reason: "Toxicidade inaceitável", relevant_toxicity: "Neuropatia grau 2" }
      ]
    }, "3L+ / Imunoterapia");

    expect(context.expectedLines).toBe(2);
    expect(context.complete).toBe(true);
    expect(context.progressionCount).toBe(1);
    expect(context.toxicityCount).toBe(1);
    expect(context.alphaMultiplier).toBe(1.15);
    expect(context.adjustmentMethod).toMatch(/Heurística interna documentada/i);
  });
});
