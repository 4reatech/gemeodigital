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
  support: "Suporte clinico",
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
  timeToEffect = "2 a 8 semanas",
  mechanism = CATEGORY_DESCRIPTION[category] || "Tratamento oncologico"
}) {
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
    timeToEffect,
    mechanism,
    risk: RISK_BY_CATEGORY[category] || "medio"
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
    mechanism: "Anti-PD-1"
  }),
  protocol({
    code: "carbo_pacli_pembro_nsclc_squamous",
    name: "Pembrolizumabe + Carboplatina + Paclitaxel",
    cancers: ["pulmao"],
    subtypes: ["cpnpc_escamoso", "cpnpc"],
    category: "chemotherapy",
    indication: "Esquema para CPNPC escamoso quando combinacao quimio-imuno e clinicamente valida.",
    biomarkerLabels: ["PD-L1", "histologia escamosa", "funcao renal/hepatica"],
    warningRequires: [{ marker: "pd_l1" }],
    agents: [
      agent("Pembrolizumabe", { half_life_hours: 540, emax: 0.72, ec50: 2.5, toxicity: 0.26 }),
      agent("Carboplatina", { half_life_hours: 2.5, clearance_type: "renal", cmax_reference: 35, emax: 0.82, ec50: 3.4, hill_n: 1.3, toxicity: 0.45, dose_formula: "AUC x (CrCl + 25)" }),
      agent("Paclitaxel", { half_life_hours: 6, clearance_type: "hepatic", cmax_reference: 8, emax: 0.8, ec50: 4.1, hill_n: 1.4, toxicity: 0.38, dose_formula: "mg/m2 por BSA" })
    ],
    responseImpact: 32,
    toxicityImpact: 42,
    timeToEffect: "4 a 8 semanas",
    mechanism: "Quimioimunoterapia"
  }),
  protocol({
    code: "carbo_pemetrex_pembro_nsclc_adeno",
    name: "Pembrolizumabe + Carboplatina + Pemetrexede",
    cancers: ["pulmao"],
    subtypes: ["cpnpc_adenocarcinoma", "cpnpc"],
    category: "chemotherapy",
    indication: "1L em CPNPC nao escamoso sem alvo acionavel.",
    biomarkerLabels: ["PD-L1", "histologia nao escamosa", "EGFR/ALK negativos"],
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
    mechanism: "TKI ALK"
  }),
  protocol({
    code: "sotorasibe_kras_g12c",
    name: "Sotorasibe",
    cancers: ["pulmao", "pancreas", "colorretal"],
    subtypes: ["cpnpc_adenocarcinoma", "cpnpc", "adenocarcinoma", "colorretal"],
    category: "targeted",
    indication: "KRAS G12C confirmado; em pancreas geralmente acesso restrito/ensaio clinico.",
    biomarkerLabels: ["KRAS G12C"],
    requires: [{ marker: "kras_g12c", status: "positive" }],
    agents: [agent("Sotorasibe", { half_life_hours: 5, emax: 0.72, ec50: 3.1, toxicity: 0.2, bioavailability: 0.75 })],
    responseImpact: 24,
    toxicityImpact: 18,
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
    mechanism: "Inibidor KRAS G12C"
  }),
  protocol({
    code: "carbo_etop_atezo_sclc",
    name: "Carboplatina + Etoposido + Atezolizumabe",
    cancers: ["pulmao"],
    subtypes: ["cppc"],
    category: "chemotherapy",
    indication: "1L em carcinoma pulmonar de pequenas celulas.",
    biomarkerLabels: ["CPPC", "hemograma", "funcao renal"],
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
    biomarkerLabels: ["colorretal", "funcao renal/hepatica"],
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
    indication: "Adenocarcinoma de pancreas com avaliacao de tolerancia clinica.",
    biomarkerLabels: ["funcao hepatica", "hemograma"],
    agents: [
      agent("Gencitabina", { half_life_hours: 1.5, emax: 0.7, ec50: 3.2, toxicity: 0.3 }),
      agent("nab-Paclitaxel", { half_life_hours: 27, emax: 0.78, ec50: 4, toxicity: 0.36 })
    ],
    responseImpact: 26,
    toxicityImpact: 38,
    mechanism: "Quimioterapia"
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
    code: "nivo_ipi_melanoma",
    name: "Nivolumabe + Ipilimumabe",
    cancers: ["melanoma", "renal"],
    category: "immunotherapy",
    indication: "Imunoterapia combinada em melanoma/renal selecionados.",
    biomarkerLabels: ["ECOG", "LDH", "funcao hepatica"],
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
    code: "pembro_axitinib_renal",
    name: "Pembrolizumabe + Axitinibe",
    cancers: ["renal"],
    subtypes: ["celulas_claras"],
    category: "targeted",
    indication: "Carcinoma renal celulas claras em 1L.",
    biomarkerLabels: ["funcao renal", "pressao arterial"],
    agents: [
      agent("Pembrolizumabe", { half_life_hours: 540, emax: 0.72, ec50: 2.5, toxicity: 0.26 }),
      agent("Axitinibe", { half_life_hours: 6, emax: 0.66, ec50: 3.2, toxicity: 0.26 })
    ],
    responseImpact: 32,
    toxicityImpact: 32,
    mechanism: "Anti-PD-1 + TKI VEGFR"
  }),
  protocol({
    code: "adt_enzalutamide_prostate",
    name: "ADT + Enzalutamida",
    cancers: ["prostata"],
    category: "hormone",
    indication: "Cancer de prostata hormonio-sensivel ou resistente conforme contexto.",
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
    code: "ngs_review_solid",
    name: "Painel molecular amplo (NGS)",
    cancers: ["outro", "pulmao", "mama", "melanoma", "renal", "colorretal", "gastrico", "pancreas", "prostata"],
    category: "procedure",
    indication: "Apoio para confirmar alvos acionaveis antes de terapia alvo.",
    biomarkerLabels: ["MSI", "TMB", "NTRK", "RET", "BRAF", "HER2"],
    agents: [agent("Painel molecular", { half_life_hours: 1, emax: 0.1, ec50: 1, toxicity: 0.02 })],
    responseImpact: 4,
    toxicityImpact: 2,
    timeToEffect: "resultado conforme laboratorio",
    mechanism: "Confirmacao diagnostica molecular"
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

function requirementSatisfied(profile, requirement) {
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
  return treatment.cancers.includes(profile.cancerGroup) || treatment.cancers.includes("outro");
}

function subtypeMatches(treatment, profile) {
  if (!treatment.subtypes?.length) return true;
  if (!profile.subtype) return true;
  return treatment.subtypes.includes(profile.subtype) || treatment.subtypes.includes("cpnpc") && profile.subtype.startsWith("cpnpc");
}

export function availableTreatmentsForProfile(profile) {
  return TREATMENT_LIBRARY
    .filter((treatment) => cancerMatches(treatment, profile) && subtypeMatches(treatment, profile))
    .map((treatment) => {
      if (treatment.excludes.some((exclusion) => isExcluded(profile, exclusion))) return null;

      for (const requirement of treatment.requires) {
        const result = requirementSatisfied(profile, requirement);
        if (!result.ok) return null;
      }

      const warnings = [];
      for (const requirement of treatment.warningRequires) {
        const result = requirementSatisfied(profile, requirement);
        if (result.missing) warnings.push(`Exame confirmatorio pendente para ${requirement.marker}.`);
        else if (!result.ok) warnings.push(`Parametro ${requirement.marker} fora do criterio preferencial.`);
      }

      return {
        ...treatment,
        warnings,
        ui: {
          id: treatment.code,
          nome: treatment.name,
          categoria: CATEGORY_LABEL[treatment.category] || "Tratamento",
          descricao: treatment.mechanism,
          indicacao: treatment.indication,
          risco: treatment.risk,
          icone: treatment.name.split(/\s|\+/).filter(Boolean).slice(0, 2).map((item) => item[0]).join("").toUpperCase(),
          perfis: [profile.cancerGroup, "todos"],
          biomarcadores: treatment.biomarkerLabels,
          personalizacao: warnings.length
            ? warnings.join(" ")
            : "Disponivel para o perfil clinico-molecular identificado neste paciente.",
          impactoResposta: treatment.responseImpact,
          impactoRisco: treatment.toxicityImpact,
          tempoEfeito: treatment.timeToEffect,
          warnings,
          agents: treatment.agents
        }
      };
    })
    .filter(Boolean);
}

export function findTreatmentsByCodes(profile, codes = []) {
  const available = availableTreatmentsForProfile(profile);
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
