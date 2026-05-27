import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useSessaoSimulacao } from '../../contexts/SessaoSimulacaoContext';
import './SimulationNavbar.css';

export function SimulationNavbar() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const { pacienteId, encerrarSimulacao, tratamentosAplicados } = useSessaoSimulacao();

  if (!pacienteId) return null;

  const rotaSimulacao = `/pacientes/${pacienteId}/simulacao`;
  const naTelaSimulacao = pathname === rotaSimulacao;

  function handleEncerrar() {
    encerrarSimulacao();
    if (pathname.endsWith('/simulacao')) navigate(`/pacientes/${pacienteId}`);
  }

  return (
    <header className="barra-simulacao" role="banner">
      <div className="barra-simulacao__identidade">
        <p className="barra-simulacao__rotulo">Ensaio in silico em andamento</p>
        <strong className="barra-simulacao__paciente">Paciente em simulacao</strong>
        <span className="barra-simulacao__meta">
          ID #{pacienteId} - {tratamentosAplicados.length} {tratamentosAplicados.length === 1 ? 'tratamento aplicado' : 'tratamentos aplicados'}
        </span>
      </div>

      <nav className="barra-simulacao__acoes" aria-label="Sessao de simulacao">
        <NavLink to={rotaSimulacao} className={() => `barra-simulacao__link ${naTelaSimulacao ? 'esta-ativo' : ''}`.trim()} aria-current={naTelaSimulacao ? 'page' : undefined}>
          {naTelaSimulacao ? 'Na simulacao' : 'Retomar simulacao'}
        </NavLink>
        <button type="button" className="barra-simulacao__encerrar" onClick={handleEncerrar}>Encerrar simulacao</button>
      </nav>
    </header>
  );
}
