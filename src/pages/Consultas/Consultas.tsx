import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '../../components/Button/Button';
import { Card } from '../../components/Card/Card';
import { Input, Select, Textarea } from '../../components/Input/Input';
import { Modal } from '../../components/Modal/Modal';
import { StatusBadge } from '../../components/StatusBadge/StatusBadge';
import { Table } from '../../components/Table/Table';
import { MainLayout } from '../../layouts/MainLayout/MainLayout';
import type { Consulta } from '../../types/consulta';
import type { StatusPaciente } from '../../types/paciente';
import { createAppointment, listAlerts, listAllExams, listAppointments, listPatients, type AlertaApi, type ConsultaApi, type ExameApi } from '../../utils/api';
import type { PacienteComSaude } from '../../utils/patientDisplay';
import { enriquecerPacienteComSaude, statusContaComoRisco } from '../../utils/patientDisplay';
import { getUsuarioSessao } from '../../utils/session';
import '../Dashboard/Dashboard.css';
import './Consultas.css';

type FormularioConsulta = {
  pacienteId: string;
  profissional: string;
  especialidade: string;
  data: string;
  horario: string;
  observacoes: string;
};

const formularioVazio: FormularioConsulta = {
  pacienteId: '',
  profissional: '',
  especialidade: '',
  data: '',
  horario: '',
  observacoes: '',
};

type PrioridadeClinica = 'Baixa' | 'Moderada' | 'Alta' | 'Critica';

type CasoClinico = {
  id: string;
  pacienteId: string;
  paciente: string;
  diagnostico: string;
  proximaConsulta: string;
  diasAteConsulta: number | null;
  prioridade: PrioridadeClinica;
  prioridadeStatus: 'critico' | 'atencao' | 'monitoramento' | 'estavel';
  motivo: string;
  ultimoAlerta: string;
  examesPendentes: string;
  acaoSugerida: string;
  statusClinico: StatusPaciente | 'monitoramento' | 'risco-biologico' | 'sem-dados';
  rotuloClinico: string;
  score: number;
};

const prioridadePeso: Record<PrioridadeClinica, number> = {
  Critica: 4,
  Alta: 3,
  Moderada: 2,
  Baixa: 1,
};

const prioridadeStatus: Record<PrioridadeClinica, CasoClinico['prioridadeStatus']> = {
  Critica: 'critico',
  Alta: 'atencao',
  Moderada: 'monitoramento',
  Baixa: 'estavel',
};

const motivosPorStatus: Record<string, string> = {
  critico: 'Possível toxicidade imunomediada ou confluência de risco biológico',
  'risco-biologico': 'Biomarcadores divergentes com necessidade de revisão',
  monitoramento: 'NLR em aumento ou alteração isolada a acompanhar',
  atencao: 'Sintomas recentes relatados ou sinal clínico em acompanhamento',
  estavel: 'Exame de imagem pendente para revisão programada',
  'sem-dados': 'Dados clínicos insuficientes para estratificação completa',
};

const acoesPorPrioridade: Record<PrioridadeClinica, string> = {
  Critica: 'Avaliar toxicidade e revisar exames antes da consulta',
  Alta: 'Revisar exames e considerar antecipar avaliação',
  Moderada: 'Confirmar sintomas e revisar curva de risco',
  Baixa: 'Manter acompanhamento e revisar após exame',
};

function inicioDoDia(data: Date) {
  return new Date(data.getFullYear(), data.getMonth(), data.getDate());
}

function dataIsoLocal(data: Date) {
  return `${data.getFullYear()}-${String(data.getMonth() + 1).padStart(2, '0')}-${String(data.getDate()).padStart(2, '0')}`;
}

function horaLocal(data: Date) {
  return `${String(data.getHours()).padStart(2, '0')}:${String(data.getMinutes()).padStart(2, '0')}`;
}

function parseDataConsulta(consulta: Consulta) {
  const horario = consulta.horario || '00:00';
  const [hora = '0', minuto = '0'] = horario.split(':');
  const iso = consulta.data.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (iso) return new Date(Number(iso[1]), Number(iso[2]) - 1, Number(iso[3]), Number(hora), Number(minuto));

  const br = consulta.data.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{2,4})$/);
  if (br) {
    const ano = br[3].length === 2 ? Number(`20${br[3]}`) : Number(br[3]);
    return new Date(ano, Number(br[2]) - 1, Number(br[1]), Number(hora), Number(minuto));
  }

  const data = new Date(`${consulta.data}T${horario}`);
  return Number.isNaN(data.getTime()) ? null : data;
}

