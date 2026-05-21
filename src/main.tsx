/* ─────────────────────────────────────────────
   main.tsx — Ponto de entrada da aplicação
   Monta o app React na div#root do index.html.

   RESPONSABILIDADES:
   - Carrega global.css (único CSS global — todas as classes utilitárias em pt-BR)
   - Envolve o app com BrowserRouter (habilita roteamento via React Router)
   - StrictMode ativa avisos extras de desenvolvimento (dupla renderização intencional)
   ───────────────────────────────────────────── */

import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { SessaoSimulacaoProvider } from './contexts/SessaoSimulacaoContext';
import { TemaVisualProvider } from './contexts/TemaVisualContext';
import './styles/global.css';
import App from './App';

/* Monta a aplicação dentro da div#root definida em index.html */
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <TemaVisualProvider>
        <SessaoSimulacaoProvider>
          <App />
        </SessaoSimulacaoProvider>
      </TemaVisualProvider>
    </BrowserRouter>
  </StrictMode>,
);
