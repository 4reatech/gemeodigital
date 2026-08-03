export const EVIDENCE_LEVELS = {
  LEVEL_A: "Meta-análise, guideline ou consenso formal",
  LEVEL_B: "Coorte ou caso-controle",
  LEVEL_C: "Observacional ou translacional preliminar",
  LEVEL_D: "Heuristico, estimado, interno ou simulação"
};

export const SOURCE_TYPES = {
  LITERATURE: "Literature",
  GUIDELINE: "Clinical Guideline",
  HEURISTIC: "Heuristic",
  INTERNAL: "Internal",
  ESTIMATED: "Estimated",
  SIMULATION: "Simulation"
};

const FORMULAS = [
  formula({
    id: "FORMULA_NLR_V1",
    name: "Neutrophil-to-Lymphocyte Ratio",
    description: "Razao entre neutrofilos e linfocitos usada como proxy inflamatorio sistemico.",
    equation: "NLR = neutrophils / lymphocytes",
    variables: ["neutrophils", "lymphocytes"],
    source_type: SOURCE_TYPES.LITERATURE,
    paper: "Neutrophil-to-lymphocyte ratio as prognostic marker in solid tumors",
    doi: "",
    journal: "Multiple oncology cohorts",
    year: 2014,
    evidence_level: "LEVEL_B",
    guideline: "",
    version: "1.0.0",
    validation_status: "clinically_plausible_not_locally_validated"
  }),
  formula({
    id: "FORMULA_SIRI_V1",
    name: "Score Integrado de Resposta Imune",
    description: "Score composto interno para integrar NLR, PD-L1, linfocitos e ctDNA.",
    equation: "SIRI = w1*NLRnorm + w2*PDL1norm + w3*LymphocytesNorm + w4*ctDNANorm",
    variables: ["nlr", "pd_l1", "lymphocytes", "ctdna", "weights"],
    source_type: SOURCE_TYPES.HEURISTIC,
    paper: "",
    doi: "",
    journal: "",
    year: 2026,
    evidence_level: "LEVEL_D",
    guideline: "",
    version: "1.0.0",
    validation_status: "prototype_heuristic"
  }),
  formula({
    id: "FORMULA_TUMOR_IMMUNE_EDO_V2_5",
    name: "Tumor + inflamacao + sistema imune",
    description: "Modelo EDO do Digital Twin com tumor viavel, infiltrado inflamatorio e atividade imune.",
    equation: "dT/dt=r*T*(1-T/K)-delta*I*T; dM/dt=beta(t)*I*T/(etaI+T)-gamma(t)*M; V=T+M",
    variables: ["T", "M", "I", "r", "K", "delta", "betaInflammation", "gammaInflammation"],
    source_type: SOURCE_TYPES.INTERNAL,
    paper: "",
    doi: "",
    journal: "",
    year: 2026,
    evidence_level: "LEVEL_D",
    guideline: "iRECIST conceptually informs immune-response caution, but this equation is internal.",
    version: "2.5.0",
    validation_status: "prototype_not_clinically_validated"
  }),
  formula({
    id: "FORMULA_PPI_V1",
    name: "PseudoProgressionIndex",
    description: "Indice interno para estimar dissociacao entre volume radiológico, tumor viavel e inflamacao.",
    equation: "rawPPI=clamp(1.6*max(DeltaV,0)[cap35]+1.3*max(-DeltaT,0)[cap30]+0.8*max(-DeltaCtDNA,0)[cap20]+100*M/V[cap35]+0.12*immuneActivity,0,100); PPI(t)=0.75*rawPPI(t)+0.25*PPI(t-1)",
    variables: ["immuneActivityScore", "radiologicIncreaseScore", "viableTumorDropScore", "biomarkerDropScore", "inflammationScore"],
    source_type: SOURCE_TYPES.HEURISTIC,
    paper: "",
    doi: "",
    journal: "",
    year: 2026,
    evidence_level: "LEVEL_D",
    guideline: "Interpretar junto com iRECIST e confirmação seriada.",
    version: "2.0.0-rfc003",
    validation_status: "explainable_smoothed_heuristic_not_clinically_validated"
  }),
  formula({
    id: "FORMULA_COCKCROFT_GAULT_V1",
    name: "Clearance de creatinina Cockcroft-Gault",
    description: "Estimativa de clearance renal para ajuste farmacologico.",
    equation: "CrCl=((140-age)*weight)/(72*creatinine)*(0.85 if female)",
    variables: ["age", "weight", "creatinine", "sex"],
    source_type: SOURCE_TYPES.LITERATURE,
    paper: "Prediction of creatinine clearance from serum creatinine",
    doi: "10.1093/clinchem/22.3.330",
    journal: "Clinical Chemistry",
    year: 1976,
    evidence_level: "LEVEL_B",
    guideline: "Usada amplamente em ajustes de dose, apesar de limitacoes contemporaneas.",
    version: "1.0.0",
    validation_status: "established_formula"
  }),
  formula({
    id: "FORMULA_DUBOIS_BSA_V1",
    name: "Superficie corporal DuBois",
    description: "Estimativa de superficie corporal para dose por m2.",
    equation: "BSA=0.007184*weight^0.425*height^0.725",
    variables: ["weight", "height"],
    source_type: SOURCE_TYPES.LITERATURE,
    paper: "A formula to estimate the approximate surface area if height and weight be known",
    doi: "",
    journal: "Archives of Internal Medicine",
    year: 1916,
    evidence_level: "LEVEL_B",
    guideline: "Usada historicamente em oncologia para doses por superficie corporal.",
    version: "1.0.0",
    validation_status: "established_formula"
  }),
  formula({
    id: "FORMULA_MONTE_CARLO_V1",
    name: "Monte Carlo percentile envelope",
    description: "Propagacao de incerteza por amostragem paramétrica e envelope percentilico.",
    equation: "theta_i ~ Normal(theta, sigma); trajectory_i=RK4(ODE, theta_i)",
    variables: ["r", "delta", "rho", "betaInflammation", "gammaInflammation", "initialState"],
    source_type: SOURCE_TYPES.SIMULATION,
    paper: "",
    doi: "",
    journal: "",
    year: 2026,
    evidence_level: "LEVEL_D",
    guideline: "",
    version: "1.1.0",
    validation_status: "numerical_method_not_clinical_validation"
  }),
  formula({
    id: "FORMULA_EKF_V1",
    name: "Extended Kalman Filter",
    description: "Assimilacao de exames no estado dinâmico do Digital Twin.",
    equation: "x_pred=f(x); K=PHT(HPHT+R)^-1; x=x_pred+K(y-Hx_pred)",
    variables: ["state", "covariance", "measurement", "measurementMatrix"],
    source_type: SOURCE_TYPES.SIMULATION,
    paper: "",
    doi: "",
    journal: "",
    year: 2026,
    evidence_level: "LEVEL_D",
    guideline: "",
    version: "1.0.0",
    validation_status: "standard_algorithm_adapted"
  }),
  formula({
    id: "FORMULA_COUNTERFACTUAL_GUARD_V1",
    name: "Calibração conservadora do contrafactual sem tratamento",
    description: "Limita a lise imune basal do braço sem tratamento para impedir regressão espontânea intensa não sustentada por evidência individual.",
    equation: "delta_control=min(delta, 0.2*r*(1-T0/K)/I0)",
    variables: ["delta", "r", "T0", "K", "I0"],
    source_type: SOURCE_TYPES.HEURISTIC,
    paper: "",
    doi: "",
    journal: "",
    year: 2026,
    evidence_level: "LEVEL_D",
    guideline: "Não é estimativa validada de história natural; funciona apenas como guarda de plausibilidade do comparador interno.",
    version: "1.0.0",
    validation_status: "internal_counterfactual_safety_guard_not_clinically_validated",
    last_review: "2026-06-29"
  })
];