function diasEntreHoje(data: Date | null) {
  if (!data) return null;
  const hoje = inicioDoDia(new Date());
  const alvo = inicioDoDia(data);
  return Math.round((alvo.getTime() - hoje.getTime()) / (24 * 60 * 60 * 1000));
}

function formatarProximaConsulta(consulta?: Consulta) {
  if (!consulta) return 'Sem consulta marcada';
  const data = parseDataConsulta(consulta);
  const dias = diasEntreHoje(data);
  if (dias === 0) return `Hoje, ${consulta.horario}`;
  if (dias === 1) return `Amanhã, ${consulta.horario}`;
  if (dias !== null && dias > 1 && dias <= 30) return `Em ${dias} dias`;
  return `${consulta.data} ${consulta.horario}`;
}

function formatarHorarioConsulta(consulta: Consulta) {
  const data = parseDataConsulta(consulta);
  const dias = diasEntreHoje(data);
  if (dias === 0) return `Hoje ${consulta.horario}`;
  if (dias === 1) return `Amanhã ${consulta.horario}`;
  return `${consulta.data} ${consulta.horario}`;
}

function nivelPrioridadePorStatus(status: CasoClinico['statusClinico']): PrioridadeClinica {
  if (status === 'critico') return 'Critica';
  if (status === 'risco-biologico') return 'Alta';
  if (status === 'monitoramento' || status === 'atencao' || status === 'sem-dados') return 'Moderada';
  return 'Baixa';
}

function elevarPrioridade(atual: PrioridadeClinica, candidata: PrioridadeClinica) {
  return prioridadePeso[candidata] > prioridadePeso[atual] ? candidata : atual;
}

function rotuloPrioridade(prioridade: PrioridadeClinica) {
  return prioridade === 'Critica' ? 'Crítica' : prioridade;
}

function tituloAlerta(alerta?: AlertaApi) {
  if (!alerta) return 'Nenhum alerta crítico';
  if (alerta.clinical_context) return alerta.clinical_context;
  if (alerta.trigger_type === 'document_level_3') return 'Laudo com nível 3';
  if (alerta.trigger_type === 'document_confluence') return 'Confluencia de risco em documento recente';
  return alerta.trigger_type || `Alerta nível ${alerta.level}`;
}

function motivoClinico(paciente: PacienteComSaude, alerta?: AlertaApi, examesPendentes = '') {
  const alertaTexto = `${alerta?.trigger_type || ''} ${alerta?.clinical_context || ''}`.toLowerCase();
  if (alertaTexto.includes('toxic') || alertaTexto.includes('tgo') || alertaTexto.includes('tgp') || alertaTexto.includes('bilirrubina')) {
    return 'Enzimas hepáticas em elevação após imunoterapia';
  }
  if (alertaTexto.includes('nlr') || paciente.resumo.toLowerCase().includes('nlr')) return 'NLR em aumento e sintomas recentes a confirmar';
  if (alertaTexto.includes('imagem') || alertaTexto.includes('recist')) return 'Possível pseudoprogressão a confirmar';
  if (examesPendentes.toLowerCase().includes('tomografia')) return 'Exame de imagem pendente';
  if (alerta && alerta.level >= 3) return 'Possível toxicidade imunomediada';
  return motivosPorStatus[paciente.statusClinico] || paciente.resumo || 'Necessita confirmação clínica';
}

function consultaApiParaTela(consulta: ConsultaApi): Consulta {
  const data = new Date(consulta.scheduled_at);
  return {
    id: consulta.id,
    pacienteId: consulta.patient_id,
    paciente: consulta.patient_name,
    profissional: consulta.professional,
    especialidade: consulta.specialty,
    data: Number.isNaN(data.getTime()) ? consulta.scheduled_at.slice(0, 10) : dataIsoLocal(data),
    horario: Number.isNaN(data.getTime()) ? '00:00' : horaLocal(data),
    status: consulta.status,
  };
}

