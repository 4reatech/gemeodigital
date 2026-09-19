import type { DragEvent } from 'react';
import { useEffect, useMemo, useState, useRef } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { useSessaoSimulacao } from '../../contexts/SessaoSimulacaoContext';
import { ClinicalReviewPanel } from '../../components/ClinicalReviewPanel/ClinicalReviewPanel';
import { ClinicalSafetyNotice } from '../../components/ClinicalSafetyNotice/ClinicalSafetyNotice';
import { SimulationActions } from '../../components/SimulationActions/SimulationActions';
import { SimulationResults } from '../../components/SimulationResults/SimulationResults';
import { SimulationToolbox } from '../../components/SimulationToolbox/SimulationToolbox';
import { VirtualPatient } from '../../components/VirtualPatient/VirtualPatient';
import { RelatorioPDFTemplate } from '../../components/RelatorioPDFTemplate/RelatorioPDFTemplate';
import { DigitalTwinLifecycle } from '../../components/DigitalTwinLifecycle/DigitalTwinLifecycle';
import { CustomTreatmentModal } from '../../components/CustomTreatmentModal/CustomTreatmentModal';
import { exportarRelatorioParaPDF } from '../../utils/exportarRelatorioParaPDF';
import { buildDigitalTwinLifecycle } from '../../utils/digitalTwinLifecycle';
import { getUsuarioSessao } from '../../utils/session';
import { persistirRelatorio } from '../../utils/reportStorage';
import {
  getPatient,
  getPatientDigitalTwin,
  listPatientDocuments,
  listPatientSimulationHistory,
  listPatientSimulationTreatments,
  runPatientSimulation,
  type DigitalTwinApi,
  type DocumentoPacienteApi,
  type SimulationTrajectoryApi,
} from '../../utils/api';
import { avaliarGateSimulacao, type AvaliacaoGateSimulacao } from '../../utils/simulationGate';
import { buildPatientSpecificSimulationInterpretation } from '../../utils/simulationClinicalReport';
import type { CancerProfile, SimulationSummary, SimulationTreatment } from '../../types/simulacao';
import type { Paciente } from '../../types/paciente';
import type { DadosRelatorio } from '../../types/relatorio';
import { MainLayout } from '../../layouts/MainLayout/MainLayout';
import './EnsaioInSilico.css';

/* ─────────────────────────────────────────────
   FUNÇÕES UTILITÁRIAS DO MOTOR DE SIMULAÇÃO
   Estas funções são usadas exclusivamente dentro
   desta página para calcular os resultados do ensaio.
   ───────────────────────────────────────────── */

function hashRelatorio(input: string) {
  let hash = 0;
  for (let index = 0; index < input.length; index += 1) {
    hash = ((hash << 5) - hash + input.charCodeAt(index)) | 0;
  }
  return `ONC-${Math.abs(hash).toString(16).toUpperCase().padStart(8, '0')}`;
}

function dataPorExtenso(data: Date) {
  return data.toLocaleString('pt-BR', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

/* Detecta o perfil oncológico do paciente a partir do texto
   do diagnóstico e do protocolo registrados no backend.
   Retorno possível: 'cpnpc' | 'melanoma' | 'renal' | 'todos'
   O perfil é usado para:
   - filtrar quais tratamentos aparecem na biblioteca lateral
   - ajustar a baseline de resposta no buildSummary
   - exibir o rótulo correto no cabeçalho do ensaio */
function getCancerProfile(paciente?: Paciente): CancerProfile {
  const text = `${paciente?.diagnostico ?? ''} ${paciente?.protocolo ?? ''}`.toLowerCase();
  if (text.includes('pancre')) return 'pancreas';
  if (text.includes('colorretal') || text.includes('colon') || text.includes('reto')) return 'colorretal';
  if (text.includes('mama')) return 'mama';
  if (text.includes('gastr')) return 'gastrico';
  if (text.includes('prostata')) return 'prostata';
  if (text.includes('melanoma')) return 'melanoma';
  if (text.includes('renal')) return 'renal';
  if (text.includes('cpnpc')) return 'cpnpc';
  if (text.includes('pulmonar') || text.includes('pulmao') || text.includes('nsclc')) return 'pulmao';
  return 'todos';
}

/* Converte o CancerProfile (chave interna) em texto legível para o usuário.
   Exibido no cabeçalho do ensaio e na biblioteca de tratamentos. */
function getCancerLabel(profile: CancerProfile) {
  const labels: Record<CancerProfile, string> = {
    cpnpc: 'CPNPC / NSCLC',
    pulmao: 'Câncer de pulmao',
    mama: 'Câncer de mama',
    melanoma: 'Melanoma',
    renal: 'Carcinoma renal',
    colorretal: 'Câncer colorretal',
    gastrico: 'Câncer gastrico',
    pancreas: 'Câncer de pancreas',
    prostata: 'Câncer de prostata',
    outro: 'Outro tumor solido',
    todos: 'Perfil oncológico',
  };
  return labels[profile];
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' ? value as Record<string, unknown> : {};
}

function asNumber(value: unknown) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function treatmentSearchText(treatments: SimulationTreatment[]) {
  return treatments
    .map((item) => `${item.id} ${item.nome} ${item.descricao} ${item.indicacao} ${(item.biomarcadores || []).join(' ')}`)
    .join(' ')
    .toLowerCase();
}

function treatmentConflictReason(current: SimulationTreatment[], next: SimulationTreatment) {
  const groupOf = (item: SimulationTreatment) => {
    if (item.conflictGroup) return item.conflictGroup;
    const text = treatmentSearchText([item]);
    if (/sotorasibe|adagrasibe|kras g12c/.test(text)) return 'kras_g12c';
    if (/pembro|nivolumabe|atezolizumabe|durvalumabe|anti-pd-1|anti-pd-l1/.test(text) && !/ipilimumabe|ctla/.test(text)) return 'pd1_pdl1';
    if (/osimertinibe|erlotinibe|gefitinibe|afatinibe|egfr/.test(text)) return 'egfr_tki';
    if (/alectinibe|lorlatinibe|brigatinibe|crizotinibe|alk/.test(text)) return 'alk_tki';
    return null;
  };
  const nextGroup = groupOf(next);
  if (!nextGroup) return '';
  const conflict = current.find((item) => groupOf(item) === nextGroup);
  if (!conflict) return '';
  if (nextGroup === 'pd1_pdl1') return `${next.nome} e ${conflict.nome} sao alternativas de checkpoint PD-1/PD-L1; escolha apenas uma ou use um protocolo combinado já cadastrado.`;
  if (nextGroup === 'kras_g12c') return `${next.nome} e ${conflict.nome} sao alternativas KRAS G12C; simule uma por vez.`;
  return `${next.nome} e ${conflict.nome} pertencem ao mesmo grupo terapêutico; simule uma alternativa por vez.`;
}

/* Monta o resumo visual a partir da simulacao real salva no backend.
   os relevantes ao perfil tumoral do paciente atual.
   Tratamentos com perfis: ['todos'] sempre aparecem (ex: corticoide, fisioterapia).
   Usada com useMemo para não reprocessar a cada render. */
/* ─────────────────────────────────────────────
   MOTOR PRINCIPAL DA SIMULAÇÃO
   buildSummary — recebe os tratamentos arrastados
   e calcula todos os resultados exibidos no painel direito.

   ENTRADAS:
   - appliedTreatments: lista de tratamentos que o usuário aplicou
   - paciente: dados clínicos do paciente atual (score, status, métricas)
   - perfilTumoral: perfil detectado por getCancerProfile()

   SAÍDA: SimulationSummary persistido com:
   - chanceResposta: variação volumétrica modelada, não ORR individual
   - toxicidade: escore interno de toxicidade, não probabilidade clínica
   - risco: 'baixo' | 'medio' | 'alto'
   - interacao: texto descritivo da interação medicamentosa
   - tumor90d: array com 4 pontos de projeção tumoral em 90 dias
   - previsao: interpretação determinística dos resultados auditados
   ───────────────────────────────────────────── */
const SAFE_REPORT_SUMMARY_VERSION = 'persisted-simulation-result-v1.2.2';

function emptySimulationSummary(perfilTumoral: CancerProfile): SimulationSummary {
  return {
    resultAvailable: false,
    previsao: 'Execute a simulação para gerar resultados preditivos e intervalos de incerteza.',
    perfilTumoral,
    risco: 'baixo',
    chanceResposta: 0,
    interacao: 'Baixa',
    tempoEfeito: 'Não disponível',
    alerta: 'Nenhum resultado preditivo foi calculado.',
    recomendacao: 'Selecione os tratamentos elegíveis e execute o motor matemático.',
    toxicidade: 0,
    beneficio: 0,
    tumor90d: [0, 0, 0, 0],
    tumor90dValores: ['Hoje', '30d', '60d', '90d'].map((label) => ({
      label,
      volume: null,
      deltaPercent: null,
      color: 'laranja',
    })),
    comparativo90d: {
      semTratamento90d: null,
      comTratamento90d: null,
      ganhoCm3: null,
      variacaoSemTratamento: null,
      variacaoComTratamento: null,
    },
    orrLiteratura: null,
    pfsMedianoMeses: null,
    osMedianoMeses: null,
    orgaosRisco: [],
    monitoramento: [],
    parametrosEstimados: [],
    parametrosIndividualizados: [],
    confidenceBreakdown: [],
    sensitivityAnalysis: [],
    uncertaintySources: [],
  };
}

function withTimeout<T>(promise: Promise<T>, timeoutMs: number, message: string): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = window.setTimeout(() => reject(new Error(message)), timeoutMs);
    promise.then(resolve, reject).finally(() => window.clearTimeout(timer));
  });
}

