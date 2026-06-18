/* â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
   mockPacientes.ts â€” Base de pacientes simulados do Onconexo
   Consumido por: Dashboard (KPIs e tabela de triagem), Pacientes (grade de cartÃµes),
                  DetalhesPaciente (perfil completo), Anamnese, Historico, Resultados,
                  Exames (/pacientes/:id/exames), EnsaioInSilico (simulaÃ§Ã£o), TomadaDecisao

   PACIENTES SIMULADOS:
   â”œâ”€â”€ id 2041 â€” Carlos H. M.   â€” CPNPC III-B, scoreRisco 8.7, status: CRÃTICO
   â”‚              enzimas hepÃ¡ticas em alta, ciclo 18, progressÃ£o tumoral
   â”œâ”€â”€ id 1987 â€” Maria A. S.    â€” Carcinoma pulmonar II-B, scoreRisco 6.1, status: ATENÃ‡ÃƒO
   â”‚              PCR elevado, tosse persistente, ciclo 14 em monitoramento
   â”œâ”€â”€ id 2102 â€” Roberto C. F.  â€” Melanoma II-A, scoreRisco 3.2, status: ESTÃVEL
   â”‚              resposta sustentada, sem toxicidade relevante, ciclo 6
   â””â”€â”€ id 2067 â€” Fernanda L. K. â€” Carcinoma renal IV, scoreRisco 7.9, status: CRÃTICO
                  nova lesÃ£o em TC, LDH e PCR muito elevados, ciclo 1

   CAMPOS-CHAVE (impacto no sistema):
   - id:         chave primÃ¡ria â€” usada em rotas /pacientes/:id, linkada em mockConsultas e mockExames
   - scoreRisco: 0â€“10 â€” reduz chanceResposta em buildSummary() (quanto maior, pior o prognÃ³stico)
   - status:     'critico'|'atencao'|'estavel' â€” controla cor do avatar, KPIs do Dashboard e triagem
   - diagnostico + protocolo: texto lido por getCancerProfile() para determinar o perfil tumoral
   - metricas[]: alimenta MetricCard.tsx e getClinicalReview() (sinalizadores de seguranÃ§a)
   - historico[]: renderizado na linha do tempo de Historico.tsx e aba histÃ³rico de DetalhesPaciente
   - sintomas[]:  exibidos na aba de sintomas de DetalhesPaciente
   - documentos[]: listados em DetalhesPaciente e no modal de galeria de exames

   HELPER:
   - getPacienteById(id): retorna o paciente pelo id ou undefined â€” usado em todas as pÃ¡ginas
     que recebem :id via useParams (DetalhesPaciente, Anamnese, Historico, Resultados, EnsaioInSilico...)
   â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */

import type { Paciente } from '../types/paciente';

