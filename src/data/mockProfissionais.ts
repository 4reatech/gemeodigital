/* ─────────────────────────────────────────────
   mockProfissionais.ts — Equipe clínica simulada
   Consumido por: Profissionais.tsx (tabela de equipe)
   ───────────────────────────────────────────── */

import type { Profissional } from '../types/profissional';

export const mockProfissionais: Profissional[] = [
  /* Oncologista principal — ativa */
  { id: 'p1', nome: 'Dra. Helena Costa',  crm: 'SP-123456', especialidade: 'Oncologia Clinica', instituicao: 'Hospital das Clinicas', email: 'helena@hospital.br',  status: 'ativo'      },
  /* Radiologista — ativo */
  { id: 'p2', nome: 'Dr. Caio Martins',   crm: 'SP-654321', especialidade: 'Radiologia',         instituicao: 'Hospital das Clinicas', email: 'caio@hospital.br',    status: 'ativo'      },
  /* Patologista de outra instituição — acesso convidado */
  { id: 'p3', nome: 'Dra. Laura Nunes',   crm: 'PE-889977', especialidade: 'Patologia',           instituicao: 'Rede ImunoCare',        email: 'laura@imunocare.br',  status: 'convidado'  },
];
