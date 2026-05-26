import { describe, expect, test } from "@jest/globals";
import { calcNLR, calcSIRI } from "../../src/engine/biomarkers.js";

describe("biomarkers", () => {
  test("calcNLR with lymphocytes=0 throws a descriptive error", () => {
    expect(() => calcNLR(5000, 0)).toThrow(/lymphocytes must be greater than zero/i);
  });

  test("calcSIRI throws when weights do not sum to 1.0", () => {
    expect(() =>
      calcSIRI({
        nlrNorm: 0.4,
        pdL1Norm: 0.3,
        lymphocytesNorm: 0.6,
        ctDNANorm: 0.2,
        weights: { w1: 0.5, w2: 0.5, w3: 0.5, w4: 0.5 }
      })
    ).toThrow(/weights must sum to 1.0/i);
  });
});
