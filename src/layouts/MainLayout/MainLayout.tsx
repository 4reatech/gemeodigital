import type { ReactNode } from 'react';
import { useEffect, useState } from 'react';
import { SimulationNavbar } from '../../components/SimulationNavbar/SimulationNavbar';
import { Sidebar } from '../../components/Sidebar/Sidebar';
import { useSessaoSimulacao } from '../../contexts/SessaoSimulacaoContext';
import './MainLayout.css';

type PropsLayoutPrincipal = {
  children: ReactNode;
  withSidebar?: boolean;
};

export function MainLayout({ children, withSidebar = false }: PropsLayoutPrincipal) {
  const { simulacaoAtiva } = useSessaoSimulacao();
  const [menuLateralAberto, setMenuLateralAberto] = useState(false);

  useEffect(() => {
    setMenuLateralAberto(false);
  }, [simulacaoAtiva]);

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
              onClick={() => setMenuLateralAberto(true)}
            >
              Menu
            </button>
            <div
              className={`layout-principal__overlay-lateral ${menuLateralAberto ? 'esta-visivel' : ''}`}
              aria-hidden={!menuLateralAberto}
              onClick={() => setMenuLateralAberto(false)}
            />
            <Sidebar
              className={menuLateralAberto ? 'layout-principal__sidebar--aberta' : undefined}
              onNavigate={() => setMenuLateralAberto(false)}
            />
          </>
        ) : null}
        <main className="layout-principal__conteudo">{children}</main>
      </div>
    </div>
  );
}
