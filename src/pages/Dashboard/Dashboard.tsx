import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '../../components/Button/Button';
import { Card } from '../../components/Card/Card';
import { ClinicalSafetyNotice } from '../../components/ClinicalSafetyNotice/ClinicalSafetyNotice';
import { Input, Select } from '../../components/Input/Input';
import { Modal } from '../../components/Modal/Modal';
import { StatusBadge } from '../../components/StatusBadge/StatusBadge';
import { Table } from '../../components/Table/Table';
import { MainLayout } from '../../layouts/MainLayout/MainLayout';
import { mockPacientes } from '../../data/mockPacientes';
import type { Paciente } from '../../types/paciente';
import { getClinicalReview } from '../../utils/clinicalDecisionSupport';
import './Dashboard.css';

/* Página principal de triagem de risco dos pacientes */
export function Dashboard() {
  const navigate = useNavigate();
  const [busca, setBusca] = useState('');
  const [modalBusca, setModalBusca] = useState(false);
  const [modalFiltro, setModalFiltro] = useState(false);

  /* Filtra pacientes conforme o texto da busca */
  const pacientesFiltrados = useMemo(() => {
    const termo = busca.toLowerCase();
    return mockPacientes.filter((paciente) =>
      [paciente.nome, paciente.nomeCompleto, paciente.id, paciente.diagnostico].some((campo) => campo.toLowerCase().includes(termo)),
    );
  }, [busca]);

  /* Indicadores de triagem — KPIs do painel */
  const kpis = [
    { label: 'Críticos', value: mockPacientes.filter((p) => p.status === 'critico').length, helper: 'Ação em até 72h', status: 'critico' },
    { label: 'Em risco', value: mockPacientes.filter((p) => p.status === 'atencao').length, helper: 'Monitoramento ativo', status: 'atencao' },
    { label: 'Estáveis', value: mockPacientes.filter((p) => p.status === 'estavel').length, helper: 'Ciclo em andamento', status: 'estavel' },
    { label: 'Ativos', value: mockPacientes.length, helper: 'Na plataforma', status: 'informativo' },
  ];

  /* Alertas simulados com pendências e flags críticas */
  const pacientesComPendencia = mockPacientes.filter((paciente) => getClinicalReview(paciente).missingData.length > 0);
  const flagsCriticas = mockPacientes.flatMap((paciente) => getClinicalReview(paciente).safetyFlags.filter((flag) => flag.status === 'critico'));

  return (
    <MainLayout withSidebar>
      <div className="pagina pagina-painel">
        {/* Cabeçalho da página com título e ações */}
        <header className="pagina__cabecalho">
          <div>
            <p className="pagina__rotulo-superior">Triagem de risco</p>
            <h1 className="pagina__titulo">Pacientes em acompanhamento</h1>
            <p className="pagina__descricao">Priorização baseada em biomarcadores, sintomas e tendência simulada do gêmeo digital.</p>
          </div>
          <div className="barra-ferramentas">
            <Button variant="secundario" onClick={() => setModalFiltro(true)}>Filtrar</Button>
            <Button variant="fantasma" onClick={() => setModalBusca(true)}>Buscar paciente</Button>
            <Button onClick={() => navigate('/pacientes/novo')}>Novo paciente</Button>
          </div>
        </header>

        {/* Aviso de segurança clínica */}
        <ClinicalSafetyNotice />

        {/* Grade de KPIs de triagem */}
        <section className="kpis-dashboard">
          {kpis.map((kpi) => (
            <Card key={kpi.label} className={`indicador-kpi indicador-kpi--${kpi.status}`}>
              <span>{kpi.label}</span>
              <strong>{kpi.value}</strong>
              <small>{kpi.helper}</small>
            </Card>
          ))}
        </section>

        {/* Seção de revisão clínica do painel */}
        <section className="revisao-painel">
          <Card title="Revisão clínica do painel" subtitle="Pontos que um profissional deveria validar antes de confiar na simulação.">
            <div className="revisao-painel__grade">
              <div>
                <strong>{flagsCriticas.length}</strong>
                <span>Alertas críticos simulados</span>
                <p>Pacientes com score alto ou biomarcadores fora da zona segura.</p>
              </div>
              <div>
                <strong>{pacientesComPendencia.length}</strong>
                <span>Casos com dados pendentes</span>
                <p>Perfil molecular, LDH, função renal ou imagem recente podem precisar de confirmação.</p>
              </div>
              <div>
                <strong>iRECIST</strong>
                <span>Antes de interromper terapia</span>
                <p>Progressão radiológica duvidosa deve ser interpretada junto de clínica e biomarcadores.</p>
              </div>
            </div>
          </Card>
        </section>

        {/* Tabela de pacientes ativos com busca rápida */}
        <Card title="Lista de pacientes ativos" actions={<Input label="Busca rápida" value={busca} onChange={(event) => setBusca(event.target.value)} placeholder="Nome, CPF ou ID" />}>
          <Table<Paciente>
            data={pacientesFiltrados}
            getRowKey={(paciente) => paciente.id}
            columns={[
              {
                key: 'paciente',
                header: 'Paciente',
                render: (paciente) => (
                  <div className="celula-paciente">
                    <span className={`celula-paciente__avatar celula-paciente__avatar--${paciente.status}`}>{paciente.nome.slice(0, 2)}</span>
                    <div><strong>{paciente.nome}</strong><small>ID #{paciente.id} - {paciente.diagnostico}</small></div>
                  </div>
                ),
              },
              { key: 'estagio', header: 'Estágio', render: (paciente) => paciente.estagio },
              { key: 'score', header: 'Score', render: (paciente) => <strong>{paciente.scoreRisco}</strong> },
              { key: 'tumor', header: 'Tumor', render: (paciente) => paciente.tumor },
              { key: 'ciclo', header: 'Último ciclo', render: (paciente) => paciente.ultimoCiclo },
              { key: 'status', header: 'Status', render: (paciente) => <StatusBadge status={paciente.status} /> },
              { key: 'acao', header: 'Ação', render: (paciente) => <Button variant="fantasma" onClick={() => navigate(`/pacientes/${paciente.id}`)}>Ver painel</Button> },
            ]}
          />
        </Card>
      </div>

      {/* Modal de busca de paciente */}
      <Modal
        open={modalBusca}
        title="Buscar paciente"
        description="Localize prontuários pelo nome, CPF, ID ou diagnóstico."
        onClose={() => setModalBusca(false)}
        footer={<Button onClick={() => setModalBusca(false)}>Aplicar busca</Button>}
      >
        <div className="grade-formulario">
          <Input label="Dados do paciente" value={busca} onChange={(event) => setBusca(event.target.value)} placeholder="Nome, CPF ou ID" />
          <Input label="ID do Gêmeo Digital" placeholder="Ex: 2041" />
        </div>
      </Modal>

      {/* Modal de filtro de pacientes */}
      <Modal
        open={modalFiltro}
        title="Filtrar paciente"
        description="Refine a visualização da triagem hospitalar."
        onClose={() => setModalFiltro(false)}
        footer={<><Button variant="fantasma" onClick={() => setModalFiltro(false)}>Cancelar</Button><Button onClick={() => setModalFiltro(false)}>Aplicar filtro</Button></>}
      >
        <div className="grade-formulario">
          <Select label="Status de risco" defaultValue=""><option value="">Todos</option><option>Crítico</option><option>Atenção</option><option>Estável</option></Select>
          <Select label="Diagnóstico" defaultValue=""><option value="">Todos</option><option>CPNPC</option><option>Melanoma</option><option>Carcinoma renal</option></Select>
          <Input label="Período inicial" type="date" />
          <Input label="Período final" type="date" />
        </div>
      </Modal>
    </MainLayout>
  );
}
