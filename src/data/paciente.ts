// src/data/paciente.ts

export interface Metrica {
  valor: string | number;
  ref: string;
  cor?: string;
}

export interface EventoHistorico {
  titulo: string;
  data: string;
  descricao: string;
  status: 'Concluido' | 'Em andamento' | 'Pendente';
}

export interface Sintoma {
  data: string;
  nome: string;
  grau: number;
  grauTexto: string;
  descricao: string;
}

export interface Paciente {
  id: string;
  nome: string;
  nomeCompleto: string;
  email: string;
  cpf: string;
  idade: number;
  diagnostico: string;
  estagio: string;
  protocolo: string;
  ultimoCiclo: string;
  score: number;
  tumor: string;
  status: 'Critico' | 'Monitorar' | 'Estavel';
  pdL1: string;
  ecog: number;
  alerta?: string;
  metricas: {
    nlr: Metrica; alt: Metrica; ast: Metrica;
    lipase: Metrica; pcr: Metrica; hb: Metrica;
  };
  historico: EventoHistorico[];
  sintomas: Sintoma[];
}

export const listaPacientes: Paciente[] = [
  {
    id: '2041',
    nome: 'Carlos H. M.',
    nomeCompleto: 'Carlos Henrique Medeiros',
    email: 'carlos@hospital.com', cpf: '123.456.789-00', idade: 58,
    diagnostico: 'CPNPC III-B', estagio: 'III-B', protocolo: 'Protocolo A-1',
    ultimoCiclo: 'Ciclo 18 — Há 2 Dias', score: 8.7, tumor: 'Progressão', status: 'Critico',
    pdL1: '10%', ecog: 1, alerta: 'Níveis de ALT/AST elevados.',
    metricas: {
      nlr: { valor: 4.5, ref: '< 3.0', cor: '#b30000' },
      alt: { valor: 65, ref: '7-56', cor: '#b30000' },
      ast: { valor: 58, ref: '10-40', cor: '#b30000' },
      lipase: { valor: 40, ref: '13-60', cor: '#16a34a' },
      pcr: { valor: 12, ref: '< 5', cor: '#b30000' },
      hb: { valor: 11.5, ref: '12-17', cor: '#d97706' },
    },
    historico: [{ titulo: 'Ciclo 18', data: '03/04/2026', descricao: 'Náuseas intensas.', status: 'Concluido' }],
    sintomas: [{ data: "Hoje", nome: "Náusea", grau: 3, grauTexto: "Grau 3", descricao: "Vômitos esporádicos." }]
  },
  {
    id: '1987',
    nome: 'Maria A. S.',
    nomeCompleto: 'Maria Aparecida Souza',
    email: 'maria@hospital.com', cpf: '987.654.321-11', idade: 62,
    diagnostico: 'Carcinoma Pulmonar', estagio: 'II-B', protocolo: 'Protocolo B-2',
    ultimoCiclo: 'Ciclo 14 — Há 5 Dias', score: 6.1, tumor: 'Em Risco', status: 'Monitorar',
    pdL1: '25%', ecog: 1, alerta: 'Paciente com tosse persistente.',
    metricas: {
      nlr: { valor: 3.2, ref: '< 3.0', cor: '#f59e0b' },
      alt: { valor: 30, ref: '7-56', cor: '#16a34a' },
      ast: { valor: 28, ref: '10-40', cor: '#16a34a' },
      lipase: { valor: 35, ref: '13-60', cor: '#16a34a' },
      pcr: { valor: 6, ref: '< 5', cor: '#f59e0b' },
      hb: { valor: 12.0, ref: '12-17', cor: '#16a34a' },
    },
    historico: [{ titulo: 'Ciclo 14', data: '31/03/2026', descricao: 'Tosse seca relatada.', status: 'Concluido' }],
    sintomas: [{ data: "Ontem", nome: "Tosse", grau: 2, grauTexto: "Grau 2", descricao: "Tosse seca noturna." }]
  },
  {
    id: '2102',
    nome: 'Roberto C. F.',
    nomeCompleto: 'Roberto Carlos Fonseca',
    email: 'roberto@hospital.com', cpf: '444.555.666-77', idade: 45,
    diagnostico: 'Melanoma II-A', estagio: 'II-A', protocolo: 'Nivolumabe',
    ultimoCiclo: 'Ciclo 6 — Há 14 Dias', score: 3.2, tumor: 'Estável', status: 'Estavel',
    pdL1: '45%', ecog: 0, alerta: 'Fadiga grau 4 relatada.',
    metricas: {
      nlr: { valor: 2.1, ref: '< 3.0', cor: '#16a34a' },
      alt: { valor: 28, ref: '7-56', cor: '#16a34a' },
      ast: { valor: 32, ref: '10-40', cor: '#16a34a' },
      lipase: { valor: 48, ref: '13-60', cor: '#16a34a' },
      pcr: { valor: 5, ref: '< 5', cor: '#16a34a' },
      hb: { valor: 14.2, ref: '12-17', cor: '#16a34a' },
    },
    historico: [{ titulo: 'Ciclo 6', data: '15/03/2026', descricao: 'Aplicação estável.', status: 'Concluido' }],
    sintomas: [{ data: "Hoje", nome: "Fadiga", grau: 4, grauTexto: "Grau 4", descricao: "Cansaço extremo." }]
  },
  {
    id: '2067',
    nome: 'Fernanda L. K.',
    nomeCompleto: 'Fernanda Lima K.',
    email: 'fernanda@hospital.com', cpf: '888.999.000-22', idade: 50,
    diagnostico: 'Ca. Renal IV', estagio: 'IV', protocolo: 'Protocolo D-4',
    ultimoCiclo: 'Ciclo 1 — Há 1 Dia', score: 7.9, tumor: 'Progressão', status: 'Critico',
    pdL1: '5%', ecog: 2, alerta: 'Nova lesão detectada em TC.',
    metricas: {
      nlr: { valor: 5.0, ref: '< 3.0', cor: '#b30000' },
      alt: { valor: 45, ref: '7-56', cor: '#16a34a' },
      ast: { valor: 42, ref: '10-40', cor: '#b30000' },
      lipase: { valor: 55, ref: '13-60', cor: '#16a34a' },
      pcr: { valor: 20, ref: '< 5', cor: '#b30000' },
      hb: { valor: 10.2, ref: '12-17', cor: '#b30000' },
    },
    historico: [{ titulo: 'Ciclo 1', data: '04/04/2026', descricao: 'Início do protocolo IV.', status: 'Concluido' }],
    sintomas: [{ data: "Hoje", nome: "Dor Lombar", grau: 3, grauTexto: "Grau 3", descricao: "Dor intensa irradiada." }]
  }
];