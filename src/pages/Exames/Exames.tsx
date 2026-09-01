import { useEffect, useMemo, useRef, useState } from 'react';
import { Button } from '../../components/Button/Button';
import { Modal } from '../../components/Modal/Modal';
import { Select } from '../../components/Input/Input';
import { MainLayout } from '../../layouts/MainLayout/MainLayout';
import type { DocumentoPacienteApi, ExameApi } from '../../utils/api';
import { listAllExams, listPatientDocuments, listPatients, uploadPatientDocument } from '../../utils/api';
import {
  AVISO_ARQUIVO_INVALIDO,
  processarDocumentoClinico,
  type CategoriaClinica,
  type ProcessamentoProgresso,
  type CriticidadeClinica,
  type ProcessamentoClinicoValido,
  type TipoDocumentoClinico,
} from '../../utils/clinicalDocument';
import type { Paciente } from '../../types/paciente';
import { ClinicalExamSections } from '../../components/ClinicalExamSections/ClinicalExamSections';
import { ClinicalDocumentViewerFromApi } from '../../components/ClinicalDocumentViewer/ClinicalDocumentViewer';
import { ClinicalValueReview } from '../../components/ClinicalValueReview/ClinicalValueReview';
import {
  aplicarRevisaoAoProcessamento,
  criarItensRevisaoDeProcessamento,
  type ItemRevisaoClinica,
} from '../../utils/clinicalReview';
import { ACCEPT_EXAME_CLINICO, ROTULO_FORMATOS_EXAME, ehImagemExame, ehPdfExame } from '../../constants/examFileFormats';
import type { SecaoDigitalizada } from '../../utils/clinicalDocument';
import { agruparDocumentosClinicos, resumirDocumentoClinico } from '../../utils/patientHealth';
import './Exames.css';

type CategoriaExame = CategoriaClinica;
type Criticidade = CriticidadeClinica;
type StatusProcessamento = 'Fila' | 'OCR' | 'Extracao' | 'Revisao' | 'Concluído' | 'Erro';

type BiomarcadorPrioritario = {
  nome: string;
  aliases: string[];
  categoria: CategoriaExame;
  criticidade: Criticidade;
  unidade?: string;
  referencia?: string;
};

type ArquivoProcessado = {
  id: string;
  file: File;
  url?: string;
  nome: string;
  categoria: CategoriaExame;
  tipoDetectado: string;
  documentType: TipoDocumentoClinico;
  textoExtraido: string;
  achadosCriticos: Array<Record<string, unknown>>;
  status: StatusProcessamento;
  progresso: number;
  paciente: string;
  resumo: string;
  achados: string[];
  biomarcadores: Array<{
    nome: string;
    valor: string;
    unidade: string;
    referencia: string;
    criticidade: Criticidade;
  }>;
  jsonClinico: Record<string, unknown>;
  secoesDigitalizadas: SecaoDigitalizada[];
  processamento: ProcessamentoClinicoValido;
};

type ContextoPaciente = {
  temHistoricoComparavel: boolean;
  quantidadeDocumentos: number;
  quantidadeExames: number;
  biomarcadoresAnteriores: Record<string, { nome: string; valor: number; unidade?: string; documento?: string }>;
};

type EventoLinhaTempoClinica = {
  data: string;
  titulo: string;
  detalhe: string;
  timestamp: number;
};

const biomarcadoresPrioritarios: BiomarcadorPrioritario[] = [
  { nome: 'Hemograma completo', aliases: ['hemograma', 'cbc'], categoria: 'Laboratoriais', criticidade: 'atencao' },
  { nome: 'LDH', aliases: ['lactato desidrogenase', 'desidrogenase lactica'], categoria: 'Laboratoriais', criticidade: 'critico', unidade: 'U/L', referencia: '< 250' },
  { nome: 'ctDNA', aliases: ['ctdna', 'biopsia liquida', 'biopsia líquida'], categoria: 'Moleculares', criticidade: 'critico' },
  { nome: 'Tomografia (TC)', aliases: ['tc', 'tomografia', 'ct'], categoria: 'Imagem', criticidade: 'atencao' },
  { nome: 'PET-CT', aliases: ['petct', 'pet ct', 'pet-ct'], categoria: 'Imagem', criticidade: 'critico' },
  { nome: 'PD-L1', aliases: ['pdl1', 'pd l1', 'pd-l1'], categoria: 'Moleculares', criticidade: 'critico', referencia: '> 50% positivo' },
  { nome: 'Linfócitos', aliases: ['linfocitos', 'linfócitos', 'lymphocytes'], categoria: 'Laboratoriais', criticidade: 'critico', unidade: '/mm3', referencia: '> 1000' },
  { nome: 'TMB', aliases: ['tmb', 'carga mutacional tumoral'], categoria: 'Moleculares', criticidade: 'atencao', unidade: 'mut/Mb' },
  { nome: 'TGO (AST)', aliases: ['ast', 'tgo'], categoria: 'Laboratoriais', criticidade: 'atencao', unidade: 'U/L' },
  { nome: 'TGP (ALT)', aliases: ['alt', 'tgp'], categoria: 'Laboratoriais', criticidade: 'atencao', unidade: 'U/L' },
  { nome: 'Bilirrubinas', aliases: ['bilirrubina', 'bilirrubinas'], categoria: 'Laboratoriais', criticidade: 'atencao', unidade: 'mg/dL' },
  { nome: 'Amilase', aliases: ['amilase'], categoria: 'Laboratoriais', criticidade: 'atencao', unidade: 'U/L' },
  { nome: 'Lipase', aliases: ['lipase'], categoria: 'Laboratoriais', criticidade: 'atencao', unidade: 'U/L' },
  { nome: 'Farmacogenômica', aliases: ['farmacogenomica', 'farmacogenômica', 'pharmacogenomics'], categoria: 'Moleculares', criticidade: 'estavel' },
];

