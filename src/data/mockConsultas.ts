/* ─────────────────────────────────────────────
   mockConsultas.ts — Agenda de consultas simuladas
   Consumido por: Consultas.tsx (tabela de agenda)
   pacienteId liga cada consulta ao perfil em /pacientes/:id
   ───────────────────────────────────────────── */

import type { Consulta } from '../types/consulta';

export const mockConsultas: Consulta[] = [
  /* Consulta agendada — Carlos H. M. com oncologista */
  { id: 'c1', pacienteId: '2041', paciente: 'Carlos H. M.', profissional: 'Dra. Helena Costa',  especialidade: 'Oncologia',  data: '26/04/2026', horario: '09:30', status: 'agendada'  },
  /* Consulta agendada — Maria A. S. com radiologista */
  { id: 'c2', pacienteId: '1987', paciente: 'Maria A. S.',  profissional: 'Dr. Caio Martins',   especialidade: 'Radiologia', data: '27/04/2026', horario: '14:00', status: 'agendada'  },
  /* Consulta já realizada — Roberto C. F. com oncologista */
  { id: 'c3', pacienteId: '2102', paciente: 'Roberto C. F.', profissional: 'Dra. Helena Costa', especialidade: 'Oncologia',  data: '22/04/2026', horario: '10:15', status: 'realizada' },
];
