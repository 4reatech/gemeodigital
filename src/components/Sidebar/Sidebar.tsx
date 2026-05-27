import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import { menuClinicoEstaAtivo } from '../../utils/menuClinicoAtivo';
import { getUsuarioSessao, limparSessao } from '../../utils/session';
import './Sidebar.css';

export const itensMenuClinico = [
  { to: '/dashboard', label: 'Dashboard' },
  { to: '/pacientes', label: 'Pacientes' },
  { to: '/alertas', label: 'Alertas' },
  { to: '/consultas', label: 'Consultas' },
  { to: '/relatorios', label: 'Relatorios' },
  { to: '/exames', label: 'Exames' },
  { to: '/profissionais', label: 'Profissionais' },
  { to: '/configuracoes', label: 'Configuracoes' },
];

type PropsBarraLateral = {
  onNavigate?: () => void;
  className?: string;
};

export function Sidebar({ onNavigate, className }: PropsBarraLateral) {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const usuario = getUsuarioSessao();

  function sair() {
    limparSessao();
    onNavigate?.();
    navigate('/login', { replace: true });
  }

  return (
    <aside className={`barra-lateral ${className ?? ''}`.trim()} aria-label="Menu clinico">
      <div className="barra-lateral__usuario">
        <strong>{usuario?.name || 'Profissional'}</strong>
        <span>{usuario?.crm || usuario?.email || 'Sessao ativa'}</span>
      </div>
      <p className="barra-lateral__rotulo">Menu clinico</p>
      {itensMenuClinico.map((item) => {
        const ativo = menuClinicoEstaAtivo(item.to, pathname);
        return (
          <NavLink
            key={item.to}
            to={item.to}
            className={`barra-lateral__item ${ativo ? 'esta-ativo' : ''}`.trim()}
            onClick={onNavigate}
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
