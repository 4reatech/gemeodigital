import { useCallback, useEffect, useMemo, useState } from 'react';
import { Button } from '../../components/Button/Button';
import { Card } from '../../components/Card/Card';
import { Input, Select, Textarea } from '../../components/Input/Input';
import { Modal } from '../../components/Modal/Modal';
import { StatusBadge } from '../../components/StatusBadge/StatusBadge';
import { MainLayout } from '../../layouts/MainLayout/MainLayout';
import type {
  CoordenacaoAssistencial,
  EquipeAssistencial,
  EventoAuditoriaEquipe,
  MembroEquipe,
  NivelAcessoEquipe,
  PapelAssistencial,
  PrioridadeOperacional,
  Profissional,
  StatusProfissional,
  TipoProfissional,
} from '../../types/profissional';
import {
  addCareTeamMember,
  createCareHandoff,
  createCareTask,
  createProfessional,
  deleteCareTask,
  listCareTeamAudit,
  listCareTeams,
  listProfessionals,
  saveCareCoordination,
  unlinkCareTeamMember,
  updateCareTask,
  updateCareTeamMember,
  updateProfessional,
} from '../../utils/api';
import './Profissionais.css';

type Visao = 'pacientes' | 'diretorio';

const papelRotulo: Record<PapelAssistencial, string> = {
  proprietario: 'Proprietario do prontuario',
  oncologista_responsavel: 'Oncologista responsavel',
  medico_assistente: 'Medico assistente',
  radiologista: 'Radiologista',
  patologista: 'Patologista',
  enfermagem_referencia: 'Enfermagem de referencia',
  farmaceutico: 'Farmaceutico',
  apoio_clinico: 'Apoio clinico',
};

const tipoRotulo: Record<TipoProfissional, string> = {
  medico: 'Medico',
  enfermagem: 'Enfermagem',
  farmacia: 'Farmacia',
  psicologia: 'Psicologia',
  nutricao: 'Nutricao',
  fisioterapia: 'Fisioterapia',
  outro: 'Outro',
};

const eventoRotulo: Record<string, string> = {
  member_linked: 'Profissional vinculado',
  member_updated: 'Vinculo atualizado',
  member_unlinked: 'Profissional desvinculado',
  coordination_updated: 'Coordenacao operacional atualizada',
  handoff_created: 'Passagem de plantao registrada',
  task_created: 'Pendencia criada',
  task_updated: 'Pendencia atualizada',
  task_cancelled: 'Pendencia cancelada',
};

const profissionalVazio = {
  name: '',
  email: '',
  crm: '',
  specialty: '',
  institution: '',
  professional_type: 'medico' as TipoProfissional,
  phone: '',
  availability: '',
  status: 'convidado' as StatusProfissional,
};

const vinculoVazio = {
  professional_id: '',
  care_role: 'apoio_clinico' as PapelAssistencial,
  access_level: 'clinico' as NivelAcessoEquipe,
  is_primary: false,
  receives_alerts: true,
  notes: '',
};

const tarefaVazia = {
  title: '',
  assigned_member_id: '',
  due_at: '',
  priority: 'rotina' as PrioridadeOperacional,
};

const CRM_MAX_LENGTH = 14;
const CRM_DIGITS_MAX_LENGTH = 7;
const PHONE_MAX_LENGTH = 15;
const PHONE_DIGITS_MAX_LENGTH = 11;

function textoBusca(valor: string) {
  return valor.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
}

function formatarCrm(valor: string) {
  const limpo = valor
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .replace(/^CRM/, '');
  const uf = limpo.replace(/[^A-Z]/g, '').slice(0, 2);
  const numeros = limpo.replace(/[^0-9]/g, '').slice(0, CRM_DIGITS_MAX_LENGTH);

  if (!uf && !numeros) return '';
  if (uf.length < 2) return `CRM-${uf}`;
  return numeros ? `CRM-${uf} ${numeros}` : `CRM-${uf}`;
}

function formatarTelefone(valor: string) {
  const numeros = valor.replace(/\D/g, '').slice(0, PHONE_DIGITS_MAX_LENGTH);
  if (!numeros) return '';
  if (numeros.length <= 2) return `(${numeros}`;
  if (numeros.length <= 7) return `(${numeros.slice(0, 2)}) ${numeros.slice(2)}`;
  return `(${numeros.slice(0, 2)}) ${numeros.slice(2, 7)}-${numeros.slice(7)}`;
}

