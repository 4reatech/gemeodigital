/* ─────────────────────────────────────────────
   Simulacao.tsx — Alias de rota para o Ensaio In Silico com contexto de paciente
   Rota: /pacientes/:id/simulacao
   Delega tudo para EnsaioInSilico, que lê o :id via useParams e carrega os dados do paciente.
   Existe separado de /ensaio-in-silico para manter a hierarquia de URL do perfil do paciente.
   ───────────────────────────────────────────── */

import { EnsaioInSilico } from '../EnsaioInSilico/EnsaioInSilico';

/* Alias que aponta para EnsaioInSilico dentro do contexto /pacientes/:id */
export function Simulacao() {
  return <EnsaioInSilico />;
}
