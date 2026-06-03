import { describe, expect, test } from "@jest/globals";
import {
  calibrationStage,
  extractLearningFeatures,
  learningConfidence,
  observedLearningLabel,
  predictLearningRisk,
  trainLearningProfile
} from "../../src/engine/patientLearning.js";

describe("patientLearning", () => {
  test("extractLearningFeatures normalizes biomarker snapshot values", () => {
    const features = extractLearningFeatures({
      nlr: 5,
      delta_nlr: 60,
      ldh_rate: 40,
      iamt: 2,
      siri: 0.5,
      z_scores: { nlr: 3.5 },
      confluence_score: 0.55,
      p_failure_72h: 0.35,
      overall_alert_level: 3
    });

    expect(features.nlr).toBeCloseTo(1);
    expect(features.deltaNlr).toBeCloseTo(1);
    expect(features.zMax).toBeCloseTo(1);
    expect(features.alertLevel).toBeCloseTo(1);
  });

  test("trainLearningProfile changes weights after an observed label", () => {
    const features = extractLearningFeatures({
      nlr: 6,
      delta_nlr: 70,
      iamt: 2.3,
      siri: 0.08,
      z_scores: { nlr: 4 },
      confluence_score: 0.7,
      p_failure_72h: 0.4,
      overall_alert_level: 3
    });
    const before = predictLearningRisk(features);
    const trained = trainLearningProfile({}, features, 1);
    const after = predictLearningRisk(features, trained);

    expect(trained.weights.nlr).not.toBeCloseTo(before.weights.nlr);
    expect(after.probability).toBeGreaterThan(before.probability);
  });

  test("observedLearningLabel and calibration helpers are deterministic", () => {
    expect(observedLearningLabel({ overall_alert_level: 2, z_scores: {} })).toBe(1);
    expect(observedLearningLabel({ overall_alert_level: 0, nlr_alert_level: 0, z_scores: { nlr: 1 } })).toBe(0);
    expect(calibrationStage(0)).toBe("insuficiente");
    expect(calibrationStage(2)).toBe("inicial");
    expect(calibrationStage(5)).toBe("calibrado");
    expect(calibrationStage(10)).toBe("individualizado");
    expect(learningConfidence(10)).toBeGreaterThan(learningConfidence(1));
  });
});
