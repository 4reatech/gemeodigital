import { type FormEvent, useEffect, useMemo, useState } from 'react';
import { ClinicalExamSections } from '../../components/ClinicalExamSections/ClinicalExamSections';
import { ClinicalDocumentViewerFromApi } from '../../components/ClinicalDocumentViewer/ClinicalDocumentViewer';
import { useNavigate, useParams } from 'react-router-dom';
import { Button } from '../../components/Button/Button';
import { Card } from '../../components/Card/Card';
import { FileUpload } from '../../components/FileUpload/FileUpload';
import { Input, Select, Textarea } from '../../components/Input/Input';
import { ClinicalValueReview } from '../../components/ClinicalValueReview/ClinicalValueReview';
import { MetricCard } from '../../components/MetricCard/MetricCard';
import { Modal } from '../../components/Modal/Modal';
import { StatusBadge } from '../../components/StatusBadge/StatusBadge';
import { Tabs } from '../../components/Tabs/Tabs';
import { MainLayout } from '../../layouts/MainLayout/MainLayout';
import { useSessaoSimulacao } from '../../contexts/SessaoSimulacaoContext';
import type { DocumentoPacienteApi, SintomaPacienteApi, TimelineEventApi, TimelineEventType, TimelineSeverity } from '../../utils/api';
import { createPatientSymptom, createPatientTimelineEvent, deletePatientDocument, getPatient, listPatientDocuments, listPatientSymptoms, listPatientTimeline, uploadPatientDocument } from '../../utils/api';
import { getLatestBiomarkers } from '../../utils/api';
import type { BiomarkerSnapshot } from '../../utils/api';
import { AVISO_ARQUIVO_INVALIDO, processarDocumentoClinico } from '../../utils/clinicalDocument';
import type { ProcessamentoClinicoValido } from '../../utils/clinicalDocument';
import {
  aplicarRevisaoAoProcessamento,
  criarItensRevisaoDeProcessamento,
  itemRequerAtencao,
  type ItemRevisaoClinica,
} from '../../utils/clinicalReview';
import { compararDocumentoComAnterior, secoesDoDocumento } from '../../utils/examComparison';
import {
  agruparDocumentosClinicos,
  calcularSaudePaciente,
  opcoesEvolucaoGrupo,
  serieValorGrupo,
} from '../../utils/patientHealth';
import { avaliarGateSimulacao, type ItemPrerequisitoSimulacao } from '../../utils/simulationGate';
import type { Paciente } from '../../types/paciente';
import './DetalhesPaciente.css';

const abas = [
  { id: 'dados', label: 'Dados e Exames' },
  { id: 'historico', label: 'Historico' },
  { id: 'sintomas', label: 'Sintomas diarios' },
  { id: 'upload', label: 'Upload exames' },
];

const sintomasDisponiveis = ['Fadiga', 'Nausea', 'Febre', 'Tosse', 'Diarreia', 'Dispneia', 'Dor abdominal', 'Prurido'];

type FiltroTimeline = 'ALL' | 'EXAMS' | 'SYMPTOMS' | 'ALERTS' | 'APPOINTMENTS' | 'CONDUCTS' | 'NOTES';

const filtrosTimeline: Array<{ id: FiltroTimeline; label: string; tipos: TimelineEventType[] | null }> = [
  { id: 'ALL', label: 'Todos', tipos: null },
  { id: 'EXAMS', label: 'Exames', tipos: ['EXAM', 'EXAM_UPLOAD'] },
  { id: 'SYMPTOMS', label: 'Sintomas', tipos: ['SYMPTOM'] },
  { id: 'ALERTS', label: 'Alertas', tipos: ['ALERT', 'RISK_UPDATE'] },
  { id: 'APPOINTMENTS', label: 'Consultas', tipos: ['APPOINTMENT'] },
  { id: 'CONDUCTS', label: 'Condutas', tipos: ['MEDICAL_CONDUCT'] },
  { id: 'NOTES', label: 'Notas', tipos: ['NOTE'] },
];

const rotulosTipoTimeline: Record<TimelineEventType, string> = {
  EXAM: 'Exame',
  EXAM_UPLOAD: 'Upload de exame',
  SYMPTOM: 'Sintoma',
  ALERT: 'Alerta',
  APPOINTMENT: 'Consulta',
  MEDICAL_CONDUCT: 'Conduta',
  RISK_UPDATE: 'Risco clinico',
  NOTE: 'Nota',
};

const rotulosSeveridade: Record<TimelineSeverity, string> = {
  NONE: '',
  LOW: 'Baixa',
  MODERATE: 'Moderada',
  HIGH: 'Alta',
  CRITICAL: 'Critica',
};

const rotulosOrigem = {
  SYSTEM: 'Sistema',
  PROFESSIONAL: 'Profissional',
  PATIENT: 'Paciente',
  IMPORTED: 'Importado',
} as const;

type TipoEntradaManual = 'hemograma' | 'bioquimica' | 'marcadores' | 'moleculares' | 'outros';

type CampoManual = {
  key: string;
  nome: string;
  unidade: string;
  tipoValor?: 'absoluto' | 'percentual' | 'texto';
  secao: string;
};

type ValorManual = {
  valor: string;
  unidade: string;
  referenciaMin: string;
  referenciaMax: string;
};

const secoesEntradaManual: Record<TipoEntradaManual, { titulo: string; campos: CampoManual[] }> = {
  hemograma: {
    titulo: 'Hemograma',
    campos: [
      { key: 'hemoglobina', nome: 'Hemoglobina', unidade: 'g/dL', secao: 'Hemograma' },
      { key: 'leucocitos', nome: 'Leucócitos', unidade: '/mm3', secao: 'Hemograma' },
      { key: 'neutrofilos_abs', nome: 'Neutrófilos (absoluto)', unidade: '/mm3', tipoValor: 'absoluto', secao: 'Hemograma' },
      { key: 'neutrofilos_pct', nome: 'Neutrófilos (%)', unidade: '%', tipoValor: 'percentual', secao: 'Hemograma' },
      { key: 'linfocitos_abs', nome: 'Linfócitos (absoluto)', unidade: '/mm3', tipoValor: 'absoluto', secao: 'Hemograma' },
      { key: 'linfocitos_pct', nome: 'Linfócitos (%)', unidade: '%', tipoValor: 'percentual', secao: 'Hemograma' },
      { key: 'plaquetas', nome: 'Plaquetas', unidade: '/mm3', secao: 'Hemograma' },
    ],
  },
  bioquimica: {
    titulo: 'Bioquímica',
    campos: [
      { key: 'ldh', nome: 'LDH', unidade: 'U/L', secao: 'Bioquímica' },
      { key: 'pcr', nome: 'PCR', unidade: 'mg/L', secao: 'Bioquímica' },
      { key: 'albumina', nome: 'Albumina', unidade: 'g/dL', secao: 'Bioquímica' },
      { key: 'ast', nome: 'TGO (AST)', unidade: 'U/L', secao: 'Bioquímica' },
      { key: 'alt', nome: 'TGP (ALT)', unidade: 'U/L', secao: 'Bioquímica' },
      { key: 'bilirrubina', nome: 'Bilirrubina total', unidade: 'mg/dL', secao: 'Bioquímica' },
      { key: 'creatinina', nome: 'Creatinina', unidade: 'mg/dL', secao: 'Bioquímica' },
      { key: 'ureia', nome: 'Ureia', unidade: 'mg/dL', secao: 'Bioquímica' },
    ],
  },
  marcadores: {
    titulo: 'Marcadores tumorais',
    campos: [
      { key: 'cea', nome: 'CEA', unidade: 'ng/mL', secao: 'Marcadores tumorais' },
      { key: 'ca125', nome: 'CA-125', unidade: 'U/mL', secao: 'Marcadores tumorais' },
      { key: 'ca199', nome: 'CA19-9', unidade: 'U/mL', secao: 'Marcadores tumorais' },
      { key: 'afp', nome: 'AFP', unidade: 'ng/mL', secao: 'Marcadores tumorais' },
      { key: 'psa', nome: 'PSA', unidade: 'ng/mL', secao: 'Marcadores tumorais' },
      { key: 'beta_hcg', nome: 'beta-HCG', unidade: 'mUI/mL', secao: 'Marcadores tumorais' },
    ],
  },
  moleculares: {
    titulo: 'Dados moleculares',
    campos: [
      { key: 'pd_l1', nome: 'PD-L1', unidade: '%', tipoValor: 'percentual', secao: 'Dados moleculares' },
      { key: 'tmb', nome: 'TMB', unidade: 'mut/Mb', secao: 'Dados moleculares' },
      { key: 'ctdna', nome: 'ctDNA', unidade: '', secao: 'Dados moleculares' },
      { key: 'msi', nome: 'MSI', unidade: '', tipoValor: 'texto', secao: 'Dados moleculares' },
      { key: 'egfr', nome: 'EGFR', unidade: '', tipoValor: 'texto', secao: 'Dados moleculares' },
      { key: 'alk', nome: 'ALK', unidade: '', tipoValor: 'texto', secao: 'Dados moleculares' },
      { key: 'ros1', nome: 'ROS1', unidade: '', tipoValor: 'texto', secao: 'Dados moleculares' },
      { key: 'kras', nome: 'KRAS', unidade: '', tipoValor: 'texto', secao: 'Dados moleculares' },
      { key: 'braf', nome: 'BRAF', unidade: '', tipoValor: 'texto', secao: 'Dados moleculares' },
    ],
  },
  outros: {
    titulo: 'Campo livre',
    campos: [
      { key: 'outro', nome: 'Valor não listado', unidade: '', secao: 'Campo livre' },
    ],
  },
};

