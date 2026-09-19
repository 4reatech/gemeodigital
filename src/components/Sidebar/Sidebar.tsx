import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import { menuClinicoEstaAtivo } from '../../utils/menuClinicoAtivo';
import { getUsuarioSessao, limparSessao } from '../../utils/session';
import { itensMenuClinico } from './sidebarItems';
import './Sidebar.css';

type PropsBarraLateral = {
  onNavigate?: () => void;
  onBeforeNavigate?: () => boolean;
  className?: string;
};

export function Sidebar({ onNavigate, onBeforeNavigate, className }: PropsBarraLateral) {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const usuario = getUsuarioSessao();

  function sair() {
    if (onBeforeNavigate && !onBeforeNavigate()) return;
    limparSessao();
    onNavigate?.();
    navigate('/login', { replace: true });
  }

  return (
    <aside className={`barra-lateral ${className ?? ''}`.trim()} aria-label="Menu clínico">
      <div className="barra-lateral__usuario">
        <strong>{usuario?.name || 'Profissional'}</strong>
        <span>{usuario?.crm || usuario?.email || 'Sessão ativa'}</span>
        {usuario?.demo_mode ? <em>Conta pública · somente demonstração</em> : null}
      </div>
      <p className="barra-lateral__rotulo">Menu clínico</p>
      {itensMenuClinico.map((item) => {
        const ativo = menuClinicoEstaAtivo(item.to, pathname);
        return (
          <NavLink
            key={item.to}
            to={item.to}
            className={`barra-lateral__item ${ativo ? 'esta-ativo' : ''}`.trim()}
            onClick={(event) => {
              if (onBeforeNavigate && !onBeforeNavigate()) {
                event.preventDefault();
                return;
              }
              onNavigate?.();
            }}
            aria-current={ativo ? 'page' : undefined}
          >
            {item.label}
          </NavLink>
        );
      })}
      <button type="button" className="barra-lateral__sair" onClick={sair}>
        Sair
      </button>
    </aside>
  );
}
