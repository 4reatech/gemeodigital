/* ─────────────────────────────────────────────
   simulacao.ts — Tipos do motor de ensaio in silico
   Usados em: EnsaioInSilico.tsx, SimulationResults.tsx,
              SimulationToolbox.tsx, TreatmentCard.tsx,
              VirtualPatient.tsx, AppliedTreatmentChip.tsx,
              mockTratamentosSimulacao.ts
   ───────────────────────────────────────────── */

/* Categoria visual do tratamento — define o grupo na biblioteca lateral */
export type TreatmentCategory = 'Medicamento' | 'Tratamento' | 'Terapia' | 'Procedimento';

/* Nível de risco do tratamento — define cor do ícone e penalidade no cálculo */
export type TreatmentRisk = 'baixo' | 'medio' | 'alto';

/* Perfil oncológico do paciente — determina quais tratamentos aparecem
   na biblioteca e qual baseline de resposta é usado no buildSummary */
export type CancerProfile = 'cpnpc' | 'melanoma' | 'renal' | 'todos';

/* Estrutura de um tratamento disponível na biblioteca de simulação.
   Cada item em mockTratamentosSimulacao.ts implementa este tipo. */
export type SimulationTreatment = {
  id: string;                    /* identificador único (ex: 'pembro', 'nivo') */
  nome: string;                  /* nome exibido no cartão */
  categoria: TreatmentCategory;  /* grupo na biblioteca lateral */
  descricao: string;             /* dose e mecanismo (ex: '200mg - Anti-PD1') */
  indicacao: string;             /* indicação clínica resumida */
  risco: TreatmentRisk;          /* nível de risco — afeta ícone e cálculo */
  icone: string;                 /* abreviação exibida no ícone colorido */
  perfis: CancerProfile[];       /* perfis compatíveis — filtra a biblioteca */
  biomarcadores: string[];       /* biomarcadores relevantes — exibidos como tags */
  personalizacao: string;        /* dica clínica específica para o perfil */
  impactoResposta: number;       /* quanto aumenta (ou diminui se negativo) a chanceResposta */
  impactoRisco: number;          /* quanto aumenta (ou diminui se negativo) a toxicidade */
  tempoEfeito: string;           /* estimativa de início de efeito clínico */
};

/* Resultado calculado pelo buildSummary após aplicação dos tratamentos.
   Alimenta todos os gráficos e textos do SimulationResults. */
export type SimulationSummary = {
  previsao: string;              /* texto clínico gerado conforme chanceResposta */
  perfilTumoral: CancerProfile;  /* perfil usado no cálculo (passado para exibição) */
  risco: TreatmentRisk;          /* nível de risco calculado pela toxicidade */
  chanceResposta: number;        /* 0–94: probabilidade simulada de resposta (%) */
  interacao: 'Baixa' | 'Moderada' | 'Alta'; /* grau de interação medicamentosa */
  tempoEfeito: string;           /* tempo de efeito do primeiro tratamento aplicado */
  alerta: string;                /* mensagem de alerta gerada conforme o risco */
  recomendacao: string;          /* conduta sugerida pelo modelo */
  toxicidade: number;            /* 8–96: índice de toxicidade da combinação */
  beneficio: number;             /* 20–92: espelho da chanceResposta para o gráfico */
  tumor90d: number[];            /* 4 pontos da curva de projeção tumoral em 90 dias */
};