type RegistroSintoma = {
  id: string;
  nome: string;
  intensidade: number;
  data: string;
  observacao: string;
};

function formatarDataSintoma(recordedAt: string) {
  const data = new Date(recordedAt);
  if (Number.isNaN(data.getTime())) return 'Agora';
  const hoje = new Date();
  const mesmoDia = data.toDateString() === hoje.toDateString();
  const horario = data.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  return mesmoDia ? `Hoje ${horario}` : `${data.toLocaleDateString('pt-BR')} ${horario}`;
}

function mapSintomaApi(sintoma: SintomaPacienteApi): RegistroSintoma {
  return {
    id: sintoma.id,
    nome: sintoma.symptom_name,
    intensidade: sintoma.intensity,
    data: formatarDataSintoma(sintoma.recorded_at),
    observacao: sintoma.observation || 'Registro rapido com escala CTCAE',
  };
}

function fileToBase64(file: File) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(',')[1] || '');
    reader.onerror = () => reject(new Error('Nao foi possivel ler o arquivo.'));
    reader.readAsDataURL(file);
  });
}

function textoParaBase64(texto: string) {
  return btoa(unescape(encodeURIComponent(texto)));
}

function dataAtualInput() {
  const agora = new Date();
  const ano = agora.getFullYear();
  const mes = String(agora.getMonth() + 1).padStart(2, '0');
  const dia = String(agora.getDate()).padStart(2, '0');
  return `${ano}-${mes}-${dia}`;
}

function dataHoraLocalAtual() {
  const agora = new Date();
  agora.setMinutes(agora.getMinutes() - agora.getTimezoneOffset());
  return agora.toISOString().slice(0, 16);
}

function formatarDataTimeline(value: string) {
  const data = new Date(value);
  if (Number.isNaN(data.getTime())) return 'Data nao informada';
  return `${data.toLocaleDateString('pt-BR')} - ${data.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}`;
}

function statusPorSeveridade(severity: TimelineSeverity): 'critico' | 'atencao' | 'monitoramento' | 'informativo' | 'sem-dados' {
  if (severity === 'CRITICAL') return 'critico';
  if (severity === 'HIGH') return 'atencao';
  if (severity === 'MODERATE') return 'monitoramento';
  if (severity === 'LOW') return 'informativo';
  return 'sem-dados';
}

function resumoChecklist(itens: ItemPrerequisitoSimulacao[]) {
  const pendentes = itens.filter((item) => item.status !== 'presente');
  return pendentes.length ? pendentes.slice(0, 4) : itens.slice(0, 4);
}

function normalizarDataInput(valor: unknown) {
  if (!valor) return '';
  const texto = String(valor).trim();
  const iso = texto.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (iso) return `${iso[1]}-${iso[2]}-${iso[3]}`;
  const br = texto.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{2,4})$/);
  if (br) {
    const ano = br[3].length === 2 ? `20${br[3]}` : br[3];
    return `${ano}-${br[2].padStart(2, '0')}-${br[1].padStart(2, '0')}`;
  }
  return '';
}

function dataExameInicial(processamento: ProcessamentoClinicoValido) {
  const dados = processamento.structuredData || {};
  return normalizarDataInput(dados.data_coleta || dados.dataColeta || dados.data_exame || dados.dataExame || dados.data_resultado || dados.dataResultado)
    || dataAtualInput();
}

function aplicarDataExame(processamento: ProcessamentoClinicoValido, dataExame: string): ProcessamentoClinicoValido {
  const dataConfirmada = dataExame || dataAtualInput();
  return {
    ...processamento,
    structuredData: {
      ...processamento.structuredData,
      data_coleta: dataConfirmada,
      data_resultado: processamento.structuredData?.data_resultado || dataConfirmada,
      data_confirmada_medico: dataConfirmada,
      data_registro_sistema: new Date().toISOString(),
    },
  };
}

function metadadosManuaisIniciais() {
  return {
    dataColeta: dataAtualInput(),
    laboratorio: '',
    numeroLaudo: '',
    medicoSolicitante: '',
    observacoes: '',
  };
}

function referenciaTexto(valor: ValorManual) {
  if (valor.referenciaMin && valor.referenciaMax) return `${valor.referenciaMin} - ${valor.referenciaMax}`;
  if (valor.referenciaMin) return `> ${valor.referenciaMin}`;
  if (valor.referenciaMax) return `< ${valor.referenciaMax}`;
  return 'Conforme laboratório';
}

function tipoDocumentoManual(tipo: TipoEntradaManual): 'laboratorio' | 'laudo' {
  return tipo === 'moleculares' ? 'laudo' : 'laboratorio';
}

