const BASE = {
  key: "default",
  label: "Tumor solido geral",
  rMultiplier: 1,
  kMultiplier: 1,
  deltaMultiplier: 1,
  rhoMultiplier: 1,
  betaInflammationMultiplier: 1,
  gammaInflammationMultiplier: 1,
  basalPseudoprogressionProbability: 0.06,
  inflammatoryProfile: "moderado",
  relevantBiomarkers: ["NLR", "LDH", "ctDNA", "PD-L1"]
};

const STRATEGIES = {
  melanoma: {
    key: "melanoma",
    label: "MelanomaStrategy",
    rMultiplier: 1.08,
    betaInflammationMultiplier: 1.28,
    gammaInflammationMultiplier: 0.92,
    basalPseudoprogressionProbability: 0.12,
    inflammatoryProfile: "alto",
    relevantBiomarkers: ["LDH", "BRAF V600", "PD-L1", "ctDNA", "TMB"]
  },
  pulmao: {
    key: "pulmao",
    label: "NSCLCStrategy",
    rMultiplier: 1.04,
    betaInflammationMultiplier: 1.15,
    gammaInflammationMultiplier: 0.96,
    basalPseudoprogressionProbability: 0.08,
    inflammatoryProfile: "moderado-alto",
    relevantBiomarkers: ["PD-L1", "EGFR", "ALK", "KRAS", "NLR", "ctDNA"]
  },
  renal: {
    key: "renal",
    label: "RenalCellStrategy",
    rMultiplier: 0.96,
    betaInflammationMultiplier: 1.22,
    gammaInflammationMultiplier: 0.94,
    basalPseudoprogressionProbability: 0.1,
    inflammatoryProfile: "alto",
    relevantBiomarkers: ["LDH", "calcio", "hemoglobina", "neutrofilos", "plaquetas"]
  },
  urotelial: {
    key: "urotelial",
    label: "UrothelialStrategy",
    rMultiplier: 1.02,
    betaInflammationMultiplier: 1.12,
    gammaInflammationMultiplier: 0.96,
    basalPseudoprogressionProbability: 0.07,
    inflammatoryProfile: "moderado",
    relevantBiomarkers: ["PD-L1", "FGFR", "ctDNA", "NLR"]
  },
  hnscc: {
    key: "hnscc",
    label: "HNSCCStrategy",
    rMultiplier: 1.06,
    betaInflammationMultiplier: 1.12,
    gammaInflammationMultiplier: 0.95,
    basalPseudoprogressionProbability: 0.07,
    inflammatoryProfile: "moderado",
    relevantBiomarkers: ["PD-L1 CPS", "HPV", "NLR", "ctDNA"]
  }
};

export function getTumorStrategy(profile = {}) {
  const key = strategyKey(profile);
  return { ...BASE, ...(STRATEGIES[key] || {}) };
}

export function applyTumorStrategy(parameters, profile) {
  const strategy = getTumorStrategy(profile);
  const out = { ...parameters };
  multiplyParameter(out, "r", strategy.rMultiplier, strategy);
  multiplyParameter(out, "K", strategy.kMultiplier, strategy);
  multiplyParameter(out, "delta", strategy.deltaMultiplier, strategy);
  multiplyParameter(out, "rho", strategy.rhoMultiplier, strategy);
  multiplyParameter(out, "betaInflammation", strategy.betaInflammationMultiplier, strategy);
  multiplyParameter(out, "gammaInflammation", strategy.gammaInflammationMultiplier, strategy);
  return { parameters: out, strategy };
}

function multiplyParameter(parameters, key, multiplier, strategy) {
  if (!parameters[key] || !Number.isFinite(Number(parameters[key].value))) return;
  parameters[key] = {
    ...parameters[key],
    value: Number(parameters[key].value) * Number(multiplier || 1),
    strategy: strategy.label,
    strategy_multiplier: Number(multiplier || 1)
  };
}

function strategyKey(profile) {
  const text = [profile.cancerGroup, profile.subtype, profile.label].filter(Boolean).join(" ").toLowerCase();
  if (text.includes("melanoma")) return "melanoma";
  if (text.includes("pulmao") || text.includes("cpnpc") || text.includes("nsclc")) return "pulmao";
  if (text.includes("renal") || text.includes("rim")) return "renal";
  if (text.includes("urotel")) return "urotelial";
  if (text.includes("cabeca") || text.includes("pescoco") || text.includes("hnscc")) return "hnscc";
  return "default";
}