export function listScientificFormulas() {
  return FORMULAS.map((item) => ({ ...item, variables: [...item.variables] }));
}

export function getScientificFormula(id) {
  return listScientificFormulas().find((item) => item.id === id) || null;
}

export function formulasForSimulation({ includePseudoprogression = true } = {}) {
  const ids = [
    "FORMULA_TUMOR_IMMUNE_EDO_V2_5",
    "FORMULA_MONTE_CARLO_V1",
    "FORMULA_EKF_V1",
    "FORMULA_COUNTERFACTUAL_GUARD_V1",
    "FORMULA_NLR_V1",
    "FORMULA_SIRI_V1",
    "FORMULA_COCKCROFT_GAULT_V1",
    "FORMULA_DUBOIS_BSA_V1"
  ];
  if (includePseudoprogression) ids.push("FORMULA_PPI_V1");
  return ids.map(getScientificFormula).filter(Boolean);
}

export function formulaReference(id) {
  const formulaDef = getScientificFormula(id);
  if (!formulaDef) return { formula_id: id, version: "unknown", evidence_level: "LEVEL_D", source_type: SOURCE_TYPES.INTERNAL };
  return {
    formula_id: formulaDef.id,
    formula_name: formulaDef.name,
    version: formulaDef.version,
    evidence_level: formulaDef.evidence_level,
    source_type: formulaDef.source_type,
    validation_status: formulaDef.validation_status
  };
}

function formula(input) {
  return {
    id: input.id,
    name: input.name,
    description: input.description,
    equation: input.equation,
    variables: input.variables || [],
    source_type: input.source_type,
    paper: input.paper || "",
    doi: input.doi || "",
    journal: input.journal || "",
    year: input.year || null,
    evidence_level: input.evidence_level || "LEVEL_D",
    guideline: input.guideline || "",
    version: input.version || "1.0.0",
    validation_status: input.validation_status || "not_validated",
    last_review: input.last_review || "2026-06-25"
  };
}
