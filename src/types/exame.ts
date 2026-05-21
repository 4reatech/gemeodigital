/* ─────────────────────────────────────────────
   exame.ts — Tipo de exame clínico
   Usado em: Exames.tsx, mockExames.ts
   ───────────────────────────────────────────── */

/* Estrutura de um exame laboratorial, de imagem ou genômico. */
export type Exame = {
  id: string;
  pacienteId: string;           /* liga ao perfil em /pacientes/:id */
  paciente: string;             /* nome exibido na tabela */
  nome: string;                 /* nome do exame (ex: 'Hemograma completo') */
  tipo: 'imagem' | 'sangue' | 'patologia' | 'genomico'; /* categoria do exame */
  data: string;                 /* data de realização */
  ciclo: string;                /* ciclo de tratamento correspondente */
  status: 'analisado' | 'pendente' | 'revisao'; /* estado — define o StatusBadge */
  resumo: string;               /* resultado ou observação resumida */
};