const examesPorCategoria: Record<CategoriaExame, string[]> = {
  Laboratoriais: ['Hemograma completo', 'LDH', 'TGO (AST)/TGP (ALT)', 'Bilirrubinas', 'Amilase', 'Lipase', 'Linfócitos'],
  Moleculares: ['ctDNA', 'TMB', 'Farmacogenômica', 'PD-L1'],
  Imagem: ['Tomografia (TC)', 'PET-CT'],
};

const achadosSemHistorico = [
  'Sem exame anterior estruturado para comparar este valor.',
  'Este resultado só deve virar linha de base depois da revisão médica.',
  'Tendencias e deltas aparecem quando houver outro exame comparavel.',
];

function fileToBase64(file: File) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(',')[1] || '');
    reader.onerror = () => reject(new Error('Não foi possível ler o arquivo.'));
    reader.readAsDataURL(file);
  });
}

function normalizarBusca(valor: string) {
  return valor
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9]/g, '')
    .toLowerCase();
}

function obterBiomarcadorPorTexto(texto: string) {
  const alvo = normalizarBusca(texto);
  return biomarcadoresPrioritarios.find((biomarcador) =>
    [biomarcador.nome, ...biomarcador.aliases].some((alias) => normalizarBusca(alias) === alvo || normalizarBusca(alias).includes(alvo) || alvo.includes(normalizarBusca(alias)))
  );
}

function valorNumerico(valor: unknown) {
  const texto = String(valor ?? '').replace(',', '.');
  const match = texto.match(/-?\d+(\.\d+)?/);
  if (!match) return null;
  const numero = Number(match[0]);
  return Number.isFinite(numero) ? numero : null;
}

function dataValida(valor?: string | null) {
  if (!valor) return null;
  const data = new Date(valor);
  return Number.isNaN(data.getTime()) ? null : data;
}

function formatarDataEvento(data: Date) {
  return data.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
}

function criticidadeBiomarcador(item: Record<string, unknown>): Criticidade {
  const criticidade = String(item.criticidade || item.criticality || '').toLowerCase();
  if (criticidade === 'critico' || criticidade === 'atencao' || criticidade === 'estavel') {
    return criticidade;
  }
  return 'estavel';
}

function chaveBiomarcador(nome: string) {
  return normalizarBusca(obterBiomarcadorPorTexto(nome)?.nome || nome);
}

function biomarcadoresRecentesDosDocumentos(documentos: DocumentoPacienteApi[]) {
  const ordenados = documentos
    .map((documento) => ({ documento, resumo: resumirDocumentoClinico(documento) }))
    .sort((a, b) => b.resumo.dataRealizacao.getTime() - a.resumo.dataRealizacao.getTime());

  for (const { documento, resumo } of ordenados) {
    const biomarcadores = documento.extracted_biomarkers || [];
    if (!biomarcadores.length) continue;

    return biomarcadores.slice(0, 4).map((item) => {
      const valor = String(item.valor ?? item.value ?? '-');
      const unidade = String(item.unidade ?? item.unit ?? '');
      return {
        nome: String(item.nome || item.name || 'Biomarcador'),
        anterior: 'sem exame anterior',
        atual: [valor, unidade].filter(Boolean).join(' '),
        delta: resumo.dataOrigem === 'upload' ? 'data por upload' : resumo.dataRealizacaoLabel,
        criticidade: criticidadeBiomarcador(item),
      };
    });
  }

  return [];
}

function gerarLinhaTempoClinica(
  documentos: DocumentoPacienteApi[],
  exames: ExameApi[],
  arquivosSessao: ArquivoProcessado[],
): EventoLinhaTempoClinica[] {
  const eventos: EventoLinhaTempoClinica[] = [];

  documentos.forEach((documento) => {
    const resumo = resumirDocumentoClinico(documento);
    const origem = resumo.dataOrigem === 'upload' ? 'data pelo upload' : 'data do exame';
    eventos.push({
      data: formatarDataEvento(resumo.dataRealizacao),
      titulo: resumo.tipo,
      detalhe: `${documento.file_name} | ${resumo.resumoValores} | ${resumo.alertaRotulo} (${origem})`,
      timestamp: resumo.dataRealizacao.getTime(),
    });
  });

  exames.forEach((exame) => {
    const data = dataValida(exame.collected_at) || new Date();
    eventos.push({
      data: formatarDataEvento(data),
      titulo: exame.exam_type_name,
      detalhe: exame.is_processed ? 'Registro analisado no backend.' : 'Registro ainda pendente no backend.',
      timestamp: data.getTime(),
    });
  });

  arquivosSessao.forEach((arquivo) => {
    const data = new Date(arquivo.file.lastModified || Date.now());
    eventos.push({
      data: 'Sessão',
      titulo: arquivo.tipoDetectado,
      detalhe: `${arquivo.nome} | ${statusParaTexto(arquivo)}`,
      timestamp: Math.max(data.getTime(), Date.now()),
    });
  });

  return eventos.sort((a, b) => b.timestamp - a.timestamp).slice(0, 6);
}

function totalDocumentosComBiomarcadores(documentos: DocumentoPacienteApi[]) {
  return documentos.filter((documento) => (documento.extracted_biomarkers || []).length > 0).length;
}

function historicoBiomarcadores(documentos: DocumentoPacienteApi[]): ContextoPaciente['biomarcadoresAnteriores'] {
  const historico: ContextoPaciente['biomarcadoresAnteriores'] = {};

  documentos.forEach((documento) => {
    documento.extracted_biomarkers?.forEach((item) => {
      const nome = String(item.nome || item.name || '');
      const numero = valorNumerico(item.valor ?? item.value);
      if (!nome || numero === null) return;

      const chave = chaveBiomarcador(nome);
      if (!historico[chave]) {
        historico[chave] = {
          nome: obterBiomarcadorPorTexto(nome)?.nome || nome,
          valor: numero,
          unidade: String(item.unidade || item.unit || ''),
          documento: documento.file_name,
        };
      }
    });
  });

  return historico;
}

