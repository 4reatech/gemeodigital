import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { listaPacientes } from '../data/paciente';
import type { Paciente } from '../data/paciente';
import '../css/dadospaciente.css';

const DadosPaciente: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const paciente: Paciente | null = listaPacientes.find((item) => item.id === id) || null;
  
  const [abaAtiva, setAbaAtiva] = useState<'dados' | 'historico' | 'sintomas' | 'upload'>('dados');
  const [isModalExamesOpen, setIsModalExamesOpen] = useState(false);

  useEffect(() => {
    const tituloAnterior = document.title;
    if (paciente) document.title = `${paciente.nome} | OncoNexo`;
    return () => { document.title = tituloAnterior; };
  }, [paciente]);

  if (!paciente) return <div className="loading">Carregando prontuário...</div>;

  return (
    <div className="dp-page">
      {/* --- MODAL DE GALERIA DE EXAMES (AJUSTADO) --- */}
      {isModalExamesOpen && (
        <div className="modal-overlay" onClick={() => setIsModalExamesOpen(false)}>
          <div className="modal-exames-container" onClick={(e) => e.stopPropagation()}>
            <button className="close-modal" onClick={() => setIsModalExamesOpen(false)}>✕</button>
            
            <header className="modal-exames-header">
              <h2>Exames de Imagem — {paciente.nome}</h2>
              <p>ID #{paciente.id} · Todos os arquivos de imagem do Onconexo</p>
            </header>

            <div className="modal-exames-body">
              <div className="exams-gallery-sidebar">
                <h3>GALERIA DE EXAMES</h3>
                <div className="gallery-list">
                  <div className="gallery-item active">
                    <div className="g-item-info">
                      <strong>TC Tórax</strong>
                      <span>01/04/2026 · Ciclo 18</span>
                    </div>
                  </div>
                  <div className="gallery-item">
                    <div className="g-item-info">
                      <strong>PET-CT</strong>
                      <span>10/02/2026 · Ciclo 15</span>
                    </div>
                  </div>
                  <div className="gallery-item">
                    <div className="g-item-info">
                      <strong>TC Tórax</strong>
                      <span>15/12/2024 · Ciclo 12</span>
                    </div>
                  </div>
                  <div className="gallery-item add-new-item">
                    <span>+ Enviar Novo</span>
                  </div>
                </div>
              </div>

              <div className="exam-preview-main">
                <div className="preview-screen">
                  <div className="preview-label">TC TÓRAX - 01/04/2026</div>
                </div>
                
                <div className="preview-details">
                  <div className="p-header">
                    <h4>TC de Tórax com Contraste</h4>
                    <span className="p-date">Ciclo 18 · ID #EX-992</span>
                  </div>
                  <p className="p-desc">Estabilidade das lesões em lobo superior direito. Ausência de novos linfonodos comprometidos ou derrame pleural.</p>
                  <div className="p-footer-btns">
                    <button className="btn-white">Download DICOM</button>
                    <button className="btn-red-main">Usar na Simulação</button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* --- NAVBAR --- */}
      <nav className="dash-header">
        <div className="logo" onClick={() => navigate('/dashboard')}>
          Onconexo
        </div>
        <div className="menu-links">
          <span onClick={() => navigate('/dashboard')}>Triagem de Risco</span>
          <span>Alertas</span>
          <span>Simulação</span>
          <span>Relatório</span>
          <span className="active-link">Perfil Paciente</span>
        </div>
        <div className="user-avatar">Dr. C</div>
      </nav>

      <main className="dp-content">
        {/* HEADER PERFIL */}
        <section className="dp-profile-card">
          <div className="dp-profile-left">
            <div className="dp-avatar">{paciente.nome.substring(0,2)}</div>
            <div className="dp-info">
              <h1>{paciente.nome}</h1>
              <p>ID #{paciente.id} · {paciente.diagnostico} · Estágio {paciente.estagio} · {paciente.idade} anos</p>
            </div>
          </div>
          <div className="dp-actions">
            <button className="btn-white" onClick={() => setIsModalExamesOpen(true)}>Ver Exames</button>
            <button className="btn-white">Simular</button>
            <button className="btn-white">Tomar Decisão</button>
          </div>
        </section>

        {/* ABAS */}
        <div className="dp-tabs-nav">
          <span className={`tab-item ${abaAtiva === 'dados' ? 'active' : ''}`} onClick={() => setAbaAtiva('dados')}>Dados e Exames</span>
          <span className={`tab-item ${abaAtiva === 'historico' ? 'active' : ''}`} onClick={() => setAbaAtiva('historico')}>Histórico</span>
          <span className={`tab-item ${abaAtiva === 'sintomas' ? 'active' : ''}`} onClick={() => setAbaAtiva('sintomas')}>Sintomas Diários</span>
          <span className={`tab-item ${abaAtiva === 'upload' ? 'active' : ''}`} onClick={() => setAbaAtiva('upload')}>Upload Exames</span>
        </div>

        <div className="tab-render">
          {/* ABA 1: DADOS E EXAMES */}
          {abaAtiva === 'dados' && (
            <div className="grid-2-col animate-fade">
              <div className="col-8">
                <div className="card">
                  <h3>INFORMAÇÕES CLÍNICAS</h3>
                  <div className="c-list">
                    <div className="c-row"><span>Nome Completo</span> <strong>{paciente.nomeCompleto}</strong></div>
                    <div className="c-row"><span>Protocolo</span> <strong>{paciente.protocolo}</strong></div>
                    <div className="c-row"><span>Score de Risco</span> <strong className="text-red">{paciente.score}</strong></div>
                  </div>
                </div>
                <div className="card">
                  <h3>MÉTRICAS ATUAIS</h3>
                  <div className="metrics-grid">
                    {Object.entries(paciente.metricas).map(([key, m]) => (
                      <div className="m-box" key={key}>
                        <span className="m-title">{key.toUpperCase()}</span>
                        <strong style={{color: m.cor}}>{m.valor}</strong>
                        <small>ref: {m.ref}</small>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
              <div className="col-4">
                <div className="card alert-box">
                  <h3>⚠️ ALERTAS</h3>
                  <p>{paciente.alerta}</p>
                </div>
                <div className="card">
                  <h3>EXAMES DE IMAGEM RECENTES</h3>
                  <div className="image-thumbs-grid">
                    <div className="img-thumb" onClick={() => setIsModalExamesOpen(true)}>
                      <strong>TC TÓRAX</strong>
                      <span>Ver Exame</span>
                    </div>
                    <div className="img-thumb" onClick={() => setIsModalExamesOpen(true)}>
                      <strong>PET-CT</strong>
                      <span>Ver Exame</span>
                    </div>
                    <div className="img-thumb add">+</div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ABA 2: HISTÓRICO */}
          {abaAtiva === 'historico' && (
            <div className="timeline-view animate-fade">
              <div className="t-line"></div>
              {paciente.historico.map((h, i) => (
                <div className="t-item" key={i}>
                  <div className={`t-dot ${h.status}`}></div>
                  <div className="t-card">
                    <strong>{h.titulo}</strong>
                    <span className="t-date">{h.data}</span>
                    <p>{h.descricao}</p>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* ABA 3: SINTOMAS */}
          {abaAtiva === 'sintomas' && (
            <div className="sintomas-ui animate-fade">
              <div className="s-selection">
                <h3>Sintomas de Hoje</h3>
                <div className="pills-area">
                  {['Fadiga', 'Enjoo', 'Febre', 'Tosse'].map(s => <button key={s} className="pill">{s}</button>)}
                  <button className="pill active">Diarréia</button>
                  <button className="pill">Edema</button>
                </div>
                <div className="s-add"><input placeholder="Outro..." /><button>+ Add</button></div>
              </div>
              <div className="s-details">
                <div className="card">
                  <h3>Intensidade</h3>
                  <input type="range" className="slider" />
                </div>
                <div className="card">
                  <textarea placeholder="Observações..."></textarea>
                  <button className="btn-red-save">Salvar Registro</button>
                </div>
              </div>
            </div>
          )}

          {/* ABA 4: UPLOAD (AJUSTADO) */}
          {abaAtiva === 'upload' && (
            <div className="upload-ui animate-fade">
              <div className="up-col">
                <div className="card">
                  <h3>Exame de Sangue</h3>
                  <div className="up-toggle"><button className="active">Manual</button><button>Foto</button></div>
                  <div className="up-form">
                    <div className="up-group"><label>NLR</label><input /></div>
                    <div className="up-group"><label>ALT</label><input /></div>
                    <div className="up-group"><label>AST</label><input /></div>
                    <div className="up-group"><label>Lipase</label><input /></div>
                  </div>
                  <button className="btn-red-save">Salvar Labs</button>
                </div>
              </div>
              <div className="up-col">
                <div className="card">
                  <h3>Exame de Imagem</h3>
                  <div className="up-image-list">
                    <div className="up-img-item"><strong>TC de Tórax / PET-CT</strong><span>DICOM, JPG, PNG</span></div>
                    <div className="up-img-item"><strong>Ressonância Magnética</strong><span>Avaliação de metástases</span></div>
                  </div>
                </div>
                <div className="card">
                  <h3>Laudo de Patologia</h3>
                  <div className="up-dropzone">
                    <span className="icon">🖼️</span>
                    <p>Enviar laudo anatomopatológico</p>
                  </div>
                  <button className="btn-red-save">Atualizar & Simular</button>
                </div>
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  );
};

export default DadosPaciente;

