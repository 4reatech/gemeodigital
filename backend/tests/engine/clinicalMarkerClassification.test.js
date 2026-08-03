import { describe, expect, test } from "@jest/globals";
import { classifyMolecularMarkerStatus } from "../../src/modules/simulation/digitalTwin.js";
import { availableTreatmentsForProfile } from "../../src/modules/simulation/treatmentLibrary.js";

describe("clinical molecular marker classification", () => {
  test.each([
    ["HER2 IHQ 0", "negative"],
    ["HER2 IHQ 1+ sem amplificação", "negative"],
    ["HER2 IHC 2+; ISH não amplificado", "negative"],
    ["HER2 IHC 2+", "equivocal"],
    ["HER2 IHQ 2+; FISH amplificado", "positive"],
    ["HER2 IHQ 3+", "positive"]
  ])("classifies %s as %s", (reportText, expected) => {
    expect(classifyMolecularMarkerStatus("her2", reportText)).toBe(expected);
  });

  test("recognizes explicit molecular negation before positive keywords", () => {
    expect(classifyMolecularMarkerStatus("kras", "KRAS sem mutação detectada")).toBe("negative");
    expect(classifyMolecularMarkerStatus("alk", "ALK sem rearranjo")).toBe("negative");
  });

  test("does not release trastuzumab plus pertuzumab for HER2 IHC 1+ without amplification", () => {
    const profile = {
      cancerGroup: "mama",
      subtype: "luminal",
      markers: {
        her2: { available: true, status: "negative", valueText: "IHQ 1+ sem amplificação" },
        er_pr: { available: true, status: "positive" }
      }
    };
    const availableCodes = availableTreatmentsForProfile(profile).map((item) => item.code);
    expect(availableCodes).not.toContain("trast_pert_doc_mama_her2");
    expect(availableCodes).not.toContain("ngs_review_solid");
    expect(availableCodes).toContain("cdk46_luminal_mama");
  });
});
