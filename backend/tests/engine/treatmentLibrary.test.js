import { describe, expect, test } from "@jest/globals";
import { availableTreatmentsForProfile } from "../../src/modules/simulation/treatmentLibrary.js";

describe("simulation treatment library", () => {
  test.each([
    ["pulmao", "", ["carbo_pemetrex_pembro_nsclc_adeno", "nivolumabe_nsclc_2l"]],
    ["mama", "", ["ac_taxano_mama_base", "paclitaxel_mama_metastatic"]],
    ["melanoma", "", ["nivo_ipi_melanoma", "pembro_melanoma"]],
    ["renal", "celulas_claras", ["pembro_axitinib_renal", "nivo_cabo_renal", "cabozantinib_renal"]],
    ["colorretal", "colorretal", ["folfox_bev_crc", "folfiri_bev_crc", "folfoxiri_bev_crc", "regorafenib_crc_late"]],
    ["gastrico", "", ["folfox_gastrico_base", "folfox_nivo_gastrico_cps", "flot_gastrico_periop", "ramucirumab_paclitaxel_gastrico_2l"]],
    ["pancreas", "adenocarcinoma", ["folfirinox_pancreas", "gem_nab_pancreas", "gemcitabina_pancreas", "naliri_5fu_pancreas_2l"]],
    ["prostata", "", ["adt_enzalutamide_prostate", "adt_abiraterona_prostate", "adt_docetaxel_prostate", "cabazitaxel_prostate"]]
  ])("keeps named clinical treatment hypotheses available for %s", (cancerGroup, subtype, expectedCodes) => {
    const treatments = availableTreatmentsForProfile({
      cancerGroup,
      subtype,
      markers: {}
    });

    expect(treatments.length).toBeGreaterThanOrEqual(expectedCodes.length);
    expect(treatments.map((item) => item.code)).toEqual(expect.arrayContaining(expectedCodes));
    expect(treatments.every((item) => item.ui?.id && item.ui?.nome)).toBe(true);
  });

  test("does not release biomarker-gated targeted therapy without the confirmed target", () => {
    const treatments = availableTreatmentsForProfile({
      cancerGroup: "mama",
      subtype: "luminal",
      markers: { her2: { available: true, status: "negative" } }
    }).map((item) => item.code);

    expect(treatments).not.toContain("trast_pert_doc_mama_her2");
    expect(treatments).toEqual(expect.arrayContaining(["ac_taxano_mama_base", "supportive_optimization_solid"]));
  });

  test("releases biomarker-confirmed HER2 treatment hypotheses and keeps HER2-negative patients protected", () => {
    const positive = availableTreatmentsForProfile({
      cancerGroup: "mama",
      subtype: "luminal",
      markers: { her2: { available: true, status: "positive" } }
    }).map((item) => item.code);

    const negative = availableTreatmentsForProfile({
      cancerGroup: "mama",
      subtype: "luminal",
      markers: { her2: { available: true, status: "negative" } }
    }).map((item) => item.code);

    expect(positive).toEqual(expect.arrayContaining(["trast_pert_doc_mama_her2", "tdxd_mama_her2", "tdm1_mama_her2"]));
    expect(negative).not.toEqual(expect.arrayContaining(["trast_pert_doc_mama_her2", "tdxd_mama_her2", "tdm1_mama_her2"]));
  });

  test("releases colorectal targeted therapies only when the molecular gate is satisfied", () => {
    const rasWildType = availableTreatmentsForProfile({
      cancerGroup: "colorretal",
      subtype: "colorretal",
      markers: {
        ras: { available: true, status: "wild_type" },
        braf_v600: { available: true, status: "positive" }
      }
    }).map((item) => item.code);

    const rasMutated = availableTreatmentsForProfile({
      cancerGroup: "colorretal",
      subtype: "colorretal",
      markers: { ras: { available: true, status: "mutated" } }
    }).map((item) => item.code);

    expect(rasWildType).toEqual(expect.arrayContaining(["cetux_folfiri_crc_ras_wt", "panitumumab_folfox_crc_ras_wt", "encor_cetux_crc_braf_v600"]));
    expect(rasMutated).not.toEqual(expect.arrayContaining(["cetux_folfiri_crc_ras_wt", "panitumumab_folfox_crc_ras_wt"]));
  });

  test("releases tumor-agnostic therapies from confirmed biomarkers", () => {
    const markers = {
      msi: { available: true, status: "positive" },
      tmb: { available: true, status: "identified", numeric: 12 },
      ntrk: { available: true, status: "positive" },
      ret: { available: true, status: "positive" },
      her2: { available: true, status: "positive" }
    };

    const treatments = availableTreatmentsForProfile({
      cancerGroup: "outro",
      subtype: "",
      markers
    }).map((item) => item.code);

    expect(treatments).toEqual(expect.arrayContaining([
      "pembro_msi_tmb_solid",
      "laro_entre_ntrk_solid",
      "tdxd_her2_solid",
      "selpercatinib_ret_solid"
    ]));
  });
});
