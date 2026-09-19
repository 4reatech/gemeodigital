import { treatmentCatalogSummary, treatmentEvidenceFor } from "./treatmentEvidence.js";
import { treatmentConflictGroup } from "./treatmentConflicts.js";

const RISK_BY_CATEGORY = {
  immunotherapy: "medio",
  chemotherapy: "alto",
  targeted: "medio",
  hormone: "baixo",
  support: "baixo",
  procedure: "baixo"
};

const CATEGORY_LABEL = {
  immunotherapy: "Medicamento",
  chemotherapy: "Tratamento",
  targeted: "Terapia",
  hormone: "Medicamento",
  support: "Procedimento",
  procedure: "Procedimento"
};

const CATEGORY_DESCRIPTION = {
  immunotherapy: "Imunoterapia / checkpoint",
  chemotherapy: "Quimioterapia sistemica",
  targeted: "Terapia alvo",
  hormone: "Terapia hormonal",
  support: "Suporte clínico",
  procedure: "Procedimento"
};

function agent(name, overrides = {}) {
  const defaults = {
    half_life_hours: 12,
    clearance_type: "mixed",
    cmax_reference: 10,
    bioavailability: 1,
    emax: 0.65,
    ec50: 3,
    hill_n: 1.1,
    toxicity: 0.22,
    dose_base: null,
    dose_formula: "dose institucional por protocolo"
  };
  return { name, ...defaults, ...overrides };
}

function protocol({
  code,
  name,
  cancers,
  subtypes = [],
  category,
  indication,
  biomarkerLabels = [],
  requires = [],
  warningRequires = [],
  excludes = [],
  agents,
  responseImpact = 18,
  toxicityImpact = 18,
  orr = null,
  pfsMonths = null,
  osMonths = null,
  toxicityBase = null,
  simulatable = true,
  organsRisk = [],
  monitor = [],
  timeToEffect = "2 a 8 semanas",
  mechanism = CATEGORY_DESCRIPTION[category] || "Tratamento oncológico",
  evidenceSources = [],
  reviewedAt = null
}) {
  const evidence = treatmentEvidenceFor({ cancers, evidenceSources, reviewedAt });
  return {
    code,
    id: code,
    name,
    cancers,
    subtypes,
    category,
    indication,
    biomarkerLabels,
    requires,
    warningRequires,
    excludes,
    agents,
    responseImpact,
    toxicityImpact,
    orr,
    pfsMonths,
    osMonths,
    toxicityBase,
    simulatable,
    organsRisk,
    monitor,
    timeToEffect,
    mechanism,
    risk: RISK_BY_CATEGORY[category] || "medio",
    ...evidence,
    evidenceSources: evidence.sources,
    evidenceReference: evidenceSources.length ? evidence.sources[0] || null : null
  };
}

