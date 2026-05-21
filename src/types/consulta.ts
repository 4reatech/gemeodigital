/* ─────────────────────────────────────────────
   consulta.ts — Tipo de registro de consulta médica
   Usado em: Consultas.tsx, mockConsultas.ts
   ───────────────────────────────────────────── */

/* Estrutura de uma consulta agendada ou realizada. */
export type Consulta = {
  id: string;
  pacienteId: string;           /* liga ao perfil em /pacientes/:id */
  paciente: string;             /* nome exibido na tabela */
  profissional: string;         /* médico responsável */
  especialidade: string;        /* especialidade clínica (ex: 'Oncologia Clínica') */
  data: string;                 /* data formatada (ex: '10/05/2026') */
  horario: string;              /* horário formatado (ex: '14:30') */
  status: 'agendada' | 'realizada' | 'cancelada'; /* estado da consulta — define o StatusBadge */
};
