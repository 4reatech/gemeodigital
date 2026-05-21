/* ─────────────────────────────────────────────
   Triagens.tsx — Alias de rota para o Dashboard
   Rota: /triagens
   Existe para manter compatibilidade com links de navegação que usam o termo "triagem"
   (barra de navegação usa /triagens, mas o dashboard também está em /dashboard).
   ───────────────────────────────────────────── */

import { Dashboard } from '../Dashboard/Dashboard';

/* Alias que exibe o Dashboard na URL /triagens */
export function Triagens() {
  return <Dashboard />;
}