export const TREATMENT_LIBRARY = [
  protocol({
    code: "pembro_nsclc_high_pdl1",
    name: "Pembrolizumabe",
    cancers: ["pulmao"],
    subtypes: ["cpnpc_adenocarcinoma", "cpnpc_escamoso", "cpnpc"],
    category: "immunotherapy",
    indication: "1L em CPNPC sem alvo acionavel com PD-L1 elevado.",
    biomarkerLabels: ["PD-L1 >= 50%", "sem alvo acionavel"],
    requires: [{ marker: "pd_l1", min: 50 }],
    excludes: [
      { marker: "egfr", status: "positive" },
      { marker: "alk", status: "positive" },
      { marker: "ros1", status: "positive" }
    ],
    agents: [agent("Pembrolizumabe", { half_life_hours: 540, emax: 0.72, ec50: 2.5, toxicity: 0.26 })],
    responseImpact: 24,
    toxicityImpact: 18,
    orr: 45,
    pfsMonths: 10,
    osMonths: 26,
    toxicityBase: 24,
    organsRisk: ["Pulmao", "Figado", "Tireoide"],
    monitor: ["TSH", "ALT/AST", "sintomas respiratorios"],
    mechanism: "Anti-PD-1"
  }),
  protocol({
    code: "carbo_pacli_pembro_nsclc_squamous",
    name: "Pembrolizumabe + Carboplatina + Paclitaxel",
    cancers: ["pulmao"],
    subtypes: ["cpnpc_escamoso", "cpnpc"],
    category: "chemotherapy",
    indication: "Esquema para CPNPC escamoso quando combinacao quimio-imuno e clinicamente valida.",
    biomarkerLabels: ["PD-L1", "histologia escamosa", "função renal/hepática"],
    warningRequires: [{ marker: "pd_l1" }],
    agents: [
      agent("Pembrolizumabe", { half_life_hours: 540, emax: 0.72, ec50: 2.5, toxicity: 0.26 }),
      agent("Carboplatina", { half_life_hours: 2.5, clearance_type: "renal", cmax_reference: 35, emax: 0.82, ec50: 3.4, hill_n: 1.3, toxicity: 0.45, dose_formula: "AUC x (CrCl + 25)" }),
      agent("Paclitaxel", { half_life_hours: 6, clearance_type: "hepatic", cmax_reference: 8, emax: 0.8, ec50: 4.1, hill_n: 1.4, toxicity: 0.38, dose_formula: "mg/m2 por BSA" })
    ],
    responseImpact: 32,
    toxicityImpact: 42,
    orr: 48,
    pfsMonths: 6,
    osMonths: 16,
    toxicityBase: 54,
    organsRisk: ["Medula", "Rim", "Pulmao"],
    monitor: ["hemograma", "creatinina", "ALT/AST"],
    timeToEffect: "4 a 8 semanas",
    mechanism: "Quimioimunoterapia"
  }),
  protocol({
    code: "carbo_pemetrex_pembro_nsclc_adeno",
    name: "Pembrolizumabe + Carboplatina + Pemetrexede",
    cancers: ["pulmao"],
    subtypes: ["cpnpc_adenocarcinoma"],
    category: "chemotherapy",
    indication: "1L em CPNPC não escamoso sem alvo acionavel.",
    biomarkerLabels: ["PD-L1", "histologia não escamosa", "EGFR/ALK negativos"],
    warningRequires: [{ marker: "pd_l1" }],
    excludes: [
      { marker: "egfr", status: "positive" },
      { marker: "alk", status: "positive" }
    ],
    agents: [
      agent("Pembrolizumabe", { half_life_hours: 540, emax: 0.72, ec50: 2.5, toxicity: 0.26 }),
      agent("Carboplatina", { half_life_hours: 2.5, clearance_type: "renal", cmax_reference: 35, emax: 0.82, ec50: 3.4, hill_n: 1.3, toxicity: 0.45, dose_formula: "AUC x (CrCl + 25)" }),
      agent("Pemetrexede", { half_life_hours: 3.5, clearance_type: "renal", emax: 0.74, ec50: 3.8, hill_n: 1.2, toxicity: 0.32, dose_formula: "mg/m2 por BSA" })
    ],
    responseImpact: 30,
    toxicityImpact: 38,
    orr: 48,
    pfsMonths: 9,
    osMonths: 22,
    toxicityBase: 48,
    organsRisk: ["Medula", "Rim", "Figado"],
    monitor: ["hemograma", "creatinina", "ALT/AST"],
    timeToEffect: "4 a 8 semanas",
    mechanism: "Quimioimunoterapia"
  }),
  protocol({
    code: "osimertinibe_egfr",
    name: "Osimertinibe",
    cancers: ["pulmao"],
    subtypes: ["cpnpc_adenocarcinoma", "cpnpc"],
    category: "targeted",
    indication: "EGFR exon 19 del/L858R ou T790M confirmado.",
    biomarkerLabels: ["EGFR mutado"],
    requires: [{ marker: "egfr", status: "positive" }],
    agents: [agent("Osimertinibe", { half_life_hours: 48, emax: 0.84, ec50: 2.2, toxicity: 0.24, bioavailability: 0.7 })],
    responseImpact: 36,
    toxicityImpact: 20,
    orr: 80,
    pfsMonths: 18,
    osMonths: 38,
    toxicityBase: 30,
    organsRisk: ["Pulmao", "Pele", "Coracao"],
    monitor: ["ECG", "sintomas respiratorios", "pele"],
    mechanism: "TKI EGFR"
  }),
  protocol({
    code: "alectinibe_alk",
    name: "Alectinibe",
    cancers: ["pulmao"],
    subtypes: ["cpnpc_adenocarcinoma", "cpnpc"],
    category: "targeted",
    indication: "ALK rearranjado confirmado.",
    biomarkerLabels: ["ALK rearranjo"],
    requires: [{ marker: "alk", status: "positive" }],
    agents: [agent("Alectinibe", { half_life_hours: 33, emax: 0.82, ec50: 2.1, toxicity: 0.22, bioavailability: 0.65 })],
    responseImpact: 34,
    toxicityImpact: 18,
    orr: 83,
    pfsMonths: 34,
    osMonths: 48,
    toxicityBase: 24,
    organsRisk: ["Figado", "Musculo"],
    monitor: ["ALT/AST", "CPK"],
    mechanism: "TKI ALK"
  }),
  protocol({
    code: "sotorasibe_kras_g12c",
    name: "Sotorasibe",
    cancers: ["pulmao", "pancreas", "colorretal"],
    subtypes: ["cpnpc_adenocarcinoma", "cpnpc", "adenocarcinoma", "colorretal"],
    category: "targeted",
    indication: "KRAS G12C confirmado; em pancreas geralmente acesso restrito/ensaio clínico.",
    biomarkerLabels: ["KRAS G12C"],
    requires: [{ marker: "kras_g12c", status: "positive" }],
    agents: [agent("Sotorasibe", { half_life_hours: 5, emax: 0.72, ec50: 3.1, toxicity: 0.2, bioavailability: 0.75 })],
    responseImpact: 24,
    toxicityImpact: 18,
    orr: 37,
    pfsMonths: 6,
    osMonths: 12,
    toxicityBase: 32,
    organsRisk: ["Figado", "Pulmao"],
    monitor: ["ALT/AST", "sintomas respiratorios"],
    mechanism: "Inibidor KRAS G12C"
  }),
  protocol({
    code: "adagra_kras_g12c",
    name: "Adagrasibe",
    cancers: ["pulmao", "pancreas", "colorretal"],
    subtypes: ["cpnpc_adenocarcinoma", "cpnpc", "adenocarcinoma", "colorretal"],
    category: "targeted",
    indication: "KRAS G12C confirmado; considerar contexto de linha e acesso.",
    biomarkerLabels: ["KRAS G12C"],
    requires: [{ marker: "kras_g12c", status: "positive" }],
    agents: [agent("Adagrasibe", { half_life_hours: 24, emax: 0.74, ec50: 3, toxicity: 0.24, bioavailability: 0.8 })],
    responseImpact: 25,
    toxicityImpact: 22,
    orr: 43,
    pfsMonths: 6,
    osMonths: 14,
    toxicityBase: 36,
    organsRisk: ["Figado", "Gastrointestinal"],
    monitor: ["ALT/AST", "diarreia", "náuseas"],
    mechanism: "Inibidor KRAS G12C"
  }),
  protocol({
    code: "nivolumabe_nsclc_2l",
    name: "Nivolumabe",
    cancers: ["pulmao"],
    subtypes: ["cpnpc_adenocarcinoma", "cpnpc_escamoso", "cpnpc"],
    category: "immunotherapy",
    indication: "Opcao em CPNPC sem alvo acionavel, sobretudo em linhas subsequentes se não usado antes.",
    biomarkerLabels: ["CPNPC", "PD-L1 opcional"],
    agents: [agent("Nivolumabe", { half_life_hours: 600, emax: 0.68, ec50: 2.7, toxicity: 0.24 })],
    responseImpact: 18,
    toxicityImpact: 18,
    orr: 20,
    pfsMonths: 4,
    osMonths: 12,
    toxicityBase: 24,
    organsRisk: ["Pulmao", "Figado", "Tireoide"],
    monitor: ["TSH", "ALT/AST", "sintomas respiratorios"],
    mechanism: "Anti-PD-1"
  }),
  protocol({
    code: "atezolizumabe_nsclc_2l",
    name: "Atezolizumabe",
    cancers: ["pulmao"],
    subtypes: ["cpnpc_adenocarcinoma", "cpnpc_escamoso", "cpnpc"],
    category: "immunotherapy",
    indication: "Opcao imunoterapica em CPNPC sem alvo acionavel quando ainda não exposto a anti-PD-(L)1.",
    biomarkerLabels: ["CPNPC", "PD-L1 opcional"],
    agents: [agent("Atezolizumabe", { half_life_hours: 648, emax: 0.66, ec50: 2.8, toxicity: 0.23 })],
    responseImpact: 17,
    toxicityImpact: 17,
    orr: 18,
    pfsMonths: 3,
    osMonths: 13,
    toxicityBase: 24,
    organsRisk: ["Pulmao", "Figado", "Tireoide"],
    monitor: ["TSH", "ALT/AST", "sintomas respiratorios"],
    mechanism: "Anti-PD-L1"
  }),
  protocol({
    code: "durvalumabe_maintenance_nsclc",
    name: "Durvalumabe",
    cancers: ["pulmao"],
    subtypes: ["cpnpc_adenocarcinoma", "cpnpc_escamoso", "cpnpc"],
    category: "immunotherapy",
    indication: "Manutencao/consolidacao em CPNPC selecionado após quimiorradioterapia.",
    biomarkerLabels: ["PD-L1", "consolidacao"],
    warningRequires: [{ marker: "pd_l1" }],
    agents: [agent("Durvalumabe", { half_life_hours: 432, emax: 0.64, ec50: 2.9, toxicity: 0.2 })],
    responseImpact: 16,
    toxicityImpact: 15,
    orr: null,
    pfsMonths: 16,
    osMonths: 48,
    toxicityBase: 22,
    organsRisk: ["Pulmao", "Tireoide"],
    monitor: ["TSH", "pneumonite", "ALT/AST"],
    mechanism: "Anti-PD-L1"
  }),
  protocol({
    code: "nivo_ipi_nsclc",
    name: "Nivolumabe + Ipilimumabe",
    cancers: ["pulmao"],
    subtypes: ["cpnpc_adenocarcinoma", "cpnpc_escamoso", "cpnpc"],
    category: "immunotherapy",
    indication: "Duplo checkpoint em CPNPC selecionado, com maior vigilância para eventos imunomediados.",
    biomarkerLabels: ["CPNPC", "risco imunomediado"],
    agents: [
      agent("Nivolumabe", { half_life_hours: 600, emax: 0.68, ec50: 2.7, toxicity: 0.24 }),
      agent("Ipilimumabe", { half_life_hours: 360, emax: 0.7, ec50: 3.1, toxicity: 0.36 })
    ],
    responseImpact: 30,
    toxicityImpact: 34,
    orr: 36,
    pfsMonths: 8,
    osMonths: 17,
    toxicityBase: 50,
    organsRisk: ["Intestino", "Figado", "Pulmao", "Tireoide"],
    monitor: ["diarreia", "ALT/AST", "TSH", "sintomas respiratorios"],
    mechanism: "Anti-PD-1 + Anti-CTLA-4"
  }),
  protocol({
    code: "carbo_pacli_nsclc_squamous",
    name: "Carboplatina + Paclitaxel",
    cancers: ["pulmao"],
    subtypes: ["cpnpc_escamoso", "cpnpc"],
    category: "chemotherapy",
    indication: "Doublet de quimioterapia para CPNPC escamoso quando imunoterapia/terapia alvo não for aplicável.",
    biomarkerLabels: ["histologia escamosa", "função renal/hepática"],
    agents: [
      agent("Carboplatina", { half_life_hours: 2.5, clearance_type: "renal", cmax_reference: 35, emax: 0.82, ec50: 3.4, hill_n: 1.3, toxicity: 0.45, dose_formula: "AUC x (CrCl + 25)" }),
      agent("Paclitaxel", { half_life_hours: 6, clearance_type: "hepatic", cmax_reference: 8, emax: 0.8, ec50: 4.1, hill_n: 1.4, toxicity: 0.38, dose_formula: "mg/m2 por BSA" })
    ],
    responseImpact: 22,
    toxicityImpact: 38,
    orr: 30,
    pfsMonths: 6,
    osMonths: 12,
    toxicityBase: 55,
    organsRisk: ["Medula", "Rim", "Neurologico"],
    monitor: ["hemograma", "creatinina", "neuropatia"],
    mechanism: "Doublet de quimioterapia"
  }),
  protocol({
    code: "carbo_gem_nsclc_squamous",
    name: "Carboplatina + Gencitabina",
    cancers: ["pulmao"],
    subtypes: ["cpnpc_escamoso", "cpnpc"],
    category: "chemotherapy",
    indication: "Doublet em CPNPC escamoso, especialmente quando taxano não for preferivel.",
    biomarkerLabels: ["histologia escamosa", "hemograma"],
    agents: [
      agent("Carboplatina", { half_life_hours: 2.5, clearance_type: "renal", cmax_reference: 35, emax: 0.82, ec50: 3.4, hill_n: 1.3, toxicity: 0.45, dose_formula: "AUC x (CrCl + 25)" }),
      agent("Gencitabina", { half_life_hours: 1.5, clearance_type: "mixed", emax: 0.7, ec50: 3.5, toxicity: 0.34 })
    ],
    responseImpact: 21,
    toxicityImpact: 40,
    orr: 28,
    pfsMonths: 5,
    osMonths: 10,
    toxicityBase: 56,
    organsRisk: ["Medula", "Rim", "Figado"],
    monitor: ["hemograma", "creatinina", "ALT/AST"],
    mechanism: "Doublet de quimioterapia"
  }),
  protocol({
    code: "docetaxel_nsclc_2l",
    name: "Docetaxel",
    cancers: ["pulmao"],
    subtypes: ["cpnpc_adenocarcinoma", "cpnpc_escamoso", "cpnpc"],
    category: "chemotherapy",
    indication: "Monoterapia em CPNPC em linha subsequente.",
    biomarkerLabels: ["2L+", "hemograma"],
    agents: [agent("Docetaxel", { half_life_hours: 12, clearance_type: "hepatic", emax: 0.68, ec50: 3.6, toxicity: 0.4 })],
    responseImpact: 10,
    toxicityImpact: 35,
    orr: 10,
    pfsMonths: 3,
    osMonths: 8,
    toxicityBase: 52,
    organsRisk: ["Medula", "Figado"],
    monitor: ["hemograma", "ALT/AST"],
    mechanism: "Taxano"
  }),
  protocol({
    code: "vinorelbina_nsclc",
    name: "Vinorelbina",
    cancers: ["pulmao"],
    subtypes: ["cpnpc_adenocarcinoma", "cpnpc_escamoso", "cpnpc"],
    category: "chemotherapy",
    indication: "Opcao em CPNPC em linhas posteriores ou quando esquemas mais intensos não forem adequados.",
    biomarkerLabels: ["2L/3L", "hemograma"],
    agents: [agent("Vinorelbina", { half_life_hours: 28, clearance_type: "hepatic", emax: 0.58, ec50: 3.4, toxicity: 0.28 })],
    responseImpact: 12,
    toxicityImpact: 24,
    orr: 15,
    pfsMonths: 3,
    osMonths: 8,
    toxicityBase: 36,
    organsRisk: ["Medula", "Figado"],
    monitor: ["hemograma", "ALT/AST"],
    mechanism: "Vinca alcaloide"
  }),
  protocol({
    code: "docetaxel_ramucirumabe_nsclc_2l",
    name: "Docetaxel + Ramucirumabe",
    cancers: ["pulmao"],
    subtypes: ["cpnpc_adenocarcinoma", "cpnpc_escamoso", "cpnpc"],
    category: "chemotherapy",
    indication: "Opcao de 2L em CPNPC sem alvo acionavel, com avaliação de risco vascular e medular.",
    biomarkerLabels: ["2L+", "função hepática", "risco vascular"],
    agents: [
      agent("Docetaxel", { half_life_hours: 12, clearance_type: "hepatic", emax: 0.68, ec50: 3.6, toxicity: 0.4 }),
      agent("Ramucirumabe", { half_life_hours: 336, clearance_type: "mixed", emax: 0.62, ec50: 2.8, toxicity: 0.26 })
    ],
    responseImpact: 16,
    toxicityImpact: 38,
    orr: 23,
    pfsMonths: 4,
    osMonths: 10,
    toxicityBase: 56,
    organsRisk: ["Medula", "Vascular", "Figado"],
    monitor: ["hemograma", "pressao arterial", "ALT/AST"],
    mechanism: "Taxano + anti-VEGFR2"
  }),
  protocol({
    code: "pembro_carbo_nabpac_nsclc_squamous",
    name: "Pembrolizumabe + Carboplatina + nab-Paclitaxel",
    cancers: ["pulmao"],
    subtypes: ["cpnpc_escamoso", "cpnpc"],
    category: "chemotherapy",
    indication: "Quimioimunoterapia em CPNPC escamoso quando nab-paclitaxel for preferivel ao paclitaxel convencional.",
    biomarkerLabels: ["PD-L1", "histologia escamosa", "hemograma"],
    warningRequires: [{ marker: "pd_l1" }],
    agents: [
      agent("Pembrolizumabe", { half_life_hours: 540, emax: 0.72, ec50: 2.5, toxicity: 0.26 }),
      agent("Carboplatina", { half_life_hours: 2.5, clearance_type: "renal", cmax_reference: 35, emax: 0.82, ec50: 3.4, hill_n: 1.3, toxicity: 0.45, dose_formula: "AUC x (CrCl + 25)" }),
      agent("nab-Paclitaxel", { half_life_hours: 27, clearance_type: "hepatic", emax: 0.78, ec50: 4.0, hill_n: 1.35, toxicity: 0.35, dose_formula: "mg/m2 por BSA" })
    ],
    responseImpact: 31,
    toxicityImpact: 40,
    orr: 48,
    pfsMonths: 6,
    osMonths: 15,
    toxicityBase: 52,
    organsRisk: ["Medula", "Pulmao", "Neurologico"],
    monitor: ["hemograma", "neuropatia", "sintomas respiratorios"],
    mechanism: "Quimioimunoterapia"
  }),
  protocol({
    code: "gencitabina_nsclc_late",
    name: "Gencitabina",
    cancers: ["pulmao"],
    subtypes: ["cpnpc_adenocarcinoma", "cpnpc_escamoso", "cpnpc"],
    category: "chemotherapy",
    indication: "Monoterapia em linhas posteriores ou paciente que exige menor intensidade de combinacao.",
    biomarkerLabels: ["2L/3L", "hemograma"],
    agents: [agent("Gencitabina", { half_life_hours: 1.5, clearance_type: "mixed", emax: 0.62, ec50: 3.5, toxicity: 0.3 })],
    responseImpact: 11,
    toxicityImpact: 22,
    orr: 13,
    pfsMonths: 3,
    osMonths: 7,
    toxicityBase: 34,
    organsRisk: ["Medula", "Figado"],
    monitor: ["hemograma", "ALT/AST"],
    mechanism: "Antimetabolito"
  }),
  protocol({
    code: "erlotinibe_egfr",
    name: "Erlotinibe",
    cancers: ["pulmao"],
    subtypes: ["cpnpc_adenocarcinoma", "cpnpc"],
    category: "targeted",
    indication: "EGFR mutado confirmado.",
    biomarkerLabels: ["EGFR mutado"],
    requires: [{ marker: "egfr", status: "positive" }],
    agents: [agent("Erlotinibe", { half_life_hours: 36, emax: 0.72, ec50: 2.7, toxicity: 0.25, bioavailability: 0.65 })],
    responseImpact: 28,
    toxicityImpact: 22,
    orr: 65,
    pfsMonths: 10,
    osMonths: 24,
    toxicityBase: 32,
    organsRisk: ["Pele", "Gastrointestinal", "Figado"],
    monitor: ["rash", "diarreia", "ALT/AST"],
    mechanism: "TKI EGFR"
  }),
  protocol({
    code: "lorlatinibe_alk_ros1",
    name: "Lorlatinibe",
    cancers: ["pulmao"],
    subtypes: ["cpnpc_adenocarcinoma", "cpnpc"],
    category: "targeted",
    indication: "ALK ou ROS1 confirmado, especialmente em contexto de resistencia ou SNC.",
    biomarkerLabels: ["ALK/ROS1"],
    requires: [{ any: [{ marker: "alk", status: "positive" }, { marker: "ros1", status: "positive" }] }],
    agents: [agent("Lorlatinibe", { half_life_hours: 24, emax: 0.8, ec50: 2.4, toxicity: 0.27, bioavailability: 0.8 })],
    responseImpact: 31,
    toxicityImpact: 24,
    orr: 76,
    pfsMonths: 23,
    osMonths: 40,
    toxicityBase: 34,
    organsRisk: ["Metabolico", "Neurologico", "Figado"],
    monitor: ["colesterol", "triglicerides", "sintomas neurologicos"],
    mechanism: "TKI ALK/ROS1"
  }),
  protocol({
    code: "capmatinibe_met",
    name: "Capmatinibe",
    cancers: ["pulmao"],
    subtypes: ["cpnpc_adenocarcinoma", "cpnpc"],
    category: "targeted",
    indication: "MET exon 14 skipping confirmado.",
    biomarkerLabels: ["MET exon14 skip"],
    requires: [{ marker: "met_exon14", status: "positive" }],
    agents: [agent("Capmatinibe", { half_life_hours: 6.5, emax: 0.72, ec50: 2.9, toxicity: 0.24 })],
    responseImpact: 27,
    toxicityImpact: 22,
    orr: 68,
    pfsMonths: 12,
    osMonths: 24,
    toxicityBase: 32,
    organsRisk: ["Figado", "Edema"],
    monitor: ["ALT/AST", "edema periferico"],
    mechanism: "Inibidor MET"
  }),
  protocol({
    code: "selpercatinibe_ret",
    name: "Selpercatinibe",
    cancers: ["pulmao"],
    subtypes: ["cpnpc_adenocarcinoma", "cpnpc"],
    category: "targeted",
    indication: "RET fusao confirmado.",
    biomarkerLabels: ["RET fusao"],
    requires: [{ marker: "ret", status: "positive" }],
    agents: [agent("Selpercatinibe", { half_life_hours: 32, emax: 0.78, ec50: 2.3, toxicity: 0.18 })],
    responseImpact: 32,
    toxicityImpact: 16,
    orr: 85,
    pfsMonths: 22,
    osMonths: 44,
    toxicityBase: 24,
    organsRisk: ["Figado", "Cardiovascular"],
    monitor: ["ALT/AST", "pressao arterial", "QT"],
    mechanism: "Inibidor RET"
  }),
  protocol({
    code: "dabraf_tram_lung_braf",
    name: "Dabrafenibe + Trametinibe",
    cancers: ["pulmao"],
    subtypes: ["cpnpc_adenocarcinoma", "cpnpc"],
    category: "targeted",
    indication: "BRAF V600E confirmado.",
    biomarkerLabels: ["BRAF V600E"],
    requires: [{ marker: "braf_v600", status: "positive" }],
    agents: [
      agent("Dabrafenibe", { half_life_hours: 8, emax: 0.72, ec50: 2.5, toxicity: 0.25 }),
      agent("Trametinibe", { half_life_hours: 96, emax: 0.7, ec50: 2.7, toxicity: 0.24 })
    ],
    responseImpact: 29,
    toxicityImpact: 24,
    orr: 64,
    pfsMonths: 10,
    osMonths: 24,
    toxicityBase: 34,
    organsRisk: ["Pele", "Coracao", "Figado"],
    monitor: ["pele", "ecocardiograma", "ALT/AST"],
    mechanism: "BRAF + MEK"
  }),
  protocol({
    code: "carbo_etop_atezo_sclc",
    name: "Carboplatina + Etoposido + Atezolizumabe",
    cancers: ["pulmao"],
    subtypes: ["cppc"],
    category: "chemotherapy",
    indication: "1L em carcinoma pulmonar de pequenas celulas.",
    biomarkerLabels: ["CPPC", "hemograma", "função renal"],
    agents: [
      agent("Carboplatina", { half_life_hours: 2.5, clearance_type: "renal", cmax_reference: 35, emax: 0.82, ec50: 3.4, hill_n: 1.3, toxicity: 0.45, dose_formula: "AUC x (CrCl + 25)" }),
      agent("Etoposido", { half_life_hours: 7, clearance_type: "renal", emax: 0.76, ec50: 3.6, toxicity: 0.36 }),
      agent("Atezolizumabe", { half_life_hours: 648, emax: 0.7, ec50: 2.7, toxicity: 0.24 })
    ],
    responseImpact: 34,
    toxicityImpact: 42,
    mechanism: "Quimioimunoterapia"
  }),
  protocol({
    code: "folfox_bev_crc",
    name: "FOLFOX + Bevacizumabe",
    cancers: ["colorretal"],
    subtypes: ["colorretal"],
    category: "chemotherapy",
    indication: "Esquema sistemico em colorretal sem contraindicao a anti-VEGF.",
    biomarkerLabels: ["colorretal", "função renal/hepática"],
    agents: [
      agent("Oxaliplatina", { half_life_hours: 14, emax: 0.78, ec50: 4, toxicity: 0.38 }),
      agent("5-FU", { half_life_hours: 0.3, emax: 0.68, ec50: 3.6, toxicity: 0.28 }),
      agent("Bevacizumabe", { half_life_hours: 480, emax: 0.64, ec50: 2.8, toxicity: 0.22 })
    ],
    responseImpact: 28,
    toxicityImpact: 35,
    mechanism: "Quimioterapia + anti-VEGF"
  }),
  protocol({
    code: "cetux_folfiri_crc_ras_wt",
    name: "Cetuximabe + FOLFIRI",
    cancers: ["colorretal"],
    subtypes: ["colorretal"],
    category: "targeted",
    indication: "Colorretal RAS/RAF wild-type, preferencialmente lado esquerdo.",
    biomarkerLabels: ["RAS WT", "BRAF WT"],
    requires: [{ marker: "ras", status: "wild_type" }],
    excludes: [
      { marker: "ras", status: "mutated" },
      { marker: "kras", status: "positive" },
      { marker: "nras", status: "positive" }
    ],
    agents: [
      agent("Cetuximabe", { half_life_hours: 112, emax: 0.72, ec50: 2.7, toxicity: 0.24 }),
      agent("Irinotecano", { half_life_hours: 10, emax: 0.7, ec50: 3.8, toxicity: 0.34 })
    ],
    responseImpact: 30,
    toxicityImpact: 30,
    mechanism: "Anti-EGFR + quimioterapia"
  }),
  protocol({
    code: "folfiri_bev_crc",
    name: "FOLFIRI + Bevacizumabe",
    cancers: ["colorretal"],
    subtypes: ["colorretal"],
    category: "chemotherapy",
    indication: "Esquema sistemico em colorretal metastatico quando irinotecano e anti-VEGF sao clinicamente adequados.",
    biomarkerLabels: ["RAS/BRAF", "hemograma", "funcao hepatica", "risco trombotico"],
    agents: [
      agent("Irinotecano", { half_life_hours: 10, clearance_type: "hepatic", emax: 0.7, ec50: 3.8, toxicity: 0.34, dose_formula: "mg/m2 por BSA" }),
      agent("5-FU", { half_life_hours: 0.3, clearance_type: "mixed", emax: 0.68, ec50: 3.6, toxicity: 0.28, dose_formula: "mg/m2 por BSA" }),
      agent("Bevacizumabe", { half_life_hours: 480, emax: 0.64, ec50: 2.8, toxicity: 0.22 })
    ],
    responseImpact: 26,
    toxicityImpact: 34,
    toxicityBase: 46,
    organsRisk: ["Medula", "Gastrointestinal", "Vascular", "Figado"],
    monitor: ["hemograma", "diarreia", "pressao arterial", "proteinuria", "ALT/AST"],
    timeToEffect: "4 a 8 semanas",
    mechanism: "Quimioterapia + anti-VEGF"
  }),
  protocol({
    code: "folfoxiri_bev_crc",
    name: "FOLFOXIRI + Bevacizumabe",
    cancers: ["colorretal"],
    subtypes: ["colorretal"],
    category: "chemotherapy",
    indication: "Terapia intensiva em colorretal metastatico selecionado, geralmente paciente apto e com necessidade de maior citorreducao.",
    biomarkerLabels: ["ECOG", "funcao hepatica", "hemograma", "neuropatia"],
    agents: [
      agent("Oxaliplatina", { half_life_hours: 14, clearance_type: "renal", emax: 0.78, ec50: 4, toxicity: 0.38, dose_formula: "mg/m2 por BSA" }),
      agent("Irinotecano", { half_life_hours: 10, clearance_type: "hepatic", emax: 0.7, ec50: 3.8, toxicity: 0.34, dose_formula: "mg/m2 por BSA" }),
      agent("5-FU", { half_life_hours: 0.3, clearance_type: "mixed", emax: 0.68, ec50: 3.6, toxicity: 0.28, dose_formula: "mg/m2 por BSA" }),
      agent("Bevacizumabe", { half_life_hours: 480, emax: 0.64, ec50: 2.8, toxicity: 0.22 })
    ],
    responseImpact: 34,
    toxicityImpact: 48,
    toxicityBase: 60,
    organsRisk: ["Medula", "Gastrointestinal", "Neurologico", "Vascular"],
    monitor: ["hemograma", "diarreia", "neuropatia", "pressao arterial", "proteinuria"],
    timeToEffect: "4 a 8 semanas",
    mechanism: "Tripla quimioterapia + anti-VEGF"
  }),
  protocol({
    code: "panitumumab_folfox_crc_ras_wt",
    name: "Panitumumabe + FOLFOX",
    cancers: ["colorretal"],
    subtypes: ["colorretal"],
    category: "targeted",
    indication: "Colorretal RAS wild-type, preferencialmente tumor de lado esquerdo e sem contraindicacao a anti-EGFR.",
    biomarkerLabels: ["RAS WT", "BRAF", "lado tumoral", "magnesio"],
    requires: [{ marker: "ras", status: "wild_type" }],
    excludes: [
      { marker: "ras", status: "mutated" },
      { marker: "kras", status: "positive" },
      { marker: "nras", status: "positive" }
    ],
    agents: [
      agent("Panitumumabe", { half_life_hours: 180, emax: 0.72, ec50: 2.6, toxicity: 0.22 }),
      agent("Oxaliplatina", { half_life_hours: 14, clearance_type: "renal", emax: 0.78, ec50: 4, toxicity: 0.38 }),
      agent("5-FU", { half_life_hours: 0.3, clearance_type: "mixed", emax: 0.68, ec50: 3.6, toxicity: 0.28 })
    ],
    responseImpact: 32,
    toxicityImpact: 34,
    toxicityBase: 46,
    organsRisk: ["Pele", "Medula", "Neurologico", "Metabolico"],
    monitor: ["rash", "magnesio", "hemograma", "neuropatia"],
    timeToEffect: "4 a 8 semanas",
    mechanism: "Anti-EGFR + FOLFOX"
  }),
  protocol({
    code: "encor_cetux_crc_braf_v600",
    name: "Encorafenibe + Cetuximabe",
    cancers: ["colorretal"],
    subtypes: ["colorretal"],
    category: "targeted",
    indication: "Colorretal BRAF V600E confirmado, geralmente apos terapia sistemica previa.",
    biomarkerLabels: ["BRAF V600E", "RAS", "funcao hepatica"],
    requires: [{ marker: "braf_v600", status: "positive" }],
    agents: [
      agent("Encorafenibe", { half_life_hours: 6, clearance_type: "hepatic", emax: 0.72, ec50: 2.5, toxicity: 0.22, bioavailability: 0.86 }),
      agent("Cetuximabe", { half_life_hours: 112, emax: 0.68, ec50: 2.7, toxicity: 0.22 })
    ],
    responseImpact: 28,
    toxicityImpact: 26,
    toxicityBase: 36,
    organsRisk: ["Pele", "Figado", "Gastrointestinal"],
    monitor: ["rash", "ALT/AST", "diarreia", "QT/ECG se risco"],
    timeToEffect: "4 a 8 semanas",
    mechanism: "BRAF + anti-EGFR"
  }),
  protocol({
    code: "regorafenib_crc_late",
    name: "Regorafenibe",
    cancers: ["colorretal"],
    subtypes: ["colorretal"],
    category: "targeted",
    indication: "Opcao oral em colorretal metastatico refratario quando performance e toxicidade permitem.",
    biomarkerLabels: ["funcao hepatica", "pressao arterial", "ECOG"],
    agents: [agent("Regorafenibe", { half_life_hours: 28, clearance_type: "hepatic", emax: 0.52, ec50: 3.2, toxicity: 0.3, bioavailability: 0.69 })],
    responseImpact: 10,
    toxicityImpact: 30,
    toxicityBase: 42,
    organsRisk: ["Figado", "Vascular", "Pele", "Gastrointestinal"],
    monitor: ["ALT/AST", "pressao arterial", "sindrome mao-pe", "diarreia"],
    timeToEffect: "6 a 12 semanas",
    mechanism: "TKI multialvo"
  }),
  protocol({
    code: "tas102_bev_crc_late",
    name: "Trifluridina/Tipiracil + Bevacizumabe",
    cancers: ["colorretal"],
    subtypes: ["colorretal"],
    category: "chemotherapy",
    indication: "Opcao em colorretal metastatico refratario, com atencao a reserva medular e risco vascular.",
    biomarkerLabels: ["hemograma", "pressao arterial", "proteinuria"],
    agents: [
      agent("Trifluridina/Tipiracil", { half_life_hours: 2.1, clearance_type: "mixed", emax: 0.5, ec50: 3.3, toxicity: 0.34, bioavailability: 0.57 }),
      agent("Bevacizumabe", { half_life_hours: 480, emax: 0.56, ec50: 2.8, toxicity: 0.22 })
    ],
    responseImpact: 12,
    toxicityImpact: 30,
    toxicityBase: 42,
    organsRisk: ["Medula", "Vascular", "Gastrointestinal"],
    monitor: ["hemograma", "pressao arterial", "proteinuria", "fadiga"],
    timeToEffect: "6 a 12 semanas",
    mechanism: "Fluoropirimidina oral + anti-VEGF"
  }),
  protocol({
    code: "pembro_msi_crc",
    name: "Pembrolizumabe",
    cancers: ["colorretal", "gastrico", "pancreas", "outro", "prostata"],
    subtypes: [],
    category: "immunotherapy",
    indication: "Tumor MSI-H/dMMR confirmado.",
    biomarkerLabels: ["MSI-H/dMMR"],
    requires: [{ marker: "msi", status: "positive" }],
    agents: [agent("Pembrolizumabe", { half_life_hours: 540, emax: 0.72, ec50: 2.5, toxicity: 0.26 })],
    responseImpact: 32,
    toxicityImpact: 20,
    mechanism: "Anti-PD-1 tumor-agnostico"
  }),
  protocol({
    code: "trastuz_lapat_crc_her2",
    name: "Trastuzumabe + Lapatinibe",
    cancers: ["colorretal"],
    subtypes: ["colorretal"],
    category: "targeted",
    indication: "Colorretal HER2 amplificado e RAS/RAF WT.",
    biomarkerLabels: ["HER2 amplificado", "RAS/RAF WT"],
    requires: [{ marker: "her2", status: "positive" }, { marker: "ras", status: "wild_type" }],
    excludes: [{ marker: "ras", status: "mutated" }],
    agents: [
      agent("Trastuzumabe", { half_life_hours: 672, emax: 0.68, ec50: 2.4, toxicity: 0.2 }),
      agent("Lapatinibe", { half_life_hours: 24, emax: 0.66, ec50: 3.1, toxicity: 0.22 })
    ],
    responseImpact: 28,
    toxicityImpact: 25,
    mechanism: "Anti-HER2"
  }),
  protocol({
    code: "folfirinox_pancreas",
    name: "FOLFIRINOX",
    cancers: ["pancreas"],
    subtypes: ["adenocarcinoma"],
    category: "chemotherapy",
    indication: "Adenocarcinoma de pancreas com ECOG 0-1 e bilirrubina adequada.",
    biomarkerLabels: ["ECOG 0-1", "bilirrubina <= 1,5x LSN"],
    warningRequires: [{ marker: "bilirubin" }],
    agents: [
      agent("Oxaliplatina", { half_life_hours: 14, emax: 0.78, ec50: 4, toxicity: 0.38 }),
      agent("Irinotecano", { half_life_hours: 10, emax: 0.7, ec50: 3.8, toxicity: 0.34 }),
      agent("5-FU", { half_life_hours: 0.3, emax: 0.68, ec50: 3.6, toxicity: 0.28 })
    ],
    responseImpact: 30,
    toxicityImpact: 45,
    mechanism: "Poliquimioterapia"
  }),
  protocol({
    code: "gem_nab_pancreas",
    name: "Gencitabina + nab-Paclitaxel",
    cancers: ["pancreas"],
    subtypes: ["adenocarcinoma"],
    category: "chemotherapy",
    indication: "Adenocarcinoma de pancreas com avaliação de tolerancia clínica.",
    biomarkerLabels: ["função hepática", "hemograma"],
    agents: [
      agent("Gencitabina", { half_life_hours: 1.5, emax: 0.7, ec50: 3.2, toxicity: 0.3 }),
      agent("nab-Paclitaxel", { half_life_hours: 27, emax: 0.78, ec50: 4, toxicity: 0.36 })
    ],
    responseImpact: 26,
    toxicityImpact: 38,
    mechanism: "Quimioterapia"
  }),
  protocol({
    code: "gemcitabina_pancreas",
    name: "Gencitabina",
    cancers: ["pancreas"],
    subtypes: ["adenocarcinoma"],
    category: "chemotherapy",
    indication: "Monoterapia em adenocarcinoma de pancreas quando performance status ou fragilidade limitam combinacoes.",
    biomarkerLabels: ["ECOG", "hemograma", "funcao hepatica", "bilirrubina"],
    warningRequires: [{ marker: "bilirubin" }],
    agents: [agent("Gencitabina", { half_life_hours: 1.5, clearance_type: "renal", emax: 0.58, ec50: 3.2, toxicity: 0.24, dose_formula: "mg/m2 por BSA" })],
    responseImpact: 13,
    toxicityImpact: 22,
    toxicityBase: 32,
    organsRisk: ["Medula", "Figado", "Gastrointestinal"],
    monitor: ["hemograma", "ALT/AST", "bilirrubina", "fadiga"],
    timeToEffect: "4 a 8 semanas",
    mechanism: "Antimetabolito"
  }),
  protocol({
    code: "naliri_5fu_pancreas_2l",
    name: "Irinotecano lipossomal + 5-FU/Leucovorina",
    cancers: ["pancreas"],
    subtypes: ["adenocarcinoma"],
    category: "chemotherapy",
    indication: "Opcao em pancreas metastatico apos exposicao a gencitabina, se reserva funcional permitir.",
    biomarkerLabels: ["linha previa", "hemograma", "diarreia", "funcao hepatica"],
    agents: [
      agent("Irinotecano lipossomal", { half_life_hours: 26, clearance_type: "hepatic", emax: 0.62, ec50: 3.5, toxicity: 0.34, dose_formula: "mg/m2 por BSA" }),
      agent("5-FU/Leucovorina", { half_life_hours: 0.3, clearance_type: "mixed", emax: 0.56, ec50: 3.4, toxicity: 0.26, dose_formula: "mg/m2 por BSA" })
    ],
    responseImpact: 15,
    toxicityImpact: 34,
    toxicityBase: 46,
    organsRisk: ["Medula", "Gastrointestinal", "Figado"],
    monitor: ["hemograma", "diarreia", "ALT/AST", "performance"],
    timeToEffect: "4 a 8 semanas",
    mechanism: "Irinotecano lipossomal + fluoropirimidina"
  }),
  protocol({
    code: "gem_cis_pancreas_brca_palb2",
    name: "Gencitabina + Cisplatina",
    cancers: ["pancreas"],
    subtypes: ["adenocarcinoma"],
    category: "chemotherapy",
    indication: "Opcao em pancreas com alteracao de reparo de DNA, como BRCA1/2 ou PALB2, conforme confirmacao molecular.",
    biomarkerLabels: ["BRCA1/2 ou PALB2", "clearance renal", "hemograma"],
    requires: [{ any: [{ marker: "brca", status: "positive" }, { marker: "palb2", status: "positive" }] }],
    agents: [
      agent("Gencitabina", { half_life_hours: 1.5, clearance_type: "renal", emax: 0.66, ec50: 3.2, toxicity: 0.3, dose_formula: "mg/m2 por BSA" }),
      agent("Cisplatina", { half_life_hours: 24, clearance_type: "renal", emax: 0.72, ec50: 3.1, toxicity: 0.42, dose_formula: "mg/m2 por BSA" })
    ],
    responseImpact: 24,
    toxicityImpact: 40,
    toxicityBase: 52,
    organsRisk: ["Rim", "Medula", "Neurologico", "Ototoxicidade"],
    monitor: ["creatinina", "clearance", "hemograma", "neuropatia", "audicao se sintomas"],
    timeToEffect: "4 a 8 semanas",
    mechanism: "Platina em deficiencia de reparo de DNA"
  }),
  protocol({
    code: "olaparib_brca_pancreas",
    name: "Olaparibe",
    cancers: ["pancreas", "mama", "prostata"],
    category: "targeted",
    indication: "BRCA1/2 mutado confirmado; contexto de manutencao ou linha apropriada.",
    biomarkerLabels: ["BRCA1/2 mutado"],
    requires: [{ marker: "brca", status: "positive" }],
    agents: [agent("Olaparibe", { half_life_hours: 15, emax: 0.7, ec50: 2.8, toxicity: 0.2, bioavailability: 0.6 })],
    responseImpact: 24,
    toxicityImpact: 22,
    mechanism: "Inibidor PARP"
  }),
  protocol({
    code: "trast_pert_doc_mama_her2",
    name: "Trastuzumabe + Pertuzumabe + Taxano",
    cancers: ["mama"],
    category: "targeted",
    indication: "Doenca HER2 positiva.",
    biomarkerLabels: ["HER2 positivo"],
    requires: [{ marker: "her2", status: "positive" }],
    agents: [
      agent("Trastuzumabe", { half_life_hours: 672, emax: 0.68, ec50: 2.4, toxicity: 0.2 }),
      agent("Pertuzumabe", { half_life_hours: 432, emax: 0.66, ec50: 2.6, toxicity: 0.22 }),
      agent("Docetaxel", { half_life_hours: 11, emax: 0.78, ec50: 3.9, toxicity: 0.36 })
    ],
    responseImpact: 34,
    toxicityImpact: 36,
    mechanism: "Anti-HER2 + taxano"
  }),
  protocol({
    code: "cdk46_luminal_mama",
    name: "Inibidor CDK4/6 + terapia endocrina",
    cancers: ["mama"],
    subtypes: ["luminal"],
    category: "hormone",
    indication: "Mama ER+/PR+/HER2-.",
    biomarkerLabels: ["ER/PR positivo", "HER2 negativo"],
    requires: [{ marker: "er_pr", status: "positive" }],
    excludes: [{ marker: "her2", status: "positive" }],
    agents: [
      agent("Palbociclibe/Ribociclibe/Abemaciclibe", { half_life_hours: 29, emax: 0.62, ec50: 2.9, toxicity: 0.2 }),
      agent("Terapia endocrina", { half_life_hours: 48, emax: 0.46, ec50: 2.5, toxicity: 0.12 })
    ],
    responseImpact: 26,
    toxicityImpact: 20,
    mechanism: "CDK4/6 + endocrino"
  }),
  protocol({
    code: "ac_taxano_mama_base",
    name: "Antraciclina + Ciclofosfamida + Taxano",
    cancers: ["mama"],
    category: "chemotherapy",
    indication: "Cenario citotoxico de referencia para cancer de mama quando receptor hormonal, HER2 ou BRCA ainda nao foram confirmados.",
    biomarkerLabels: ["ER/PR", "HER2", "Ki-67", "funcao cardiaca"],
    warningRequires: [{ marker: "her2" }, { marker: "er_pr" }],
    agents: [
      agent("Doxorrubicina", { half_life_hours: 30, clearance_type: "hepatic", emax: 0.72, ec50: 3.4, toxicity: 0.4, dose_formula: "mg/m2 por BSA" }),
      agent("Ciclofosfamida", { half_life_hours: 7, clearance_type: "mixed", emax: 0.66, ec50: 3.8, toxicity: 0.34, dose_formula: "mg/m2 por BSA" }),
      agent("Paclitaxel", { half_life_hours: 6, clearance_type: "hepatic", emax: 0.72, ec50: 4.1, toxicity: 0.34, dose_formula: "mg/m2 por BSA" })
    ],
    responseImpact: 24,
    toxicityImpact: 36,
    toxicityBase: 48,
    organsRisk: ["Medula", "Coracao", "Neurologico"],
    monitor: ["hemograma", "ecocardiograma", "neuropatia", "ALT/AST"],
    timeToEffect: "4 a 8 semanas",
    mechanism: "Quimioterapia para mama"
  }),
  protocol({
    code: "capecitabina_mama_late",
    name: "Capecitabina",
    cancers: ["mama"],
    category: "chemotherapy",
    indication: "Cenario de monoterapia oral em mama metastatica ou linhas posteriores, dependente de contexto clinico.",
    biomarkerLabels: ["hemograma", "funcao renal/hepatica", "DPD se disponivel"],
    agents: [agent("Capecitabina", { half_life_hours: 0.75, clearance_type: "mixed", emax: 0.6, ec50: 3.2, toxicity: 0.22, bioavailability: 0.8, dose_formula: "mg/m2 por BSA" })],
    responseImpact: 14,
    toxicityImpact: 22,
    toxicityBase: 30,
    organsRisk: ["Gastrointestinal", "Pele", "Medula"],
    monitor: ["diarreia", "sindrome mao-pe", "hemograma", "creatinina"],
    timeToEffect: "4 a 8 semanas",
    mechanism: "Fluoropirimidina oral"
  }),
  protocol({
    code: "paclitaxel_mama_metastatic",
    name: "Paclitaxel semanal",
    cancers: ["mama"],
    category: "chemotherapy",
    indication: "Taxano em cancer de mama metastatico ou recidivado quando a equipe opta por quimioterapia sequencial.",
    biomarkerLabels: ["hemograma", "neuropatia", "funcao hepatica"],
    agents: [agent("Paclitaxel", { half_life_hours: 6, clearance_type: "hepatic", cmax_reference: 8, emax: 0.68, ec50: 4.1, toxicity: 0.32, dose_formula: "mg/m2 por BSA" })],
    responseImpact: 17,
    toxicityImpact: 28,
    toxicityBase: 36,
    organsRisk: ["Medula", "Neurologico", "Figado"],
    monitor: ["hemograma", "neuropatia", "ALT/AST"],
    timeToEffect: "4 a 8 semanas",
    mechanism: "Taxano"
  }),
  protocol({
    code: "tdxd_mama_her2",
    name: "Trastuzumabe deruxtecana",
    cancers: ["mama"],
    category: "targeted",
    indication: "ADC anti-HER2 em doenca HER2 positiva ou HER2-low conforme linha, disponibilidade e revisao patologica.",
    biomarkerLabels: ["HER2 positivo/HER2-low", "risco pulmonar"],
    requires: [{ marker: "her2", status: "positive" }],
    agents: [agent("Trastuzumabe deruxtecana", { half_life_hours: 144, clearance_type: "mixed", emax: 0.78, ec50: 2.4, toxicity: 0.3 })],
    responseImpact: 34,
    toxicityImpact: 30,
    toxicityBase: 42,
    organsRisk: ["Pulmao", "Medula", "Gastrointestinal"],
    monitor: ["sintomas respiratorios", "hemograma", "nauseas", "imagem se dispneia"],
    timeToEffect: "6 a 12 semanas",
    mechanism: "ADC anti-HER2"
  }),
  protocol({
    code: "tdm1_mama_her2",
    name: "Trastuzumabe emtansina (T-DM1)",
    cancers: ["mama"],
    category: "targeted",
    indication: "ADC anti-HER2 em cancer de mama HER2 positivo apos exposicao previa a trastuzumabe/taxano ou em contexto apropriado.",
    biomarkerLabels: ["HER2 positivo", "plaquetas", "funcao hepatica"],
    requires: [{ marker: "her2", status: "positive" }],
    agents: [agent("T-DM1", { half_life_hours: 96, clearance_type: "hepatic", emax: 0.66, ec50: 2.9, toxicity: 0.24 })],
    responseImpact: 24,
    toxicityImpact: 24,
    toxicityBase: 34,
    organsRisk: ["Figado", "Medula", "Neurologico"],
    monitor: ["plaquetas", "ALT/AST", "neuropatia"],
    timeToEffect: "6 a 12 semanas",
    mechanism: "ADC anti-HER2"
  }),
  protocol({
    code: "pembro_carbo_pacli_tnbc",
    name: "Pembrolizumabe + Carboplatina + Paclitaxel",
    cancers: ["mama"],
    subtypes: ["triplo_negativo"],
    category: "chemotherapy",
    indication: "Quimioimunoterapia em cancer de mama triplo negativo selecionado, dependente de PD-L1/CPS e contexto clinico.",
    biomarkerLabels: ["triplo negativo", "PD-L1 CPS", "hemograma"],
    warningRequires: [{ marker: "pd_l1" }],
    agents: [
      agent("Pembrolizumabe", { half_life_hours: 540, emax: 0.66, ec50: 2.7, toxicity: 0.24 }),
      agent("Carboplatina", { half_life_hours: 2.5, clearance_type: "renal", cmax_reference: 35, emax: 0.76, ec50: 3.4, toxicity: 0.42, dose_formula: "AUC x (CrCl + 25)" }),
      agent("Paclitaxel", { half_life_hours: 6, clearance_type: "hepatic", emax: 0.68, ec50: 4.1, toxicity: 0.32, dose_formula: "mg/m2 por BSA" })
    ],
    responseImpact: 30,
    toxicityImpact: 42,
    toxicityBase: 54,
    organsRisk: ["Medula", "Pulmao", "Tireoide", "Neurologico"],
    monitor: ["hemograma", "TSH", "sintomas respiratorios", "neuropatia"],
    timeToEffect: "4 a 8 semanas",
    mechanism: "Quimioimunoterapia em mama triplo negativo"
  }),
  protocol({
    code: "sacituzumab_tnbc",
    name: "Sacituzumabe govitecana",
    cancers: ["mama"],
    subtypes: ["triplo_negativo"],
    category: "targeted",
    indication: "ADC TROP-2 em cancer de mama triplo negativo metastatico previamente tratado.",
    biomarkerLabels: ["triplo negativo", "hemograma", "diarreia"],
    agents: [agent("Sacituzumabe govitecana", { half_life_hours: 16, clearance_type: "mixed", emax: 0.68, ec50: 3.0, toxicity: 0.34 })],
    responseImpact: 22,
    toxicityImpact: 34,
    toxicityBase: 46,
    organsRisk: ["Medula", "Gastrointestinal"],
    monitor: ["neutrofilos", "diarreia", "nauseas"],
    timeToEffect: "4 a 8 semanas",
    mechanism: "ADC TROP-2"
  }),
  protocol({
    code: "nivo_ipi_melanoma",
    name: "Nivolumabe + Ipilimumabe",
    cancers: ["melanoma", "renal"],
    category: "immunotherapy",
    indication: "Imunoterapia combinada em melanoma/renal selecionados.",
    biomarkerLabels: ["ECOG", "LDH", "função hepática"],
    agents: [
      agent("Nivolumabe", { half_life_hours: 600, emax: 0.72, ec50: 2.5, toxicity: 0.24 }),
      agent("Ipilimumabe", { half_life_hours: 360, emax: 0.66, ec50: 2.8, toxicity: 0.34 })
    ],
    responseImpact: 34,
    toxicityImpact: 38,
    mechanism: "Anti-PD-1 + anti-CTLA-4"
  }),
  protocol({
    code: "braf_mek_melanoma",
    name: "BRAF/MEK combinado",
    cancers: ["melanoma"],
    category: "targeted",
    indication: "Melanoma BRAF V600E/V600K confirmado.",
    biomarkerLabels: ["BRAF V600"],
    requires: [{ marker: "braf_v600", status: "positive" }],
    agents: [
      agent("Dabrafenibe/Encorafenibe", { half_life_hours: 8, emax: 0.78, ec50: 2.8, toxicity: 0.24 }),
      agent("Trametinibe/Binimetinibe", { half_life_hours: 96, emax: 0.74, ec50: 2.5, toxicity: 0.24 })
    ],
    responseImpact: 36,
    toxicityImpact: 26,
    mechanism: "BRAF/MEK"
  }),
  protocol({
    code: "pembro_melanoma",
    name: "Pembrolizumabe",
    cancers: ["melanoma"],
    category: "immunotherapy",
    indication: "Anti-PD-1 em melanoma avancado/metastatico ou adjuvante conforme estadio e risco.",
    biomarkerLabels: ["melanoma", "LDH", "ECOG", "funcao hepatica"],
    agents: [agent("Pembrolizumabe", { half_life_hours: 540, emax: 0.7, ec50: 2.6, toxicity: 0.24 })],
    responseImpact: 28,
    toxicityImpact: 22,
    toxicityBase: 30,
    organsRisk: ["Pele", "Intestino", "Figado", "Tireoide"],
    monitor: ["TSH", "ALT/AST", "diarreia", "rash"],
    timeToEffect: "6 a 12 semanas",
    mechanism: "Anti-PD-1"
  }),
  protocol({
    code: "nivo_relatlimab_melanoma",
    name: "Nivolumabe + Relatlimabe",
    cancers: ["melanoma"],
    category: "immunotherapy",
    indication: "Duplo checkpoint PD-1/LAG-3 em melanoma avancado selecionado.",
    biomarkerLabels: ["melanoma", "eventos imunomediados", "LDH"],
    agents: [
      agent("Nivolumabe", { half_life_hours: 600, emax: 0.68, ec50: 2.7, toxicity: 0.24 }),
      agent("Relatlimabe", { half_life_hours: 384, emax: 0.58, ec50: 3.0, toxicity: 0.22 })
    ],
    responseImpact: 30,
    toxicityImpact: 28,
    toxicityBase: 38,
    organsRisk: ["Figado", "Intestino", "Tireoide", "Pulmao"],
    monitor: ["ALT/AST", "TSH", "diarreia", "sintomas respiratorios"],
    timeToEffect: "6 a 12 semanas",
    mechanism: "Anti-PD-1 + anti-LAG-3"
  }),
  protocol({
    code: "encor_bini_melanoma_braf",
    name: "Encorafenibe + Binimetinibe",
    cancers: ["melanoma"],
    category: "targeted",
    indication: "Melanoma com BRAF V600 confirmado.",
    biomarkerLabels: ["BRAF V600", "funcao hepatica", "QT/ECG"],
    requires: [{ marker: "braf_v600", status: "positive" }],
    agents: [
      agent("Encorafenibe", { half_life_hours: 6, emax: 0.76, ec50: 2.5, toxicity: 0.22 }),
      agent("Binimetinibe", { half_life_hours: 4, emax: 0.7, ec50: 2.6, toxicity: 0.22 })
    ],
    responseImpact: 34,
    toxicityImpact: 24,
    toxicityBase: 34,
    organsRisk: ["Pele", "Coracao", "Figado", "Ocular"],
    monitor: ["pele", "ALT/AST", "ecocardiograma", "sintomas visuais"],
    timeToEffect: "2 a 6 semanas",
    mechanism: "BRAF + MEK"
  }),
  protocol({
    code: "pembro_axitinib_renal",
    name: "Pembrolizumabe + Axitinibe",
    cancers: ["renal"],
    subtypes: ["celulas_claras"],
    category: "targeted",
    indication: "Carcinoma renal celulas claras em 1L.",
    biomarkerLabels: ["função renal", "pressao arterial"],
    agents: [
      agent("Pembrolizumabe", { half_life_hours: 540, emax: 0.72, ec50: 2.5, toxicity: 0.26 }),
      agent("Axitinibe", { half_life_hours: 6, emax: 0.66, ec50: 3.2, toxicity: 0.26 })
    ],
    responseImpact: 32,
    toxicityImpact: 32,
    mechanism: "Anti-PD-1 + TKI VEGFR"
  }),
  protocol({
    code: "nivo_cabo_renal",
    name: "Nivolumabe + Cabozantinibe",
    cancers: ["renal"],
    subtypes: ["celulas_claras"],
    category: "targeted",
    indication: "Carcinoma renal avancado de celulas claras em 1L ou contexto selecionado.",
    biomarkerLabels: ["IMDC", "pressao arterial", "funcao renal/hepatica"],
    agents: [
      agent("Nivolumabe", { half_life_hours: 600, emax: 0.68, ec50: 2.7, toxicity: 0.24 }),
      agent("Cabozantinibe", { half_life_hours: 99, clearance_type: "hepatic", emax: 0.68, ec50: 3.1, toxicity: 0.28, bioavailability: 0.7 })
    ],
    responseImpact: 32,
    toxicityImpact: 34,
    toxicityBase: 46,
    organsRisk: ["Vascular", "Figado", "Tireoide", "Gastrointestinal"],
    monitor: ["pressao arterial", "ALT/AST", "TSH", "diarreia"],
    timeToEffect: "6 a 12 semanas",
    mechanism: "Anti-PD-1 + TKI VEGFR/MET"
  }),
  protocol({
    code: "pembro_lenva_renal",
    name: "Pembrolizumabe + Lenvatinibe",
    cancers: ["renal"],
    subtypes: ["celulas_claras"],
    category: "targeted",
    indication: "Carcinoma renal avancado selecionado, combinando imunoterapia e TKI antiangiogenico.",
    biomarkerLabels: ["IMDC", "pressao arterial", "proteinuria", "TSH"],
    agents: [
      agent("Pembrolizumabe", { half_life_hours: 540, emax: 0.7, ec50: 2.6, toxicity: 0.24 }),
      agent("Lenvatinibe", { half_life_hours: 28, clearance_type: "hepatic", emax: 0.7, ec50: 3.0, toxicity: 0.3, bioavailability: 0.85 })
    ],
    responseImpact: 35,
    toxicityImpact: 38,
    toxicityBase: 50,
    organsRisk: ["Vascular", "Rim", "Tireoide", "Gastrointestinal"],
    monitor: ["pressao arterial", "proteinuria", "TSH", "diarreia"],
    timeToEffect: "6 a 12 semanas",
    mechanism: "Anti-PD-1 + TKI VEGFR"
  }),
  protocol({
    code: "cabozantinib_renal",
    name: "Cabozantinibe",
    cancers: ["renal"],
    category: "targeted",
    indication: "TKI em carcinoma renal avancado, frequentemente em linha subsequente ou quando monoterapia e apropriada.",
    biomarkerLabels: ["pressao arterial", "funcao hepatica", "diarreia"],
    agents: [agent("Cabozantinibe", { half_life_hours: 99, clearance_type: "hepatic", emax: 0.62, ec50: 3.1, toxicity: 0.26, bioavailability: 0.7 })],
    responseImpact: 21,
    toxicityImpact: 26,
    toxicityBase: 36,
    organsRisk: ["Vascular", "Figado", "Gastrointestinal"],
    monitor: ["pressao arterial", "ALT/AST", "diarreia", "mucosite"],
    timeToEffect: "6 a 12 semanas",
    mechanism: "TKI VEGFR/MET/AXL"
  }),
  protocol({
    code: "lenva_everolimus_renal",
    name: "Lenvatinibe + Everolimo",
    cancers: ["renal"],
    category: "targeted",
    indication: "Opcao em carcinoma renal avancado em linha subsequente selecionada.",
    biomarkerLabels: ["funcao renal", "pressao arterial", "glicose/lipidios"],
    agents: [
      agent("Lenvatinibe", { half_life_hours: 28, clearance_type: "hepatic", emax: 0.62, ec50: 3.2, toxicity: 0.28 }),
      agent("Everolimo", { half_life_hours: 30, clearance_type: "hepatic", emax: 0.5, ec50: 2.8, toxicity: 0.24, bioavailability: 0.3 })
    ],
    responseImpact: 22,
    toxicityImpact: 32,
    toxicityBase: 42,
    organsRisk: ["Rim", "Metabolico", "Pulmao", "Vascular"],
    monitor: ["creatinina", "proteinuria", "glicose", "sintomas respiratorios"],
    timeToEffect: "6 a 12 semanas",
    mechanism: "TKI VEGFR + mTOR"
  }),
  protocol({
    code: "adt_enzalutamide_prostate",
    name: "ADT + Enzalutamida",
    cancers: ["prostata"],
    category: "hormone",
    indication: "Câncer de prostata hormonio-sensivel ou resistente conforme contexto.",
    biomarkerLabels: ["PSA", "testosterona/castracao"],
    agents: [
      agent("ADT", { half_life_hours: 720, emax: 0.55, ec50: 2.2, toxicity: 0.16 }),
      agent("Enzalutamida", { half_life_hours: 138, emax: 0.62, ec50: 2.9, toxicity: 0.18 })
    ],
    responseImpact: 26,
    toxicityImpact: 18,
    mechanism: "Bloqueio androgenico"
  }),
  protocol({
    code: "adt_abiraterona_prostate",
    name: "ADT + Abiraterona + Prednisona",
    cancers: ["prostata"],
    category: "hormone",
    indication: "Cenario de intensificacao hormonal em prostata metastatico hormoniio-sensivel ou resistente conforme linha.",
    biomarkerLabels: ["PSA", "testosterona", "funcao hepatica", "potassio"],
    agents: [
      agent("ADT", { half_life_hours: 720, emax: 0.55, ec50: 2.2, toxicity: 0.16 }),
      agent("Abiraterona", { half_life_hours: 12, clearance_type: "hepatic", emax: 0.64, ec50: 2.7, toxicity: 0.18, bioavailability: 0.5 }),
      agent("Prednisona", { half_life_hours: 4, emax: 0.08, ec50: 1.5, toxicity: 0.06 })
    ],
    responseImpact: 27,
    toxicityImpact: 20,
    toxicityBase: 30,
    organsRisk: ["Figado", "Cardiovascular", "Metabolico"],
    monitor: ["PSA", "testosterona", "ALT/AST", "potassio", "pressao arterial"],
    timeToEffect: "4 a 12 semanas",
    mechanism: "Bloqueio androgenico intensificado"
  }),
  protocol({
    code: "adt_docetaxel_prostate",
    name: "ADT + Docetaxel",
    cancers: ["prostata"],
    category: "chemotherapy",
    indication: "Intensificacao com taxano em cancer de prostata metastatico selecionado, especialmente alto volume/alto risco.",
    biomarkerLabels: ["PSA", "hemograma", "funcao hepatica", "volume de doenca"],
    agents: [
      agent("ADT", { half_life_hours: 720, emax: 0.55, ec50: 2.2, toxicity: 0.16 }),
      agent("Docetaxel", { half_life_hours: 12, clearance_type: "hepatic", emax: 0.66, ec50: 3.4, toxicity: 0.38, dose_formula: "mg/m2 por BSA" })
    ],
    responseImpact: 25,
    toxicityImpact: 34,
    toxicityBase: 44,
    organsRisk: ["Medula", "Figado", "Neurologico"],
    monitor: ["hemograma", "ALT/AST", "neuropatia", "PSA"],
    timeToEffect: "4 a 8 semanas",
    mechanism: "Hormonioterapia + taxano"
  }),
  protocol({
    code: "cabazitaxel_prostate",
    name: "Cabazitaxel",
    cancers: ["prostata"],
    category: "chemotherapy",
    indication: "Taxano em prostata resistente a castracao apos docetaxel ou conforme sequenciamento.",
    biomarkerLabels: ["hemograma", "PSA", "funcao hepatica"],
    agents: [agent("Cabazitaxel", { half_life_hours: 95, clearance_type: "hepatic", emax: 0.64, ec50: 3.6, toxicity: 0.42, dose_formula: "mg/m2 por BSA" })],
    responseImpact: 18,
    toxicityImpact: 38,
    toxicityBase: 50,
    organsRisk: ["Medula", "Gastrointestinal", "Figado"],
    monitor: ["neutrofilos", "diarreia", "ALT/AST", "PSA"],
    timeToEffect: "4 a 8 semanas",
    mechanism: "Taxano"
  }),
  protocol({
    code: "lu177_psma_prostate",
    name: "Lutecio-177 PSMA",
    cancers: ["prostata"],
    category: "targeted",
    indication: "Radioligante PSMA em prostata metastatico resistente a castracao com captacao PSMA adequada e linha apropriada.",
    biomarkerLabels: ["PSMA PET positivo", "hemograma", "funcao renal"],
    warningRequires: [{ marker: "psma" }],
    agents: [agent("Lu-177 PSMA", { half_life_hours: 160, clearance_type: "renal", emax: 0.7, ec50: 2.8, toxicity: 0.28 })],
    responseImpact: 24,
    toxicityImpact: 28,
    toxicityBase: 38,
    organsRisk: ["Medula", "Rim", "Glandulas salivares"],
    monitor: ["hemograma", "creatinina", "xerostomia", "PSA"],
    timeToEffect: "6 a 12 semanas",
    mechanism: "Radioligante PSMA"
  }),
  protocol({
    code: "folfox_gastrico_base",
    name: "FOLFOX / CAPOX",
    cancers: ["gastrico"],
    category: "chemotherapy",
    indication: "Cenario de quimioterapia fluoropirimidina + platina em cancer gastrico quando HER2, PD-L1 CPS e MSI ainda nao estao completos.",
    biomarkerLabels: ["HER2", "PD-L1 CPS", "MSI/MMR", "albumina"],
    warningRequires: [{ marker: "her2" }, { marker: "pd_l1" }, { marker: "msi" }],
    agents: [
      agent("Oxaliplatina", { half_life_hours: 14, clearance_type: "renal", emax: 0.78, ec50: 4, toxicity: 0.38, dose_formula: "mg/m2 por BSA" }),
      agent("5-FU/Capecitabina", { half_life_hours: 0.5, clearance_type: "mixed", emax: 0.66, ec50: 3.6, toxicity: 0.28, dose_formula: "mg/m2 por BSA" })
    ],
    responseImpact: 24,
    toxicityImpact: 34,
    toxicityBase: 46,
    organsRisk: ["Medula", "Gastrointestinal", "Neurologico"],
    monitor: ["hemograma", "albumina", "creatinina", "neuropatia"],
    timeToEffect: "4 a 8 semanas",
    mechanism: "Quimioterapia fluoropirimidina + platina"
  }),
  protocol({
    code: "folfox_nivo_gastrico_cps",
    name: "FOLFOX/CAPOX + Nivolumabe",
    cancers: ["gastrico"],
    category: "chemotherapy",
    indication: "Cenario quimioimunoterapico em gastrico selecionado; exige revisao de PD-L1 CPS, MSI/MMR e funcao organica.",
    biomarkerLabels: ["PD-L1 CPS", "MSI/MMR", "funcao hepatica/renal"],
    warningRequires: [{ marker: "pd_l1" }, { marker: "msi" }],
    agents: [
      agent("Nivolumabe", { half_life_hours: 600, emax: 0.68, ec50: 2.7, toxicity: 0.24 }),
      agent("Oxaliplatina", { half_life_hours: 14, clearance_type: "renal", emax: 0.78, ec50: 4, toxicity: 0.38 }),
      agent("5-FU/Capecitabina", { half_life_hours: 0.5, clearance_type: "mixed", emax: 0.66, ec50: 3.6, toxicity: 0.28 })
    ],
    responseImpact: 30,
    toxicityImpact: 42,
    toxicityBase: 54,
    organsRisk: ["Medula", "Gastrointestinal", "Tireoide", "Figado"],
    monitor: ["hemograma", "TSH", "ALT/AST", "albumina"],
    timeToEffect: "4 a 8 semanas",
    mechanism: "Quimioimunoterapia gastrica"
  }),
  protocol({
    code: "flot_gastrico_periop",
    name: "FLOT",
    cancers: ["gastrico"],
    category: "chemotherapy",
    indication: "Esquema perioperatorio para adenocarcinoma gastrico ou juncao gastroesofagica ressecavel em paciente apto.",
    biomarkerLabels: ["estadiamento", "ECOG", "albumina", "funcao renal/hepatica"],
    agents: [
      agent("Docetaxel", { half_life_hours: 12, clearance_type: "hepatic", emax: 0.66, ec50: 3.4, toxicity: 0.38, dose_formula: "mg/m2 por BSA" }),
      agent("Oxaliplatina", { half_life_hours: 14, clearance_type: "renal", emax: 0.78, ec50: 4, toxicity: 0.38, dose_formula: "mg/m2 por BSA" }),
      agent("5-FU", { half_life_hours: 0.3, clearance_type: "mixed", emax: 0.68, ec50: 3.6, toxicity: 0.28, dose_formula: "mg/m2 por BSA" }),
      agent("Leucovorina", { half_life_hours: 6, emax: 0.1, ec50: 1.2, toxicity: 0.04 })
    ],
    responseImpact: 30,
    toxicityImpact: 44,
    toxicityBase: 56,
    organsRisk: ["Medula", "Gastrointestinal", "Neurologico", "Figado"],
    monitor: ["hemograma", "albumina", "neuropatia", "ALT/AST", "performance"],
    timeToEffect: "4 a 8 semanas",
    mechanism: "Quimioterapia perioperatoria"
  }),
  protocol({
    code: "trastuz_platina_fluor_gastrico_her2",
    name: "Trastuzumabe + Platina + Fluoropirimidina",
    cancers: ["gastrico"],
    category: "targeted",
    indication: "Adenocarcinoma gastrico ou juncao gastroesofagica HER2 positivo, com confirmacao por IHQ/FISH conforme padrao local.",
    biomarkerLabels: ["HER2 positivo", "ecocardiograma", "funcao renal"],
    requires: [{ marker: "her2", status: "positive" }],
    agents: [
      agent("Trastuzumabe", { half_life_hours: 672, emax: 0.68, ec50: 2.4, toxicity: 0.2 }),
      agent("Oxaliplatina/Cisplatina", { half_life_hours: 14, clearance_type: "renal", emax: 0.76, ec50: 3.6, toxicity: 0.38, dose_formula: "mg/m2 por BSA" }),
      agent("5-FU/Capecitabina", { half_life_hours: 0.5, clearance_type: "mixed", emax: 0.64, ec50: 3.6, toxicity: 0.28, dose_formula: "mg/m2 por BSA" })
    ],
    responseImpact: 31,
    toxicityImpact: 36,
    toxicityBase: 48,
    organsRisk: ["Coracao", "Medula", "Rim", "Gastrointestinal"],
    monitor: ["ecocardiograma", "hemograma", "creatinina", "nauseas"],
    timeToEffect: "4 a 8 semanas",
    mechanism: "Anti-HER2 + quimioterapia"
  }),
  protocol({
    code: "pembro_trastuz_platina_gastrico_her2",
    name: "Pembrolizumabe + Trastuzumabe + Platina/Fluoropirimidina",
    cancers: ["gastrico"],
    category: "targeted",
    indication: "Cenario HER2 positivo com componente imune selecionado; revisar PD-L1 CPS, MSI/MMR e elegibilidade institucional.",
    biomarkerLabels: ["HER2 positivo", "PD-L1 CPS", "MSI/MMR", "ecocardiograma"],
    requires: [{ marker: "her2", status: "positive" }],
    warningRequires: [{ marker: "pd_l1" }, { marker: "msi" }],
    agents: [
      agent("Pembrolizumabe", { half_life_hours: 540, emax: 0.66, ec50: 2.7, toxicity: 0.24 }),
      agent("Trastuzumabe", { half_life_hours: 672, emax: 0.68, ec50: 2.4, toxicity: 0.2 }),
      agent("Oxaliplatina/Cisplatina", { half_life_hours: 14, clearance_type: "renal", emax: 0.76, ec50: 3.6, toxicity: 0.38 }),
      agent("5-FU/Capecitabina", { half_life_hours: 0.5, clearance_type: "mixed", emax: 0.64, ec50: 3.6, toxicity: 0.28 })
    ],
    responseImpact: 36,
    toxicityImpact: 44,
    toxicityBase: 56,
    organsRisk: ["Coracao", "Medula", "Tireoide", "Figado", "Rim"],
    monitor: ["ecocardiograma", "TSH", "hemograma", "creatinina", "ALT/AST"],
    timeToEffect: "4 a 8 semanas",
    mechanism: "Quimioimunoterapia + anti-HER2"
  }),
  protocol({
    code: "ramucirumab_paclitaxel_gastrico_2l",
    name: "Ramucirumabe + Paclitaxel",
    cancers: ["gastrico"],
    category: "targeted",
    indication: "Opcao em cancer gastrico ou juncao gastroesofagica avancado apos progressao em platina/fluoropirimidina.",
    biomarkerLabels: ["linha previa", "pressao arterial", "risco sangramento", "neuropatia"],
    agents: [
      agent("Ramucirumabe", { half_life_hours: 336, emax: 0.58, ec50: 2.7, toxicity: 0.22 }),
      agent("Paclitaxel", { half_life_hours: 6, clearance_type: "hepatic", emax: 0.68, ec50: 4.1, toxicity: 0.32, dose_formula: "mg/m2 por BSA" })
    ],
    responseImpact: 20,
    toxicityImpact: 32,
    toxicityBase: 44,
    organsRisk: ["Vascular", "Medula", "Neurologico", "Gastrointestinal"],
    monitor: ["pressao arterial", "proteinuria", "hemograma", "neuropatia", "sangramento"],
    timeToEffect: "4 a 8 semanas",
    mechanism: "Anti-VEGFR2 + taxano"
  }),
  protocol({
    code: "tas102_gastrico_late",
    name: "Trifluridina/Tipiracil",
    cancers: ["gastrico"],
    category: "chemotherapy",
    indication: "Opcao em gastrico metastatico previamente tratado, com foco em reserva medular e performance.",
    biomarkerLabels: ["hemograma", "ECOG", "nutricao"],
    agents: [agent("Trifluridina/Tipiracil", { half_life_hours: 2.1, clearance_type: "mixed", emax: 0.48, ec50: 3.3, toxicity: 0.32, bioavailability: 0.57 })],
    responseImpact: 9,
    toxicityImpact: 28,
    toxicityBase: 40,
    organsRisk: ["Medula", "Gastrointestinal"],
    monitor: ["hemograma", "fadiga", "nauseas", "diarreia"],
    timeToEffect: "6 a 12 semanas",
    mechanism: "Fluoropirimidina oral"
  }),
  protocol({
    code: "platinum_taxane_solid_base",
    name: "Platina + Taxano",
    cancers: ["outro"],
    category: "chemotherapy",
    indication: "Cenario sistemico generico para tumor solido sem protocolo especifico cadastrado; usar apenas como hipotese ate confirmar histologia e diretriz.",
    biomarkerLabels: ["histologia", "funcao renal", "funcao hepatica", "hemograma"],
    agents: [
      agent("Carboplatina", { half_life_hours: 2.5, clearance_type: "renal", cmax_reference: 35, emax: 0.72, ec50: 3.6, toxicity: 0.42, dose_formula: "AUC x (CrCl + 25)" }),
      agent("Paclitaxel", { half_life_hours: 6, clearance_type: "hepatic", cmax_reference: 8, emax: 0.68, ec50: 4.1, toxicity: 0.34, dose_formula: "mg/m2 por BSA" })
    ],
    responseImpact: 18,
    toxicityImpact: 36,
    toxicityBase: 48,
    organsRisk: ["Medula", "Rim", "Neurologico"],
    monitor: ["hemograma", "creatinina", "neuropatia", "ALT/AST"],
    timeToEffect: "4 a 8 semanas",
    mechanism: "Quimioterapia generica para tumor solido"
  }),
  protocol({
    code: "anti_pd1_tumor_agnostic_hypothesis",
    name: "Anti-PD-1/PD-L1",
    cancers: ["todos"],
    category: "immunotherapy",
    indication: "Hipotese tumor-agnostica quando ha suspeita de elegibilidade imunologica; confirmar PD-L1, MSI/MMR, TMB e contraindicacoes antes de interpretar.",
    biomarkerLabels: ["PD-L1", "MSI/MMR", "TMB", "doenca autoimune"],
    warningRequires: [{ marker: "pd_l1" }, { marker: "msi" }, { marker: "tmb" }],
    agents: [agent("Anti-PD-1/PD-L1", { half_life_hours: 540, emax: 0.58, ec50: 3.0, toxicity: 0.22 })],
    responseImpact: 14,
    toxicityImpact: 18,
    toxicityBase: 24,
    organsRisk: ["Pulmao", "Figado", "Tireoide", "Intestino"],
    monitor: ["TSH", "ALT/AST", "sintomas respiratorios", "diarreia"],
    timeToEffect: "6 a 12 semanas",
    mechanism: "Imunoterapia exploratoria"
  }),
  protocol({
    code: "pembro_msi_tmb_solid",
    name: "Pembrolizumabe MSI-H/dMMR ou TMB alto",
    cancers: ["todos"],
    category: "immunotherapy",
    indication: "Hipotese tumor-agnostica quando MSI-H/dMMR ou TMB alto estao confirmados; interpretar dentro da indicacao e linha aprovadas.",
    biomarkerLabels: ["MSI-H/dMMR", "TMB >= 10 mut/Mb", "doenca autoimune"],
    requires: [{ any: [{ marker: "msi", status: "positive" }, { marker: "tmb", min: 10 }] }],
    agents: [agent("Pembrolizumabe", { half_life_hours: 540, emax: 0.72, ec50: 2.5, toxicity: 0.26 })],
    responseImpact: 30,
    toxicityImpact: 20,
    toxicityBase: 28,
    organsRisk: ["Pulmao", "Figado", "Tireoide", "Intestino"],
    monitor: ["TSH", "ALT/AST", "sintomas respiratorios", "diarreia"],
    timeToEffect: "6 a 12 semanas",
    mechanism: "Anti-PD-1 tumor-agnostico biomarcador-dirigido"
  }),
  protocol({
    code: "laro_entre_ntrk_solid",
    name: "Larotrectinibe / Entrectinibe",
    cancers: ["todos"],
    category: "targeted",
    indication: "Tumor solido com fusao NTRK confirmada, quando nao ha alternativa satisfatoria ou conforme indicacao local.",
    biomarkerLabels: ["fusao NTRK", "funcao hepatica", "neurologico"],
    requires: [{ marker: "ntrk", status: "positive" }],
    agents: [
      agent("Larotrectinibe", { half_life_hours: 3, clearance_type: "hepatic", emax: 0.72, ec50: 2.4, toxicity: 0.18, bioavailability: 0.34 }),
      agent("Entrectinibe", { half_life_hours: 20, clearance_type: "hepatic", emax: 0.7, ec50: 2.6, toxicity: 0.22, bioavailability: 0.5 })
    ],
    responseImpact: 34,
    toxicityImpact: 22,
    toxicityBase: 32,
    organsRisk: ["Neurologico", "Figado", "Cardiovascular"],
    monitor: ["ALT/AST", "tontura", "edema", "ECG se risco"],
    timeToEffect: "4 a 8 semanas",
    mechanism: "Inibidor TRK tumor-agnostico"
  }),
  protocol({
    code: "tdxd_her2_solid",
    name: "Trastuzumabe deruxtecana HER2",
    cancers: ["todos"],
    category: "targeted",
    indication: "Tumor solido HER2 positivo selecionado; requer confirmacao patologica e avaliacao de risco pulmonar.",
    biomarkerLabels: ["HER2 positivo", "risco pneumonite", "hemograma"],
    requires: [{ marker: "her2", status: "positive" }],
    agents: [agent("Trastuzumabe deruxtecana", { half_life_hours: 144, clearance_type: "mixed", emax: 0.76, ec50: 2.4, toxicity: 0.3 })],
    responseImpact: 32,
    toxicityImpact: 30,
    toxicityBase: 42,
    organsRisk: ["Pulmao", "Medula", "Gastrointestinal"],
    monitor: ["sintomas respiratorios", "hemograma", "nauseas", "imagem se dispneia"],
    timeToEffect: "6 a 12 semanas",
    mechanism: "ADC anti-HER2 tumor-agnostico"
  }),
  protocol({
    code: "selpercatinib_ret_solid",
    name: "Selpercatinibe",
    cancers: ["todos"],
    category: "targeted",
    indication: "Tumor solido com fusao RET confirmada ou contexto molecular acionavel, conforme aprovacao e acesso local.",
    biomarkerLabels: ["RET positivo", "pressao arterial", "QT/ECG", "funcao hepatica"],
    requires: [{ marker: "ret", status: "positive" }],
    agents: [agent("Selpercatinibe", { half_life_hours: 32, clearance_type: "hepatic", emax: 0.72, ec50: 2.8, toxicity: 0.22, bioavailability: 0.73 })],
    responseImpact: 30,
    toxicityImpact: 24,
    toxicityBase: 34,
    organsRisk: ["Figado", "Cardiovascular", "Vascular"],
    monitor: ["ALT/AST", "pressao arterial", "ECG/QT", "eletrolitos"],
    timeToEffect: "4 a 8 semanas",
    mechanism: "Inibidor RET"
  }),
  protocol({
    code: "supportive_optimization_solid",
    name: "Otimização clínica de suporte",
    cancers: ["todos"],
    category: "support",
    indication: "Cenario de suporte para reduzir risco de toxicidade antes ou durante terapia sistemica.",
    biomarkerLabels: ["ECOG", "albumina", "hemograma", "funcao renal/hepatica"],
    agents: [agent("Suporte clinico", { half_life_hours: 24, emax: 0.12, ec50: 2, toxicity: 0.04 })],
    responseImpact: 3,
    toxicityImpact: -8,
    toxicityBase: 8,
    organsRisk: ["Geral"],
    monitor: ["ECOG", "nutricao", "sintomas", "laboratorio"],
    timeToEffect: "dias a semanas",
    mechanism: "Suporte e ajuste de risco"
  }),
  protocol({
    code: "ngs_review_solid",
    name: "Painel molecular amplo (NGS)",
    cancers: ["outro", "pulmao", "mama", "melanoma", "renal", "colorretal", "gastrico", "pancreas", "prostata"],
    category: "procedure",
    simulatable: false,
    indication: "Apoio para confirmar alvos acionaveis antes de terapia alvo.",
    biomarkerLabels: ["MSI", "TMB", "NTRK", "RET", "BRAF", "HER2"],
    agents: [],
    responseImpact: 0,
    toxicityImpact: 0,
    timeToEffect: "resultado conforme laboratorio",
    mechanism: "Confirmação diagnostica molecular"
  })
];

