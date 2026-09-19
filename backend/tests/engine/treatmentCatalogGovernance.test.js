import { describe, expect, test } from "@jest/globals";
import { assessCustomTreatmentModel, customTreatmentRowToDefinition } from "../../src/modules/simulation/customTreatmentProtocols.js";
import { catalogTreatmentsForProfile, TREATMENT_LIBRARY } from "../../src/modules/simulation/treatmentLibrary.js";
import { TREATMENT_CATALOG_VERSION } from "../../src/modules/simulation/treatmentEvidence.js";

describe("treatment catalog governance", () => {
  test("every curated treatment exposes sources and separates clinical reference from model validation", () => {
    expect(TREATMENT_LIBRARY.length).toBeGreaterThan(70);
    for (const treatment of TREATMENT_LIBRARY) {
      expect(treatment.catalogVersion).toBe(TREATMENT_CATALOG_VERSION);
      expect(treatment.sourceKind).toBe("curated");
      expect(treatment.evidenceSources.length).toBeGreaterThanOrEqual(3);
      expect(treatment.modelEvidenceLevel).toBe("LEVEL_D");
      expect(treatment.validationStatus).toBe("research_only_not_clinically_validated");
    }
  });

  test("catalog keeps clinically relevant but biomarker-blocked options visible", () => {
    const catalog = catalogTreatmentsForProfile({
      cancerGroup: "mama",
      subtype: "luminal",
      markers: { her2: { available: false, status: "unknown" } }
    });
    const her2 = catalog.find((item) => item.code === "trast_pert_doc_mama_her2");
    const chemotherapy = catalog.find((item) => item.code === "ac_taxano_mama_base");

    expect(her2).toMatchObject({ eligible: false });
    expect(her2.ui.simulationBlockReason).toContain("HER2");
    expect(chemotherapy).toMatchObject({ eligible: true });
  });

  test("composite biomarker requirements produce a clinical reason without undefined values", () => {
    const catalog = catalogTreatmentsForProfile({
      cancerGroup: "mama",
      subtype: "luminal",
      markers: {}
    });
    const biomarkerDirected = catalog.find((item) => item.code === "pembro_msi_tmb_solid");

    expect(biomarkerDirected).toMatchObject({ eligible: false });
    expect(biomarkerDirected.ui.simulationBlockReason).toContain("MSI-H/dMMR ou TMB");
    expect(biomarkerDirected.ui.simulationBlockReason).not.toContain("undefined");
  });

  test("custom protocol is simulatable only when agents exactly match a traceable base", () => {
    const matching = assessCustomTreatmentModel({
      baseTreatmentCode: "paclitaxel_mama_metastatic",
      agentNames: ["Paclitaxel"]
    });
    const changed = assessCustomTreatmentModel({
      baseTreatmentCode: "paclitaxel_mama_metastatic",
      agentNames: ["Paclitaxel", "Drug X"]
    });
    const withoutBase = assessCustomTreatmentModel({ agentNames: ["Drug X"] });

    expect(matching.isSimulatable).toBe(true);
    expect(changed.isSimulatable).toBe(false);
    expect(withoutBase.isSimulatable).toBe(false);
  });

  test("custom definition preserves provenance and explicit confidence penalty", () => {
    const definition = customTreatmentRowToDefinition({
      id: "11111111-1111-4111-8111-111111111111",
      code: "custom:11111111-1111-4111-8111-111111111111",
      name: "Paclitaxel semanal institucional",
      cancer_group: "mama",
      category: "chemotherapy",
      indication: "Cenário institucional",
      mechanism: "Taxano",
      agent_names: ["Paclitaxel"],
      dose_schedule: { interval: "7 dias" },
      biomarker_labels: ["hemograma"],
      monitoring: ["hemograma"],
      organs_risk: ["Medula"],
      base_treatment_code: "paclitaxel_mama_metastatic",
      evidence_title: "Protocolo institucional",
      evidence_url: "https://example.org/protocolo",
      evidence_level: "LEVEL_D",
      regulatory_status: "institutional",
      off_label: false,
      experimental: false,
      is_simulatable: true,
      scope: "patient",
      version: 1,
      status: "active"
    });

    expect(definition).toMatchObject({
      sourceKind: "custom",
      validationStatus: "custom_approximation_from_curated_base",
      confidencePenalty: 18,
      simulatable: true,
      baseTreatmentCode: "paclitaxel_mama_metastatic"
    });
    expect(definition.evidenceSources[0].url).toBe("https://example.org/protocolo");
  });
});
