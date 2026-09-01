import { useEffect, useState } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import { Sidebar } from '../Sidebar/Sidebar';
import { itensMenuClinico } from '../Sidebar/sidebarItems';
import './Navbar.css';

type ItemNavPrincipal = {
  to: string;
  label: string;
  modoAtivo: 'exato' | 'triagem' | 'ensaio' | 'lista-pacientes';
};

const linksPrincipais: ItemNavPrincipal[] = [
  { to: '/triagens', label: 'Triagem de risco', modoAtivo: 'triagem' },
  { to: '/alertas', label: 'Alertas', modoAtivo: 'exato' },
  { to: '/relatorios', label: 'Relatórios', modoAtivo: 'exato' },
  { to: '/pacientes', label: 'Pacientes', modoAtivo: 'lista-pacientes' },
];

function linkPrincipalEstaAtivo(item: ItemNavPrincipal, pathname: string): boolean {
  switch (item.modoAtivo) {
    case 'triagem':
      return pathname === '/dashboard' || pathname === '/triagens';
    case 'ensaio':
      return pathname.endsWith('/simulacao');
    case 'lista-pacientes':
      return pathname === '/pacientes';
    default:
      return pathname === item.to;
  }
}

export function Navbar() {
  const navigate = useNavigate();
  const location = useLocation();
  const pathname = location.pathname;
  const [menuAbertoEm, setMenuAbertoEm] = useState<string | null>(null);
  const menuAberto = menuAbertoEm === pathname;

  useEffect(() => {
    if (!menuAberto) return undefined;

    function fecharComEsc(event: KeyboardEvent) {
      if (event.key === 'Escape') setMenuAbertoEm(null);
    }

    window.addEventListener('keydown', fecharComEsc);
    return () => window.removeEventListener('keydown', fecharComEsc);
  }, [menuAberto]);

  return (
    <>
      <header className="barra-navegacao">
        <button
          className="barra-navegacao__marca"
          type="button"
          onClick={() => { setMenuAbertoEm(null); navigate('/dashboard'); }}
          aria-label="Ir para o painel principal"
        >
          <svg className="barra-navegacao__marca-icone" viewBox="0 0 64 64" aria-hidden="true">
            <circle cx="32" cy="32" r="30" fill="none" stroke="var(--color-primary)" strokeWidth="2" opacity="0.8"/>
            <circle cx="32" cy="32" r="22" fill="none" stroke="var(--color-primary)" strokeWidth="1.5" opacity="0.4"/>
            <path d="M32 14 C36 14 38 16 38 19 C38 21 37 23 35 24 C37 25 38 27 38 29 C38 33 36 35 32 35 C28 35 26 33 26 29 C26 27 27 25 29 24 C27 23 26 21 26 19 C26 16 28 14 32 14Z" fill="var(--color-primary)" opacity="0.9"/>
            <rect x="20" y="38" width="24" height="4" rx="2" fill="var(--color-primary)"/>
            <rect x="24" y="42" width="16" height="8" rx="2" fill="var(--color-primary)"/>
            <rect x="22" y="50" width="8" height="6" rx="2" fill="var(--color-primary)"/>
            <rect x="34" y="50" width="8" height="6" rx="2" fill="var(--color-primary)"/>
            <rect x="30" y="22" width="4" height="12" rx="2" fill="#ffffff"/>
            <rect x="26" y="26" width="12" height="4" rx="2" fill="#ffffff"/>
          </svg>
          OncoNexo
        </button>

        <nav className="barra-navegacao__links" aria-label="Navegação principal">
          {linksPrincipais.map((link) => (
            <NavLink
              key={link.to}
              to={link.to}
              className={() =>
                `barra-navegacao__link ${linkPrincipalEstaAtivo(link, pathname) ? 'esta-ativo' : ''}`.trim()
              }
              aria-current={linkPrincipalEstaAtivo(link, pathname) ? 'page' : undefined}
            >
              {link.label}
            </NavLink>
          ))}
        </nav>

        <div className="barra-navegacao__acoes">
          <button
            className="barra-navegacao__menu"
            type="button"
            onClick={() => setMenuAbertoEm((rotaAtual) => rotaAtual === pathname ? null : pathname)}
            aria-label="Abrir menu de navegação"
            aria-expanded={menuAberto}
            aria-controls="menu-mobile-global"
          >
            <span />
            <span />
            <span />
          </button>

          <button
            className="barra-navegacao__avatar"
            type="button"
            onClick={() => { setMenuAbertoEm(null); navigate('/configuracoes'); }}
            aria-label="Abrir configurações do usuário"
          >
            Dr. C
          </button>
        </div>
      </header>

      <div
        className={`barra-navegacao__overlay ${menuAberto ? 'esta-visivel' : ''}`}
        aria-hidden={!menuAberto}
        onClick={() => setMenuAbertoEm(null)}
      />

      <aside
        id="menu-mobile-global"
        className={`barra-navegacao__painel-mobile ${menuAberto ? 'esta-aberto' : ''}`}
        aria-hidden={!menuAberto}
      >
        <div className="barra-navegacao__mobile-cabecalho">
          <strong>Navegação</strong>
          <button type="button" onClick={() => setMenuAbertoEm(null)} aria-label="Fechar menu">
            Fechar
          </button>
        </div>
        <nav className="barra-navegacao__mobile-links" aria-label="Navegação principal (mobile)">
          {linksPrincipais.map((link) => (
            <NavLink
              key={link.to}
              to={link.to}
              className={() =>
                `barra-navegacao__mobile-link ${linkPrincipalEstaAtivo(link, pathname) ? 'esta-ativo' : ''}`.trim()
              }
              aria-current={linkPrincipalEstaAtivo(link, pathname) ? 'page' : undefined}
              onClick={() => setMenuAbertoEm(null)}
            >
              {link.label}
            </NavLink>
          ))}
        </nav>
        <div className="barra-navegacao__separador" />
        <Sidebar className="barra-navegacao__sidebar-mobile" onNavigate={() => setMenuAbertoEm(null)} />
        <nav className="barra-navegacao__mobile-links barra-navegacao__mobile-links--resumo" aria-label="Atalhos do menu clínico">
          {itensMenuClinico.slice(0, 4).map((item) => (
            <NavLink key={item.to} to={item.to} className="barra-navegacao__mobile-chip" onClick={() => setMenuAbertoEm(null)}>
              {item.label}
            </NavLink>
          ))}
        </nav>
      </aside>
    </>
  );
}