export const mockPacientes: Paciente[] = [
  /* â”€â”€ CARLOS: CPNPC III-B â€” CRÃTICO â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
     Paciente de referÃªncia do protÃ³tipo. Demonstra o fluxo completo:
     triagem crÃ­tica â†’ detalhes â†’ simulaÃ§Ã£o â†’ tomada de decisÃ£o.
     scoreRisco 8.7 reduz chanceResposta significativamente na simulaÃ§Ã£o.
     Enzimas ALT/AST elevadas ativam o sinalizador de toxicidade hepÃ¡tica em getClinicalReview(). */
  {
    id: '2041',
    nome: 'Carlos H. M.',
    nomeCompleto: 'Carlos Henrique Medeiros',
    idade: 58,
    cpf: '123.456.789-00',
    email: 'carlos.medeiros@paciente.com',
    diagnostico: 'CPNPC III-B',
    estagio: 'III-B',
    protocolo: 'Pembrolizumabe + Carboplatina',
    ultimaConsulta: '22/04/2026',
    ultimoCiclo: 'Ciclo 18 - ha 2 dias',
    scoreRisco: 8.7,
    status: 'critico',
    tumor: 'progressao',
    pdL1: '10%',
    ecog: 1,
    resumo: 'Risco elevado de progressao tumoral com enzimas hepaticas em alta.',
    metricas: [
      { nome: 'NLR', valor: 4.8, referencia: '< 3.0', tendencia: 'subindo', status: 'critico' },
      { nome: 'ALT', valor: 68, unidade: 'U/L', referencia: '7-56', tendencia: 'subindo', status: 'critico' },
      { nome: 'AST', valor: 61, unidade: 'U/L', referencia: '10-40', tendencia: 'subindo', status: 'critico' },
      { nome: 'LDH', valor: 390, unidade: 'U/L', referencia: '< 250', tendencia: 'subindo', status: 'atencao' },
      { nome: 'PCR', valor: 12, unidade: 'mg/L', referencia: '< 5', tendencia: 'subindo', status: 'critico' },
      { nome: 'Hb', valor: 11.5, unidade: 'g/dL', referencia: '12-17', tendencia: 'descendo', status: 'atencao' },
    ],
    historico: [
      { id: 'h1', data: '03/04/2026', titulo: 'Ciclo 18', descricao: 'Nauseas intensas e aumento de marcadores inflamatorios.', status: 'concluido' },
      { id: 'h2', data: '18/03/2026', titulo: 'TC de torax', descricao: 'Aumento discreto de lesao em lobo superior direito.', status: 'concluido' },
    ],
    sintomas: [
      { id: 's1', data: 'Hoje', nome: 'Fadiga', intensidade: 4, observacao: 'Cansaco aos pequenos esforcos.' },
      { id: 's2', data: 'Ontem', nome: 'Nausea', intensidade: 3, observacao: 'Vomitos esporadicos.' },
    ],
    documentos: [
      { id: 'd1', nome: 'TC Torax', tipo: 'imagem', data: '01/04/2026', formato: 'DICOM' },
      { id: 'd2', nome: 'Hemograma completo', tipo: 'laboratorio', data: '22/04/2026', formato: 'PDF' },
    ],
  },
  /* â”€â”€ MARIA: Carcinoma pulmonar II-B â€” ATENÃ‡ÃƒO â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
     Demonstra o estado "atenÃ§Ã£o": NLR/PCR acima do baseline mas sem progressÃ£o confirmada.
     scoreRisco 6.1 resulta em chanceResposta intermediÃ¡ria na simulaÃ§Ã£o.
     Boa para demonstrar a fronteira entre monitoramento e intervenÃ§Ã£o. */
  {
    id: '1987',
    nome: 'Maria A. S.',
    nomeCompleto: 'Maria Aparecida Souza',
    idade: 62,
    cpf: '987.654.321-11',
    email: 'maria.souza@paciente.com',
    diagnostico: 'Carcinoma pulmonar',
    estagio: 'II-B',
    protocolo: 'Nivolumabe',
    ultimaConsulta: '19/04/2026',
    ultimoCiclo: 'Ciclo 14 - ha 5 dias',
    scoreRisco: 6.1,
    status: 'atencao',
    tumor: 'em-risco',
    pdL1: '25%',
    ecog: 1,
    resumo: 'Monitoramento ativo por tosse persistente e PCR acima do baseline.',
    metricas: [
      { nome: 'NLR', valor: 3.2, referencia: '< 3.0', tendencia: 'subindo', status: 'atencao' },
      { nome: 'ALT', valor: 30, unidade: 'U/L', referencia: '7-56', tendencia: 'estavel', status: 'estavel' },
      { nome: 'AST', valor: 28, unidade: 'U/L', referencia: '10-40', tendencia: 'estavel', status: 'estavel' },
      { nome: 'LDH', valor: 245, unidade: 'U/L', referencia: '< 250', tendencia: 'estavel', status: 'estavel' },
      { nome: 'PCR', valor: 6, unidade: 'mg/L', referencia: '< 5', tendencia: 'subindo', status: 'atencao' },
      { nome: 'Hb', valor: 12, unidade: 'g/dL', referencia: '12-17', tendencia: 'estavel', status: 'estavel' },
    ],
    historico: [
      { id: 'h3', data: '31/03/2026', titulo: 'Ciclo 14', descricao: 'Tosse seca relatada, sem febre.', status: 'concluido' },
    ],
    sintomas: [
      { id: 's3', data: 'Hoje', nome: 'Tosse', intensidade: 2, observacao: 'Tosse seca noturna.' },
    ],
    documentos: [
      { id: 'd3', nome: 'PET-CT', tipo: 'imagem', data: '10/04/2026', formato: 'DICOM' },
    ],
  },
  /* â”€â”€ ROBERTO: Melanoma II-A â€” ESTÃVEL â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
     Ãšnico paciente com ECOG 0 e todos os biomarcadores dentro da faixa normal.
     scoreRisco 3.2 produz chanceResposta alta na simulaÃ§Ã£o.
     ReferÃªncia para comparar o impacto de diferentes tratamentos de melanoma (BRAF, Nivo). */
  {
    id: '2102',
    nome: 'Roberto C. F.',
    nomeCompleto: 'Roberto Carlos Fonseca',
    idade: 45,
    cpf: '444.555.666-77',
    email: 'roberto.fonseca@paciente.com',
    diagnostico: 'Melanoma II-A',
    estagio: 'II-A',
    protocolo: 'Nivolumabe',
    ultimaConsulta: '11/04/2026',
    ultimoCiclo: 'Ciclo 6 - ha 14 dias',
    scoreRisco: 3.2,
    status: 'estavel',
    tumor: 'estavel',
    pdL1: '45%',
    ecog: 0,
    resumo: 'Resposta sustentada ao tratamento, sem sinal de toxicidade relevante.',
    metricas: [
      { nome: 'NLR', valor: 2.1, referencia: '< 3.0', tendencia: 'estavel', status: 'estavel' },
      { nome: 'ALT', valor: 28, unidade: 'U/L', referencia: '7-56', tendencia: 'estavel', status: 'estavel' },
      { nome: 'AST', valor: 32, unidade: 'U/L', referencia: '10-40', tendencia: 'estavel', status: 'estavel' },
      { nome: 'LDH', valor: 220, unidade: 'U/L', referencia: '< 250', tendencia: 'descendo', status: 'estavel' },
      { nome: 'PCR', valor: 5, unidade: 'mg/L', referencia: '< 5', tendencia: 'estavel', status: 'estavel' },
      { nome: 'Hb', valor: 14.2, unidade: 'g/dL', referencia: '12-17', tendencia: 'estavel', status: 'estavel' },
    ],
    historico: [
      { id: 'h4', data: '15/03/2026', titulo: 'Ciclo 6', descricao: 'Aplicacao estavel, sem intercorrencias.', status: 'concluido' },
    ],
    sintomas: [
      { id: 's4', data: 'Hoje', nome: 'Fadiga', intensidade: 1, observacao: 'Leve, sem limitacao funcional.' },
    ],
    documentos: [
      { id: 'd4', nome: 'Laudo anatomopatologico', tipo: 'laudo', data: '02/04/2026', formato: 'PDF' },
    ],
  },
  /* â”€â”€ FERNANDA: Carcinoma renal IV â€” CRÃTICO â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
     Demonstra estÃ¡gio IV com ciclo 1: diagnÃ³stico recente, carga tumoral alta (LDH 410, PCR 20).
     ECOG 2 indica comprometimento funcional â€” limita quais combinaÃ§Ãµes de tratamento sÃ£o viÃ¡veis.
     scoreRisco 7.9 e NLR 5.0 ativam mÃºltiplos sinalizadores em getClinicalReview(). */
  {
    id: '2067',
    nome: 'Fernanda L. K.',
    nomeCompleto: 'Fernanda Lima Kato',
    idade: 50,
    cpf: '888.999.000-22',
    email: 'fernanda.kato@paciente.com',
    diagnostico: 'Carcinoma renal IV',
    estagio: 'IV',
    protocolo: 'Ipilimumabe + Nivolumabe',
    ultimaConsulta: '24/04/2026',
    ultimoCiclo: 'Ciclo 1 - ha 1 dia',
    scoreRisco: 7.9,
    status: 'critico',
    tumor: 'progressao',
    pdL1: '5%',
    ecog: 2,
    resumo: 'Nova lesao detectada em TC, com risco de progressao nao confirmada.',
    metricas: [
      { nome: 'NLR', valor: 5, referencia: '< 3.0', tendencia: 'subindo', status: 'critico' },
      { nome: 'ALT', valor: 45, unidade: 'U/L', referencia: '7-56', tendencia: 'estavel', status: 'estavel' },
      { nome: 'AST', valor: 42, unidade: 'U/L', referencia: '10-40', tendencia: 'subindo', status: 'atencao' },
      { nome: 'LDH', valor: 410, unidade: 'U/L', referencia: '< 250', tendencia: 'subindo', status: 'critico' },
      { nome: 'PCR', valor: 20, unidade: 'mg/L', referencia: '< 5', tendencia: 'subindo', status: 'critico' },
      { nome: 'Hb', valor: 10.2, unidade: 'g/dL', referencia: '12-17', tendencia: 'descendo', status: 'critico' },
    ],
    historico: [
      { id: 'h5', data: '04/04/2026', titulo: 'Inicio do protocolo IV', descricao: 'Primeira aplicacao com monitoramento ampliado.', status: 'concluido' },
    ],
    sintomas: [
      { id: 's5', data: 'Hoje', nome: 'Dor lombar', intensidade: 3, observacao: 'Dor irradiada, sem febre.' },
    ],
    documentos: [
      { id: 'd5', nome: 'TC Abdome', tipo: 'imagem', data: '20/04/2026', formato: 'DICOM' },
    ],
  },
];

/* Helper de busca por ID â€” usado em todas as pÃ¡ginas que recebem :id via useParams */
export const getPacienteById = (id?: string) => mockPacientes.find((paciente) => paciente.id === id);


