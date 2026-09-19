/* ─────────────────────────────────────────────
   paciente.ts — Tipos do modelo de paciente
   Usados em praticamente todas as páginas e componentes.
   A fonte de dados real é mockPacientes.ts.
   ───────────────────────────────────────────── */

/* Status clínico do paciente — define cores, avatares e KPIs no Dashboard */
export type StatusPaciente = 'critico' | 'risco-biologico' | 'monitoramento' | 'atencao' | 'estavel';

/* Métrica laboratorial ou biomarcador do painel do paciente.
   Exibida em MetricCard e usada pelo clinicalDecisionSupport. */
export type MetricaClinica = {
  nome: string;                               /* nome do biomarcador (ex: 'NLR', 'LDH') */
  valor: string | number;                     /* valor atual medido */
  unidade?: string;                           /* unidade opcional (ex: 'U/L', 'mg/L') */
  referencia: string;                         /* faixa de referência normal (ex: '< 3.0') */
  tendencia: 'subindo' | 'descendo' | 'estavel'; /* direção da tendência serial */
  status: StatusPaciente;                     /* criticidade do valor atual */
};

/* Evento na linha do tempo clínica do paciente.
   Exibido na aba "Historico" de DetalhesPaciente e na página Historico. */
export type EventoHistorico = {
  id: string;
  data: string;                               /* data formatada (ex: '03/04/2026') */
  titulo: string;                             /* nome do evento (ex: 'Ciclo 18', 'TC de tórax') */
  descricao: string;                          /* detalhes do evento */
  status: 'concluido' | 'em-andamento' | 'pendente';
};

/* Registro de sintoma diário reportado pelo paciente ou equipe.
   Exibido na aba "Sintomas" de DetalhesPaciente. */
export type SintomaPaciente = {
  id: string;
  data: string;                               /* quando foi registrado (ex: 'Hoje', 'Ontem') */
  nome: string;                               /* nome do sintoma (ex: 'Fadiga', 'Náusea') */
  intensidade: number;                        /* escala 1–5 */
  observacao: string;                         /* descrição livre */
};

/* Documento clínico anexado ao prontuário simulado.
   Exibido na aba "Exames" de DetalhesPaciente e na galeria de exames. */
export type DocumentoPaciente = {
  id: string;
  nome: string;                               /* nome do arquivo (ex: 'TC Torax') */
  tipo: 'imagem' | 'laboratorio' | 'laudo' | 'outro';
  data: string;
  formato: string;                            /* ex: 'DICOM', 'PDF' */
};

export type TratamentoAnterior = {
  linha: number;
  protocolo: string;
  dataInicio?: string;
  dataFim?: string;
  ciclos?: number;
  melhorResposta?: string;
  motivoEncerramento: string;
  toxicidadeRelevante?: string;
};

/* Estrutura completa de um paciente mockado.
   Implementada por cada objeto em mockPacientes.ts.
   Consumida por quase todas as páginas da aplicação. */
export type Paciente = {
  id: string;                                 /* ID único — usado nas rotas /pacientes/:id */
  nome: string;                               /* nome abreviado (exibido em avatares e tabelas) */
  nomeCompleto: string;                       /* nome completo (exibido no perfil e na simulação) */
  idade: number;
  cpf: string;
  email: string;
  diagnostico: string;                        /* diagnóstico principal (ex: 'CPNPC III-B') */
  estagio: string;                            /* estágio TNM (ex: 'III-B') */
  protocolo: string;                          /* protocolo de tratamento atual */
  sexo?: string;
  subtipo?: string;
  intencaoTerapeutica?: string;
  modalidadePrincipal?: string;
  linhaTratamento?: string;
  pesoKg?: number;
  alturaCm?: number;
  bsa?: number;
  dataDiagnostico?: string;
  dataAdmissao?: string;
  historicoLinhasAnteriores?: string;
  motivoTrocaLinha?: string;
  recebeuTratamentoSistemicoAnterior?: boolean;
  tratamentosAnteriores?: TratamentoAnterior[];
  tempoRecidivaAdjuvanciaMeses?: number;
  biomarcadoresSelecionados?: string[];
  cancerTypeId?: string;
  ultimaConsulta: string;                     /* data formatada */
  ultimoCiclo: string;                        /* ciclo atual e tempo decorrido */
  scoreRisco: number;                         /* 0–10: score de risco clínico simulado */
  status: StatusPaciente;                     /* criticidade — define cor e KPI no Dashboard */
  tumor: 'progressao' | 'em-risco' | 'resposta' | 'estavel'; /* estado tumoral atual */
  pdL1: string;                               /* expressão de PD-L1 (ex: '10%') */
  ecog: number;                               /* escala de performance status (0–4) */
  resumo: string;                             /* alerta clínico principal do paciente */
  metricas: MetricaClinica[];                 /* biomarcadores do painel clínico */
  historico: EventoHistorico[];               /* linha do tempo de eventos */
  sintomas: SintomaPaciente[];                /* registros de sintomas */
  documentos: DocumentoPaciente[];            /* exames e laudos anexados */
};