export function DetalhesPaciente() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { iniciarSimulacao } = useSessaoSimulacao();
  const [paciente, setPaciente] = useState<Paciente | null>(null);
  const [documentos, setDocumentos] = useState<DocumentoPacienteApi[]>([]);
  const [aba, setAba] = useState('dados');
  const [modalExame, setModalExame] = useState(false);
  const [modalPreSimulacao, setModalPreSimulacao] = useState(false);
  const [modalEntradaManual, setModalEntradaManual] = useState(false);
  const [documentoSelecionadoId, setDocumentoSelecionadoId] = useState<string | null>(null);
  const [gruposExpandidos, setGruposExpandidos] = useState<Record<string, boolean>>({});
  const [valorEvolucaoPorGrupo, setValorEvolucaoPorGrupo] = useState<Record<string, string>>({});
  const [erro, setErro] = useState('');
  const [uploadStatus, setUploadStatus] = useState('');
  const [documentoExcluindoId, setDocumentoExcluindoId] = useState<string | null>(null);
  const [biomarkers, setBiomarkers] = useState<BiomarkerSnapshot | null>(null);
  const [revisaoDocumento, setRevisaoDocumento] = useState<{
    file: File;
    extracao: ProcessamentoClinicoValido;
    itens: ItemRevisaoClinica[];
    previewUrl: string;
    dataExame: string;
  } | null>(null);
  const [revisaoManual, setRevisaoManual] = useState<{
    processamento: ProcessamentoClinicoValido;
    itens: ItemRevisaoClinica[];
  } | null>(null);
  const [tipoEntradaManual, setTipoEntradaManual] = useState<TipoEntradaManual>('hemograma');
  const [metadadosManual, setMetadadosManual] = useState(metadadosManuaisIniciais);
  const [valoresManuais, setValoresManuais] = useState<Record<string, ValorManual>>({});
  const [sintomaSelecionado, setSintomaSelecionado] = useState<string | null>(null);
  const [painelIntensidadeAberto, setPainelIntensidadeAberto] = useState(false);
  const [registrosRecentes, setRegistrosRecentes] = useState<RegistroSintoma[]>([]);
  const [registroDestacadoId, setRegistroDestacadoId] = useState<string | null>(null);
  const [salvandoSintoma, setSalvandoSintoma] = useState(false);
  const [eventosTimeline, setEventosTimeline] = useState<TimelineEventApi[]>([]);
  const [timelineCarregando, setTimelineCarregando] = useState(true);
  const [timelineErro, setTimelineErro] = useState('');
  const [filtroTimeline, setFiltroTimeline] = useState<FiltroTimeline>('ALL');
  const [modalTimelineAberto, setModalTimelineAberto] = useState(false);
  const [salvandoTimeline, setSalvandoTimeline] = useState(false);
  const [erroFormularioTimeline, setErroFormularioTimeline] = useState('');
  const [formTimeline, setFormTimeline] = useState<{
    eventType: 'MEDICAL_CONDUCT' | 'NOTE';
    title: string;
    description: string;
    eventDate: string;
    severity: TimelineSeverity;
  }>({
    eventType: 'MEDICAL_CONDUCT',
    title: '',
    description: '',
    eventDate: dataHoraLocalAtual(),
    severity: 'NONE',
  });

  useEffect(() => {
    if (!id) return;
    setTimelineCarregando(true);
    Promise.all([getPatient(id), listPatientDocuments(id), getLatestBiomarkers(id), listPatientSymptoms(id), listPatientTimeline(id, { limit: 100 })])
      .then(([patientData, documentData, biomarkerData, symptomData, timelineData]) => {
        setPaciente(patientData);
        setDocumentos(documentData);
        setBiomarkers(biomarkerData);
        setRegistrosRecentes(symptomData.map(mapSintomaApi));
        setEventosTimeline(timelineData);
        setTimelineErro('');
      })
      .catch((error) => {
        setErro(error instanceof Error ? error.message : 'Paciente nao encontrado.');
        setTimelineErro(error instanceof Error ? error.message : 'Nao foi possivel carregar o historico.');
      })
      .finally(() => setTimelineCarregando(false));
  }, [id]);

  useEffect(() => {
    return () => {
      if (revisaoDocumento?.previewUrl) URL.revokeObjectURL(revisaoDocumento.previewUrl);
    };
  }, [revisaoDocumento?.previewUrl]);

  const saudeCalculada = useMemo(() => calcularSaudePaciente(biomarkers, documentos, paciente), [biomarkers, documentos, paciente]);
  const gateSimulacao = useMemo(() => paciente ? avaliarGateSimulacao(paciente, documentos) : null, [paciente, documentos]);
  const gruposDocumentos = useMemo(() => agruparDocumentosClinicos(documentos), [documentos]);
  const primeiroDocumentoOrdenado = gruposDocumentos.find((grupo) => grupo.total > 0)?.documentos[0]?.documento || documentos[0];

  const comparacaoExame = useMemo(() => {
    const doc = documentos.find((documento) => documento.id === documentoSelecionadoId) || primeiroDocumentoOrdenado;
    if (!doc) return { documentoAnterior: null, linhas: [] };
    return compararDocumentoComAnterior(doc, documentos);
  }, [documentos, documentoSelecionadoId, primeiroDocumentoOrdenado]);

  const intensidadeOpcoes = useMemo(() => [1, 2, 3, 4, 5], []);

  const documentoParaSecoes = documentos.find((documento) => documento.id === documentoSelecionadoId) || primeiroDocumentoOrdenado;
  const secoesDigitalizadas = secoesDoDocumento(documentoParaSecoes);

  async function recarregarTimeline() {
    if (!id) return;
    try {
      setEventosTimeline(await listPatientTimeline(id, { limit: 100 }));
      setTimelineErro('');
    } catch (error) {
      setTimelineErro(error instanceof Error ? error.message : 'Nao foi possivel atualizar o historico.');
    }
  }

  function abrirRegistroTimeline() {
    setFormTimeline({
      eventType: 'MEDICAL_CONDUCT',
      title: '',
      description: '',
      eventDate: dataHoraLocalAtual(),
      severity: 'NONE',
    });
    setErroFormularioTimeline('');
    setModalTimelineAberto(true);
  }

  async function salvarRegistroTimeline(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!id || salvandoTimeline) return;

    const titulo = formTimeline.title.trim();
    const descricao = formTimeline.description.trim();
    if (!titulo || !descricao || !formTimeline.eventDate) {
      setErroFormularioTimeline('Preencha tipo, titulo, descricao e data do evento.');
      return;
    }

    const eventDate = new Date(formTimeline.eventDate);
    if (Number.isNaN(eventDate.getTime())) {
      setErroFormularioTimeline('Informe uma data valida para o evento.');
      return;
    }

    setSalvandoTimeline(true);
    setErroFormularioTimeline('');
    try {
      const novoEvento = await createPatientTimelineEvent(id, {
        eventType: formTimeline.eventType,
        title: titulo,
        description: descricao,
        eventDate: eventDate.toISOString(),
        severity: formTimeline.severity,
      });
      setEventosTimeline((atuais) => [novoEvento, ...atuais].sort((a, b) => new Date(b.event_date).getTime() - new Date(a.event_date).getTime()));
      setModalTimelineAberto(false);
      setUploadStatus('Registro adicionado ao historico clinico.');
      window.setTimeout(() => setUploadStatus(''), 2500);
    } catch (error) {
      setErroFormularioTimeline(error instanceof Error ? error.message : 'Nao foi possivel adicionar o registro.');
    } finally {
      setSalvandoTimeline(false);
    }
  }

  function abrirDetalheTimeline(evento: TimelineEventApi) {
    if (evento.related_entity_type === 'patient_document' && evento.related_entity_id) {
      setDocumentoSelecionadoId(evento.related_entity_id);
      setModalExame(true);
      return;
    }
    if (evento.related_entity_type === 'patient_symptom_record') {
      setAba('sintomas');
      return;
    }
    if (evento.related_entity_type === 'patient_appointment') {
      navigate('/consultas');
      return;
    }
    if (evento.related_entity_type === 'alert') {
      navigate('/alertas');
      return;
    }
    if (evento.related_entity_type === 'exam' || evento.related_entity_type === 'biomarker_snapshot') {
      navigate('/exames');
    }
  }

  function confirmarInicioSimulacao() {
    if (!paciente || !gateSimulacao?.botaoHabilitado) return;
    iniciarSimulacao(paciente.id);
    setModalPreSimulacao(false);
    navigate(`/pacientes/${paciente.id}/simulacao`, { state: { preSimulacaoConfirmada: true } });
  }

  function podeAbrirDetalheTimeline(evento: TimelineEventApi) {
    return Boolean(evento.related_entity_type && evento.related_entity_id);
  }

  async function anexarDocumentoComRevisao(file: File) {
    if (!id) return;
    setUploadStatus('Validando arquivo...');
    setErro('');
    try {
      const extracao = await processarDocumentoClinico(file, (progresso) => {
        setUploadStatus(progresso.mensagem);
      });
      if (!extracao.valido) {
        setErro(`${AVISO_ARQUIVO_INVALIDO}\n\nArquivo rejeitado: ${file.name}`);
        setUploadStatus('');
        return;
      }

      if (revisaoDocumento?.previewUrl) URL.revokeObjectURL(revisaoDocumento.previewUrl);
      setRevisaoDocumento({
        file,
        extracao,
        itens: criarItensRevisaoDeProcessamento(extracao),
        previewUrl: URL.createObjectURL(file),
        dataExame: dataExameInicial(extracao),
      });
      setUploadStatus(`${extracao.tipoExame} identificado. Revise os valores antes de salvar.`);
    } catch (error) {
      setErro(error instanceof Error ? error.message : 'Nao foi possivel anexar documento.');
      setUploadStatus('');
    }
  }

  async function salvarDocumentoRevisado(itens: ItemRevisaoClinica[]) {
    if (!id || !revisaoDocumento) return;
    setUploadStatus('Salvando valores confirmados...');
    setErro('');
    try {
      const extracaoRevisada = aplicarDataExame(
        aplicarRevisaoAoProcessamento(revisaoDocumento.extracao, itens, 'ia_revisada'),
        revisaoDocumento.dataExame,
      );
      const document = await uploadPatientDocument({
        patientId: id,
        fileName: revisaoDocumento.file.name,
        mimeType: revisaoDocumento.file.type || 'application/octet-stream',
        sizeBytes: revisaoDocumento.file.size,
        contentBase64: await fileToBase64(revisaoDocumento.file),
        documentType: extracaoRevisada.documentType,
        processingStatus: 'processed',
        extractedText: extracaoRevisada.extractedText,
        structuredData: extracaoRevisada.structuredData,
        extractedBiomarkers: extracaoRevisada.biomarcadores,
        criticalFindings: extracaoRevisada.criticalFindings,
        clinicalSummary: extracaoRevisada.clinicalSummary,
        ocrVersion: extracaoRevisada.ocrVersion,
      });
      setDocumentos((atual) => [document, ...atual]);
      setDocumentoSelecionadoId(document.id);
      URL.revokeObjectURL(revisaoDocumento.previewUrl);
      setRevisaoDocumento(null);
      window.setTimeout(async () => {
        setBiomarkers(await getLatestBiomarkers(id));
        void recarregarTimeline();
        setUploadStatus('Documento salvo após revisão clínica.');
        window.setTimeout(() => setUploadStatus(''), 3000);
      }, 1200);
    } catch (error) {
      setErro(error instanceof Error ? error.message : 'Nao foi possivel salvar o documento revisado.');
      setUploadStatus('');
      throw error;
    }
  }

  function atualizarValorManual(key: string, campo: keyof ValorManual, valor: string) {
    setValoresManuais((atuais) => {
      const config = secoesEntradaManual[tipoEntradaManual].campos.find((item) => item.key === key);
      const atual = atuais[key] || { valor: '', unidade: config?.unidade || '', referenciaMin: '', referenciaMax: '' };
      return { ...atuais, [key]: { ...atual, [campo]: valor } };
    });
  }

  function abrirEntradaManual() {
    setMetadadosManual((atuais) => ({ ...atuais, dataColeta: atuais.dataColeta || dataAtualInput() }));
    setModalEntradaManual(true);
  }

  function itensManuaisPreenchidos(): ItemRevisaoClinica[] {
    return secoesEntradaManual[tipoEntradaManual].campos.flatMap((campo) => {
      const valor = valoresManuais[campo.key] || { valor: '', unidade: campo.unidade, referenciaMin: '', referenciaMax: '' };
      if (!String(valor.valor).trim()) return [];
      const referencia = referenciaTexto(valor);
      return [{
        id: `manual-${campo.key}`,
        nome: campo.nome,
        valorOriginal: valor.valor,
        valorConfirmado: valor.valor,
        unidade: valor.unidade || campo.unidade,
        referencia,
        referencia_min: valor.referenciaMin ? Number(valor.referenciaMin.replace(',', '.')) : undefined,
        referencia_max: valor.referenciaMax ? Number(valor.referenciaMax.replace(',', '.')) : undefined,
        origem: 'digitado_manual',
        trechoOriginal: `Valor digitado manualmente em ${campo.secao}. Referência: ${referencia}.`,
        tipoValor: campo.tipoValor || (campo.unidade === '%' ? 'percentual' : 'absoluto'),
        exame_codigo: tipoEntradaManual,
        exame_nome: secoesEntradaManual[tipoEntradaManual].titulo,
        secao_categoria: campo.secao,
      } satisfies ItemRevisaoClinica];
    });
  }

  function prepararRevisaoManual() {
    const itens = itensManuaisPreenchidos();
    if (!id || !itens.length) {
      setErro('Informe ao menos um valor clínico antes de revisar.');
      return;
    }

    const dataColeta = metadadosManual.dataColeta || dataAtualInput();

    const resumoManual = [
      `Exame manual: ${secoesEntradaManual[tipoEntradaManual].titulo}`,
      `Data de coleta: ${dataColeta}`,
      `Laboratório: ${metadadosManual.laboratorio || 'não informado'}`,
      `Laudo: ${metadadosManual.numeroLaudo || 'não informado'}`,
      `Médico solicitante: ${metadadosManual.medicoSolicitante || 'não informado'}`,
      metadadosManual.observacoes ? `Observações: ${metadadosManual.observacoes}` : '',
      ...itens.map((item) => `${item.nome}: ${item.valorConfirmado} ${item.unidade} (${item.referencia})`),
    ].filter(Boolean).join('\n');

    const processamento: ProcessamentoClinicoValido = {
      valido: true,
      tipoExame: secoesEntradaManual[tipoEntradaManual].titulo,
      categoria: tipoEntradaManual === 'moleculares' ? 'Moleculares' : 'Laboratoriais',
      documentType: tipoDocumentoManual(tipoEntradaManual),
      extractedText: resumoManual,
      structuredData: {
        tipo_exame: secoesEntradaManual[tipoEntradaManual].titulo,
        tipoExame: secoesEntradaManual[tipoEntradaManual].titulo,
        categoria: tipoEntradaManual === 'moleculares' ? 'Molecular' : 'Laboratorial',
        data_coleta: dataColeta,
        data_resultado: dataColeta,
        data_registro_sistema: new Date().toISOString(),
        laboratorio: metadadosManual.laboratorio || null,
        numero_laudo: metadadosManual.numeroLaudo || null,
        medico_solicitante: metadadosManual.medicoSolicitante || null,
        observacoes_clinicas: metadadosManual.observacoes || null,
        entrada_manual: true,
      },
      biomarcadores: [],
      secoesDigitalizadas: [{
        codigo: tipoEntradaManual,
        nome: secoesEntradaManual[tipoEntradaManual].titulo,
        categoria: tipoEntradaManual === 'moleculares' ? 'Molecular' : 'Laboratorial',
        detectado: true,
        itens: itens.map((item) => ({
          nome: item.nome,
          valor: item.valorConfirmado,
          unidade: item.unidade,
          referencia: item.referencia,
          status: itemRequerAtencao(item) ? 'FORA_DA_FAIXA' : 'CONFIRMADO',
          critico: itemRequerAtencao(item),
        })),
      }],
      criticalFindings: [],
      clinicalSummary: `${secoesEntradaManual[tipoEntradaManual].titulo} preenchido manualmente e aguardando confirmação clínica.`,
      ocrVersion: 'entrada-manual-v1',
      sinaisValidacao: ['entrada manual confirmada por operador clínico'],
    };

    setRevisaoManual({ processamento, itens });
    setModalEntradaManual(false);
    setErro('');
    setUploadStatus('Revise a entrada manual antes de salvar.');
  }

  async function salvarEntradaManualRevisada(itens: ItemRevisaoClinica[]) {
    if (!id || !revisaoManual) return;
    setUploadStatus('Salvando entrada manual confirmada...');
    setErro('');
    try {
      const revisado = aplicarDataExame(
        aplicarRevisaoAoProcessamento(revisaoManual.processamento, itens, 'entrada_manual'),
        metadadosManual.dataColeta,
      );
      const nomeArquivo = `entrada-manual-${tipoEntradaManual}-${new Date().toISOString().slice(0, 10)}.json`;
      const document = await uploadPatientDocument({
        patientId: id,
        fileName: nomeArquivo,
        mimeType: 'application/json',
        sizeBytes: revisado.extractedText.length,
        contentBase64: textoParaBase64(JSON.stringify(revisado.structuredData)),
        documentType: revisado.documentType,
        notes: metadadosManual.observacoes || 'Entrada manual de exame',
        processingStatus: 'processed',
        extractedText: revisado.extractedText,
        structuredData: revisado.structuredData,
        extractedBiomarkers: revisado.biomarcadores,
        criticalFindings: revisado.criticalFindings,
        clinicalSummary: revisado.clinicalSummary,
        ocrVersion: revisado.ocrVersion,
      });
      setDocumentos((atual) => [document, ...atual]);
      setDocumentoSelecionadoId(document.id);
      setRevisaoManual(null);
      setValoresManuais({});
      setMetadadosManual(metadadosManuaisIniciais());
      window.setTimeout(async () => {
        setBiomarkers(await getLatestBiomarkers(id));
        void recarregarTimeline();
        setUploadStatus('Entrada manual salva e enviada ao pipeline clínico.');
        window.setTimeout(() => setUploadStatus(''), 3000);
      }, 1200);
    } catch (error) {
      setErro(error instanceof Error ? error.message : 'Nao foi possivel salvar a entrada manual.');
      setUploadStatus('');
      throw error;
    }
  }
  function abrirPainelSintoma(nomeSintoma: string) {
    setSintomaSelecionado(nomeSintoma);
    setPainelIntensidadeAberto(true);
  }

  async function registrarSintoma(intensidade: number) {
    if (!sintomaSelecionado) return;
    if (!id || salvandoSintoma) return;
    setSalvandoSintoma(true);
    setErro('');
    try {
      const novoSintoma = await createPatientSymptom(id, {
        symptomName: sintomaSelecionado,
        intensity: intensidade,
        observation: 'Registro rapido com escala CTCAE',
        recordedAt: new Date().toISOString(),
      });
      const novoRegistro = mapSintomaApi(novoSintoma);
      setRegistrosRecentes((estadoAtual) => [novoRegistro, ...estadoAtual].slice(0, 50));
      setRegistroDestacadoId(novoRegistro.id);
      setPainelIntensidadeAberto(false);
      setSintomaSelecionado(null);
      setUploadStatus('Sintoma salvo no prontuario.');
      void recarregarTimeline();
      window.setTimeout(() => setUploadStatus(''), 2500);
      window.setTimeout(() => setRegistroDestacadoId(null), 1800);
    } catch (error) {
      setErro(error instanceof Error ? error.message : 'Nao foi possivel salvar o sintoma.');
    } finally {
      setSalvandoSintoma(false);
    }
  }

  function alternarGrupoDocumento(grupoId: string) {
    setGruposExpandidos((atuais) => ({ ...atuais, [grupoId]: !atuais[grupoId] }));
  }

  function abrirDocumento(documentoId: string) {
    setDocumentoSelecionadoId(documentoId);
    setModalExame(true);
  }

  async function excluirDocumento(documento: DocumentoPacienteApi) {
    if (!id || documentoExcluindoId) return;
    const confirmado = window.confirm(
      `Excluir o exame "${documento.file_name}" do prontuario?\n\nAlertas e metricas gerados por esse exame tambem serao removidos quando estiverem vinculados a ele.`
    );
    if (!confirmado) return;

    setDocumentoExcluindoId(documento.id);
    setUploadStatus('Excluindo exame selecionado...');
    setErro('');
    try {
      await deletePatientDocument(id, documento.id);
      const documentosRestantes = documentos.filter((item) => item.id !== documento.id);
      setDocumentos(documentosRestantes);
      if (documentoSelecionadoId === documento.id) {
        setDocumentoSelecionadoId(documentosRestantes[0]?.id || null);
      }
      const [biomarkerData, patientData] = await Promise.all([getLatestBiomarkers(id), getPatient(id)]);
      setBiomarkers(biomarkerData);
      setPaciente(patientData);
      void recarregarTimeline();
      setUploadStatus('Exame excluido do prontuario.');
      window.setTimeout(() => setUploadStatus(''), 3000);
    } catch (error) {
      setErro(error instanceof Error ? error.message : 'Nao foi possivel excluir o exame.');
      setUploadStatus('');
    } finally {
      setDocumentoExcluindoId(null);
    }
  }

  if (erro && !paciente) {
    return <MainLayout withSidebar><div className="tela-carregamento">{erro}</div></MainLayout>;
  }

  if (!paciente) {
    return <MainLayout withSidebar><div className="tela-carregamento">Carregando paciente...</div></MainLayout>;
  }

  const gruposComDocumentos = gruposDocumentos.filter((grupo) => grupo.total > 0);
  const documentoSelecionado = documentos.find((documento) => documento.id === documentoSelecionadoId) || primeiroDocumentoOrdenado;
  const biomarcadoresExtraidos = documentoSelecionado?.extracted_biomarkers || [];
  const achadosExtraidos = documentoSelecionado?.critical_findings || [];
  const metricasBiomarcadores = saudeCalculada.metricas;
  const secaoManualAtual = secoesEntradaManual[tipoEntradaManual];
  const quantidadeValoresManuais = Object.values(valoresManuais).filter((valor) => valor.valor.trim()).length;
  const dataColetaManual = metadadosManual.dataColeta
    ? new Date(`${metadadosManual.dataColeta}T00:00:00`).toLocaleDateString('pt-BR')
    : 'Sem data de coleta';
  const filtroTimelineSelecionado = filtrosTimeline.find((filtro) => filtro.id === filtroTimeline) || filtrosTimeline[0];
  const eventosTimelineFiltrados = filtroTimelineSelecionado.tipos
    ? eventosTimeline.filter((evento) => filtroTimelineSelecionado.tipos?.includes(evento.event_type))
    : eventosTimeline;

  return (
    <MainLayout withSidebar>
      <div className="pagina detalhe-paciente">
        <section className="heroi-paciente">
          <div className={`heroi-paciente__avatar heroi-paciente__avatar--${saudeCalculada.statusBadge === 'sem-dados' ? 'estavel' : saudeCalculada.statusBadge}`}>{paciente.nome.slice(0, 2)}</div>
          <div className="heroi-paciente__informacoes">
            <div className="barra-ferramentas">
              <h1>{paciente.nome}</h1>
              <StatusBadge status={saudeCalculada.statusBadge}>{saudeCalculada.rotulo}</StatusBadge>
            </div>
            <p>ID #{paciente.id} - {paciente.diagnostico} - Estágio {paciente.estagio} - {paciente.idade || 'idade não informada'}</p>
          </div>
          <div className="heroi-paciente__acoes">
            <Button variant="fantasma" onClick={() => setModalExame(true)}>Ver documentos</Button>
            {gateSimulacao?.mostrarBotao ? (
              <Button
                variant={gateSimulacao.estado === 2 ? 'perigo' : 'primario'}
                disabled={!gateSimulacao.botaoHabilitado}
                title={!gateSimulacao.botaoHabilitado ? gateSimulacao.estadoRotulo : 'Abrir revisão pré-simulação'}
                onClick={() => setModalPreSimulacao(true)}
              >
                {gateSimulacao.estado === 1 ? 'Simular indisponível' : 'Simular'}
              </Button>
            ) : null}
            <Button onClick={() => navigate(`/pacientes/${paciente.id}/tomada-decisao`)}>Tomar decisao</Button>
          </div>
        </section>

        {erro ? <p className={erro.startsWith('⚠️') ? 'aviso-arquivo-invalido' : 'campo__erro'}>{erro}</p> : null}
        {uploadStatus ? <p className="opaco">{uploadStatus}</p> : null}

        <Tabs tabs={abas} active={aba} onChange={setAba} />

        {aba === 'dados' ? (
          <div className="grade-secoes">
            <Card className="coluna-7" title="Informacoes clinicas">
              <div className="lista-informacoes">
                <p><span>Nome completo</span><strong>{paciente.nomeCompleto}</strong></p>
                <p><span>Protocolo</span><strong>{paciente.protocolo}</strong></p>
                <p><span>PD-L1</span><strong>{paciente.pdL1}</strong></p>
                <p><span>ECOG</span><strong>{paciente.ecog}</strong></p>
                <p><span>Ultima consulta</span><strong>{paciente.ultimaConsulta}</strong></p>
              </div>
            </Card>
            <Card className="coluna-5" title="Alertas ativos do paciente">
              <div className={`alerta-paciente alerta-paciente--${saudeCalculada.status}`}>
                <strong>{saudeCalculada.resumo}</strong>
                {saudeCalculada.rastreabilidade.length ? (
                  <ul className="alerta-paciente__rastros">
                    {saudeCalculada.rastreabilidade.map((rastro) => <li key={rastro}>{rastro}</li>)}
                  </ul>
                ) : null}
                <span>Estado composto calculado por documentos recentes, NLR, Delta NLR, SIRI e Z-Score.</span>
              </div>
            </Card>
            {gateSimulacao ? (
              <Card
                className="coluna-12"
                title="Gate de simulação do Gêmeo Digital"
                subtitle="Pré-requisitos clínicos, exames mínimos e confiança do modelo antes de liberar a simulação."
              >
                <div className={`gate-simulacao gate-simulacao--${gateSimulacao.zonaConfianca}`}>
                  <div className="gate-simulacao__cabecalho">
                    <div>
                      <span>{gateSimulacao.estadoRotulo}</span>
                      <strong>{gateSimulacao.confiancaRotulo}</strong>
                      <p>{gateSimulacao.confiancaDescricao}</p>
                    </div>
                    <div className="gate-simulacao__metricas">
                      <span>BSA: {gateSimulacao.bsa ? `${gateSimulacao.bsa.toFixed(2)} m²` : 'ausente'}</span>
                      <span>CrCl: {gateSimulacao.clearanceCreatinina ? `${gateSimulacao.clearanceCreatinina.toFixed(0)} mL/min` : 'ausente'}</span>
                    </div>
                  </div>

                  {gateSimulacao.camposClinicosFaltantes.length ? (
                    <div className="gate-simulacao__alerta">
                      <strong>Cadastro incompleto</strong>
                      <p>{gateSimulacao.camposClinicosFaltantes.join(', ')}</p>
                    </div>
                  ) : null}

                  {gateSimulacao.bloqueios.length ? (
                    <div className="gate-simulacao__alerta gate-simulacao__alerta--bloqueio">
                      <strong>Bloqueios clínicos</strong>
                      {gateSimulacao.bloqueios.map((bloqueio) => <p key={bloqueio}>{bloqueio}</p>)}
                    </div>
                  ) : null}

                  <div className="gate-simulacao__grid">
                    <section>
                      <h3>7 grupos universais</h3>
                      {resumoChecklist(gateSimulacao.gruposUniversais).map((item) => (
                        <p key={item.id} className={`gate-check gate-check--${item.status}`}>
                          <span>{item.titulo}</span>
                          <strong>{item.status}</strong>
                        </p>
                      ))}
                    </section>
                    <section>
                      <h3>Modalidade e tumor</h3>
                      {[...resumoChecklist(gateSimulacao.requisitosModalidade), ...resumoChecklist(gateSimulacao.requisitosTumor)].slice(0, 6).map((item) => (
                        <p key={item.id} className={`gate-check gate-check--${item.status}`}>
                          <span>{item.titulo}</span>
                          <strong>{item.status}</strong>
                        </p>
                      ))}
                      {!gateSimulacao.requisitosModalidade.length && !gateSimulacao.requisitosTumor.length ? <p className="opaco">Sem requisito adicional detectado para esta modalidade.</p> : null}
                    </section>
                    <section>
                      <h3>Parâmetros estimados</h3>
                      {gateSimulacao.parametrosEstimados.length ? gateSimulacao.parametrosEstimados.slice(0, 5).map((item) => <p key={item} className="gate-parametro">{item}</p>) : <p className="gate-parametro gate-parametro--ok">Principais parâmetros individualizados.</p>}
                    </section>
                  </div>
                </div>
              </Card>
            ) : null}
            <Card className="coluna-7" title="Métricas atuais">
              {metricasBiomarcadores.length ? (
                <>
                  <div className="grade-metricas">{metricasBiomarcadores.map((metric) => <MetricCard key={metric.nome} metric={metric} />)}</div>
                  {saudeCalculada.completude.length ? (
                    <div className="metricas-completude">
                      {saudeCalculada.completude.map((item) => <span key={item}>{item}</span>)}
                    </div>
                  ) : null}
                </>
              ) : (
                <p className="opaco">{saudeCalculada.status === 'sem-dados' ? 'Sem dados suficientes — faça upload de um hemograma ou laudo laboratorial.' : 'Aguardando processamento dos biomarcadores.'}</p>
              )}
            </Card>
            <Card className="coluna-5" title="Documentos recentes" actions={<Button variant="fantasma" onClick={() => setModalExame(true)}>Abrir galeria</Button>}>
              <div className="documentos-agrupados">
                {gruposComDocumentos.map((grupo) => {
                  const expandido = Boolean(gruposExpandidos[grupo.id]);
                  const documentosVisiveis = expandido ? grupo.documentos : grupo.documentos.slice(0, 3);
                  return (
                    <section key={grupo.id} className={`grupo-documentos grupo-documentos--${grupo.id}`}>
                      <header className="grupo-documentos__cabecalho">
                        <span className="grupo-documentos__marcador">{grupo.marcador}</span>
                        <div>
                          <strong>{grupo.titulo}</strong>
                          <small>{grupo.total} documento(s)</small>
                        </div>
                      </header>
                      <div className="grupo-documentos__lista">
                        {documentosVisiveis.map((resumo) => (
                          <button
                            key={resumo.documento.id}
                            type="button"
                            className={`documento-card documento-card--${resumo.alertaClasse} ${resumo.maisRecente ? 'documento-card--atual' : ''}`}
                            onClick={() => abrirDocumento(resumo.documento.id)}
                          >
                            <span className="documento-card__topo">
                              <strong>{resumo.tipo}</strong>
                              {resumo.maisRecente ? <em>Atual</em> : null}
                            </span>
                            <span>{resumo.dataRealizacaoLabel} - {resumo.documento.file_name}</span>
                            <small>{resumo.resumoValores}</small>
                            <em className={`documento-card__alerta documento-card__alerta--${resumo.alertaClasse}`}>{resumo.alertaRotulo}</em>
                          </button>
                        ))}
                      </div>
                      {grupo.total > 3 ? (
                        <Button type="button" variant="fantasma" onClick={() => alternarGrupoDocumento(grupo.id)}>
                          {expandido ? 'Mostrar menos' : `Ver ${grupo.total - 3} anterior(es)`}
                        </Button>
                      ) : null}
                    </section>
                  );
                })}
                {!gruposComDocumentos.length ? <p className="opaco">Nenhum documento anexado.</p> : null}
              </div>
            </Card>
          </div>
        ) : null}

        {aba === 'historico' ? (
          <Card
            title="Linha do tempo clinica"
            subtitle="Eventos relevantes do acompanhamento do paciente em ordem cronologica."
            actions={<Button type="button" onClick={abrirRegistroTimeline}>Adicionar registro</Button>}
          >
            <div className="historico-clinico">
              <div className="historico-clinico__filtros" role="tablist" aria-label="Filtros do historico clinico">
                {filtrosTimeline.map((filtro) => (
                  <button
                    key={filtro.id}
                    type="button"
                    className={filtroTimeline === filtro.id ? 'esta-selecionado' : ''}
                    onClick={() => setFiltroTimeline(filtro.id)}
                  >
                    {filtro.label}
                  </button>
                ))}
              </div>

              {timelineErro ? <p className="campo__erro">{timelineErro}</p> : null}

              {timelineCarregando ? (
                <p className="opaco">Carregando historico clinico...</p>
              ) : eventosTimelineFiltrados.length ? (
                <div className="timeline-clinica">
                  {eventosTimelineFiltrados.map((evento) => (
                    <article key={evento.id} className={`timeline-clinica__item timeline-clinica__item--${evento.severity.toLowerCase()}`}>
                      <span className="timeline-clinica__marcador" aria-hidden />
                      <div className="timeline-clinica__conteudo">
                        <header className="timeline-clinica__topo">
                          <div>
                            <small>{formatarDataTimeline(evento.event_date)}</small>
                            <strong>{evento.title}</strong>
                          </div>
                          <div className="timeline-clinica__badges">
                            <StatusBadge status="informativo">{rotulosTipoTimeline[evento.event_type]}</StatusBadge>
                            {evento.severity !== 'NONE' ? (
                              <StatusBadge status={statusPorSeveridade(evento.severity)}>{rotulosSeveridade[evento.severity]}</StatusBadge>
                            ) : null}
                          </div>
                        </header>
                        <p>{evento.description}</p>
                        <footer className="timeline-clinica__rodape">
                          <span>Origem: {rotulosOrigem[evento.source]}</span>
                          {podeAbrirDetalheTimeline(evento) ? (
                            <Button type="button" variant="fantasma" onClick={() => abrirDetalheTimeline(evento)}>Ver detalhes</Button>
                          ) : null}
                        </footer>
                      </div>
                    </article>
                  ))}
                </div>
              ) : (
                <div className="historico-vazio">
                  <strong>Nenhum evento clinico registrado ainda.</strong>
                  <p>Exames, sintomas, alertas e condutas aparecerao aqui automaticamente conforme forem registrados.</p>
                </div>
              )}
            </div>
          </Card>
        ) : null}

        {aba === 'sintomas' ? (
          <div className="grade-secoes">
            <Card className="coluna-6" title="Sintomas de hoje">
              <div className="pilulas-sintoma">
                {sintomasDisponiveis.map((sintoma) => <button key={sintoma} type="button" className={sintomaSelecionado === sintoma ? 'esta-selecionado' : ''} onClick={() => abrirPainelSintoma(sintoma)}>{sintoma}</button>)}
              </div>
            </Card>
            <Card className="coluna-6" title="Registros recentes">
              <div className="lista-informacoes">
                {registrosRecentes.map((sintoma) => (
                  <p key={sintoma.id} className={registroDestacadoId === sintoma.id ? 'registro-destacado' : ''}>
                    <span>{sintoma.data} - {sintoma.nome}{sintoma.observacao ? <small>{sintoma.observacao}</small> : null}</span>
                    <strong>Grau {sintoma.intensidade}</strong>
                  </p>
                ))}
                {!registrosRecentes.length ? <p className="opaco">Nenhum sintoma registrado no prontuario.</p> : null}
              </div>
            </Card>
          </div>
        ) : null}

        {aba === 'upload' ? (
          <div className="grade-secoes">
            <Card className="coluna-6" title={`Documento para ${paciente.nome}`}>
              <FileUpload title="Enviar DICOM, laudo ou exame complementar" onFileSelected={anexarDocumentoComRevisao} />
            </Card>
            <Card className="coluna-6" title="Entrada manual de exame">
              <div className="entrada-manual-resumo">
                <div>
                  <strong>{secaoManualAtual.titulo}</strong>
                  <p>Abra um formulário guiado para digitar valores de exames sem ocupar a tela principal de upload.</p>
                </div>
                <div className="entrada-manual-resumo__meta">
                  <span>{quantidadeValoresManuais} valor(es) preenchido(s)</span>
                  <span>{dataColetaManual}</span>
                </div>
                <Button type="button" onClick={abrirEntradaManual}>Inserir dados manualmente</Button>
              </div>
            </Card>
            <Card className="coluna-12" title="Destino dos dados">
              <div className="lista-informacoes">
                <p><span>Paciente</span><strong>{paciente.nomeCompleto}</strong></p>
                <p><span>ID do gemeo</span><strong>{paciente.id}</strong></p>
              </div>
            </Card>
          </div>
        ) : null}
      </div>

      <Modal
        open={modalPreSimulacao}
        onClose={() => setModalPreSimulacao(false)}
        title="Pré-simulação do Gêmeo Digital"
        description="Revise os dados clínicos, pendências e a confiança do modelo antes de iniciar a simulação."
        footer={(
          <>
            <Button type="button" variant="fantasma" onClick={() => setModalPreSimulacao(false)}>Cancelar</Button>
            <Button type="button" disabled={!gateSimulacao?.botaoHabilitado} onClick={confirmarInicioSimulacao}>
              Confirmar e simular
            </Button>
          </>
        )}
      >
        {gateSimulacao ? (
          <div className="pre-simulacao">
            <section className="pre-simulacao__secao">
              <h3>Perfil do paciente confirmado</h3>
              <div className="pre-simulacao__perfil">
                <p><span>Tipo / subtipo</span><strong>{paciente.diagnostico}</strong></p>
                <p><span>Estágio</span><strong>{paciente.estagio}</strong></p>
                <p><span>Intenção terapêutica</span><strong>{paciente.intencaoTerapeutica || 'Não informada'}</strong></p>
                <p><span>Modalidade</span><strong>{paciente.modalidadePrincipal || 'Não informada'}</strong></p>
                <p><span>Linha</span><strong>{paciente.linhaTratamento || paciente.protocolo}</strong></p>
                <p><span>ECOG</span><strong>{Number.isFinite(paciente.ecog) ? paciente.ecog : 'Não informado'}</strong></p>
                <p><span>BSA</span><strong>{gateSimulacao.bsa ? `${gateSimulacao.bsa.toFixed(2)} m²` : 'Não calculada'}</strong></p>
              </div>
            </section>

            <section className="pre-simulacao__secao">
              <h3>Estado dos dados</h3>
              <div className="pre-simulacao__checklist">
                {[...gateSimulacao.gruposUniversais, ...gateSimulacao.requisitosModalidade, ...gateSimulacao.requisitosTumor].map((item) => (
                  <article key={item.id} className={`pre-simulacao__item pre-simulacao__item--${item.status}`}>
                    <div>
                      <strong>{item.titulo}</strong>
                      <p>{item.detalhe}</p>
                    </div>
                    <span>{item.status}</span>
                  </article>
                ))}
              </div>
            </section>

            <section className="pre-simulacao__secao">
              <h3>Nível de confiança e parâmetros estimados</h3>
              <div className={`pre-simulacao__confianca pre-simulacao__confianca--${gateSimulacao.zonaConfianca}`}>
                <strong>{gateSimulacao.confiancaRotulo}</strong>
                <p>{gateSimulacao.confiancaDescricao}</p>
              </div>
              {gateSimulacao.bloqueios.length ? (
                <div className="pre-simulacao__bloqueios">
                  <strong>Bloqueios independentes</strong>
                  {gateSimulacao.bloqueios.map((item) => <p key={item}>{item}</p>)}
                </div>
              ) : null}
              <div className="pre-simulacao__parametros">
                <div>
                  <strong>Individualizados</strong>
                  {gateSimulacao.parametrosIndividualizados.length ? gateSimulacao.parametrosIndividualizados.map((item) => <p key={item}>{item}</p>) : <p>Nenhum parâmetro crítico individualizado ainda.</p>}
                </div>
                <div>
                  <strong>Estimados</strong>
                  {gateSimulacao.parametrosEstimados.length ? gateSimulacao.parametrosEstimados.map((item) => <p key={item}>{item}</p>) : <p>Sem parâmetro crítico estimado no gate atual.</p>}
                </div>
              </div>
              {gateSimulacao.avisos.length ? (
                <div className="pre-simulacao__avisos">
                  {gateSimulacao.avisos.map((item) => <p key={item}>{item}</p>)}
                </div>
              ) : null}
            </section>
          </div>
        ) : null}
      </Modal>

      <Modal
        open={modalTimelineAberto}
        onClose={() => {
          if (!salvandoTimeline) setModalTimelineAberto(false);
        }}
        title="Adicionar registro"
        description="Inclua uma nota clinica ou conduta manual vinculada a este paciente."
      >
        <form className="formulario-timeline" onSubmit={salvarRegistroTimeline}>
          <div className="grade-formulario">
            <Select
              label="Tipo"
              value={formTimeline.eventType}
              onChange={(event) => setFormTimeline((atual) => ({ ...atual, eventType: event.target.value as 'MEDICAL_CONDUCT' | 'NOTE' }))}
            >
              <option value="MEDICAL_CONDUCT">Conduta medica</option>
              <option value="NOTE">Nota clinica</option>
            </Select>
            <Input
              label="Titulo"
              value={formTimeline.title}
              maxLength={160}
              required
              onChange={(event) => setFormTimeline((atual) => ({ ...atual, title: event.target.value }))}
            />
            <Input
              label="Data do evento"
              type="datetime-local"
              value={formTimeline.eventDate}
              required
              onChange={(event) => setFormTimeline((atual) => ({ ...atual, eventDate: event.target.value }))}
            />
            <Select
              label="Severidade"
              value={formTimeline.severity}
              onChange={(event) => setFormTimeline((atual) => ({ ...atual, severity: event.target.value as TimelineSeverity }))}
            >
              <option value="NONE">Sem severidade</option>
              <option value="LOW">Baixa</option>
              <option value="MODERATE">Moderada</option>
              <option value="HIGH">Alta</option>
              <option value="CRITICAL">Critica</option>
            </Select>
          </div>
          <Textarea
            label="Descricao"
            value={formTimeline.description}
            maxLength={3000}
            required
            onChange={(event) => setFormTimeline((atual) => ({ ...atual, description: event.target.value }))}
          />
          {erroFormularioTimeline ? <p className="campo__erro">{erroFormularioTimeline}</p> : null}
          <div className="acoes-formulario">
            <Button type="button" variant="fantasma" disabled={salvandoTimeline} onClick={() => setModalTimelineAberto(false)}>Cancelar</Button>
            <Button type="submit" disabled={salvandoTimeline}>{salvandoTimeline ? 'Salvando...' : 'Salvar registro'}</Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(revisaoDocumento)}
        onClose={() => {
          if (revisaoDocumento?.previewUrl) URL.revokeObjectURL(revisaoDocumento.previewUrl);
          setRevisaoDocumento(null);
        }}
        title="Revisão obrigatória do documento"
        description="Compare o arquivo original com os dados editáveis antes de salvar no prontuário."
      >
        {revisaoDocumento ? (
          <>
            <div className="entrada-manual__metadados revisao-documento__metadados">
              <label>
                Data do exame
                <input
                  aria-label="Data do exame"
                  type="date"
                  value={revisaoDocumento.dataExame}
                  onChange={(event) => setRevisaoDocumento((atual) => atual ? { ...atual, dataExame: event.target.value } : atual)}
                />
              </label>
              <p className="opaco">Se a data do laudo vier ausente ou duvidosa, o sistema usa a data atual. O medico pode corrigir antes de salvar.</p>
            </div>
            <ClinicalValueReview
            title={`Revisar ${revisaoDocumento.extracao.tipoExame}`}
            description="Confira os valores lidos pela IA antes de anexar ao paciente. Valores fora da faixa fisiológica ficam destacados."
            items={revisaoDocumento.itens}
            originalText={revisaoDocumento.extracao.extractedText}
            documentPreview={{
              fileName: revisaoDocumento.file.name,
              mimeType: revisaoDocumento.file.type || 'application/octet-stream',
              previewUrl: revisaoDocumento.previewUrl,
              sizeBytes: revisaoDocumento.file.size,
            }}
            onCancel={() => {
              URL.revokeObjectURL(revisaoDocumento.previewUrl);
              setRevisaoDocumento(null);
            }}
            onConfirm={salvarDocumentoRevisado}
            />
          </>
        ) : null}
      </Modal>

      <Modal
        open={modalEntradaManual}
        onClose={() => setModalEntradaManual(false)}
        title="Inserir exame manualmente"
        description="Digite apenas os valores presentes no laudo. Depois disso, os dados passam pela revisão clínica antes de alimentar biomarcadores e alertas."
      >
        <div className="entrada-manual entrada-manual--modal">
          <label>
            Tipo de exame
            <select value={tipoEntradaManual} onChange={(event) => setTipoEntradaManual(event.target.value as TipoEntradaManual)}>
              <option value="hemograma">Hemograma</option>
              <option value="bioquimica">Bioquímica</option>
              <option value="marcadores">Marcadores tumorais</option>
              <option value="moleculares">Dados moleculares</option>
              <option value="outros">Valor não listado</option>
            </select>
          </label>
          <div className="entrada-manual__metadados">
            <input aria-label="Data de coleta" type="date" value={metadadosManual.dataColeta} onChange={(event) => setMetadadosManual((m) => ({ ...m, dataColeta: event.target.value }))} />
            <input aria-label="Laboratório de origem" placeholder="Laboratório de origem" value={metadadosManual.laboratorio} onChange={(event) => setMetadadosManual((m) => ({ ...m, laboratorio: event.target.value }))} />
            <input aria-label="Número do laudo" placeholder="Número do laudo" value={metadadosManual.numeroLaudo} onChange={(event) => setMetadadosManual((m) => ({ ...m, numeroLaudo: event.target.value }))} />
            <input aria-label="Médico solicitante" placeholder="Médico solicitante" value={metadadosManual.medicoSolicitante} onChange={(event) => setMetadadosManual((m) => ({ ...m, medicoSolicitante: event.target.value }))} />
          </div>
          <section className="entrada-manual__secao">
            <header>
              <h3>{secaoManualAtual.titulo}</h3>
              <span>Preencha apenas os campos presentes no laudo</span>
            </header>
            <div className="entrada-manual__campos">
              {secaoManualAtual.campos.map((campo) => {
                const valor = valoresManuais[campo.key] || { valor: '', unidade: campo.unidade, referenciaMin: '', referenciaMax: '' };
                return (
                  <div key={campo.key} className="entrada-manual__campo">
                    <strong>{campo.nome}</strong>
                    <input aria-label={`${campo.nome} valor`} placeholder="Valor" value={valor.valor} onChange={(event) => atualizarValorManual(campo.key, 'valor', event.target.value)} />
                    <input aria-label={`${campo.nome} unidade`} placeholder="Unidade" value={valor.unidade} onChange={(event) => atualizarValorManual(campo.key, 'unidade', event.target.value)} />
                    <input aria-label={`${campo.nome} referência mínima`} placeholder="Ref. mín." value={valor.referenciaMin} onChange={(event) => atualizarValorManual(campo.key, 'referenciaMin', event.target.value)} />
                    <input aria-label={`${campo.nome} referência máxima`} placeholder="Ref. máx." value={valor.referenciaMax} onChange={(event) => atualizarValorManual(campo.key, 'referenciaMax', event.target.value)} />
                  </div>
                );
              })}
            </div>
          </section>
          <textarea aria-label="Observações clínicas" placeholder="Observações clínicas ou impressão diagnóstica" value={metadadosManual.observacoes} onChange={(event) => setMetadadosManual((m) => ({ ...m, observacoes: event.target.value }))} />
        </div>
        <div className="acoes-formulario entrada-manual__acoes">
          <Button type="button" variant="fantasma" onClick={() => setModalEntradaManual(false)}>Cancelar</Button>
          <Button type="button" onClick={prepararRevisaoManual}>Revisar antes de salvar</Button>
        </div>
      </Modal>

      <Modal
        open={Boolean(revisaoManual)}
        onClose={() => setRevisaoManual(null)}
        title="Revisão da entrada manual"
        description="Confirme os dados digitados antes que eles alimentem biomarcadores, risco clínico e alertas."
      >
        {revisaoManual ? (
          <ClinicalValueReview
            title={`Revisar ${revisaoManual.processamento.tipoExame}`}
            description="Revise os dados digitados no resumo ao lado antes do salvamento."
            items={revisaoManual.itens}
            originalText={revisaoManual.processamento.extractedText}
            confirmLabel="Confirmar e salvar exame manual"
            onCancel={() => setRevisaoManual(null)}
            onConfirm={salvarEntradaManualRevisada}
          />
        ) : null}
      </Modal>

      <Modal open={modalExame} onClose={() => setModalExame(false)} title={`Documentos - ${paciente.nome}`} description={`ID #${paciente.id}`}>
        <div className="visualizador-exame visualizador-exame--galeria">
          <div className="visualizador-exame__navegacao">
            {gruposComDocumentos.map((grupo) => {
              const opcoes = opcoesEvolucaoGrupo(grupo);
              const valorSelecionado = valorEvolucaoPorGrupo[grupo.id] || opcoes[0] || '';
              const serie = valorSelecionado ? serieValorGrupo(grupo, valorSelecionado) : [];
              return (
                <section key={grupo.id} className={`grupo-documentos grupo-documentos--${grupo.id}`}>
                  <header className="grupo-documentos__cabecalho">
                    <span className="grupo-documentos__marcador">{grupo.marcador}</span>
                    <div>
                      <strong>{grupo.titulo}</strong>
                      <small>Historico completo - {grupo.total} documento(s)</small>
                    </div>
                  </header>
                  {opcoes.length ? (
                    <div className="evolucao-documentos">
                      <label>
                        Evolucao
                        <select
                          value={valorSelecionado}
                          onChange={(event) => setValorEvolucaoPorGrupo((atuais) => ({ ...atuais, [grupo.id]: event.target.value }))}
                        >
                          {opcoes.map((opcao) => <option key={opcao} value={opcao}>{opcao}</option>)}
                        </select>
                      </label>
                      <div className="evolucao-documentos__serie">
                        {serie.map((ponto) => (
                          <button key={`${ponto.documento.id}-${ponto.data}`} type="button" onClick={() => setDocumentoSelecionadoId(ponto.documento.id)}>
                            <span>{ponto.data}</span>
                            <strong>{ponto.valorTexto}{ponto.unidade ? ` ${ponto.unidade}` : ''}</strong>
                          </button>
                        ))}
                      </div>
                    </div>
                  ) : null}
                  <div className="grupo-documentos__lista grupo-documentos__lista--galeria">
                    {grupo.documentos.map((resumo) => (
                      <article
                        key={resumo.documento.id}
                        className={`documento-card documento-card--${resumo.alertaClasse} ${documentoSelecionado?.id === resumo.documento.id ? 'esta-selecionado' : ''}`}
                      >
                        <button type="button" className="documento-card__conteudo" onClick={() => setDocumentoSelecionadoId(resumo.documento.id)}>
                          <span className="documento-card__topo">
                            <strong>{resumo.tipo}</strong>
                            {resumo.maisRecente ? <em>Atual</em> : null}
                          </span>
                          <span>{resumo.dataRealizacaoLabel} - {resumo.documento.file_name}</span>
                          <small>{resumo.resumoValores}</small>
                          <em className={`documento-card__alerta documento-card__alerta--${resumo.alertaClasse}`}>{resumo.alertaRotulo}</em>
                        </button>
                        <Button
                          type="button"
                          variant="perigo"
                          className="documento-card__excluir"
                          disabled={documentoExcluindoId === resumo.documento.id}
                          onClick={() => excluirDocumento(resumo.documento)}
                        >
                          {documentoExcluindoId === resumo.documento.id ? 'Excluindo...' : 'Excluir'}
                        </Button>
                      </article>
                    ))}
                  </div>
                </section>
              );
            })}
            {!gruposComDocumentos.length ? <p className="opaco">Nenhum documento anexado.</p> : null}
          </div>
          <div className="visualizador-exame__conteudo">
          {documentoSelecionado ? (
            <>
              <div className="documento-selecionado-acoes">
                <div>
                  <strong>{documentoSelecionado.file_name}</strong>
                  <span>Remova apenas se o exame foi anexado ao paciente errado ou digitado incorretamente.</span>
                </div>
                <Button
                  type="button"
                  variant="perigo"
                  disabled={documentoExcluindoId === documentoSelecionado.id}
                  onClick={() => excluirDocumento(documentoSelecionado)}
                >
                  {documentoExcluindoId === documentoSelecionado.id ? 'Excluindo...' : 'Excluir exame'}
                </Button>
              </div>
              <ClinicalDocumentViewerFromApi documento={documentoSelecionado}>
                <div className="documento-extraido__grade">
                <div>
                  <strong>OCR</strong>
                  <span>{documentoSelecionado.ocr_version || 'Não processado'}</span>
                </div>
                <div>
                  <strong>Biomarcadores</strong>
                  <span>{biomarcadoresExtraidos.length}</span>
                </div>
                <div>
                  <strong>Achados</strong>
                  <span>{achadosExtraidos.length}</span>
                </div>
              </div>
              <div className="documento-extraido__secao">
                <h4>Dados digitalizados</h4>
                <ClinicalExamSections
                  secoes={secoesDigitalizadas}
                  comparacoes={comparacaoExame.linhas}
                  documentoAnteriorNome={comparacaoExame.documentoAnterior?.file_name || null}
                />
                {!comparacaoExame.documentoAnterior && secoesDigitalizadas.length ? (
                  <p className="opaco documento-extraido__baseline">Primeiro exame deste tipo para o paciente — valores servirão de linha de base.</p>
                ) : null}
              </div>
              {achadosExtraidos.length ? (
                <div className="documento-extraido__secao">
                  <h4>Achados clínicos</h4>
                  <div className="documento-extraido__achados">
                    {achadosExtraidos.map((item, index) => (
                      <p key={`${String(item.descricao || item.description)}-${index}`}>{String(item.descricao || item.description || 'Achado sem descrição')}</p>
                    ))}
                  </div>
                </div>
              ) : null}
              </ClinicalDocumentViewerFromApi>
            </>
          ) : (
            <p className="opaco">Selecione um documento para ver o arquivo original e os dados extraídos.</p>
          )}
          </div>
        </div>
      </Modal>

      <aside className={`painel-intensidade ${painelIntensidadeAberto ? 'esta-aberto' : ''}`} aria-hidden={!painelIntensidadeAberto}>
        <div className="painel-intensidade__cabecalho">
          <strong>Qual a intensidade desse sintoma?</strong>
          <button type="button" onClick={() => setPainelIntensidadeAberto(false)} aria-label="Fechar painel de intensidade">Fechar</button>
        </div>
        <p>{sintomaSelecionado ?? 'Selecione um sintoma'}</p>
        <div className="painel-intensidade__grade">
          {intensidadeOpcoes.map((grau) => <button key={grau} type="button" disabled={!sintomaSelecionado || salvandoSintoma} onClick={() => registrarSintoma(grau)}>{salvandoSintoma ? 'Salvando...' : `CTCAE ${grau}`}</button>)}
        </div>
      </aside>
    </MainLayout>
  );
}