function compararBiomarcadores(biomarcadores: ArquivoProcessado['biomarcadores'], contexto: ContextoPaciente) {
  return biomarcadores
    .map((bio) => {
      const atual = valorNumerico(bio.valor);
      const anterior = contexto.biomarcadoresAnteriores[chaveBiomarcador(bio.nome)];
      if (atual === null || !anterior) return null;

      const diferenca = atual - anterior.valor;
      const percentual = anterior.valor !== 0 ? (diferenca / anterior.valor) * 100 : 0;
      const variacaoMinima = Math.abs(percentual) < 1;
      const direcao = variacaoMinima ? 'sem variação relevante' : diferenca > 0 ? 'aumentou' : 'reduziu';

      return {
        nome: bio.nome,
        atual,
        anterior: anterior.valor,
        unidade: bio.unidade || anterior.unidade || '',
        percentual,
        direcao,
        criticidade: variacaoMinima ? 'estavel' as Criticidade : bio.criticidade,
        documentoAnterior: anterior.documento,
      };
    })
    .filter((item): item is NonNullable<typeof item> => Boolean(item));
}

function gerarAchadosClinicos(biomarcadores: ArquivoProcessado['biomarcadores'], contexto: ContextoPaciente) {
  const comparacoes = compararBiomarcadores(biomarcadores, contexto);
  if (!comparacoes.length) return achadosSemHistorico;

  return comparacoes.map((item) => {
    const unidade = item.unidade ? ` ${item.unidade}` : '';
    if (item.direcao === 'sem variacao relevante') {
      return `${item.nome} sem variação relevante em relação ao exame anterior (${item.atual}${unidade}).`;
    }
    return `${item.nome} ${item.direcao} ${Math.abs(item.percentual).toFixed(0)}% desde o exame anterior (${item.anterior}${unidade} → ${item.atual}${unidade}).`;
  });
}

function urlPreviewArquivo(file: File) {
  if (ehImagemExame(file) || ehPdfExame(file)) {
    return URL.createObjectURL(file);
  }
  return undefined;
}

function criarArquivoProcessado(file: File, paciente: string, contexto: ContextoPaciente, processamento: ProcessamentoClinicoValido): ArquivoProcessado {
  const biomarcadores = processamento.biomarcadores.map((item) => ({
    nome: item.nome,
    valor: item.valor,
    unidade: item.unidade,
    referencia: item.referencia,
    criticidade: item.criticidade,
  }));
  const comparacoes = compararBiomarcadores(biomarcadores, contexto);
  const achados = gerarAchadosClinicos(biomarcadores, contexto);
  const achadosCriticos = processamento.criticalFindings.map((achado) => ({
    descricao: achado.descricao,
    criticidade: achado.criticidade,
    origem: achado.origem || processamento.tipoExame,
  }));

  return {
    id: `${file.name}-${file.lastModified}-${crypto.randomUUID()}`,
    file,
    url: urlPreviewArquivo(file),
    nome: file.name,
    categoria: processamento.categoria,
    tipoDetectado: processamento.tipoExame,
    documentType: processamento.documentType,
    textoExtraido: processamento.extractedText,
    achadosCriticos,
    status: 'Fila',
    progresso: 8,
    paciente,
    resumo: comparacoes.length
      ? `${processamento.tipoExame} identificado por conteúdo clínico com ${biomarcadores.length} marcador(es) e ${comparacoes.length} comparação(ões) temporal(is) calculada(s).`
      : processamento.clinicalSummary,
    achados: achadosCriticos.length ? achadosCriticos.map((achado) => String(achado.descricao)) : achados,
    biomarcadores,
    jsonClinico: {
      ...processamento.structuredData,
      secoes_digitalizadas: processamento.secoesDigitalizadas,
      tipoExame: processamento.tipoExame,
      categoria: processamento.categoria,
      arquivo: file.name,
      dataColeta: new Date().toISOString(),
      textoExtraido: processamento.extractedText,
      contextoPaciente: {
        temHistoricoAnterior: contexto.temHistoricoComparavel,
        quantidadeDocumentosAntesUpload: contexto.quantidadeDocumentos,
        quantidadeExamesAntesUpload: contexto.quantidadeExames,
      },
      comparacoesTemporais: comparacoes,
      observacoesClinicas: comparacoes.length
        ? ['Comparação temporal permitida por registros anteriores.', 'Valores críticos priorizados para revisão.']
        : ['Primeiro exame estruturado do paciente. Não gerar deltas ou aumentos percentuais.', 'Valores atuais serão usados como linha de base.'],
      biomarcadores: biomarcadores.map(({ nome, valor, unidade, referencia, criticidade }) => ({ nome, valor, unidade, referencia, criticidade })),
      achadosCriticos,
      sinaisValidacao: processamento.sinaisValidacao,
    },
    secoesDigitalizadas: processamento.secoesDigitalizadas,
    processamento,
  };
}

function statusParaTexto(arquivo: ArquivoProcessado) {
  const { status } = arquivo;
  if (status === 'Fila') return `${arquivo.tipoDetectado} identificado`;
  if (status === 'OCR') return arquivo.progresso < 30 ? 'Processando…' : 'OCR concluído';
  if (status === 'Extracao') return 'Extraindo biomarcadores…';
  if (status === 'Revisao') return 'Classificando achados críticos';
  if (status === 'Concluído') return 'Estruturado e indexado';
  if (status === 'Erro') return '⚠️ Arquivo não reconhecido como exame médico';
  return status;
}

