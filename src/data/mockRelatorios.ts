/* ─────────────────────────────────────────────
   mockRelatorios.ts — Relatórios clínicos simulados
   Consumido por: Relatorios.tsx (tabela de relatórios)
   ───────────────────────────────────────────── */

import type { Relatorio } from '../types/relatorio';

export const mockRelatorios: Relatorio[] = [
  /* Relatório finalizado de análise de risco de abril */
  { id: 'r1', titulo: 'Risco de progressão - abril',     periodo: '01/04/2026 a 24/04/2026', autor: 'Dra. Helena Costa',  status: 'finalizado', atualizadoEm: '24/04/2026' },
  /* Rascunho de relatório de toxicidade — ainda não finalizado */
  { id: 'r2', titulo: 'Toxicidade imune por protocolo',  periodo: 'Mar/2026',                autor: 'Equipe Oncologia',   status: 'rascunho',   atualizadoEm: '20/04/2026' },
];
