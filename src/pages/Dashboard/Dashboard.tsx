import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '../../components/Button/Button';
import { Card } from '../../components/Card/Card';
import { ClinicalSafetyNotice } from '../../components/ClinicalSafetyNotice/ClinicalSafetyNotice';
import { Input } from '../../components/Input/Input';
import { StatusBadge } from '../../components/StatusBadge/StatusBadge';
import { Table } from '../../components/Table/Table';
import { MainLayout } from '../../layouts/MainLayout/MainLayout';
import { listPatients } from '../../utils/api';
import type { PacienteComSaude } from '../../utils/patientDisplay';
import { enriquecerPacienteComSaude, statusContaComoRisco } from '../../utils/patientDisplay';
import './Dashboard.css';

export function Dashboard() {
  const navigate = useNavigate();
  const [busca, setBusca] = useState('');
  const [pacientes, setPacientes] = useState<PacienteComSaude[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState('');

  useEffect(() => {
    let cancelado = false;
    setCarregando(true);
    setErro('');

    listPatients()
      .then((dados) => Promise.all(dados.map(enriquecerPacienteComSaude)))
      .then((dados) => {
        if (!cancelado) setPacientes(dados);
      })
      .catch((error) => {
        if (!cancelado) setErro(error instanceof Error ? error.message : 'Nao foi possivel carregar pacientes.');
      })
      .finally(() => {
        if (!cancelado) setCarregando(false);
      });

    return () => {
      cancelado = true;
    };
  }, []);

  const pacientesFiltrados = useMemo(() => {
    const termo = busca.toLowerCase();
    return pacientes.filter((paciente) =>
      [paciente.nome, paciente.nomeCompleto, paciente.id, paciente.diagnostico].some((campo) => campo.toLowerCase().includes(termo)),
    );
  }, [busca, pacientes]);

  const kpis = [
    { label: 'Criticos', value: pacientes.filter((p) => p.statusClinico === 'critico').length, helper: 'Acao em ate 72h', status: 'critico' },
    { label: 'Em risco', value: pacientes.filter((p) => statusContaComoRisco(p.statusClinico)).length, helper: 'Monitoramento ativo', status: 'atencao' },
    { label: 'Estaveis', value: pacientes.filter((p) => p.statusClinico === 'estavel').length, helper: 'Ciclo em andamento', status: 'estavel' },
    { label: 'Ativos', value: pacientes.length, helper: 'Na plataforma', status: 'informativo' },
  ];

  return (
    <MainLayout withSidebar>
      <div className="pagina pagina-painel">
        <header className="pagina__cabecalho">
          <div>
            <p className="pagina__rotulo-superior">Triagem de risco</p>
            <h1 className="pagina__titulo">Pacientes em acompanhamento</h1>
            <p className="pagina__descricao">Lista vinculada ao profissional logado e ao banco PostgreSQL.</p>
          </div>
          <div className="barra-ferramentas">
            <Button variant="fantasma" onClick={() => navigate('/pacientes')}>Ver pacientes</Button>
            <Button onClick={() => navigate('/pacientes/novo')}>Novo paciente</Button>
          </div>
        </header>

        <ClinicalSafetyNotice />

        <section className="kpis-dashboard">
          {kpis.map((kpi) => (
            <Card key={kpi.label} className={`indicador-kpi indicador-kpi--${kpi.status}`}>
              <span>{kpi.label}</span>
              <strong>{kpi.value}</strong>
              <small>{kpi.helper}</small>
            </Card>
          ))}
        </section>

        <Card title="Lista de pacientes ativos" actions={<Input label="Busca rapida" value={busca} onChange={(event) => setBusca(event.target.value)} placeholder="Nome, ID ou diagnostico" />}>
          {carregando ? <p className="opaco">Carregando pacientes...</p> : null}
          {erro ? <p className="campo__erro">{erro}</p> : null}
          {!carregando && !erro && pacientesFiltrados.length === 0 ? <p className="opaco">Nenhum paciente vinculado a esta conta.</p> : null}
          <Table<PacienteComSaude>
            data={pacientesFiltrados}
            getRowKey={(paciente) => paciente.id}
            columns={[
              {
                key: 'paciente',
                header: 'Paciente',
                render: (paciente) => (
                  <div className="celula-paciente">
                    <span className={`celula-paciente__avatar celula-paciente__avatar--${paciente.statusClinico}`}>{paciente.nome.slice(0, 2)}</span>
                    <div><strong>{paciente.nome}</strong><small>ID #{paciente.id} - {paciente.diagnostico}</small></div>
                  </div>
                ),
              },
              { key: 'estagio', header: 'Estagio', render: (paciente) => paciente.estagio },
              { key: 'score', header: 'Score', render: (paciente) => <strong>{paciente.scoreClinico}</strong> },
              { key: 'tumor', header: 'Tumor', render: (paciente) => paciente.tumorClinico },
              { key: 'ciclo', header: 'Linha', render: (paciente) => paciente.ultimoCiclo },
              { key: 'status', header: 'Status', render: (paciente) => <StatusBadge status={paciente.statusClinico}>{paciente.rotuloClinico}</StatusBadge> },
              { key: 'acao', header: 'Acao', render: (paciente) => <Button variant="fantasma" onClick={() => navigate(`/pacientes/${paciente.id}`)}>Ver painel</Button> },
            ]}
          />
        </Card>
      </div>
    </MainLayout>
  );
}