export function Exames() {
  const [pacientes, setPacientes] = useState<Paciente[]>([]);
  const [exames, setExames] = useState<ExameApi[]>([]);
  const [documentosPacienteState, setDocumentosPacienteState] = useState<{
    patientId: string;
    documents: DocumentoPacienteApi[];
  }>({ patientId: '', documents: [] });
  const [pacienteSelecionadoId, setPacienteSelecionadoId] = useState('');
  const [erro, setErro] = useState('');
  const [mensagem, setMensagem] = useState('');
  const [arquivos, setArquivos] = useState<ArquivoProcessado[]>([]);
  const [biomarcadorBusca, setBiomarcadorBusca] = useState('');
  const [biomarcadoresAtivos, setBiomarcadoresAtivos] = useState<string[]>(['PD-L1', 'LDH', 'ctDNA']);
  const [arquivoSelecionadoId, setArquivoSelecionadoId] = useState('');
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [modoFullscreen, setModoFullscreen] = useState(false);
  const [documentoSalvoId, setDocumentoSalvoId] = useState('');
  const [revisaoArquivo, setRevisaoArquivo] = useState<{ arquivo: ArquivoProcessado; itens: ItemRevisaoClinica[] } | null>(null);
  const dragStart = useRef<{ x: number; y: number; panX: number; panY: number } | null>(null);

  useEffect(() => {
    Promise.all([listPatients(), listAllExams()])
      .then(([patients, exams]) => {
        setPacientes(patients);
        setExames(exams);
        setPacienteSelecionadoId(patients[0]?.id || '');
      })
      .catch((error) => setErro(error instanceof Error ? error.message : 'Não foi possível carregar exames.'));
  }, []);

  useEffect(() => {
    if (!pacienteSelecionadoId) return;

    listPatientDocuments(pacienteSelecionadoId)
      .then((documents) => setDocumentosPacienteState({ patientId: pacienteSelecionadoId, documents }))
      .catch(() => setDocumentosPacienteState({ patientId: pacienteSelecionadoId, documents: [] }));
  }, [pacienteSelecionadoId]);

  const documentosPaciente = useMemo(
    () => (documentosPacienteState.patientId === pacienteSelecionadoId ? documentosPacienteState.documents : []),
    [documentosPacienteState, pacienteSelecionadoId],
  );

  useEffect(() => {
    return () => {
      arquivos.forEach((arquivo) => {
        if (arquivo.url) URL.revokeObjectURL(arquivo.url);
      });
    };
  }, [arquivos]);

  const pacienteSelecionado = useMemo(
    () => pacientes.find((paciente) => paciente.id === pacienteSelecionadoId),
    [pacienteSelecionadoId, pacientes],
  );

  const arquivoSelecionado = useMemo(
    () => arquivos.find((arquivo) => arquivo.id === arquivoSelecionadoId) || arquivos[0],
    [arquivoSelecionadoId, arquivos],
  );

  const documentoSalvoSelecionado = useMemo(
    () => documentosPaciente.find((doc) => doc.id === documentoSalvoId) || documentosPaciente[0],
    [documentoSalvoId, documentosPaciente],
  );

  const examesDoPaciente = useMemo(
    () => exames.filter((exame) => exame.patient_id === pacienteSelecionadoId),
    [exames, pacienteSelecionadoId],
  );

  const documentosAgrupados = useMemo(
    () => agruparDocumentosClinicos(documentosPaciente),
    [documentosPaciente],
  );

  const gruposComDocumentos = useMemo(
    () => documentosAgrupados.filter((grupo) => grupo.total > 0),
    [documentosAgrupados],
  );

  const linhaTempoClinica = useMemo(
    () => gerarLinhaTempoClinica(documentosPaciente, examesDoPaciente, arquivos),
    [documentosPaciente, examesDoPaciente, arquivos],
  );

  const quantidadeDocumentosComBiomarcadores = useMemo(
    () => totalDocumentosComBiomarcadores(documentosPaciente),
    [documentosPaciente],
  );

  const contextoPaciente = useMemo<ContextoPaciente>(() => {
    const biomarcadoresAnteriores = historicoBiomarcadores(documentosPaciente);
    return {
      temHistoricoComparavel: Object.keys(biomarcadoresAnteriores).length > 0,
      quantidadeDocumentos: documentosPaciente.length,
      quantidadeExames: examesDoPaciente.length,
      biomarcadoresAnteriores,
    };
  }, [documentosPaciente, examesDoPaciente.length]);

  const evolucaoBiomarcadores = useMemo(() => {
    const biomarcadoresAtuais = arquivoSelecionado?.biomarcadores || [];
    const comparacoes = compararBiomarcadores(biomarcadoresAtuais, contextoPaciente);

    if (comparacoes.length) {
      return comparacoes.map((item) => ({
        nome: item.nome,
        anterior: `${item.anterior}${item.unidade ? ` ${item.unidade}` : ''}`,
        atual: `${item.atual}${item.unidade ? ` ${item.unidade}` : ''}`,
        delta: item.direcao === 'sem variacao relevante' ? 'sem variação' : `${item.percentual > 0 ? '+' : ''}${item.percentual.toFixed(0)}%`,
        criticidade: item.criticidade,
      }));
    }

    return biomarcadoresRecentesDosDocumentos(documentosPaciente);
  }, [arquivoSelecionado?.biomarcadores, contextoPaciente, documentosPaciente]);

  const examesAgrupados = useMemo(() => {
    const grupos: Record<CategoriaExame, ArquivoProcessado[]> = {
      Laboratoriais: [],
      Moleculares: [],
      Imagem: [],
    };

    arquivos.forEach((arquivo) => {
      grupos[arquivo.categoria].push(arquivo);
    });

    return grupos;
  }, [arquivos]);

  const sugestoesBiomarcadores = useMemo(() => {
    const busca = normalizarBusca(biomarcadorBusca);
    if (!busca) return biomarcadoresPrioritarios.slice(0, 8);

    return biomarcadoresPrioritarios
      .filter((item) => [item.nome, ...item.aliases].some((alias) => normalizarBusca(alias).includes(busca) || busca.includes(normalizarBusca(alias))))
      .slice(0, 8);
  }, [biomarcadorBusca]);

  async function anexarExame(arquivo: ArquivoProcessado, itensRevisados: ItemRevisaoClinica[]) {
    if (!pacienteSelecionadoId) return;

    const base64 = await fileToBase64(arquivo.file);
    const processamentoRevisado = aplicarRevisaoAoProcessamento(arquivo.processamento, itensRevisados, 'ia_revisada');
    const documento = await uploadPatientDocument({
      patientId: pacienteSelecionadoId,
      fileName: arquivo.file.name,
      mimeType: arquivo.file.type || 'application/octet-stream',
      sizeBytes: arquivo.file.size,
      contentBase64: base64,
      documentType: processamentoRevisado.documentType,
      notes: 'Documento anexado pela central inteligente de exames',
      processingStatus: 'processed',
      extractedText: processamentoRevisado.extractedText,
      structuredData: processamentoRevisado.structuredData,
      extractedBiomarkers: processamentoRevisado.biomarcadores,
      criticalFindings: processamentoRevisado.criticalFindings,
      clinicalSummary: processamentoRevisado.clinicalSummary,
      ocrVersion: processamentoRevisado.ocrVersion,
    });

    setDocumentosPacienteState((atual) => ({
      patientId: pacienteSelecionadoId,
      documents: [
        { ...documento, content_base64: base64 },
        ...(atual.patientId === pacienteSelecionadoId ? atual.documents : []),
      ],
    }));
    setDocumentoSalvoId(documento.id);
    setArquivos((atuais) => atuais.map((item) => item.id === arquivo.id ? {
      ...item,
      biomarcadores: processamentoRevisado.biomarcadores.map((bio) => ({
        nome: bio.nome,
        valor: bio.valor,
        unidade: bio.unidade,
        referencia: bio.referencia,
        criticidade: bio.criticidade,
      })),
      jsonClinico: processamentoRevisado.structuredData,
      status: 'Concluído',
      progresso: 100,
    } : item));
  }

  async function confirmarRevisaoArquivo(itens: ItemRevisaoClinica[]) {
    if (!revisaoArquivo) return;
    try {
      await anexarExame(revisaoArquivo.arquivo, itens);
      setRevisaoArquivo(null);
      setMensagem(`Exame revisado e salvo para ${pacienteSelecionado?.nome}.`);
      window.setTimeout(() => setMensagem(''), 3600);
    } catch (error) {
      setErro(error instanceof Error ? error.message : 'Não foi possível salvar o exame revisado.');
      throw error;
    }
  }

  function simularPipeline(id: string) {
    const etapas: Array<{ status: StatusProcessamento; progresso: number; atraso: number }> = [
      { status: 'OCR', progresso: 28, atraso: 350 },
      { status: 'Extracao', progresso: 58, atraso: 900 },
      { status: 'Revisao', progresso: 82, atraso: 1450 },
      { status: 'Concluído', progresso: 100, atraso: 2100 },
    ];

    etapas.forEach((etapa) => {
      window.setTimeout(() => {
        setArquivos((atuais) => atuais.map((arquivo) => arquivo.id === id ? { ...arquivo, status: etapa.status, progresso: etapa.progresso } : arquivo));
      }, etapa.atraso);
    });
  }

  async function processarArquivos(lista: FileList | File[]) {
    if (!pacienteSelecionadoId) {
      setErro('Selecione o paciente antes de anexar exames.');
      return;
    }

    setErro('');
    setMensagem('Validando arquivo...');

    const resultados = await Promise.all(Array.from(lista).map(async (file) => {
      const resultado = await processarDocumentoClinico(file, (progresso: ProcessamentoProgresso) => {
        setMensagem(progresso.mensagem);
      });
      return { file, resultado };
    }));

    const rejeitados = resultados.filter((item) => !item.resultado.valido);
    rejeitados.forEach(({ file, resultado }) => {
      if (!resultado.valido) {
        console.warn('[upload-exames] Arquivo rejeitado', {
          fileName: file.name,
          mimeType: resultado.mimeType,
          extensao: resultado.extensao,
          motivo: resultado.motivo,
        });
      }
    });

    if (rejeitados.length) {
      const nomes = rejeitados.map(({ file }) => file.name).join(', ');
      setErro(`${AVISO_ARQUIVO_INVALIDO}\n\nArquivo(s) rejeitado(s): ${nomes}`);
    }

    const novosArquivos = resultados.flatMap(({ file, resultado }) =>
      resultado.valido ? [criarArquivoProcessado(file, pacienteSelecionado?.nome || 'Paciente selecionado', contextoPaciente, resultado)] : []
    );

    if (!novosArquivos.length) {
      setMensagem('');
      return;
    }

    setArquivos((atuais) => [...novosArquivos, ...atuais]);
    setArquivoSelecionadoId(novosArquivos[0]?.id || arquivoSelecionadoId);

    novosArquivos.forEach((arquivo) => simularPipeline(arquivo.id));

    setRevisaoArquivo({
      arquivo: novosArquivos[0],
      itens: criarItensRevisaoDeProcessamento(novosArquivos[0].processamento),
    });
    setMensagem(`${novosArquivos.length} exame(s) validado(s). Revise os valores antes de salvar no prontuário.`);
  }

  function adicionarBiomarcador(nome: string) {
    const padronizado = obterBiomarcadorPorTexto(nome)?.nome || nome.trim();
    if (!padronizado) return;
    setBiomarcadoresAtivos((atuais) => atuais.includes(padronizado) ? atuais : [...atuais, padronizado]);
    setBiomarcadorBusca('');
  }

  function iniciarPan(event: React.MouseEvent<HTMLDivElement>) {
    if (zoom <= 1) return;
    dragStart.current = { x: event.clientX, y: event.clientY, panX: pan.x, panY: pan.y };
  }

  function moverPan(event: React.MouseEvent<HTMLDivElement>) {
    if (!dragStart.current) return;
    setPan({
      x: dragStart.current.panX + event.clientX - dragStart.current.x,
      y: dragStart.current.panY + event.clientY - dragStart.current.y,
    });
  }

  function finalizarPan() {
    dragStart.current = null;
  }

  function atualizarZoom(proximoZoom: number) {
    const valor = Math.min(2.8, Math.max(1, proximoZoom));
    setZoom(valor);
    if (valor === 1) setPan({ x: 0, y: 0 });
  }

  return (
    <MainLayout withSidebar>
      <div className={`exames-inteligentes ${modoFullscreen ? 'exames-inteligentes--fullscreen' : ''}`}>
        <header className="exames-hero">
          <div>
            <p className="pagina__rotulo-superior">Central inteligente de exames oncológicos</p>
            <h1>Upload, OCR e leitura clínica estruturada</h1>
            <p>
              Receba exames brutos, identifique o tipo automaticamente, extraia biomarcadores prioritários e entregue uma visão médica resumida para tomada de decisão.
            </p>
          </div>
          <div className="exames-hero__status" aria-label="Resumo operacional da central de exames">
            <strong>{arquivos.filter((arquivo) => arquivo.status === 'Concluído').length}</strong>
            <span>exames estruturados nesta sessão</span>
          </div>
        </header>

        {erro ? <p className={erro.startsWith('⚠️') ? 'aviso-arquivo-invalido' : 'campo__erro'}>{erro}</p> : null}
        {mensagem ? <p className="feedback-sucesso">{mensagem}</p> : null}

        <section className="exames-layout">
          <div className="exames-coluna exames-coluna--principal">
            <section className="upload-inteligente">
              <div className="upload-inteligente__cabecalho">
                <div>
                  <h2>Upload inteligente</h2>
                  <p>{ROTULO_FORMATOS_EXAME} com processamento em fila e status clínico.</p>
                </div>
                <Select label="Paciente de destino" value={pacienteSelecionadoId} onChange={(event) => setPacienteSelecionadoId(event.target.value)} required>
                  <option value="" disabled>Selecione o paciente</option>
                  {pacientes.map((paciente) => <option key={paciente.id} value={paciente.id}>{paciente.nome} - {paciente.diagnostico}</option>)}
                </Select>
              </div>

              <label
                className="dropzone-medica"
                onDragOver={(event) => event.preventDefault()}
                onDrop={(event) => {
                  event.preventDefault();
                  void processarArquivos(event.dataTransfer.files);
                }}
              >
                <input
                  type="file"
                  multiple
                  accept={ACCEPT_EXAME_CLINICO}
                  onChange={(event) => {
                    if (event.target.files) void processarArquivos(event.target.files);
                    event.currentTarget.value = '';
                  }}
                />
                <span className="dropzone-medica__icone">+</span>
                <strong>Arraste exames para iniciar OCR e extração clínica</strong>
                <small>Upload múltiplo, preview imediato, identificação automática e organização por categoria.</small>
              </label>

              <div className="pipeline-grid" aria-label="Pipeline automático">
                {['OCR médico', 'Identificação do exame', 'Extração JSON', 'Resumo IA', 'Indexação'].map((etapa, index) => (
                  <div key={etapa} className="pipeline-grid__etapa">
                    <span>{String(index + 1).padStart(2, '0')}</span>
                    <strong>{etapa}</strong>
                  </div>
                ))}
              </div>
            </section>
            <section className="categoria-grid">
              {(Object.keys(examesPorCategoria) as CategoriaExame[]).map((categoria) => (
                <div key={categoria} className="categoria-clinica">
                  <div className="categoria-clinica__topo">
                    <h3>{categoria}</h3>
                    <span>{examesAgrupados[categoria].length} enviado(s)</span>
                  </div>
                  <div className="categoria-clinica__tags">
                    {examesPorCategoria[categoria].map((item) => <span key={item}>{item}</span>)}
                  </div>
                  <div className="categoria-clinica__lista">
                    {examesAgrupados[categoria].length ? examesAgrupados[categoria].map((arquivo) => (
                      <button key={arquivo.id} type="button" onClick={() => setArquivoSelecionadoId(arquivo.id)} className={arquivoSelecionado?.id === arquivo.id ? 'esta-ativo' : ''}>
                        <strong>{arquivo.tipoDetectado}</strong>
                        <span>{arquivo.nome}</span>
                      </button>
                    )) : <p>Nenhum exame novo nesta categoria.</p>}
                  </div>
                </div>
              ))}
            </section>

            <section className="biomarcadores-avancados">
              <div className="biomarcadores-avancados__cabecalho">
                <div>
                  <h2>Biomarcadores inteligentes</h2>
                  <p>Autocomplete clínico com padronização automática de hífen, siglas e nomenclaturas prioritárias.</p>
                </div>
                <div className="busca-biomarcador">
                  <input
                    value={biomarcadorBusca}
                    onChange={(event) => setBiomarcadorBusca(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter') {
                        event.preventDefault();
                        adicionarBiomarcador(biomarcadorBusca);
                      }
                    }}
                    placeholder="Busque pdl1, petct, ctdna..."
                    aria-label="Buscar biomarcador"
                  />
                  <Button type="button" variant="secundario" onClick={() => adicionarBiomarcador(biomarcadorBusca)}>Adicionar</Button>
                </div>
              </div>

              <div className="sugestoes-biomarcadores">
                {sugestoesBiomarcadores.map((item) => (
                  <button key={item.nome} type="button" onClick={() => adicionarBiomarcador(item.nome)} className={`criticidade-${item.criticidade}`}>
                    <strong>{item.nome}</strong>
                    <span>{item.categoria}</span>
                  </button>
                ))}
              </div>

              <div className="tags-ativas">
                {biomarcadoresAtivos.map((item) => (
                  <button key={item} type="button" onClick={() => setBiomarcadoresAtivos((atuais) => atuais.filter((nome) => nome !== item))}>
                    {item} <span>remover</span>
                  </button>
                ))}
              </div>
            </section>

            <section className="painel-longitudinal">
              <div className="painel-longitudinal__cabecalho">
                <div>
                  <h2>Acompanhamento longitudinal</h2>
                  <p>
                    {linhaTempoClinica.length
                      ? 'Eventos reais do paciente selecionado, combinando documentos salvos, exames do backend e arquivos desta sessão.'
                      : 'Nenhum documento ou exame estruturado foi encontrado para este paciente.'}
                  </p>
                </div>
                <span>
                  {quantidadeDocumentosComBiomarcadores >= 2
                    ? 'Comparacao temporal disponível'
                    : quantidadeDocumentosComBiomarcadores === 1
                      ? 'Aguardando novo exame comparavel'
                      : 'Sem biomarcadores seriados'}
                </span>
              </div>

              <div className="painel-longitudinal__grid">
                <div className="timeline-exames">
                  {linhaTempoClinica.length ? linhaTempoClinica.map((item) => (
                    <div key={`${item.data}-${item.titulo}`} className="timeline-exames__item">
                      <span>{item.data}</span>
                      <div>
                        <strong>{item.titulo}</strong>
                        <p>{item.detalhe}</p>
                      </div>
                    </div>
                  )) : <p className="timeline-exames__vazio">Sem linha do tempo clínica para exibir.</p>}
                </div>

                <div className="evolucao-biomarcadores">
                  {evolucaoBiomarcadores.length ? evolucaoBiomarcadores.map((item) => (
                    <div key={item.nome} className={`criticidade-${item.criticidade}`}>
                      <span>{item.nome}</span>
                      <strong>{item.atual}</strong>
                      <small>Anterior: {item.anterior} · {item.delta}</small>
                    </div>
                  )) : <p className="evolucao-biomarcadores__vazio">Nenhum biomarcador real disponível para montar evolução.</p>}
                </div>
              </div>
            </section>

            <section className="dados-digitalizados">
              <div className="dados-digitalizados__cabecalho">
                <div>
                  <h2>Dados digitalizados do paciente</h2>
                  <p>Arquivo original e metadados lado a lado, como em sistemas de telemedicina.</p>
                </div>
                <span>{documentosPaciente.filter((documento) => documento.processing_status === 'processed').length} processado(s)</span>
              </div>

              <div className="documentos-estruturados">
                {gruposComDocumentos.length ? gruposComDocumentos.map((grupo) => (
                  <article key={grupo.id} className="documentos-estruturados__grupo">
                    <div className="documentos-estruturados__grupo-topo">
                      <div>
                        <strong>{grupo.titulo}</strong>
                        <span>{grupo.descricao}</span>
                      </div>
                      <span>{grupo.total} doc(s)</span>
                    </div>
                    <div className="documentos-estruturados__lista">
                      {grupo.documentos.slice(0, 3).map((resumo) => (
                        <button
                          key={resumo.documento.id}
                          type="button"
                          className={documentoSalvoSelecionado?.id === resumo.documento.id ? 'esta-ativo' : ''}
                          onClick={() => setDocumentoSalvoId(resumo.documento.id)}
                        >
                          <span className="documentos-estruturados__marcador">{resumo.marcador}</span>
                          <div>
                            <strong>{resumo.documento.file_name}</strong>
                            <small>{resumo.dataRealizacaoLabel} | {resumo.resumoValores}</small>
                          </div>
                          <span className={`documentos-estruturados__alerta alerta-${resumo.alertaClasse}`}>{resumo.alertaRotulo}</span>
                        </button>
                      ))}
                    </div>
                  </article>
                )) : <p className="opaco">Nenhum dado digitalizado salvo para este paciente ainda.</p>}
              </div>

              {documentoSalvoSelecionado?.content_base64 ? (
                <ClinicalDocumentViewerFromApi documento={documentoSalvoSelecionado} />
              ) : documentoSalvoSelecionado ? (
                <p className="opaco">Documento sem conteúdo binário para pré-visualização.</p>
              ) : null}
            </section>

            <section className="tabela-exames-inteligente">
              <div className="tabela-exames-inteligente__cabecalho">
                <h2>Exames processados no prontuário</h2>
                <span>{examesDoPaciente.length} registro(s) deste paciente</span>
              </div>
              <div className="lista-processados">
                {examesDoPaciente.length ? examesDoPaciente.slice(0, 8).map((exame) => (
                  <div key={exame.id} className="linha-processada">
                    <div>
                      <strong>{exame.exam_type_name}</strong>
                      <span>{exame.patient_name} - {new Date(exame.collected_at).toLocaleDateString('pt-BR')}</span>
                    </div>
                    <span className={exame.is_processed ? 'status-ok' : 'status-pendente'}>{exame.is_processed ? 'Analisado' : 'Pendente'}</span>
                  </div>
                )) : <p className="opaco">Nenhum exame processado para este paciente.</p>}
              </div>
            </section>
          </div>

          <aside className="exames-coluna exames-coluna--lateral">
            <section className="status-processamento">
              <h2>Fila de processamento</h2>
              {arquivos.length ? arquivos.map((arquivo) => (
                <button key={arquivo.id} type="button" onClick={() => setArquivoSelecionadoId(arquivo.id)} className={arquivoSelecionado?.id === arquivo.id ? 'esta-ativo' : ''}>
                  <div>
                    <strong>{arquivo.tipoDetectado}</strong>
                    <span>{statusParaTexto(arquivo)}</span>
                  </div>
                  <progress value={arquivo.progresso} max={100} />
                </button>
              )) : <p className="opaco">Envie um exame para acompanhar OCR, extração e indexação.</p>}
            </section>

            <section className="resumo-ia">
              <h2>Leitura médica inteligente</h2>
              {arquivoSelecionado ? (
                <>
                  <div className="resumo-ia__destaque">
                    <strong>{arquivoSelecionado.tipoDetectado}</strong>
                    <span>{arquivoSelecionado.resumo}</span>
                  </div>
                  {arquivoSelecionado.jsonClinico.comparacoesTemporais &&
                  Array.isArray(arquivoSelecionado.jsonClinico.comparacoesTemporais) &&
                  arquivoSelecionado.jsonClinico.comparacoesTemporais.length > 0 ? (
                    <div className="achados-lista">
                      {(arquivoSelecionado.jsonClinico.comparacoesTemporais as Array<{ nome: string; direcao: string; percentual: number; atual: number; anterior: number; unidade?: string }>).map((item) => (
                        <p key={item.nome}>
                          {item.nome} {item.direcao} {Math.abs(item.percentual).toFixed(0)}% ({item.anterior} → {item.atual}{item.unidade ? ` ${item.unidade}` : ''})
                        </p>
                      ))}
                    </div>
                  ) : (
                    <div className="achados-lista">
                      {arquivoSelecionado.achados.map((achado) => <p key={achado}>{achado}</p>)}
                    </div>
                  )}
                  <ClinicalExamSections secoes={arquivoSelecionado.secoesDigitalizadas} />
                </>
              ) : <p className="opaco">A leitura automática aparecerá aqui após o upload.</p>}
            </section>
          </aside>
        </section>

        <section className={`visualizador-clinico ${modoFullscreen ? 'visualizador-clinico--fullscreen' : ''}`}>
          <div className="visualizador-clinico__topo">
            <div>
              <h2>Visualizador do arquivo enviado</h2>
              <p>Preview do PDF ou imagem selecionada nesta sessão, com zoom e pan quando o zoom estiver acima de 100%.</p>
            </div>
            <div className="visualizador-clinico__acoes">
              <Button type="button" variant="fantasma" onClick={() => atualizarZoom(zoom - 0.2)}>- Zoom</Button>
              <span>{Math.round(zoom * 100)}%</span>
              <Button type="button" variant="fantasma" onClick={() => atualizarZoom(zoom + 0.2)}>+ Zoom</Button>
              <Button type="button" variant="secundario" onClick={() => { setZoom(1); setPan({ x: 0, y: 0 }); }}>Reset</Button>
              <Button type="button" variant="secundario" onClick={() => setModoFullscreen((valor) => !valor)}>{modoFullscreen ? 'Sair' : 'Fullscreen'}</Button>
            </div>
          </div>

          <div className="visualizador-clinico__corpo">
            <div className="miniaturas-exames">
              {arquivos.length ? arquivos.map((arquivo, index) => (
                <button
                  key={arquivo.id}
                  type="button"
                  onClick={() => setArquivoSelecionadoId(arquivo.id)}
                  className={arquivoSelecionado?.id === arquivo.id ? 'esta-ativo' : ''}
                >
                  <span>{index + 1}/{arquivos.length}</span>
                  <strong>{arquivo.tipoDetectado}</strong>
                  <small>{arquivo.nome}</small>
                </button>
              )) : <p className="miniaturas-exames__vazio">Nenhum arquivo enviado nesta sessão.</p>}
            </div>

            <div
              className={`canvas-exame ${zoom > 1 ? 'canvas-exame--arrastavel' : ''}`}
              onMouseDown={iniciarPan}
              onMouseMove={moverPan}
              onMouseUp={finalizarPan}
              onMouseLeave={finalizarPan}
            >
              <div
                className={`canvas-exame__documento ${arquivoSelecionado?.url && ehPdfExame(arquivoSelecionado.file) ? 'canvas-exame__documento--pdf' : ''}`}
                style={{ transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})` }}
              >
                {arquivoSelecionado?.url && ehPdfExame(arquivoSelecionado.file) ? (
                  <iframe title={arquivoSelecionado.nome} src={arquivoSelecionado.url} className="canvas-exame__pdf" />
                ) : null}
                {arquivoSelecionado?.url && ehImagemExame(arquivoSelecionado.file) ? (
                  <img src={arquivoSelecionado.url} alt={`Preview de ${arquivoSelecionado.nome}`} draggable={false} />
                ) : null}
                {!arquivoSelecionado?.url ? (
                  <div className="documento-sintetico">
                    <span>{arquivoSelecionado?.categoria || 'Exame'}</span>
                    <h3>{arquivoSelecionado?.tipoDetectado || 'Nenhum arquivo selecionado'}</h3>
                    <p>{arquivoSelecionado?.resumo || `Envie ${ROTULO_FORMATOS_EXAME.toLowerCase()} para visualizar a leitura estruturada.`}</p>
                    <div>
                      {(arquivoSelecionado?.biomarcadores || []).map((bio) => (
                        <strong key={bio.nome}>{bio.nome}: {bio.valor}{bio.unidade ? ` ${bio.unidade}` : ''}</strong>
                      ))}
                    </div>
                  </div>
                ) : null}
              </div>
            </div>

            <div className="painel-json-clinico">
              <div className="arquivo-selecionado-info">
                <span>{arquivoSelecionado?.nome || 'Nenhum arquivo selecionado'}</span>
              </div>
              <h3>JSON clínico estruturado</h3>
              <pre>{JSON.stringify(arquivoSelecionado?.jsonClinico || { status: 'aguardando_upload' }, null, 2)}</pre>
            </div>
          </div>
        </section>

        <Modal
          open={Boolean(revisaoArquivo)}
          onClose={() => setRevisaoArquivo(null)}
          title="Revisão obrigatória do exame"
          description="Compare o arquivo original com os dados editáveis antes de salvar no prontuário."
        >
          {revisaoArquivo ? (
            <ClinicalValueReview
              title={`Revisar ${revisaoArquivo.arquivo.tipoDetectado}`}
              description="Compare cada valor extraído com o trecho original antes de salvar no prontuário e acionar o pipeline clínico."
              items={revisaoArquivo.itens}
              originalText={revisaoArquivo.arquivo.textoExtraido}
              documentPreview={{
                fileName: revisaoArquivo.arquivo.file.name,
                mimeType: revisaoArquivo.arquivo.file.type || 'application/octet-stream',
                previewUrl: revisaoArquivo.arquivo.url,
                sizeBytes: revisaoArquivo.arquivo.file.size,
              }}
              onCancel={() => setRevisaoArquivo(null)}
              onConfirm={confirmarRevisaoArquivo}
            />
          ) : null}
        </Modal>
      </div>
    </MainLayout>
  );
}
