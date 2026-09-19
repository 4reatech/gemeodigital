import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '../../components/Button/Button';
import { Card } from '../../components/Card/Card';
import { ClinicalSafetyNotice } from '../../components/ClinicalSafetyNotice/ClinicalSafetyNotice';
import { Input } from '../../components/Input/Input';
import { StatusBadge } from '../../components/StatusBadge/StatusBadge';
import { Table } from '../../components/Table/Table';
import { MainLayout } from '../../layouts/MainLayout/MainLayout';
import { listPatientDocuments, listPatients } from '../../utils/api';
import type { PacienteComSaude } from '../../utils/patientDisplay';
import { enriquecerPacienteComSaude, statusContaComoRisco } from '../../utils/patientDisplay';
import './Dashboard.css';

type UltimoExameResumo = {
  nome: string;
  data: string;
};

function prioridadeClinica(paciente: PacienteComSaude) {
  if (paciente.statusClinico === 'critico') return 0;
  if (paciente.statusClinico === 'risco-biologico') return 1;
  if (paciente.statusClinico === 'monitoramento' || paciente.statusClinico === 'atencao') return 2;
  return 3;
}

function proximaAcao(paciente: PacienteComSaude) {
  if (paciente.statusClinico === 'critico') return 'Revisar alerta e exame de origem';
  if (paciente.statusClinico === 'risco-biologico') return 'Confirmar tendência e validar biomarcadores';
  if (paciente.statusClinico === 'monitoramento' || paciente.statusClinico === 'atencao') return 'Acompanhar evolução e próximo exame';
  return 'Manter acompanhamento programado';
}

function motivoFila(paciente: PacienteComSaude) {
  if (paciente.resumo) return paciente.resumo;
  if (paciente.statusClinico === 'critico') return 'Paciente com sinal ativo de alta prioridade.';
  if (statusContaComoRisco(paciente.statusClinico)) return 'Paciente com risco biológico ou monitoramento ativo.';
  return 'Paciente sem sinal crítico na fila atual.';
}

