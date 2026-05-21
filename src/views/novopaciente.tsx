import React from 'react';
import { useNavigate } from 'react-router-dom';
/* Mantenha a consistência: Sobe para src, entra em components/css */
import '../css/novopaciente.css';

const NovoPaciente: React.FC = () => {
  const navigate = useNavigate();

  return (
    <div className="admin-container">
      {/* HEADER PADRONIZADO */}
      <nav className="dash-header">
        <div className="logo" onClick={() => navigate('/dashboard')} style={{cursor: 'pointer'}}>
          Gêmeo <span className="vermelho">Digital</span>
        </div>
        <div className="menu-links">
          <span onClick={() => navigate('/dashboard')}>Triagem de Risco</span>
          <span>Alertas</span>
          <span>Simulação</span>
          <span>Relatório</span>
          <span>Perfil Paciente</span>
        </div>
        <div className="user-avatar">Dr. C</div>
      </nav>

      <main className="form-main">
        <div className="form-grid-layout">
          
          {/* COLUNA ESQUERDA: FORMULÁRIO */}
          <section className="form-section-data">
            <h2 className="title-with-bar">Entrada de Dados do Paciente</h2>
            <div className="card-form">
              <form>
                <div className="input-group">
                  <label>Nome Completo</label>
                  <input type="text" placeholder="Victor Lima" />
                </div>
                
                <div className="input-group">
                  <label>E-mail</label>
                  <input type="email" placeholder="vl@paciente.com" />
                </div>

                <div className="input-group">
                  <label>CPF</label>
                  <input type="text" placeholder="111.222.333-00" />
                </div>

                <div className="input-group">
                  <label>Diagnóstico Principal</label>
                  <input type="text" placeholder="CPNPC - Carcinoma Pulmonar Não - Pequenas Células" />
                </div>

                <div className="input-group">
                  <label>Protocolo de tratamento</label>
                  <input type="text" />
                </div>

                <div className="form-row-compact">
                  <div className="input-group">
                    <label>Idade</label>
                    <input type="number" />
                  </div>
                  <div className="input-group">
                    <label>Data</label>
                    <input type="date" />
                  </div>
                </div>
              </form>
            </div>
          </section>

          {/* COLUNA DIREITA: DOCUMENTOS */}
          <section className="form-section-docs">
            <h2 className="title-with-bar">Anexar Documentos</h2>
            <div className="card-upload">
              <div className="dropzone">
                <div className="upload-icon">
                  {/* Ícone representativo de imagem/upload */}
                  <svg width="60" height="60" viewBox="0 0 24 24" fill="none" stroke="#666" strokeWidth="1" strokeLinecap="round" strokeLinejoin="round">
                    <rect x="3" y="3" width="18" height="18" rx="2" ry="2"/>
                    <circle cx="8.5" cy="8.5" r="1.5"/>
                    <polyline points="21 15 16 10 5 21"/>
                  </svg>
                </div>
                <p>Arraste uma imagem para cá ou faça upload de um arquivo</p>
              </div>

              <div className="file-list">
                <div className="file-item">Img 1</div>
                <div className="file-item">Img 2</div>
              </div>
            </div>
          </section>
        </div>

        {/* BOTÃO DE AÇÃO GLOBAL */}
        <div className="form-footer">
          <button className="btn-save-main" onClick={() => navigate('/dashboard')}>
            Salvar Informação
          </button>
        </div>
      </main>
    </div>
  );
};

export default NovoPaciente;