function buildSummary(
  appliedTreatments: SimulationTreatment[],
  perfilTumoral: CancerProfile,
  latestSimulation: SimulationTrajectoryApi | null,
): SimulationSummary {
  const empty = emptySimulationSummary(perfilTumoral);
  if (
    !appliedTreatments.length
    || latestSimulation?.audit_status !== 'passed'
    || latestSimulation.result_summary?.version !== SAFE_REPORT_SUMMARY_VERSION
  ) {
    return empty;
  }

  return {
    ...empty,
    ...latestSimulation.result_summary,
    perfilTumoral: latestSimulation.result_summary.perfilTumoral || perfilTumoral,
    resultAvailable: true,
  };
}

/* Resultados preditivos são consumidos exclusivamente do resumo persistido e auditado no backend. */

export function EnsaioInSilico() {
  const { id } = useParams();
  const location = useLocation();
  const { pacienteId, iniciarSimulacao } = useSessaoSimulacao();
  const [paciente, setPaciente] = useState<Paciente | null>(null);
  const [documentos, setDocumentos] = useState<DocumentoPacienteApi[]>([]);
  const [carregandoPaciente, setCarregandoPaciente] = useState(true);
  const [erroPaciente, setErroPaciente] = useState('');
  const preSimulacaoConfirmada = Boolean((location.state as { preSimulacaoConfirmada?: boolean } | null)?.preSimulacaoConfirmada);
  const gateSimulacao = useMemo(() => paciente ? avaliarGateSimulacao(paciente, documentos) : null, [paciente, documentos]);
  const podeExibirResultados = Boolean(
    gateSimulacao?.botaoHabilitado && (gateSimulacao.estado === 3 || preSimulacaoConfirmada),
  );

  useEffect(() => {
    if (!id) {
      const timer = window.setTimeout(() => {
        setPaciente(null);
        setCarregandoPaciente(false);
        setErroPaciente('Paciente não informado para iniciar a simulação.');
      }, 0);
      return () => window.clearTimeout(timer);
    }

    let cancelado = false;
    const loadingTimer = window.setTimeout(() => {
      setCarregandoPaciente(true);
      setErroPaciente('');
    }, 0);

    withTimeout(
      Promise.all([
        getPatient(id),
        listPatientDocuments(id).catch(() => [] as DocumentoPacienteApi[]),
      ]),
      15_000,
      'O carregamento do Gêmeo Digital excedeu o tempo limite. Verifique a conexão com o backend e tente novamente.',
    )
      .then(([dados, docs]) => {
        if (!cancelado) {
          setPaciente(dados);
          setDocumentos(docs);
        }
      })
      .catch((error) => {
        if (!cancelado) {
          setPaciente(null);
          setErroPaciente(error instanceof Error ? error.message : 'Paciente não encontrado para iniciar a simulação.');
        }
      })
      .finally(() => {
        window.clearTimeout(loadingTimer);
        if (!cancelado) setCarregandoPaciente(false);
      });

    return () => {
      cancelado = true;
      window.clearTimeout(loadingTimer);
    };
  }, [id]);

  useEffect(() => {
    if (id && paciente && podeExibirResultados && pacienteId !== id) iniciarSimulacao(id);
  }, [id, paciente, pacienteId, podeExibirResultados, iniciarSimulacao]);

  if (!id || carregandoPaciente || !paciente) {
    return (
      <MainLayout withSidebar>
        <div className="tela-carregamento">
          {carregandoPaciente ? (
            <p>Carregando Gêmeo Digital do paciente...</p>
          ) : !paciente ? (
            <>
              <p>{erroPaciente || 'Paciente não encontrado para iniciar a simulação.'}</p>
              <Link to="/pacientes">Voltar para pacientes</Link>
            </>
          ) : (
            <p>Preparando Gêmeo Digital do paciente...</p>
          )}
        </div>
      </MainLayout>
    );
  }

  if (!gateSimulacao || !podeExibirResultados) {
    return <TelaGateSimulacao paciente={paciente} gate={gateSimulacao} />;
  }

  if (pacienteId !== id) {
    return (
      <MainLayout withSidebar>
        <div className="tela-carregamento">
          <p>Preparando Gêmeo Digital do paciente...</p>
        </div>
      </MainLayout>
    );
  }

  return <EnsaioInSilicoConteudo paciente={paciente} documentos={documentos} />;
}