export function Dashboard() {
  const navigate = useNavigate();
  const [busca, setBusca] = useState('');
  const [pacientes, setPacientes] = useState<PacienteComSaude[]>([]);
  const [ultimosExames, setUltimosExames] = useState<Record<string, UltimoExameResumo>>({});
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState('');

  useEffect(() => {
    let cancelado = false;

    listPatients()
      .then((dados) => Promise.all(dados.map(enriquecerPacienteComSaude)))
      .then((dados) => {
        if (!cancelado) setPacientes(dados);
        return Promise.all(dados.map((paciente) =>
          listPatientDocuments(paciente.id)
            .then((documentos) => {
              const latest = [...documentos].sort((a, b) =>
                new Date(b.processed_at || b.uploaded_at).getTime() - new Date(a.processed_at || a.uploaded_at).getTime(),
              )[0];
              return [paciente.id, latest ? {
                nome: latest.file_name,
                data: new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short' }).format(new Date(latest.processed_at || latest.uploaded_at)),
              } : {
                nome: 'Não disponível',
                data: 'Não disponível',
              }] as const;
            })
            .catch(() => [paciente.id, { nome: 'Não disponível', data: 'Não disponível' }] as const),
        ));
      })
      .then((entries) => {
        if (!cancelado && entries) setUltimosExames(Object.fromEntries(entries));
      })
      .catch((error) => {
        if (!cancelado) setErro(error instanceof Error ? error.message : 'Não foi possível carregar pacientes.');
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
    { label: 'Críticos', value: pacientes.filter((p) => p.statusClinico === 'critico').length, helper: 'Ação em até 72h', status: 'critico' },
    { label: 'Em risco', value: pacientes.filter((p) => statusContaComoRisco(p.statusClinico)).length, helper: 'Monitoramento ativo', status: 'atencao' },
    { label: 'Estáveis', value: pacientes.filter((p) => p.statusClinico === 'estavel').length, helper: 'Ciclo em andamento', status: 'estavel' },
    { label: 'Ativos', value: pacientes.length, helper: 'Na plataforma', status: 'informativo' },
  ];

  const filaClinica = [...pacientesFiltrados]
    .sort((a, b) => prioridadeClinica(a) - prioridadeClinica(b) || b.scoreClinico - a.scoreClinico)
    .slice(0, 8);

  return (
    <MainLayout withSidebar>
      <div className="pagina pagina-painel">
        <header className="pagina__cabecalho">
          <div>
            <p className="pagina__rotulo-superior">Triagem de risco</p>
            <h1 className="pagina__titulo">Pacientes em acompanhamento</h1>
            <p className="pagina__descricao">
              Fila clínica vinculada ao profissional logado, priorizada por alerta, risco biológico e atualização recente.
            </p>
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

        <Card
          title="Fila clínica de atenção"
          subtitle="Mostra quem precisa ser revisado primeiro, por qual motivo e qual é a próxima ação."
          actions={<Input label="Busca rápida" value={busca} onChange={(event) => setBusca(event.target.value)} placeholder="Nome, ID ou diagnóstico" />}
        >
          {carregando ? <p className="opaco">Carregando pacientes...</p> : null}
          {erro ? <p className="campo__erro">{erro}</p> : null}
          {!carregando && !erro && pacientesFiltrados.length === 0 ? <p className="opaco">Nenhum paciente vinculado a esta conta.</p> : null}

          {!carregando && !erro && filaClinica.length ? (
            <div className="fila-clinica" aria-label="Fila clínica priorizada">
              {filaClinica.map((paciente) => {
                const ultimoExame = ultimosExames[paciente.id] || { nome: 'Não disponível', data: 'Não disponível' };
                return (
                  <article key={paciente.id} className={`fila-clinica__item fila-clinica__item--${paciente.statusClinico}`}>
                    <div className="fila-clinica__paciente">
                      <span className={`celula-paciente__avatar celula-paciente__avatar--${paciente.statusClinico}`}>{paciente.nome.slice(0, 2)}</span>
                      <div>
                        <strong>{paciente.nome}</strong>
                        <small>{paciente.diagnostico} · Estágio {paciente.estagio}</small>
                      </div>
                    </div>
                    <div className="fila-clinica__motivo">
                      <span>Motivo</span>
                      <p>{motivoFila(paciente)}</p>
                    </div>
                    <div className="fila-clinica__exame">
                      <span>Último exame</span>
                      <p title={ultimoExame.nome}>{ultimoExame.nome}</p>
                      <small>{ultimoExame.data}</small>
                    </div>
                    <div className="fila-clinica__proxima-acao">
                      <span>Próxima ação</span>
                      <p>{proximaAcao(paciente)}</p>
                    </div>
                    <div className="fila-clinica__acao">
                      <StatusBadge status={paciente.statusClinico}>{paciente.rotuloClinico}</StatusBadge>
                      <Button variant="fantasma" onClick={() => navigate(`/pacientes/${paciente.id}`)}>Ver painel</Button>
                    </div>
                  </article>
                );
              })}
            </div>
          ) : null}
        </Card>

        <Card title="Lista de pacientes ativos">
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
              { key: 'estagio', header: 'Estágio', render: (paciente) => paciente.estagio },
              { key: 'score', header: 'Score', render: (paciente) => <strong>{paciente.scoreClinico}</strong> },
              { key: 'tumor', header: 'Tumor', render: (paciente) => paciente.tumorClinico },
              { key: 'ciclo', header: 'Linha', render: (paciente) => paciente.ultimoCiclo },
              { key: 'status', header: 'Status', render: (paciente) => <StatusBadge status={paciente.statusClinico}>{paciente.rotuloClinico}</StatusBadge> },
              { key: 'acao', header: 'Ação', render: (paciente) => <Button variant="fantasma" onClick={() => navigate(`/pacientes/${paciente.id}`)}>Ver painel</Button> },
            ]}
          />
        </Card>
      </div>
    </MainLayout>
  );
}
