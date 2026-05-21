/* ─────────────────────────────────────────────
   App.tsx — Casca raiz da aplicação
   Importado por main.tsx, que já fornece BrowserRouter e global.css.
   Toda a lógica de rotas fica em AppRoutes.tsx.
   ───────────────────────────────────────────── */

import { AppRoutes } from './routes/AppRoutes';

/* Componente raiz — delega todo o roteamento para AppRoutes */
export default function App() {
  return <AppRoutes />;
}
