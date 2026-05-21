/* ─────────────────────────────────────────────
   profissional.ts — Tipo de profissional de saúde
   Usado em: Profissionais.tsx, mockProfissionais.ts
   ───────────────────────────────────────────── */

/* Estrutura de um membro da equipe multiprofissional. */
export type Profissional = {
  id: string;
  nome: string;
  crm: string;                  /* número do CRM com estado (ex: 'SP-12345') */
  especialidade: string;        /* área de atuação (ex: 'Oncologia Clínica') */
  instituicao: string;          /* hospital ou clínica de vínculo */
  email: string;
  status: 'ativo' | 'convidado' | 'inativo'; /* estado do acesso — define StatusBadge */
};
