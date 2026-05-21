/* ─────────────────────────────────────────────
   mockAlertas.ts — Alertas clínicos simulados
   Consumido por: Alertas.tsx (página de alertas)
                  AlertCard.tsx (renderiza cada alerta)

   Os alertas são agrupados por nível na página Alertas:
   'critico' → vermelho | 'atencao' → âmbar | 'informativo' → azul

   pacienteId liga cada alerta ao perfil em /pacientes/:id
   ───────────────────────────────────────────── */

import type { Alerta } from '../types/alerta';

export const mockAlertas: Alerta[] = [
  /* ── ALERTAS CRÍTICOS ── */
  {
    id: 'a1',
    pacienteId: '2041',                /* Carlos H. M. — paciente crítico */
    paciente: 'Carlos H. M.',
    titulo: 'Risco elevado de progressao tumoral',
    descricao: 'O modelo detectou aumento conjunto de NLR, PCR e LDH com tendencia de progressao nas ultimas 72 horas.',
    nivel: 'critico',
    tempo: 'Ha 15 minutos',
    recomendacao: 'Revisar exames recentes e considerar confirmacao iRECIST antes de interromper o protocolo.',
    variaveis: [
      { nome: 'NLR', valor: '4.8',      status: 'critico' },
      { nome: 'LDH', valor: '390 U/L',  status: 'atencao' },
      { nome: 'PCR', valor: '12 mg/L',  status: 'critico' },
    ],
  },
  {
    id: 'a2',
    pacienteId: '2041',
    paciente: 'Carlos H. M.',
    titulo: 'Enzimas hepaticas em ascensao',
    descricao: 'ALT e AST acima do limite superior em dois medicoes consecutivas. Possivel toxicidade hepatica imuno-mediada.',
    nivel: 'critico',
    tempo: 'Ha 1 hora',
    recomendacao: 'Solicitar painel hepatico completo e avaliar suspensao temporaria do protocolo de imunoterapia.',
    variaveis: [
      { nome: 'ALT', valor: '68 U/L',  status: 'critico' },
      { nome: 'AST', valor: '61 U/L',  status: 'critico' },
    ],
  },

  /* ── ALERTAS DE ATENÇÃO ── */
  {
    id: 'a3',
    pacienteId: '1987',                /* Maria A. S. — paciente em atenção */
    paciente: 'Maria A. S.',
    titulo: 'PCR acima do baseline individual',
    descricao: 'PCR 2.1x acima do baseline registrado no ciclo anterior. Possivel resposta inflamatoria.',
    nivel: 'atencao',
    tempo: 'Ha 3 horas',
    recomendacao: 'Monitorar PCR seriado nos proximos 3 dias. Revisar sintomas e medicamentos concomitantes.',
    variaveis: [
      { nome: 'PCR', valor: '8.4 mg/L', status: 'atencao' },
    ],
  },
  {
    id: 'a4',
    pacienteId: '2102',                /* Roberto C. F. — paciente estável */
    paciente: 'Roberto C. F.',
    titulo: 'NLR proxima do limiar de risco',
    descricao: 'NLR em 2.8 — abaixo do limiar critico, mas com tendencia de subida nas ultimas duas semanas.',
    nivel: 'atencao',
    tempo: 'Ha 6 horas',
    recomendacao: 'Acompanhar NLR seriado e revisar sintomas de fadiga e infeccao.',
    variaveis: [
      { nome: 'NLR', valor: '2.8', status: 'atencao' },
    ],
  },

  /* ── ALERTAS INFORMATIVOS ── */
  {
    id: 'a5',
    pacienteId: '2067',                /* Fernanda L. K. — novo paciente */
    paciente: 'Fernanda L. K.',
    titulo: 'Primeiro ciclo iniciado',
    descricao: 'Paciente iniciou protocolo de Pembrolizumabe. Monitoramento intensivo nas primeiras 4 semanas recomendado.',
    nivel: 'informativo',
    tempo: 'Ha 2 dias',
    recomendacao: 'Agendar retorno em 7 dias para avaliacao clinica e laboratorial pos-primeiro-ciclo.',
    variaveis: [
      { nome: 'Ciclo', valor: '1', status: 'estavel' },
    ],
  },
];
