import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
// IMPORTANTE: Consumindo a fonte única de dados
import { listaPacientes } from '../data/paciente'; 
import '../css/dashboard.css';

const Dashboard: React.FC = () => {
  const navigate = useNavigate();

  // ESTADOS: Controle independente para os Modais
  const [isSearchOpen, setIsSearchOpen] = useState<boolean>(false);
  const [isFilterOpen, setIsFilterOpen] = useState<boolean>(false);

  return (
    <div className="dash-container">
      
      {/* -----------------------------------------------------------
          MODAL DE FILTRAR (Refinado)
          ----------------------------------------------------------- */}
      {isFilterOpen && (
        <div className="modal-overlay" onClick={() => setIsFilterOpen(false)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <button className="close-x" onClick={() => setIsFilterOpen(false)}>✕</button>
            <h2>Filtrar Paciente</h2>
            <p className="modal-description">Refine a visualização da triagem hospitalar</p>

            <form className="modal-form">
              <div className="form-row">
                <div className="input-field">
                  <label>Status do Paciente</label>
                  <select defaultValue="">
                    <option value="" disabled>Selecione</option>
                    <option value="Critico">Crítico</option>
                    <option value="Monitorar">Monitorar</option>
                    <option value="Estavel">Estável</option>
                  </select>
                </div>
                <div className="input-field">
                  <label>Estágio</label>
                  <select defaultValue="">
                    <option value="" disabled>Selecione</option>
                    <option value="I">I</option>
                    <option value="II">II</option>
                    <option value="III">III</option>
                    <option value="IV">IV</option>
                  </select>
                </div>
              </div>

              <div className="form-row">
                <div className="input-field">
                  <label>Data de Admissão</label>
                  <input type="date" />
                </div>
                <div className="input-field">
                  <label>Diagnóstico Principal</label>
                  <select defaultValue="">
                    <option value="" disabled>Selecione</option>
                    <option value="CPNPC">CPNPC</option>
                    <option value="Melanoma">Melanoma</option>
                  </select>
                </div>
              </div>

              <button type="button" className="btn-confirm" onClick={() => setIsFilterOpen(false)}>
                Aplicar Filtros
              </button>
            </form>
          </div>
        </div>
      )}

      {/* -----------------------------------------------------------
          MODAL DE BUSCAR
          ----------------------------------------------------------- */}
      {isSearchOpen && (
        <div className="modal-overlay" onClick={() => setIsSearchOpen(false)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <button className="close-x" onClick={() => setIsSearchOpen(false)}>✕</button>
            <h2>Buscar Paciente</h2>
            <p className="modal-description">Localize o prontuário no sistema</p>
            <form className="modal-form">
              <div className="input-field">
                <label>Dados do Paciente</label>
                <input type="text" placeholder="Nome, CPF ou Prontuário" />
              </div>
              <div className="input-field">
                <label>ID do Gêmeo Digital</label>
                <input type="text" placeholder="Ex: #2041" />
              </div>
              <button type="button" className="btn-confirm" onClick={() => setIsSearchOpen(false)}>
                Realizar Busca
              </button>
            </form>
          </div>
        </div>
      )}

      {/* NAVBAR */}
      <nav className="dash-nav">
        <div className="dash-logo">Gêmeo <span className="red">Digital</span></div>
        <ul className="nav-menu">
          <li className="active">Triagem de Risco</li>
          <li>Alertas</li>
          <li>Simulação</li>
          <li>Relatório</li>
          <li>Perfil Paciente</li>
        </ul>
        <div className="user-profile">Dr. C</div>
      </nav>

      {/* CONTEÚDO PRINCIPAL */}
      <main className="dash-content">
        <header className="page-header">
          <h1>Triagem de Risco — <span>Pacientes</span></h1>
          <div className="header-buttons">
            <button className="btn btn-dark" onClick={() => setIsFilterOpen(true)}>Filtrar</button>
            <button className="btn btn-medium" onClick={() => setIsSearchOpen(true)}>Buscar Paciente</button>
            <button className="btn btn-red" onClick={() => navigate('/novopaciente')}>Novo Paciente</button>
          </div>
        </header>

        {/* CARDS DE INDICADORES (KPIs) */}
        <section className="kpi-grid">
          <div className="kpi-card border-critico">
            <label>Críticos</label>
            <div className="value text-critico">2</div>
            <small>Ação {"<"} 72h necessária</small>
          </div>
          <div className="kpi-card border-risco">
            <label>Em Risco</label>
            <div className="value text-risco">5</div>
            <small>Monitoramento ativo</small>
          </div>
          <div className="kpi-card border-estavel">
            <label>Estáveis</label>
            <div className="value text-estavel">18</div>
            <small>Ciclo em andamento</small>
          </div>
          <div className="kpi-card border-ativo">
            <label>Ativos</label>
            <div className="value text-ativo">25</div>
            <small>Ativos na plataforma</small>
          </div>
        </section>

        {/* TABELA DE PACIENTES */}
        <section className="patients-section">
          <h2>Lista de Pacientes Ativos</h2>
          <div className="table-container">
            <table className="patients-table">
              <thead>
                <tr>
                  <th>Paciente</th>
                  <th>Estágio</th>
                  <th>Score</th>
                  <th>Tumor</th>
                  <th>Diagnóstico</th>
                  <th>Último Ciclo</th>
                  <th>Status</th>
                  <th>Ação</th>
                </tr>
              </thead>
              <tbody>

{listaPacientes.map((p) => (
  <tr key={p.id}>
    <td>
      <div className="p-info">
        <div className={`p-avatar bg-${p.status}`}>{p.nome.substring(0,2)}</div>
        <div>
          <p className="p-name">{p.nome}</p>
          {/* Mudamos p.condicao para p.diagnostico */}
          <p className="p-id">ID #{p.id} · {p.diagnostico}</p>
        </div>
      </div>
    </td>
    <td className={`font-bold status-${p.status}`}>{p.estagio}</td>
    <td className={`font-bold status-${p.status}`}>{p.score}</td>
    <td className={`status-${p.status}`}>{p.tumor}</td>
    <td>{p.diagnostico}</td>
    <td>{p.ultimoCiclo.split(' — ')[0]}</td> {/* Pega só a parte do Ciclo */}
    <td><span className={`pill pill-${p.status}`}>{p.status}</span></td>
    <td>
      <button 
        className="btn-view" 
        onClick={() => navigate(`/dadospaciente/${p.id}`)}
      >
        Ver Painel
      </button>
    </td>
  </tr>
))}
              </tbody>
            </table>
          </div>
        </section>
      </main>
    </div>
  );
};

export default Dashboard;