function TelaGateSimulacao({ paciente, gate }: { paciente: Paciente; gate: AvaliacaoGateSimulacao | null }) {
  const [estadoTratamentos, setEstadoTratamentos] = useState<{
    pacienteId: string;
    tratamentos: SimulationTreatment[];
    carregando: boolean;
    erro: string;
  }>(() => ({
    pacienteId: paciente.id,
    tratamentos: [],
    carregando: true,
    erro: '',
  }));

  useEffect(() => {
    let cancelado = false;
    listPatientSimulationTreatments(paciente.id)
      .then((library) => {
        if (!cancelado) {
          setEstadoTratamentos({
            pacienteId: paciente.id,
            tratamentos: library.treatments || [],
            carregando: false,
            erro: '',
          });
        }
      })
      .catch((error) => {
        if (!cancelado) {
          setEstadoTratamentos({
            pacienteId: paciente.id,
            tratamentos: [],
            carregando: false,
            erro: error instanceof Error ? error.message : 'Não foi possível carregar hipóteses terapêuticas.',
          });
        }
      });
    return () => {
      cancelado = true;
    };
  }, [paciente.id]);

  const estadoPacienteAtual = estadoTratamentos.pacienteId === paciente.id;
  const tratamentosPreview = estadoPacienteAtual ? estadoTratamentos.tratamentos : [];
  const carregandoTratamentos = !estadoPacienteAtual || estadoTratamentos.carregando;
  const erroTratamentos = estadoPacienteAtual ? estadoTratamentos.erro : '';

  if (!gate) {
    return (
      <MainLayout withSidebar>
        <div className="tela-carregamento">
          <p>Não foi possível avaliar os pré-requisitos da simulação.</p>
          <Link to={`/pacientes/${paciente.id}`}>Voltar ao perfil</Link>
        </div>
      </MainLayout>
    );
  }

  const pendencias = [
    ...gate.camposClinicosFaltantes,
    ...gate.bloqueios,
    ...gate.gruposUniversais.filter((item) => item.status !== 'presente').map((item) => item.titulo),
    ...gate.requisitosModalidade.filter((item) => item.status !== 'presente').map((item) => item.titulo),
    ...gate.requisitosTumor.filter((item) => item.status !== 'presente').map((item) => item.titulo),
  ].slice(0, 8);

  return (
    <MainLayout withSidebar>
      <div className="pagina-ensaio pagina-ensaio--bloqueada">
        <IndicadorConfiancaSimulacao gate={gate} />
        <section className={`ensaio-gate-bloqueado ensaio-gate-bloqueado--${gate.zonaConfianca}`}>
          <span>{gate.estadoRotulo}</span>
          <h1>{gate.estado === 2 ? 'Revisão pré-simulação obrigatória' : 'Simulação bloqueada por segurança clínica'}</h1>
          <p>
            {gate.estado === 2
              ? 'Os mínimos permitem uma simulação com confiança parcial, mas o médico precisa revisar os parâmetros estimados antes de abrir o Gêmeo Digital.'
              : 'O Gêmeo Digital não deve exibir resultados enquanto os dados clínicos obrigatórios, exames mínimos ou bloqueios de incompatibilidade não forem resolvidos.'}
          </p>
          {pendencias.length ? (
            <div className="ensaio-gate-bloqueado__lista">
              {pendencias.map((item) => <strong key={item}>{item}</strong>)}
            </div>
          ) : null}
          <Link to={`/pacientes/${paciente.id}`}>Revisar perfil e pré-requisitos</Link>
        </section>
        <section className="ensaio-gate-bloqueado__tratamentos">
          <div className="ensaio-gate-bloqueado__tratamentos-cabecalho">
            <span>Biblioteca terapêutica</span>
            <h2>Hipóteses disponíveis para o tipo tumoral</h2>
            <p>
              Prévia somente leitura. A aplicação no Gêmeo Digital permanece bloqueada até os pré-requisitos clínicos serem resolvidos.
            </p>
          </div>
          {tratamentosPreview.length ? (
            <SimulationToolbox
              treatments={tratamentosPreview}
              appliedIds={[]}
              onApply={() => undefined}
              perfilLabel={getCancerLabel(getCancerProfile(paciente))}
              disabled
            />
          ) : (
            <p className="ensaio-gate-bloqueado__tratamentos-vazio">
              {carregandoTratamentos ? 'Carregando hipóteses terapêuticas...' : erroTratamentos || 'Nenhuma hipótese terapêutica disponível para este cadastro.'}
            </p>
          )}
        </section>
      </div>
    </MainLayout>
  );
}

function IndicadorConfiancaSimulacao({ gate }: { gate: AvaliacaoGateSimulacao }) {
  const pendencias = [
    ...gate.camposClinicosFaltantes,
    ...gate.gruposUniversais.filter((item) => item.status !== 'presente').map((item) => item.titulo),
    ...gate.requisitosModalidade.filter((item) => item.status !== 'presente').map((item) => item.titulo),
  ].slice(0, 4);

  return (
    <section className={`ensaio-confianca ensaio-confianca--${gate.zonaConfianca}`}>
      <div>
        <span>{gate.estadoRotulo}</span>
        <strong>{gate.confiancaRotulo}</strong>
      </div>
      <p>{gate.confiancaDescricao}</p>
      <div className="ensaio-confianca__dados">
        <span>BSA {gate.bsa ? `${gate.bsa.toFixed(2)} m²` : 'ausente'}</span>
        <span>CrCl {gate.clearanceCreatinina ? `${gate.clearanceCreatinina.toFixed(0)} mL/min` : 'ausente'}</span>
        {pendencias.length ? <span>Pendências: {pendencias.join(', ')}</span> : <span>Sem pendência crítica no gate atual</span>}
      </div>
    </section>
  );
}

