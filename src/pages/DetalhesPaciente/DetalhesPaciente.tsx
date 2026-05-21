import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Button } from '../../components/Button/Button';
import { Card } from '../../components/Card/Card';
import { ClinicalReviewPanel } from '../../components/ClinicalReviewPanel/ClinicalReviewPanel';
import { ClinicalSafetyNotice } from '../../components/ClinicalSafetyNotice/ClinicalSafetyNotice';
import { FileUpload } from '../../components/FileUpload/FileUpload';
import { MetricCard } from '../../components/MetricCard/MetricCard';
import { Modal } from '../../components/Modal/Modal';
import { StatusBadge } from '../../components/StatusBadge/StatusBadge';
import { Tabs } from '../../components/Tabs/Tabs';
import { MainLayout } from '../../layouts/MainLayout/MainLayout';
import { useSessaoSimulacao } from '../../contexts/SessaoSimulacaoContext';
import { getPacienteById } from '../../data/mockPacientes';
import './DetalhesPaciente.css';

/* Abas de navegação dentro do perfil do paciente */
const abas = [
  { id: 'dados', label: 'Dados e Exames' },
  { id: 'historico', label: 'Histórico' },
  { id: 'sintomas', label: 'Sintomas diarios' },
  { id: 'upload', label: 'Upload exames' },
];

const sintomasDisponiveis = [
  'Fadiga',
  'Nausea',
  'Febre',
  'Tosse',
  'Diarreia',
  'Edema',
  'Perda de peso involuntaria',
  'Sudorese noturna',
  'Anorexia',
  'Dor abdominal',
  'Dor toracica',
  'Dor ossea',
  'Constipacao',
  'Melena',
  'Dispneia',
  'Confusao mental',
  'Tontura',
  'Mucosite',
  'Prurido',
  'Ictericia',
];

type RegistroSintoma = {
  id: string;
  nome: string;
  intensidade: number;
  data: string;
  observacao: string;
};

