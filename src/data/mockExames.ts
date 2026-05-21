/* ─────────────────────────────────────────────
   mockExames.ts — Exames clínicos simulados
   Consumido por: Exames.tsx (tabela de exames)
   pacienteId liga cada exame ao perfil em /pacientes/:id
   ───────────────────────────────────────────── */

import type { Exame } from '../types/exame';

export const mockExames: Exame[] = [
  /* TC com contraste de Carlos — analisado, com achado */
  {
    id: 'e1', pacienteId: '2041', paciente: 'Carlos H. M.',
    nome: 'TC de torax com contraste', tipo: 'imagem',
    data: '01/04/2026', ciclo: 'Ciclo 18', status: 'analisado',
    resumo: 'Lesao em lobo superior direito com aumento discreto.',
  },
  /* PET-CT de Maria — em revisão, sem novos focos */
  {
    id: 'e2', pacienteId: '1987', paciente: 'Maria A. S.',
    nome: 'PET-CT', tipo: 'imagem',
    data: '10/04/2026', ciclo: 'Ciclo 14', status: 'revisao',
    resumo: 'Captação metabolica sem novos focos.',
  },
  /* Painel laboratorial de Fernanda — pendente, primeiro ciclo */
  {
    id: 'e3', pacienteId: '2067', paciente: 'Fernanda L. K.',
    nome: 'Painel laboratorial', tipo: 'sangue',
    data: '24/04/2026', ciclo: 'Ciclo 1', status: 'pendente',
    resumo: 'PCR e LDH elevados, aguardando validacao.',
  },
];
