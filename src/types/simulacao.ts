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
  narrativaIa?: string;
  confiancaModelo?: string;
  parametrosEstimados?: string[];
  parametrosIndividualizados?: string[];
};