/* Página de detalhes completos de um paciente */
export function DetalhesPaciente() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { iniciarSimulacao } = useSessaoSimulacao();
  const paciente = getPacienteById(id);
  const [aba, setAba] = useState('dados');
  const [modalExame, setModalExame] = useState(false);
  const [sintomaSelecionado, setSintomaSelecionado] = useState<string | null>(null);
  const [painelIntensidadeAberto, setPainelIntensidadeAberto] = useState(false);
  const [registrosRecentes, setRegistrosRecentes] = useState<RegistroSintoma[]>(paciente?.sintomas ?? []);
  const [registroDestacadoId, setRegistroDestacadoId] = useState<string | null>(null);

  useEffect(() => {
    setRegistrosRecentes(paciente?.sintomas ?? []);
  }, [paciente]);

  if (!paciente) {
    return (
      <MainLayout withSidebar>
        <div className="tela-carregamento">Paciente não encontrado.</div>
      </MainLayout>
    );
  }

  const intensidadeOpcoes = useMemo(() => [1, 2, 3, 4, 5], []);

  function abrirPainelSintoma(nomeSintoma: string) {
    setSintomaSelecionado(nomeSintoma);
    setPainelIntensidadeAberto(true);
  }

  function registrarSintoma(intensidade: number) {
    if (!sintomaSelecionado) return;
    const agora = new Date();
    const horario = agora.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
    const novoRegistro: RegistroSintoma = {
      id: `${sintomaSelecionado}-${agora.getTime()}`,
      nome: sintomaSelecionado,
      intensidade,
      data: `Hoje ${horario}`,
      observacao: 'Registro rapido com escala CTCAE',
    };

    setRegistrosRecentes((estadoAtual) => [novoRegistro, ...estadoAtual].slice(0, 12));
    setRegistroDestacadoId(novoRegistro.id);
    setPainelIntensidadeAberto(false);
    setSintomaSelecionado(null);
    window.setTimeout(() => setRegistroDestacadoId(null), 1800);
  }

  return (
    <MainLayout withSidebar>
      <div className="pagina detalhe-paciente">
        {/* Herói do paciente — avatar, nome e ações rápidas */}
        <section className="heroi-paciente">
          <div className={`heroi-paciente__avatar heroi-paciente__avatar--${paciente.status}`}>{paciente.nome.slice(0, 2)}</div>
          <div className="heroi-paciente__informacoes">
            <div className="barra-ferramentas">
              <h1>{paciente.nome}</h1>
              <StatusBadge status={paciente.status} />
            </div>
            <p>
              ID #{paciente.id} — {paciente.diagnostico} — Estágio {paciente.estagio} — {paciente.idade} anos
            </p>
          </div>
          <div className="heroi-paciente__acoes">
            <Button variant="fantasma" onClick={() => setModalExame(true)}>Ver exames</Button>
            <Button
              onClick={() => {
                iniciarSimulacao(paciente.id);
                navigate(`/pacientes/${paciente.id}/simulacao`);
              }}
            >
              Simular
            </Button>
            <Button onClick={() => navigate(`/pacientes/${paciente.id}/tomada-decisao`)}>Tomar decisão</Button>
          </div>
        </section>

        <ClinicalSafetyNotice compact />

        <Tabs tabs={abas} active={aba} onChange={setAba} />

        {/* Aba: dados clínicos e exames */}
        {aba === 'dados' ? (
          <div className="grade-secoes">
            <Card className="coluna-7" title="Informacoes clinicas">
              <div className="lista-informacoes">
                <p><span>Nome completo</span><strong>{paciente.nomeCompleto}</strong></p>
                <p><span>Protocolo</span><strong>{paciente.protocolo}</strong></p>
                <p><span>PD-L1</span><strong>{paciente.pdL1}</strong></p>
                <p><span>ECOG</span><strong>{paciente.ecog}</strong></p>
                <p><span>Última consulta</span><strong>{paciente.ultimaConsulta}</strong></p>
              </div>
            </Card>
            <Card className="coluna-5" title="Alertas ativos do paciente">
              <div className="alerta-paciente">
                <strong>{paciente.resumo}</strong>
                <span>Atualizado pelo último ciclo registrado</span>
              </div>
            </Card>
            <div className="coluna-12">
              <ClinicalReviewPanel paciente={paciente} />
            </div>
            <Card className="coluna-7" title="Métricas atuais">
              <div className="grade-metricas">
                {paciente.metricas.map((metric) => <MetricCard key={metric.nome} metric={metric} />)}
              </div>
            </Card>
            <Card className="coluna-5" title="Exames recentes" actions={<Button variant="fantasma" onClick={() => setModalExame(true)}>Abrir galeria</Button>}>
              <div className="grade-exames">
                {paciente.documentos.map((documento) => (
                  <button key={documento.id} type="button" onClick={() => setModalExame(true)}>
                    <strong>{documento.nome}</strong>
                    <span>{documento.data} - {documento.formato}</span>
                  </button>
                ))}
              </div>
            </Card>
          </div>
        ) : null}

        {/* Aba: histórico clínico em linha do tempo */}
        {aba === 'historico' ? (
          <Card title="Linha do tempo clínica">
            <div className="linha-tempo">
              {paciente.historico.map((evento) => (
                <article key={evento.id} className="linha-tempo__item">
                  <span />
                  <div>
                    <strong>{evento.titulo}</strong>
                    <small>{evento.data}</small>
                    <p>{evento.descricao}</p>
                  </div>
                </article>
              ))}
            </div>
          </Card>
        ) : null}

        {/* Aba: registro de sintomas diários */}
        {aba === 'sintomas' ? (
          <div className="grade-secoes">
            <Card className="coluna-6" title="Sintomas de hoje">
              <div className="pilulas-sintoma">
                {sintomasDisponiveis.map((sintoma) => (
                  <button
                    key={sintoma}
                    type="button"
                    className={sintomaSelecionado === sintoma ? 'esta-selecionado' : ''}
                    aria-pressed={sintomaSelecionado === sintoma}
                    onClick={() => abrirPainelSintoma(sintoma)}
                  >
                    {sintoma}
                  </button>
                ))}
              </div>
            </Card>
            <Card className="coluna-6" title="Registros recentes">
              <div className="lista-informacoes">
                {registrosRecentes.map((sintoma) => (
                  <p key={sintoma.id} className={registroDestacadoId === sintoma.id ? 'registro-destacado' : ''}>
                    <span>{sintoma.data} - {sintoma.nome}</span>
                    <strong>Grau {sintoma.intensidade}</strong>
                  </p>
                ))}
              </div>
            </Card>
          </div>
        ) : null}

        {/* Aba: upload de exames e laboratório */}
        {aba === 'upload' ? (
          <div className="grade-secoes">
            <Card className="coluna-6" title="Exame de sangue">
              <div className="grade-formulario">
                {['NLR', 'ALT', 'AST', 'LDH', 'PCR', 'Hb'].map((campo) => <input key={campo} aria-label={campo} placeholder={campo} />)}
              </div>
              <div className="acoes-formulario"><Button>Salvar labs</Button></div>
            </Card>
            <Card className="coluna-6" title="Imagem ou laudo">
              <FileUpload title="Enviar DICOM, laudo ou exame complementar" />
            </Card>
          </div>
        ) : null}
      </div>

      {/* Modal de galeria de exames */}
      <Modal
        open={modalExame}
        onClose={() => setModalExame(false)}
        title={`Exames de imagem - ${paciente.nome}`}
        description={`ID #${paciente.id} - Galeria visual simulada`}
        footer={
          <>
            <Button variant="fantasma" onClick={() => setModalExame(false)}>
              Fechar
            </Button>
            <Button>Usar na simulação</Button>
          </>
        }
      >
        <div className="visualizador-exame">
          <div className="visualizador-exame__lista">
            {paciente.documentos.map((documento) => <button key={documento.id} type="button">{documento.nome}<span>{documento.data}</span></button>)}
          </div>
          <div className="visualizador-exame__previa">
            <strong>Cintilografia ossea</strong>
          </div>
        </div>
      </Modal>

      <aside className={`painel-intensidade ${painelIntensidadeAberto ? 'esta-aberto' : ''}`} aria-hidden={!painelIntensidadeAberto}>
        <div className="painel-intensidade__cabecalho">
          <strong>Qual a intensidade desse sintoma?</strong>
          <button type="button" onClick={() => setPainelIntensidadeAberto(false)} aria-label="Fechar painel de intensidade">
            Fechar
          </button>
        </div>
        <p>{sintomaSelecionado ?? 'Selecione um sintoma'}</p>
        <div className="painel-intensidade__grade">
          {intensidadeOpcoes.map((grau) => (
            <button
              key={grau}
              type="button"
              disabled={!sintomaSelecionado}
              onClick={() => registrarSintoma(grau)}
              aria-label={`Registrar intensidade grau ${grau}`}
            >
              CTCAE {grau}
            </button>
          ))}
        </div>
      </aside>
    </MainLayout>
  );
}