export function Consultas() {
  const navigate = useNavigate();
  const usuario = getUsuarioSessao();
  const [consultas, setConsultas] = useState<Consulta[]>([]);
  const [pacientes, setPacientes] = useState<PacienteComSaude[]>([]);
  const [alertas, setAlertas] = useState<AlertaApi[]>([]);
  const [exames, setExames] = useState<ExameApi[]>([]);
  const [modalAberto, setModalAberto] = useState(false);
  const [formulario, setFormulario] = useState<FormularioConsulta>(() => ({
    ...formularioVazio,
    profissional: usuario?.name || '',
    especialidade: usuario?.specialty || 'Oncologia Clínica',
  }));
  const [feedback, setFeedback] = useState<string | null>(null);
  const [erroModal, setErroModal] = useState<string | null>(null);
  const [erro, setErro] = useState('');
  const [carregando, setCarregando] = useState(true);

  useEffect(() => {
    let cancelado = false;

    Promise.all([
      listPatients().then((rows) => Promise.all(rows.map(enriquecerPacienteComSaude))),
      listAlerts().catch(() => [] as AlertaApi[]),
      listAllExams().catch(() => [] as ExameApi[]),
      listAppointments().catch(() => [] as ConsultaApi[]),
    ])
      .then(([rows, alerts, exams, appointments]) => {
        if (cancelado) return;
        setPacientes(rows);
        setAlertas(alerts);
        setExames(exams);
        setConsultas(appointments.map(consultaApiParaTela));
        setFormulario((f) => ({ ...f, pacienteId: f.pacienteId || rows[0]?.id || '' }));
      })
      .catch((error) => {
        if (!cancelado) setErro(error instanceof Error ? error.message : 'Não foi possível carregar o acompanhamento clínico.');
      })
      .finally(() => {
        if (!cancelado) setCarregando(false);
      });

    return () => {
      cancelado = true;
    };
  }, []);

  const consultasVisiveis = useMemo(() => {
    return [...consultas].sort((a, b) => {
      const dataA = parseDataConsulta(a)?.getTime() ?? 0;
      const dataB = parseDataConsulta(b)?.getTime() ?? 0;
      return dataA - dataB;
    });
  }, [consultas]);

  const consultasFuturas = useMemo(
    () => consultasVisiveis.filter((consulta) => consulta.status === 'agendada' && (diasEntreHoje(parseDataConsulta(consulta)) ?? 0) >= 0),
    [consultasVisiveis],
  );

  const consultaPorPaciente = useMemo(() => {
    const mapa = new Map<string, Consulta>();
    consultasFuturas.forEach((consulta) => {
      if (!mapa.has(consulta.pacienteId)) mapa.set(consulta.pacienteId, consulta);
    });
    return mapa;
  }, [consultasFuturas]);

  const alertasPorPaciente = useMemo(() => {
    const mapa = new Map<string, AlertaApi[]>();
    alertas
      .filter((alerta) => !alerta.is_resolved)
      .sort((a, b) => b.level - a.level || new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
      .forEach((alerta) => {
        const atuais = mapa.get(alerta.patient_id) || [];
        atuais.push(alerta);
        mapa.set(alerta.patient_id, atuais);
      });
    return mapa;
  }, [alertas]);

  const examesPendentesPorPaciente = useMemo(() => {
    const mapa = new Map<string, ExameApi[]>();
    exames
      .filter((exame) => !exame.is_processed)
      .forEach((exame) => {
        const atuais = mapa.get(exame.patient_id) || [];
        atuais.push(exame);
        mapa.set(exame.patient_id, atuais);
      });
    return mapa;
  }, [exames]);

  const casosClinicos = useMemo<CasoClinico[]>(() => {
    return pacientes
      .map((paciente) => {
        const consulta = consultaPorPaciente.get(paciente.id);
        const diasAteConsulta = diasEntreHoje(consulta ? parseDataConsulta(consulta) : null);
        const alertasPaciente = alertasPorPaciente.get(paciente.id) || [];
        const alertaPrincipal = alertasPaciente[0];
        const examesPendentes = examesPendentesPorPaciente.get(paciente.id) || [];
        const examesTexto = examesPendentes.length
          ? [...new Set(examesPendentes.map((exame) => exame.exam_type_name))].slice(0, 3).join(', ')
          : 'Nenhum pendente';

        let prioridade = nivelPrioridadePorStatus(paciente.statusClinico);
        if (alertaPrincipal?.level >= 3) prioridade = 'Critica';
        else if (alertaPrincipal?.level === 2) prioridade = elevarPrioridade(prioridade, 'Alta');
        else if (alertasPaciente.length) prioridade = elevarPrioridade(prioridade, 'Moderada');

        if (examesPendentes.length >= 2) prioridade = elevarPrioridade(prioridade, 'Alta');
        else if (examesPendentes.length === 1) prioridade = elevarPrioridade(prioridade, 'Moderada');

        if ((diasAteConsulta === null || diasAteConsulta > 14) && prioridadePeso[prioridade] >= prioridadePeso.Alta) {
          prioridade = elevarPrioridade(prioridade, 'Alta');
        }

        return {
          id: paciente.id,
          pacienteId: paciente.id,
          paciente: paciente.nome,
          diagnostico: paciente.diagnostico,
          proximaConsulta: formatarProximaConsulta(consulta),
          diasAteConsulta,
          prioridade,
          prioridadeStatus: prioridadeStatus[prioridade],
          motivo: motivoClinico(paciente, alertaPrincipal, examesTexto),
          ultimoAlerta: tituloAlerta(alertaPrincipal),
          examesPendentes: examesTexto,
          acaoSugerida: acoesPorPrioridade[prioridade],
          statusClinico: paciente.statusClinico,
          rotuloClinico: paciente.rotuloClinico,
          score: paciente.scoreClinico,
        };
      })
      .sort((a, b) => prioridadePeso[b.prioridade] - prioridadePeso[a.prioridade] || b.score - a.score);
  }, [alertasPorPaciente, consultaPorPaciente, examesPendentesPorPaciente, pacientes]);

  const pacientesExigemAtencao = useMemo(() => {
    const prioritarios = casosClinicos.filter((caso) => prioridadePeso[caso.prioridade] >= prioridadePeso.Moderada);
    return (prioritarios.length ? prioritarios : casosClinicos).slice(0, 5);
  }, [casosClinicos]);

  const sugestoesAcompanhamento = useMemo(() => {
    const sugestoes = casosClinicos.filter((caso) =>
      caso.diasAteConsulta === null
      || caso.diasAteConsulta > 14
      || (caso.examesPendentes !== 'Nenhum pendente' && prioridadePeso[caso.prioridade] >= prioridadePeso.Moderada)
    );
    return (sugestoes.length ? sugestoes : casosClinicos.slice(2)).slice(0, 4);
  }, [casosClinicos]);

  const consultasProgramadas = useMemo(() => {
    return consultasFuturas.slice(0, 8).map((consulta) => {
      const paciente = casosClinicos.find((caso) => caso.pacienteId === consulta.pacienteId);
      return {
        ...consulta,
        pacienteClinico: paciente,
      };
    });
  }, [casosClinicos, consultasFuturas]);

  const kpis = useMemo(() => {
    const atencaoHoje = casosClinicos.filter((caso) => prioridadePeso[caso.prioridade] >= prioridadePeso.Alta).length;
    const alertasCriticos = alertas.filter((alerta) => !alerta.is_resolved && alerta.level >= 3).length;
    const examesPendentes = exames.filter((exame) => !exame.is_processed).length;
    return [
      { label: 'Pacientes com atenção hoje', value: atencaoHoje, helper: 'Fila clínica priorizada', status: 'atencao' },
      { label: 'Alertas críticos', value: alertasCriticos, helper: 'Revisão médica necessária', status: 'critico' },
      { label: 'Exames pendentes', value: examesPendentes, helper: 'Resultados ou processamento', status: 'monitoramento' },
      { label: 'Consultas programadas', value: consultasFuturas.length, helper: 'Registros salvos no banco', status: 'informativo' },
    ];
  }, [alertas, casosClinicos, consultasFuturas.length, exames]);

  function abrirModal() {
    setFormulario({ ...formularioVazio, profissional: usuario?.name || '', especialidade: usuario?.specialty || 'Oncologia Clínica', pacienteId: pacientes[0]?.id || '' });
    setModalAberto(true);
    setFeedback(null);
    setErroModal(null);
  }

  async function salvarConsulta() {
    const paciente = pacientes.find((item) => item.id === formulario.pacienteId);
    if (!paciente || !formulario.data.trim() || !formulario.horario.trim()) {
      setErroModal('Selecione paciente, data e horario.');
      return;
    }
    const scheduledAt = new Date(`${formulario.data.trim()}T${formulario.horario.trim()}:00`);
    if (Number.isNaN(scheduledAt.getTime())) {
      setErroModal('Informe uma data e horário válidos.');
      return;
    }

    try {
      const criada = await createAppointment({
        patient_id: paciente.id,
        professional: formulario.profissional.trim() || usuario?.name || 'Profissional logado',
        specialty: formulario.especialidade.trim() || usuario?.specialty || 'Oncologia',
        scheduled_at: scheduledAt.toISOString(),
        notes: formulario.observacoes.trim() || undefined,
      });
      setConsultas((lista) => [consultaApiParaTela(criada), ...lista]);
      setModalAberto(false);
      setFeedback('Consulta salva no banco de dados.');
      window.setTimeout(() => setFeedback(null), 4800);
    } catch (error) {
      setErroModal(error instanceof Error ? error.message : 'Não foi possível salvar a consulta no backend.');
    }
  }

  return (
    <MainLayout withSidebar>
      <div className="pagina pagina-consultas">
        <header className="pagina__cabecalho">
          <div>
            <p className="pagina__rotulo-superior">Acompanhamento clínico</p>
            <h1 className="pagina__titulo">Prioridades do Dia</h1>
            <p className="pagina__descricao">Acompanhamento clínico dos pacientes em imunoterapia com base em consultas, alertas e exames pendentes.</p>
          </div>
          <div className="consultas-cabecalho__acoes">
            <Button type="button" variant="fantasma" onClick={abrirModal} aria-haspopup="dialog">Nova consulta</Button>
          </div>
        </header>

        {feedback ? <div className="feedback-sucesso" role="status">{feedback}</div> : null}
        {erro ? <p className="campo__erro">{erro}</p> : null}
        {carregando ? <p className="opaco">Carregando prioridades clínicas...</p> : null}

        <section className="consultas-resumo-operacional" aria-label="Resumo operacional das consultas">
          {kpis.map((kpi) => (
            <div key={kpi.label} className={`consultas-resumo-operacional__item consultas-resumo-operacional__item--${kpi.status}`}>
              <span>{kpi.label}</span>
              <strong>{kpi.value}</strong>
              <small>{kpi.helper}</small>
            </div>
          ))}
        </section>

        <Card title="Pacientes que exigem atenção" subtitle="Fila de revisão médica baseada em risco clínico, alerta ativo, exames pendentes e distância da próxima consulta.">
          {pacientesExigemAtencao.length ? (
            <div className="lista-prioridades-clinicas">
              {pacientesExigemAtencao.map((caso) => (
                <article key={caso.id} className={`caso-clinico caso-clinico--${caso.prioridadeStatus}`}>
                  <div className="caso-clinico__paciente">
                    <span className={`celula-paciente__avatar celula-paciente__avatar--${caso.statusClinico}`}>{caso.paciente.slice(0, 2)}</span>
                    <div>
                      <strong>{caso.paciente}</strong>
                      <small>{caso.diagnostico} - score {caso.score}</small>
                    </div>
                  </div>
                  <div>
                    <span className="rotulo-campo">Próxima consulta</span>
                    <strong>{caso.proximaConsulta}</strong>
                  </div>
                  <div>
                    <span className="rotulo-campo">Prioridade</span>
                    <StatusBadge status={caso.prioridadeStatus}>{rotuloPrioridade(caso.prioridade)}</StatusBadge>
                  </div>
                  <div className="caso-clinico__motivo">
                    <span className="rotulo-campo">Motivo clínico</span>
                    <p>{caso.motivo}</p>
                    <small>Último alerta: {caso.ultimoAlerta}</small>
                    <small>Exames pendentes: {caso.examesPendentes}</small>
                  </div>
                  <div className="caso-clinico__acao">
                    <span className="rotulo-campo">Ação sugerida</span>
                    <p>{caso.acaoSugerida}</p>
                    <Button type="button" variant="fantasma" onClick={() => navigate(`/pacientes/${caso.pacienteId}`)}>Ver painel</Button>
                  </div>
                </article>
              ))}
            </div>
          ) : <p className="opaco">Nenhum paciente vinculado para priorização clínica.</p>}
        </Card>

        <Card title="Consultas programadas" subtitle="Agenda enriquecida por status clínico para preparação antes do atendimento.">
          {consultasProgramadas.length ? (
            <Table<(typeof consultasProgramadas)[number]>
              data={consultasProgramadas}
              getRowKey={(consulta) => consulta.id}
              columns={[
              { key: 'horario', header: 'Horário', render: (consulta) => formatarHorarioConsulta(consulta) },
                {
                  key: 'paciente',
                  header: 'Paciente',
                  render: (consulta) => (
                    <div className="celula-paciente">
                      <span className={`celula-paciente__avatar celula-paciente__avatar--${consulta.pacienteClinico?.statusClinico || 'sem-dados'}`}>{consulta.paciente.slice(0, 2)}</span>
                      <div><strong>{consulta.paciente}</strong><small>{consulta.especialidade}</small></div>
                    </div>
                  ),
                },
                { key: 'motivo', header: 'Motivo da consulta', render: (consulta) => consulta.pacienteClinico?.motivo || 'Seguimento clínico em imunoterapia' },
                { key: 'status', header: 'Status clínico', render: (consulta) => <StatusBadge status={consulta.pacienteClinico?.prioridadeStatus || 'informativo'}>{consulta.pacienteClinico ? rotuloPrioridade(consulta.pacienteClinico.prioridade) : 'Revisão'}</StatusBadge> },
                {
                  key: 'acao',
                  header: 'Ação',
                  render: (consulta) => (
                    <div className="consultas-tabela__acao">
                      <span>{consulta.pacienteClinico?.acaoSugerida || 'Revisar contexto antes da consulta'}</span>
                      <Button type="button" variant="fantasma" onClick={() => navigate(`/pacientes/${consulta.pacienteId}`)}>Preparar</Button>
                    </div>
                  ),
                },
              ]}
            />
          ) : <p className="opaco">Nenhuma consulta cadastrada para esta conta.</p>}
        </Card>

        <Card title="Sugestões de acompanhamento" subtitle="Pacientes sem consulta próxima, ou com sinal clínico que pode justificar contato antecipado.">
          {sugestoesAcompanhamento.length ? (
            <div className="sugestoes-acompanhamento">
              {sugestoesAcompanhamento.map((caso) => (
                <article key={`sugestao-${caso.id}`} className="sugestao-clinica">
                  <div className="sugestao-clinica__topo">
                    <div>
                      <strong>{caso.paciente}</strong>
                      <span>{caso.proximaConsulta}</span>
                    </div>
                    <StatusBadge status={caso.prioridadeStatus}>{rotuloPrioridade(caso.prioridade)}</StatusBadge>
                  </div>
                  <p>{caso.motivo}</p>
                  <dl>
                    <div>
                      <dt>Último alerta</dt>
                      <dd>{caso.ultimoAlerta}</dd>
                    </div>
                    <div>
                      <dt>Exames pendentes</dt>
                      <dd>{caso.examesPendentes}</dd>
                    </div>
                  </dl>
                  <div className="sugestao-clinica__rodape">
                    <span>{caso.acaoSugerida}</span>
                    <Button type="button" variant={statusContaComoRisco(caso.statusClinico) || caso.prioridade === 'Critica' ? 'secundario' : 'fantasma'} onClick={() => navigate(`/pacientes/${caso.pacienteId}`)}>Revisar</Button>
                  </div>
                </article>
              ))}
            </div>
          ) : <p className="opaco">Nenhuma sugestão adicional neste momento.</p>}
        </Card>
      </div>

      <Modal open={modalAberto} onClose={() => setModalAberto(false)} title="Nova consulta" description="A consulta será salva no backend e vinculada ao paciente selecionado." footer={<><Button type="button" variant="fantasma" onClick={() => setModalAberto(false)}>Cancelar</Button><Button type="button" onClick={() => void salvarConsulta()}>Salvar consulta</Button></>}>
        {erroModal ? <p className="campo__erro" role="alert" style={{ marginBottom: 12 }}>{erroModal}</p> : null}
        <div className="grade-formulario">
          <Select label="Paciente" value={formulario.pacienteId} onChange={(event) => setFormulario((f) => ({ ...f, pacienteId: event.target.value }))}>
            <option value="" disabled>Selecione</option>
            {pacientes.map((paciente) => <option key={paciente.id} value={paciente.id}>{paciente.nome} - {paciente.diagnostico}</option>)}
          </Select>
          <Input label="Nome do profissional" value={formulario.profissional} onChange={(event) => setFormulario((f) => ({ ...f, profissional: event.target.value }))} />
          <Input label="Especialidade" value={formulario.especialidade} onChange={(event) => setFormulario((f) => ({ ...f, especialidade: event.target.value }))} />
          <Input label="Data da consulta" type="date" value={formulario.data} onChange={(event) => setFormulario((f) => ({ ...f, data: event.target.value }))} />
          <Input label="Horário" type="time" value={formulario.horario} onChange={(event) => setFormulario((f) => ({ ...f, horario: event.target.value }))} />
        </div>
        <Textarea label="Observações" value={formulario.observacoes} onChange={(event) => setFormulario((f) => ({ ...f, observacoes: event.target.value }))} placeholder="Notas clínicas ou orientações para a equipe." />
      </Modal>
    </MainLayout>
  );
}

