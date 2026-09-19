import type { ReactNode } from 'react';
import { useState } from 'react';
import { useLocation } from 'react-router-dom';
import { SimulationNavbar } from '../../components/SimulationNavbar/SimulationNavbar';
import { Sidebar } from '../../components/Sidebar/Sidebar';
import { useSessaoSimulacao } from '../../contexts/SessaoSimulacaoContext';
import './MainLayout.css';

type PropsLayoutPrincipal = {
  children: ReactNode;
  withSidebar?: boolean;
};

export function MainLayout({ children, withSidebar = false }: PropsLayoutPrincipal) {
  const { pathname } = useLocation();
  const { simulacaoAtiva, encerrarSimulacao, confirmarSaidaSimulacao } = useSessaoSimulacao();
  const [menuAbertoNoModo, setMenuAbertoNoModo] = useState<boolean | null>(null);
  const menuLateralAberto = menuAbertoNoModo === simulacaoAtiva;
  const naTelaSimulacao = /^\/pacientes\/[^/]+\/simulacao\/?$/.test(pathname);

  function podeNavegar() {
    if (!simulacaoAtiva || !naTelaSimulacao) return true;
    if (!confirmarSaidaSimulacao()) return false;
    encerrarSimulacao();
    return true;
  }

  return (
    <div className={`layout-principal ${simulacaoAtiva ? 'layout-principal--com-simulacao' : 'layout-principal--sem-cabecalho'}`.trim()}>
      {simulacaoAtiva ? <SimulationNavbar /> : null}

      <div className="layout-principal__corpo">
        {withSidebar ? (
          <>
            <button
              type="button"
              className="layout-principal__menu-lateral"
              aria-label="Abrir menu clínico"
              aria-expanded={menuLateralAberto}
              onClick={() => setMenuAbertoNoModo(simulacaoAtiva)}
            >
              Menu
            </button>
            <div
              className={`layout-principal__overlay-lateral ${menuLateralAberto ? 'esta-visivel' : ''}`}
              aria-hidden={!menuLateralAberto}
              onClick={() => setMenuAbertoNoModo(null)}
            />
            <Sidebar
              className={menuLateralAberto ? 'layout-principal__sidebar--aberta' : undefined}
              onNavigate={() => setMenuAbertoNoModo(null)}
              onBeforeNavigate={podeNavegar}
            />
          </>
        ) : null}
        <main className="layout-principal__conteudo">{children}</main>
      </div>
    </div>
  );
}
