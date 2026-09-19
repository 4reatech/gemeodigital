import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useSessaoSimulacao } from '../../contexts/SessaoSimulacaoContext';
import './SimulationNavbar.css';

export function SimulationNavbar() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const {
    pacienteId,
    encerrarSimulacao,
    confirmarSaidaSimulacao,
    tratamentosAplicados,
  } = useSessaoSimulacao();

  if (!pacienteId) return null;

  const rotaSimulacao = `/pacientes/${pacienteId}/simulacao`;
  const naTelaSimulacao = pathname === rotaSimulacao;

  function handleEncerrar() {
    if (!confirmarSaidaSimulacao()) return;
    encerrarSimulacao();
    if (pathname.endsWith('/simulacao')) navigate(`/pacientes/${pacienteId}`);
  }

  return (
    <header className="barra-simulacao" role="banner">
      <div className="barra-simulacao__identidade">
        <span className="barra-simulacao__rotulo">Simulação em andamento</span>
        <strong className="barra-simulacao__paciente">Gêmeo Digital do paciente</strong>
        <span className="barra-simulacao__meta">
          ID #{pacienteId} · {tratamentosAplicados.length} {tratamentosAplicados.length === 1 ? 'tratamento aplicado' : 'tratamentos aplicados'}
        </span>
      </div>

      <nav className="barra-simulacao__acoes" aria-label="Sessão de simulação">
        <NavLink
          to={rotaSimulacao}
          className={() => `barra-simulacao__link ${naTelaSimulacao ? 'esta-ativo' : ''}`.trim()}
          aria-current={naTelaSimulacao ? 'page' : undefined}
        >
          {naTelaSimulacao ? 'Aberta' : 'Retomar'}
        </NavLink>
        <button type="button" className="barra-simulacao__encerrar" onClick={handleEncerrar}>Encerrar</button>
      </nav>
    </header>
  );
}
