/* ─────────────────────────────────────────────
   alerta.ts — Tipos do motor de alertas clínicos
   Usado em: Alertas.tsx, AlertCard.tsx, mockAlertas.ts
   ───────────────────────────────────────────── */

import type { StatusPaciente } from './paciente';

/* Nível de criticidade do alerta — define o grupo na página Alertas
   e a cor do AlertCard ('critico'=vermelho, 'atencao'=âmbar, 'informativo'=azul) */
export type NivelAlerta = 'critico' | 'atencao' | 'informativo';

/* Estrutura de um alerta clínico mockado.
   Cada objeto em mockAlertas.ts implementa este tipo. */
export type Alerta = {
  id: string;
  pacienteId: string;           /* ID do paciente — liga ao perfil em /pacientes/:id */
  paciente: string;             /* nome abreviado exibido no cartão */
  titulo: string;               /* título principal do alerta */
  descricao: string;            /* descrição detalhada do evento */
  nivel: NivelAlerta;           /* criticidade — filtra os grupos na página Alertas */
  tempo: string;                /* quando o alerta foi gerado (ex: 'Há 2 horas') */
  variaveis: Array<{
    nome: string;               /* nome do biomarcador envolvido (ex: 'NLR') */
    valor: string;              /* valor atual com unidade (ex: '4.8') */
    status: StatusPaciente;     /* criticidade do biomarcador (define cor da tag) */
  }>;
  recomendacao: string;         /* conduta sugerida pelo motor de alerta */
};