function normalizeText(value) {
  return String(value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

function marker(profile, key) {
  return profile?.markers?.[key] || { available: false, status: "unknown", numeric: null };
}

const MARKER_LABELS = {
  alk: "ALK",
  braf: "BRAF V600",
  brca: "BRCA1/2",
  egfr: "EGFR",
  er_pr: "receptores hormonais ER/PR",
  her2: "HER2",
  kras: "KRAS",
  msi: "MSI-H/dMMR",
  nras: "NRAS",
  ntrk: "fusão NTRK",
  pd_l1: "PD-L1",
  ret: "fusão RET",
  ros1: "ROS1",
  tmb: "TMB"
};

function markerLabel(key) {
  return MARKER_LABELS[key] || String(key || "critério clínico-molecular").replaceAll("_", " ");
}

function requirementLabel(requirement) {
  if (Array.isArray(requirement?.any)) {
    return requirement.any.map(requirementLabel).join(" ou ");
  }
  return markerLabel(requirement?.marker);
}

function requirementSatisfied(profile, requirement) {
  if (Array.isArray(requirement.any)) {
    const results = requirement.any.map((item) => requirementSatisfied(profile, item));
    return {
      ok: results.some((item) => item.ok),
      missing: results.every((item) => item.missing)
    };
  }
  const value = marker(profile, requirement.marker);
  if (!value.available) return { ok: false, missing: true };
  if (typeof requirement.min === "number") return { ok: Number(value.numeric) >= requirement.min, missing: false };
  if (typeof requirement.max === "number") return { ok: Number(value.numeric) <= requirement.max, missing: false };
  if (requirement.status) return { ok: value.status === requirement.status, missing: false };
  return { ok: true, missing: false };
}

function isExcluded(profile, exclusion) {
  const value = marker(profile, exclusion.marker);
  if (!value.available) return false;
  if (exclusion.status) return value.status === exclusion.status;
  if (typeof exclusion.min === "number") return Number(value.numeric) >= exclusion.min;
  if (typeof exclusion.max === "number") return Number(value.numeric) <= exclusion.max;
  return false;
}

function cancerMatches(treatment, profile) {
  if (!treatment.cancers?.length) return true;
  return treatment.cancers.includes(profile.cancerGroup)
    || treatment.cancers.includes("todos")
    || (profile.cancerGroup === "outro" && treatment.cancers.includes("outro"));
}

function subtypeMatches(treatment, profile) {
  if (!treatment.subtypes?.length) return true;
  if (!profile.subtype) return true;
  return treatment.subtypes.includes(profile.subtype) || treatment.subtypes.includes("cpnpc") && profile.subtype.startsWith("cpnpc");
}

function treatmentEligibility(treatment, profile) {
  const reasons = [];
  const warnings = [...(treatment.warnings || [])];

  for (const exclusion of treatment.excludes || []) {
    if (isExcluded(profile, exclusion)) {
      reasons.push(`Incompatibilidade clínica identificada neste paciente: ${requirementLabel(exclusion)}.`);
    }
  }
  for (const requirement of treatment.requires || []) {
    const result = requirementSatisfied(profile, requirement);
    if (!result.ok) {
      reasons.push(result.missing
        ? `Exame obrigatório ausente para este paciente: ${requirementLabel(requirement)}.`
        : `O perfil do paciente não atende ao critério obrigatório: ${requirementLabel(requirement)}.`);
    }
  }
  for (const requirement of treatment.warningRequires || []) {
    const result = requirementSatisfied(profile, requirement);
    if (result.missing) warnings.push(`Exame confirmatório pendente para ${requirementLabel(requirement)}.`);
    else if (!result.ok) warnings.push(`Parâmetro ${requirementLabel(requirement)} fora do critério preferencial.`);
  }
  if (treatment.simulatable === false) {
    reasons.push(treatment.simulationBlockReason || "Item informativo sem parâmetros matemáticos para simulação.");
  }

  return {
    eligible: reasons.length === 0 && treatment.simulatable !== false,
    reasons: [...new Set(reasons)],
    warnings: [...new Set(warnings)]
  };
}

function treatmentToUi(treatment, profile, eligibility) {
  const availableForSimulation = eligibility.eligible && treatment.simulatable !== false;
  const personalizacao = eligibility.reasons.length
    ? eligibility.reasons.join(" ")
    : eligibility.warnings.length
      ? eligibility.warnings.join(" ")
      : treatment.sourceKind === "custom"
        ? "Protocolo personalizado disponível com as limitações registradas."
        : "Disponível para o perfil clínico-molecular identificado neste paciente.";

  return {
    id: treatment.code,
    nome: treatment.name,
    categoria: CATEGORY_LABEL[treatment.category] || "Tratamento",
    categoryCode: treatment.category,
    descricao: treatment.mechanism,
    indicacao: treatment.indication,
    risco: treatment.risk,
    icone: treatment.name.split(/\s|\+/).filter(Boolean).slice(0, 2).map((item) => item[0]).join("").toUpperCase(),
    perfis: [profile.cancerGroup, "todos"],
    biomarcadores: treatment.biomarkerLabels || [],
    personalizacao,
    impactoResposta: treatment.responseImpact,
    impactoRisco: treatment.toxicityImpact,
    orr: treatment.orr,
    pfsMeses: treatment.pfsMonths,
    osMeses: treatment.osMonths,
    toxicidadeBase: treatment.toxicityBase,
    orgaosRisco: treatment.organsRisk || [],
    monitoramento: treatment.monitor || [],
    tempoEfeito: treatment.timeToEffect,
    warnings: eligibility.warnings,
    agents: treatment.agents || [],
    availability: availableForSimulation ? "eligible" : treatment.simulatable === false ? "descriptive_only" : "blocked",
    eligible: availableForSimulation,
    simulatable: availableForSimulation,
    simulationBlockReason: eligibility.reasons.join(" ") || treatment.simulationBlockReason || null,
    conflictGroup: treatmentConflictGroup(treatment) || null,
    sourceKind: treatment.sourceKind || "curated",
    catalogVersion: treatment.catalogVersion || null,
    clinicalEvidenceLevel: treatment.clinicalEvidenceLevel || null,
    modelEvidenceLevel: treatment.modelEvidenceLevel || null,
    validationStatus: treatment.validationStatus || null,
    reviewStatus: treatment.reviewStatus || null,
    regulatoryStatus: treatment.regulatoryStatus || null,
    evidenceSources: treatment.evidenceSources || [],
    offLabel: Boolean(treatment.offLabel),
    experimental: Boolean(treatment.experimental),
    customProtocolId: treatment.customProtocolId || null,
    customScope: treatment.customScope || null,
    customVersion: treatment.customVersion || null,
    baseTreatmentCode: treatment.baseTreatmentCode || null,
    doseSchedule: treatment.doseSchedule || null,
    confidencePenalty: Number(treatment.confidencePenalty || 0)
  };
}

export function catalogTreatmentsForProfile(profile, additionalTreatments = []) {
  return [...TREATMENT_LIBRARY, ...additionalTreatments]
    .filter((treatment) => cancerMatches(treatment, profile) && subtypeMatches(treatment, profile))
    .map((treatment) => {
      const eligibility = treatmentEligibility(treatment, profile);
      return {
        ...treatment,
        eligible: eligibility.eligible,
        eligibilityReasons: eligibility.reasons,
        warnings: eligibility.warnings,
        ui: treatmentToUi(treatment, profile, eligibility)
      };
    });
}

export function availableTreatmentsForProfile(profile, additionalTreatments = []) {
  return catalogTreatmentsForProfile(profile, additionalTreatments)
    .filter((treatment) => treatment.eligible && treatment.simulatable !== false);
}

export function treatmentCatalogSummaryForProfile(profile, additionalTreatments = []) {
  const catalog = catalogTreatmentsForProfile(profile, additionalTreatments);
  return {
    ...treatmentCatalogSummary(catalog),
    eligible: catalog.filter((item) => item.eligible).length,
    blocked: catalog.filter((item) => !item.eligible).length
  };
}

export function findTreatmentsByCodes(profile, codes = [], additionalTreatments = []) {
  const available = availableTreatmentsForProfile(profile, additionalTreatments);
  const selected = [];
  const unavailable = [];
  for (const code of codes) {
    const item = available.find((treatment) => treatment.code === code || treatment.id === code);
    if (item) selected.push(item);
    else unavailable.push(code);
  }
  return { selected, unavailable };
}

export function inferCancerGroup(patient) {
  const demographics = parseObject(patient?.demographics);
  const raw = normalizeText([
    patient?.tumor_type,
    patient?.treatment_line,
    demographics.cancer_type_id,
    demographics.histology_subtype,
    demographics.subtype,
    demographics.diagnosis
  ].join(" "));

  if (raw.includes("pulmao") || raw.includes("cpnpc") || raw.includes("nsclc") || raw.includes("cppc") || raw.includes("sclc")) return "pulmao";
  if (raw.includes("mama") || raw.includes("breast")) return "mama";
  if (raw.includes("melanoma")) return "melanoma";
  if (raw.includes("renal") || raw.includes("rim")) return "renal";
  if (raw.includes("colorretal") || raw.includes("colon") || raw.includes("reto")) return "colorretal";
  if (raw.includes("gastric") || raw.includes("gastrico") || raw.includes("estomago")) return "gastrico";
  if (raw.includes("pancrea")) return "pancreas";
  if (raw.includes("prostata")) return "prostata";
  return "outro";
}

export function inferCancerSubtype(patient, evidenceText = "") {
  const demographics = parseObject(patient?.demographics);
  const raw = normalizeText([
    patient?.tumor_type,
    patient?.treatment_line,
    demographics.histology_subtype,
    demographics.subtype,
    demographics.biomarkers,
    evidenceText
  ].join(" "));

  if (raw.includes("cppc") || raw.includes("sclc") || raw.includes("pequenas celulas")) return "cppc";
  if (raw.includes("escamos")) return "cpnpc_escamoso";
  if (raw.includes("adenocarcinoma") && (raw.includes("pulmao") || raw.includes("cpnpc") || raw.includes("nsclc"))) return "cpnpc_adenocarcinoma";
  if (raw.includes("cpnpc") || raw.includes("nsclc")) return "cpnpc";
  if (raw.includes("luminal")) return "luminal";
  if (raw.includes("triplo negativo")) return "triplo_negativo";
  if (raw.includes("celulas claras")) return "celulas_claras";
  if (raw.includes("adenocarcinoma") && raw.includes("pancre")) return "adenocarcinoma";
  if (raw.includes("colorretal") || raw.includes("colon") || raw.includes("reto")) return "colorretal";
  return "";
}

function parseObject(value) {
  if (!value) return {};
  if (typeof value === "string") {
    try {
      return JSON.parse(value);
    } catch {
      return {};
    }
  }
  return value;
}