function paraDataLocal(valor?: string | null) {
  if (!valor) return '';
  const data = new Date(valor);
  if (Number.isNaN(data.getTime())) return '';
  const local = new Date(data.getTime() - data.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 16);
}

function paraIso(valor: string) {
  return valor ? new Date(valor).toISOString() : null;
}

function dataLegivel(valor?: string | null) {
  if (!valor) return 'Nao agendada';
  const data = new Date(valor);
  return Number.isNaN(data.getTime()) ? 'Nao agendada' : data.toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
}

function formCoordenacaoDe(coordenacao?: CoordenacaoAssistencial | null) {
  return {
    coordinator_member_id: coordenacao?.coordinator_member_id || '',
    priority: coordenacao?.priority || 'rotina',
    next_case_review_at: paraDataLocal(coordenacao?.next_case_review_at),
    handoff_notes: coordenacao?.handoff_notes || '',
  };
}

function mensagemErro(error: unknown) {
  return error instanceof Error ? error.message : 'Nao foi possivel concluir a operacao.';
}

export function Profissionais() {
  const [visao, setVisao] = useState<Visao>('pacientes');
  const [busca, setBusca] = useState('');
  const [equipes, setEquipes] = useState<EquipeAssistencial[]>([]);
  const [profissionais, setProfissionais] = useState<Profissional[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState('');
  const [feedback, setFeedback] = useState('');
  const [pacienteGerenciadoId, setPacienteGerenciadoId] = useState<string | null>(null);
  const [modalProfissionalAberto, setModalProfissionalAberto] = useState(false);
  const [profissionalEditandoId, setProfissionalEditandoId] = useState<string | null>(null);
  const [formProfissional, setFormProfissional] = useState(profissionalVazio);
  const [formVinculo, setFormVinculo] = useState(vinculoVazio);
  const [formTarefa, setFormTarefa] = useState(tarefaVazia);
  const [formCoordenacao, setFormCoordenacao] = useState(() => formCoordenacaoDe());
  const [novaPassagem, setNovaPassagem] = useState('');
  const [membroDesvinculado, setMembroDesvinculado] = useState<MembroEquipe | null>(null);
  const [motivoDesvinculo, setMotivoDesvinculo] = useState('');
  const [substitutoId, setSubstitutoId] = useState('');
  const [auditoria, setAuditoria] = useState<EventoAuditoriaEquipe[] | null>(null);

  const carregar = useCallback(async () => {
    setErro('');
    try {
      const [novasEquipes, novosProfissionais] = await Promise.all([listCareTeams(), listProfessionals()]);
      setEquipes(novasEquipes);
      setProfissionais(novosProfissionais);
    } catch (error) {
      setErro(mensagemErro(error));
    } finally {
      setCarregando(false);
    }
  }, []);

  useEffect(() => { void carregar(); }, [carregar]);

  const equipeGerenciada = equipes.find((equipe) => equipe.patient.id === pacienteGerenciadoId) || null;

  useEffect(() => {
    if (!equipeGerenciada) return;
    setFormCoordenacao(formCoordenacaoDe(equipeGerenciada.coordination));
  }, [equipeGerenciada]);

  const termo = textoBusca(busca);
  const equipesVisiveis = useMemo(() => equipes.filter((equipe) => {
    if (!termo) return true;
    return textoBusca([
      equipe.patient.name,
      equipe.patient.tumor_type,
      ...equipe.members.flatMap((membro) => [membro.professional_name, membro.professional_specialty, membro.professional_crm || '']),
    ].join(' ')).includes(termo);
  }), [equipes, termo]);

  const profissionaisVisiveis = useMemo(() => profissionais.filter((profissional) => (
    !termo || textoBusca([profissional.name, profissional.email, profissional.crm || '', profissional.specialty, profissional.institution || ''].join(' ')).includes(termo)
  )), [profissionais, termo]);

  const profissionaisDisponiveis = equipeGerenciada
    ? profissionais.filter((profissional) => !equipeGerenciada.members.some((membro) => membro.professional_id === profissional.id) && profissional.status !== 'inativo')
    : [];

  async function executar(acao: () => Promise<unknown>, sucesso: string, depois?: () => void) {
    setSalvando(true);
    setErro('');
    try {
      await acao();
      await carregar();
      setFeedback(sucesso);
      depois?.();
      window.setTimeout(() => setFeedback(''), 5000);
    } catch (error) {
      setErro(mensagemErro(error));
    } finally {
      setSalvando(false);
    }
  }

  function abrirNovoProfissional() {
    setProfissionalEditandoId(null);
    setFormProfissional(profissionalVazio);
    setModalProfissionalAberto(true);
  }

  function abrirEdicaoProfissional(profissional: Profissional) {
    setProfissionalEditandoId(profissional.id);
    setFormProfissional({
      name: profissional.name,
      email: profissional.email,
      crm: profissional.crm || '',
      specialty: profissional.specialty,
      institution: profissional.institution || '',
      professional_type: profissional.professional_type,
      phone: profissional.phone || '',
      availability: profissional.availability || '',
      status: profissional.status,
    });
    setModalProfissionalAberto(true);
  }

  function atualizarCampoProfissional(campo: keyof typeof profissionalVazio, valor: string) {
    setFormProfissional((atual) => ({
      ...atual,
      [campo]: valor,
    }));
  }

  function salvarProfissional() {
    if (!formProfissional.name.trim() || !formProfissional.email.trim() || !formProfissional.specialty.trim()) {
      setErro('Informe nome, e-mail e especialidade.');
      return;
    }
    void executar(
      () => profissionalEditandoId ? updateProfessional(profissionalEditandoId, formProfissional) : createProfessional(formProfissional),
      profissionalEditandoId ? 'Cadastro profissional atualizado.' : 'Profissional cadastrado no diretorio.',
      () => setModalProfissionalAberto(false),
    );
  }

  function abrirGestao(equipe: EquipeAssistencial) {
    setPacienteGerenciadoId(equipe.patient.id);
    setFormVinculo(vinculoVazio);
    setFormTarefa(tarefaVazia);
    setNovaPassagem('');
    setErro('');
  }

  function adicionarMembro() {
    if (!equipeGerenciada || !formVinculo.professional_id) {
      setErro('Escolha um profissional para adicionar.');
      return;
    }
    void executar(
      () => addCareTeamMember(equipeGerenciada.patient.id, formVinculo),
      'Profissional adicionado a equipe assistencial.',
      () => setFormVinculo(vinculoVazio),
    );
  }

  function alterarMembro(membro: MembroEquipe, input: Parameters<typeof updateCareTeamMember>[2]) {
    if (!equipeGerenciada) return;
    void executar(() => updateCareTeamMember(equipeGerenciada.patient.id, membro.id, input), 'Responsabilidade do profissional atualizada.');
  }

  function solicitarDesvinculo(membro: MembroEquipe) {
    setMembroDesvinculado(membro);
    setMotivoDesvinculo('');
    setSubstitutoId('');
    setErro('');
  }

  function confirmarDesvinculo() {
    if (!equipeGerenciada || !membroDesvinculado) return;
    if (motivoDesvinculo.trim().length < 3) {
      setErro('Informe o motivo do encerramento do vinculo.');
      return;
    }
    void executar(
      () => unlinkCareTeamMember(equipeGerenciada.patient.id, membroDesvinculado.id, {
        reason: motivoDesvinculo.trim(),
        replacement_member_id: substitutoId || undefined,
      }),
      'Vinculo encerrado e registrado no historico.',
      () => setMembroDesvinculado(null),
    );
  }

  async function salvarCoordenacao() {
    if (!equipeGerenciada) return;
    setSalvando(true);
    setErro('');
    try {
      const coordination = await saveCareCoordination(equipeGerenciada.patient.id, {
        coordinator_member_id: formCoordenacao.coordinator_member_id || null,
        priority: formCoordenacao.priority,
        next_case_review_at: paraIso(formCoordenacao.next_case_review_at),
      });
      setEquipes((atuais) => atuais.map((equipe) => (
        equipe.patient.id === equipeGerenciada.patient.id ? { ...equipe, coordination } : equipe
      )));
      setFormCoordenacao(formCoordenacaoDe(coordination));
      setFeedback('Coordenacao operacional do caso atualizada.');
      window.setTimeout(() => setFeedback(''), 5000);
      void carregar();
    } catch (error) {
      setErro(mensagemErro(error));
    } finally {
      setSalvando(false);
    }
  }

  async function adicionarPassagemCuidado() {
    if (!equipeGerenciada) return;
    const note = novaPassagem.trim();
    if (note.length < 3) {
      setErro('Escreva a passagem de plantao antes de registrar.');
      return;
    }
    setSalvando(true);
    setErro('');
    try {
      const handoff = await createCareHandoff(equipeGerenciada.patient.id, { note });
      setEquipes((atuais) => atuais.map((equipe) => (
        equipe.patient.id === equipeGerenciada.patient.id
          ? { ...equipe, handoffs: [handoff, ...(equipe.handoffs || [])] }
          : equipe
      )));
      setNovaPassagem('');
      setFeedback('Passagem de plantao registrada.');
      window.setTimeout(() => setFeedback(''), 5000);
      void carregar();
    } catch (error) {
      setErro(mensagemErro(error));
    } finally {
      setSalvando(false);
    }
  }

  function adicionarTarefa() {
    if (!equipeGerenciada || formTarefa.title.trim().length < 2) {
      setErro('Descreva a pendencia da equipe.');
      return;
    }
    void executar(
      () => createCareTask(equipeGerenciada.patient.id, {
        title: formTarefa.title.trim(),
        assigned_member_id: formTarefa.assigned_member_id || null,
        due_at: paraIso(formTarefa.due_at),
        priority: formTarefa.priority,
      }),
      'Pendencia adicionada ao caso.',
      () => setFormTarefa(tarefaVazia),
    );
  }

  function alterarStatusTarefa(taskId: string, status: 'aberta' | 'concluida') {
    if (!equipeGerenciada) return;
    void executar(() => updateCareTask(equipeGerenciada.patient.id, taskId, { status }), status === 'concluida' ? 'Pendencia concluida.' : 'Pendencia reaberta.');
  }

  function cancelarTarefa(taskId: string) {
    if (!equipeGerenciada) return;
    void executar(() => deleteCareTask(equipeGerenciada.patient.id, taskId), 'Pendencia cancelada e mantida no historico.');
  }

  async function abrirAuditoria(equipe: EquipeAssistencial) {
    setErro('');
    try {
      setAuditoria(await listCareTeamAudit(equipe.patient.id));
    } catch (error) {
      setErro(mensagemErro(error));
    }
  }

  return (
    <MainLayout withSidebar>
      <div className="pagina pagina-profissionais">
        <header className="pagina__cabecalho">
          <div>
            <p className="pagina__rotulo-superior">Gestao assistencial</p>
            <h1 className="pagina__titulo">Profissionais e equipes</h1>
            <p className="pagina__descricao">Defina responsabilidades, acesso, alertas e continuidade do cuidado por paciente.</p>
          </div>
          <Button type="button" onClick={abrirNovoProfissional}>Cadastrar profissional</Button>
        </header>

        <div className="profissionais-barra">
          <div className="profissionais-visoes" role="tablist" aria-label="Visualizacao dos profissionais">
            <button type="button" className={visao === 'pacientes' ? 'esta-ativa' : ''} onClick={() => setVisao('pacientes')}>Equipes por paciente</button>
            <button type="button" className={visao === 'diretorio' ? 'esta-ativa' : ''} onClick={() => setVisao('diretorio')}>Diretorio profissional</button>
          </div>
          <Input label="Pesquisar" value={busca} onChange={(event) => setBusca(event.target.value)} placeholder="Paciente, profissional, especialidade ou CRM" />
        </div>

        <div className="profissionais-indicadores">
          <div><strong>{equipes.length}</strong><span>pacientes com equipe</span></div>
          <div><strong>{profissionais.length}</strong><span>profissionais no diretorio</span></div>
          <div><strong>{equipes.reduce((total, equipe) => total + equipe.tasks.filter((tarefa) => tarefa.status === 'aberta').length, 0)}</strong><span>pendencias abertas</span></div>
          <div><strong>{equipes.filter((equipe) => equipe.coordination?.priority === 'urgente').length}</strong><span>casos urgentes</span></div>
        </div>

        {feedback ? <div className="feedback-sucesso" role="status">{feedback}</div> : null}
        {erro ? <p className="campo__erro profissionais-erro" role="alert">{erro}</p> : null}
        {carregando ? <p className="opaco">Carregando gestao assistencial...</p> : null}

        {!carregando && visao === 'pacientes' ? (
          <section className="equipes-pacientes">
            {equipesVisiveis.map((equipe) => {
              const coordenador = equipe.members.find((membro) => membro.id === equipe.coordination?.coordinator_member_id);
              const tarefasAbertas = equipe.tasks.filter((tarefa) => tarefa.status === 'aberta');
              const lacunas = [
                !coordenador ? 'sem coordenador definido' : '',
                !equipe.members.some((membro) => membro.care_role === 'enfermagem_referencia') ? 'sem enfermagem de referencia' : '',
                equipe.members.filter((membro) => membro.receives_alerts).length < 2 ? 'sem cobertura secundaria de alertas' : '',
              ].filter(Boolean);
              return (
                <Card
                  key={equipe.patient.id}
                  className="equipe-paciente"
                  title={equipe.patient.name}
                  subtitle={`${equipe.patient.tumor_type} | ${equipe.patient.treatment_line || 'Linha nao informada'} | ECOG ${equipe.patient.ecog}`}
                  actions={<><Button type="button" variant="fantasma" onClick={() => void abrirAuditoria(equipe)}>Historico</Button><Button type="button" onClick={() => abrirGestao(equipe)}>Gerenciar equipe</Button></>}
                >
                  <div className="logistica-resumo">
                    <div><span>Prioridade</span><strong className={`prioridade-equipe prioridade-equipe--${equipe.coordination?.priority || 'rotina'}`}>{equipe.coordination?.priority || 'rotina'}</strong></div>
                    <div><span>Coordenador operacional</span><strong>{coordenador?.professional_name || 'Nao definido'}</strong></div>
                    <div><span>Reuniao multiprofissional</span><strong>{dataLegivel(equipe.coordination?.next_case_review_at)}</strong></div>
                    <div><span>Pendencias abertas</span><strong>{tarefasAbertas.length}</strong></div>
                  </div>
                  <div className="equipe-paciente__membros">
                    {equipe.members.slice(0, 5).map((membro) => (
                      <article key={membro.id} className="membro-equipe-resumo">
                        <span>{membro.professional_name.slice(0, 2)}</span>
                        <div><strong>{membro.professional_name}</strong><small>{papelRotulo[membro.care_role]} | {membro.receives_alerts ? 'recebe alertas' : 'sem alertas'}</small></div>
                      </article>
                    ))}
                    {equipe.members.length > 5 ? <p className="opaco">+ {equipe.members.length - 5} profissionais na equipe</p> : null}
                  </div>
                  {lacunas.length ? <p className="lacunas-equipe"><strong>Lacunas de cobertura:</strong> {lacunas.join('; ')}.</p> : null}
                  {equipe.handoffs?.[0] ? <p className="passagem-equipe"><strong>Ultima passagem de plantao:</strong> {equipe.handoffs[0].note}</p> : null}
                </Card>
              );
            })}
            {!equipesVisiveis.length ? <p className="opaco">Nenhuma equipe encontrada.</p> : null}
          </section>
        ) : null}

        {!carregando && visao === 'diretorio' ? (
          <section className="diretorio-grade">
            {profissionaisVisiveis.map((profissional) => {
              const equipesVinculadas = equipes.filter((equipe) => equipe.members.some((membro) => membro.professional_id === profissional.id));
              return (
                <Card
                  key={profissional.id}
                  title={profissional.name}
                  subtitle={`${tipoRotulo[profissional.professional_type]} | ${profissional.specialty}`}
                  actions={<Button type="button" variant="fantasma" onClick={() => abrirEdicaoProfissional(profissional)}>Editar</Button>}
                >
                  <div className="profissional-detalhes">
                    <StatusBadge status={profissional.status} />
                    <p>{profissional.crm || 'Registro nao informado'} | {profissional.institution || 'Instituicao nao informada'}</p>
                    <p>{profissional.email} {profissional.phone ? `| ${profissional.phone}` : ''}</p>
                    <p><strong>{Number(profissional.active_patient_count || 0)}</strong> pacientes ativos</p>
                    <p><strong>Disponibilidade:</strong> {profissional.availability || 'Nao informada'}</p>
                  </div>
                  <div className="profissional-vinculos">
                    <strong>Pacientes acompanhados</strong>
                    {equipesVinculadas.map((equipe) => (
                      <div key={equipe.patient.id}>
                        <span>{equipe.patient.name}</span>
                        <Button type="button" variant="fantasma" onClick={() => abrirGestao(equipe)}>Gerenciar vinculo</Button>
                      </div>
                    ))}
                    {!equipesVinculadas.length ? <small>Nenhum paciente vinculado.</small> : null}
                  </div>
                </Card>
              );
            })}
          </section>
        ) : null}
      </div>

      <Modal
        open={modalProfissionalAberto}
        onClose={() => setModalProfissionalAberto(false)}
        title={profissionalEditandoId ? 'Editar profissional' : 'Cadastrar profissional'}
        description="O diretorio organiza contatos e disponibilidade. O acesso aos pacientes e definido separadamente em cada equipe."
        footer={<><Button type="button" variant="fantasma" onClick={() => setModalProfissionalAberto(false)}>Cancelar</Button><Button type="button" disabled={salvando} onClick={salvarProfissional}>Salvar cadastro</Button></>}
      >
        <div className="grade-formulario">
          <Input label="Nome completo" value={formProfissional.name} onChange={(event) => setFormProfissional((atual) => ({ ...atual, name: event.target.value }))} />
          <Input label="E-mail profissional" type="email" value={formProfissional.email} onChange={(event) => setFormProfissional((atual) => ({ ...atual, email: event.target.value }))} />
          <Select label="Categoria profissional" value={formProfissional.professional_type} onChange={(event) => setFormProfissional((atual) => ({ ...atual, professional_type: event.target.value as TipoProfissional }))}>
            {Object.entries(tipoRotulo).map(([valor, rotulo]) => <option key={valor} value={valor}>{rotulo}</option>)}
          </Select>
          <Input label="Especialidade" value={formProfissional.specialty} onChange={(event) => setFormProfissional((atual) => ({ ...atual, specialty: event.target.value }))} />
          <Input
            label="CRM / registro"
            value={formProfissional.crm}
            onChange={(event) => atualizarCampoProfissional('crm', formatarCrm(event.target.value))}
            maxLength={CRM_MAX_LENGTH}
            placeholder="CRM-PE 123456"
            title="Digite UF e numero. O sistema formata automaticamente, como CRM-PE 123456."
          />
          <Input label="Instituicao" value={formProfissional.institution} onChange={(event) => setFormProfissional((atual) => ({ ...atual, institution: event.target.value }))} />
          <Input
            label="Telefone"
            value={formProfissional.phone}
            onChange={(event) => atualizarCampoProfissional('phone', formatarTelefone(event.target.value))}
            maxLength={PHONE_MAX_LENGTH}
            inputMode="tel"
            placeholder="(81) 99999-9999"
          />
          <Input label="Disponibilidade / cobertura" value={formProfissional.availability} onChange={(event) => setFormProfissional((atual) => ({ ...atual, availability: event.target.value }))} placeholder="Ex.: seg-sex 8h-18h; plantao alternado" />
          <Select label="Status" value={formProfissional.status} onChange={(event) => setFormProfissional((atual) => ({ ...atual, status: event.target.value as StatusProfissional }))}>
            <option value="ativo">Ativo</option><option value="convidado">Convidado</option><option value="inativo">Inativo</option>
          </Select>
        </div>
      </Modal>

      <Modal
        open={Boolean(equipeGerenciada)}
        onClose={() => setPacienteGerenciadoId(null)}
        title={equipeGerenciada ? `Equipe assistencial - ${equipeGerenciada.patient.name}` : 'Equipe assistencial'}
        description="Responsabilidades, acesso, continuidade do cuidado e pendencias deste paciente."
        footer={<Button type="button" onClick={() => setPacienteGerenciadoId(null)}>Concluir</Button>}
      >
        {equipeGerenciada ? (
          <div className="gestao-equipe-modal">
            <section>
              <h3>Equipe ativa</h3>
              <div className="membros-gestao">
                {equipeGerenciada.members.map((membro) => {
                  const protegido = membro.care_role === 'proprietario';
                  return (
                    <article key={membro.id}>
                      <div className="membro-gestao__identidade">
                        <strong>{membro.professional_name}</strong>
                        <small>{membro.professional_specialty} | {membro.professional_crm || 'Sem registro'}</small>
                      </div>
                      <Select label="Papel no caso" disabled={protegido || salvando} value={membro.care_role} onChange={(event) => alterarMembro(membro, { care_role: event.target.value as PapelAssistencial })}>
                        {Object.entries(papelRotulo).filter(([papel]) => papel !== 'proprietario' || protegido).map(([valor, rotulo]) => <option key={valor} value={valor}>{rotulo}</option>)}
                      </Select>
                      <Select label="Nivel de acesso" disabled={protegido || salvando} value={membro.access_level} onChange={(event) => alterarMembro(membro, { access_level: event.target.value as NivelAcessoEquipe })}>
                        <option value="leitura">Somente leitura</option><option value="clinico">Clinico</option><option value="completo">Completo</option>
                      </Select>
                      <label className="controle-alertas"><input type="checkbox" disabled={protegido || salvando} checked={membro.receives_alerts} onChange={(event) => alterarMembro(membro, { receives_alerts: event.target.checked })} /><span>Recebe alertas</span></label>
                      <Button type="button" variant="perigo" disabled={protegido || salvando} onClick={() => solicitarDesvinculo(membro)}>{protegido ? 'Proprietario protegido' : 'Desvincular'}</Button>
                    </article>
                  );
                })}
              </div>
              <div className="adicionar-membro">
                <Select label="Adicionar profissional" value={formVinculo.professional_id} onChange={(event) => setFormVinculo((atual) => ({ ...atual, professional_id: event.target.value }))}>
                  <option value="">Selecione no diretorio</option>
                  {profissionaisDisponiveis.map((profissional) => <option key={profissional.id} value={profissional.id}>{profissional.name} - {profissional.specialty}</option>)}
                </Select>
                <Select label="Papel no caso" value={formVinculo.care_role} onChange={(event) => setFormVinculo((atual) => ({ ...atual, care_role: event.target.value as PapelAssistencial }))}>
                  {Object.entries(papelRotulo).filter(([papel]) => papel !== 'proprietario').map(([valor, rotulo]) => <option key={valor} value={valor}>{rotulo}</option>)}
                </Select>
                <Select label="Nivel de acesso" value={formVinculo.access_level} onChange={(event) => setFormVinculo((atual) => ({ ...atual, access_level: event.target.value as NivelAcessoEquipe }))}>
                  <option value="leitura">Somente leitura</option><option value="clinico">Clinico</option><option value="completo">Completo</option>
                </Select>
                <Button type="button" disabled={salvando || !profissionaisDisponiveis.length} onClick={adicionarMembro}>Adicionar a equipe</Button>
              </div>
            </section>

            <section>
              <h3>Coordenacao operacional e continuidade</h3>
              <div className="grade-formulario">
                <Select label="Coordenador operacional do caso" value={formCoordenacao.coordinator_member_id} onChange={(event) => setFormCoordenacao((atual) => ({ ...atual, coordinator_member_id: event.target.value }))}>
                  <option value="">Nao definido</option>{equipeGerenciada.members.map((membro) => <option key={membro.id} value={membro.id}>{membro.professional_name}</option>)}
                </Select>
                <Select label="Prioridade do fluxo assistencial" value={formCoordenacao.priority} onChange={(event) => setFormCoordenacao((atual) => ({ ...atual, priority: event.target.value as PrioridadeOperacional }))}>
                  <option value="rotina">Rotina</option><option value="prioritaria">Prioritaria</option><option value="urgente">Urgente</option>
                </Select>
                <Input label="Proxima reuniao multiprofissional" type="datetime-local" value={formCoordenacao.next_case_review_at} onChange={(event) => setFormCoordenacao((atual) => ({ ...atual, next_case_review_at: event.target.value }))} />
              </div>
              <div className="acoes-formulario"><Button type="button" disabled={salvando} onClick={salvarCoordenacao}>Salvar coordenacao operacional</Button></div>
              <div className="passagem-cuidado-bloco">
                <Textarea label="Passagem de plantao / continuidade do cuidado" value={novaPassagem} onChange={(event) => setNovaPassagem(event.target.value)} placeholder="Resumo para proximo turno: estado atual, riscos, pendencias criticas e condutas combinadas" />
                <div className="acoes-formulario"><Button type="button" disabled={salvando || novaPassagem.trim().length < 3} onClick={adicionarPassagemCuidado}>Registrar passagem</Button></div>
                <div className="auditoria-equipe">
                  {(equipeGerenciada.handoffs || []).map((passagem) => (
                    <article key={passagem.id}>
                      <strong>{passagem.note}</strong>
                      <span>{passagem.created_by_name || 'Usuario'} | {dataLegivel(passagem.created_at)}</span>
                    </article>
                  ))}
                  {!equipeGerenciada.handoffs?.length ? <p className="opaco">Nenhuma passagem de plantao registrada ainda.</p> : null}
                </div>
              </div>
            </section>

            <section>
              <h3>Pendencias da equipe</h3>
              <div className="pendencias-gestao">
                {equipeGerenciada.tasks.filter((tarefa) => tarefa.status !== 'cancelada').map((tarefa) => {
                  const responsavel = equipeGerenciada.members.find((membro) => membro.id === tarefa.assigned_member_id);
                  return (
                    <article key={tarefa.id} className={tarefa.status === 'concluida' ? 'esta-concluida' : ''}>
                      <input type="checkbox" checked={tarefa.status === 'concluida'} onChange={() => alterarStatusTarefa(tarefa.id, tarefa.status === 'concluida' ? 'aberta' : 'concluida')} />
                      <div><strong>{tarefa.title}</strong><small>{responsavel?.professional_name || 'Sem responsavel'} | {dataLegivel(tarefa.due_at)} | {tarefa.priority}</small></div>
                      <Button type="button" variant="fantasma" onClick={() => cancelarTarefa(tarefa.id)}>Cancelar</Button>
                    </article>
                  );
                })}
              </div>
              <div className="nova-pendencia">
                <Input label="Nova pendencia" value={formTarefa.title} onChange={(event) => setFormTarefa((atual) => ({ ...atual, title: event.target.value }))} />
                <Select label="Responsavel" value={formTarefa.assigned_member_id} onChange={(event) => setFormTarefa((atual) => ({ ...atual, assigned_member_id: event.target.value }))}>
                  <option value="">Sem responsavel</option>{equipeGerenciada.members.map((membro) => <option key={membro.id} value={membro.id}>{membro.professional_name}</option>)}
                </Select>
                <Input label="Prazo" type="datetime-local" value={formTarefa.due_at} onChange={(event) => setFormTarefa((atual) => ({ ...atual, due_at: event.target.value }))} />
                <Select label="Prioridade" value={formTarefa.priority} onChange={(event) => setFormTarefa((atual) => ({ ...atual, priority: event.target.value as PrioridadeOperacional }))}>
                  <option value="rotina">Rotina</option><option value="prioritaria">Prioritaria</option><option value="urgente">Urgente</option>
                </Select>
                <Button type="button" disabled={salvando} onClick={adicionarTarefa}>Adicionar pendencia</Button>
              </div>
            </section>
          </div>
        ) : null}
      </Modal>

      <Modal
        open={Boolean(membroDesvinculado)}
        onClose={() => setMembroDesvinculado(null)}
        title="Encerrar vinculo assistencial"
        description="O encerramento sera mantido no historico. Caso o profissional coordene o caso ou tenha pendencias, escolha um substituto."
        footer={<><Button type="button" variant="fantasma" onClick={() => setMembroDesvinculado(null)}>Cancelar</Button><Button type="button" variant="perigo" disabled={salvando} onClick={confirmarDesvinculo}>Encerrar vinculo</Button></>}
      >
        <Textarea label="Motivo do desvinculo" value={motivoDesvinculo} onChange={(event) => setMotivoDesvinculo(event.target.value)} placeholder="Ex.: fim da cobertura assistencial" />
        <Select label="Substituto para responsabilidades abertas" value={substitutoId} onChange={(event) => setSubstitutoId(event.target.value)}>
          <option value="">Nenhum substituto</option>
          {equipeGerenciada?.members.filter((membro) => membro.id !== membroDesvinculado?.id).map((membro) => <option key={membro.id} value={membro.id}>{membro.professional_name}</option>)}
        </Select>
      </Modal>

      <Modal open={Boolean(auditoria)} onClose={() => setAuditoria(null)} title="Historico da equipe" description="Registro de mudancas de vinculo, coordenacao e pendencias.">
        <div className="auditoria-equipe">
          {auditoria?.map((evento) => (
            <article key={evento.id}><strong>{eventoRotulo[evento.event_type] || evento.event_type}</strong><span>{evento.actor_name || 'Usuario'} | {dataLegivel(evento.created_at)}</span></article>
          ))}
          {auditoria?.length === 0 ? <p className="opaco">Ainda nao ha eventos registrados para esta equipe.</p> : null}
        </div>
      </Modal>
    </MainLayout>
  );
}