function EnsaioInSilicoConteudo({ paciente, documentos }: { paciente: Paciente; documentos: DocumentoPacienteApi[] }) {
  const {
    tratamentosAplicados: appliedTreatments,
    setTratamentosAplicados: setAppliedTreatments,
    mensagem: message,
    setMensagem: setMessage,
    arrastandoSobreBoneco: isDragOver,
    setArrastandoSobreBoneco: setIsDragOver,
    recalculando: recalculating,
    setRecalculando: setRecalculating,
    modalClinico,
    setModalClinico,
  } = useSessaoSimulacao();

  const refPDF = useRef<HTMLDivElement>(null);
  const gateSimulacao = useMemo(() => avaliarGateSimulacao(paciente, documentos), [paciente, documentos]);
  const [digitalTwin, setDigitalTwin] = useState<DigitalTwinApi | null>(null);
  const [latestSimulation, setLatestSimulation] = useState<SimulationTrajectoryApi | null>(null);
  const [simulationHistory, setSimulationHistory] = useState<SimulationTrajectoryApi[]>([]);
  const [tratamentosDisponiveis, setTratamentosDisponiveis] = useState<SimulationTreatment[]>([]);
  const [carregandoTratamentos, setCarregandoTratamentos] = useState(true);
  const [modalProtocoloPersonalizado, setModalProtocoloPersonalizado] = useState(false);
  const [erroSimulacao, setErroSimulacao] = useState('');
  const perfilTumoral = digitalTwin?.clinicalProfile.cancerGroup || getCancerProfile(paciente);

  useEffect(() => {
    let cancelado = false;
    setErroSimulacao('');
    setCarregandoTratamentos(true);
    Promise.all([
      getPatientDigitalTwin(paciente.id),
      listPatientSimulationTreatments(paciente.id),
      listPatientSimulationHistory(paciente.id).catch(() => [] as SimulationTrajectoryApi[]),
    ])
      .then(([twin, library, history]) => {
        if (cancelado) return;
        setDigitalTwin(twin);
        const latest = twin.latestSimulation || history[0] || null;
        setLatestSimulation(latest);
        setSimulationHistory(history.length ? history : latest ? [latest] : []);
        setTratamentosDisponiveis(library.treatments);
        setCarregandoTratamentos(false);
        setAppliedTreatments((current) => current.filter((item) => library.treatments.some((available) => available.id === item.id)));
      })
      .catch((error) => {
        if (!cancelado) {
          setErroSimulacao(error instanceof Error ? error.message : 'Não foi possível carregar o Gêmeo Digital real.');
          setTratamentosDisponiveis([]);
          setCarregandoTratamentos(false);
        }
      });
    return () => {
      cancelado = true;
    };
  }, [paciente.id, setAppliedTreatments]);

  const appliedIds = useMemo(
    () => appliedTreatments.map((item) => item.id),
    [appliedTreatments],
  );
  const treatmentConflictReasons = useMemo(
    () => Object.fromEntries(
      tratamentosDisponiveis
        .filter((item) => !appliedIds.includes(item.id))
        .map((item) => [item.id, treatmentConflictReason(appliedTreatments, item)] as const)
        .filter(([, reason]) => Boolean(reason)),
    ),
    [appliedIds, appliedTreatments, tratamentosDisponiveis],
  );
  const codigosSimulados = useMemo(() => {
    const used = asRecord(latestSimulation?.parameters_used);
    const projection = asRecord(used.treatmentProjection);
    const selected = Array.isArray(projection.selected) ? projection.selected : [];
    return selected
      .map((item) => String(asRecord(item).code || asRecord(item).id || ''))
      .filter(Boolean)
      .sort();
  }, [latestSimulation]);
  const tratamentosCorrespondem = appliedIds.length > 0 && appliedIds.slice().sort().join('|') === codigosSimulados.join('|');
  const simulacaoPendente = appliedIds.length > 0 && !tratamentosCorrespondem;
  const temResultadoAuditado = Boolean(
    tratamentosCorrespondem
    && latestSimulation?.audit_status === 'passed'
    && latestSimulation.result_summary?.version === SAFE_REPORT_SUMMARY_VERSION,
  );
  const relatorioPermitido = Boolean(temResultadoAuditado && latestSimulation?.report_allowed);

  const summary = useMemo(
    () => buildSummary(appliedTreatments, perfilTumoral, tratamentosCorrespondem ? latestSimulation : null),
    [appliedTreatments, perfilTumoral, tratamentosCorrespondem, latestSimulation],
  );
  const lifecycle = useMemo(
    () => buildDigitalTwinLifecycle({ documentos, digitalTwin, simulations: simulationHistory }),
    [documentos, digitalTwin, simulationHistory],
  );
  const interpretacaoPaciente = useMemo(
    () => buildPatientSpecificSimulationInterpretation({ paciente, tratamentos: appliedTreatments, summary }),
    [appliedTreatments, paciente, summary],
  );
  const ultimaSimulacaoSalvaEm = latestSimulation?.created_at
    ? new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' }).format(new Date(latestSimulation.created_at))
    : null;

  const relatorioPerfilTumoral = {
    cpnpc: {
      nome: 'CPNPC / NSCLC',
      contexto: 'Em câncer de pulmão não pequenas células, a simulação prioriza o equilíbrio entre imunoterapia, quimioterapia, terapia alvo e biomarcadores como PD-L1, EGFR, NLR, LDH e ctDNA.',
      foco: 'Validar se a combinação favorece controle tumoral sem elevar toxicidade pulmonar, hepática ou hematológica.',
      monitoramento: ['PD-L1 e perfil molecular quando disponíveis', 'NLR, LDH e PCR como tendência inflamatória', 'Hemograma, ALT, AST e sintomas respiratórios', 'Confirmação iRECIST quando houver progressão radiológica duvidosa'],
    },
    melanoma: {
      nome: 'Melanoma',
      contexto: 'Em melanoma, o relatório diferencia estratégias de checkpoint imune e terapia alvo BRAF/MEK, considerando LDH, TMB, BRAF V600, ECOG e sinais de toxicidade imune.',
      foco: 'Comparar resposta rápida por alvo molecular com resposta imune mais sustentada, mantendo vigilância para eventos autoimunes.',
      monitoramento: ['BRAF V600 quando houver terapia alvo', 'LDH e volume tumoral como tendência de carga de doença', 'ECOG, fadiga, pele, diarreia e enzimas hepáticas', 'Reavaliação de pseudoprogressão quando a clínica permanece estável'],
    },
    renal: {
      nome: 'Carcinoma renal',
      contexto: 'Em carcinoma renal, a simulação avalia combinações de imunoterapia e inibidores de tirosina quinase, com atenção especial à função renal, hipertensão, PCR e toxicidade gastrointestinal.',
      foco: 'Estimar a janela terapêutica entre resposta tumoral, toxicidade renal/metabólica e tolerância ao protocolo.',
      monitoramento: ['Creatinina, ureia e pressão arterial', 'PCR, LDH e sintomas sistêmicos', 'Diarreia, fadiga, lipase e função hepática', 'Ajuste de dose quando toxicidade ultrapassa o baseline individual'],
    },
    todos: {
      nome: 'Perfil oncológico',
      contexto: 'A simulação usa um perfil oncológico geral quando o diagnóstico não permite classificação automática.',
      foco: 'Combinar resposta esperada, risco de toxicidade e necessidade de novos exames antes da decisão.',
      monitoramento: ['NLR, LDH e PCR', 'ALT, AST, lipase e hemograma', 'Sintomas diários e ECOG', 'Reavaliação de imagem quando houver divergência clínico-radiológica'],
    },
  };

  const rotuloRisco: Record<string, string> = {
    baixo: 'Baixo',
    medio: 'Médio',
    alto: 'Alto',
  };

  const agoraRelatorio = latestSimulation?.created_at ? new Date(latestSimulation.created_at) : new Date();
  const dataAtualRelatorio = agoraRelatorio.toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
  const usuario = getUsuarioSessao();
  const codigoAutenticidade = latestSimulation?.result_checksum
    ? `ONC-${latestSimulation.result_checksum.slice(0, 12).toUpperCase()}`
    : hashRelatorio([paciente.id, dataAtualRelatorio, appliedTreatments.map((item) => item.id).join('|')].join('|'));

  const dadosRelatorio: DadosRelatorio = (() => {
    const relatorio = relatorioPerfilTumoral[summary.perfilTumoral as keyof typeof relatorioPerfilTumoral] || relatorioPerfilTumoral.todos;
    const janelaTerapeutica = summary.therapeuticWindow || 'Não disponível';
    const bsaCalculado = asNumber(digitalTwin?.parameters?.BSA?.value ?? paciente.bsa);
    const crclCalculado = asNumber(digitalTwin?.parameters?.CrCl?.value);
    return {
      titulo: `Ensaio In Silico - ${relatorio.nome}`,
      dataGeracao: dataAtualRelatorio,
      paciente: {
        nome: paciente.nomeCompleto,
        id: `#${paciente.id}`,
        diagnostico: paciente.diagnostico,
        estagio: paciente.estagio,
        protocoloAtual: paciente.protocolo,
        scoreRisco: paciente.scoreRisco,
        idade: paciente.idade,
        cpf: paciente.cpf,
        dataDiagnostico: paciente.dataDiagnostico,
        intencaoTerapeutica: paciente.intencaoTerapeutica,
        linhaTratamento: paciente.linhaTratamento,
        bsa: bsaCalculado,
        crcl: crclCalculado,
      },
      contextoOncologico: {
        descricao: relatorio.contexto,
        objetivo: relatorio.foco,
        resumoSimulacao: 'A simulação integra dados clínicos, biomarcadores e histórico recente para produzir trajetórias matemáticas com incerteza explícita. Parte dos cálculos usa fórmulas clínicas conhecidas, mas o Gêmeo Digital composto é um modelo computacional exploratório, não uma calculadora oficial validada. Não estima ORR individual nem substitui avaliação clínica ou radiológica.',
        diferencaVolumeModelada: summary.beneficio,
        escoreToxicidade: summary.toxicidade,
        riscoInteracao: summary.interacao,
      },
      resumoExecutivo: {
        resumo: interpretacaoPaciente.sinteseClinica,
        dadosUsados: [
          `${lifecycle.evolucao.examesUsados} documento(s) clínico(s) considerados`,
          `${lifecycle.evolucao.simulacoes} simulação(ões) persistida(s) no histórico`,
          `Versão do modelo: ${lifecycle.evolucao.versaoModelo}`,
          `Seed: ${latestSimulation?.simulation_seed ?? 'Não disponível'}`,
        ],
        incerteza: summary.confiancaModelo || lifecycle.confianca.nivel,
        limitacoes: [
          ...lifecycle.confianca.motivos,
          ...(summary.uncertaintySources || []),
        ].slice(0, 6),
        hipoteseSimulada: appliedTreatments.map((item) => item.nome).join(', ') || 'Nenhum cenário terapêutico aplicado',
        beneficioPotencial: summary.resultAvailable
          ? `${summary.comparativo90d?.ganhoCm3 ?? 'Não disponível'} cm³ de diferença entre os cenários (sem − com) em 90 dias; contraste normalizado de ${summary.beneficio}% (${interpretacaoPaciente.statusComparacao})`
          : 'Não disponível antes da simulação auditada',
        riscoToxicidade: summary.resultAvailable
          ? `${summary.toxicidade}/100 no escore interno de toxicidade`
          : 'Não disponível antes da simulação auditada',
      },
      itensAplicados: appliedTreatments.map(item => ({
        item: item.nome,
        categoria: item.categoria,
        risco: rotuloRisco[item.risco],
        biomarcadores: item.biomarcadores.join(', ') || 'Não informado',
      })),
      racionalTratamentos: {
        tipoTerapia: appliedTreatments.some(item => item.descricao.includes('Anti-') || item.nome.includes('mabe') || item.nome.includes('lumabe') || item.nome.includes('zumabe')) ? 'Imunoterapia aplicada' : 'Tratamentos aplicados',
        objetivo: summary.pseudoProgressionApplicable
          ? 'Explorar a dinâmica tumor-imune e a toxicidade do regime selecionado, sem inferir conduta automática.'
          : 'Explorar a dinâmica tumoral e a toxicidade do regime selecionado, sem inferir conduta automática.',
        detalhes: appliedTreatments.map(item => ({
          nome: item.nome,
          indicacao: item.indicacao,
          tempoEfeito: item.tempoEfeito,
          indicacaoSimulada: item.indicacao,
        })),
      },
      interpretacaoMecanistica: {
        analise: interpretacaoPaciente.leituraComparativa,
        curvaDias: summary.volumeMethodology || 'A curva representa um estado volumétrico matemático e não equivale à classificação RECIST 1.1.',
      },
      seguranca: {
        nivelInteracao: summary.interacao,
        descricaoInteracao: summary.alerta,
        alertaMonitoramento: summary.alerta,
        resumoToxicidade: `${summary.toxicityScoreDefinition || 'Escore interno de toxicidade do modelo (0-100).' } Valor calculado: ${summary.toxicidade}/100; classificação interna de interação: ${summary.interacao.toLowerCase()}.`,
      },
      biomarcadores: {
        itens: relatorio.monitoramento.filter((item) => summary.pseudoProgressionApplicable || !/irecist|pseudoprogress/i.test(item)),
        raciocinoEspecifico: `Para ${relatorio.nome}, os biomarcadores e exames devem ser interpretados de acordo com o regime realmente selecionado, o subtipo tumoral e sua evolução temporal. Valores isolados não confirmam resposta ou progressão.`,
        alertaProgressao: summary.pseudoProgressionApplicable
          ? 'Em imunoterapia, eventual progressão não confirmada deve ser revisada pelo médico e pelo radiologista segundo RECIST 1.1/iRECIST; o PPI não confirma iUPD ou iCPD.'
          : 'Sem imunoterapia ativa, o PPI não se aplica. Progressão e resposta exigem revisão radiológica e clínica.',
        leituraModelo: summary.pseudoProgressionApplicable
          ? 'Correlacionar a trajetória com sintomas, hemograma, função hepática, função endócrina e eventos adversos imuno-relacionados conforme o protocolo.'
          : 'Correlacionar a trajetória com sintomas, exame físico, hemograma, função renal/hepática e toxicidades específicas do protocolo.',
      },
      recomendacao: {
        condutaImediata: interpretacaoPaciente.pontosParaRevisao[0] || summary.recomendacao,
        notaDivergencia: summary.pseudoProgressionApplicable
          ? 'Se houver divergência clínico-radiológica durante imunoterapia, revisar as lesões-alvo, não-alvo e novas lesões. iRECIST prevê confirmação de iUPD em nova avaliação, usualmente em 4-8 semanas quando o paciente está clinicamente estável; o sistema não determina sozinho continuidade terapêutica.'
          : 'A trajetória do modelo não classifica resposta ou progressão. Correlacionar com RECIST 1.1, novas lesões, sintomas, exame físico e julgamento da equipe assistencial.',
      },
      interpretacaoPaciente,
      simulacaoClinica: {
        modelo: 'EDO tumor-imune (T, M, I; V=T+M), módulo PPI condicional à imunoterapia, Filtro de Kalman Estendido e Monte Carlo (1.000 trajetórias)',
        confiancaModelo: summary.confiancaModelo,
        parametrosIndividualizados: summary.parametrosIndividualizados || [],
        parametrosEstimados: summary.parametrosEstimados || [],
        beneficio: summary.beneficio,
        toxicidade: summary.toxicidade,
        orrLiteratura: summary.orrLiteratura,
        pfsMedianoMeses: summary.pfsMedianoMeses,
        osMedianoMeses: summary.osMedianoMeses,
        literatureEvidenceNote: summary.literatureEvidenceNote,
        janelaTerapeutica,
        comparacaoTerapeuticaStatus: summary.therapeuticComparisonStatus,
        beneficioDefinicao: summary.therapeuticBenefitDefinition,
        toxicidadeDefinicao: summary.toxicityScoreDefinition,
        volumeMetodologia: summary.volumeMethodology,
        contrafactualMetodo: summary.counterfactualMethod,
        confiancaInterpretacao: summary.confidenceInterpretation,
        projecao90d: summary.tumor90dValores?.map((item) => ({
          label: item.label,
          volume: item.volume,
          deltaPercent: item.deltaPercent,
        })) || [],
        comparativo90d: summary.comparativo90d,
        orgaosRisco: summary.orgaosRisco || [],
        monitoramento: summary.monitoramento || [],
        narrativaClinica: summary.narrativaIa || summary.previsao,
        narrativaPapel: summary.narrativeRole,
        pseudoprogressao: {
          aplicavel: summary.pseudoProgressionApplicable === true,
          indice: summary.pseudoProgressionIndex ?? null,
          classificacao: summary.pseudoProgressionClassification || 'Padrão indeterminado',
          confianca: summary.pseudoProgressionConfidence || 'não informada',
          justificativa: summary.pseudoProgressionJustification || 'Avaliação de pseudoprogressão ainda não disponível para esta simulação.',
          volumeTumoralViavel: summary.viableTumorVolume90d ?? null,
          volumeInflamatorio: summary.inflammatoryVolume90d ?? null,
          volumeObservado: summary.observedVolume90d ?? null,
          deltas: {
            tumorViavel: summary.pseudoProgressionDeltas?.viableTumorPercent ?? null,
            inflamatorio: summary.pseudoProgressionDeltas?.inflammatoryPercent ?? null,
            observado: summary.pseudoProgressionDeltas?.observedPercent ?? null,
            ctDna: summary.pseudoProgressionDeltas?.ctDnaPercent ?? null,
          },
        },
        distribuicoes: {
          tumorViavel: summary.predictionDistributions?.viableTumor,
          massaInflamatoria: summary.predictionDistributions?.inflammatoryMass,
          volumeObservado: summary.predictionDistributions?.observedVolume,
          toxicidade: summary.predictionDistributions?.toxicity,
          beneficioTerapeutico: summary.predictionDistributions?.therapeuticBenefit,
          ppi: summary.predictionDistributions?.ppi,
        },
        auditoria: {
          status: latestSimulation?.audit_status || 'Não disponível',
          engineVersion: latestSimulation?.engine_version || 'Não disponível',
          seed: String(latestSimulation?.simulation_seed ?? 'Não disponível'),
          fingerprint: latestSimulation?.input_fingerprint || 'Não disponível',
          checksum: latestSimulation?.result_checksum || 'Não disponível',
        },
      },
      limitesModelo: 'Este relatório é uma simulação computacional exploratória, não validada para diagnosticar, predizer eficácia clínica individual ou prescrever tratamento. Fórmulas clínicas conhecidas podem ser usadas como entradas ou componentes, mas o modelo composto, o PPI, a decomposição tumor/inflamação e a comparação volumétrica não são calculadoras oficiais de decisão clínica. Volumes modelados não equivalem automaticamente a RECIST 1.1. O escore de toxicidade não é probabilidade nem graduação CTCAE. Sem dose, via, calendário e datas de ciclo individualizadas, análises PK/PD e de toxicidade permanecem limitadas. Todos os resultados exigem revisão do oncologista e, para imagem, do radiologista responsável.',
      checklistValidacaoMedica: [
        'Conferi identificação, diagnóstico, estadiamento, ECOG, intenção e linha terapêutica.',
        'Conferi valores, unidades, datas e trechos dos exames de origem usados pelo modelo.',
        'Avaliei plausibilidade clínica dos parâmetros individualizados e das estimativas populacionais.',
        'Revisei intervalos de incerteza, completude dos dados e limitações declaradas.',
        'Revisei toxicidades, função orgânica, contraindicações e interações relevantes ao cenário.',
        'Confirmei que a trajetória de imagem não foi interpretada automaticamente como RECIST/iRECIST.',
        'Comparei o resultado com diretrizes institucionais e evidências aplicáveis ao caso.',
        'Registrei minha decisão clínica independente; a simulação foi usada apenas como apoio.',
      ],
      paginaAtual: 1,
      totalPaginas: 8,
      baseConceitual: 'Motor: EDO + Filtro de Kalman Estendido + Monte Carlo. Linguagem de apoio à decisão, sem substituir avaliação clínica.',
      assinatura: {
        medicoNome: usuario?.name || 'Médico responsavel',
        crm: usuario?.crm || 'CRM não informado',
        especialidade: usuario?.specialty || 'Oncologia clínica',
        instituicao: usuario?.institution || '',
        dataHoraExtenso: dataPorExtenso(agoraRelatorio),
        codigoAutenticidade,
      },
    };
  })();

  const tituloModal = modalClinico === 'aviso' ? 'Aviso de Segurança Clínica' : 'Revisão Clínica';
  const [relatorioVisivel, setRelatorioVisivel] = useState(false);
  const temTratamentos = appliedTreatments.length > 0;

  async function registrarRelatorio(status: 'rascunho' | 'finalizado') {
    const simulationId = latestSimulation?.id != null ? String(latestSimulation.id) : `local-${codigoAutenticidade}`;
    return persistirRelatorio({
      id: `sim-${simulationId}`,
      titulo: dadosRelatorio.titulo,
      pacienteId: paciente.id,
      paciente: paciente.nomeCompleto,
      periodo: dadosRelatorio.dataGeracao,
      autor: usuario?.name || 'Profissional logado',
      status,
      atualizadoEm: new Date().toLocaleDateString('pt-BR'),
      origem: 'simulacao',
      simulationId,
      checksum: latestSimulation?.result_checksum || codigoAutenticidade,
      modelVersion: latestSimulation?.engine_version || 'Não disponível',
      generatedAt: latestSimulation?.created_at || new Date().toISOString(),
      auditSnapshot: latestSimulation?.audit_result || {},
    });
  }

  async function handleAlternarRelatorio() {
    if (!relatorioPermitido) return;
    if (!relatorioVisivel) {
      try {
        await registrarRelatorio('rascunho');
        setMessage('Relatório gerado e persistido como rascunho no banco local.');
      } catch (error) {
        setErroSimulacao(error instanceof Error ? error.message : 'Não foi possível persistir o relatório.');
        return;
      }
    }
    setRelatorioVisivel((atual) => !atual);
  }

  async function handleExportarPDF() {
    if (!relatorioPermitido) {
      const auditErrors = latestSimulation?.audit_result?.errors || [];
      setErroSimulacao(auditErrors.length
        ? `Relatório bloqueado pela auditoria: ${auditErrors.join(' ')}`
        : 'Execute e valide a simulação atual antes de gerar o relatório.');
      return;
    }
    const exportado = await exportarRelatorioParaPDF(refPDF, paciente.nomeCompleto);
    if (!exportado) {
      setErroSimulacao('Não foi possível montar o relatório para exportação. Abra o relatório detalhado e tente novamente.');
      return;
    }
    try {
      await registrarRelatorio('finalizado');
      setMessage('PDF exportado e relatório finalizado persistido no banco local.');
    } catch (error) {
      setErroSimulacao(error instanceof Error ? error.message : 'O PDF foi exportado, mas não foi possível persistir o registro do relatório.');
    }
  }

  async function executarSimulacaoReal(tratamentos: SimulationTreatment[], mensagemSucesso: string) {
    setRecalculating(true);
    setErroSimulacao('');
    try {
      const row = await runPatientSimulation(paciente.id, {
        treatmentCodes: tratamentos.map((item) => item.id),
        n: 1000,
        horizonDays: 168,
        stepHours: 12,
      });
      setLatestSimulation(row);
      const twin = await getPatientDigitalTwin(paciente.id);
      setDigitalTwin(twin);
      const history = await listPatientSimulationHistory(paciente.id).catch(() => [row]);
      setSimulationHistory(history.length ? history : [row]);
      setMessage(mensagemSucesso);
    } catch (error) {
      const messageText = error instanceof Error ? error.message : 'Não foi possível recalcular o Gêmeo Digital.';
      setErroSimulacao(messageText);
      setMessage(messageText);
    } finally {
      setRecalculating(false);
    }
  }

  function applyTreatment(treatment: SimulationTreatment) {
    if (treatment.simulatable === false || treatment.eligible === false) {
      const reason = treatment.simulationBlockReason || 'Este protocolo exige revisão clínica antes de alimentar a simulação.';
      setErroSimulacao(reason);
      setMessage(reason);
      return;
    }
    if (appliedTreatments.some((item) => item.id === treatment.id)) {
      setMessage(`${treatment.nome} já está aplicado nesta simulação.`);
      return;
    }
    const conflict = treatmentConflictReason(appliedTreatments, treatment);
    if (conflict) {
      setErroSimulacao(conflict);
      setMessage(conflict);
      return;
    }
    setErroSimulacao('');
    const next = [...appliedTreatments, treatment];
    setAppliedTreatments(next);
    setMessage(`${next.length} tratamento(s) prontos para simulação. Clique em Executar e salvar simulação para calcular EDO, Monte Carlo e gerar a narrativa clínica.`);
  }

  /* Captura o evento de soltar (drop) sobre o boneco.
     Lê o ID do tratamento que foi arrastado via dataTransfer
     e chama applyTreatment se encontrar o item correspondente. */
  function handleDrop(event: DragEvent<HTMLElement>) {
    event.preventDefault();
    const treatmentId = event.dataTransfer.getData('application/gemeo-treatment');
    const treatment = tratamentosDisponiveis.find((item) => item.id === treatmentId);
    setIsDragOver(false);
    if (treatment) applyTreatment(treatment);
  }

  /* Simula um "recálculo manual" — exibe o estado de loading por 520ms
     antes de atualizar a mensagem. O buildSummary já é reativo, então
     o recálculo visual é apenas estético. */
  function handleRecalculate() {
    if (!appliedTreatments.length || recalculating) return;
    void executarSimulacaoReal(appliedTreatments, 'Simulação executada, auditada e salva com narrativa clínica assistida por IA.');
  }

  /* Remove um tratamento individual da simulação pelo ID.
     O summary é recalculado automaticamente pelo useMemo. */
  function removeTreatment(idToRemove: string) {
    const itemRemovido = appliedTreatments.find((item) => item.id === idToRemove);
    const next = appliedTreatments.filter((item) => item.id !== idToRemove);
    setAppliedTreatments(next);
    setMessage(itemRemovido
      ? `${itemRemovido.nome} removido. Execute a simulação para recalcular o protocolo atualizado.`
      : 'Tratamento removido. Execute a simulação para recalcular.');
  }

  return (
    <MainLayout withSidebar>
      <div className="pagina-ensaio">
        <IndicadorConfiancaSimulacao gate={gateSimulacao} />
        <DigitalTwinLifecycle lifecycle={lifecycle} />
        {erroSimulacao ? (
          <div className="ensaio-alerta-backend" role="alert">{erroSimulacao}</div>
        ) : null}

        {/* Grade principal — 3 colunas ocupam todo o espaço restante */}
        <section className="ensaio-carcaca">
          <div className="ensaio-coluna-esquerda">
            <SimulationToolbox
              treatments={tratamentosDisponiveis}
              appliedIds={appliedIds}
              blockedReasons={treatmentConflictReasons}
              onApply={applyTreatment}
              perfilLabel={getCancerLabel(perfilTumoral)}
              loading={carregandoTratamentos}
              onCreateCustom={() => setModalProtocoloPersonalizado(true)}
            />
            <SimulationActions
              temTratamentos={temTratamentos}
              recalculando={recalculating}
              relatorioVisivel={relatorioVisivel}
              simulacaoPendente={simulacaoPendente}
              relatorioPermitido={relatorioPermitido}
              ultimaSimulacaoSalvaEm={ultimaSimulacaoSalvaEm}
              onRecalculate={handleRecalculate}
              onAlternarRelatorio={handleAlternarRelatorio}
              onExportarPdf={handleExportarPDF}
            />
          </div>

          <VirtualPatient
            paciente={paciente}
            digitalTwin={digitalTwin}
            summary={summary}
            appliedTreatments={appliedTreatments}
            isDragOver={isDragOver}
            message={message}
            pending={simulacaoPendente}
            onDragOver={(event) => {
              event.preventDefault();
              setIsDragOver(true);
            }}
            onDragLeave={() => setIsDragOver(false)}
            onDrop={handleDrop}
            onRemove={removeTreatment}
            onClear={() => {
              setAppliedTreatments([]);
              setMessage('Simulação limpa. Arraste novos cenários terapêuticos para recomeçar.');
            }}
          />

          <SimulationResults
            paciente={paciente}
            appliedTreatments={appliedTreatments}
            summary={summary}
            relatorioVisivel={relatorioVisivel}
            onRelatorioVisivelChange={setRelatorioVisivel}
            onExportarPDF={handleExportarPDF}
            modalClinico={modalClinico}
            setModalClinico={setModalClinico}
              processing={recalculating}
              simulationPending={simulacaoPendente}
              hasSimulationResult={temResultadoAuditado}
              preSimulation={{
                dataQuality: digitalTwin?.confidence.DataQuality?.score ?? digitalTwin?.confidence.score ?? null,
                modelCompleteness: digitalTwin?.confidence.ModelCompleteness?.score ?? null,
                biomarkers: Object.entries(digitalTwin?.clinicalProfile.markers || {})
                  .filter(([, marker]) => marker.available)
                  .map(([key]) => key),
                estimatedParameters: digitalTwin?.confidence.estimatedParameters || [],
                limitations: digitalTwin?.biomarkerEngine && Array.isArray(digitalTwin.biomarkerEngine.missing)
                  ? digitalTwin.biomarkerEngine.missing.map(String)
                  : [],
              }}
          />
        </section>

        <CustomTreatmentModal
          open={modalProtocoloPersonalizado}
          patientId={paciente.id}
          profile={perfilTumoral}
          treatments={tratamentosDisponiveis}
          onClose={() => setModalProtocoloPersonalizado(false)}
          onCreated={(created) => {
            setTratamentosDisponiveis((current) => [created, ...current.filter((item) => item.id !== created.id)]);
            setMessage(created.simulatable
              ? `${created.nome} cadastrado como protocolo personalizado com aproximação matemática explícita.`
              : `${created.nome} cadastrado para revisão clínica; ainda não foi liberado para simulação.`);
          }}
        />

        {/* Modal de informações clínicas — aparece ao clicar nos botões da barra */}
        {modalClinico && (
          <div
            className="ensaio-modal-overlay"
            onClick={() => setModalClinico(null)}
          >
            <div
              className="ensaio-modal-painel"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="ensaio-modal-cabecalho">
                <strong>{tituloModal}</strong>
                <button
                  className="ensaio-modal-fechar"
                  onClick={() => setModalClinico(null)}
                  aria-label="Fechar"
                >
                  ✕
                </button>
              </div>
              <div className="ensaio-modal-corpo">
                {modalClinico === 'aviso' && (
                  <ClinicalSafetyNotice defaultOpen={true} />
                )}
                {modalClinico === 'revisao' && (
                  <ClinicalReviewPanel paciente={paciente} defaultOpen={true} />
                )}
              </div>
            </div>
          </div>
        )}
      </div>
      {relatorioPermitido ? <RelatorioPDFTemplate ref={refPDF} dados={dadosRelatorio} /> : null}
    </MainLayout>
  );
}


