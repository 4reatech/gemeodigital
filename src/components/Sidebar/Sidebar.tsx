import { NavLink, useLocation } from 'react-router-dom';
import { menuClinicoEstaAtivo } from '../../utils/menuClinicoAtivo';
import './Sidebar.css';

/* Itens do menu clínico lateral */
export const itensMenuClinico = [
  { to: '/dashboard', label: 'Dashboard' },
  { to: '/pacientes', label: 'Pacientes' },
  { to: '/alertas', label: 'Alertas' },
  { to: '/consultas', label: 'Consultas' },
  { to: '/relatorios', label: 'Relatórios' },
  { to: '/exames', label: 'Exames' },
  { to: '/profissionais', label: 'Profissionais' },
  { to: '/configuracoes', label: 'Configurações' },
];

/* Barra lateral de navegação clínica */
type PropsBarraLateral = {
  onNavigate?: () => void;
  className?: string;
};

export function Sidebar({ onNavigate, className }: PropsBarraLateral) {
  const { pathname } = useLocation();

  return (
    <aside className={`barra-lateral ${className ?? ''}`.trim()} aria-label="Menu clínico">
      <p className="barra-lateral__rotulo">Menu clínico</p>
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
    </aside>
  );
}
