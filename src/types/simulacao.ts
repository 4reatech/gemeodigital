export type TreatmentCategory = 'Medicamento' | 'Tratamento' | 'Terapia' | 'Procedimento';

export type TreatmentRisk = 'baixo' | 'medio' | 'alto';

export type CancerProfile =
  | 'cpnpc'
  | 'pulmao'
  | 'mama'
  | 'melanoma'
  | 'renal'
  | 'colorretal'
  | 'gastrico'
  | 'pancreas'
  | 'prostata'
  | 'outro'
  | 'todos';

export type SimulationTreatment = {
  id: string;
  nome: string;
  categoria: TreatmentCategory;
  categoryCode?: 'immunotherapy' | 'chemotherapy' | 'targeted' | 'hormone' | 'support' | 'procedure';
  descricao: string;
  indicacao: string;
  risco: TreatmentRisk;
  icone: string;
  perfis: CancerProfile[];
  biomarcadores: string[];
  personalizacao: string;
  impactoResposta: number;
  impactoRisco: number;
  orr?: number | null;
  pfsMeses?: number | null;
  osMeses?: number | null;
  toxicidadeBase?: number | null;
  orgaosRisco?: string[];
  monitoramento?: string[];
  tempoEfeito: string;
  warnings?: string[];
  agents?: Array<Record<string, unknown>>;
  availability?: 'eligible' | 'blocked' | 'descriptive_only';
  eligible?: boolean;
  simulatable?: boolean;
  simulationBlockReason?: string | null;
  conflictGroup?: 'kras_g12c' | 'pd1_pdl1' | 'egfr_tki' | 'alk_tki' | string | null;
  sourceKind?: 'curated' | 'custom';
  catalogVersion?: string | null;
  clinicalEvidenceLevel?: string | null;
  modelEvidenceLevel?: string | null;
  validationStatus?: string | null;
  reviewStatus?: string | null;
  regulatoryStatus?: string | null;
  evidenceSources?: Array<{
    id?: string;
    title: string;
    publisher?: string;
    sourceType?: string;
    jurisdiction?: string;
    url: string;
  }>;
  offLabel?: boolean;
  experimental?: boolean;
  customProtocolId?: string | null;
  customScope?: 'patient' | 'professional' | null;
  customVersion?: number | null;
  baseTreatmentCode?: string | null;
  doseSchedule?: Record<string, unknown> | null;
  confidencePenalty?: number;
};

export type SimulationDistribution = {
  expected: number | null;
  ci95: { lower: number | null; upper: number | null };
  percentiles: { p10: number | null; p50: number | null; p90: number | null };
  unit: string;
  method?: string;
  sampleSize?: number;
};

export type SimulationSummary = {
  version?: string;
  resultAvailable?: boolean;
  previsao: string;
  perfilTumoral: CancerProfile;
  risco: TreatmentRisk;
  chanceResposta: number;
  interacao: 'Baixa' | 'Moderada' | 'Alta';
  tempoEfeito: string;
  alerta: string;
  recomendacao: string;
  toxicidade: number;
  beneficio: number;
  tumor90d: number[];
  tumor90dValores?: Array<{
    label: string;
    volume: number | null;
    deltaPercent: number | null;
    color: 'verde' | 'amarelo' | 'laranja' | 'vermelho';
    distribution?: SimulationDistribution | null;
  }>;
  comparativo90d?: {
    semTratamento90d: number | null;
    comTratamento90d: number | null;
    ganhoCm3: number | null;
    variacaoSemTratamento: number | null;
    variacaoComTratamento: number | null;
  };
  orrLiteratura?: number | null;
  pfsMedianoMeses?: number | null;
  osMedianoMeses?: number | null;
  literatureEvidenceNote?: string;
  literatureEvidenceSource?: Record<string, unknown> | string | null;
  orgaosRisco?: string[];
  monitoramento?: string[];
  narrativaIa?: string;
  narrativeRole?: string;
  confiancaModelo?: string;
  confidenceInterpretation?: string;
  parametrosEstimados?: string[];
  parametrosIndividualizados?: string[];
  pseudoProgressionIndex?: number | null;
  pseudoProgressionApplicable?: boolean;
  pseudoProgressionClassification?: string;
  pseudoProgressionConfidence?: string;
  pseudoProgressionJustification?: string;
  viableTumorVolume90d?: number | null;
  inflammatoryVolume90d?: number | null;
  observedVolume90d?: number | null;
  pseudoProgressionDeltas?: {
    viableTumorPercent?: number | null;
    inflammatoryPercent?: number | null;
    observedPercent?: number | null;
    ctDnaPercent?: number | null;
  };
  confidenceBreakdown?: Array<{
    label: string;
    score: number | null;
    explanation?: string;
  }>;
  sensitivityAnalysis?: Array<{
    parameter: string;
    influencePercent: number;
    method?: string;
  }>;
  uncertaintySources?: string[];
  predictionDistributions?: {
    viableTumor?: SimulationDistribution | null;
    inflammatoryMass?: SimulationDistribution | null;
    observedVolume?: SimulationDistribution | null;
    toxicity?: SimulationDistribution | null;
    therapeuticBenefit?: SimulationDistribution | null;
    tumorResponse?: SimulationDistribution | null;
    ppi?: SimulationDistribution | null;
  };
  therapeuticWindow?: string;
  therapeuticComparisonStatus?: string;
  therapeuticBenefitDefinition?: string;
  toxicityScoreDefinition?: string;
  volumeMethodology?: string;
  counterfactualMethod?: string;
  treatments?: Array<{
    code: string;
    name: string;
    category: string;
    indication: string;
    biomarkers: string[];
    risk: string;
    timeToEffect: string;
  }>;
};
