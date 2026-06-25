export interface Relatorio {
  id: string;
  titulo: string;
  periodo: string;
  autor: string;
  status: 'rascunho' | 'finalizado';
  atualizadoEm: string;
}

export interface DadosRelatorio {
  titulo: string;
  dataGeracao: string;
  paciente: {
    nome: string;
    id: string;
    diagnostico: string;
    estagio: string;
    protocoloAtual: string;
    scoreRisco: number;
    idade?: number;
    cpf?: string;
    dataDiagnostico?: string;
    intencaoTerapeutica?: string;
    linhaTratamento?: string;
    bsa?: number | null;
    crcl?: number | null;
  };
  contextoOncologico: { descricao: string; objetivo: string; resumoSimulacao: string; respostaClinicaEstimada: number; toxicidadeEstimada: number; riscoInteracao: string; };
  itensAplicados: Array<{ item: string; categoria: string; risco: string; biomarcadores: string; }>;
  racionalTratamentos: { tipoTerapia: string; objetivo: string; detalhes: Array<{ nome: string; indicacao: string; tempoEfeito: string; indicacaoSimulada: string; }>; };
  interpretacaoMecanistica: { analise: string; curvaDias: string; };
  seguranca: { nivelInteracao: string; descricaoInteracao: string; alertaMonitoramento: string; resumoToxicidade: string; };
  biomarcadores: { itens: string[]; raciocinoEspecifico: string; alertaProgressao: string; leituraModelo: string; };
  recomendacao: { condutaImediata: string; notaDivergencia: string; };
  simulacaoClinica?: {
    modelo: string;
    confiancaModelo?: string;
    parametrosIndividualizados: string[];
    parametrosEstimados: string[];
    beneficio: number;
    toxicidade: number;
    orrLiteratura?: number | null;
    pfsMedianoMeses?: number | null;
    osMedianoMeses?: number | null;
    janelaTerapeutica: string;
    projecao90d: Array<{ label: string; volume: number | null; deltaPercent: number | null; }>;
    comparativo90d?: {
      semTratamento90d: number | null;
      comTratamento90d: number | null;
      ganhoCm3: number | null;
      variacaoSemTratamento: number | null;
      variacaoComTratamento: number | null;
    };
    orgaosRisco: string[];
    monitoramento: string[];
    narrativaClinica?: string;
    pseudoprogressao?: {
      indice: number | null;
      classificacao: string;
      confianca: string;
      justificativa: string;
      volumeTumoralViavel: number | null;
      volumeInflamatorio: number | null;
      volumeObservado: number | null;
      deltas?: {
        tumorViavel?: number | null;
        inflamatorio?: number | null;
        observado?: number | null;
        ctDna?: number | null;
      };
    };
  };
  limitesModelo: string;
  paginaAtual: number;
  totalPaginas: number;
  baseConceitual: string;
  assinatura?: {
    medicoNome: string;
    crm: string;
    especialidade: string;
    instituicao?: string;
    dataHoraExtenso: string;
    codigoAutenticidade: string;
  };
}
