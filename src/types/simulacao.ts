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
};

export type SimulationSummary = {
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
  orgaosRisco?: string[];
  monitoramento?: string[];
  narrativaIa?: string;
  confiancaModelo?: string;
  parametrosEstimados?: string[];
  parametrosIndividualizados?: string[];
  pseudoProgressionIndex?: number | null;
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
};
